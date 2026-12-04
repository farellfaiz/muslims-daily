// Render icon.svg dan maskable.svg di satu folder desain jadi PNG ukuran yang dipakai app.
// Pakai: node design/icon/render.mjs design/icon/alt-1
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
	console.error('Pakai: node design/icon/render.mjs <folder>');
	process.exit(1);
}

const out = join(dir, 'png');
mkdirSync(join(out, 'icons'), { recursive: true });

const jobs = [
	['icon.svg', 'icons/icon-512.png', 512],
	['icon.svg', 'icons/icon-192.png', 192],
	['icon.svg', 'apple-touch-icon.png', 180],
	['favicon.svg', 'favicon.png', 96],
	['maskable.svg', 'icons/maskable-512.png', 512]
];

for (const [src, dest, size] of jobs) {
	await sharp(join(dir, src), { density: 72 * (size / 100) * 4 })
		.resize(size, size)
		.png()
		.toFile(join(out, dest));
	console.log(dest, size);
}
