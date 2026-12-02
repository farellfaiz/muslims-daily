/**
* Action geser kiri/kanan (sentuh maupun mouse) untuk berpindah pekan/bulan. Gulir vertikal tetap jalan
* (touch-action: pan-y). Klik yang terjadi di akhir geseran diredam supaya tanggal tidak ikut terpilih.
*/
export interface SwipeOpts {
	/** geser ke kiri = ke periode berikutnya */
	next: () => void;
	/** geser ke kanan = ke periode sebelumnya */
	prev: () => void;
}

export function swipe(node: HTMLElement, opts: SwipeOpts) {
	let o = opts;
	let x0: number | null = null;
	let y0 = 0;
	node.style.touchAction = 'pan-y';

	const swallow = (e: Event) => {
		e.stopPropagation();
		e.preventDefault();
	};
	const down = (e: PointerEvent) => {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		x0 = e.clientX;
		y0 = e.clientY;
	};
	const up = (e: PointerEvent) => {
		if (x0 === null) return;
		const dx = e.clientX - x0;
		const dy = e.clientY - y0;
		x0 = null;
		if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		node.addEventListener('click', swallow, { capture: true, once: true });
		setTimeout(() => node.removeEventListener('click', swallow, { capture: true }), 0);
		if (dx < 0) o.next();
		else o.prev();
	};
	const cancel = () => (x0 = null);

	node.addEventListener('pointerdown', down);
	node.addEventListener('pointerup', up);
	node.addEventListener('pointercancel', cancel);
	return {
		update(n: SwipeOpts) {
			o = n;
		},
		destroy() {
			node.removeEventListener('pointerdown', down);
			node.removeEventListener('pointerup', up);
			node.removeEventListener('pointercancel', cancel);
		}
	};
}
