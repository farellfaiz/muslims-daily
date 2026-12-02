/**
 * Action angka menghitung naik dari 0 ke `target` saat elemen muncul (ease-out ~1 detik).
 * Teks awal dari prerender tetap angka akhirnya, jadi tanpa JS atau dengan "kurangi animasi" tidak ada yang hilang.
 */
export function countUp(node: HTMLElement, target: number) {
	let raf = 0;
	const run = (to: number) => {
		cancelAnimationFrame(raf);
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || to <= 0) {
			node.textContent = String(to);
			return;
		}
		// mulai dari 0 di frame yang sama supaya angka akhir tidak berkedip dulu sebelum hitungan dimulai
		node.textContent = '0';
		const t0 = performance.now();
		const D = 1000;
		const step = (t: number) => {
			const p = Math.min(1, (t - t0) / D);
			node.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
			if (p < 1) raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
	};
	run(target);
	return {
		update(n: number) {
			run(n);
		},
		destroy() {
			cancelAnimationFrame(raf);
		}
	};
}
