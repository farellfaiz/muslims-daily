import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { defaultAdzanPrefs, LATE_LIMIT } from '../../src/lib/adzan.ts';
import type { PushAlert } from '../../src/lib/adzanPush.ts';
import worker, { runDue, subscribe, unsubscribe, type D1Database, type D1Prepared, type Env } from '../src/index.ts';
import { browserKeys, decrypt, vapidKeys } from './helpers.ts';

/** D1 tiruan di atas SQLite bawaan Node, dengan skema yang sama (push/schema.sql). */
function fakeD1(): D1Database & { db: DatabaseSync } {
	const db = new DatabaseSync(':memory:');
	db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
	const prep = (sql: string, args: unknown[] = []): D1Prepared & { exec(): void } => ({
		bind: (...v: unknown[]) => prep(sql, v),
		run: async () => db.prepare(sql).run(...(args as never[])),
		all: async <T,>() => ({ results: db.prepare(sql).all(...(args as never[])) as T[] }),
		exec: () => db.prepare(sql).run(...(args as never[]))
	});
	return {
		db,
		prepare: (sql) => prep(sql),
		batch: async (st) => st.map((s) => (s as ReturnType<typeof prep>).exec())
	};
}

const config = () => ({
	lat: -6.2088,
	lng: 106.8456,
	method: 'kemenag',
	madhab: 'syafii',
	adjust: {},
	tz: 'Asia/Jakarta',
	lang: 'id',
	place: 'Jakarta',
	prefs: { ...defaultAdzanPrefs(), enabled: true, before: 5 }
});

// 4 Des 2026 00.30 WIB
const T0 = Date.UTC(2026, 11, 3, 17, 30);

let env: Env & { DB: ReturnType<typeof fakeD1> };
let keys: Awaited<ReturnType<typeof browserKeys>>;
const sub = (endpoint = 'https://web.push.apple.com/QGabc') => ({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });
const row = () => env.DB.db.prepare('SELECT * FROM subs').get() as { next_at: number; next: string; config: string; fails: number } | undefined;

beforeEach(async () => {
	const v = await vapidKeys();
	keys = await browserKeys();
	env = {
		DB: fakeD1(),
		VAPID_PUBLIC_KEY: v.publicKey,
		VAPID_PRIVATE_KEY: v.privateKey,
		VAPID_SUBJECT: v.subject,
		ALLOWED_ORIGINS: 'https://app.muslimsdaily.id'
	};
});

/** fetch tiruan: catat kiriman, balas dengan status pilihan. */
function pushService(status = 201) {
	const sent: { url: string; body: Uint8Array; headers: Record<string, string> }[] = [];
	const fetcher = (async (url: string, init: RequestInit) => {
		sent.push({ url, body: init.body as Uint8Array, headers: init.headers as Record<string, string> });
		return new Response(null, { status });
	}) as unknown as typeof fetch;
	return { sent, fetcher };
}

describe('subscribe', () => {
	it('menyimpan langganan dengan lokasi dibulatkan dan notifikasi berikutnya', async () => {
		const r = await subscribe(env, { subscription: sub(), config: config() }, T0);
		expect(r.status).toBe(200);
		const saved = row()!;
		expect(JSON.parse(saved.config)).toMatchObject({ lat: -6.21, lng: 106.85 });
		expect(saved.next_at).toBe(r.next);
		expect((JSON.parse(saved.next) as PushAlert).tag).toBe('adzan-2026-12-4-subuh-before');
	});

	it('kirim ulang memperbarui baris yang sama', async () => {
		await subscribe(env, { subscription: sub(), config: config() }, T0);
		await subscribe(env, { subscription: sub(), config: { ...config(), lang: 'en', prefs: { ...config().prefs, before: 0 } } }, T0);
		expect(env.DB.db.prepare('SELECT COUNT(*) AS n FROM subs').get()).toEqual({ n: 1 });
		expect((JSON.parse(row()!.next) as PushAlert).title).toBe('Time for Fajr');
	});

	it('menolak endpoint yang bukan layanan push dan isian yang tidak sah', async () => {
		expect((await subscribe(env, { subscription: sub('https://evil.example/x'), config: config() }, T0)).status).toBe(400);
		expect((await subscribe(env, { subscription: sub(), config: { ...config(), tz: 'Nope/Nope' } }, T0)).status).toBe(400);
		expect((await subscribe(env, null, T0)).status).toBe(400);
		expect(row()).toBeUndefined();
	});

	it('unsubscribe menghapusnya', async () => {
		await subscribe(env, { subscription: sub(), config: config() }, T0);
		expect(await unsubscribe(env, { endpoint: sub().endpoint })).toBe(200);
		expect(row()).toBeUndefined();
	});
});

describe('runDue (cron)', () => {
	it('tidak mengirim apa pun sebelum waktunya', async () => {
		const r = await subscribe(env, { subscription: sub(), config: config() }, T0);
		const svc = pushService();
		await runDue(env, r.next! - 60_000, svc.fetcher);
		expect(svc.sent).toHaveLength(0);
	});

	it('mengirim notifikasi yang jatuh tempo (boleh 15 detik lebih awal), lalu menjadwalkan berikutnya', async () => {
		const r = await subscribe(env, { subscription: sub(), config: config() }, T0);
		const svc = pushService();
		expect(await runDue(env, r.next! - 10_000, svc.fetcher)).toEqual({ sent: 1, removed: 0, skipped: 0 });
		expect(svc.sent).toHaveLength(1);
		expect(svc.sent[0].url).toBe(sub().endpoint);
		expect(svc.sent[0].headers.Urgency).toBe('high');
		const msg = JSON.parse(await decrypt(svc.sent[0].body, keys)) as PushAlert;
		expect(msg.tag).toBe('adzan-2026-12-4-subuh-before');
		expect(msg.title).toBe('Subuh 5 menit lagi');
		// berikutnya: adzan Subuh, 5 menit kemudian
		const next = JSON.parse(row()!.next) as PushAlert;
		expect(next.tag).toBe('adzan-2026-12-4-subuh-adzan');
		expect(row()!.next_at - r.next!).toBe(5 * 60e3);
	});

	it('sehari penuh: 10 notifikasi berurutan, tiap satu dikirim sekali', async () => {
		await subscribe(env, { subscription: sub(), config: config() }, T0);
		const svc = pushService();
		for (let t = T0; t < T0 + 24 * 3600e3; t += 60e3) await runDue(env, t, svc.fetcher);
		const tags = await Promise.all(svc.sent.map(async (s) => (JSON.parse(await decrypt(s.body, keys)) as PushAlert).tag));
		expect(tags).toEqual(
			['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'].flatMap((k) => [`adzan-2026-12-4-${k}-before`, `adzan-2026-12-4-${k}-adzan`])
		);
	});

	it('menghapus langganan yang sudah tidak ada (410)', async () => {
		const r = await subscribe(env, { subscription: sub(), config: config() }, T0);
		const svc = pushService(410);
		expect((await runDue(env, r.next!, svc.fetcher)).removed).toBe(1);
		expect(row()).toBeUndefined();
	});

	it('gagal sementara: hitung gagal, tetap lanjut ke jadwal berikutnya', async () => {
		const r = await subscribe(env, { subscription: sub(), config: config() }, T0);
		await runDue(env, r.next!, pushService(500).fetcher);
		expect(row()!.fails).toBe(1);
		expect(row()!.next_at).toBe(r.next! + 5 * 60e3);
	});

	it('terlalu terlambat (server sempat mati): dilewati, tidak dikirim', async () => {
		const r = await subscribe(env, { subscription: sub(), config: config() }, T0);
		const svc = pushService();
		const res = await runDue(env, r.next! + LATE_LIMIT + 60e3, svc.fetcher);
		expect(res.skipped).toBe(1);
		// adzan Subuh 5 menit setelah pengingat masih dalam batas terlambat, jadi itulah berikutnya
		expect((JSON.parse(row()!.next) as PushAlert).tag).toBe('adzan-2026-12-4-subuh-adzan');
		expect(svc.sent).toHaveLength(0);
	});
});

describe('fetch', () => {
	const req = (path: string, body: unknown, origin = 'https://app.muslimsdaily.id') =>
		new Request(`https://push.example${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

	it('subscribe lewat HTTP dengan CORS untuk origin aplikasi', async () => {
		const res = await worker.fetch(req('/subscribe', { subscription: sub(), config: config() }), env);
		expect(res.status).toBe(200);
		expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://app.muslimsdaily.id');
		expect(((await res.json()) as { ok: boolean }).ok).toBe(true);
	});

	it('origin lain tidak mendapat izin CORS; JSON rusak ditolak', async () => {
		const res = await worker.fetch(req('/unsubscribe', { endpoint: 'x' }, 'https://evil.example'), env);
		expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
		const bad = await worker.fetch(new Request('https://push.example/subscribe', { method: 'POST', body: '{' }), env);
		expect(bad.status).toBe(400);
	});
});
