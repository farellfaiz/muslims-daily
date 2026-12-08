import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle, type D1Database, type D1Prepared, type Env } from '../src/index.ts';
import { hashPassword, verifyPassword } from '../src/crypto.ts';

/** D1 tiruan di atas SQLite bawaan Node, dengan skema yang sama (account/schema.sql). */
function fakeD1(): D1Database & { db: DatabaseSync } {
	const db = new DatabaseSync(':memory:');
	db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
	const prep = (sql: string, args: unknown[] = []): D1Prepared & { exec(): unknown } => ({
		bind: (...v: unknown[]) => prep(sql, v),
		run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) } }),
		all: async <T,>() => ({ results: db.prepare(sql).all(...(args as never[])) as T[] }),
		first: async <T,>() => (db.prepare(sql).get(...(args as never[])) as T) ?? null,
		exec: () => db.prepare(sql).run(...(args as never[]))
	});
	return { db, prepare: (sql) => prep(sql), batch: async (st) => st.map((s) => (s as ReturnType<typeof prep>).exec()) };
}

const APP = 'https://app.muslimsdaily.id';
const BASE = 'https://account.test';
let env: Env & { DB: ReturnType<typeof fakeD1> };
let now = Date.UTC(2026, 11, 8);

beforeEach(() => {
	env = { DB: fakeD1(), ALLOWED_ORIGINS: APP, GOOGLE_CLIENT_ID: 'cid.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'secret' };
	now = Date.UTC(2026, 11, 8);
});

async function call(method: string, path: string, body?: unknown, token?: string, fetcher?: typeof fetch) {
	const headers: Record<string, string> = { Origin: APP };
	if (body !== undefined) headers['Content-Type'] = 'application/json';
	if (token) headers.Authorization = 'Bearer ' + token;
	const res = await handle(new Request(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, now, fetcher);
	const text = await res.text();
	return { status: res.status, headers: res.headers, data: text ? JSON.parse(text) : null };
}

const signup = async (email = 'Farell@Example.com', password = 'rahasia123') => (await call('POST', '/auth/register', { email, password, name: 'Farell' })).data;

describe('password', () => {
	it('hash bisa dicek, dan salah ditolak', async () => {
		const h = await hashPassword('bismillah');
		expect(h.startsWith('pbkdf2$100000$')).toBe(true);
		expect(await verifyPassword('bismillah', h)).toBe(true);
		expect(await verifyPassword('Bismillah', h)).toBe(false);
	});
});

describe('daftar dan masuk', () => {
	it('daftar lalu masuk dengan email huruf besar-kecil berbeda', async () => {
		const r = await signup();
		expect(r.user).toMatchObject({ email: 'farell@example.com', name: 'Farell', hasPassword: true, google: false });
		expect(r.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
		const me = await call('GET', '/auth/me', undefined, r.token);
		expect(me.data.user.email).toBe('farell@example.com');
		const l = await call('POST', '/auth/login', { email: ' FARELL@example.com ', password: 'rahasia123' });
		expect(l.status).toBe(200);
		// token tidak disimpan apa adanya
		const rows = env.DB.db.prepare('SELECT id FROM sessions').all() as { id: string }[];
		expect(rows.some((s) => s.id === r.token)).toBe(false);
	});

	it('menolak email dobel, password pendek, email rusak', async () => {
		await signup();
		expect((await call('POST', '/auth/register', { email: 'farell@example.com', password: 'rahasia123' })).data.error).toBe('exists');
		expect((await call('POST', '/auth/register', { email: 'a@b.co', password: 'pendek' })).data.error).toBe('password');
		expect((await call('POST', '/auth/register', { email: 'bukan-email', password: 'rahasia123' })).data.error).toBe('email');
	});

	it('password salah dibatasi setelah 10 kali', async () => {
		await signup();
		for (let i = 0; i < 10; i++) expect((await call('POST', '/auth/login', { email: 'farell@example.com', password: 'salah' })).status).toBe(401);
		expect((await call('POST', '/auth/login', { email: 'farell@example.com', password: 'rahasia123' })).status).toBe(429);
		now += 16 * 60_000;
		expect((await call('POST', '/auth/login', { email: 'farell@example.com', password: 'rahasia123' })).status).toBe(200);
	});

	it('keluar mematikan token, hapus akun menghapus semuanya', async () => {
		const { token } = await signup();
		await call('POST', '/sync', { push: { tracker: { base: 0, value: { logs: {} } } } }, token);
		expect((await call('POST', '/auth/logout', undefined, token)).status).toBe(200);
		expect((await call('GET', '/auth/me', undefined, token)).status).toBe(401);
		const { token: t2 } = (await call('POST', '/auth/login', { email: 'farell@example.com', password: 'rahasia123' })).data;
		expect((await call('POST', '/account/delete', undefined, t2)).status).toBe(200);
		expect(env.DB.db.prepare('SELECT COUNT(*) n FROM stores').get()).toEqual({ n: 0 });
		expect(env.DB.db.prepare('SELECT COUNT(*) n FROM users').get()).toEqual({ n: 0 });
	});

	it('ganti password butuh password lama', async () => {
		const { token } = await signup();
		expect((await call('POST', '/auth/password', { current: 'salah', next: 'barubaru1' }, token)).status).toBe(401);
		expect((await call('POST', '/auth/password', { current: 'rahasia123', next: 'barubaru1' }, token)).status).toBe(200);
		expect((await call('POST', '/auth/login', { email: 'farell@example.com', password: 'barubaru1' })).status).toBe(200);
	});

	it('CORS hanya untuk origin aplikasi', async () => {
		const res = await handle(new Request(BASE + '/auth/me', { method: 'OPTIONS', headers: { Origin: 'https://jahat.example' } }), env, now);
		expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
		const ok = await handle(new Request(BASE + '/auth/me', { method: 'OPTIONS', headers: { Origin: APP } }), env, now);
		expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(APP);
	});
});

describe('sinkron', () => {
	const sync = (token: string, push: Record<string, unknown> = {}, since = 0) => call('POST', '/sync', { since, push }, token);

	it('rev naik, base lama ditolak dengan isi terbaru', async () => {
		const { token } = await signup();
		const a = await sync(token, { tracker: { base: 0, value: { logs: { '2026-12-08': { subuh: true } } } } });
		expect(a.status).toBe(200);
		expect(a.data.results.tracker).toEqual({ rev: 1 });
		// yang baru ditulis tidak dikirim balik
		expect(a.data.stores).toEqual({});
		now += 1000;
		const b = await sync(token, { tracker: { base: 1, value: { logs: { '2026-12-08': { subuh: true, dzuhur: true } } } } });
		expect(b.data.results.tracker).toEqual({ rev: 2 });
		// HP lain masih mengira rev 1
		const c = await sync(token, { tracker: { base: 1, value: { logs: {} } } });
		expect(c.data.results.tracker).toEqual({ conflict: { rev: 2, value: { logs: { '2026-12-08': { subuh: true, dzuhur: true } } } } });
		// HP baru (base 0) juga ditolak bila server sudah punya isinya
		expect((await sync(token, { tracker: { base: 0, value: { logs: {} } } })).data.results.tracker.conflict.rev).toBe(2);
		expect((await sync(token)).data.stores.tracker.rev).toBe(2);
	});

	it('kirim dan terima dalam satu permintaan, hanya yang berubah sejak terakhir', async () => {
		const { token } = await signup();
		const first = await sync(token, { doa: { base: 0, value: { favs: [1] } }, theme: { base: 0, value: { mode: 'dark' } } });
		const t1 = first.data.now;
		now += 60_000;
		// HP lain mengubah tema
		await sync(token, { theme: { base: 1, value: { mode: 'light' } } });
		now += 60_000;
		// HP ini: kirim favorit baru sekaligus terima tema; doa tidak dikirim balik, bagian lain tidak ikut
		const r = await sync(token, { doa: { base: 1, value: { favs: [1, 2] } } }, t1);
		expect(r.data.results.doa).toEqual({ rev: 2 });
		expect(r.data.stores).toEqual({ theme: { rev: 2, value: { mode: 'light' } } });
		expect(r.data.now).toBe(now);
		// tanpa since: semuanya
		expect(Object.keys((await sync(token)).data.stores).sort()).toEqual(['doa', 'theme']);
	});

	it('menolak tanpa token, kunci asing diabaikan, data milik akun lain tidak terlihat', async () => {
		const one = await signup();
		const two = await signup('lain@example.com');
		expect((await sync(one.token, { rahasia: { base: 0, value: {} } })).data.results).toEqual({});
		expect((await call('POST', '/sync', {})).status).toBe(401);
		await sync(one.token, { doa: { base: 0, value: { favs: [1] } } });
		expect((await sync(two.token)).data.stores).toEqual({});
	});

	it('menolak isi rusak atau terlalu besar', async () => {
		const { token } = await signup();
		expect((await sync(token, { tracker: { base: 0, value: { x: 'a'.repeat(600 * 1024) } } })).status).toBe(413);
		expect((await sync(token, { tracker: { base: -1, value: {} } })).status).toBe(400);
		expect((await sync(token, { tracker: { base: 0, value: 'teks' } })).status).toBe(400);
	});
});

describe('Google', () => {
	const idToken = (claims: Record<string, unknown>) =>
		'h.' + Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: env.GOOGLE_CLIENT_ID, email_verified: true, ...claims })).toString('base64url') + '.s';

	async function googleLogin(claims: Record<string, unknown>, to = '/lainnya/akun') {
		const start = await handle(new Request(`${BASE}/auth/google?origin=${encodeURIComponent(APP)}&return=${encodeURIComponent(to)}`), env, now);
		expect(start.status).toBe(302);
		const g = new URL(start.headers.get('Location')!);
		expect(g.origin).toBe('https://accounts.google.com');
		expect(g.searchParams.get('redirect_uri')).toBe(`${BASE}/auth/google/callback`);
		const state = g.searchParams.get('state')!;
		let sent: URLSearchParams | null = null;
		const fetcher = (async (_url: string, init: RequestInit) => {
			sent = new URLSearchParams(String(init.body));
			return new Response(JSON.stringify({ id_token: idToken(claims) }));
		}) as unknown as typeof fetch;
		const cb = await handle(new Request(`${BASE}/auth/google/callback?state=${state}&code=abc`), env, now, fetcher);
		expect(sent!.get('code_verifier')).toBeTruthy();
		const back = new URL(cb.headers.get('Location')!);
		expect(back.origin + back.pathname).toBe(APP + to);
		const h = new URLSearchParams(back.hash.slice(1));
		if (h.get('error')) return { error: h.get('error') };
		const ex = await call('POST', '/auth/google/exchange', { code: h.get('code') });
		// kode hanya sekali pakai
		expect((await call('POST', '/auth/google/exchange', { code: h.get('code') })).status).toBe(400);
		return ex.data;
	}

	it('akun baru dari Google, lalu masuk lagi ke akun yang sama', async () => {
		const a = await googleLogin({ sub: 'g1', email: 'Siti@gmail.com', name: 'Siti' });
		expect(a.user).toMatchObject({ email: 'siti@gmail.com', name: 'Siti', google: true, hasPassword: false });
		// dari onboarding: kembali ke Beranda
		const b = await googleLogin({ sub: 'g1', email: 'siti@gmail.com' }, '/');
		expect(b.user.id).toBe(a.user.id);
		// tanpa password, masuk pakai email memberi tahu untuk pakai Google
		expect((await call('POST', '/auth/login', { email: 'siti@gmail.com', password: 'apaajadeh' })).data.error).toBe('google-only');
	});

	it('menautkan ke akun email yang sama, password lama dan sesinya dicabut', async () => {
		const pw = await signup('siti@gmail.com');
		const g = await googleLogin({ sub: 'g1', email: 'siti@gmail.com' });
		expect(g.user.id).toBe(pw.user.id);
		expect(g.user).toMatchObject({ google: true, hasPassword: false });
		expect((await call('GET', '/auth/me', undefined, pw.token)).status).toBe(401);
		expect((await call('POST', '/auth/login', { email: 'siti@gmail.com', password: 'rahasia123' })).status).toBe(401);
	});

	it('menolak email yang belum diverifikasi Google dan origin asing', async () => {
		expect(await googleLogin({ sub: 'g2', email: 'x@gmail.com', email_verified: false })).toEqual({ error: 'google' });
		const bad = await handle(new Request(`${BASE}/auth/google?origin=${encodeURIComponent('https://jahat.example')}`), env, now);
		expect(bad.status).toBe(400);
		const badReturn = await handle(new Request(`${BASE}/auth/google?origin=${encodeURIComponent(APP)}&return=${encodeURIComponent('//jahat.example')}`), env, now);
		expect(badReturn.status).toBe(400);
	});

	it('state kedaluwarsa atau palsu', async () => {
		const res = await handle(new Request(`${BASE}/auth/google/callback?state=palsu&code=abc`), env, now);
		expect(res.status).toBe(400);
	});
});
