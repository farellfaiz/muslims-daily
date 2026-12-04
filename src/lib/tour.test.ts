import { describe, expect, it } from 'vitest';
import { cardTop, GAP, spotlight, TOUR_FULL, TOUR_FULL_MUSHAF, TOUR_SHORT, tourSteps } from './tour.ts';

/** isi semua file .svelte di src, untuk memastikan setiap target tour benar-benar ada */
const sources = Object.values(
	import.meta.glob<string>('/src/**/*.svelte', { query: '?raw', import: 'default', eager: true })
);

for (const [name, steps] of [
	['singkat', TOUR_SHORT],
	['lengkap', TOUR_FULL],
	['lengkap mushaf', TOUR_FULL_MUSHAF]
] as const) {
	describe(`langkah tour ${name}`, () => {
		it('menemukan file komponen', () => expect(sources.length).toBeGreaterThan(20));

		it('setiap target punya elemen data-tour di kode', () => {
			for (const s of steps) {
				// ditulis langsung (data-tour="x") atau lewat ekspresi (data-tour={i === 0 ? 'x' : undefined})
				const re = new RegExp(`data-tour=(\\{[^}]*)?["']${s.target}["']`);
				expect(sources.some((src) => re.test(src)), s.target).toBe(true);
			}
		});

		it('target unik dan langkah terakhir menunjuk tombol ulang tour', () => {
			expect(new Set(steps.map((s) => s.target)).size).toBe(steps.length);
			expect(steps.at(-1)!.target).toBe('tour');
		});

		it('teks tanpa em dash', () => {
			for (const s of steps) expect(s.title + s.body).not.toMatch(/—/);
		});

		it('teks Inggris terisi dan tanpa em dash', () => {
			for (const s of steps) {
				expect(s.titleEn.trim(), s.target).not.toBe('');
				expect(s.bodyEn.trim(), s.target).not.toBe('');
				expect(s.titleEn + s.bodyEn, s.target).not.toMatch(/—/);
			}
		});
	});
}

describe('dua versi tour', () => {
	it('tour lengkap mengikuti tampilan baca, panjangnya sama', () => {
		expect(tourSteps('full', 'mushaf')).toBe(TOUR_FULL_MUSHAF);
		expect(tourSteps('full', 'gulir')).toBe(TOUR_FULL);
		expect(tourSteps('short', 'mushaf')).toBe(TOUR_SHORT);
		expect(TOUR_FULL_MUSHAF.length).toBe(TOUR_FULL.length);
		expect(TOUR_FULL_MUSHAF.some((s) => s.route?.startsWith('/quran/1'))).toBe(false);
	});

	it('tour singkat lebih pendek', () => {
		expect(TOUR_SHORT.length).toBeLessThan(TOUR_FULL.length);
	});

	it('target cadangan (fallback) juga ada di kode', () => {
		for (const s of [...TOUR_SHORT, ...TOUR_FULL]) {
			if (!s.fallback) continue;
			expect(sources.some((src) => src.includes(`data-tour="${s.fallback}"`)), s.fallback).toBe(true);
		}
	});
});

describe('cardTop', () => {
	const spot = { top: 100, left: 10, width: 300, height: 80 };

	it('di bawah sorotan bila muat', () => {
		expect(cardTop(spot, 150, 800)).toBe(100 + 80 + GAP);
	});

	it('di atas sorotan bila bawah tertutup navigasi', () => {
		const low = { ...spot, top: 600 };
		expect(cardTop(low, 150, 800, 90)).toBe(600 - GAP - 150);
	});

	it('menempel di atas layar bila sorotan setinggi layar', () => {
		const tall = { ...spot, top: 20, height: 760 };
		expect(cardTop(tall, 150, 800, 90)).toBe(GAP);
	});
});

describe('spotlight', () => {
	it('menambah jarak dan tetap di dalam layar', () => {
		expect(spotlight({ top: 2, left: 0, width: 375, height: 50 }, 375, 800)).toEqual({ top: 4, left: 4, width: 367, height: 56 });
	});
});
