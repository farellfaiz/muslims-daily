import { describe, expect, it } from 'vitest';
import { formatSize, missingSurat, netKind, remainingBytes, suratFromUrl, SURAT_COUNT } from './offline.ts';

describe('formatSize', () => {
	it('memakai KB untuk ukuran kecil dan MB berkoma untuk yang besar', () => {
		expect(formatSize(0)).toBe('0 MB');
		expect(formatSize(300)).toBe('1 KB');
		expect(formatSize(12 * 1024)).toBe('12 KB');
		expect(formatSize(1367714)).toBe('1,3 MB');
		expect(formatSize(1367714, true)).toBe('1.3 MB');
	});
});

describe('suratFromUrl', () => {
	it('mengambil nomor surat dari URL lengkap maupun path', () => {
		expect(suratFromUrl('http://localhost:4173/data/quran/36.json')).toBe(36);
		expect(suratFromUrl('/data/quran/114.json')).toBe(114);
	});
	it('menolak URL lain dan nomor di luar 1 sampai 114', () => {
		expect(suratFromUrl('/data/surat.json')).toBeNull();
		expect(suratFromUrl('/data/quran/0.json')).toBeNull();
		expect(suratFromUrl('/data/quran/115.json')).toBeNull();
	});
});

describe('missingSurat dan remainingBytes', () => {
	it('mendaftar surat yang belum tersimpan', () => {
		const left = missingSurat([1, 2, 36]);
		expect(left).toHaveLength(SURAT_COUNT - 3);
		expect(left[0]).toBe(3);
		expect(left).not.toContain(36);
		expect(missingSurat(Array.from({ length: SURAT_COUNT }, (_, i) => i + 1))).toEqual([]);
	});
	it('memperkirakan sisa unduhan sebanding jumlah surat', () => {
		expect(remainingBytes(0, 1140)).toBe(1140);
		expect(remainingBytes(57, 1140)).toBe(570);
		expect(remainingBytes(SURAT_COUNT, 1140)).toBe(0);
	});
});

describe('netKind', () => {
	it('mengutamakan hemat data, lalu jenis koneksi', () => {
		expect(netKind({ type: 'wifi', saveData: true })).toBe('saver');
		expect(netKind({ type: 'wifi' })).toBe('wifi');
		expect(netKind({ type: 'cellular' })).toBe('cellular');
		expect(netKind({})).toBe('unknown');
		expect(netKind(undefined)).toBe('unknown');
	});
});
