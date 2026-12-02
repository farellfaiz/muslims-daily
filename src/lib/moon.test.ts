import { describe, expect, it } from 'vitest';
import { illumination, litPath, moonAge, moonPhase, nextMainPhase, SYNODIC } from './moon.ts';

describe('fase bulan', () => {
	it('umur bulan cocok dengan bulan baru dan purnama yang diketahui', () => {
		// bulan baru 17 Februari 2026 12.01 UTC, purnama 3 Maret 2026 11.38 UTC
		const nb = moonAge(new Date(Date.UTC(2026, 1, 17, 12, 1)));
		expect(Math.min(nb, SYNODIC - nb)).toBeLessThan(0.6);
		expect(Math.abs(moonAge(new Date(Date.UTC(2026, 2, 3, 11, 38))) - SYNODIC / 2)).toBeLessThan(0.8);
	});

	it('nama fase dan bagian terang', () => {
		expect(moonPhase(0.3)).toBe('baru');
		expect(moonPhase(4)).toBe('sabit-awal');
		expect(moonPhase(7.4)).toBe('separuh-awal');
		expect(moonPhase(14.8)).toBe('purnama');
		expect(moonPhase(22.1)).toBe('separuh-akhir');
		expect(moonPhase(26)).toBe('sabit-akhir');
		expect(illumination(0)).toBeCloseTo(0);
		expect(illumination(SYNODIC / 2)).toBeCloseTo(1);
	});

	it('sisi terang di kanan saat membesar, di kiri saat mengecil', () => {
		// busur luar searah jarum jam (lewat kanan) saat membesar
		expect(litPath(4, 20, 20, 10)).toMatch(/^M20 10A10 10 0 0 1 /);
		expect(litPath(26, 20, 20, 10)).toMatch(/^M20 10A10 10 0 0 0 /);
	});

	it('fase utama berikutnya: empat titik, yang terdekat di depan', () => {
		expect(nextMainPhase(2)).toMatchObject({ phase: 'separuh-awal' });
		expect(nextMainPhase(2).days).toBeCloseTo(SYNODIC / 4 - 2, 5);
		expect(nextMainPhase(10).phase).toBe('purnama');
		expect(nextMainPhase(22.4).phase).toBe('baru');
		// kurang dari sehari ke purnama: purnama sudah fase sekarang, berikutnya separuh akhir
		expect(nextMainPhase(SYNODIC / 2 - 0.6).phase).toBe('separuh-akhir');
		expect(nextMainPhase(22.1)).toMatchObject({ phase: 'baru' });
	});
});
