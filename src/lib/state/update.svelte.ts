/**
 * Pembaruan aplikasi tanpa repot untuk pengguna. Juga tempat service worker didaftarkan.
 *
 * Service worker versi baru langsung aktif (skipWaiting + clientsClaim di sw.ts). Di sini diatur kapan
 * halaman dimuat ulang supaya versi barunya dipakai, tanpa mengganggu yang sedang dikerjakan:
 * - dicek ulang setiap aplikasi kembali ke layar dan tiap 30 menit selama terbuka (aplikasi di HP jarang
 *   dibuka dari nol, lebih sering dilanjutkan dari latar belakang, jadi cek bawaan browser saat membuka
 *   halaman saja tidak cukup);
 * - versi baru terpasang di awal (splash masih tampil) atau saat aplikasi di latar belakang: langsung muat ulang;
 * - sedang dipakai: tampilkan pil "Versi baru siap"; versi baru dipakai saat pindah halaman berikutnya,
 *   saat aplikasi ditinggal ke latar belakang, atau saat pil diketuk.
 */
const CHECK_EVERY = 30 * 60 * 1000;
// selama ini sejak dibuka, muat ulang tidak terasa (splash masih tampil atau baru saja tutup)
const QUIET_START = 6000;

class Update {
	/** versi baru sudah aktif dan menunggu halaman dimuat ulang */
	ready = $state(false);

	start(): () => void {
		if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
		const t0 = performance.now();
		// pemasangan pertama juga memicu controllerchange; itu bukan pembaruan
		const hadController = !!navigator.serviceWorker.controller;
		let reg: ServiceWorkerRegistration | undefined;

		const check = () => {
			if (!navigator.onLine) return;
			reg?.update().catch(() => {});
		};
		const onControl = () => {
			if (!hadController || this.ready) return;
			if (document.hidden || performance.now() - t0 < QUIET_START) return this.apply();
			this.ready = true;
		};
		const onVisible = () => {
			if (document.hidden) {
				// ditinggal ke latar belakang: pakai versi baru diam-diam, saat kembali sudah segar
				if (this.ready) this.apply();
			} else check();
		};

		// Didaftarkan sendiri (bukan lewat virtual:pwa-register): pendaftar bawaan memasang muat ulang
		// otomatis begitu service worker baru sempat "menunggu", padahal kapan memuat ulang diatur di sini.
		navigator.serviceWorker
			.register('/sw.js', { scope: '/' })
			.then((r) => (reg = r))
			.catch(() => {});
		navigator.serviceWorker.addEventListener('controllerchange', onControl);
		document.addEventListener('visibilitychange', onVisible);
		const timer = setInterval(check, CHECK_EVERY);
		return () => {
			navigator.serviceWorker.removeEventListener('controllerchange', onControl);
			document.removeEventListener('visibilitychange', onVisible);
			clearInterval(timer);
		};
	}

	/** Muat ulang ke halaman yang sama (atau ke `href`) supaya versi baru dipakai. */
	apply(href?: string) {
		if (href) location.href = href;
		else location.reload();
	}
}

export const update = new Update();
