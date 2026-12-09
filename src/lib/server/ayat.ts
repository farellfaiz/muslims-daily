/**
 * Kumpulan ayat untuk kartu "Ayat hari ini" di beranda. Yang ditulis di sini HANYA nomor surat dan ayat;
 * teks Arab dan terjemahan Kemenag diambil dari static/data/quran/<n>.json (hasil scripts/quran-data.mjs)
 * saat prerender, jadi tidak ada teks yang diketik manual.
 */
import suratList from '../../../static/data/surat.json';
import { quranText, type DailyAyat, type Surat, type SuratData } from '#lib/quran.ts';

/** [surat, ayat awal, ayat akhir?]: ayat pendek yang sering dikutip dan bisa dibaca tanpa konteks panjang. */
const PILIHAN: [number, number, number?][] = [
	[1, 5],
	[2, 45],
	[2, 152],
	[2, 153],
	[2, 156],
	[2, 186],
	[2, 201],
	[3, 8],
	[3, 31],
	[3, 139],
	[3, 200],
	[6, 162],
	[7, 23],
	[9, 51],
	[13, 28],
	[14, 7],
	[16, 97],
	[21, 87],
	[25, 74],
	[29, 45],
	[29, 69],
	[33, 41, 42],
	[39, 53],
	[40, 60],
	[47, 7],
	[49, 13],
	[50, 16],
	[51, 56],
	[55, 13],
	[59, 18],
	[64, 16],
	[65, 3],
	[93, 3, 5],
	[94, 5, 6],
	[103, 1, 3],
	[112, 1, 4],
];

// Dimuat per surat saat dibutuhkan, supaya hanya surat yang dipakai yang dibaca saat prerender.
const FILES = import.meta.glob<SuratData>('../../../static/data/quran/*.json', { import: 'default' });

export async function dailyAyat(): Promise<DailyAyat[]> {
	const surat = suratList as Surat[];
	return Promise.all(
		PILIHAN.map(async ([s, from, to = from]) => {
			const load = FILES[`../../../static/data/quran/${s}.json`];
			if (!load) throw new Error(`surat ${s} tidak ada`);
			const data = await load();
			const info = surat[s - 1];
			const ayat = data.ayat.slice(from - 1, to);
			if (info?.n !== s || ayat.length !== to - from + 1) throw new Error(`ayat ${s}:${from}-${to} tidak ada`);
			return {
				s,
				from,
				to,
				surat: info.nama,
				ayat: ayat.map((v) => ({ ar: quranText(v.w.map((w) => w[0]).join(' ')), t: v.t, e: v.e }))
			};
		})
	);
}
