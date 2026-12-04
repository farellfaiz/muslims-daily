import { JUZ_URL, SURAT_URL, type Juz, type Surat } from '#lib/quran.ts';
import { PAGES, pageVerses } from '#lib/halaman.ts';
import { loadSurat } from '#lib/mushaf.ts';
import { pageOf, type PageStarts } from '#lib/ibadah.ts';
import { quranLast } from '#lib/state/app.svelte.ts';
import type { PageLoad } from './$types';

// Mode Mushaf: satu layar = satu halaman mushaf Madinah, /quran/mushaf?p=<1..604>. Satu kerangka untuk 604
// halaman (bukan 604 file HTML); seperti halaman surat, isinya dimuat di perangkat: surat yang dibutuhkan
// halaman ini diunduh lalu disimpan untuk offline. Tanpa ?p: lanjut dari posisi terakhir membaca.
export const ssr = false;

export const load: PageLoad = async ({ url, fetch }) => {
	const get = async <T,>(u: string): Promise<T> => {
		const r = await fetch(u);
		if (!r.ok) throw new Error(`${u} gagal dimuat (${r.status})`);
		return r.json();
	};
	const [starts, list, juz] = await Promise.all([get<PageStarts>('/data/halaman.json'), get<Surat[]>(SURAT_URL), get<Juz[]>(JUZ_URL)]);
	const asked = Number(url.searchParams.get('p'));
	const last = quranLast.value;
	const page = Number.isInteger(asked) && asked >= 1 && asked <= PAGES ? asked : last.s ? pageOf(starts, last.s, last.a) : 1;
	// surat di halaman ini sudah siap sebelum halaman tampil, supaya tidak berkedip kosong
	const need = [...new Set(pageVerses(starts, (s) => list[s - 1].ayat, page).map(([s]) => s))];
	const isi = Object.fromEntries(await Promise.all(need.map(async (n) => [n, await loadSurat(n, fetch)] as const)));
	return { page, starts, list, juz, isi };
};
