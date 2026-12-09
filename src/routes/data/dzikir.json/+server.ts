import { json } from '@sveltejs/kit';
import { DZIKIR } from '#lib/data/dzikir.ts';
import { SALAT, SOURCE_NAME, SOURCE_URL } from '#lib/data/salat.ts';
import { SALAT_RINGKAS } from '#lib/data/salatRingkas.ts';
import enRaw from '#lib/data/dzikir-en.json';

/**
 * Terjemahan Inggris (dzikir-en.json), kunci "dzikir:<id>", "dzikir:<id>:petang", "salat:<id>", "ringkas:<id>".
 * Sumbernya Hisnul Muslim edisi Inggris (hisnmuslim.com) dan Saheeh International untuk ayat;
 * yang tidak ada di keduanya diterjemahkan Muslims Daily.
 */
const EN = enRaw as Record<string, string>;
const withEn = <T extends { id: number }>(set: string, items: T[]) =>
	items.map((x) => ({ ...x, translationEn: EN[`${set}:${x.id}`] }));
const dzikir = withEn('dzikir', DZIKIR).map((d) =>
	d.petang ? { ...d, petang: { ...d.petang, translationEn: EN[`dzikir:${d.id}:petang`] } } : d
);

/**
 * Teks dzikir sebagai file statis (dibuat saat build). Data tetap ditulis di src/lib/data,
 * tapi tidak ikut JavaScript halaman: halaman Dzikir membacanya lewat load().
 */
export const prerender = true;

export type DzikirData = {
	source: { url: string; name: string };
	/** versi Al-Azhar (Syifa Budi) */
	salat: typeof SALAT;
	/** versi ringkas dari hadis sahih */
	salatRingkas: typeof SALAT_RINGKAS;
	dzikir: typeof DZIKIR;
};
// Wirdul Lathif (versi kedua pagi petang) ada di /data/wirdul.json, diunduh hanya bila dipilih.

export function GET() {
	return json({
		source: { url: SOURCE_URL, name: SOURCE_NAME },
		salat: withEn('salat', SALAT),
		salatRingkas: withEn('ringkas', SALAT_RINGKAS),
		dzikir
	} satisfies DzikirData);
}
