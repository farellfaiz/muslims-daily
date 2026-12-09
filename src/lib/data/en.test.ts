import { describe, expect, it } from 'vitest';
import nu from './doa.json';
import kemenag from './doa-kemenag.json';
import doaEn from './doa-en.json';
import dzikirEn from './dzikir-en.json';
import wirdul from './wirdulLathif.json';
import wirdulEn from './wirdul-en.json';
import { DZIKIR } from './dzikir.ts';
import { SALAT } from './salat.ts';
import { SALAT_RINGKAS } from './salatRingkas.ts';

/** Setiap bacaan yang punya terjemahan Indonesia juga harus punya terjemahan Inggris. */
describe('terjemahan Inggris', () => {
	const EN = doaEn as Record<string, { title: string; parts: Record<string, string> }>;
	const all = [...nu.doa, ...kemenag.doa] as { slug: string; parts: Record<string, string>[] }[];

	it('semua doa punya judul dan terjemahan Inggris', () => {
		const missing: string[] = [];
		for (const d of all) {
			const en = EN[d.slug];
			if (!en?.title) missing.push(`${d.slug}: judul`);
			d.parts.forEach((p, i) => {
				if ('heading' in p ? !en?.parts[i] : p.translation && !p.translationEn && !en?.parts[i]) missing.push(`${d.slug}:${i}`);
			});
		}
		expect(missing).toEqual([]);
	});

	it('tidak ada doa Inggris tanpa pasangan', () => {
		const slugs = new Set(all.map((d) => d.slug));
		expect(Object.keys(EN).filter((s) => !slugs.has(s))).toEqual([]);
	});

	it('dzikir pagi petang dan setelah salat lengkap', () => {
		const D = dzikirEn as Record<string, string>;
		const keys = [
			...DZIKIR.flatMap((d) => [`dzikir:${d.id}`, ...(d.petang ? [`dzikir:${d.id}:petang`] : [])]),
			...SALAT.map((d) => `salat:${d.id}`),
			...SALAT_RINGKAS.map((d) => `ringkas:${d.id}`)
		];
		expect(keys.filter((k) => !D[k]?.trim())).toEqual([]);
		expect(Object.keys(D).filter((k) => !keys.includes(k))).toEqual([]);
	});

	it('Wirdul Lathif lengkap', () => {
		const W = wirdulEn as Record<string, string>;
		const ids = [...wirdul.pagi, ...wirdul.petang].map((x) => String(x.id));
		expect(ids.filter((id) => !W[id]?.trim())).toEqual([]);
	});

	it('tanpa em dash', () => {
		const text = JSON.stringify([doaEn, dzikirEn, wirdulEn]);
		expect(text).not.toContain('—');
	});
});
