/** Password dan token dengan WebCrypto bawaan Workers, tanpa paket tambahan. */

const te = new TextEncoder();
/** Batas PBKDF2 di Cloudflare Workers adalah 100.000 iterasi. */
const ITER = 100_000;

export const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (h) => parseInt(h, 16));

export async function sha256Hex(s: string): Promise<string> {
	return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s))));
}

/** Acak, aman untuk URL (base64url), dari `bytes` byte. */
export function randomId(bytes: number): string {
	const b = crypto.getRandomValues(new Uint8Array(bytes));
	return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function derive(password: string, salt: Uint8Array, iter: number): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey('raw', te.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
	return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as Uint8Array<ArrayBuffer>, iterations: iter }, key, 256));
}

export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	return `pbkdf2$${ITER}$${hex(salt)}$${hex(await derive(password, salt, ITER))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [kind, iter, salt, hash] = stored.split('$');
	if (kind !== 'pbkdf2' || !iter || !salt || !hash) return false;
	const got = await derive(password, unhex(salt), Number(iter));
	const want = unhex(hash);
	// bandingkan seluruh byte, supaya lamanya tidak membocorkan di mana bedanya
	let diff = got.length ^ want.length;
	for (let i = 0; i < want.length; i++) diff |= got[i] ^ want[i];
	return diff === 0;
}
