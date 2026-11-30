// Salin bendera bulat-siap (rasio 1:1) dari paket flag-icons (MIT) ke static/flags/.
//   node scripts/flags.mjs
//
// Dipakai lencana lokasi di Lainnya untuk lokasi GPS di luar Indonesia. File diunduh hanya saat dipakai
// (tidak di-precache, lihat vite.config.ts dan sw.ts), jadi 270-an bendera tidak membebani aplikasi.

import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const from = join(ROOT, 'node_modules', 'flag-icons', 'flags', '1x1');
const to = join(ROOT, 'static', 'flags');
mkdirSync(to, { recursive: true });
let n = 0;
for (const f of readdirSync(from)) {
	if (!/^[a-z]{2}\.svg$/.test(f)) continue; // hanya kode negara ISO dua huruf
	copyFileSync(join(from, f), join(to, f));
	n++;
}
copyFileSync(join(ROOT, 'node_modules', 'flag-icons', 'LICENSE'), join(to, 'LICENSE'));
console.log(`${n} bendera disalin ke static/flags`);
