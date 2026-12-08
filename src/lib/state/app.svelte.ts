import { DEFAULT_CITY } from '#lib/cities.ts';
import { addDays } from '#lib/date.ts';
import { IMSAK_MINUTES, timesFor, type Adjust, type DayTimes, type MadhabKey, type MethodKey } from '#lib/prayer.ts';
import { emptyTracker, type TrackerData } from '#lib/tracker.ts';
import { defaultIbadahPrefs, type IbadahLog, type IbadahPrefs } from '#lib/ibadah.ts';
import { emptyProgress, type DzikirProgress } from '#lib/dzikirProgress.ts';
import { Persisted } from './persisted.svelte.ts';
import { DEFAULT_DZIKIR_PREFS, type DzikirPrefs } from '#lib/salatVersi.ts';
import type { Koleksi } from '#lib/koleksi.ts';
import { DEFAULT_ARABIC_FONT, type ArabicFontKey } from '#lib/arabicFont.ts';

export interface Settings {
	/** id kota dari daftar, atau 'gps' bila memakai lokasi perangkat */
	place: string;
	label: string;
	lat: number;
	lng: number;
	method: MethodKey;
	madhab: MadhabKey;
	/** koreksi manual per salat, dalam menit */
	adjust: Adjust;
	/** menit imsak sebelum Subuh */
	imsak: number;
}

export interface DoaPrefs {
	view: 'card' | 'list';
	sort: 'kat' | 'az' | 'short' | 'long';
	favs: number[];
	/** doa yang ditandai sudah dibaca, per tanggal (hanya hari ini yang dipakai) */
	readOn: string;
	read: number[];
	/** koleksi doa pribadi */
	koleksi: Koleksi[];
}

export interface ReadingPrefs {
	lat: boolean;
	tr: boolean;
	wbw: boolean;
	size: number;
	/** pilihan tampilan juga dibuka di bilah lengket surat saat bilah atas sudah tergulir (bawaan: tertutup) */
	opts: boolean;
	/** tampilan baca Al-Qur'an: gulir per surat, atau mushaf (satu layar = satu halaman Madinah) */
	view: 'gulir' | 'mushaf';
}

export const settings = new Persisted<Settings>('settings', {
	place: DEFAULT_CITY.id,
	label: DEFAULT_CITY.name,
	lat: DEFAULT_CITY.lat,
	lng: DEFAULT_CITY.lng,
	method: 'kemenag',
	madhab: 'syafii',
	adjust: {},
	imsak: IMSAK_MINUTES
});

export const tracker = new Persisted<TrackerData>('tracker', emptyTracker());

/** Ibadah yang dipilih untuk dicatat dan pengaturannya (lihat src/lib/ibadah.ts). */
export const ibadahPrefs = new Persisted<IbadahPrefs>('ibadah-prefs', defaultIbadahPrefs());
/** Catatan harian salat sunnah, Al-Qur'an, puasa, dan sedekah. Salat wajib tetap di `tracker`. */
export const ibadah = new Persisted<IbadahLog>('ibadah', {});

export const doaPrefs = new Persisted<DoaPrefs>('doa', {
	view: 'card',
	sort: 'kat',
	favs: [],
	readOn: '',
	read: [],
	koleksi: []
});

/** Ukuran huruf Arab: bawaan, batas, dan langkah tombol A−/A+. Berlaku untuk semua teks Arab (lihat --ar-scale). */
export const AR_SIZE = { def: 30, min: 22, max: 46, step: 3 } as const;
export const clampArSize = (n: number) => Math.min(AR_SIZE.max, Math.max(AR_SIZE.min, Math.round(n)));

export const reading = new Persisted<ReadingPrefs>('reading', { lat: true, tr: true, wbw: false, size: AR_SIZE.def, opts: false, view: 'gulir' });

/** Posisi terakhir membaca Al-Qur'an: surat dan ayat (0 = belum pernah). */
export const quranLast = new Persisted<{ s: number; a: number }>('quran', { s: 0, a: 0 });

/** Pengaturan dzikir: versi setelah salat (bawaan Ringkas), jumlah tasbih, getar, geser otomatis. */
export const dzikirPrefs = new Persisted<DzikirPrefs>('dzikirPrefs', DEFAULT_DZIKIR_PREFS);

/** Nama panggilan pengguna (opsional), dipakai untuk menyapa. Ikut sinkron akun. */
export const profile = new Persisted<{ name: string }>('profile', { name: '' });

/** Hitungan dzikir pagi dan petang hari ini. */
export const dzikirProgress = new Persisted<DzikirProgress>('dzikir', emptyProgress());

export type ThemeMode = 'system' | 'light' | 'dark';
/** Tema tampilan. 'system' mengikuti pengaturan HP. Dibaca juga oleh skrip kecil di app.html. */
export const theme = new Persisted<{ mode: ThemeMode }>('theme', { mode: 'light' });

/**
 * Huruf Arab pilihan (lihat src/lib/arabicFont.ts). `key` dibaca juga oleh skrip kecil di app.html;
 * `preview`: kartu pratinjau di Lainnya > Huruf Arab sedang terbuka (bawaan: tertutup).
 */
export const arabicFont = new Persisted<{ key: ArabicFontKey; preview: boolean }>('arfont', {
	key: DEFAULT_ARABIC_FONT,
	preview: false
});

/** Kapan terakhir pengguna menyimpan file cadangan (ISO). Kosong = belum pernah. */
export const backupMeta = new Persisted<{ lastAt: string }>('backup', { lastAt: '' });

/**
 * Jam bersama untuk seluruh aplikasi. Null saat prerender (server tidak tahu jam pengguna),
 * lalu terisi begitu halaman hidup di browser. Berdetak tiap detik hanya saat tab terlihat.
 */
class Clock {
	now = $state<Date | null>(null);
	#timer: ReturnType<typeof setInterval> | undefined;

	start() {
		const tick = () => (this.now = new Date());
		const run = () => {
			clearInterval(this.#timer);
			if (document.visibilityState === 'visible') {
				tick();
				this.#timer = setInterval(tick, 1000);
			}
		};
		run();
		document.addEventListener('visibilitychange', run);
		return () => {
			clearInterval(this.#timer);
			document.removeEventListener('visibilitychange', run);
		};
	}
}
export const clock = new Clock();

/** Jadwal satu hari memakai pengaturan pengguna (lokasi, metode, mazhab, koreksi manual). */
export function timesForDay(date: Date, s: Settings = settings.value): DayTimes {
	return timesFor(date, s.lat, s.lng, s.method, s.madhab, s.adjust);
}

/** Jadwal kemarin, hari ini, dan besok, dihitung ulang hanya saat tanggal atau pengaturan berubah. */
let cacheKey = '';
let cache: { yesterday: DayTimes; today: DayTimes; tomorrow: DayTimes } | null = null;
export function schedule(now: Date) {
	const s = settings.value;
	const key = `${now.toDateString()}|${s.lat}|${s.lng}|${s.method}|${s.madhab}|${JSON.stringify(s.adjust)}`;
	if (key !== cacheKey || !cache) {
		cacheKey = key;
		cache = {
			yesterday: timesForDay(addDays(now, -1), s),
			today: timesForDay(now, s),
			tomorrow: timesForDay(addDays(now, 1), s)
		};
	}
	return cache;
}

/** Notifikasi kecil di bawah layar. */
class Toast {
	msg = $state('');
	show = $state(false);
	#h: ReturnType<typeof setTimeout> | undefined;
	say(msg: string) {
		this.msg = msg;
		this.show = true;
		clearTimeout(this.#h);
		this.#h = setTimeout(() => (this.show = false), 1900);
	}
}
export const toast = new Toast();
