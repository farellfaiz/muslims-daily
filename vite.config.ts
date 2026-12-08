import adapter from '@sveltejs/adapter-static';
import { withPwa } from '@vite-pwa/sveltekit';
import { defineConfig, loadEnv } from 'vite';
// Versi aplikasi dan commit build-nya, ditampilkan di halaman Lainnya.
import { commit, quranBytes, version } from './scripts/build-info.mjs';

// Server notifikasi adzan (push/) dan kunci VAPID publiknya. Keduanya publik (ikut terkirim ke browser),
// jadi aman ditulis di sini. Bisa ditimpa variabel lingkungan build (Cloudflare Pages atau file .env);
// PUSH_URL=off mematikan Web Push, notifikasi lalu hanya dari penjadwal di halaman selama aplikasi terbuka.
const PUSH = {
	url: 'https://muslims-daily-push.farellfaiz.workers.dev',
	key: 'BIfELBdJk2KW-N_r7s3tNezEC7akLky6ABYZ-4ll4RVGg50QnBsp2XLpqrWj8v3K2ieVKwVMoN7BUY4YOJTanLM'
};
const env = loadEnv('production', '.', ['PUSH_URL', 'VAPID_PUBLIC_KEY', 'ACCOUNT_URL']);
const pushUrl = env.PUSH_URL === 'off' ? '' : (env.PUSH_URL || PUSH.url).replace(/\/+$/, '');
// Server akun dan sinkron (account/). ACCOUNT_URL=off menyembunyikan fitur akun dari aplikasi.
const ACCOUNT_URL = 'https://muslims-daily-account.farellfaiz.workers.dev';
const accountUrl = env.ACCOUNT_URL === 'off' ? '' : (env.ACCOUNT_URL || ACCOUNT_URL).replace(/\/+$/, '');

export default defineConfig({
	define: {
		__PUSH_URL__: JSON.stringify(pushUrl),
		__VAPID_PUBLIC_KEY__: JSON.stringify(pushUrl ? env.VAPID_PUBLIC_KEY || PUSH.key : ''),
		__ACCOUNT_URL__: JSON.stringify(accountUrl),
		__APP_VERSION__: JSON.stringify(version),
		__APP_COMMIT__: JSON.stringify(commit()),
		// ukuran unduhan isi semua surat, untuk lembar tawaran dan halaman Penyimpanan offline
		__QURAN_BYTES__: JSON.stringify(quranBytes())
	},
	plugins: [
		withPwa(
			{
				// Semua halaman di-prerender jadi file statis: cepat dibuka, bisa di-host di mana saja
				// (Vercel, Cloudflare Pages, GitHub Pages) tanpa server.
				adapter: adapter({ fallback: '404.html' }),
				// Path aset absolut (/_app/...), supaya kerangka /shell yang disajikan service worker di URL
				// bertingkat (mis. /doa/kategori/slug) tetap menemukan JS dan CSS-nya.
				paths: { relative: false },
				// CSS halaman ditanam langsung di HTML, bukan file terpisah. Tanpa ini Beranda menunggu sembilan
				// file CSS (termasuk milik onboarding) sebelum boleh tampil: di 4G lambat menahan LCP ~0,7 dtk.
				inlineStyleThreshold: 25_000
			},
			{
				// Service worker ditulis sendiri (src/service-worker/sw.ts) supaya bisa menangani
				// ketukan notifikasi adzan; daftar file precache disuntikkan saat build.
				strategies: 'buildSW',
				base: '/',
				scope: '/',
				// Service worker didaftarkan sendiri di src/lib/state/update.svelte.ts, yang juga mengatur kapan
				// versi baru dipakai (saat splash, di latar belakang, atau pindah halaman), jadi tanpa pendaftar bawaan.
				registerType: 'prompt',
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
					// Plugin memindai .svelte-kit/output, jadi pola diawali client/ (aset) atau prerendered/
					// (halaman dan data halaman). Setelah sekali dibuka, semuanya jalan tanpa internet.
					globPatterns: ['client/**/*.{js,css,svg,png,webp,woff2,json,webmanifest}', 'prerendered/**/*.{html,json}'],
					globIgnores: [
						'server/**',
						// salinan file static/data yang ikut terambil saat prerender (sudah ada dari client/)
						'prerendered/dependencies/data/**',
						// Subset Vietnam hanya diunduh browser bila memang dibutuhkan.
						'client/**/*vietnamese*',
						// Isi surat Al-Qur'an (1,3 MB), font Arab selain bawaan, lambang daerah, dan bendera
						// disimpan saat dipakai (lihat sw.ts).
						'client/data/quran/**',
						'client/**/*{amiri,noto-naskh,harmattan}*',
						'client/lambang/**',
						'client/flags/**',
						// HTML tiap doa dan tiap surat (ratusan halaman, ~3 MB) tidak perlu: data halamannya
						// (__data.json) tetap di-precache dan dirender lewat kerangka /shell (lihat sw.ts).
						'prerendered/pages/doa/**/*.html',
						'prerendered/pages/quran/*.html'
					]
				}
			}
		)
	]
});
