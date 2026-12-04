// Buat sepasang kunci VAPID untuk server push. Jalankan sekali: node push/scripts/vapid-keys.mjs
// Kunci publik dipakai server (secret VAPID_PUBLIC_KEY) dan aplikasi (VAPID_PUBLIC_KEY saat build).
// Kunci privat hanya untuk server (secret VAPID_PRIVATE_KEY). Jangan di-commit.
const b64url = (b) => Buffer.from(b).toString('base64url');
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
const { d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
console.log(`VAPID_PUBLIC_KEY=${b64url(pub)}`);
console.log(`VAPID_PRIVATE_KEY=${d}`);
