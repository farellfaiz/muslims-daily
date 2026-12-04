/**
 * Web Push tanpa pustaka luar: enkripsi isi pesan (RFC 8291, aes128gcm) dan tanda tangan VAPID
 * (RFC 8292), semuanya lewat WebCrypto, jadi jalan di Cloudflare Workers dan di Node untuk tes.
 */

const te = new TextEncoder();

export function b64url(bytes: Uint8Array): string {
	let s = '';
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(s: string): Uint8Array<ArrayBuffer> {
	const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
}

export function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let o = 0;
	for (const p of parts) {
		out.set(p, o);
		o += p.length;
	}
	return out;
}

export async function hkdf(salt: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, length: number) {
	const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
	return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

export interface PushTarget {
	endpoint: string;
	/** kunci publik P-256 browser (base64url, 65 byte) */
	p256dh: string;
	/** rahasia auth browser (base64url, 16 byte) */
	auth: string;
}

/** Ukuran record; isi notifikasi jauh lebih kecil, jadi selalu satu record. */
const RS = 4096;

/**
 * Enkripsi isi pesan untuk satu langganan (RFC 8291). Hasilnya badan HTTP siap kirim:
 * salt (16) | rs (4) | panjang kunci (1) | kunci publik server sementara (65) | ciphertext.
 */
export async function encryptPayload(payload: Uint8Array, p256dh: string, auth: string, salt = crypto.getRandomValues(new Uint8Array(16))) {
	const uaPublic = fromB64url(p256dh);
	const authSecret = fromB64url(auth);
	const local = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
	const asPublic = new Uint8Array((await crypto.subtle.exportKey('raw', local.publicKey)) as ArrayBuffer);
	const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
	const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));

	const ikm = await hkdf(authSecret, shared, concat(te.encode('WebPush: info\0'), uaPublic, asPublic), 32);
	const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
	const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);

	const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
	// 0x02 = penanda record terakhir
	const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(payload, new Uint8Array([2]))));

	const header = new Uint8Array(21);
	header.set(salt, 0);
	new DataView(header.buffer).setUint32(16, RS);
	header[20] = asPublic.length;
	return concat(header, asPublic, cipher);
}

export interface Vapid {
	/** kunci publik P-256 mentah (base64url, 65 byte); sama dengan VAPID_PUBLIC_KEY di aplikasi */
	publicKey: string;
	/** kunci privat (base64url, 32 byte "d") */
	privateKey: string;
	/** kontak pengelola server, "mailto:..." atau "https://..." */
	subject: string;
}

export async function importVapidKey(v: Vapid): Promise<CryptoKey> {
	const pub = fromB64url(v.publicKey);
	if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID_PUBLIC_KEY tidak sah');
	const jwk: JsonWebKey = { kty: 'EC', crv: 'P-256', d: v.privateKey, x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33)), ext: true };
	return crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}

/** Header Authorization VAPID untuk satu layanan push (aud = origin endpoint), berlaku 12 jam. */
export async function vapidHeader(endpoint: string, v: Vapid, key: CryptoKey, nowMs = Date.now()): Promise<string> {
	const enc = (o: object) => b64url(te.encode(JSON.stringify(o)));
	const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud: new URL(endpoint).origin, exp: Math.floor(nowMs / 1000) + 12 * 3600, sub: v.subject })}`;
	// WebCrypto menghasilkan r||s (64 byte), persis format tanda tangan JWS ES256.
	const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(unsigned)));
	return `vapid t=${unsigned}.${b64url(sig)}, k=${v.publicKey}`;
}

/** Layanan push browser yang dikenal. Endpoint lain ditolak, supaya server ini tidak bisa dipakai menembak URL sembarang. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];

export function knownPushService(endpoint: string): boolean {
	try {
		const u = new URL(endpoint);
		return u.protocol === 'https:' && PUSH_HOSTS.some((r) => r.test(u.hostname));
	} catch {
		return false;
	}
}

/**
 * Kirim satu Web Push. Mengembalikan status HTTP layanan push (201 = diterima,
 * 404/410 = langganan sudah tidak ada dan harus dihapus).
 */
export async function sendPush(
	target: PushTarget,
	payload: string,
	authHeader: string,
	opts: { ttl: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; topic?: string } = { ttl: 600 },
	fetcher: typeof fetch = fetch
): Promise<number> {
	const body = await encryptPayload(te.encode(payload), target.p256dh, target.auth);
	const headers: Record<string, string> = {
		Authorization: authHeader,
		'Content-Encoding': 'aes128gcm',
		'Content-Type': 'application/octet-stream',
		TTL: String(opts.ttl),
		Urgency: opts.urgency ?? 'high'
	};
	if (opts.topic) headers.Topic = opts.topic;
	const res = await fetcher(target.endpoint, { method: 'POST', headers, body });
	return res.status;
}
