/**
 * Semua kabupaten dan kota di Indonesia untuk pemilih lokasi (data dari scripts/wilayah-data.mjs, sumber
 * Wikidata). DKI Jakarta satu entri, karena kota administrasinya tidak otonom.
 *
 * Lambang daerah disimpan di static/lambang/ dan diunduh hanya saat daerahnya dipakai; bendera negara di
 * static/flags/ (dari paket flag-icons) dengan cara yang sama. Keduanya tidak di-precache.
 */
import raw from './data/wilayah.json';

export type WilayahKind = 'kab' | 'kota' | 'dki';

export interface Wilayah {
	id: string;
	/** nama tanpa awalan, mis. "Bogor" */
	name: string;
	kind: WilayahKind;
	prov: string;
	lat: number;
	lng: number;
	/** nama file lambang di static/lambang/, kosong bila tidak ada */
	logo: string;
}

export const WILAYAH = raw as Wilayah[];

const byId = new Map(WILAYAH.map((w) => [w.id, w]));

/**
 * Cari wilayah lewat id. Id lama dari daftar 24 kota sebelum versi 1.5 ("bogor", "medan") dipetakan
 * ke kotanya ("kota-bogor"), jadi pengaturan yang sudah tersimpan tetap jalan.
 */
export function wilayahById(id: string): Wilayah | undefined {
	return byId.get(id) ?? byId.get(LEGACY[id] ?? `kota-${id}`);
}
/** id lama yang ejaannya berbeda dengan Wikidata */
const LEGACY: Record<string, string> = { pangkalpinang: 'kota-pangkal-pinang' };

/** "Kota Bogor", "Kabupaten Bogor", atau "Jakarta" */
export function wilayahName(w: Wilayah): string {
	if (w.kind === 'kota') return `Kota ${w.name}`;
	if (w.kind === 'kab') return `Kabupaten ${w.name}`;
	// Jadwal Jakarta seragam untuk seluruh provinsi, jadi satu pilihan saja: DKI Jakarta.
	if (w.kind === 'dki') return `DKI ${w.name}`;
	return w.name;
}

export const DEFAULT_WILAYAH = byId.get('jakarta')!;

/** Jarak dua titik dalam km (rumus haversine). */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
	const rad = Math.PI / 180;
	const dLat = (lat2 - lat1) * rad;
	const dLng = (lng2 - lng1) * rad;
	const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
	return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/**
 * Wilayah dengan titik pusat terdekat, bila jaraknya tidak lebih dari `maxKm`. Titik pusat dari Wikidata,
 * jadi untuk kabupaten yang luas ini perkiraan; cukup untuk memilih lambang dari lokasi GPS.
 */
export function nearestWilayah(lat: number, lng: number, maxKm = 40): Wilayah | undefined {
	let best: Wilayah | undefined;
	let bestKm = maxKm;
	for (const w of WILAYAH) {
		const d = distanceKm(lat, lng, w.lat, w.lng);
		if (d <= bestKm) {
			best = w;
			bestKm = d;
		}
	}
	return best;
}

export const logoUrl = (w: Wilayah) => (w.logo ? `/lambang/${w.logo}` : '');
export const flagUrl = (iso2: string) => `/flags/${iso2.toLowerCase()}.svg`;
