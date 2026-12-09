import { json } from '@sveltejs/kit';
import wirdulLathif from '#lib/data/wirdulLathif.json';
import enRaw from '#lib/data/wirdul-en.json';

/** Terjemahan Inggris per id bacaan, disusun Muslims Daily (ayat mengikuti Saheeh International). */
const EN = enRaw as Record<string, string>;
const withEn = <T extends { id: string | number }>(items: T[]) => items.map((x) => ({ ...x, translationEn: EN[String(x.id)] as string | undefined }));
const data = { ...wirdulLathif, pagi: withEn(wirdulLathif.pagi), petang: withEn(wirdulLathif.petang) };

/**
 * Wirdul Lathif (versi kedua dzikir pagi petang) sebagai file terpisah: hanya diunduh bila versi ini
 * dipilih, supaya halaman Dzikir tidak membawa sekitar 65 KB data yang jarang dipakai.
 */
export const prerender = true;

export type WirdulData = typeof data;

export function GET() {
	return json(data);
}
