/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

/**
 * Service worker Muslims Daily (strategi buildSW).
 *
 * Isinya sama dengan yang dulu dibuat otomatis oleh generateSW: seluruh aplikasi disimpan untuk
 * offline, cache lama dibersihkan, dan isi surat Al-Qur'an disimpan saat dibuka. Ditulis sendiri
 * supaya bisa menerima notifikasi adzan dari server (Web Push) dan menangani ketukannya.
 */
import { cacheNames, clientsClaim } from '@vite-pwa/workbox-swkit/core';
import { ExpirationPlugin } from '@vite-pwa/workbox-swkit/expiration';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from '@vite-pwa/workbox-swkit/precaching';
import { NavigationRoute, registerRoute } from '@vite-pwa/workbox-swkit/routing';
import { CacheFirst } from '@vite-pwa/workbox-swkit/strategies';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<string | { url: string; revision: string | null }> };

// Pembaruan langsung aktif; kapan halaman dimuat ulang untuk memakainya diatur src/lib/state/update.svelte.ts.
self.skipWaiting();
clientsClaim();

// Daftar file diisi saat build (globPatterns di vite.config.ts).
// Query diabaikan saat mencocokkan: /dzikir?set=salat, /doa/semua?cari, /doa/koleksi?id=... tetap
// mendapat halamannya sendiri dari cache. Tanpa ini, URL ber-query jatuh ke kerangka beranda ('/')
// dan halaman yang dibuka langsung atau saat offline malah menampilkan beranda.
const manifest = self.__WB_MANIFEST;
precacheAndRoute(manifest, { cleanURLs: true, ignoreURLParametersMatching: [/.*/] });

// Progres precache untuk pil "Menyiapkan offline" (src/lib/state/offline.svelte.ts): selama pemasangan,
// jumlah file yang sudah tersimpan disiarkan ke halaman. Selesai saat service worker aktif.
self.addEventListener('install', () => {
	const channel = new BroadcastChannel('md-offline');
	const total = manifest.length;
	let active = false;
	self.addEventListener('activate', () => {
		active = true;
		channel.postMessage({ type: 'precache', done: total, total });
	});
	const tick = async () => {
		if (active) return;
		try {
			const done = (await (await caches.open(cacheNames.precache)).keys()).length;
			channel.postMessage({ type: 'precache', done: Math.min(done, total), total });
		} catch {
			/* cache belum ada: coba lagi */
		}
		setTimeout(tick, 400);
	};
	tick();
});
cleanupOutdatedCaches();

// Halaman yang tidak di-precache (tiap doa, tiap surat) dibuka lewat kerangka tanpa isi (src/routes/shell):
// router SvelteKit merender halaman sesuai URL dari __data.json yang sudah tersimpan, online maupun offline.
registerRoute(new NavigationRoute(createHandlerBoundToURL('/shell')));

// Isi surat Al-Qur'an (1,3 MB) tidak di-precache; disimpan saat surat dibuka.
registerRoute(
	({ url }) => url.pathname.startsWith('/data/quran/'),
	new CacheFirst({ cacheName: 'quran-surat', plugins: [new ExpirationPlugin({ maxEntries: 120 })] })
);

// Font Arab pilihan (selain bawaan Scheherazade New) disimpan saat pertama dipakai, supaya tetap tampil saat offline.
registerRoute(
	({ url }) => /(amiri|noto-naskh|harmattan)[^/]*\.woff2?$/.test(url.pathname),
	new CacheFirst({ cacheName: 'font-arab', plugins: [new ExpirationPlugin({ maxEntries: 12 })] })
);

// Lambang daerah dan bendera untuk lencana lokasi di Lainnya: hanya yang dipakai, disimpan untuk offline.
registerRoute(
	({ url }) => url.pathname.startsWith('/lambang/') || url.pathname.startsWith('/flags/'),
	new CacheFirst({ cacheName: 'lencana-lokasi', plugins: [new ExpirationPlugin({ maxEntries: 20 })] })
);

// Notifikasi adzan dari server (push/), juga saat aplikasi ditutup. Isinya PushAlert dari src/lib/adzanPush.ts.
// Tag-nya sama dengan penjadwal di halaman, jadi notifikasi yang sama tidak muncul dua kali.
// Safari mewajibkan setiap push memunculkan notifikasi, jadi selalu ditampilkan.
self.addEventListener('push', (event) => {
	let d: { title?: string; body?: string; tag?: string; lang?: string; url?: string } = {};
	try {
		d = event.data?.json() ?? {};
	} catch {
		d = { body: event.data?.text() };
	}
	const opts: NotificationOptions & { vibrate?: number[] } = {
		body: d.body ?? '',
		tag: d.tag,
		icon: '/icons/icon-192.png',
		badge: '/icons/icon-192.png',
		lang: d.lang,
		vibrate: [200, 100, 200],
		data: { url: d.url ?? '/' }
	};
	event.waitUntil(
		(async () => {
			await self.registration.showNotification(d.title || 'Muslims Daily', opts);
			// Halaman yang sedang terbuka mencatat tag ini, supaya penjadwal cadangannya tidak ikut memunculkan.
			const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			for (const w of windows) w.postMessage({ type: 'adzan-push', tag: d.tag });
		})()
	);
});

// Ketuk notifikasi adzan: pakai jendela aplikasi yang sudah terbuka, atau buka baru.
self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const path = (event.notification.data as { url?: string } | null)?.url ?? '/';
	const target = new URL(path, self.location.origin).href;
	event.waitUntil(
		(async () => {
			const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
			const open = windows.find((c) => new URL(c.url).origin === self.location.origin);
			if (open) {
				await open.focus();
				if (open.url !== target) await open.navigate(target).catch(() => undefined);
				return;
			}
			await self.clients.openWindow(target);
		})()
	);
});
