import { alertTag, alertText, alertsFor, BEFORE_OPTIONS, type AdzanPrefs } from './adzan.ts';
import { partsIn } from './date.ts';
import { ADJUST_LIMIT, METHODS, PRAYERS, timesFor, type Adjust, type MadhabKey, type MethodKey, type PrayerKey } from './prayer.ts';

/**
 * Notifikasi adzan lewat Web Push: data yang dikirim aplikasi ke server, dan perhitungan
 * notifikasi berikutnya. Dipakai bersama oleh aplikasi (src/lib/state/push.svelte.ts) dan
 * server push (push/src/index.ts), supaya jadwal dan teksnya sama persis dengan di aplikasi.
 */

/** Semua yang disimpan server per langganan. Tanpa akun, tanpa nama. */
export interface PushConfig {
	/** dibulatkan ke 2 desimal (sekitar 1 km), lihat roundCoord */
	lat: number;
	lng: number;
	method: MethodKey;
	madhab: MadhabKey;
	adjust: Adjust;
	/** zona waktu IANA, mis. "Asia/Jakarta" */
	tz: string;
	lang: 'id' | 'en';
	/** nama tempat di teks notifikasi, mis. "Bandung" atau "Lokasi saya" */
	place: string;
	prefs: AdzanPrefs;
}

/** Isi satu Web Push; dibaca handler push di src/service-worker/sw.ts. */
export interface PushAlert {
	/** kapan dikirim (ms epoch) */
	at: number;
	title: string;
	body: string;
	tag: string;
	lang: 'id' | 'en';
	url: string;
}

/**
 * Pembulatan lokasi sebelum dikirim. 0,01° sekitar 1 km: tidak menunjuk rumah, tapi geser jadwalnya
 * paling banyak sekitar 1 detik, jadi jam di notifikasi tetap sama dengan di aplikasi.
 */
export const roundCoord = (n: number) => Math.round(n * 100) / 100;

/** Hari ke-`offset` dari hari ini di zona tz, sebagai tanggal lokal runtime (adhan membaca tahun/bulan/tanggal lokal). */
function dayIn(now: Date, tz: string, offset: number): Date {
	const { y, m, d } = partsIn(now, tz);
	return new Date(y, m - 1, d + offset);
}

/** Notifikasi pertama sesudah `after`, atau null bila semua waktu dimatikan. */
export function nextPushAlert(after: Date, c: PushConfig): PushAlert | null {
	if (!c.prefs.enabled) return null;
	for (const offset of [0, 1, 2]) {
		const day = timesFor(dayIn(after, c.tz, offset), c.lat, c.lng, c.method, c.madhab, c.adjust);
		const a = alertsFor(day, c.prefs).find((x) => +x.at > +after);
		if (!a) continue;
		const { title, body } = alertText(a, c.place, c.prefs.before, c.lang, c.tz);
		return { at: +a.at, title, body, tag: alertTag(a, c.tz), lang: c.lang, url: '/' };
	}
	return null;
}

function validTz(tz: unknown): tz is string {
	if (typeof tz !== 'string' || tz.length > 64) return false;
	try {
		new Intl.DateTimeFormat('en-US', { timeZone: tz });
		return true;
	} catch {
		return false;
	}
}

const num = (v: unknown, min: number, max: number): number | null =>
	typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;

/** Periksa kiriman dari aplikasi (server tidak percaya begitu saja). Null bila tidak sah. */
export function parsePushConfig(raw: unknown): PushConfig | null {
	if (!raw || typeof raw !== 'object') return null;
	const r = raw as Record<string, unknown>;
	const lat = num(r.lat, -90, 90);
	const lng = num(r.lng, -180, 180);
	if (lat === null || lng === null) return null;
	if (!METHODS.some((m) => m.key === r.method)) return null;
	if (r.madhab !== 'syafii' && r.madhab !== 'hanafi') return null;
	if (r.lang !== 'id' && r.lang !== 'en') return null;
	if (!validTz(r.tz)) return null;
	const place = typeof r.place === 'string' ? r.place.trim().slice(0, 60) : '';

	const adjust: Adjust = {};
	const adj = r.adjust && typeof r.adjust === 'object' ? (r.adjust as Record<string, unknown>) : {};
	for (const p of PRAYERS) {
		const v = num(adj[p.key], -ADJUST_LIMIT, ADJUST_LIMIT);
		if (v) adjust[p.key] = Math.round(v);
	}

	const pr = r.prefs && typeof r.prefs === 'object' ? (r.prefs as Record<string, unknown>) : null;
	if (!pr) return null;
	const before = (BEFORE_OPTIONS as readonly number[]).includes(pr.before as number) ? (pr.before as number) : 0;
	const onRaw = pr.on && typeof pr.on === 'object' ? (pr.on as Record<string, unknown>) : {};
	const on = Object.fromEntries(PRAYERS.map((p) => [p.key, onRaw[p.key] === true])) as Record<PrayerKey, boolean>;

	return {
		lat: roundCoord(lat),
		lng: roundCoord(lng),
		method: r.method as MethodKey,
		madhab: r.madhab,
		adjust,
		tz: r.tz,
		lang: r.lang,
		place: place || (r.lang === 'en' ? 'My location' : 'Lokasi saya'),
		prefs: { enabled: pr.enabled === true, on, before }
	};
}
