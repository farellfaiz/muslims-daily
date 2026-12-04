/** Kunci tanggal lokal "YYYY-MM-DD" (bukan UTC, supaya pergantian hari ikut jam HP). */
export function dateKey(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

export function fromKey(key: string): Date {
	const [y, m, d] = key.split('-').map(Number);
	return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
	const r = new Date(d);
	r.setDate(r.getDate() + n);
	return r;
}

// Formatter disimpan per locale (membuat Intl.DateTimeFormat cukup mahal). Locale bawaan Indonesia;
// komponen mengirim locale() dari #lib/i18n.svelte.ts supaya ikut bahasa yang dipilih.
const fmtCache = new Map<string, Intl.DateTimeFormat>();
export function dateFormat(loc: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
	const key = loc + JSON.stringify(opts);
	let f = fmtCache.get(key);
	if (!f) fmtCache.set(key, (f = new Intl.DateTimeFormat(loc, opts)));
	return f;
}

export const formatLong = (d: Date, loc = 'id-ID') => dateFormat(loc, { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
export const formatFull = (d: Date, loc = 'id-ID') =>
	dateFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
export const formatMonthShort = (d: Date, loc = 'id-ID') => dateFormat(loc, { month: 'short' }).format(d);
/** Selisih hari kalender dari a ke b (b - a), aman terhadap jam di dalam hari. */
export const daysBetween = (a: Date, b: Date) =>
	Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 864e5);
/** Bulan dan tahun: "Desember 2026". */
export const formatMonthYear = (d: Date, loc = 'id-ID') => dateFormat(loc, { month: 'long', year: 'numeric' }).format(d);
/** Rentang tanggal ringkas: "3–16 Des", "24 Nov–7 Des". Tahun ditulis bila bukan tahun ini. */
export function formatRange(a: Date, b: Date, loc = 'id-ID', now = new Date()): string {
	const y = b.getFullYear() !== now.getFullYear() ? ` ${b.getFullYear()}` : '';
	const m = (d: Date) => dateFormat(loc, { month: 'short' }).format(d).replace('.', '');
	if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${b.getDate()} ${m(b)}${y}`;
	const ya = a.getFullYear() !== b.getFullYear() ? ` ${a.getFullYear()}` : '';
	return `${a.getDate()} ${m(a)}${ya}–${b.getDate()} ${m(b)}${ya && !y ? ` ${b.getFullYear()}` : y}`;
}

/**
 * Tanggal dan jam di zona waktu tertentu. Tanpa tz: zona perangkat. Dipakai server notifikasi adzan,
 * yang berjalan di UTC tapi harus menulis jam dan tanggal sesuai zona pengguna.
 */
export function partsIn(d: Date, tz?: string): { y: number; m: number; d: number; h: number; min: number } {
	if (!tz) return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes() };
	const parts = dateFormat('en-US', {
		timeZone: tz,
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		hourCycle: 'h23'
	}).formatToParts(d);
	const get = (t: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === t)?.value ?? 0);
	return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') % 24, min: get('minute') };
}

/** Jam gaya Indonesia: "04.02". Dengan tz: jam di zona itu. */
export function formatTime(d: Date, tz?: string): string {
	const { h, min } = tz ? partsIn(d, tz) : { h: d.getHours(), min: d.getMinutes() };
	return `${String(h).padStart(2, '0')}.${String(min).padStart(2, '0')}`;
}

/** Tanggal Hijriah (Umm al-Qura) dari Intl. Null bila browser tidak mendukung. */
export function formatHijri(d: Date, loc = 'id-ID'): string | null {
	try {
		return dateFormat(`${loc}-u-ca-islamic-umalqura`, {
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		}).format(d);
	} catch {
		return null;
	}
}

/** Label zona waktu Indonesia dari offset perangkat. Di luar Indonesia: kosong. */
export function tzLabel(d = new Date()): string {
	const off = -d.getTimezoneOffset();
	return off === 420 ? 'WIB' : off === 480 ? 'WITA' : off === 540 ? 'WIT' : '';
}

export function countdown(ms: number): string {
	const s = Math.max(0, Math.round(ms / 1000));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	return [h, m, sec].map((x) => String(x).padStart(2, '0')).join(':');
}

