// Unduh nomor halaman mushaf (Madinah, 604 halaman) tiap ayat dari quran.com, lalu simpan awal tiap halaman.
//   node scripts/halaman-data.mjs
//
// Hasil: static/data/halaman.json = [[surat, ayat], ...] untuk halaman 1 sampai 604 (ayat pertama di halaman itu).
// Dipakai tracker baca Al-Qur'an untuk mengubah ayat yang dibaca di aplikasi menjadi jumlah halaman.

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const API = 'https://api.quran.com/api/v4';
const OUT = join(import.meta.dirname, '..', 'static', 'data', 'halaman.json');

async function get(url, tries = 5) {
	for (let i = 1; ; i++) {
		try {
			const r = await fetch(url, { headers: { accept: 'application/json' } });
			if (!r.ok) throw new Error(`HTTP ${r.status}`);
			return await r.json();
		} catch (e) {
			if (i >= tries) throw new Error(`${url}: ${e.message}`);
			await new Promise((res) => setTimeout(res, 1500 * i));
		}
	}
}

const starts = new Map();
for (let n = 1; n <= 114; n++) {
	for (let page = 1; ; page++) {
		const q = new URLSearchParams({ fields: 'page_number', per_page: '50', page: String(page) });
		const j = await get(`${API}/verses/by_chapter/${n}?${q}`);
		for (const v of j.verses) {
			const [s, a] = v.verse_key.split(':').map(Number);
			const p = v.page_number;
			if (!starts.has(p)) starts.set(p, [s, a]);
		}
		if (!j.pagination.next_page) break;
	}
	await new Promise((res) => setTimeout(res, 150));
}
if (starts.size !== 604) throw new Error(`jumlah halaman ${starts.size}, seharusnya 604`);
const list = [...starts].sort((a, b) => a[0] - b[0]).map(([, sa]) => sa);
writeFileSync(OUT, JSON.stringify(list));
console.log(`604 halaman disimpan ke static/data/halaman.json`);
