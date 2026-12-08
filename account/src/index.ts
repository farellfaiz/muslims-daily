/**
 * Server akun dan sinkron Muslims Daily (Cloudflare Worker + D1).
 *
 * Akun itu opsional: aplikasi tetap jalan penuh tanpa login. Gunanya satu, data ikut pindah ke HP lain.
 *
 * Login
 * - POST /auth/register        { email, password, name? }   buat akun, langsung masuk
 * - POST /auth/login           { email, password }
 * - GET  /auth/google?origin=&return=  ke halaman Google; kembali ke <origin><return>#code=... (Akun atau Beranda)
 * - POST /auth/google/exchange { code }                      tukar kode sekali pakai jadi token
 * - GET  /auth/me                                            akun yang sedang masuk
 * - POST /auth/password        { current?, next }            ganti atau pasang password
 * - POST /auth/logout
 * - POST /account/delete                                     hapus akun dan semua data sinkronnya
 *
 * Sinkron (semua butuh header Authorization: Bearer <token>)
 * - POST /sync  { since, push: { key: { base, value } } }
 *     Satu permintaan per putaran: kirim yang berubah di HP ini, terima yang berubah di HP lain sejak `since`.
 *     Balasan { now, results: { key: { rev } | { conflict: { rev, value } } }, stores: { key: { rev, value } } }.
 *     Bagian yang `base`-nya bukan rev terakhir di server tidak ditulis (conflict), HP menggabungkan lalu kirim lagi.
 *
 * Token dikirim lewat header, bukan cookie: aplikasi dan server beda domain, dan Safari memblokir cookie pihak ketiga.
 */
import { SYNC_KEYS, SYNC_MAX_BYTES } from '../../src/lib/syncKeys.ts';
import { hashPassword, randomId, sha256Hex, verifyPassword } from './crypto.ts';

// Tipe minimal D1 dan Workers, supaya tidak butuh paket tipe tambahan.
export interface D1Result<T> {
	results: T[];
}
export interface D1Prepared {
	bind(...values: unknown[]): D1Prepared;
	run(): Promise<{ meta?: { changes?: number } }>;
	all<T>(): Promise<D1Result<T>>;
	first<T>(): Promise<T | null>;
}
export interface D1Database {
	prepare(sql: string): D1Prepared;
	batch(statements: D1Prepared[]): Promise<unknown[]>;
}

export interface Env {
	DB: D1Database;
	/** origin aplikasi yang boleh memanggil dan menerima hasil login Google, dipisah koma */
	ALLOWED_ORIGINS: string;
	/** kosong = login Google mati */
	GOOGLE_CLIENT_ID?: string;
	GOOGLE_CLIENT_SECRET?: string;
}

export interface User {
	id: string;
	email: string;
	name: string;
	/** sudah punya password (bukan hanya Google) */
	hasPassword: boolean;
	google: boolean;
}

interface UserRow {
	id: string;
	email: string;
	name: string;
	pass: string | null;
	google_sub: string | null;
}

const DAY = 864e5;
/** Sesi berlaku setahun sejak terakhir dipakai. */
const SESSION_MS = 365 * DAY;
/** Masa berlaku diperpanjang paling sering sehari sekali, supaya tiap sinkron tidak menulis ke database. */
const SESSION_RENEW = DAY;
const OAUTH_MS = 10 * 60_000;
const CODE_MS = 2 * 60_000;
/** Percobaan login gagal per email dan per IP dalam selang LIMIT_MS. */
const LIMIT = 10;
const LIMIT_MS = 15 * 60_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';

const origins = (env: Env) => env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());

function cors(req: Request, env: Env): Record<string, string> {
	const origin = req.headers.get('Origin') ?? '';
	return origins(env).includes(origin)
		? {
				'Access-Control-Allow-Origin': origin,
				'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
				'Access-Control-Allow-Headers': 'Content-Type, Authorization',
				'Access-Control-Max-Age': '86400',
				Vary: 'Origin'
			}
		: { Vary: 'Origin' };
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
	new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const publicUser = (u: UserRow): User => ({ id: u.id, email: u.email, name: u.name, hasPassword: !!u.pass, google: !!u.google_sub });

const cleanEmail = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const cleanName = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 60) : '');
const okPassword = (v: unknown): v is string => typeof v === 'string' && v.length >= PASSWORD_MIN && v.length <= PASSWORD_MAX;

async function newSession(env: Env, userId: string, now: number): Promise<string> {
	const token = randomId(32);
	await env.DB.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)')
		.bind(await sha256Hex(token), userId, now, now + SESSION_MS)
		.run();
	return token;
}

/** Akun pemilik token di header Authorization, atau null. */
export async function authUser(env: Env, req: Request, now: number): Promise<(UserRow & { sid: string }) | null> {
	const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(req.headers.get('Authorization') ?? '');
	if (!m) return null;
	const sid = await sha256Hex(m[1]);
	const row = await env.DB.prepare(
		'SELECT u.id, u.email, u.name, u.pass, u.google_sub, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?1'
	)
		.bind(sid)
		.first<UserRow & { expires_at: number }>();
	if (!row || row.expires_at < now) return null;
	if (row.expires_at - now < SESSION_MS - SESSION_RENEW) {
		await env.DB.prepare('UPDATE sessions SET expires_at = ?2 WHERE id = ?1').bind(sid, now + SESSION_MS).run();
	}
	return { id: row.id, email: row.email, name: row.name, pass: row.pass, google_sub: row.google_sub, sid };
}

/** Masih boleh mencoba? Hitungan dinaikkan hanya bila percobaannya gagal (lihat `fail`). */
async function allowed(env: Env, ids: string[], now: number): Promise<boolean> {
	for (const id of ids) {
		const r = await env.DB.prepare('SELECT count, reset_at FROM attempts WHERE id = ?1').bind(id).first<{ count: number; reset_at: number }>();
		if (r && r.reset_at > now && r.count >= LIMIT) return false;
	}
	return true;
}

async function fail(env: Env, ids: string[], now: number): Promise<void> {
	await env.DB.batch(
		ids.map((id) =>
			env.DB.prepare(
				`INSERT INTO attempts (id, count, reset_at) VALUES (?1, 1, ?2)
				 ON CONFLICT(id) DO UPDATE SET count = CASE WHEN reset_at <= ?3 THEN 1 ELSE count + 1 END,
				 reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END`
			).bind(id, now + LIMIT_MS, now)
		)
	);
}

type Result = { status: number; body: unknown };
const err = (status: number, error: string): Result => ({ status, body: { error } });

export async function register(env: Env, body: unknown, now: number): Promise<Result> {
	const b = (body ?? {}) as Record<string, unknown>;
	const email = cleanEmail(b.email);
	if (!EMAIL_RE.test(email) || email.length > 254) return err(400, 'email');
	if (!okPassword(b.password)) return err(400, 'password');
	const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first();
	if (exists) return err(409, 'exists');
	const user: UserRow = { id: randomId(16), email, name: cleanName(b.name), pass: await hashPassword(b.password), google_sub: null };
	await env.DB.prepare('INSERT INTO users (id, email, name, pass, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
		.bind(user.id, user.email, user.name, user.pass, now)
		.run();
	return { status: 200, body: { token: await newSession(env, user.id, now), user: publicUser(user) } };
}

export async function login(env: Env, body: unknown, ip: string, now: number): Promise<Result> {
	const b = (body ?? {}) as Record<string, unknown>;
	const email = cleanEmail(b.email);
	if (!email || typeof b.password !== 'string' || b.password.length > PASSWORD_MAX) return err(400, 'invalid');
	const keys = ['email:' + (await sha256Hex(email)), 'ip:' + ip];
	if (!(await allowed(env, keys, now))) return err(429, 'limit');
	const user = await env.DB.prepare('SELECT id, email, name, pass, google_sub FROM users WHERE email = ?1').bind(email).first<UserRow>();
	if (!user?.pass || !(await verifyPassword(b.password, user.pass))) {
		await fail(env, keys, now);
		// Akun Google tanpa password diberi tahu, supaya tidak menebak-nebak password yang memang tidak ada.
		return err(401, user && !user.pass ? 'google-only' : 'wrong');
	}
	return { status: 200, body: { token: await newSession(env, user.id, now), user: publicUser(user) } };
}

export async function changePassword(env: Env, user: UserRow, body: unknown, now: number): Promise<Result> {
	const b = (body ?? {}) as Record<string, unknown>;
	if (!okPassword(b.next)) return err(400, 'password');
	if (user.pass) {
		const keys = ['pw:' + user.id];
		if (!(await allowed(env, keys, now))) return err(429, 'limit');
		if (typeof b.current !== 'string' || !(await verifyPassword(b.current, user.pass))) {
			await fail(env, keys, now);
			return err(401, 'wrong');
		}
	}
	await env.DB.prepare('UPDATE users SET pass = ?2 WHERE id = ?1').bind(user.id, await hashPassword(b.next)).run();
	return { status: 200, body: { user: publicUser({ ...user, pass: 'x' }) } };
}

export async function deleteAccount(env: Env, userId: string): Promise<void> {
	await env.DB.batch([
		env.DB.prepare('DELETE FROM stores WHERE user_id = ?1').bind(userId),
		env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(userId),
		env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(userId)
	]);
}

// ---------- Google ----------

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
	try {
		const part = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
		const bin = atob(part + '='.repeat((4 - (part.length % 4)) % 4));
		return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
	} catch {
		return null;
	}
}

/** Halaman aplikasi yang boleh menerima hasil login Google: halaman Akun, atau Beranda (onboarding). */
const RETURNS = ['/lainnya/akun', '/'];
/** `dest` = origin aplikasi + halaman tujuan, sudah diperiksa saat login dimulai. */
const back = (dest: string, hash: string) => Response.redirect(`${dest}#${hash}`, 302);

/** Mulai login Google: simpan state dan PKCE, lalu arahkan ke halaman Google. */
export async function googleStart(env: Env, url: URL, now: number): Promise<Response> {
	const origin = url.searchParams.get('origin') ?? '';
	const to = url.searchParams.get('return') ?? RETURNS[0];
	if (!origins(env).includes(origin) || !RETURNS.includes(to)) return new Response('origin tidak dikenal', { status: 400 });
	const dest = origin + to;
	if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return back(dest, 'error=google-off');
	const state = randomId(24);
	const verifier = randomId(48);
	const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
	await env.DB.prepare('INSERT INTO oauth (id, data, expires_at) VALUES (?1, ?2, ?3)')
		.bind('state:' + state, JSON.stringify({ verifier, dest }), now + OAUTH_MS)
		.run();
	const q = new URLSearchParams({
		client_id: env.GOOGLE_CLIENT_ID,
		redirect_uri: `${url.origin}/auth/google/callback`,
		response_type: 'code',
		scope: 'openid email profile',
		state,
		code_challenge: challenge,
		code_challenge_method: 'S256',
		prompt: 'select_account'
	});
	return Response.redirect(`${GOOGLE_AUTH}?${q}`, 302);
}

/**
 * Kembali dari Google. Akun dicari dari id Google, lalu dari email.
 *
 * Email yang dipakai daftar dengan password belum pernah dibuktikan pemiliknya. Bila pemilik asli email itu
 * masuk lewat Google, akunnya ditautkan, password lama dihapus, dan semua sesi lain dikeluarkan: siapa pun
 * yang lebih dulu mendaftarkan email orang lain kehilangan aksesnya. Pemilik bisa memasang password baru.
 */
export async function googleCallback(env: Env, url: URL, now: number, fetcher: typeof fetch = fetch): Promise<Response> {
	const state = url.searchParams.get('state') ?? '';
	const row = await env.DB.prepare('SELECT data, expires_at FROM oauth WHERE id = ?1').bind('state:' + state).first<{ data: string; expires_at: number }>();
	if (!row) return new Response('Sesi login kedaluwarsa. Ulangi dari aplikasi.', { status: 400 });
	await env.DB.prepare('DELETE FROM oauth WHERE id = ?1').bind('state:' + state).run();
	const { verifier, dest } = JSON.parse(row.data) as { verifier: string; dest: string };
	if (row.expires_at < now) return back(dest, 'error=expired');
	const code = url.searchParams.get('code');
	if (!code) return back(dest, 'error=cancelled');

	const res = await fetcher(GOOGLE_TOKEN, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			code,
			client_id: env.GOOGLE_CLIENT_ID!,
			client_secret: env.GOOGLE_CLIENT_SECRET!,
			redirect_uri: `${url.origin}/auth/google/callback`,
			grant_type: 'authorization_code',
			code_verifier: verifier
		})
	});
	if (!res.ok) return back(dest, 'error=google');
	// id_token diterima langsung dari Google lewat HTTPS dengan client secret, jadi isinya bisa dipercaya
	// tanpa memeriksa tanda tangannya (OpenID Connect Core 3.1.3.7).
	const claims = decodeJwtPayload(String(((await res.json()) as { id_token?: unknown }).id_token ?? ''));
	const iss = claims?.iss;
	if (
		!claims ||
		claims.aud !== env.GOOGLE_CLIENT_ID ||
		(iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') ||
		typeof claims.sub !== 'string' ||
		typeof claims.email !== 'string' ||
		claims.email_verified !== true
	) {
		return back(dest, 'error=google');
	}
	const sub = claims.sub;
	const email = cleanEmail(claims.email);
	const name = cleanName(claims.name);

	let user = await env.DB.prepare('SELECT id, email, name, pass, google_sub FROM users WHERE google_sub = ?1').bind(sub).first<UserRow>();
	if (!user) {
		const byEmail = await env.DB.prepare('SELECT id, email, name, pass, google_sub FROM users WHERE email = ?1').bind(email).first<UserRow>();
		if (byEmail && !byEmail.google_sub) {
			await env.DB.batch([
				env.DB.prepare("UPDATE users SET google_sub = ?2, pass = NULL, name = CASE WHEN name = '' THEN ?3 ELSE name END WHERE id = ?1").bind(byEmail.id, sub, name),
				env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(byEmail.id)
			]);
			user = byEmail;
		} else if (byEmail) {
			// email sama dengan akun yang sudah tertaut ke akun Google lain
			return back(dest, 'error=email-taken');
		} else {
			user = { id: randomId(16), email, name, pass: null, google_sub: sub };
			await env.DB.prepare('INSERT INTO users (id, email, name, google_sub, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
				.bind(user.id, email, name, sub, now)
				.run();
		}
	}

	// Token tidak ditaruh di URL: aplikasi menerima kode sekali pakai yang berlaku dua menit.
	const handoff = randomId(32);
	await env.DB.prepare('INSERT INTO oauth (id, data, expires_at) VALUES (?1, ?2, ?3)')
		.bind('code:' + (await sha256Hex(handoff)), JSON.stringify({ user: user.id }), now + CODE_MS)
		.run();
	return back(dest, 'code=' + handoff);
}

export async function googleExchange(env: Env, body: unknown, now: number): Promise<Result> {
	const code = (body as { code?: unknown } | null)?.code;
	if (typeof code !== 'string' || code.length > 100) return err(400, 'invalid');
	const id = 'code:' + (await sha256Hex(code));
	const row = await env.DB.prepare('SELECT data, expires_at FROM oauth WHERE id = ?1').bind(id).first<{ data: string; expires_at: number }>();
	if (!row) return err(400, 'expired');
	await env.DB.prepare('DELETE FROM oauth WHERE id = ?1').bind(id).run();
	if (row.expires_at < now) return err(400, 'expired');
	const userId = (JSON.parse(row.data) as { user: string }).user;
	const user = await env.DB.prepare('SELECT id, email, name, pass, google_sub FROM users WHERE id = ?1').bind(userId).first<UserRow>();
	if (!user) return err(400, 'expired');
	return { status: 200, body: { token: await newSession(env, user.id, now), user: publicUser(user) } };
}

// ---------- Sinkron ----------

const SYNC_SET = new Set<string>(SYNC_KEYS);

/** Bagian yang diubah sedikit sebelum `since` ikut dikirim lagi: penulisan yang mulai lebih dulu bisa selesai belakangan. */
const SINCE_OVERLAP = 10_000;
/** Batas seluruh isi satu permintaan sinkron (semua bagian sekaligus, mis. saat pertama masuk akun). */
export const SYNC_REQUEST_MAX = SYNC_KEYS.length * SYNC_MAX_BYTES;

/** Simpan satu bagian, hanya bila HP ini sudah melihat versi terakhir di server (`base`). */
async function write(env: Env, userId: string, key: string, base: number, value: string, now: number) {
	// base 0 = HP ini belum pernah melihat bagian ini di server, jadi hanya boleh bila memang belum ada.
	const done =
		base === 0
			? await env.DB.prepare('INSERT INTO stores (user_id, key, rev, value, updated_at) VALUES (?1, ?2, 1, ?3, ?4) ON CONFLICT(user_id, key) DO NOTHING')
					.bind(userId, key, value, now)
					.run()
			: await env.DB.prepare('UPDATE stores SET rev = ?3, value = ?4, updated_at = ?5 WHERE user_id = ?1 AND key = ?2 AND rev = ?6')
					.bind(userId, key, base + 1, value, now, base)
					.run();
	if (done.meta?.changes) return { rev: base + 1 };
	const cur = await env.DB.prepare('SELECT rev, value FROM stores WHERE user_id = ?1 AND key = ?2').bind(userId, key).first<{ rev: number; value: string }>();
	return { conflict: cur ? { rev: cur.rev, value: JSON.parse(cur.value) as unknown } : { rev: 0, value: null } };
}

export async function syncRound(env: Env, userId: string, body: unknown, now: number): Promise<Result> {
	const b = (body ?? {}) as { since?: unknown; push?: unknown };
	const since = Number.isFinite(b.since) && (b.since as number) > 0 ? (b.since as number) - SINCE_OVERLAP : 0;
	const push = b.push && typeof b.push === 'object' ? (b.push as Record<string, { base?: unknown; value?: unknown }>) : {};
	const results: Record<string, unknown> = {};
	for (const [key, ch] of Object.entries(push)) {
		if (!SYNC_SET.has(key)) continue;
		if (!ch || !Number.isInteger(ch.base) || (ch.base as number) < 0 || !ch.value || typeof ch.value !== 'object') return err(400, 'invalid');
		const value = JSON.stringify(ch.value);
		if (value.length > SYNC_MAX_BYTES) return err(413, 'too large');
		results[key] = await write(env, userId, key, ch.base as number, value, now);
	}
	const { results: rows } = await env.DB.prepare('SELECT key, rev, value FROM stores WHERE user_id = ?1 AND updated_at >= ?2')
		.bind(userId, since)
		.all<{ key: string; rev: number; value: string }>();
	const stores: Record<string, { rev: number; value: unknown }> = {};
	// yang baru saja ditulis permintaan ini tidak perlu dikirim balik
	for (const r of rows) if (!(r.key in results && 'rev' in (results[r.key] as object))) stores[r.key] = { rev: r.rev, value: JSON.parse(r.value) };
	return { status: 200, body: { now, results, stores } };
}

// ---------- Router ----------

async function readJson(req: Request): Promise<unknown> {
	const text = await req.text();
	if (text.length > SYNC_REQUEST_MAX + 4096) throw new RangeError('too large');
	return text ? JSON.parse(text) : null;
}

export async function handle(req: Request, env: Env, now = Date.now(), fetcher: typeof fetch = fetch): Promise<Response> {
	const headers = cors(req, env);
	if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
	const url = new URL(req.url);
	const path = url.pathname;
	const send = (r: Result) => json(r.body, r.status, headers);

	if (req.method === 'GET' && path === '/') return json({ ok: true, service: 'muslims-daily-account', google: !!env.GOOGLE_CLIENT_ID }, 200, headers);
	if (req.method === 'GET' && path === '/auth/google') return googleStart(env, url, now);
	if (req.method === 'GET' && path === '/auth/google/callback') return googleCallback(env, url, now, fetcher);

	let body: unknown = null;
	if (req.method === 'POST' || req.method === 'PUT') {
		try {
			body = await readJson(req);
		} catch (e) {
			return e instanceof RangeError ? json({ error: 'too large' }, 413, headers) : json({ error: 'json' }, 400, headers);
		}
	}

	if (req.method === 'POST' && path === '/auth/register') return send(await register(env, body, now));
	if (req.method === 'POST' && path === '/auth/login') return send(await login(env, body, req.headers.get('CF-Connecting-IP') ?? '-', now));
	if (req.method === 'POST' && path === '/auth/google/exchange') return send(await googleExchange(env, body, now));

	const user = await authUser(env, req, now);
	if (!user) return json({ error: 'auth' }, 401, headers);

	if (req.method === 'GET' && path === '/auth/me') return json({ user: publicUser(user) }, 200, headers);
	if (req.method === 'POST' && path === '/auth/logout') {
		await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(user.sid).run();
		return json({ ok: true }, 200, headers);
	}
	if (req.method === 'POST' && path === '/auth/password') return send(await changePassword(env, user, body, now));
	if (req.method === 'POST' && path === '/account/delete') {
		await deleteAccount(env, user.id);
		return json({ ok: true }, 200, headers);
	}
	if (req.method === 'POST' && path === '/sync') return send(await syncRound(env, user.id, body, now));
	return json({ error: 'not found' }, 404, headers);
}

export default {
	fetch: (req: Request, env: Env) => handle(req, env),

	async scheduled(_c: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<void> {
		const now = Date.now();
		ctx.waitUntil(
			env.DB.batch([
				env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(now),
				env.DB.prepare('DELETE FROM oauth WHERE expires_at < ?1').bind(now),
				env.DB.prepare('DELETE FROM attempts WHERE reset_at < ?1').bind(now)
			])
		);
	}
};
