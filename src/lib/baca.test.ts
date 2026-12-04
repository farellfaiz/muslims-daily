import { describe, expect, it } from 'vitest';
import { addVerse, addVerses, clockText, daysAgo, emptySession, expand, hasTanda, nextVerse, pageSessionKeys, segments, startSession, toggleTanda } from './baca.ts';

describe('sesi baca', () => {
	it('mulai dari ayat yang sedang dibaca dan mengumpulkan ayat tanpa duplikat', () => {
		let s = startSession(1000, 17, 2);
		s = addVerse(s, 17, 3);
		s = addVerse(s, 17, 3);
		s = addVerse(s, 17, 4);
		expect(s.verses).toEqual(['17:2', '17:3', '17:4']);
		expect(s.start).toBe(1000);
	});

	it('tidak mencatat apa pun bila sesi tidak aktif', () => {
		const s = emptySession();
		expect(addVerse(s, 1, 1)).toBe(s);
	});

	it('rentang per surat, celah di tengah ikut terhitung', () => {
		const segs = segments(['17:2', '17:5', '17:3', '18:1', '18:2']);
		expect(segs).toEqual([
			{ s: 17, from: 2, to: 5 },
			{ s: 18, from: 1, to: 2 }
		]);
		expect(expand(segs)).toEqual(['17:2', '17:3', '17:4', '17:5', '18:1', '18:2']);
	});

	it('rentang terbalik tetap dihitung benar', () => {
		expect(expand([{ s: 1, from: 3, to: 1 }])).toEqual(['1:1', '1:2', '1:3']);
	});

	it('ayat berikutnya pindah surat di akhir surat, lalu kembali ke awal setelah An-Nas', () => {
		const count = (s: number) => (s === 1 ? 7 : s === 114 ? 6 : 10);
		expect(nextVerse(1, 3, count)).toEqual({ s: 1, a: 4 });
		expect(nextVerse(1, 7, count)).toEqual({ s: 2, a: 1 });
		expect(nextVerse(114, 6, count)).toEqual({ s: 1, a: 1 });
	});

	it('durasi dan selisih hari', () => {
		expect(clockText(492_000)).toBe('08:12');
		expect(clockText(3_723_000)).toBe('1:02:03');
		const now = new Date(2026, 11, 2, 9).getTime();
		expect(daysAgo(new Date(2026, 11, 2, 1).getTime(), now)).toBe(0);
		expect(daysAgo(new Date(2026, 11, 1, 23).getTime(), now)).toBe(1);
	});
});

describe('ayat tersimpan', () => {
	it('simpan lalu hapus; yang baru di atas', () => {
		let l = toggleTanda([], 17, 3, 1);
		l = toggleTanda(l, 2, 255, 2);
		expect(l.map((x) => `${x.s}:${x.a}`)).toEqual(['2:255', '17:3']);
		expect(hasTanda(l, 17, 3)).toBe(true);
		l = toggleTanda(l, 17, 3, 3);
		expect(hasTanda(l, 17, 3)).toBe(false);
	});
});

describe('ayat tersimpan di cadangan', () => {
	it('gabung tanpa dobel, terbaru dulu, dan buang isi yang rusak', async () => {
		const { mergeTanda, cleanTanda } = await import('./baca.ts');
		const cur = [{ s: 17, a: 3, at: 5 }];
		const inc = cleanTanda([{ s: 17, a: 3, at: 1 }, { s: 2, a: 255, at: 9 }, { s: 200, a: 1, at: 1 }, 'x', { s: 2, a: 255, at: 2 }]);
		expect(inc).toEqual([
			{ s: 17, a: 3, at: 1 },
			{ s: 2, a: 255, at: 9 }
		]);
		expect(mergeTanda(cur, inc)).toEqual([
			{ s: 2, a: 255, at: 9 },
			{ s: 17, a: 3, at: 5 }
		]);
	});
});

describe('sesi baca di mode Mushaf', () => {
	const page: [number, number][] = [
		[2, 1],
		[2, 2],
		[2, 3],
		[2, 4],
		[2, 5]
	];
	it('menambah satu halaman sekaligus tanpa duplikat', () => {
		const s = addVerses(startSession(0, 2, 1), ['2:1', '2:2', '2:2', '2:3']);
		expect(s.verses).toEqual(['2:1', '2:2', '2:3']);
		const off = emptySession();
		expect(addVerses(off, ['1:1'])).toBe(off);
	});
	it('ayat sebelum ayat awal sesi di halaman yang sama tidak dihitung', () => {
		expect(pageSessionKeys(page, startSession(0, 2, 3))).toEqual(['2:3', '2:4', '2:5']);
		// halaman lain: semua ayat
		expect(pageSessionKeys(page, startSession(0, 1, 7))).toEqual(['2:1', '2:2', '2:3', '2:4', '2:5']);
	});
	it('"Selesai di ayat ini" berhenti di ayat itu', () => {
		expect(pageSessionKeys(page, startSession(0, 2, 2), { s: 2, a: 4 })).toEqual(['2:2', '2:3', '2:4']);
	});
});
