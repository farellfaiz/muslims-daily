import { resolve } from '#lib/sync.ts';
import { SYNC_KEYS, type SyncKey } from '#lib/syncKeys.ts';
import { akun, type AccountUser } from './akun.svelte.ts';
import { profile } from './app.svelte.ts';
import { dirtyKeys, Persisted, setDirty, syncTrack } from './persisted.svelte.ts';
// Semua bagian yang disinkronkan harus sudah terdaftar di Persisted.all sebelum sinkron jalan.
import './app.svelte.ts';
import './baca.svelte.ts';
import '#lib/i18n.svelte.ts';

/**
 * Akun dan sinkron data antar-perangkat (server: account/).
 *
 * Akun opsional. Selama masuk, tiap bagian di SYNC_KEYS punya nomor versi (rev) di server. Satu putaran sinkron
 * = satu permintaan: kirim bagian yang berubah di HP ini beserta rev terakhir yang ia kenal, sekaligus terima
 * bagian yang diubah perangkat lain sejak putaran sebelumnya. Bila perangkat lain lebih dulu mengubah bagian yang
 * sama, server menolak bagian itu, HP menggabungkan keduanya (src/lib/sync.ts) lalu mengirim lagi. Jadi tidak ada
 * catatan yang tertimpa walau pengguna berpindah-pindah tablet, HP, dan laptop.
 *
 * Kapan sinkron jalan: saat app dibuka, kembali ke app atau jendelanya, internet kembali, sebentar setelah ada
 * perubahan, tiap 30 detik selama app terlihat, dan saat app ditinggal (kirimannya tetap sampai walau tab ditutup).
 * Tanpa internet app tetap jalan; perubahan menunggu dan terkirim nanti.
 */

const API = __ACCOUNT_URL__;

export { akun, type AccountUser };
/**
 * revs: rev tiap bagian yang terakhir dikenal HP ini. fresh: baru masuk, belum sekali pun sinkron.
 * at: terakhir berhasil (jam HP). since: jam server saat itu, untuk meminta yang berubah sesudahnya saja.
 */
const meta = new Persisted<{ revs: Record<string, number>; fresh: boolean; at: number; since: number }>('sync', { revs: {}, fresh: false, at: 0, since: 0 });

class SyncStatus {
	busy = $state(false);
	/** terakhir berhasil sinkron (ms), 0 = belum */
	at = $state(meta.value.at);
	/** gagal terakhir: 'offline' atau 'server', kosong = baik-baik saja */
	error = $state<'' | 'offline' | 'server'>('');
	/** ada perubahan di HP ini yang belum terkirim */
	pending = $state(false);
}
export const sync = new SyncStatus();

export const accountAvailable = () => !!API;
export const signedIn = () => !!akun.value.token;

export class AccountError extends Error {
	constructor(
		readonly code: string,
		readonly status: number
	) {
		super(code);
	}
}

/** Panggil server akun. Token yang sudah tidak berlaku membuat HP ini keluar (data di HP tetap). */
async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean; keepalive?: boolean } = {}): Promise<T> {
	const headers: Record<string, string> = {};
	if (init.body !== undefined) headers['Content-Type'] = 'application/json';
	if (init.auth !== false && akun.value.token) headers.Authorization = 'Bearer ' + akun.value.token;
	const body = init.body === undefined ? undefined : JSON.stringify(init.body);
	let res: Response;
	try {
		// keepalive: kiriman tetap sampai walau tab ditutup atau app dibekukan (browser membatasinya 64 KB)
		res = await fetch(API + path, { method: init.method ?? 'GET', headers, body, keepalive: !!init.keepalive && (body?.length ?? 0) < 60_000 });
	} catch {
		throw new AccountError('offline', 0);
	}
	const data = (await res.json().catch(() => ({}))) as T & { error?: string };
	if (res.status === 401 && init.auth !== false && data.error === 'auth') {
		signOutLocal();
		throw new AccountError('auth', 401);
	}
	if (!res.ok) throw new AccountError(data.error ?? 'server', res.status);
	return data;
}

type Session = { token: string; user: AccountUser };

/** Selesai masuk: semua bagian dianggap berubah supaya isi HP ini dan isi akun disatukan pada sinkron pertama. */
function begin(s: Session) {
	akun.value = { token: s.token, user: s.user };
	meta.value = { revs: {}, fresh: true, at: 0, since: 0 };
	setDirty([...SYNC_KEYS]);
	// Nama panggilan belum diisi: pakai nama dari akun. Dari Google cuma nama depannya; nama yang diisi saat
	// daftar dengan email sudah berupa nama panggilan, jadi dipakai utuh.
	const n = s.user.name.trim();
	if (!profile.value.name.trim() && n) profile.apply({ ...profile.value, name: s.user.google ? n.split(/\s+/)[0] : n });
	syncTrack.on = true;
	startSync();
	return syncNow();
}

export async function register(email: string, password: string, name = profile.value.name) {
	await begin(await api<Session>('/auth/register', { method: 'POST', body: { email, password, name }, auth: false }));
}

export async function login(email: string, password: string) {
	await begin(await api<Session>('/auth/login', { method: 'POST', body: { email, password }, auth: false }));
}

/** Ke halaman Google; kembali ke `<back>#code=...` (Akun atau Beranda) lalu ditukar lewat `finishGoogle`. */
export function googleUrl(back: '/lainnya/akun' | '/' = '/lainnya/akun'): string {
	return `${API}/auth/google?origin=${encodeURIComponent(location.origin)}&return=${encodeURIComponent(back)}`;
}

/**
 * Kembali dari halaman Google: `#code=...` (berhasil) atau `#error=...` di alamat. Hash langsung dibersihkan,
 * supaya kode sekali pakai tidak tertinggal di riwayat. null bila halaman tidak dibuka dari login Google.
 */
export function googleReturn(): { code: string | null; error: string | null } | null {
	const h = new URLSearchParams(location.hash.slice(1));
	const code = h.get('code');
	const error = h.get('error');
	if (!code && !error) return null;
	history.replaceState(history.state, '', location.pathname + location.search);
	return { code, error };
}

export const codeOf = (e: unknown) => (e instanceof AccountError ? e.code : 'server');

export async function finishGoogle(code: string) {
	await begin(await api<Session>('/auth/google/exchange', { method: 'POST', body: { code }, auth: false }));
}

export async function refreshUser() {
	const r = await api<{ user: AccountUser }>('/auth/me');
	akun.value = { ...akun.value, user: r.user };
}

export async function setPassword(next: string, current?: string) {
	const r = await api<{ user: AccountUser }>('/auth/password', { method: 'POST', body: { next, current } });
	akun.value = { ...akun.value, user: r.user };
}

function signOutLocal() {
	akun.value = { token: '', user: null };
	meta.value = { revs: {}, fresh: false, at: 0, since: 0 };
	setDirty([]);
	syncTrack.on = false;
	sync.pending = false;
	sync.at = 0;
}

/** Keluar dari akun di HP ini. Data di HP tetap ada; sinkron berhenti. */
export async function logout() {
	// kirim perubahan terakhir dulu, supaya tidak tertinggal di HP ini saja
	await syncNow().catch(() => {});
	await api('/auth/logout', { method: 'POST' }).catch(() => {});
	signOutLocal();
}

/** Hapus akun dan semua data sinkronnya di server. Data di HP ini tidak disentuh. */
export async function deleteAccount() {
	await api('/account/delete', { method: 'POST' });
	signOutLocal();
}

// ---------- Sinkron ----------

const store = (key: string) => Persisted.all.get(key);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Pakai isi dari akun. Bentuk lama/baru dilengkapi dengan isi sekarang, seperti saat dibaca dari localStorage. */
function take(p: Persisted<unknown>, v: unknown) {
	const cur = p.value;
	p.apply(cur && typeof cur === 'object' && !Array.isArray(cur) ? { ...cur, ...(v as object) } : v);
}

let running: Promise<void> | null = null;
let again = false;
/** terakhir menghubungi server (jam HP), untuk menahan pemicu yang datang beruntun */
let lastRun = 0;
const QUIET = 4000;

/**
 * Satu putaran sinkron. Panggilan selagi berjalan ditampung jadi satu putaran berikutnya.
 * Tanpa perubahan di HP ini, panggilan beruntun (fokus + terlihat + online sekaligus) cukup sekali.
 */
export function syncNow(opts: { keepalive?: boolean; force?: boolean } = {}): Promise<void> {
	if (!signedIn() || !API) return Promise.resolve();
	if (running) {
		again = true;
		return running;
	}
	if (!opts.force && !dirtyKeys().length && Date.now() - lastRun < QUIET) return Promise.resolve();
	running = (async () => {
		sync.busy = true;
		try {
			let n = 0;
			do {
				again = false;
				lastRun = Date.now();
				await round(!!opts.keepalive);
			} while (again && signedIn() && ++n < 5);
			sync.error = '';
		} catch (e) {
			sync.error = e instanceof AccountError && e.code === 'offline' ? 'offline' : 'server';
			if (!(e instanceof AccountError)) console.error('sinkron gagal', e);
		} finally {
			sync.busy = false;
			sync.pending = dirtyKeys().length > 0;
			running = null;
		}
	})();
	return running;
}

/** Bagian yang diubah selama satu putaran sinkron berjalan. */
const touched = new Set<string>();
const SYNCED = new Set<string>(SYNC_KEYS);

type Reply = {
	now: number;
	results: Record<string, { rev: number } | { conflict: { rev: number; value: unknown } }>;
	stores: Record<string, { rev: number; value: unknown }>;
};

async function round(keepalive: boolean) {
	touched.clear();
	const fresh = meta.value.fresh;
	const revs = { ...meta.value.revs };
	const dirty = new Set(dirtyKeys().filter((k) => SYNCED.has(k) && store(k)));
	const push: Record<string, { base: number; value: unknown }> = {};
	for (const key of dirty) push[key] = { base: revs[key] ?? 0, value: store(key)!.value };

	const r = await api<Reply>('/sync', { method: 'POST', body: { since: meta.value.since, push }, keepalive });
	if (!signedIn()) return;

	// 1. Hasil kiriman: diterima, atau perangkat lain lebih dulu (gabungkan, kirim lagi bila hasilnya beda).
	for (const [key, res] of Object.entries(r.results)) {
		const p = store(key);
		if (!p) continue;
		if ('rev' in res) {
			revs[key] = res.rev;
			dirty.delete(key);
			continue;
		}
		take(p, resolve(key as SyncKey, p.value, res.conflict.value, fresh));
		revs[key] = res.conflict.rev;
		if (same(p.value, res.conflict.value)) dirty.delete(key);
		else again = true;
	}

	// 2. Yang diubah perangkat lain.
	for (const [key, s] of Object.entries(r.stores)) {
		const p = store(key);
		if (!p || !SYNCED.has(key) || s.rev <= (revs[key] ?? 0)) continue;
		if (dirty.has(key) || touched.has(key)) {
			// berubah juga di HP ini selama permintaan berjalan: gabungkan, kirim di putaran berikutnya
			take(p, resolve(key as SyncKey, p.value, s.value, fresh));
			dirty.add(key);
			again = true;
		} else {
			take(p, s.value);
		}
		revs[key] = s.rev;
	}

	// Yang berubah selama putaran ini tetap tercatat, terkirim di putaran berikutnya.
	setDirty([...dirty, ...touched]);
	if (touched.size) again = true;
	meta.value = { revs, fresh: false, at: Date.now(), since: r.now };
	sync.at = meta.value.at;
}

let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let poll: ReturnType<typeof setInterval> | undefined;
/** Selama app terlihat, cek perubahan dari perangkat lain sesering ini. */
const POLL = 30_000;

/** Pasang pemicu sinkron. Dipanggil saat app dibuka bila ada akun, dan setelah masuk. */
export function startSync() {
	sync.pending = dirtyKeys().length > 0;
	if (started || typeof window === 'undefined') return;
	started = true;
	syncTrack.changed = (key) => {
		touched.add(key);
		sync.pending = true;
		clearTimeout(timer);
		timer = setTimeout(() => syncNow(), 1200);
	};
	const visible = () => {
		clearInterval(poll);
		if (document.visibilityState === 'visible') {
			syncNow();
			poll = setInterval(() => syncNow(), POLL);
		} else if (dirtyKeys().length) {
			// ditinggal (pindah ke perangkat lain) dengan perubahan yang belum terkirim: kirim sekarang
			clearTimeout(timer);
			syncNow({ keepalive: true, force: true });
		}
	};
	document.addEventListener('visibilitychange', visible);
	visible();
	// laptop: jendela yang tetap terlihat tapi baru difokus lagi
	addEventListener('focus', () => syncNow());
	addEventListener('online', () => syncNow({ force: true }));
	addEventListener('pagehide', () => {
		if (dirtyKeys().length) syncNow({ keepalive: true, force: true });
	});
}
