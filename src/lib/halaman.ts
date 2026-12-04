import type { PageStarts } from './ibadah.ts';

/**
 * Peta awal halaman mushaf (static/data/halaman.json, 4,6 KB, ikut precache). Diunduh sekali per sesi
 * saat pertama dibutuhkan tracker Al-Qur'an atau mode Mushaf; bila gagal, percobaan berikutnya mengunduh ulang.
 */
let p: Promise<PageStarts> | null = null;
export function loadPageStarts(): Promise<PageStarts> {
	return (p ??= fetch('/data/halaman.json').then((r) => {
		if (!r.ok) throw new Error(`halaman.json: ${r.status}`);
		return r.json() as Promise<PageStarts>;
	})).catch((e) => {
		p = null;
		throw e;
	});
}

/** Jumlah halaman mushaf Madinah. */
export const PAGES = 604;

/**
 * Semua ayat di halaman `page` (1..604), urut: dari awal halaman itu sampai sebelum awal halaman berikutnya.
 * `count(s)` = jumlah ayat surat s. Satu halaman bisa memuat beberapa surat (mis. juz 30).
 */
export function pageVerses(starts: PageStarts, count: (s: number) => number, page: number): [number, number][] {
	const out: [number, number][] = [];
	if (page < 1 || page > starts.length) return out;
	let [s, a] = starts[page - 1];
	const [es, ea] = starts[page] ?? [115, 1];
	while (s < es || (s === es && a < ea)) {
		out.push([s, a]);
		if (++a > count(s)) {
			s++;
			a = 1;
		}
	}
	return out;
}
