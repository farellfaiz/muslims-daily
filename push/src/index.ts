/**
 * Server notifikasi adzan Muslims Daily (Cloudflare Worker + D1 + Cron Trigger tiap menit).
 *
 * - POST /subscribe   { subscription, config }  simpan atau perbarui langganan, hitung notifikasi berikutnya
 * - POST /unsubscribe { endpoint }              hapus langganan
 * - cron tiap menit: kirim notifikasi yang jatuh tempo, lalu hitung yang berikutnya
 *
 * Jadwal dan teks dihitung dengan kode yang sama dengan aplikasi (src/lib/adzanPush.ts).
 * Tanpa akun: satu baris per langganan push, dikenali dari endpoint-nya.
 */
import { LATE_LIMIT } from '../../src/lib/adzan.ts';
import { nextPushAlert, parsePushConfig, type PushAlert, type PushConfig } from '../../src/lib/adzanPush.ts';
import { importVapidKey, knownPushService, sendPush, vapidHeader, type PushTarget, type Vapid } from './webpush.ts';

// Tipe minimal D1 dan Workers, supaya tidak butuh paket tipe tambahan.
export interface D1Result<T> {
	results: T[];
}
export interface D1Prepared {
	bind(...values: unknown[]): D1Prepared;
	run(): Promise<unknown>;
	all<T>(): Promise<D1Result<T>>;
}
export interface D1Database {
	prepare(sql: string): D1Prepared;
	batch(statements: D1Prepared[]): Promise<unknown[]>;
}

export interface Env {
	DB: D1Database;
	VAPID_PUBLIC_KEY: string;
	VAPID_PRIVATE_KEY: string;
	VAPID_SUBJECT: string;
	/** origin aplikasi yang boleh memanggil, dipisah koma */
	ALLOWED_ORIGINS: string;
	/** langganan yang diproses per menit (bawaan 40: batas subrequest paket gratis 50) */
	BATCH?: string;
}

interface Row {
	id: string;
	endpoint: string;
	p256dh: string;
	auth: string;
	config: string;
	next: string;
	fails: number;
}

/** Cron boleh sedikit lebih awal dari detik ke-0; notifikasi yang jatuh tempo dalam selang ini ikut dikirim. */
const EARLY = 15_000;
/** Langganan yang gagal terus sebanyak ini (bukan 404/410) dianggap mati. */
const MAX_FAILS = 20;
/** Langganan yang tidak disegarkan aplikasi selama ini dihapus. Aplikasi menyegarkan tiap minggu saat dibuka. */
const STALE_MS = 180 * 864e5;

async function sha256Hex(s: string): Promise<string> {
	const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
	return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function cors(req: Request, env: Env): Record<string, string> {
	const origin = req.headers.get('Origin') ?? '';
	const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
	return allowed.includes(origin)
		? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
		: { Vary: 'Origin' };
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
	new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

function parseTarget(raw: unknown): PushTarget | null {
	const s = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
	if (!s || typeof s.endpoint !== 'string' || s.endpoint.length > 1024 || !knownPushService(s.endpoint)) return null;
	const { p256dh, auth } = s.keys ?? {};
	if (typeof p256dh !== 'string' || typeof auth !== 'string' || p256dh.length > 128 || auth.length > 64) return null;
	return { endpoint: s.endpoint, p256dh, auth };
}

export async function subscribe(env: Env, body: unknown, now: number): Promise<{ status: number; next: number | null }> {
	const b = body as { subscription?: unknown; config?: unknown } | null;
	const target = parseTarget(b?.subscription);
	const config = parsePushConfig(b?.config);
	if (!target || !config) return { status: 400, next: null };
	const next = nextPushAlert(new Date(now), config);
	await env.DB.prepare(
		`INSERT INTO subs (id, endpoint, p256dh, auth, config, next_at, next, fails, updated_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8)
		 ON CONFLICT(id) DO UPDATE SET p256dh = ?3, auth = ?4, config = ?5, next_at = ?6, next = ?7, fails = 0, updated_at = ?8`
	)
		.bind(await sha256Hex(target.endpoint), target.endpoint, target.p256dh, target.auth, JSON.stringify(config), next?.at ?? null, next ? JSON.stringify(next) : null, now)
		.run();
	return { status: 200, next: next?.at ?? null };
}

export async function unsubscribe(env: Env, body: unknown): Promise<number> {
	const endpoint = (body as { endpoint?: unknown } | null)?.endpoint;
	if (typeof endpoint !== 'string' || endpoint.length > 1024) return 400;
	await env.DB.prepare('DELETE FROM subs WHERE id = ?1').bind(await sha256Hex(endpoint)).run();
	return 200;
}

/** Satu putaran cron: kirim yang jatuh tempo, jadwalkan yang berikutnya. */
export async function runDue(env: Env, now: number, fetcher: typeof fetch = fetch): Promise<{ sent: number; removed: number; skipped: number }> {
	const limit = Number(env.BATCH) || 40;
	const { results } = await env.DB.prepare(
		'SELECT id, endpoint, p256dh, auth, config, next, fails FROM subs WHERE next_at IS NOT NULL AND next_at <= ?1 ORDER BY next_at LIMIT ?2'
	)
		.bind(now + EARLY, limit)
		.all<Row>();
	if (!results.length) return { sent: 0, removed: 0, skipped: 0 };

	const vapid: Vapid = { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT };
	const key = await importVapidKey(vapid);
	// Satu tanda tangan per layanan push (Apple, Google, Mozilla) per putaran.
	const auths = new Map<string, Promise<string>>();
	const authFor = (endpoint: string) => {
		const origin = new URL(endpoint).origin;
		let a = auths.get(origin);
		if (!a) auths.set(origin, (a = vapidHeader(endpoint, vapid, key, now)));
		return a;
	};

	let sent = 0;
	let removed = 0;
	let skipped = 0;
	const writes = await Promise.all(
		results.map(async (r) => {
			const alert = JSON.parse(r.next) as PushAlert;
			const config = JSON.parse(r.config) as PushConfig;
			let fails = r.fails;
			// Terlalu terlambat (server sempat mati): tidak dikirim, langsung ke jadwal berikutnya.
			if (now - alert.at <= LATE_LIMIT) {
				let status = 0;
				try {
					const ttl = Math.max(60, Math.round((LATE_LIMIT - Math.max(0, now - alert.at)) / 1000));
					status = await sendPush(r, JSON.stringify(alert), await authFor(r.endpoint), { ttl, urgency: 'high' }, fetcher);
				} catch (e) {
					console.error('kirim gagal', e instanceof Error ? e.message : String(e));
					status = 0;
				}
				// Gagal selain 2xx: catat layanan dan statusnya (tanpa endpoint), terlihat di `wrangler tail`.
				if (status < 200 || status >= 300) console.warn('push', new URL(r.endpoint).host, status);
				if (status === 404 || status === 410) {
					removed++;
					return env.DB.prepare('DELETE FROM subs WHERE id = ?1').bind(r.id);
				}
				if (status >= 200 && status < 300) {
					sent++;
					fails = 0;
				} else fails++;
				if (fails >= MAX_FAILS) {
					removed++;
					return env.DB.prepare('DELETE FROM subs WHERE id = ?1').bind(r.id);
				}
			} else skipped++;
			// Berikutnya dihitung dari waktu notifikasi ini (bukan dari sekarang), supaya pengingat yang
			// jatuh di menit yang sama dengan adzan lain tidak terlewat.
			const next = nextPushAlert(new Date(Math.max(alert.at, now - LATE_LIMIT)), config);
			return env.DB.prepare('UPDATE subs SET next_at = ?2, next = ?3, fails = ?4 WHERE id = ?1').bind(
				r.id,
				next?.at ?? null,
				next ? JSON.stringify(next) : null,
				fails
			);
		})
	);
	await env.DB.batch(writes);
	return { sent, removed, skipped };
}

export default {
	async fetch(req: Request, env: Env): Promise<Response> {
		const headers = cors(req, env);
		if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
		const { pathname } = new URL(req.url);
		if (req.method === 'GET' && pathname === '/') return json({ ok: true, service: 'muslims-daily-push' }, 200, headers);
		if (req.method !== 'POST') return json({ error: 'method' }, 405, headers);
		let body: unknown;
		try {
			const text = await req.text();
			if (text.length > 8192) return json({ error: 'too large' }, 413, headers);
			body = JSON.parse(text);
		} catch {
			return json({ error: 'json' }, 400, headers);
		}
		if (pathname === '/subscribe') {
			const r = await subscribe(env, body, Date.now());
			return json(r.status === 200 ? { ok: true, next: r.next } : { error: 'invalid' }, r.status, headers);
		}
		if (pathname === '/unsubscribe') {
			const status = await unsubscribe(env, body);
			return json(status === 200 ? { ok: true } : { error: 'invalid' }, status, headers);
		}
		return json({ error: 'not found' }, 404, headers);
	},

	async scheduled(controller: { scheduledTime: number }, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<void> {
		const now = Date.now();
		ctx.waitUntil(
			(async () => {
				try {
					const r = await runDue(env, now);
					if (r.sent || r.removed || r.skipped) console.log(JSON.stringify(r));
				} catch (e) {
					console.error('runDue gagal', e instanceof Error ? e.stack : String(e));
				}
				// Sehari sekali (tengah malam UTC): bersihkan langganan yang lama tidak disegarkan.
				const d = new Date(controller.scheduledTime);
				if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) {
					await env.DB.prepare('DELETE FROM subs WHERE updated_at < ?1').bind(now - STALE_MS).run();
				}
			})()
		);
	}
};
