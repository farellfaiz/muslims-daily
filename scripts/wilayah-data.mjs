// Unduh daftar semua kabupaten dan kota di Indonesia beserta lambangnya, lalu simpan sebagai file statis.
//   node scripts/wilayah-data.mjs            data + lambang (lambang yang sudah ada tidak diunduh ulang)
//   node scripts/wilayah-data.mjs --data     hanya data
//
// Hasil:
//   src/lib/data/wilayah.json       [{ id, name, kind, prov, lat, lng, logo }] untuk pemilih lokasi
//   static/lambang/<id>.webp        lambang daerah, muat di 96x96 px (diunduh saat daerah dipilih, tidak di-precache)
//   scripts/data/lambang-sumber.json  nama file Wikimedia Commons per daerah, untuk atribusi
//
// Sumber: Wikidata (kabupaten Q3191695 dan kota Q3199141 yang belum dibubarkan, koordinat P625, lambang P94,
// provinsi P131). Bila Wikidata tidak punya lambang, dicari gambar "Lambang ..." di artikel Wikipedia
// bahasa Indonesia daerah itu. DKI Jakarta (kota administrasinya tidak otonom) masuk sebagai satu entri.
// Lambang daerah adalah milik pemerintah daerah masing-masing; Muslims Daily tidak berafiliasi dengan mereka.

import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = join(import.meta.dirname, '..');
const UA = 'MuslimsDaily-build-script/1.0 (open source prayer app)';
const DATA_ONLY = process.argv.includes('--data');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, as = 'json', tries = 6) {
	for (let i = 1; ; i++) {
		let wait = 2000 * i;
		try {
			const r = await fetch(url, { headers: { 'user-agent': UA, accept: as === 'json' ? 'application/json' : '*/*' } });
			if (r.status === 429 || r.status >= 500) {
				// patuhi Retry-After dari Wikimedia bila ada
				const ra = Number(r.headers.get('retry-after'));
				if (ra > 0) wait = Math.min(120, ra) * 1000;
				else if (r.status === 429) wait = 15000 * i;
				throw new Error(`HTTP ${r.status}`);
			}
			if (!r.ok) return null;
			return as === 'json' ? await r.json() : r;
		} catch (e) {
			if (i >= tries) throw new Error(`${url}: ${e.message}`);
			await sleep(wait);
		}
	}
}

const SPARQL = `
SELECT ?item ?label ?type ?provLabel ?coord ?emblem ?article WHERE {
  VALUES ?type { wd:Q3191695 wd:Q3199141 }
  ?item wdt:P31 ?type .
  FILTER NOT EXISTS { ?item wdt:P576 ?end }
  OPTIONAL { ?item wdt:P625 ?coord }
  OPTIONAL { ?item wdt:P94 ?emblem }
  OPTIONAL { ?item wdt:P131 ?prov . ?prov wdt:P31 wd:Q5098 . ?prov rdfs:label ?provLabel . FILTER(lang(?provLabel) = 'id') }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://id.wikipedia.org/> }
  ?item rdfs:label ?label . FILTER(lang(?label) = 'id')
}`;

const slug = (s) =>
	s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
/** "Kabupaten Barito Timur" / "Kota Bogor" / "Barito Timur" -> nama tanpa awalan jenis */
const bare = (s) => s.replace(/^(Kabupaten|Kota)\s+/i, '').trim();
const fileOf = (url) => decodeURIComponent(url.split('/Special:FilePath/')[1] ?? '').replace(/_/g, ' ');

/**
 * Cari file lambang di artikel idwiki, 20 artikel per permintaan supaya tidak kena batas (HTTP 429):
 * gambar yang namanya diawali "Lambang"/"Logo" dan memuat nama daerah.
 */
async function emblemsFromWiki(items) {
	const out = new Map();
	for (let i = 0; i < items.length; i += 20) {
		const chunk = items.slice(i, i + 20);
		const q = new URLSearchParams({ action: 'query', prop: 'images', titles: chunk.map((c) => c.title).join('|'), imlimit: 'max', format: 'json', redirects: '1' });
		const j = await get(`https://id.wikipedia.org/w/api.php?${q}`);
		const norm = new Map();
		for (const n of [...(j?.query?.normalized ?? []), ...(j?.query?.redirects ?? [])]) norm.set(n.to, n.from);
		for (const page of Object.values(j?.query?.pages ?? {})) {
			let title = page.title;
			while (norm.has(title)) title = norm.get(title);
			const sp = (t) => t.replace(/_/g, ' ');
			const item = chunk.find((c) => sp(c.title) === sp(title));
			if (!item) continue;
			const key = slug(item.name).replace(/-/g, '');
			const imgs = (page.images ?? []).map((x) => x.title.replace(/^(Berkas|File):/, ''));
			const good = imgs.filter((f) => /^(lambang|logo|coat of arms|seal)/i.test(f) && slug(f).replace(/-/g, '').includes(key));
			const f = good.find((x) => /lambang/i.test(x)) ?? good[0];
			if (f) out.set(item.id, f);
		}
		await sleep(1200);
	}
	return out;
}

// ---- data ----
const q = new URLSearchParams({ query: SPARQL, format: 'json' });
const res = await get(`https://query.wikidata.org/sparql?${q}`);
const rows = new Map();
for (const b of res.results.bindings) if (!rows.has(b.item.value)) rows.set(b.item.value, b);

/** @type {{ id: string; name: string; kind: string; prov: string; lat: number; lng: number; logo: string }[]} */
const list = [];
/** sumber lambang per objek wilayah (id baru pasti setelah nama ganda dibedakan) */
const src = new Map();
const missing = [];
for (const b of rows.values()) {
	const kind = b.type.value.endsWith('Q3199141') ? 'kota' : 'kab';
	const name = bare(b.label.value);
	const m = b.coord?.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
	if (!m) {
		console.warn('tanpa koordinat, dilewati:', b.label.value);
		continue;
	}
	const w = { id: `${kind}-${slug(name)}`, name, kind, prov: b.provLabel?.value ?? '', lat: +(+m[2]).toFixed(4), lng: +(+m[1]).toFixed(4), logo: '' };
	list.push(w);
	if (b.emblem) src.set(w, fileOf(b.emblem.value));
	else if (b.article) missing.push({ w, title: decodeURIComponent(b.article.value.split('/wiki/')[1]), name });
}

// DKI Jakarta: satu entri tingkat provinsi (kota administrasinya bukan daerah otonom)
const dki = await get(
	`https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbgetentities', ids: 'Q3630', props: 'claims', format: 'json' })}`
);
const dkiW = { id: 'jakarta', name: 'Jakarta', kind: 'dki', prov: 'DKI Jakarta', lat: -6.2088, lng: 106.8456, logo: '' };
list.push(dkiW);
const dkiEmblem = dki?.entities?.Q3630?.claims?.P94?.[0]?.mainsnak?.datavalue?.value;
if (dkiEmblem) src.set(dkiW, dkiEmblem);

// provinsi yang kosong di Wikidata
const PROV_FIX = { 'kab-ngawi': 'Jawa Timur' };
for (const w of list) if (!w.prov && PROV_FIX[w.id]) w.prov = PROV_FIX[w.id];
const noProv = list.filter((w) => !w.prov).map((w) => w.id);
if (noProv.length) console.warn('tanpa provinsi:', noProv.join(', '));

// id ganda (nama dan jenis sama di provinsi berbeda): tambahkan provinsi
const count = new Map();
for (const w of list) count.set(w.id, (count.get(w.id) ?? 0) + 1);
for (const w of list) if (count.get(w.id) > 1) w.id = `${w.id}-${slug(w.prov)}`;

const fromWiki = await emblemsFromWiki(missing.map((m, i) => ({ id: String(i), title: m.title, name: m.name })));
for (const [i, f] of fromWiki) src.set(missing[+i].w, f);

list.sort((a, b) => a.name.localeCompare(b.name, 'id') || a.kind.localeCompare(b.kind));
const sources = Object.fromEntries(list.filter((w) => src.has(w)).map((w) => [w.id, src.get(w)]));
console.log(`${list.length} wilayah, ${Object.keys(sources).length} punya lambang`);

// ---- lambang ----
const outDir = join(ROOT, 'static', 'lambang');
mkdirSync(outDir, { recursive: true });
/** Kecilkan ke WebP muat di 96x96 (lambang tampil 36x40 px, jadi cukup tajam untuk layar 2x). */
const toWebp = (buf) => sharp(buf, { animated: false }).resize(96, 96, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90 }).toBuffer();

/** URL gambar kecil dari API Commons (50 file per permintaan); Special:FilePath kadang mengabaikan lebar. */
async function thumbUrls(files) {
	const out = new Map();
	for (let i = 0; i < files.length; i += 50) {
		const chunk = files.slice(i, i + 50);
		const q = new URLSearchParams({ action: 'query', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '192', titles: chunk.map((f) => `File:${f}`).join('|'), format: 'json', redirects: '1' });
		const j = await get(`https://commons.wikimedia.org/w/api.php?${q}`);
		const norm = new Map();
		for (const n of [...(j?.query?.normalized ?? []), ...(j?.query?.redirects ?? [])]) norm.set(n.to, n.from);
		for (const page of Object.values(j?.query?.pages ?? {})) {
			let t = page.title;
			while (norm.has(t)) t = norm.get(t);
			const info = page.imageinfo?.[0];
			if (info) out.set(t.replace(/^File:/, '').replace(/_/g, ' '), info.thumburl ?? info.url);
		}
		await sleep(1000);
	}
	return out;
}

let made = 0;
const todo = [];
for (const w of list) {
	const file = sources[w.id];
	if (!file) continue;
	const webp = join(outDir, `${w.id}.webp`);
	if (existsSync(webp)) {
		w.logo = `${w.id}.webp`;
		continue;
	}
	// unduhan lama (PNG/JPG besar): ubah saja di tempat, tanpa mengunduh ulang
	const old = ['png', 'jpg'].map((e) => join(outDir, `${w.id}.${e}`)).find(existsSync);
	if (old) {
		writeFileSync(webp, await toWebp(readFileSync(old)));
		unlinkSync(old);
		w.logo = `${w.id}.webp`;
		made++;
		continue;
	}
	if (!DATA_ONLY) todo.push(w);
}
if (todo.length) {
	const urls = await thumbUrls(todo.map((w) => sources[w.id].replace(/_/g, ' ')));
	for (const w of todo) {
		const url = urls.get(sources[w.id].replace(/_/g, ' '));
		const r = url ? await get(url, 'raw') : null;
		if (!r) {
			console.warn('lambang gagal:', w.id, sources[w.id]);
			continue;
		}
		try {
			writeFileSync(join(outDir, `${w.id}.webp`), await toWebp(Buffer.from(await r.arrayBuffer())));
			w.logo = `${w.id}.webp`;
			made++;
		} catch (e) {
			console.warn('lambang tidak bisa dibaca:', w.id, sources[w.id], e.message);
		}
		await sleep(200);
	}
}
console.log(`${made} lambang dibuat, ${list.filter((w) => w.logo).length} dari ${list.length} wilayah punya lambang`);

writeFileSync(join(ROOT, 'src', 'lib', 'data', 'wilayah.json'), JSON.stringify(list));
mkdirSync(join(ROOT, 'scripts', 'data'), { recursive: true });
writeFileSync(join(ROOT, 'scripts', 'data', 'lambang-sumber.json'), JSON.stringify(sources, null, '\t'));
