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
import { afterSplash } from '#lib/splash.ts';
const CHECK_EVERY = 30 * 60 * 1000;
// selama ini sejak dibuka, muat ulang tidak terasa (splash masih tampil atau baru saja tutup)
const QUIET_START = 6000;

/** Hasil "Cek pembaruan" (UpdateCheck.svelte, di Penyimpanan offline dan Changelog). */
export type CheckStatus = 'idle' | 'checking' | 'downloading' | 'latest' | 'offline' | 'error';

class Update {
	/** versi baru sudah aktif dan menunggu halaman dimuat ulang */
	ready = $state(false);
	/** status pemeriksaan manual */
	status = $state<CheckStatus>('idle');
	/** versi baru sedang diunduh di latar (otomatis atau lewat Cek pembaruan): cincin di tombol Lainnya */
	downloading = $state(false);
	/** app baru saja berganti versi: pemberitahuan "Diperbarui ke vX" sekali (UpdatePill.svelte) */
	updatedTo = $state<string | null>(null);
	#reg: ServiceWorkerRegistration | undefined;

	/**
	 * Versi terakhir yang dibuka di HP ini. Berbeda dengan versi sekarang: app baru diperbarui (diam-diam di
	 * latar atau di balik splash), jadi beri tahu sekali supaya tampilan yang berubah tidak membingungkan.
	 * Pengguna lama dari sebelum penanda ini ada (v2.1.0 ke bawah) dikenali dari data yang sudah tersimpan.
	 */
	#noteVersion() {
		try {
			const KEY = 'md:version';
			const last = localStorage.getItem(KEY);
			const existing = last ?? (localStorage.getItem('md:settings') || localStorage.getItem('md:tracker') ? 'lama' : null);
			if (existing && existing !== __APP_VERSION__) this.updatedTo = __APP_VERSION__;
			localStorage.setItem(KEY, __APP_VERSION__);
		} catch {
			/* storage diblokir: lewati */
		}
	}
	dismissUpdated() {
		this.updatedTo = null;
	}

	start(): () => void {
		if (typeof navigator === 'undefined') return () => {};
		this.#noteVersion();
		if (!('serviceWorker' in navigator)) return () => {};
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
		// Didaftarkan setelah halaman selesai dimuat dan browser santai: pemasangan pertama mengunduh ratusan
		// file precache, jangan sampai berebut jaringan dan CPU dengan pemasangan halaman pertama. Juga menunggu
		// splash hilang: browser cepat dianggap santai selama splash, padahal animasinya butuh CPU dan GPU.
		let stopSplash = () => {};
		const afterLoad = (f: () => void) => {
			const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 1500));
			const loaded = () => (stopSplash = afterSplash(idle));
			if (document.readyState === 'complete') loaded();
			else addEventListener('load', loaded, { once: true });
		};
		afterLoad(() => navigator.serviceWorker
			.register('/sw.js', { scope: '/' })
			.then((r) => {
				reg = this.#reg = r;
				// versi baru mulai diunduh (bukan pemasangan pertama): tampilkan sampai aktif atau gagal
				const watch = () => {
					const sw = r.installing;
					if (!sw || !navigator.serviceWorker.controller) return;
					this.downloading = true;
					const end = () => {
						if (sw.state !== 'activated' && sw.state !== 'redundant') return;
						sw.removeEventListener('statechange', end);
						this.downloading = false;
					};
					sw.addEventListener('statechange', end);
				};
				r.addEventListener('updatefound', watch);
				watch();
			})
			.catch(() => {}));
		navigator.serviceWorker.addEventListener('controllerchange', onControl);
		document.addEventListener('visibilitychange', onVisible);
		const timer = setInterval(check, CHECK_EVERY);
		return () => {
			stopSplash();
			navigator.serviceWorker.removeEventListener('controllerchange', onControl);
			document.removeEventListener('visibilitychange', onVisible);
			clearInterval(timer);
		};
	}

	/**
	 * Cek pembaruan sekarang (tombol di Penyimpanan offline dan Changelog). Ada versi baru: diunduh service
	 * worker lalu `ready`, dan tombolnya berubah jadi "Pasang sekarang".
	 */
	async check() {
		if (this.ready || this.status === 'checking' || this.status === 'downloading') return;
		if (!navigator.onLine) return void (this.status = 'offline');
		const reg = this.#reg ?? (await navigator.serviceWorker?.getRegistration().catch(() => undefined));
		if (!reg) return void (this.status = 'error');
		this.status = 'checking';
		// sebentar saja tampil "Memeriksa…", supaya tidak sekadar berkedip
		const minWait = new Promise((r) => setTimeout(r, 700));
		try {
			await reg.update();
		} catch {
			await minWait;
			return void (this.status = navigator.onLine ? 'error' : 'offline');
		}
		await minWait;
		const sw = reg.installing ?? reg.waiting;
		if (!sw) return void (this.status = 'latest');
		this.status = 'downloading';
		await new Promise<void>((resolve) => {
			const done = () => {
				if (sw.state !== 'activated' && sw.state !== 'redundant') return;
				sw.removeEventListener('statechange', done);
				resolve();
			};
			sw.addEventListener('statechange', done);
			done();
		});
		if (sw.state === 'activated') this.ready = true;
		this.status = sw.state === 'activated' ? 'idle' : 'error';
	}

	/** Muat ulang ke halaman yang sama (atau ke `href`) supaya versi baru dipakai. */
	apply(href?: string) {
		if (href) location.href = href;
		else location.reload();
	}
}

export const update = new Update();
