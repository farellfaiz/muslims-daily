// @ts-nocheck (modul Node, proyek ini sengaja tanpa @types/node)
// Info build yang ditampilkan di halaman Lainnya: versi dari package.json (lihat CHANGELOG.md)
// dan hash commit pendek. Dipakai oleh vite.config.ts.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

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
