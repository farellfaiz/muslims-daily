<script lang="ts">
	import '@fontsource-variable/fraunces/opsz.css';
	import '@fontsource-variable/plus-jakarta-sans';
	import '@fontsource/scheherazade-new/arabic-400.css';
	// Font Arab lain hanya diunduh browser bila dipilih atau dipratinjau (Lainnya > Huruf Arab).
	import '@fontsource/amiri/arabic-400.css';
	import '@fontsource/amiri-quran/arabic-400.css';
	import '@fontsource/noto-naskh-arabic/arabic-400.css';
	import '@fontsource/harmattan/arabic-400.css';
	import '../app.css';

	import { onMount } from 'svelte';
	import { browser } from '$app/env';
	import { beforeNavigate, onNavigate, preloadCode } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { pwaInfo } from 'virtual:pwa-info';
	import BottomNav from '#lib/components/BottomNav.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import UpdatePill from '#lib/components/UpdatePill.svelte';
	import { update } from '#lib/state/update.svelte.ts';
	import { AR_SIZE, arabicFont, clock, reading, theme } from '#lib/state/app.svelte.ts';
	import { install } from '#lib/state/install.svelte.ts';
	import { adzan } from '#lib/state/adzan.svelte.ts';
	import { tour } from '#lib/state/tour.svelte.ts';
	import { bacaSesi, bacaUI } from '#lib/state/baca.svelte.ts';
	import { offline } from '#lib/state/offline.svelte.ts';
	import { lang } from '#lib/i18n.svelte.ts';
	import { quiet } from '#lib/transition.ts';

	let { children } = $props();

	// Onboarding hanya untuk pengguna baru yang membuka Beranda, jadi kodenya diunduh terpisah. Unduhannya
	// dimulai di sini, sejak awal pemasangan (bukan setelah app selesai dipasang), dan splash ditahan sampai
	// kodenya siap: begitu splash hilang onboarding sudah tampil, Beranda tidak sempat disentuh lebih dulu.
	const onboarding = browser && tour.fresh && location.pathname === '/' ? import('#lib/components/Onboarding.svelte') : null;

	// Lapisan yang jarang tampil (tour, panduan pasang, sesi baca) diunduh saat pertama kali dibutuhkan,
	// lalu tetap terpasang supaya animasi tutup dan lembar lanjutannya tetap jalan.
	let needTour = $state(false);
	let needInstall = $state(false);
	let needBaca = $state(false);
	$effect(() => {
		if (tour.active) needTour = true;
	});
	$effect(() => {
		if (install.sheet) needInstall = true;
	});
	$effect(() => {
		if (bacaSesi.value.active || bacaUI.sheet) needBaca = true;
	});
	let needOffline = $state(false);
	$effect(() => {
		if (offline.offerPending) needOffline = true;
	});

	// Kode tab utama dimuat diam-diam saat app santai, supaya pindah tab tidak menunggu unduhan dulu.
	// Mulai setelah halaman selesai dimuat, lalu satu rute per jeda santai: memuat delapan sekaligus
	// menjadi satu tugas panjang di thread utama tepat saat halaman pertama baru tampil.
	onMount(() => {
		const ROUTES = ['/', '/tracker', '/quran', '/doa', '/lainnya', '/quran/[n]', '/dzikir', '/kiblat'] as const;
		const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 5000 }) : setTimeout(f, 300));
		let stopped = false;
		let i = 0;
		const next = () => {
			if (stopped || i >= ROUTES.length) return;
			preloadCode(ROUTES[i++]).catch(() => {}).finally(() => idle(next));
		};
		const begin = () => setTimeout(() => idle(next), 1500);
		if (document.readyState === 'complete') begin();
		else addEventListener('load', begin, { once: true });
		return () => {
			stopped = true;
			removeEventListener('load', begin);
		};
	});

	// Pindah halaman yang belum selesai dalam 120 ms: garis loading di atas dan halaman lama sedikit meredup,
	// jadi layar tidak terasa membeku walau pil navigasi sudah pindah.
	let waiting = $state(false);
	$effect(() => {
		if (!navigating.to) return;
		const t = setTimeout(() => (waiting = true), 120);
		return () => {
			clearTimeout(t);
			waiting = false;
		};
	});

	onMount(() => {
		const stop = clock.start();
		const stopInstall = install.start();
		const stopAdzan = adzan.start();
		tour.ready = true;
		// gagal unduh (mis. offline di kunjungan pertama) tetap menutup splash; pengamannya juga ada di app.html
		const done = () => window.__splashDone?.();
		if (onboarding) onboarding.then(done, done);
		else done();
		// Service worker (offline + pembaruan): didaftarkan dan diatur di update.svelte.ts.
		const stopUpdate = update.start();
		const stopOffline = offline.start();
		return () => {
			stopUpdate();
			stopOffline();
			stop();
			stopInstall();
			stopAdzan();
		};
	});

	// Bahasa: atribut lang di <html> untuk pembaca layar dan pemenggalan kata.
	$effect(() => {
		document.documentElement.lang = lang.value.code;
	});

	// Huruf Arab pilihan: atribut data-arfont di <html> (bawaan Scheherazade New, lihat app.css).
	$effect(() => {
		document.documentElement.dataset.arfont = arabicFont.value.key;
	});

	// Ukuran huruf Arab global: teks Arab berukuran tetap (mis. kartu beranda) dikali --ar-scale;
	// layar baca memakai ukurannya langsung.
	$effect(() => {
		document.documentElement.style.setProperty('--ar-scale', String(reading.value.size / AR_SIZE.def));
	});

	// Tema: atribut data-theme di <html> + warna bilah status mengikuti latar halaman.
	$effect(() => {
		const mode = theme.value.mode;
		const root = document.documentElement;
		if (mode === 'system') delete root.dataset.theme;
		else root.dataset.theme = mode;
		const media = matchMedia('(prefers-color-scheme: dark)');
		// Nilai --paper terang dan gelap dari app.css. Tidak dibaca lewat getComputedStyle: itu memaksa
		// browser menghitung ulang gaya seluruh halaman di tengah pemasangan app (lambat di HP).
		const paint = () => {
			const dark = mode === 'dark' || (mode === 'system' && media.matches);
			document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f1a26' : '#faf6f1');
		};
		paint();
		media.addEventListener('change', paint);
		return () => media.removeEventListener('change', paint);
	});

	// Transisi halus antarhalaman (didukung Chrome/Edge/Safari terbaru; browser lain langsung pindah).
	// Versi baru sudah siap: perpindahan halaman berikutnya jadi muat penuh, jadi pembaruan terpakai tanpa ditanya.
	beforeNavigate((nav) => {
		if (!update.ready || !nav.to || nav.willUnload || nav.type === 'leave') return;
		nav.cancel();
		update.apply(nav.to.url.href);
	});

	onNavigate((nav) => {
		if (!document.startViewTransition || nav.from?.url.pathname === nav.to?.url.pathname) return;
		// Selama tour, kartu dan sorotannya bergerak sendiri. Crossfade justru memotret kartu lama dan
		// baru bersamaan sehingga keduanya tampil dobel dan halaman terasa macet.
		if (tour.active) return;
		return new Promise((resolve) => {
			// Pengaman: bila frame tidak segera digambar, navigasi tetap jalan tanpa animasi.
			const timer = setTimeout(resolve, 250);
			quiet(
				document.startViewTransition(async () => {
					clearTimeout(timer);
					resolve();
					await nav.complete;
				})
			);
		});
	});
</script>

<svelte:head>
	{#if pwaInfo}
		{@html pwaInfo.webManifest.linkTag}
	{/if}
</svelte:head>

<div class="app">
	<main class:waiting>{@render children()}</main>
</div>
<div class="nav-load" class:on={waiting} aria-hidden="true"><span></span></div>
<BottomNav />
{#if needBaca}
	{#await import('#lib/components/BacaSesi.svelte') then { default: BacaSesi }}<BacaSesi />{/await}
{/if}
{#if needInstall}
	{#await import('#lib/components/InstallSheet.svelte') then { default: InstallSheet }}<InstallSheet />{/await}
{/if}
<Toast />
<UpdatePill />
{#if needOffline}
	{#await import('#lib/components/QuranOffer.svelte') then { default: QuranOffer }}<QuranOffer />{/await}
{/if}
{#if needTour}
	{#await import('#lib/components/Tour.svelte') then { default: Tour }}<Tour />{/await}
{/if}
<!-- Hanya pengguna baru yang perlu, jadi kodenya diunduh terpisah (dimulai di awal skrip ini, splash menunggunya). -->
{#if tour.offer && page.url.pathname === '/'}
	{#await onboarding ?? import('#lib/components/Onboarding.svelte') then { default: Onboarding }}
		<Onboarding />
	{/await}
{/if}

<style>
	.app {
		position: relative;
		width: 100%;
		max-width: 430px;
		min-height: 100dvh;
		margin: 0 auto;
		background: var(--paper);
		padding: 0 18px calc(var(--nav-h) + 40px + var(--safe-b));
		overflow-x: clip;
	}
	main {
		transition: opacity 0.2s var(--ease);
	}
	main.waiting {
		opacity: 0.55;
		pointer-events: none;
	}
	/* garis loading tipis di atas layar, bergerak bolak-balik selama halaman baru dimuat */
	.nav-load {
		position: fixed;
		z-index: 50;
		top: 0;
		left: 50%;
		width: min(430px, 100%);
		height: 3px;
		translate: -50% 0;
		overflow: hidden;
		opacity: 0;
		transition: opacity 0.2s var(--ease);
		pointer-events: none;
	}
	.nav-load.on {
		opacity: 1;
	}
	.nav-load span {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 40%;
		border-radius: 0 3px 3px 0;
		background: linear-gradient(90deg, transparent, var(--navy), var(--gold));
		animation: nav-load 1s ease-in-out infinite;
	}
	@keyframes nav-load {
		from {
			left: -40%;
		}
		to {
			left: 100%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nav-load span {
			left: 0;
			width: 100%;
			animation: none;
		}
	}
	@media (min-width: 520px) {
		.app {
			box-shadow:
				0 0 0 1px var(--line),
				0 30px 80px -30px var(--frame-shadow);
		}
	}
</style>
