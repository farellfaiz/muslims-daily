/**
 * Tracker ibadah selain salat wajib: salat sunnah, baca Al-Qur'an, puasa, dan sedekah.
 * Salat wajib tetap di tracker.ts (format lama, ikut streak dan cadangan yang sudah ada).
 *
 * Prinsipnya sama dengan tracker salat: menemani, bukan menilai. Pengguna memilih sendiri ibadah yang
 * mau dicatat (boleh satu dulu), tiap ibadah hanya sudah/belum atau jumlah sederhana, dan tidak ada skor.
 * Semua data hanya di perangkat.
 */
import { addDays, dateKey } from './date.ts';
import { PRAYERS, type PrayerKey } from './prayer.ts';
import { isUdzur, type TrackerData } from './tracker.ts';

export type IbadahKey = 'wajib' | 'sunnah' | 'quran' | 'puasa' | 'sedekah';
export const IBADAH: IbadahKey[] = ['wajib', 'sunnah', 'quran', 'puasa', 'sedekah'];

export type SunnahKey = 'dhuha' | 'tahajjud' | 'witir' | 'rawatib';
export const SUNNAH: SunnahKey[] = ['dhuha', 'tahajjud', 'witir', 'rawatib'];

/** Rawatib muakkad: 2 qabliyah Subuh, 2/4 qabliyah Dzuhur, 2 ba'diyah Dzuhur, 2 ba'diyah Maghrib, 2 ba'diyah Isya. */
export type RawatibKey = 'q-subuh' | 'q-dzuhur' | 'b-dzuhur' | 'b-maghrib' | 'b-isya';
export const RAWATIB: { key: RawatibKey; prayer: PrayerKey; when: 'qabliyah' | 'badiyah' }[] = [
	{ key: 'q-subuh', prayer: 'subuh', when: 'qabliyah' },
	{ key: 'q-dzuhur', prayer: 'dzuhur', when: 'qabliyah' },
	{ key: 'b-dzuhur', prayer: 'dzuhur', when: 'badiyah' },
	{ key: 'b-maghrib', prayer: 'maghrib', when: 'badiyah' },
	{ key: 'b-isya', prayer: 'isya', when: 'badiyah' }
];

export type PuasaKind = 'ramadan' | 'qadha' | 'senin-kamis' | 'ayyamul-bidh' | 'arafah' | 'asyura' | 'lain';
export const PUASA: PuasaKind[] = ['ramadan', 'qadha', 'senin-kamis', 'ayyamul-bidh', 'arafah', 'asyura', 'lain'];
/** Jenis puasa yang bisa dipilih sebagai target di pemilih ("lain" selalu bisa dicatat, tidak perlu dipilih). */
export const PUASA_TARGETS: PuasaKind[] = ['ramadan', 'senin-kamis', 'ayyamul-bidh', 'arafah', 'asyura', 'qadha'];

export type QuranUnit = 'halaman' | 'ayat';

export interface IbadahPrefs {
	/** ibadah yang dicatat; kosong = belum memilih (halaman Tracker menampilkan pemilih) */
	tracked: IbadahKey[];
	/** sudah pernah melewati pemilih */
	setup: boolean;
	/** salat sunnah yang dicatat */
	sunnah: SunnahKey[];
	/** jenis puasa yang ingin dijaga (menentukan saran harian dan tanda di kalender) */
	puasa: PuasaKind[];
	quranUnit: QuranUnit;
	/** target per hari dalam satuan di atas; 0 = tanpa target */
	quranGoal: number;
	/** tampilan tracker salat wajib */
	prayerView: 'hari' | 'salat';
	/** bagian overview di halaman Tracker terbuka */
	overview: boolean;
}

export const defaultIbadahPrefs = (): IbadahPrefs => ({
	tracked: [],
	setup: false,
	sunnah: ['dhuha', 'tahajjud'],
	puasa: ['ramadan', 'senin-kamis', 'ayyamul-bidh'],
	quranUnit: 'halaman',
	quranGoal: 2,
	prayerView: 'hari',
	overview: true
});

/** Catatan satu hari. Semua opsional; hari tanpa catatan tidak disimpan. */
export interface DayIbadah {
	/** salat sunnah (dan rawatib per waktu) yang sudah dikerjakan */
	s?: (SunnahKey | RawatibKey)[];
	/** halaman yang diisi manual */
	qp?: number;
	/** ayat yang diisi manual */
	qa?: number;
	/** ayat yang dibaca di aplikasi hari itu, "surat:ayat" (dicatat otomatis) */
	read?: string[];
	puasa?: PuasaKind;
	/** sedekah: 0 = sudah tanpa nominal, angka = nominal rupiah */
	sedekah?: number;
}

export type IbadahLog = Record<string, DayIbadah>;

const isEmpty = (d: DayIbadah) =>
	!d.s?.length && !d.qp && !d.qa && !d.read?.length && d.puasa === undefined && d.sedekah === undefined;

function put(log: IbadahLog, key: string, day: DayIbadah): IbadahLog {
	const out = { ...log };
	const clean: DayIbadah = { ...day };
	for (const k of Object.keys(clean) as (keyof DayIbadah)[]) if (clean[k] === undefined) delete clean[k];
	if (isEmpty(clean)) delete out[key];
	else out[key] = clean;
	return out;
}

export function toggleSunnah(log: IbadahLog, key: string, item: SunnahKey | RawatibKey): IbadahLog {
	const day = log[key] ?? {};
	const s = new Set(day.s ?? []);
	if (s.has(item)) s.delete(item);
	else s.add(item);
	return put(log, key, { ...day, s: s.size ? [...s] : undefined });
}

/** Isi jumlah manual (halaman atau ayat), tidak kurang dari 0. */
export function setQuranManual(log: IbadahLog, key: string, unit: QuranUnit, value: number): IbadahLog {
	const day = log[key] ?? {};
	const v = Math.max(0, Math.min(9999, Math.round(value))) || undefined;
	return put(log, key, unit === 'halaman' ? { ...day, qp: v } : { ...day, qa: v });
}

/** Catat ayat yang dibaca di aplikasi (otomatis dari halaman surat). */
export function addRead(log: IbadahLog, key: string, verses: string[]): IbadahLog {
	const day = log[key] ?? {};
	const read = new Set(day.read ?? []);
	const before = read.size;
	for (const v of verses) read.add(v);
	if (read.size === before) return log;
	return put(log, key, { ...day, read: [...read] });
}

export function togglePuasa(log: IbadahLog, key: string, kind: PuasaKind): IbadahLog {
	const day = log[key] ?? {};
	return put(log, key, { ...day, puasa: day.puasa === kind ? undefined : kind });
}

/** undefined = belum, 0 = sudah tanpa nominal, angka = nominal. */
export function setSedekah(log: IbadahLog, key: string, amount: number | undefined): IbadahLog {
	const day = log[key] ?? {};
	const v = amount === undefined ? undefined : Math.max(0, Math.round(amount));
	return put(log, key, { ...day, sedekah: v });
}

/** Peta halaman mushaf: awal tiap halaman [surat, ayat], 604 halaman (static/data/halaman.json). */
export type PageStarts = [number, number][];

/** Nomor halaman (1..604) untuk satu ayat, lewat pencarian biner pada awal halaman. */
export function pageOf(starts: PageStarts, s: number, a: number): number {
	let lo = 0;
	let hi = starts.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		const [ms, ma] = starts[mid];
		if (ms < s || (ms === s && ma <= a)) lo = mid;
		else hi = mid - 1;
	}
	return lo + 1;
}

/** Jumlah bacaan hari itu dalam satuan pilihan: manual + yang tercatat dari aplikasi. */
export function quranAmount(day: DayIbadah | undefined, unit: QuranUnit, starts: PageStarts | null): { total: number; auto: number } {
	if (!day) return { total: 0, auto: 0 };
	const read = day.read ?? [];
	let auto = 0;
	if (unit === 'ayat') auto = read.length;
	else if (starts && read.length) {
		const pages = new Set(read.map((v) => {
			const [s, a] = v.split(':').map(Number);
			return pageOf(starts, s, a);
		}));
		auto = pages.size;
	}
	const manual = (unit === 'ayat' ? day.qa : day.qp) ?? 0;
	return { total: manual + auto, auto };
}

// ---------- tanggal Hijriah dan saran jenis puasa ----------

/** Bulan dan tanggal Hijriah (Umm al-Qura), atau null bila browser tidak mendukung. */
export function hijriParts(d: Date): { day: number; month: number } | null {
	try {
		const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric' }).formatToParts(d);
		const day = Number(parts.find((p) => p.type === 'day')?.value);
		const month = Number(parts.find((p) => p.type === 'month')?.value);
		return day && month ? { day, month } : null;
	} catch {
		return null;
	}
}

/** Jenis puasa yang jatuh pada tanggal ini, urut dari yang paling khusus (qadha bisa kapan saja, tidak ikut). */
export function puasaOn(d: Date): PuasaKind[] {
	const h = hijriParts(d);
	const out: PuasaKind[] = [];
	if (h?.month === 9) out.push('ramadan');
	if (h?.month === 12 && h.day === 9) out.push('arafah');
	if (h?.month === 1 && (h.day === 9 || h.day === 10)) out.push('asyura');
	if (h && h.day >= 13 && h.day <= 15 && h.month !== 9) out.push('ayyamul-bidh');
	const wd = d.getDay();
	if ((wd === 1 || wd === 4) && h?.month !== 9) out.push('senin-kamis');
	return out;
}

/**
 * Jenis puasa yang disarankan untuk tanggal ini. Dengan `targets`, hanya jenis yang dipilih pengguna;
 * null bila tidak ada yang jatuh hari itu (Beranda lalu tidak menyarankan apa pun).
 */
export function suggestPuasa(d: Date, targets?: PuasaKind[]): PuasaKind | null {
	const on = puasaOn(d).filter((k) => !targets || targets.includes(k));
	return on[0] ?? (targets ? null : 'lain');
}

/** Ramadan: tarawih/puasa Ramadan relevan. */
export const isRamadan = (d: Date) => hijriParts(d)?.month === 9;

// ---------- ringkasan, streak, dan seri untuk chart ----------

/** Jumlah salat sunnah yang dipilih yang sudah dikerjakan hari itu (rawatib dihitung satu bila ada satu saja). */
export function sunnahDone(day: DayIbadah | undefined, picks: SunnahKey[]): number {
	const s = new Set(day?.s ?? []);
	return picks.filter((k) => (k === 'rawatib' ? RAWATIB.some((r) => s.has(r.key)) : s.has(k))).length;
}

/**
 * Streak satu salat wajib: hari berturut-turut salat itu tercatat. Hari ini yang belum tercatat tidak
 * memutus, hari udzur dilewati.
 */
export function prayerStreak(t: TrackerData, today: Date, prayer: PrayerKey, maxDays = 3650): number {
	const todayKey = dateKey(today);
	let n = 0;
	for (let i = 0; i < maxDays; i++) {
		const day = addDays(today, -i);
		const k = dateKey(day);
		if (isUdzur(t, k, todayKey)) continue;
		if (t.logs[k]?.[prayer]) n++;
		else if (k !== todayKey) break;
	}
	return n;
}

/** Streak hari berturut-turut sebuah ibadah tercatat (fungsi `done` per hari). Hari ini boleh belum. */
export function habitStreak(log: IbadahLog, today: Date, done: (d: DayIbadah | undefined) => boolean, maxDays = 3650): number {
	const todayKey = dateKey(today);
	let n = 0;
	for (let i = 0; i < maxDays; i++) {
		const k = dateKey(addDays(today, -i));
		if (done(log[k])) n++;
		else if (k !== todayKey) break;
	}
	return n;
}

export interface DayPoint {
	key: string;
	date: Date;
	/** 0..1 salat wajib tercatat (null = udzur) */
	wajib: number | null;
	/** 0..1 salat sunnah pilihan yang dikerjakan */
	sunnah: number;
	/** jumlah bacaan dalam satuan pilihan */
	quran: number;
	puasa: boolean;
	/** undefined = belum; angka (0 = tanpa nominal) */
	sedekah: number | undefined;
}

/** Seri harian untuk chart overview: `days` hari sampai hari ini, urut dari yang terlama. */
export function series(
	t: TrackerData,
	log: IbadahLog,
	prefs: IbadahPrefs,
	today: Date,
	days: number,
	starts: PageStarts | null
): DayPoint[] {
	const todayKey = dateKey(today);
	const out: DayPoint[] = [];
	for (let i = days - 1; i >= 0; i--) {
		const date = addDays(today, -i);
		const key = dateKey(date);
		const day = log[key];
		const prayed = PRAYERS.filter((p) => t.logs[key]?.[p.key]).length;
		out.push({
			key,
			date,
			wajib: isUdzur(t, key, todayKey) ? null : prayed / PRAYERS.length,
			sunnah: prefs.sunnah.length ? sunnahDone(day, prefs.sunnah) / prefs.sunnah.length : 0,
			quran: quranAmount(day, prefs.quranUnit, starts).total,
			puasa: day?.puasa !== undefined,
			sedekah: day?.sedekah
		});
	}
	return out;
}

/** Ringkasan satu periode untuk kartu angka di overview. */
export function summarize(points: DayPoint[]) {
	const counted = points.filter((p) => p.wajib !== null);
	const wajib = counted.length ? Math.round((counted.reduce((n, p) => n + (p.wajib ?? 0), 0) / counted.length) * 100) : null;
	return {
		wajib,
		sunnah: points.reduce((n, p) => n + (p.sunnah > 0 ? 1 : 0), 0),
		quran: points.reduce((n, p) => n + p.quran, 0),
		puasa: points.filter((p) => p.puasa).length,
		sedekahDays: points.filter((p) => p.sedekah !== undefined).length,
		sedekahTotal: points.reduce((n, p) => n + (p.sedekah ?? 0), 0)
	};
}

/** Untuk cadangan: buang yang tidak dikenal, tanggal yang salah, dan angka yang tidak masuk akal. */
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SUNNAH_ITEMS = new Set<string>([...SUNNAH, ...RAWATIB.map((r) => r.key)]);
const PUASA_SET = new Set<string>(PUASA);
const VERSE_RE = /^\d{1,3}:\d{1,3}$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : undefined);

export function cleanIbadahLog(raw: unknown): IbadahLog {
	const out: IbadahLog = {};
	if (!isObj(raw)) return out;
	for (const [key, d] of Object.entries(raw)) {
		if (!KEY_RE.test(key) || !isObj(d)) continue;
		const day: DayIbadah = {
			s: Array.isArray(d.s) ? [...new Set(d.s.filter((x): x is SunnahKey | RawatibKey => typeof x === 'string' && SUNNAH_ITEMS.has(x)))] : undefined,
			qp: num(d.qp, 9999) || undefined,
			qa: num(d.qa, 9999) || undefined,
			read: Array.isArray(d.read) ? [...new Set(d.read.filter((x): x is string => typeof x === 'string' && VERSE_RE.test(x)))].slice(0, 6236) : undefined,
			puasa: typeof d.puasa === 'string' && PUASA_SET.has(d.puasa) ? (d.puasa as PuasaKind) : undefined,
			sedekah: num(d.sedekah, 1e12)
		};
		if (!day.s?.length) delete day.s;
		if (!day.read?.length) delete day.read;
		const cleaned = put({}, key, day)[key];
		if (cleaned) out[key] = cleaned;
	}
	return out;
}

export function cleanIbadahPrefs(raw: unknown): IbadahPrefs | null {
	if (!isObj(raw)) return null;
	const base = defaultIbadahPrefs();
	const tracked = Array.isArray(raw.tracked) ? raw.tracked.filter((x): x is IbadahKey => IBADAH.includes(x as IbadahKey)) : base.tracked;
	const sunnah = Array.isArray(raw.sunnah) ? raw.sunnah.filter((x): x is SunnahKey => SUNNAH.includes(x as SunnahKey)) : base.sunnah;
	const puasa = Array.isArray(raw.puasa) ? raw.puasa.filter((x): x is PuasaKind => PUASA_TARGETS.includes(x as PuasaKind)) : base.puasa;
	return {
		tracked: [...new Set(tracked)],
		setup: raw.setup === true || tracked.length > 0,
		sunnah: [...new Set(sunnah)],
		puasa: [...new Set(puasa)],
		quranUnit: raw.quranUnit === 'ayat' ? 'ayat' : 'halaman',
		quranGoal: num(raw.quranGoal, 9999) ?? base.quranGoal,
		prayerView: raw.prayerView === 'salat' ? 'salat' : 'hari',
		overview: raw.overview !== false
	};
}

/** Gabungan dua catatan ibadah: yang tercatat di mana pun dipertahankan; angka manual ambil yang terbesar. */
export function mergeIbadah(a: IbadahLog, b: IbadahLog): IbadahLog {
	const out: IbadahLog = { ...a };
	for (const [key, d] of Object.entries(b)) {
		const c = out[key] ?? {};
		const merged: DayIbadah = {
			s: [...new Set([...(c.s ?? []), ...(d.s ?? [])])],
			qp: Math.max(c.qp ?? 0, d.qp ?? 0) || undefined,
			qa: Math.max(c.qa ?? 0, d.qa ?? 0) || undefined,
			read: [...new Set([...(c.read ?? []), ...(d.read ?? [])])],
			puasa: c.puasa ?? d.puasa,
			sedekah: c.sedekah !== undefined || d.sedekah !== undefined ? Math.max(c.sedekah ?? 0, d.sedekah ?? 0) : undefined
		};
		if (!merged.s?.length) delete merged.s;
		if (!merged.read?.length) delete merged.read;
		const res = put({}, key, merged)[key];
		if (res) out[key] = res;
	}
	return out;
}

