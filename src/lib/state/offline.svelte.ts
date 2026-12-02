import { missingSurat, QURAN_CACHE, SURAT_COUNT, suratFromUrl } from '#lib/offline.ts';
import { suratUrl } from '#lib/quran.ts';
import { Persisted } from './persisted.svelte.ts';

/**
 * offered: tawaran simpan Al-Qur'an sudah pernah ditampilkan (sekali saja; setelah itu lewat Lainnya).
 * notice: pemasangan pertama sudah dimulai dan kabar "Siap dipakai tanpa internet" belum dilihat di Lainnya.
 * Disimpan supaya titik di tombol Lainnya dan kartunya tetap muncul sekali walau app sempat ditutup.
 */
const prefs = new Persisted<{ offered: boolean; notice: boolean }>('offline', { offered: false, notice: false });

export type PillState = 'off' | 'core' | 'core-done' | 'quran' | 'quran-done';

/**
 * Penyimpanan offline.
 * - Pemasangan pertama (belum ada service worker): cincin progres di tombol Lainnya (BottomNav.svelte)
 *   dengan progres precache yang disiarkan src/service-worker/sw.ts, dan kartu penjelasan di atas Lainnya
 *   (OfflineCard.svelte). Selesai: titik di tombol Lainnya sampai kartu "Siap dipakai tanpa internet" dilihat.
 * - Setelah itu tawaran sekali untuk menyimpan semua surat (QuranOffer.svelte), dan halaman
 *   Lainnya > Penyimpanan offline untuk menyimpan atau menghapusnya kapan saja.
 * Isi surat disimpan ke cache yang sama dengan service worker, jadi langsung terbaca saat offline.
 */
class Offline {
	/** keadaan cincin di tombol Lainnya: progres inti, progres surat, atau selesai (sebentar) */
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
	/** sedang mengunduh inti aplikasi di pemasangan pertama */
	get installing() {
		return this.pill === 'core' && !this.ready;
	}
	/** kabar "Siap dipakai tanpa internet" menunggu dilihat di Lainnya */
	get notice() {
		return this.ready && prefs.value.notice;
	}
	/** kabar sudah dilihat ("Oke, mengerti" atau Lainnya ditinggalkan) */
	ackNotice() {
		if (prefs.value.notice) prefs.value = { ...prefs.value, notice: false };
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
			// Pil hanya muncul kalau memang ada yang sedang dipasang: tanpa service worker (mis. dev server,
			// pendaftaran gagal) pil tidak pernah selesai.
			navigator.serviceWorker
				.getRegistration()
				.then((r) => {
					if (r?.active) this.ready = true;
					else if (r?.installing || r?.waiting) this.#begin();
				})
				.catch(() => {});
			if ('BroadcastChannel' in window) {
				channel = new BroadcastChannel('md-offline');
				channel.onmessage = (e: MessageEvent<{ type: string; done: number; total: number }>) => {
					if (e.data?.type !== 'precache') return;
					if (e.data.done < e.data.total) this.#begin();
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

	/** pemasangan pertama sedang berjalan: tampilkan pil "Menyiapkan offline" */
	#begin() {
		if (this.ready || this.pill !== 'off') return;
		this.pill = 'core';
		if (!prefs.value.notice) prefs.value = { ...prefs.value, notice: true };
	}

	#coreDone() {
		if (this.pill !== 'core') return void (this.ready = true);
		this.ready = true;
		this.done = this.total;
		this.#show('core-done', () => {
			if (!prefs.value.offered && this.quran < SURAT_COUNT) this.offerPending = true;
		});
	}

	/** tampilkan status selesai sebentar (cincin teal), lalu sembunyikan */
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
		prefs.value = { ...prefs.value, offered: true };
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
