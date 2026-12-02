// @ts-nocheck (modul Node, proyek ini sengaja tanpa @types/node)
// Info build yang ditampilkan di halaman Lainnya: versi dari package.json (lihat CHANGELOG.md)
// dan hash commit pendek. Dipakai oleh vite.config.ts.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

/** @type {string} */
export const version = JSON.parse(readFileSync('package.json', 'utf8')).version;

/** @returns {string} hash commit pendek, kosong bila tidak diketahui */
export function commit() {
	// Cloudflare Pages mengisi CF_PAGES_COMMIT_SHA saat build; di lokal diambil dari git.
	const env = process.env.CF_PAGES_COMMIT_SHA;
	if (env) return env.slice(0, 7);
	try {
		return execSync('git rev-parse --short HEAD').toString().trim();
	} catch {
		return '';
	}
}

/**
 * Perkiraan unduhan isi 114 surat (gzip, seperti dikirim server), untuk tawaran "Simpan Al-Qur'an"
 * dan halaman Penyimpanan offline.
 * @returns {number} byte
 */
export function quranBytes() {
	const dir = 'static/data/quran';
	return readdirSync(dir).reduce((n, f) => n + gzipSync(readFileSync(`${dir}/${f}`)).length, 0);
}
