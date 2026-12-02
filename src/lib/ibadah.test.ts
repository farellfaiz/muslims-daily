import { describe, expect, it } from 'vitest';
import {
	addRead,
	cleanIbadahLog,
	cleanIbadahPrefs,
	defaultIbadahPrefs,
	habitStreak,
	mergeIbadah,
	pageOf,
	prayerStreak,
	puasaOn,
	quranAmount,
	series,
	setQuranManual,
	setSedekah,
	suggestPuasa,
	summarize,
	sunnahDone,
	togglePuasa,
	toggleSunnah,
	type PageStarts
} from './ibadah.ts';
import { emptyTracker, togglePrayer } from './tracker.ts';

const K = '2026-11-30';
// tiga halaman awal mushaf: Al-Fatihah, Al-Baqarah 1, Al-Baqarah 6
const STARTS: PageStarts = [
	[1, 1],
	[2, 1],
	[2, 6]
];

describe('catatan harian', () => {
	it('sunnah bisa dicentang dan dibatalkan; hari kosong dihapus', () => {
		let log = toggleSunnah({}, K, 'dhuha');
		expect(log[K].s).toEqual(['dhuha']);
		log = toggleSunnah(log, K, 'dhuha');
		expect(log[K]).toBeUndefined();
	});

	it('rawatib dihitung satu bila salah satu waktunya dikerjakan', () => {
		const log = toggleSunnah(toggleSunnah({}, K, 'b-maghrib'), K, 'dhuha');
		expect(sunnahDone(log[K], ['dhuha', 'tahajjud', 'rawatib'])).toBe(2);
	});

	it("Al-Qur'an: manual + otomatis, per halaman atau ayat", () => {
		let log = setQuranManual({}, K, 'halaman', 2);
		log = addRead(log, K, ['2:1', '2:2', '2:7']);
		// 2:1 dan 2:2 di halaman 2, 2:7 di halaman 3 -> 2 halaman dari aplikasi
		expect(quranAmount(log[K], 'halaman', STARTS)).toEqual({ total: 4, auto: 2 });
		expect(quranAmount(log[K], 'ayat', STARTS)).toEqual({ total: 3, auto: 3 });
		expect(setQuranManual(log, K, 'halaman', -5)[K].qp).toBeUndefined();
	});

	it('ayat yang sama tidak dihitung dua kali', () => {
		const log = addRead(addRead({}, K, ['1:1', '1:2']), K, ['1:2']);
		expect(log[K].read).toHaveLength(2);
	});

	it('halaman dari peta awal halaman', () => {
		expect(pageOf(STARTS, 1, 7)).toBe(1);
		expect(pageOf(STARTS, 2, 5)).toBe(2);
		expect(pageOf(STARTS, 2, 6)).toBe(3);
		expect(pageOf(STARTS, 114, 1)).toBe(3);
	});

	it('puasa dan sedekah', () => {
		let log = togglePuasa({}, K, 'senin-kamis');
		expect(log[K].puasa).toBe('senin-kamis');
		log = setSedekah(log, K, 0);
		expect(log[K].sedekah).toBe(0);
		log = setSedekah(log, K, 25000);
		expect(log[K].sedekah).toBe(25000);
		log = setSedekah(togglePuasa(log, K, 'senin-kamis'), K, undefined);
		expect(log[K]).toBeUndefined();
	});
});

describe('saran jenis puasa', () => {
	it('Senin dan Kamis di luar tanggal khusus', () => {
		// 2026-11-30 Senin
		expect(['senin-kamis', 'ayyamul-bidh']).toContain(suggestPuasa(new Date(2026, 10, 30)));
	});
	it('Ramadan', () => {
		// 10 Maret 2025 sekitar 10 Ramadan 1446
		expect(suggestPuasa(new Date(2025, 2, 10))).toBe('ramadan');
		expect(puasaOn(new Date(2025, 2, 10))).toEqual(['ramadan']);
	});
	it('hanya jenis yang dipilih pengguna', () => {
		// Senin 30 Nov 2026: Senin-Kamis
		expect(suggestPuasa(new Date(2026, 10, 30), ['senin-kamis'])).toBe('senin-kamis');
		expect(suggestPuasa(new Date(2026, 10, 30), ['arafah'])).toBeNull();
		// Selasa 1 Des 2026: tidak ada Senin-Kamis
		expect(suggestPuasa(new Date(2026, 11, 1), ['senin-kamis'])).toBeNull();
	});
});

describe('streak dan seri', () => {
	const today = new Date(2026, 10, 30, 12);
	it('streak per salat, hari ini yang belum tidak memutus', () => {
		let t = emptyTracker();
		for (const k of ['2026-11-27', '2026-11-28', '2026-11-29']) t = togglePrayer(t, k, 'subuh');
		expect(prayerStreak(t, today, 'subuh')).toBe(3);
		t = togglePrayer(t, '2026-11-28', 'subuh');
		expect(prayerStreak(t, today, 'subuh')).toBe(1);
		expect(prayerStreak(t, today, 'isya')).toBe(0);
	});

	it('streak kebiasaan', () => {
		let log = toggleSunnah({}, '2026-11-29', 'dhuha');
		log = toggleSunnah(log, '2026-11-28', 'dhuha');
		expect(habitStreak(log, today, (d) => !!d?.s?.includes('dhuha'))).toBe(2);
	});

	it('seri dan ringkasan untuk chart', () => {
		const prefs = { ...defaultIbadahPrefs(), tracked: ['wajib', 'quran', 'sedekah'] as const, sunnah: ['dhuha' as const] };
		let t = emptyTracker();
		t = togglePrayer(togglePrayer(t, K, 'subuh'), K, 'dzuhur');
		let log = setQuranManual({}, K, 'halaman', 3);
		log = setSedekah(log, K, 10000);
		const pts = series(t, log, { ...prefs, tracked: [...prefs.tracked] }, today, 7, STARTS);
		expect(pts).toHaveLength(7);
		expect(pts[6].wajib).toBeCloseTo(0.4);
		const sum = summarize(pts);
		expect(sum.quran).toBe(3);
		expect(sum.sedekahTotal).toBe(10000);
		expect(sum.sedekahDays).toBe(1);
	});
});

describe('cadangan', () => {
	it('membersihkan isi yang tidak dikenal', () => {
		const log = cleanIbadahLog({
			'2026-11-30': { s: ['dhuha', 'x'], qp: -3, qa: 12, read: ['2:255', 'zz'], puasa: 'lain', sedekah: 'banyak' },
			salah: { s: ['dhuha'] },
			'2026-11-29': { s: [] }
		});
		expect(log).toEqual({ '2026-11-30': { s: ['dhuha'], qa: 12, read: ['2:255'], puasa: 'lain' } });
	});

	it('prefs lama atau rusak', () => {
		expect(cleanIbadahPrefs('x')).toBeNull();
		const p = cleanIbadahPrefs({ tracked: ['quran', 'apa'], quranUnit: 'ayat', quranGoal: 10 });
		expect(p).toMatchObject({ tracked: ['quran'], setup: true, quranUnit: 'ayat', quranGoal: 10 });
	});

	it('menggabungkan dua catatan', () => {
		const a = toggleSunnah(setQuranManual({}, K, 'halaman', 2), K, 'dhuha');
		const b = toggleSunnah(setQuranManual({}, K, 'halaman', 5), K, 'witir');
		const m = mergeIbadah(a, b);
		expect(m[K].qp).toBe(5);
		expect(m[K].s?.sort()).toEqual(['dhuha', 'witir']);
	});
});
