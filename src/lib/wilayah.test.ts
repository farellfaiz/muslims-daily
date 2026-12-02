import { describe, expect, it } from 'vitest';
import { DEFAULT_CITY } from './cities.ts';
import { DEFAULT_WILAYAH, WILAYAH, distanceKm, nearestWilayah, wilayahById, wilayahName } from './wilayah.ts';

// 24 kota pilihan sebelum versi 1.5; pengaturan lama menyimpan id ini
const OLD_IDS = [
	'banda-aceh', 'medan', 'padang', 'pekanbaru', 'palembang', 'pangkalpinang', 'bandar-lampung', 'jakarta',
	'bogor', 'bandung', 'semarang', 'yogyakarta', 'surabaya', 'malang', 'denpasar', 'mataram', 'pontianak',
	'banjarmasin', 'balikpapan', 'samarinda', 'makassar', 'manado', 'ambon', 'jayapura'
];

describe('wilayah', () => {
	it('memuat semua kabupaten/kota dengan id unik, provinsi, dan koordinat di Indonesia', () => {
		expect(WILAYAH.length).toBeGreaterThan(500);
		expect(new Set(WILAYAH.map((w) => w.id)).size).toBe(WILAYAH.length);
		for (const w of WILAYAH) {
			expect(w.prov, w.id).not.toBe('');
			expect(w.lat, w.id).toBeGreaterThan(-11.5);
			expect(w.lat, w.id).toBeLessThan(6.5);
			expect(w.lng, w.id).toBeGreaterThan(94.5);
			expect(w.lng, w.id).toBeLessThan(141.5);
		}
	});

	it('file lambang yang disebut data benar-benar ada', () => {
		const files = new Set(Object.keys(import.meta.glob('../../static/lambang/*')).map((f) => f.split('/').pop()));
		for (const w of WILAYAH) if (w.logo) expect(files.has(w.logo), w.logo).toBe(true);
	});

	it('id lama dari daftar 24 kota tetap menemukan kotanya', () => {
		for (const id of OLD_IDS) expect(wilayahById(id), id).toBeDefined();
		expect(wilayahName(wilayahById('bogor')!)).toBe('Kota Bogor');
		expect(wilayahById('jakarta')?.kind).toBe('dki');
		expect(wilayahName(wilayahById('jakarta')!)).toBe('DKI Jakarta');
	});

	it('kota bawaan sama dengan entri Jakarta', () => {
		expect(DEFAULT_WILAYAH.id).toBe(DEFAULT_CITY.id);
		expect([DEFAULT_WILAYAH.lat, DEFAULT_WILAYAH.lng]).toEqual([DEFAULT_CITY.lat, DEFAULT_CITY.lng]);
	});

	it('jarak dan wilayah terdekat', () => {
		// Jakarta ke Bandung sekitar 120 km
		expect(Math.round(distanceKm(-6.2088, 106.8456, -6.9175, 107.6191) / 10)).toBe(12);
		expect(nearestWilayah(-7.2575, 112.7521)?.id).toBe('kota-surabaya');
		// tengah Samudra Hindia: tidak ada wilayah dalam 40 km
		expect(nearestWilayah(-15, 100)).toBeUndefined();
	});
});
