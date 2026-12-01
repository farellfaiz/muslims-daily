/*
	Transisi "Buka aplikasi", sekitar 3 detik, memakai motif aplikasinya sendiri:
	langit melebar dari tombol, garis pintu lengkung tergambar, matahari terbit di dalamnya,
	nama aplikasi muncul, lalu kita "masuk" lewat pintunya ke aplikasi.
	Klik tengah, Ctrl/Cmd+klik, dan reduced motion tetap jalan seperti link biasa. Esc membatalkan.
*/

const DURATION = 3000;
/*
	Pintu lengkung yang sama dengan Door.svelte, tingginya sudah dikali 1,28 supaya viewBox tidak perlu
	ditarik (preserveAspectRatio none + non-scaling-stroke membuat pathLength salah hitung dan garis berhenti
	di tengah). Garisnya tanpa Z: digambar dari kaki kiri lewat puncak ke kaki kanan.
*/
const OGEE =
	'M0 128V66.56C0 42.24 13 29.44 29 19.2C39 12.8 46 7.68 50 0C54 7.68 61 12.8 71 19.2C87 29.44 100 42.24 100 66.56V128Z';

function cleanup() {
	document.querySelectorAll('.launch').forEach((el) => el.remove());
}

export function launch(node: HTMLAnchorElement) {
	let timer: ReturnType<typeof setTimeout> | undefined;

	function cancel() {
		clearTimeout(timer);
		removeEventListener('keydown', onKey);
		cleanup();
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape') cancel();
	}

	function onClick(e: MouseEvent) {
		if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		e.preventDefault();

		const r = node.getBoundingClientRect();
		const x = r.left + r.width / 2;
		const y = r.top + r.height / 2;
		const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

		cancel();
		const el = document.createElement('div');
		el.className = 'launch';
		el.setAttribute('role', 'status');
		el.style.setProperty('--x', `${x}px`);
		el.style.setProperty('--y', `${y}px`);
		el.style.setProperty('--r', `${radius}px`);

		el.innerHTML = `
			<div class="l-sky"></div>
			<div class="l-stage">
				<svg class="l-door" viewBox="0 0 100 128" aria-hidden="true">
					<clipPath id="l-clip"><path d="${OGEE}" /></clipPath>
					<g clip-path="url(#l-clip)">
						<rect class="l-in" width="100" height="128" />
						<circle class="l-sun" cx="50" cy="94.7" r="17" />
						<path class="l-hill" d="M-10 128V105C20 89.6 80 89.6 110 105V128Z" />
					</g>
					<path class="l-line" d="${OGEE.slice(0, -1)}" pathLength="1" />
				</svg>
				<p class="l-name disp">Muslims Daily</p>
			</div>`;
		document.body.append(el);

		// Dua frame supaya keadaan awal sempat tergambar sebelum animasi mulai.
		requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
		addEventListener('keydown', onKey);
		setTimeout(() => el.classList.add('leave'), DURATION - 450);
		timer = setTimeout(() => {
			removeEventListener('keydown', onKey);
			location.assign(node.href);
		}, DURATION);
	}

	// Kembali lewat tombol Back (bfcache): halaman landing harus bersih lagi.
	function onShow(e: PageTransitionEvent) {
		if (e.persisted) cancel();
	}

	node.addEventListener('click', onClick);
	addEventListener('pageshow', onShow);
	return {
		destroy() {
			node.removeEventListener('click', onClick);
			removeEventListener('pageshow', onShow);
		}
	};
}
