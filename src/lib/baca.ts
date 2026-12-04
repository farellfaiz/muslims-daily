/**
 * Sesi baca Al-Qur'an dan ayat tersimpan (bookmark). Fungsi murni, tanpa DOM, supaya bisa dites.
 *
 * Progres baca hanya dicatat lewat sesi: pengguna menekan "Mulai baca", ayat yang dilewati garis baca
 * selama sesi dikumpulkan, lalu saat "Selesai" rentangnya bisa dirapikan sebelum disimpan ke tracker.
 * Membuka ayat sekadar untuk melihat-lihat tidak ikut tercatat.
 */

export interface BacaSession {
	active: boolean;
	/** waktu mulai (ms) */
	start: number;
	/** ayat yang dilewati, "surat:ayat", urut sesuai saat dilewati */
	verses: string[];
}

export const emptySession = (): BacaSession => ({ active: false, start: 0, verses: [] });

export const vkey = (s: number, a: number) => `${s}:${a}`;
export const parseV = (v: string): [number, number] => v.split(':').map(Number) as [number, number];

export function startSession(now: number, s: number, a: number): BacaSession {
	return { active: true, start: now, verses: [vkey(s, a)] };
}

/** Tambah ayat ke sesi yang berjalan; sesi tidak aktif atau ayat yang sudah ada dibiarkan. */
export function addVerse(sess: BacaSession, s: number, a: number): BacaSession {
	const k = vkey(s, a);
	if (!sess.active || sess.verses.includes(k)) return sess;
	return { ...sess, verses: [...sess.verses, k] };
}

export interface Segment {
	s: number;
	from: number;
	to: number;
}

/** Rentang per surat, urut sesuai surat yang pertama kali dibaca di sesi ini. */
export function segments(verses: string[]): Segment[] {
	const out: Segment[] = [];
	for (const v of verses) {
		const [s, a] = parseV(v);
		const seg = out.find((x) => x.s === s);
		if (seg) {
			seg.from = Math.min(seg.from, a);
			seg.to = Math.max(seg.to, a);
		} else out.push({ s, from: a, to: a });
	}
	return out;
}

/** Semua ayat dalam rentang (celah di tengah rentang ikut terhitung). */
export function expand(segs: Segment[]): string[] {
	const out: string[] = [];
	for (const g of segs) for (let a = Math.min(g.from, g.to); a <= Math.max(g.from, g.to); a++) out.push(vkey(g.s, a));
	return out;
}

/** Ayat sesudah (s, a); setelah An-Nas kembali ke Al-Fatihah 1. `count(s)` = jumlah ayat surat s. */
export function nextVerse(s: number, a: number, count: (s: number) => number): { s: number; a: number } {
	if (a < count(s)) return { s, a: a + 1 };
	return s < 114 ? { s: s + 1, a: 1 } : { s: 1, a: 1 };
}

/** Selisih hari kalender antara dua waktu (0 = hari yang sama). */
export function daysAgo(at: number, now: number): number {
	const d = (t: number) => {
		const x = new Date(t);
		return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
	};
	return Math.round((d(now) - d(at)) / 86_400_000);
}

/** Durasi sesi: "08:12", atau "1:02:03" bila lebih dari satu jam. */
export function clockText(ms: number): string {
	const t = Math.max(0, Math.floor(ms / 1000));
	const h = Math.floor(t / 3600);
	const m = Math.floor((t % 3600) / 60);
	const sec = t % 60;
	const two = (n: number) => String(n).padStart(2, '0');
	return h ? `${h}:${two(m)}:${two(sec)}` : `${two(m)}:${two(sec)}`;
}

// ---------- ayat tersimpan ----------

export interface Tanda {
	s: number;
	a: number;
	/** kapan disimpan (ms) */
	at: number;
}

export const hasTanda = (list: Tanda[], s: number, a: number) => list.some((x) => x.s === s && x.a === a);

/** Simpan atau hapus; yang baru disimpan ada di paling atas. */
export function toggleTanda(list: Tanda[], s: number, a: number, now: number): Tanda[] {
	return hasTanda(list, s, a) ? list.filter((x) => !(x.s === s && x.a === a)) : [{ s, a, at: now }, ...list];
}

/** Gabungan bookmark dari cadangan: yang sudah ada dipertahankan, yang baru ditambahkan, urut terbaru dulu. */
export function mergeTanda(current: Tanda[], incoming: Tanda[]): Tanda[] {
	const out = [...current];
	for (const t of incoming) if (!hasTanda(out, t.s, t.a)) out.push(t);
	return out.sort((x, y) => y.at - x.at);
}

/** Bookmark dari file cadangan: buang yang rusak dan yang dobel. */
export function cleanTanda(raw: unknown): Tanda[] {
	if (!Array.isArray(raw)) return [];
	const out: Tanda[] = [];
	for (const t of raw) {
		if (typeof t !== 'object' || t === null) continue;
		const { s, a, at } = t as Record<string, unknown>;
		if (!Number.isInteger(s) || !Number.isInteger(a) || (s as number) < 1 || (s as number) > 114 || (a as number) < 1 || (a as number) > 286) continue;
		if (hasTanda(out, s as number, a as number)) continue;
		out.push({ s: s as number, a: a as number, at: typeof at === 'number' && Number.isFinite(at) ? at : 0 });
	}
	return out;
}

/** Tambah beberapa ayat sekaligus (mis. satu halaman mushaf yang dibalik); sama dengan addVerse berulang. */
export function addVerses(sess: BacaSession, keys: string[]): BacaSession {
	if (!sess.active) return sess;
	const add = keys.filter((k, i) => !sess.verses.includes(k) && keys.indexOf(k) === i);
	return add.length ? { ...sess, verses: [...sess.verses, ...add] } : sess;
}

/**
 * Ayat di satu halaman mushaf yang dihitung dibaca dalam sesi: semua ayat halaman itu sampai `upto` (bila ada),
 * tanpa ayat sebelum ayat awal sesi (bekas lompatan ke ayat tujuan, sama seperti di layar gulir).
 */
export function pageSessionKeys(items: [number, number][], sess: BacaSession, upto?: { s: number; a: number }): string[] {
	const first = sess.verses[0] ? parseV(sess.verses[0]) : null;
	const before = (s: number, a: number, t: [number, number]) => s < t[0] || (s === t[0] && a < t[1]);
	return items
		.filter(([s, a]) => !(first && before(s, a, first) && items.some(([x, y]) => x === first[0] && y === first[1])))
		.filter(([s, a]) => !upto || !before(upto.s, upto.a, [s, a]))
		.map(([s, a]) => vkey(s, a));
}
