import { missingSurat, QURAN_CACHE, SURAT_COUNT, suratFromUrl } from '#lib/offline.ts';
import { suratUrl } from '#lib/quran.ts';
import { Persisted } from './persisted.svelte.ts';

/** Tawaran simpan Al-Qur'an sudah pernah ditampilkan (sekali saja; setelah itu lewat Lainnya). */
const prefs = new Persisted<{ offered: boolean }>('offline', { offered: false });

export type PillState = 'off' | 'core' | 'core-done' | 'quran' | 'quran-done';

/**
 * Penyimpanan offline.
 * - Pemasangan pertama (belum ada service worker): pil "Menyiapkan offline" dengan progres precache
 *   yang disiarkan src/service-worker/sw.ts, lalu "Siap dipakai tanpa internet".
 * - Setelah itu tawaran sekali untuk menyimpan semua surat (OfflinePill.svelte), dan halaman
 *   Lainnya > Penyimpanan offline untuk menyimpan atau menghapusnya kapan saja.
 * Isi surat disimpan ke cache yang sama dengan service worker, jadi langsung terbaca saat offline.
 */
class Offline {
	pill = $state<PillState>('off');
	/** progres precache (jumlah file) selama pemasangan pertama */
	done = $state(0);
	total = $state(0);
	/** inti aplikasi sudah tersimpan (service worker aktif) */
	ready = $state(false);
	/** sedang tidak ada internet */
	waiting = $state(false);
	/** jumlah surat yang tersimpan */
	quran = $state(0);
	/** sedang menyimpan semua surat */
	saving = $state(false);
	/** tawaran simpan Al-Qur'an menunggu ditampilkan (ditunda selama onboarding atau tour) */
	offerPending = $state(false);

	#hide: ReturnType<typeof setTimeout> | undefined;

	get progress() {
		return this.total ? Math.min(1, this.done / this.total) : 0;
	}

	start(): () => void {
		if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
		this.ready = !!navigator.serviceWorker.controller;
		this.waiting = !navigator.onLine;
		this.count();

		const onOnline = () => {
			this.waiting = false;
			// pemasangan yang terputus diulang; file yang sudah tersimpan tidak diunduh lagi
			if (!this.ready) navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
		};
		const onOffline = () => (this.waiting = true);
		addEventListener('online', onOnline);
		addEventListener('offline', onOffline);

		let channel: BroadcastChannel | undefined;
		const onControl = () => this.#coreDone();
		if (!this.ready) {
			// Belum dikendalikan service worker. Pemasangan pertama hanya bila belum ada yang aktif;
			// muat ulang paksa (Ctrl+Shift+R) juga tanpa pengendali, padahal semuanya sudah tersimpan.
			navigator.serviceWorker
				.getRegistration()
				.then((r) => {
					if (r?.active) this.ready = true;
					else if (!this.ready) this.pill = 'core';
				})
				.catch(() => {});
			if ('BroadcastChannel' in window) {
				channel = new BroadcastChannel('md-offline');
				channel.onmessage = (e: MessageEvent<{ type: string; done: number; total: number }>) => {
					if (e.data?.type !== 'precache') return;
					this.total = e.data.total;
					this.done = Math.max(this.done, e.data.done);
				};
			}
			navigator.serviceWorker.addEventListener('controllerchange', onControl, { once: true });
		}
		return () => {
			removeEventListener('online', onOnline);
			removeEventListener('offline', onOffline);
			navigator.serviceWorker.removeEventListener('controllerchange', onControl);
			channel?.close();
		};
	}

	#coreDone() {
		if (this.pill !== 'core') return void (this.ready = true);
		this.ready = true;
		this.done = this.total;
		this.#show('core-done', () => {
			if (!prefs.value.offered && this.quran < SURAT_COUNT) this.offerPending = true;
		});
	}

	/** tampilkan status selesai sebentar, lalu sembunyikan pil */
	#show(state: PillState, after?: () => void) {
		clearTimeout(this.#hide);
		this.pill = state;
		this.#hide = setTimeout(() => {
			if (this.pill === state) this.pill = 'off';
			after?.();
		}, 2600);
	}

	/** tawaran sudah ditampilkan: jangan tawarkan lagi */
	markOffered() {
		this.offerPending = false;
		prefs.value = { offered: true };
	}

	/** hitung surat yang tersimpan di cache */
	async count(): Promise<number[]> {
		try {
			const keys = await (await caches.open(QURAN_CACHE)).keys();
			const saved = keys.map((r) => suratFromUrl(r.url)).filter((n): n is number => n !== null);
			this.quran = new Set(saved).size;
			return saved;
		} catch {
			return [];
		}
	}

	/** simpan semua surat yang belum tersimpan, 4 sekaligus; berhenti sementara saat offline */
	async saveQuran() {
		if (this.saving) return;
		this.saving = true;
		this.pill = 'quran';
		try {
			const cache = await caches.open(QURAN_CACHE);
			const queue = missingSurat(await this.count());
			const worker = async () => {
				for (let n = queue.shift(); n !== undefined; n = queue.shift()) {
					const url = suratUrl(n);
					for (;;) {
						try {
							if (!(await cache.match(url))) {
								const res = await fetch(url);
								if (!res.ok) throw new Error(String(res.status));
								await cache.put(url, res);
							}
							this.quran++;
							break;
						} catch {
							// tanpa internet: tunggu tersambung lagi, lalu ulangi surat ini
							if (!navigator.onLine) await new Promise((r) => addEventListener('online', r, { once: true }));
							else await new Promise((r) => setTimeout(r, 1500));
						}
					}
				}
			};
			await Promise.all([worker(), worker(), worker(), worker()]);
			await this.count();
			this.#show('quran-done');
		} finally {
			this.saving = false;
			if (this.pill === 'quran') this.pill = 'off';
		}
	}

	/** hapus semua surat tersimpan (diunduh lagi saat dibuka) */
	async deleteQuran() {
		if (this.saving) return;
		await caches.delete(QURAN_CACHE);
		this.quran = 0;
	}
}

export const offline = new Offline();
