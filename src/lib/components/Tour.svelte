<script lang="ts">
	import { untrack } from 'svelte';
	import { goto, preloadData } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { tour } from '#lib/state/tour.svelte.ts';
	import { cardTop, GAP, PAD, spotlight, TOUR_FULL, TOUR_SHORT, tourSteps, type Box } from '#lib/tour.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { reading } from '#lib/state/app.svelte.ts';

	// Sorotan: cari elemen langkah ini (pindah halaman dulu bila perlu), gulir ke tengah, lalu ukur terus.
	let el = $state<HTMLElement | null>(null);
	let spot = $state<Box | null>(null);
	let view = $state({ w: 0, h: 0, inset: 0 });
	let cardH = $state(0);
	let nextBtn = $state<HTMLButtonElement>();
	let tip = $state<HTMLDivElement>();

	// Fokus sebelum tour dimulai, dikembalikan saat tour selesai atau dilewati.
	let returnFocus: HTMLElement | null = null;
	$effect(() => {
		if (!tour.active) return;
		returnFocus = untrack(() => document.activeElement as HTMLElement | null);
		return () => {
			const back = returnFocus;
			returnFocus = null;
			if (back?.isConnected) back.focus({ preventScroll: true });
		};
	});

	// Pindah halaman oleh tour sendiri ditandai; pindah halaman lain selama tour (tombol Back browser
	// atau Android) berarti pengguna ingin keluar, jadi tour dihentikan, bukan ditarik balik.
	let tourNav = false;
	// diisi halaman saat komponen dipasang: komponen ini baru diunduh ketika tour sudah aktif
	let lastPath = untrack(() => page.url.pathname);
	$effect(() => {
		const path = page.url.pathname;
		if (!untrack(() => tour.active)) {
			lastPath = path;
			return;
		}
		if (path !== lastPath && !tourNav) tour.stop();
		lastPath = path;
	});

	$effect(() => {
		if (!tour.active || tour.choosing) {
			el = null;
			spot = null;
			return;
		}
		const step = tour.current;
		let cancelled = false;
		el = null;
		// sorotan dan kartu langkah sebelumnya disembunyikan selama elemen langkah ini dicari,
		// supaya teks baru tidak sempat tampil di atas elemen lama lalu langsung dilewati
		spot = null;
		(async () => {
			// pathname dibaca tanpa dilacak: efek ini hanya berjalan ulang saat langkah berganti
			const here = untrack(() => page.url.pathname);
			if (step.route && here !== step.route) {
				// Sorotan dan kartu lama disembunyikan dulu supaya tidak tertinggal di halaman baru.
				spot = null;
				// Gulir halus dari langkah sebelumnya dihentikan, supaya tidak terbawa ke halaman baru.
				scrollTo({ top: scrollY, behavior: 'instant' });
				tourNav = true;
				try {
					await goto(step.route);
				} finally {
					tourNav = false;
				}
			}
			// mis. lembar Target ibadah atau tab Pagi & petang di Dzikir
			if (step.open) dispatchEvent(new CustomEvent('tour:open', { detail: step.open }));
			const started = performance.now();
			let found: HTMLElement | null = null;
			// langkah opsional (elemennya hanya ada pada keadaan tertentu) cepat dilewati bila tidak ditemukan
			const wait = step.optional ? 900 : 3000;
			while (!cancelled && !found && performance.now() - started < wait) {
				found = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
				if (!found) await new Promise((r) => setTimeout(r, 60));
			}
			if (!found && step.fallback) found = document.querySelector<HTMLElement>(`[data-tour="${step.fallback}"]`);
			if (cancelled) return;
			// Elemen tidak ada (mis. tampilan berubah): lewati langkah ini daripada tour macet.
			if (!found) return tour.next();
			const r = found.getBoundingClientRect();
			const fixed = getComputedStyle(found).position === 'fixed';
			const navTop = document.querySelector('[data-tour="nav"]')?.getBoundingClientRect().top ?? innerHeight;
			const card = (cardH || 210) + GAP * 2;
			if (!fixed && r.height + card > navTop) {
				// elemen tinggi (mis. hero) tidak muat bersama kartu: gulir sampai bagian atasnya tepat di bawah kartu,
				// supaya kartu tidak menutupi elemen yang sedang dijelaskan
				scrollTo({ top: scrollY + r.top - card - PAD, behavior: 'smooth' });
			} else if (!fixed && (r.top < 80 || r.bottom > innerHeight - 160)) {
				found.scrollIntoView({ block: 'center', behavior: 'smooth' });
			}
			el = found;
			nextBtn?.focus({ preventScroll: true });
		})();
		return () => {
			cancelled = true;
			if (step.open) dispatchEvent(new CustomEvent('tour:close', { detail: step.open }));
		};
	});

	// Halaman langkah sebelum dan sesudahnya diunduh lebih dulu (kode + data), jadi pindah halaman
	// saat menekan Lanjut atau kembali tidak perlu menunggu jaringan.
	$effect(() => {
		if (!tour.active || tour.choosing) return;
		const here = tour.current.route;
		for (const s of [tour.steps[tour.step + 1], tour.steps[tour.step - 1]]) {
			if (s?.route && s.route !== here) preloadData(s.route).catch(() => {});
		}
	});

	// Ukur tiap frame selama tour berjalan: ikut gulir, animasi, dan perubahan ukuran layar.
	$effect(() => {
		if (!tour.active || !el) return;
		const target = el;
		let raf = 0;
		const loop = () => {
			const nav = document.querySelector('[data-tour="nav"]')?.getBoundingClientRect();
			const inset = nav && target.dataset.tour !== 'nav' ? innerHeight - nav.top : 0;
			view = { w: innerWidth, h: innerHeight, inset };
			const r = target.getBoundingClientRect();
			spot = spotlight({ top: r.top, left: r.left, width: r.width, height: r.height }, innerWidth, innerHeight);
			raf = requestAnimationFrame(loop);
		};
		loop();
		return () => cancelAnimationFrame(raf);
	});

	const top = $derived(spot && cardH ? cardTop(spot, cardH, view.h, view.inset) : null);
	const last = $derived(tour.step === tour.total - 1);

	function done() {
		tour.finish();
		if (page.url.pathname !== '/') goto('/');
	}

	function onKey(e: KeyboardEvent) {
		if (!tour.active) return;
		// Tab dikurung di kartu tour: tombol halaman di balik lapisan gelap tidak bisa dijangkau.
		if (e.key === 'Tab' && tip) {
			const btns = [...tip.querySelectorAll<HTMLButtonElement>('button')];
			if (!btns.length) return;
			const i = btns.indexOf(document.activeElement as HTMLButtonElement);
			e.preventDefault();
			btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
			return;
		}
		if (e.key === 'Escape') tour.stop();
		else if (tour.choosing) return;
		else if (e.key === 'ArrowRight') last ? done() : tour.next();
		else if (e.key === 'ArrowLeft') tour.back();
	}
</script>

<svelte:window onkeydown={onKey} />

{#if tour.active && tour.choosing}
	<!-- pilihan di awal: tour singkat (hal utama) atau lengkap (semua fitur satu per satu) -->
	<div class="tour" role="dialog" aria-modal="true" aria-label={tr('Pilih tour', 'Choose a tour')}>
		<div class="dim"></div>
		<div class="card pick" bind:this={tip}>
			<div class="th">
				<span class="label">{tr('Tour aplikasi', 'App tour')}</span>
				<button class="skip" onclick={() => tour.stop()}>{tr('Nanti saja', 'Maybe later')}</button>
			</div>
			<h2 class="disp">{tr('Mau tour yang mana?', 'Which tour would you like?')}</h2>
			<div class="opts">
				<!-- cuplikan layar yang dikunjungi: singkat cukup Beranda, lengkap menumpuk beberapa halaman -->
				<button
					class="opt press"
					aria-label={tr('Tour singkat: hal-hal utama di Beranda dan navigasi', 'Quick tour: the essentials on Home and navigation')}
					onclick={() => tour.choose('short', tourSteps('short'))}
				>
					<span class="shots" aria-hidden="true">
						<span class="ph front">
							<i class="win day"><i class="hill"></i></i>
							<i class="ln"></i><i class="ln s"></i>
							<i class="doors"><i></i><i></i><i></i><i></i></i>
						</span>
					</span>
					<b>{tr('Tour singkat', 'Quick tour')}</b>
					<em class="num">{tr(`${TOUR_SHORT.length} langkah · ±1 menit`, `${TOUR_SHORT.length} steps · ~1 min`)}</em>
				</button>
				<button
					class="opt full press"
					aria-label={tr("Tour lengkap: semua fitur, termasuk sesi baca Al-Qur'an, Laporan, doa, dzikir, dan pengaturan", 'Full tour: every feature, including Quran reading sessions, Report, duas, dhikr, and settings')}
					onclick={() => tour.choose('full', tourSteps('full', reading.value.view))}
				>
					<span class="shots" aria-hidden="true">
						<span class="ph back l">
							<i class="ar">سورة</i>
							<i class="ln"></i><i class="ln s"></i><i class="ln"></i>
						</span>
						<span class="ph back r">
							<i class="rings"><i></i><i></i><i></i><i></i></i>
							<i class="ln"></i><i class="ln s"></i>
						</span>
						<span class="ph front">
							<i class="win night"><i class="st"></i><i class="hill"></i></i>
							<i class="ln"></i><i class="ln s"></i>
							<i class="doors"><i></i><i></i><i></i><i></i></i>
						</span>
					</span>
					<b>{tr('Tour lengkap', 'Full tour')}</b>
					<em class="num">{tr(`${TOUR_FULL.length} langkah · ±3 menit`, `${TOUR_FULL.length} steps · ~3 min`)}</em>
				</button>
			</div>
		</div>
	</div>
{:else if tour.active}
	<div class="tour" role="dialog" aria-modal="true" aria-label={tr('Tour aplikasi', 'App tour')}>
		{#if spot}
			<div
				class="spot"
				style:top="{spot.top}px"
				style:left="{spot.left}px"
				style:width="{spot.width}px"
				style:height="{spot.height}px"
			></div>
		{:else}
			<div class="dim"></div>
		{/if}

		<div class="card tip" bind:this={tip} class:shown={top !== null} bind:clientHeight={cardH} style:top="{top ?? view.h}px" aria-live="polite">
			<div class="th">
				<span class="label num">{tour.step + 1} / {tour.total}</span>
				<button class="skip" onclick={() => tour.stop()}>{tr('Lewati', 'Skip')}</button>
			</div>
			<h2 class="disp">{isEn() ? tour.current.titleEn : tour.current.title}</h2>
			<p>{isEn() ? tour.current.bodyEn : tour.current.body}</p>
			<div class="tf">
				{#if tour.total <= 10}
					<div class="dots" aria-hidden="true">
						{#each { length: tour.total } as _, i (i)}<span class:on={i === tour.step}></span>{/each}
					</div>
				{:else}
					<!-- tour panjang: garis progres, bukan deretan titik yang tidak muat -->
					<div class="prog" aria-hidden="true"><span style:width="{((tour.step + 1) / tour.total) * 100}%"></span></div>
				{/if}
				{#if tour.step > 0}
					<button class="nav-b press" aria-label={tr('Sebelumnya', 'Previous')} onclick={() => tour.back()}><Icon name="back" size={16} stroke={2.2} /></button>
				{/if}
				<button class="next press" bind:this={nextBtn} onclick={() => (last ? done() : tour.next())}>
					{last ? tr('Selesai', 'Done') : tr('Lanjut', 'Next')}
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.tour {
		position: fixed;
		inset: 0;
		z-index: 50;
	}
	.dim {
		position: absolute;
		inset: 0;
		background: rgb(10 20 35 / 0.55);
	}
	/* Lubang sorotan: bayangan raksasa menggelapkan semua kecuali kotak ini. */
	.spot {
		position: absolute;
		border-radius: 20px;
		box-shadow:
			0 0 0 2px var(--peach-sun),
			0 0 0 200vmax rgb(10 20 35 / 0.55);
		transition:
			top 0.35s var(--ease),
			left 0.35s var(--ease),
			width 0.35s var(--ease),
			height 0.35s var(--ease);
		pointer-events: none;
	}
	.tip {
		position: absolute;
		left: 50%;
		width: min(398px, calc(100% - 32px));
		transform: translateX(-50%) translateY(6px);
		padding: 16px 16px 14px;
		opacity: 0;
		transition:
			top 0.35s var(--ease),
			opacity 0.25s,
			transform 0.35s var(--ease);
	}
	.tip.shown {
		opacity: 1;
		transform: translateX(-50%);
	}
	.th {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.skip {
		font-size: 13px;
		font-weight: 700;
		color: var(--ink2);
		padding: 4px 2px;
	}
	.tip h2 {
		margin: 6px 0 4px;
		font-size: 20px;
	}
	.tip p {
		margin: 0;
		font-size: 14px;
		line-height: 1.55;
		color: var(--ink2);
	}
	.tf {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 14px;
	}
	.dots {
		flex: 1;
		display: flex;
		gap: 5px;
	}
	.dots span {
		width: 6px;
		height: 6px;
		border-radius: 99px;
		background: var(--line-strong);
		transition: width 0.3s var(--ease);
	}
	.dots span.on {
		width: 18px;
		background: var(--peach);
	}
	.prog {
		flex: 1;
		min-width: 0;
		height: 5px;
		border-radius: 999px;
		background: var(--line);
		overflow: hidden;
	}
	.prog span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--peach);
		transition: width 0.35s var(--ease);
	}
	.nav-b {
		flex: none;
		width: 42px;
		height: 42px;
		border-radius: 14px;
		display: grid;
		place-items: center;
		background: var(--sunk);
		color: var(--ink);
	}
	.next {
		flex: none;
		height: 42px;
		padding: 0 22px;
		border-radius: 14px;
		background: var(--navy);
		color: var(--on-navy);
		font-size: 14px;
		font-weight: 700;
	}
	/* kartu pilihan tour di tengah layar */
	.pick {
		position: absolute;
		left: 50%;
		top: 50%;
		width: min(398px, calc(100% - 32px));
		/* translate, bukan transform: animasi rise memakai transform sehingga pemusatan akan tertimpa */
		translate: -50% -50%;
		padding: 16px;
		animation: rise 0.3s var(--ease) both;
	}
	.pick h2 {
		margin: 6px 0 12px;
		font-size: 21px;
	}
	.opts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.opt {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		width: 100%;
		padding: 10px 12px 12px;
		border-radius: 16px;
		background: var(--sunk);
		border: 1px solid var(--line);
		text-align: left;
		color: inherit;
	}
	.opt b {
		font-size: 14.5px;
		font-weight: 800;
	}
	.opt em {
		font-style: normal;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink2);
	}
	/* cuplikan layar mini: panggung tempat ponsel-ponsel kecil ditaruh */
	.shots {
		position: relative;
		align-self: stretch;
		height: 108px;
		margin-bottom: 8px;
	}
	.ph {
		position: absolute;
		left: 50%;
		top: 8px;
		width: 54px;
		height: 96px;
		margin-left: -27px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 4px;
		border-radius: 10px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: 0 2px 6px rgb(20 35 60 / 0.08);
		transition:
			rotate 0.35s var(--ease),
			translate 0.35s var(--ease);
	}
	.ph i {
		display: block;
		font-style: normal;
	}
	.ph.back {
		height: 88px;
		top: 14px;
	}
	.ph.l {
		rotate: -9deg;
		translate: -20px 0;
	}
	.ph.r {
		rotate: 8deg;
		translate: 20px 0;
	}
	.opt:hover .ph.l {
		rotate: -13deg;
		translate: -26px 0;
	}
	.opt:hover .ph.r {
		rotate: 12deg;
		translate: 26px 0;
	}
	.opt:hover .ph.front {
		translate: 0 -3px;
	}
	/* jendela langit seperti hero Beranda */
	.win {
		position: relative;
		height: 34px;
		border-radius: 20px 20px 3px 3px;
		overflow: hidden;
	}
	.win.day {
		background: linear-gradient(180deg, #93bfe8, #e2eef8);
	}
	.win.night {
		background: linear-gradient(180deg, #17253f, #3b5582);
	}
	.win.day::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 9px;
		width: 8px;
		height: 8px;
		margin-left: -4px;
		border-radius: 50%;
		background: #f2b27a;
	}
	/* bulan sabit dan bintang kecil */
	.win.night::before {
		content: '';
		position: absolute;
		left: 26px;
		top: 8px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		box-shadow: -2px 1px 0 0 #f1eee6;
	}
	.win .st {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle, #fff 0.7px, transparent 1px) 8px 6px / 14px 11px;
		opacity: 0.7;
	}
	.win .hill {
		position: absolute;
		left: -6px;
		right: -6px;
		bottom: -9px;
		height: 18px;
		border-radius: 50%;
		background: var(--cream);
	}
	.ln {
		height: 4px;
		border-radius: 2px;
		background: var(--line);
	}
	.ln.s {
		width: 60%;
	}
	.doors {
		display: grid !important;
		grid-template-columns: repeat(4, 1fr);
		gap: 2px;
		margin-top: auto;
	}
	.doors i {
		height: 12px;
		border-radius: 5px 5px 1px 1px;
		background: var(--sunk);
	}
	.ar {
		font-family: var(--arab, serif);
		font-size: 12px;
		text-align: center;
		color: var(--navy);
		padding: 5px 0 2px;
		border-radius: 6px;
		background: var(--navy-soft);
	}
	.rings {
		display: grid !important;
		grid-template-columns: repeat(4, 1fr);
		gap: 2px;
		padding: 4px 0 2px;
	}
	.rings i {
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px solid var(--line);
	}
	.rings i:nth-child(-n + 2) {
		border-color: var(--navy);
	}
	.opt.full {
		background: var(--navy-soft);
		border-color: color-mix(in srgb, var(--navy) 25%, var(--line));
	}
	.opt.full em {
		color: var(--navy);
	}
	@media (prefers-reduced-motion: reduce) {
		.ph {
			transition: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pick {
			animation: none;
		}
		.spot,
		.tip {
			transition: none;
		}
	}
</style>
