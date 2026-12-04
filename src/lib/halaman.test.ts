import { describe, expect, it } from 'vitest';
import { pageVerses, PAGES } from './halaman.ts';
import type { PageStarts } from './ibadah.ts';
import startsRaw from '../../static/data/halaman.json';
import surat from '../../static/data/surat.json';

const starts = startsRaw as PageStarts;
const count = (s: number) => surat[s - 1].ayat;

describe('ayat per halaman mushaf', () => {
	it('604 halaman, tiap ayat tepat di satu halaman', () => {
		expect(starts.length).toBe(PAGES);
		let total = 0;
		for (let p = 1; p <= PAGES; p++) total += pageVerses(starts, count, p).length;
		expect(total).toBe(6236);
	});

	it('halaman 1 = Al-Fatihah, halaman 2 = Al-Baqarah 1-5', () => {
		expect(pageVerses(starts, count, 1)).toEqual([1, 2, 3, 4, 5, 6, 7].map((a) => [1, a]));
		expect(pageVerses(starts, count, 2)).toEqual([1, 2, 3, 4, 5].map((a) => [2, a]));
	});

	it('halaman terakhir memuat beberapa surat sampai An-Nas', () => {
		const last = pageVerses(starts, count, PAGES);
		expect(new Set(last.map(([s]) => s))).toEqual(new Set([112, 113, 114]));
		expect(last.at(-1)).toEqual([114, 6]);
	});

	it('nomor di luar 1..604 kosong', () => {
		expect(pageVerses(starts, count, 0)).toEqual([]);
		expect(pageVerses(starts, count, 605)).toEqual([]);
	});
});
