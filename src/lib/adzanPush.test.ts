import { afterEach, describe, expect, it } from 'vitest';
import { defaultAdzanPrefs } from './adzan.ts';
import { nextPushAlert, parsePushConfig, roundCoord, type PushConfig } from './adzanPush.ts';

const jakarta = (p: Partial<PushConfig> = {}): PushConfig => ({
	lat: -6.21,
	lng: 106.85,
	method: 'kemenag',
	madhab: 'syafii',
	adjust: {},
	tz: 'Asia/Jakarta',
	lang: 'id',
	place: 'Jakarta',
	prefs: { ...defaultAdzanPrefs(), enabled: true },
	...p
});

/** Jam "HH.MM" dari sebuah instant di zona tertentu. */
const hhmm = (ms: number, tz: string) =>
	new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).replace(':', '.');

// Zona waktu proses Node bisa diganti saat jalan (tanpa @types/node).
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const origTz = env.TZ;
afterEach(() => {
	env.TZ = origTz;
});

describe('nextPushAlert', () => {
	// 4 Des 2026 00.30 WIB = 3 Des 17.30 UTC
	const night = new Date(Date.UTC(2026, 11, 3, 17, 30));

	it('Subuh hari ini setelah tengah malam, dengan tag dan teks sesuai zona pengguna', () => {
		const a = nextPushAlert(night, jakarta())!;
		expect(a.tag).toBe('adzan-2026-12-4-subuh-adzan');
		expect(a.title).toBe('Waktu Subuh');
		expect(hhmm(a.at, 'Asia/Jakarta')).toMatch(/^0[34]\.\d\d$/);
		expect(a.body).toBe(`Sudah masuk waktu Subuh, pukul ${hhmm(a.at, 'Asia/Jakarta')} · Jakarta`);
		expect(a.url).toBe('/');
	});

	it('hasilnya sama di server mana pun (zona waktu runtime tidak berpengaruh)', () => {
		const results = ['UTC', 'America/New_York', 'Asia/Jakarta', 'Pacific/Kiritimati'].map((tz) => {
			env.TZ = tz;
			return nextPushAlert(night, jakarta());
		});
		for (const r of results) expect(r).toEqual(results[0]);
	});

	it('urutan sepanjang hari, lalu Subuh besok', () => {
		const tags: string[] = [];
		let t = night;
		for (let i = 0; i < 6; i++) {
			const a = nextPushAlert(t, jakarta())!;
			tags.push(a.tag.replace('adzan-2026-12-', ''));
			t = new Date(a.at);
		}
		expect(tags).toEqual(['4-subuh-adzan', '4-dzuhur-adzan', '4-ashar-adzan', '4-maghrib-adzan', '4-isya-adzan', '5-subuh-adzan']);
	});

	it('pengingat sebelum adzan dan bahasa Inggris', () => {
		const c = jakarta({ lang: 'en', place: 'My location', prefs: { ...jakarta().prefs, before: 10 } });
		const before = nextPushAlert(night, c)!;
		const adzan = nextPushAlert(new Date(before.at), c)!;
		expect(before.tag).toBe('adzan-2026-12-4-subuh-before');
		expect(before.title).toBe('Fajr in 10 minutes');
		expect(adzan.at - before.at).toBe(10 * 60e3);
		expect(adzan.title).toBe('Time for Fajr');
	});

	it('melewati waktu yang dimatikan; null bila semua mati', () => {
		const on = { subuh: false, dzuhur: false, ashar: false, maghrib: true, isya: false };
		expect(nextPushAlert(night, jakarta({ prefs: { enabled: true, on, before: 0 } }))!.tag).toBe('adzan-2026-12-4-maghrib-adzan');
		const off = { subuh: false, dzuhur: false, ashar: false, maghrib: false, isya: false };
		expect(nextPushAlert(night, jakarta({ prefs: { enabled: true, on: off, before: 0 } }))).toBeNull();
		expect(nextPushAlert(night, jakarta({ prefs: defaultAdzanPrefs() }))).toBeNull();
	});

	it('koreksi manual menggeser waktunya', () => {
		const base = nextPushAlert(night, jakarta())!;
		const late = nextPushAlert(night, jakarta({ adjust: { subuh: 3 } }))!;
		expect(late.at - base.at).toBe(3 * 60e3);
	});

	it('zona lain: jam di teks mengikuti zona pengguna', () => {
		// Makassar (WITA), jam 00.30 setempat
		const c = jakarta({ lat: -5.15, lng: 119.43, tz: 'Asia/Makassar', place: 'Makassar' });
		const a = nextPushAlert(new Date(Date.UTC(2026, 11, 3, 16, 30)), c)!;
		expect(a.tag).toBe('adzan-2026-12-4-subuh-adzan');
		expect(a.body).toContain(`pukul ${hhmm(a.at, 'Asia/Makassar')} · Makassar`);
	});
});

describe('parsePushConfig', () => {
	const raw = () => JSON.parse(JSON.stringify({ ...jakarta(), lat: -6.208834, lng: 106.845599 }));

	it('menerima kiriman sah dan membulatkan lokasi', () => {
		const c = parsePushConfig(raw())!;
		expect(c.lat).toBe(-6.21);
		expect(c.lng).toBe(106.85);
		expect(c.prefs.on.subuh).toBe(true);
	});

	it('menolak isian yang tidak sah', () => {
		for (const patch of [{ lat: 91 }, { method: 'x' }, { madhab: 'x' }, { lang: 'fr' }, { tz: 'Mars/Base' }, { prefs: null }]) {
			expect(parsePushConfig({ ...raw(), ...patch })).toBeNull();
		}
		expect(parsePushConfig(null)).toBeNull();
	});

	it('membatasi koreksi, menit pengingat, dan panjang nama tempat', () => {
		const c = parsePushConfig({
			...raw(),
			adjust: { subuh: 2, isya: 99, foo: 1 },
			prefs: { enabled: true, on: { subuh: 'ya', dzuhur: true }, before: 7 },
			place: 'x'.repeat(200)
		})!;
		expect(c.adjust).toEqual({ subuh: 2 });
		expect(c.prefs.before).toBe(0);
		expect(c.prefs.on).toEqual({ subuh: false, dzuhur: true, ashar: false, maghrib: false, isya: false });
		expect(c.place).toHaveLength(60);
	});

	it('roundCoord', () => {
		expect(roundCoord(-6.208834)).toBe(-6.21);
		expect(roundCoord(106.845)).toBe(106.85);
	});
});
