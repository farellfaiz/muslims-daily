import adapter from '@sveltejs/adapter-static';
import { withPwa } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vite';
// Versi aplikasi dan commit build-nya, ditampilkan di halaman Lainnya.
import { commit, version } from './scripts/build-info.mjs';

export default defineConfig({
	define: {
		__APP_VERSION__: JSON.stringify(version),
		__APP_COMMIT__: JSON.stringify(commit())
	},
	plugins: [
		withPwa(
			{
				// Semua halaman di-prerender jadi file statis: cepat dibuka, bisa di-host di mana saja
				// (Vercel, Cloudflare Pages, GitHub Pages) tanpa server.
				adapter: adapter({ fallback: '404.html' })
			},
			{
				// Service worker ditulis sendiri (src/service-worker/sw.ts) supaya bisa menangani
				// ketukan notifikasi adzan; daftar file precache disuntikkan saat build.
				strategies: 'buildSW',
				base: '/',
				scope: '/',
				registerType: 'autoUpdate',
				injectRegister: false,
				manifest: {
					name: 'Muslims Daily',
					short_name: 'Muslims Daily',
					description: 'Jadwal salat, tracker salat, dan kumpulan doa harian. Ringan dan bisa offline.',
					lang: 'id',
					start_url: '/',
					scope: '/',
					display: 'standalone',
					orientation: 'portrait',
					background_color: '#FAF6F1',
					theme_color: '#FAF6F1',
					categories: ['lifestyle', 'education', 'books'],
					icons: [
						{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
						{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
						{ src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
					],
					shortcuts: [
						{ name: 'Tracker salat', url: '/tracker', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
						{ name: 'Kumpulan doa', url: '/doa', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] }
					]
				},
				buildSW: {
					swSrc: 'src/service-worker/sw.ts',
					// Seluruh aplikasi (termasuk font dan semua doa) di-precache: setelah sekali dibuka,
					// semuanya jalan tanpa internet.
					globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,json}'],
					// Subset Vietnam hanya diunduh browser bila memang dibutuhkan, tidak perlu disimpan offline.
					// Isi surat Al-Qur'an (1,3 MB) tidak di-precache; disimpan saat surat dibuka (lihat sw.ts).
					// Font Arab selain bawaan (Scheherazade New), lambang daerah, dan bendera juga tidak di-precache;
					// disimpan saat dipakai (lihat sw.ts).
					globIgnores: ['**/*vietnamese*', '**/data/quran/**', '**/*amiri*', '**/*noto-naskh*', '**/*harmattan*', 'lambang/**', 'flags/**']
				}
			}
		)
	]
});
