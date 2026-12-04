import { describe, expect, it } from 'vitest';
import { encryptPayload, fromB64url, importVapidKey, knownPushService, sendPush, vapidHeader } from '../src/webpush.ts';
import { browserKeys, decrypt, vapidKeys } from './helpers.ts';

const te = new TextEncoder();

describe('encryptPayload', () => {
	it('bisa dibuka browser dengan kunci langganannya', async () => {
		const keys = await browserKeys();
		const msg = JSON.stringify({ title: 'Waktu Subuh', body: 'Sudah masuk waktu Subuh, pukul 04.02 · Jakarta' });
		const body = await encryptPayload(te.encode(msg), keys.p256dh, keys.auth);
		expect(await decrypt(body, keys)).toBe(msg);
	});

	it('kunci lain tidak bisa membukanya', async () => {
		const keys = await browserKeys();
		const other = await browserKeys();
		const body = await encryptPayload(te.encode('rahasia'), keys.p256dh, keys.auth);
		await expect(decrypt(body, { ...other, p256dh: keys.p256dh, auth: keys.auth })).rejects.toThrow();
	});
});

describe('vapidHeader', () => {
	it('JWT ES256 yang sah untuk origin layanan push', async () => {
		const v = await vapidKeys();
		const now = Date.UTC(2026, 11, 4);
		const header = await vapidHeader('https://web.push.apple.com/QGx3abc', v, await importVapidKey(v), now);
		const m = header.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/)!;
		expect(m).not.toBeNull();
		expect(m[4]).toBe(v.publicKey);
		const payload = JSON.parse(new TextDecoder().decode(fromB64url(m[2])));
		expect(payload).toEqual({ aud: 'https://web.push.apple.com', exp: now / 1000 + 12 * 3600, sub: v.subject });
		const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, v.verifyKey, fromB64url(m[3]), te.encode(`${m[1]}.${m[2]}`));
		expect(ok).toBe(true);
	});
});

describe('knownPushService', () => {
	it('hanya layanan push browser lewat https', () => {
		expect(knownPushService('https://web.push.apple.com/abc')).toBe(true);
		expect(knownPushService('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
		expect(knownPushService('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
		expect(knownPushService('https://wns2-par02p.notify.windows.com/w/?token=abc')).toBe(true);
		expect(knownPushService('http://web.push.apple.com/abc')).toBe(false);
		expect(knownPushService('https://evil.example/web.push.apple.com')).toBe(false);
		expect(knownPushService('https://web.push.apple.com.evil.example/x')).toBe(false);
		expect(knownPushService('bukan url')).toBe(false);
	});
});

describe('sendPush', () => {
	it('header Web Push lengkap dan isi terenkripsi', async () => {
		const keys = await browserKeys();
		let seen: { url: string; init: RequestInit } | null = null;
		const fake = (async (url: string, init: RequestInit) => {
			seen = { url, init };
			return new Response(null, { status: 201 });
		}) as unknown as typeof fetch;
		const status = await sendPush({ endpoint: 'https://web.push.apple.com/x', ...keys }, '{"a":1}', 'vapid t=x, k=y', { ttl: 300, topic: 'adzan' }, fake);
		expect(status).toBe(201);
		const h = seen!.init.headers as Record<string, string>;
		expect(h).toMatchObject({ Authorization: 'vapid t=x, k=y', 'Content-Encoding': 'aes128gcm', TTL: '300', Urgency: 'high', Topic: 'adzan' });
		expect(await decrypt(seen!.init.body as Uint8Array, keys)).toBe('{"a":1}');
	});
});
