/**
 * Bagian data yang ikut sinkron ke akun, sama dengan nama kunci Persisted (tanpa awalan `md:`).
 * Dipakai bersama oleh aplikasi dan server akun (account/).
 *
 * Yang sengaja tidak ikut: pengaturan notifikasi adzan (langganan push milik tiap perangkat), hitungan
 * dzikir hari ini, sesi baca yang sedang berjalan, dan status tour, panduan pasang, atau offline.
 */
export const SYNC_KEYS = [
	'settings',
	'tracker',
	'ibadah-prefs',
	'ibadah',
	'doa',
	'reading',
	'quran',
	'dzikirPrefs',
	'theme',
	'arfont',
	'baca-last',
	'tanda-ayat',
	'lang',
	'profile'
] as const;

export type SyncKey = (typeof SYNC_KEYS)[number];

/** Batas ukuran satu bagian di server (JSON). Catatan salat bertahun-tahun pun jauh di bawah ini. */
export const SYNC_MAX_BYTES = 512 * 1024;
