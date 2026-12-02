import { describe, expect, it } from 'vitest';
import data from './doa.json';

/** semua string di dalam nilai (rekursif) */
function strings(v: unknown): string[] {
	if (typeof v === 'string') return [v];
	if (Array.isArray(v)) return v.flatMap(strings);
	if (v && typeof v === 'object') return Object.values(v).flatMap(strings);
	return [];
}

describe('data doa', () => {
	const list = (Array.isArray(data) ? data : Object.values(data).flat()) as unknown[];

	it('terisi', () => expect(list.length).toBeGreaterThan(100));

	// Next.js mengirim teks panjang sebagai potongan terpisah dan menulis penunjuknya ("$19") di data.
	// Bila skrip pengambil data lupa menggantinya, kartu doa menampilkan "$19" alih-alih teks Arab.
	it('tidak ada penunjuk potongan teks Next.js yang tertinggal', () => {
		const bad = strings(list).filter((s) => /^\$[0-9a-f]+$/.test(s.trim()));
		expect(bad).toEqual([]);
	});
});
