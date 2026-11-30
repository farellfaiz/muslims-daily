<script lang="ts">
	import Flame from '#lib/components/Flame.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import InstallCard from '#lib/components/InstallCard.svelte';
	import TodayPrayers from '#lib/components/TodayPrayers.svelte';
	import { onMount } from 'svelte';
	import { doaOfTheDay, type DailyDoa } from '#lib/data/doa.ts';
	import { loadDaily, loadDailyAyat } from '#lib/doaIndex.ts';
	import { arabicNum, type DailyAyat } from '#lib/quran.ts';
	import { formatHijri, formatLong } from '#lib/date.ts';
	import { clock, schedule, settings, tracker } from '#lib/state/app.svelte.ts';
	import { currentStreak } from '#lib/tracker.ts';
	import { locale, tr, placeLabel } from '#lib/i18n.svelte.ts';

	// Pool doa pilihan diunduh terpisah (/data/daily.json, disimpan service worker), bukan ditanam di HTML
	// beranda; pilihannya bergantung tanggal di perangkat, jadi baru bisa ditentukan di browser.
	let daily = $state<DailyDoa[]>([]);
	let ayatPool = $state<DailyAyat[]>([]);
	onMount(() => {
		loadDaily().then((d) => (daily = d), () => {});
		loadDailyAyat().then((d) => (ayatPool = d), () => {});
	});

	const now = $derived(clock.now);
	const times = $derived(now ? schedule(now) : null);
	const streak = $derived(now ? currentStreak(tracker.value, now) : 0);
	// Tanggal hanya dihitung ulang saat hari berganti, bukan tiap detik.
	const dayStr = $derived(now?.toDateString());
	const greg = $derived(dayStr ? formatLong(new Date(dayStr), locale()) : ' ');
	const hijri = $derived(dayStr ? (formatHijri(new Date(dayStr), locale()) ?? '') : ' ');
	const ayat = $derived(dayStr && ayatPool.length ? doaOfTheDay(ayatPool, new Date(dayStr)) : undefined);
	// Kartu yang sedang tampil di deretan geser (0 = ayat, 1 = doa).
	let slide = $state(0);
	let track: HTMLElement | undefined = $state();
	// Hanya dua kartu: lewat setengah jarak geser berarti kartu kedua.
	// Kartu memudar sesuai jaraknya dari posisi tampil, jadi pergantian terasa fade in/out saat di-swipe.
	let raf = 0;
	const fade = () => {
		raf = 0;
		if (!track) return;
		const max = track.scrollWidth - track.clientWidth;
		const p = max > 0 ? track.scrollLeft / max : 0;
		slide = p > 0.5 ? 1 : 0;
		[...track.children].forEach((el, i) => {
			const d = Math.min(1, Math.abs(p - i));
			(el as HTMLElement).style.opacity = String(1 - d * d * (3 - 2 * d));
		});
	};
	const onSwipe = () => (raf ||= requestAnimationFrame(fade));
	$effect(() => {
		if (track && ayat && featured) fade();
	});
	const goSlide = (i: number) => track?.scrollTo({ left: i ? track.scrollWidth : 0, behavior: 'smooth' });

	// Mouse (laptop): geser dengan menarik. Tanpa ini browser malah menyeret link kartu (drag and drop).
	// Sentuhan tetap memakai gulir bawaan; snap dimatikan selama menarik lalu kartu dipilih dari arah tarikan.
	let drag: { x: number; left: number; from: number; moved: boolean } | null = null;
	function dragStart(e: PointerEvent) {
		if (e.pointerType !== 'mouse' || e.button !== 0 || !track) return;
		drag = { x: e.clientX, left: track.scrollLeft, from: slide, moved: false };
		track.style.scrollSnapType = 'none';
		addEventListener('pointermove', dragMove);
		addEventListener('pointerup', dragEnd, { once: true });
	}
	function dragMove(e: PointerEvent) {
		if (!drag || !track) return;
		const dx = e.clientX - drag.x;
		if (Math.abs(dx) > 5) drag.moved = true;
		track.scrollLeft = drag.left - dx;
	}
	function dragEnd(e: PointerEvent) {
		removeEventListener('pointermove', dragMove);
		if (!drag || !track) return;
		const dx = e.clientX - drag.x;
		const to = dx < -40 ? 1 : dx > 40 ? 0 : drag.from;
		track.style.scrollSnapType = '';
		goSlide(to);
		// klik yang mengakhiri tarikan tidak membuka kartu
		if (drag.moved) track.addEventListener('click', (c) => c.preventDefault(), { capture: true, once: true });
		drag = null;
	}
	const featured = $derived(dayStr && daily.length ? doaOfTheDay(daily, new Date(dayStr)) : undefined);
</script>

<svelte:head>
	<title>Muslims Daily</title>
	<meta
		name="description"
		content={tr(
			'Jadwal salat, tracker salat, dan kumpulan doa harian. Ringan dan bisa offline.',
			'Prayer times, a prayer tracker, and a collection of daily duas. Light and works offline.'
		)}
	/>
</svelte:head>

<header class="top">
	<div class="brand">
		<img src="/icons/icon-192.png" alt="" width="44" height="44" decoding="sync" />
		<div>
			<div class="label">{hijri}</div>
			<div class="disp date">{greg}</div>
		</div>
	</div>
	<a class="loc press" href="/lainnya/lokasi" data-tour="lokasi"><Icon name="pin" size={15} />{placeLabel(settings.value)}</a>
</header>

<Hero {now} yesterday={times?.yesterday ?? null} today={times?.today ?? null} tomorrow={times?.tomorrow ?? null} />
<InstallCard />

<div class="sec-h">
	<h2>{tr('Catatan salat', 'Prayer log')}</h2>
	<a class="streak press" href="/tracker" data-tour="streak"
		><Flame size={15} lit={streak > 0} /><span class="num">{streak}</span>
		{tr('hari istiqamah', 'day streak')}</a
	>
</div>
<TodayPrayers {now} today={times?.today ?? null} tomorrow={times?.tomorrow ?? null} />

<div class="sec-h"><h2>Menu</h2></div>
<nav class="quick" aria-label={tr('Menu cepat', 'Quick menu')} data-tour="menu">
	<a href="/doa" class="press t-navy"><span class="ico"><Icon name="bookmark" size={22} /></span>{tr('Doa', 'Duas')}</a>
	<a href="/dzikir" class="press t-peach"><span class="ico"><Icon name="beads" size={22} /></span>{tr('Dzikir', 'Dhikr')}</a>
	<a href="/quran" class="press t-gold"><span class="ico"><Icon name="book" size={22} /></span>{tr("Al-Qur'an", 'Quran')}</a>
	<a href="/kiblat" class="press t-rose"><span class="ico"><Icon name="compass" size={22} /></span>{tr('Kiblat', 'Qibla')}</a>
</nav>

<!-- Ayat hari ini dan Doa pilihan berdampingan, digeser ke samping (scroll-snap, tanpa JS untuk geraknya). -->
<div class="sec-h">
	<h2>{slide === 0 ? tr('Ayat hari ini', 'Verse of the day') : tr('Doa pilihan', 'Featured dua')}</h2>
	{#if slide === 0}
		<a href="/quran" class="label more">{tr("Buka Al-Qur'an", 'Open Quran')}</a>
	{:else}
		<a href="/doa" class="label more">{tr('Lihat semua', 'See all')}</a>
	{/if}
</div>
<div class="swipe" role="group" aria-roledescription="carousel" aria-label={tr('Ayat dan doa hari ini', 'Verse and dua of the day')} bind:this={track} onscroll={onSwipe} onpointerdown={dragStart}>
	{#if ayat}
		<a class="card feature ayat press" draggable="false" href="/quran/{ayat.s}#a{ayat.from}" aria-label={tr('Ayat hari ini', 'Verse of the day')}>
			<div class="label">QS. {ayat.surat}: <span class="num">{ayat.from}{ayat.to > ayat.from ? `-${ayat.to}` : ''}</span></div>
			<p class="ar" lang="ar">
				{#each ayat.ayat as v, i (i)}{v.ar} <span class="end">﴿{arabicNum(ayat.from + i)}﴾</span> {/each}
			</p>
			<p class="tr">{ayat.ayat.map((v) => v.t).join(' ')}</p>
		</a>
	{/if}
	{#if featured}
		<a class="card feature press" draggable="false" href={featured.href} aria-label={tr('Doa pilihan', 'Featured dua')}>
			<div class="label">{featured.category}</div>
			<p class="ar" lang="ar">{featured.arabic}</p>
			<div class="disp ft">{featured.title}</div>
			<p class="tr">{featured.translation}</p>
		</a>
	{/if}
</div>
{#if ayat && featured}
	<div class="dots" role="tablist" aria-label={tr('Pilih kartu', 'Choose card')}>
		{#each [tr('Ayat hari ini', 'Verse of the day'), tr('Doa pilihan', 'Featured dua')] as name, i (i)}
			<button role="tab" aria-selected={slide === i} aria-label={name} onclick={() => goSlide(i)}></button>
		{/each}
	</div>
{/if}

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		padding: 22px 2px 18px;
	}
	.brand {
		display: flex;
		gap: 12px;
		align-items: center;
		min-width: 0;
	}
	.brand img {
		border-radius: 13px;
		box-shadow: var(--shadow);
		flex: none;
	}
	.date {
		font-size: clamp(19px, 5.4vw, 22px);
		font-weight: 500;
		margin-top: 2px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.brand > div {
		min-width: 0;
	}
	/* HP sempit: ikon disembunyikan supaya tanggal panjang ("Minggu, 30 September") tidak menabrak lokasi. */
	@media (max-width: 400px) {
		.brand img {
			display: none;
		}
	}
	.loc {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 34px;
		padding: 0 12px;
		border-radius: 999px;
		background: var(--card);
		box-shadow: var(--shadow);
		font-size: 12px;
		font-weight: 700;
		text-decoration: none;
		white-space: nowrap;
		max-width: 46%;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.streak {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 11px;
		border-radius: 999px;
		background: var(--peach-soft);
		color: var(--peach-ink);
		font-size: 12px;
		font-weight: 800;
		text-decoration: none;
	}
	.quick {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 10px;
	}
	.quick a {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		font-size: 12px;
		font-weight: 700;
		color: var(--ink);
		text-decoration: none;
		--tint: var(--navy-soft);
		--tint-ink: var(--navy);
	}
	.quick .t-peach {
		--tint: var(--peach-soft);
		--tint-ink: var(--peach-ink);
	}
	.quick .t-gold {
		--tint: var(--gold-soft);
		--tint-ink: var(--gold-ink);
	}
	.quick .t-rose {
		--tint: var(--rose-soft);
		--tint-ink: var(--rose);
	}
	/* Ubin berbentuk pintu lengkung seperti ikon aplikasi, dengan garis lengkung tipis di dalamnya. */
	.ico {
		position: relative;
		width: 100%;
		max-width: 76px;
		aspect-ratio: 1 / 1.12;
		border-radius: 999px 999px 18px 18px;
		display: grid;
		place-items: center;
		padding-top: 6px;
		background: linear-gradient(180deg, var(--card) -30%, var(--tint) 85%);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		color: var(--tint-ink);
		transition: transform 0.25s var(--ease);
	}
	.ico::after {
		content: '';
		position: absolute;
		inset: 5px;
		border-radius: inherit;
		border: 1px solid currentColor;
		opacity: 0.16;
		pointer-events: none;
	}
	.quick a:hover .ico {
		transform: translateY(-2px);
	}
	.more {
		color: var(--navy);
		text-decoration: none;
	}
	/* deretan geser: satu kartu selebar kolom; celah lebar supaya kartu sebelah tidak mengintip */
	.swipe {
		display: flex;
		gap: 32px;
		margin: 0 -16px;
		padding: 2px 16px 10px;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scroll-padding: 0 16px;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
	}
	@media (pointer: fine) {
		.swipe {
			cursor: grab;
		}
		.swipe:active {
			cursor: grabbing;
		}
	}
	.swipe::-webkit-scrollbar {
		display: none;
	}
	.swipe > .feature {
		flex: 0 0 100%;
		scroll-snap-align: start;
		scroll-snap-stop: always;
		will-change: opacity;
	}
	.dots {
		display: flex;
		justify-content: center;
		gap: 6px;
		margin-top: 2px;
	}
	.dots button {
		width: 7px;
		height: 7px;
		padding: 0;
		border-radius: 999px;
		background: var(--line-strong);
		transition: width 0.25s var(--ease), background 0.25s var(--ease);
	}
	.dots button[aria-selected='true'] {
		width: 18px;
		background: var(--navy);
	}
	.feature {
		display: block;
		position: relative;
		overflow: hidden;
		padding: 18px;
		text-decoration: none;
	}
	.feature::before {
		content: '';
		position: absolute;
		right: -30px;
		top: -30px;
		width: 120px;
		height: 120px;
		opacity: 0.6;
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='none' stroke='%23E59B78' stroke-width='.8'%3E%3Crect x='25' y='25' width='50' height='50'/%3E%3Crect x='25' y='25' width='50' height='50' transform='rotate(45 50 50)'/%3E%3Ccircle cx='50' cy='50' r='16'/%3E%3C/g%3E%3C/svg%3E")
			center/contain no-repeat;
	}
	.feature > * {
		position: relative;
	}
	.feature .ar {
		font-size: calc(26px * var(--ar-scale, 1));
		margin: 8px 0 4px;
	}
	.ayat::before {
		left: -30px;
		right: auto;
		top: auto;
		bottom: -30px;
	}
	.ayat .ar {
		font-family: var(--f-quran);
		font-size: calc(24px * var(--ar-scale, 1));
		line-height: 2.2;
	}
	.ayat .end {
		font-size: 0.8em;
		color: var(--peach-ink);
	}
	.ayat .tr {
		margin-top: 8px;
	}
	.ft {
		font-size: 17px;
		font-weight: 500;
	}
	.tr {
		font-size: 13px;
		color: var(--ink2);
		margin: 4px 0 0;
		line-height: 1.55;
	}
</style>
