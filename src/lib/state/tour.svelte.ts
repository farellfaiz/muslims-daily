import { tourSteps, type TourMode } from '#lib/tour.ts';
import { Persisted } from './persisted.svelte.ts';

/** Sudah pernah ditawari tour (dimulai atau ditolak), supaya tawaran tidak muncul lagi. */
const seen = new Persisted<{ offered: boolean; done: boolean }>('tour', { offered: false, done: false });

/**
 * Tour aplikasi. Ditawarkan sekali di langkah terakhir onboarding; bisa diulang dari Lainnya.
 * Dimulai dengan pilihan tour singkat atau lengkap. Langkahnya ada di #lib/tour.ts, sorotannya digambar Tour.svelte.
 */
class Tour {
	/** false selama prerender, supaya onboarding tidak berkedip */
	ready = $state(false);
	active = $state(false);
	/** sedang memilih tour singkat atau lengkap (sebelum langkah pertama) */
	choosing = $state(false);
	mode = $state<TourMode>('short');
	step = $state(0);

	/** Pengguna baru: belum pernah melewati onboarding (dipakai +layout.svelte untuk menampilkannya). */
	get offer() {
		return this.ready && !this.active && !seen.value.offered;
	}
	get steps() {
		return tourSteps(this.mode);
	}
	get total() {
		return this.steps.length;
	}
	get current() {
		return this.steps[this.step];
	}

	/** Buka tour: tampilkan pilihan singkat atau lengkap dulu. */
	start() {
		seen.value = { ...seen.value, offered: true };
		this.step = 0;
		this.choosing = true;
		this.active = true;
	}
	choose(mode: TourMode) {
		this.mode = mode;
		this.step = 0;
		this.choosing = false;
	}
	/** Tolak tawaran: tidak ditawarkan lagi, tetap bisa dibuka dari Lainnya. */
	decline() {
		seen.value = { ...seen.value, offered: true };
	}
	next() {
		if (this.step < this.total - 1) this.step++;
		else this.finish();
	}
	back() {
		if (this.step > 0) this.step--;
	}
	finish() {
		this.active = false;
		this.choosing = false;
		seen.value = { offered: true, done: true };
	}
	/** Keluar di tengah jalan. */
	stop() {
		this.active = false;
		this.choosing = false;
	}
}

export const tour = new Tour();
