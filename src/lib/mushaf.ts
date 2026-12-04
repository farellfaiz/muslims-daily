/**
 * Mode Mushaf: isi surat untuk halaman mushaf. Satu halaman bisa memuat beberapa surat, jadi file surat
 * (static/data/quran/<n>.json) dimuat per kebutuhan lalu dipakai ulang selama aplikasi terbuka. Service worker
 * menyimpannya di cache `quran-surat`, jadi halaman yang suratnya pernah dibuka tetap bisa dibaca offline.
 */
import { suratUrl, type SuratData } from './quran.ts';

const cache = new Map<number, Promise<SuratData | null>>();

/** Isi surat n, atau null bila belum tersimpan dan sedang offline (dicoba lagi pada panggilan berikutnya). */
export function loadSurat(n: number, f: typeof fetch = fetch): Promise<SuratData | null> {
	let p = cache.get(n);
	if (!p) {
		p = f(suratUrl(n))
			.then((r) => (r.ok ? (r.json() as Promise<SuratData>) : null))
			.catch(() => null)
			.then((d) => {
				if (!d) cache.delete(n);
				return d;
			});
		cache.set(n, p);
	}
	return p;
}

/** Tautan ke halaman mushaf, dengan ayat tujuan (disorot sebentar) dan ?baca=1 untuk langsung memulai sesi. */
export const halHref = (page: number, s?: number, a?: number, baca = false) =>
	`/quran/mushaf?p=${page}${baca ? '&baca=1' : ''}${s && a ? `#a${s}-${a}` : ''}`;
