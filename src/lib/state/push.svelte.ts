import type { PushConfig } from '#lib/adzanPush.ts';
import { Persisted } from './persisted.svelte.ts';

/**
 * Langganan Web Push ke server notifikasi adzan (push/). Dengan ini notifikasi tetap sampai walau
 * aplikasi ditutup, termasuk di iPhone yang membekukan aplikasi begitu ditinggal.
 *
 * Yang dikirim ke server hanya PushConfig (lokasi dibulatkan, metode, koreksi, zona waktu, bahasa,
 * pilihan adzan) dan alamat langganan push dari browser. Tanpa akun.
 */

const URL_ = __PUSH_URL__;
const KEY = __VAPID_PUBLIC_KEY__;
/** Kirim ulang walau tidak ada yang berubah, supaya server tahu langganan ini masih dipakai. */
const REFRESH = 7 * 864e5;

/** Kiriman terakhir yang diterima server: alamat langganan, isi pengaturan, dan kapan. */
export const pushSync = new Persisted<{ endpoint: string; sig: string; at: number }>('push', { endpoint: '', sig: '', at: 0 });

/** Server push dipasang di build ini dan browser mendukung Web Push. */
export function pushAvailable(): boolean {
	return !!URL_ && !!KEY && typeof window !== 'undefined' && 'PushManager' in window && 'serviceWorker' in navigator;
}

/** Server sudah menerima langganan perangkat ini. */
export const pushOn = () => pushAvailable() && !!pushSync.value.endpoint;

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
	const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4));
	return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function sameKey(sub: PushSubscription, key: Uint8Array): boolean {
	const k = sub.options?.applicationServerKey;
	if (!k) return true;
	const a = new Uint8Array(k);
	return a.length === key.length && a.every((v, i) => v === key[i]);
}

async function post(path: string, body: unknown): Promise<boolean> {
	try {
		const res = await fetch(URL_ + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
		return res.ok;
	} catch {
		return false;
	}
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Samakan langganan dengan pengaturan sekarang. config null = notifikasi dimatikan: langganan
 * dihapus dari server dan browser. Panggilan berurutan, supaya nyala-mati cepat tidak saling tumpuk.
 */
export function syncPush(config: PushConfig | null, force = false): Promise<boolean> {
	const run = () => (config ? subscribe(config, force) : unsubscribe());
	const p = queue.then(run, run);
	queue = p.catch(() => undefined);
	return p;
}

async function subscribe(config: PushConfig, force: boolean): Promise<boolean> {
	if (!pushAvailable()) return false;
	const reg = await navigator.serviceWorker.ready;
	const key = keyBytes(KEY);
	let sub = await reg.pushManager.getSubscription();
	// Kunci server berganti: langganan lama tidak bisa dipakai lagi.
	if (sub && !sameKey(sub, key)) {
		await sub.unsubscribe().catch(() => undefined);
		sub = null;
	}
	sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
	const sig = JSON.stringify([sub.endpoint, config]);
	const last = pushSync.value;
	if (!force && last.sig === sig && Date.now() - last.at < REFRESH) return true;
	const ok = await post('/subscribe', { subscription: sub.toJSON(), config });
	if (ok) pushSync.value = { endpoint: sub.endpoint, sig, at: Date.now() };
	return ok;
}

async function unsubscribe(): Promise<boolean> {
	const last = pushSync.value;
	if (!pushAvailable()) return true;
	const reg = await navigator.serviceWorker.getRegistration();
	const sub = await reg?.pushManager.getSubscription();
	const endpoint = sub?.endpoint ?? last.endpoint;
	if (!endpoint) return true;
	const ok = await post('/unsubscribe', { endpoint });
	await sub?.unsubscribe().catch(() => undefined);
	pushSync.value = { endpoint: '', sig: '', at: 0 };
	return ok;
}
