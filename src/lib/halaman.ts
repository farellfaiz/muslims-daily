import type { PageStarts } from './ibadah.ts';

/**
 * Peta awal halaman mushaf (static/data/halaman.json, 4,6 KB, ikut precache). Diunduh sekali per sesi
 * saat pertama dibutuhkan tracker Al-Qur'an; bila gagal, percobaan berikutnya mengunduh ulang.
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
