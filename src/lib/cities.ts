/**
 * Lokasi bawaan jadwal salat. Daftar lengkap kabupaten/kota ada di src/lib/wilayah.ts; yang ini sengaja
 * terpisah dan kecil karena ikut dimuat oleh state aplikasi di semua halaman.
 */
export interface City {
	id: string;
	name: string;
	lat: number;
	lng: number;
}

/** Sama dengan entri "jakarta" di wilayah.json (dicek oleh tes). */
export const DEFAULT_CITY: City = { id: 'jakarta', name: 'DKI Jakarta', lat: -6.2088, lng: 106.8456 };
