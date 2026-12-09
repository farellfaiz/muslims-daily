import type { PrayerKey } from './prayer.ts';
import { Persisted } from './state/persisted.svelte.ts';

/**
 * Bahasa antarmuka: Indonesia (bawaan) atau Inggris.
 *
 * Teks ditulis berpasangan langsung di tempatnya: tr('Jadwal salat', 'Prayer times').
 * Karena membaca state, teks ikut berganti begitu bahasa diubah, tanpa muat ulang.
 * Isi doa, dzikir, dan Al-Qur'an punya terjemahan Inggris di datanya sendiri; pilih dengan trText().
 *
 * Halaman diprerender dalam bahasa Indonesia; pengguna bahasa Inggris melihat teks Inggris
 * begitu aplikasi hidup di browser.
 */
export type Lang = 'id' | 'en';

export const lang = new Persisted<{ code: Lang }>('lang', { code: 'id' });

export const isEn = () => lang.value.code === 'en';

/** Pilih teks sesuai bahasa aktif. */
export const tr = (id: string, en: string) => (lang.value.code === 'en' ? en : id);

/** Teks dari data yang punya versi Inggris opsional: Inggris bila bahasa Inggris dan versinya ada. */
export const trText = (id: string, en: string | undefined) => (lang.value.code === 'en' && en ? en : id);

/** Locale untuk Intl (tanggal, angka). */
export const locale = () => (lang.value.code === 'en' ? 'en-GB' : 'id-ID');

const PRAYER_EN: Record<PrayerKey, string> = {
	subuh: 'Fajr',
	dzuhur: 'Dhuhr',
	ashar: 'Asr',
	maghrib: 'Maghrib',
	isya: 'Isha'
};
const PRAYER_ID: Record<PrayerKey, string> = {
	subuh: 'Subuh',
	dzuhur: 'Dzuhur',
	ashar: 'Ashar',
	maghrib: 'Maghrib',
	isya: 'Isya'
};

/** Nama salat sesuai bahasa: Subuh / Fajr. */
export const prayerName = (key: PrayerKey) => (lang.value.code === 'en' ? PRAYER_EN : PRAYER_ID)[key];

/** Nama tempat untuk ditampilkan: lokasi GPS ("Lokasi saya") ikut bahasa aktif, kota tetap namanya. */
export const placeLabel = (s: { place: string; label: string }) =>
	// Jakarta selalu ditulis ringkas, termasuk pengaturan yang sempat menyimpan label "DKI Jakarta".
	s.place === 'gps' ? tr('Lokasi saya', 'My location') : s.place === 'jakarta' ? 'Jakarta' : s.label;

export const LANGS: { code: Lang; label: string }[] = [
	{ code: 'id', label: 'Indonesia' },
	{ code: 'en', label: 'English' }
];
