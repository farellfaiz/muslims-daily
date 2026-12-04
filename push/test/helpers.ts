import { expect } from 'vitest';
import { b64url, concat, fromB64url, hkdf } from '../src/webpush.ts';

const te = new TextEncoder();

/** Kunci langganan seperti yang dibuat browser. */
export async function browserKeys() {
	const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
	const pub = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
	const auth = crypto.getRandomValues(new Uint8Array(16));
	return { pair, p256dh: b64url(pub), auth: b64url(auth) };
}

/** Kunci VAPID seperti hasil push/scripts/vapid-keys.mjs. */
export async function vapidKeys() {
	const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
	const pub = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
	const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
	return { publicKey: b64url(pub), privateKey: jwk.d!, subject: 'https://app.muslimsdaily.id', verifyKey: pair.publicKey };
}

/** Dekripsi sisi browser (RFC 8291), untuk membuktikan enkripsinya benar. */
export async function decrypt(body: Uint8Array, keys: Awaited<ReturnType<typeof browserKeys>>): Promise<string> {
	const salt = body.slice(0, 16);
	const rs = new DataView(body.buffer, body.byteOffset).getUint32(16);
	expect(rs).toBe(4096);
	const idlen = body[20];
	const asPublic = body.slice(21, 21 + idlen);
	const cipher = body.slice(21 + idlen);
	const asKey = await crypto.subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
	const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, keys.pair.privateKey, 256));
	const uaPublic = fromB64url(keys.p256dh);
	const ikm = await hkdf(fromB64url(keys.auth), shared, concat(te.encode('WebPush: info\0'), uaPublic, asPublic), 32);
	const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
	const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
	const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
	const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, cipher));
	expect(plain[plain.length - 1]).toBe(2);
	return new TextDecoder().decode(plain.slice(0, -1));
}
