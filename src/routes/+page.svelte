<script lang="ts" module>
	// Beranda sudah pernah dipasang di sesi ini (lihat `rest` di bawah).
	let booted = false;
</script>

<script lang="ts">
	import Flame from '#lib/components/Flame.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import InstallCard from '#lib/components/InstallCard.svelte';
	import TodayPrayers from '#lib/components/TodayPrayers.svelte';
	import IbadahToday from '#lib/components/IbadahToday.svelte';
	import LanjutBaca from '#lib/components/LanjutBaca.svelte';
	import IbadahPicker from '#lib/components/IbadahPicker.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import { onMount } from 'svelte';
	import { doaOfTheDay, type DailyDoa } from '#lib/data/doa.ts';
	import { loadDaily, loadDailyAyat } from '#lib/doaIndex.ts';
	import { arabicNum, type DailyAyat } from '#lib/quran.ts';
	import { formatHijri, formatLong } from '#lib/date.ts';
	import { clock, ibadahPrefs, schedule, settings, tracker } from '#lib/state/app.svelte.ts';
	import { addDays, dateKey } from '#lib/date.ts';
	import { currentStreak } from '#lib/tracker.ts';
	import { locale, tr, trText, placeLabel } from '#lib/i18n.svelte.ts';
	import { doaTitle, readingTr, ayatTr } from '#lib/trData.ts';

	// Pool doa pilihan diunduh terpisah (/data/daily.json, disimpan service worker), bukan ditanam di HTML
	// beranda; pilihannya bergantung tanggal di perangkat, jadi baru bisa ditentukan di browser.
	let daily = $state<DailyDoa[]>([]);
	let ayatPool = $state<DailyAyat[]>([]);
	// gagal dimuat (mis. offline sebelum pernah tersimpan): skeleton disembunyikan, bukan berkilau selamanya
	let ayatFail = $state(false);
	// Pemasangan bertahap: saat app pertama dibuka, header dan hero (berisi hitung mundur, elemen terbesar
	// di layar) dipasang dulu supaya cepat tergambar; bagian di bawahnya menyusul tepat setelah frame
	// pertama. Konten baru muncul di bawah hero, jadi tidak menggeser yang sudah tampil. Kembali ke
	// Beranda dari tab lain: semuanya langsung dipasang.
	let rest = $state(booted);
	onMount(() => {
		if (rest) return;
		let t: ReturnType<typeof setTimeout> | undefined;
		const raf = requestAnimationFrame(() => (t = setTimeout(() => (rest = booted = true))));
		return () => {
			cancelAnimationFrame(raf);
			clearTimeout(t);
		};
	});

	onMount(() => {
		loadDaily().then((d) => (daily = d), () => {});
		loadDailyAyat().then((d) => (ayatPool = d), () => (ayatFail = true));
	});

	const now = $derived(clock.now);
	const times = $derived(now ? schedule(now) : null);
	// Tanggal hanya dihitung ulang saat hari berganti, bukan tiap detik.
	const dayStr = $derived(now?.toDateString());
	// Streak menyusuri seluruh riwayat, jadi dihitung per hari (atau saat catatan berubah), bukan per detik.
	const streak = $derived(dayStr ? currentStreak(tracker.value, new Date(dayStr)) : 0);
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
		// Semua ukuran dibaca dulu, baru gaya ditulis: membaca setelah menulis memaksa browser menghitung ulang
		// gaya dan layout di tengah jalan (forced reflow).
		const max = track.scrollWidth - track.clientWidth;
		const p = max > 0 ? track.scrollLeft / max : 0;
		const cards = [...track.children] as HTMLElement[];
		const heights = cards.slice(0, 2).map((el) => el.offsetHeight);
		slide = p > 0.5 ? 1 : 0;
		cards.forEach((el, i) => {
			const d = Math.min(1, Math.abs(p - i));
			el.style.opacity = String(1 - d * d * (3 - 2 * d));
		});
		// tinggi deretan mengikuti kartu yang tampil (berbaur saat digeser), jadi kartu pendek tidak menyisakan ruang kosong
		if (heights.length > 1) {
			const h = heights[0] + (heights[1] - heights[0]) * p;
			track.style.height = `${Math.round(h) + 12}px`;
		}
	};
	const onSwipe = () => (raf ||= requestAnimationFrame(fade));
	// Ukuran awal dibaca di frame berikutnya, tepat sebelum digambar: membacanya langsung saat pemasangan
	// memaksa browser menghitung layout seluruh halaman di tengah jalan (lambat di HP).
	$effect(() => {
		if (track && ayat && featured) onSwipe();
	});
	// tinggi kartu bisa berubah (huruf dimuat, ukuran huruf Arab diganti): hitung ulang tinggi deretan
	$effect(() => {
		if (!track || !ayat || !featured) return;
		const ro = new ResizeObserver(() => onSwipe());
		for (const el of track.children) ro.observe(el);
		return () => ro.disconnect();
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
	// Ibadah yang dicatat. Sebelum pengguna memilih (pengguna lama), Beranda tetap seperti dulu: salat wajib.
	const ip = $derived(ibadahPrefs.value);
	const wajibOn = $derived(!ip.setup || ip.tracked.includes('wajib'));
	const others = $derived(ip.setup && ip.tracked.some((k) => k !== 'wajib'));
	let logOffset = $state(0);
	let pickOpen = $state(false);
	// tour lengkap membuka lembar Target ibadah (tanpa modal, supaya sorotan tour tampil di atasnya)
	let pickByTour = $state(false);
	$effect(() => {
		const open = (e: Event) => {
			if ((e as CustomEvent).detail !== 'target') return;
			pickByTour = true;
			pickOpen = true;
		};
		const close = (e: Event) => {
			if ((e as CustomEvent).detail !== 'target') return;
			pickOpen = false;
			pickByTour = false;
		};
		addEventListener('tour:open', open);
		addEventListener('tour:close', close);
		return () => {
			removeEventListener('tour:open', open);
			removeEventListener('tour:close', close);
		};
	});
	const logDay = $derived(dayStr ? addDays(new Date(dayStr), logOffset) : null);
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

{#if rest}

<div class="sec-h"><h2>Menu</h2></div>
<nav class="quick" aria-label={tr('Menu cepat', 'Quick menu')} data-tour="menu">
	<a href="/doa" class="press"><span class="ico"><Icon name="dua" size={22} /></span>{tr('Doa', 'Duas')}</a>
	<a href="/dzikir" class="press"><span class="ico"><Icon name="beads" size={22} /></span>{tr('Dzikir', 'Dhikr')}</a>
	<a href="/quran" class="press"><span class="ico"><Icon name="book" size={22} /></span>{tr("Al-Qur'an", 'Quran')}</a>
	<a href="/kiblat" class="press"><span class="ico"><Icon name="compass" size={22} /></span>{tr('Kiblat', 'Qibla')}</a>
</nav>

<!-- Catatan hari ini: salat wajib (kartu lama) lalu ibadah lain yang dipilih di Tracker, satu hari yang sama. -->
<div class="sec-h">
	<h2>{others ? tr('Catatan ibadah', 'Worship log') : tr('Catatan salat', 'Prayer log')}</h2>
	<span class="hact">
		{#if wajibOn}
			<a class="streak press" href="/tracker" data-tour="streak"
				><Flame size={15} lit={streak > 0} /><span class="num">{streak}</span>
				{tr('hari istiqamah', 'day streak')}</a
			>
		{/if}
		<button class="atur press" data-tour="target" aria-label={tr('Atur ibadah yang dicatat', 'Choose what to log')} onclick={() => (pickOpen = true)}
			><Icon name="sliders" size={15} /></button
		>
	</span>
</div>
{#if wajibOn}
	<TodayPrayers {now} today={times?.today ?? null} tomorrow={times?.tomorrow ?? null} bind:offset={logOffset} />
{/if}
{#if others && logDay}
	<IbadahToday day={logDay} dayKey={dateKey(logDay)} isToday={logOffset === 0} />
{/if}
{#if now && ibadahPrefs.value.setup && ibadahPrefs.value.tracked.includes('quran')}
	<LanjutBaca {now} />
{/if}

<Sheet bind:open={pickOpen} inline={pickByTour} title={tr('Target ibadah', 'Worship goals')} sub={tr('Berpengaruh ke tampilan Laporan kamu. Ibadah di luar target tetap bisa di-track.', 'This shapes what your Report shows. You can still track worship outside your goals.')}>
	{#if pickOpen}
		<div data-tour="pilih-target"><IbadahPicker prefs={ibadahPrefs.value} onsave={(p) => ((ibadahPrefs.value = p), (pickOpen = false))} /></div>
	{/if}
</Sheet>

<!-- Ayat hari ini dan Doa pilihan berdampingan, digeser ke samping (scroll-snap, tanpa JS untuk geraknya). -->
<div class="sec-h">
	<h2>{slide === 0 ? tr('Ayat hari ini', 'Verse of the day') : tr('Doa pilihan', 'Featured dua')}</h2>
	{#if slide === 0}
		<a href="/quran" class="label more">{tr("Buka Al-Qur'an", 'Open Quran')}</a>
	{:else}
		<a href="/doa" class="label more">{tr('Lihat semua', 'See all')}</a>
	{/if}
</div>
<div class="swipe" data-tour="harian" role="group" aria-roledescription="carousel" aria-label={tr('Ayat dan doa hari ini', 'Verse and dua of the day')} bind:this={track} onscroll={onSwipe} onpointerdown={dragStart}>
	{#if ayat}
		<a class="card feature ayat press" draggable="false" href="/quran/{ayat.s}#a{ayat.from}" aria-label={tr('Ayat hari ini', 'Verse of the day')}>
			<div class="label">QS. {ayat.surat}: <span class="num">{ayat.from}{ayat.to > ayat.from ? `-${ayat.to}` : ''}</span></div>
			<p class="ar" lang="ar">
				{#each ayat.ayat as v, i (i)}{v.ar} <span class="end">﴿{arabicNum(ayat.from + i)}﴾</span> {/each}
			</p>
			<p class="tr">{ayat.ayat.map(ayatTr).join(' ')}</p>
		</a>
	{:else if !ayatFail}
		<!-- memuat: kerangka kartu ayat dengan kilau, bentuknya sama supaya tidak ada lompatan saat isi datang -->
		<div class="card feature ayat sk" role="status" aria-label={tr('Memuat ayat hari ini', 'Loading verse of the day')}>
			<span class="shimmer sk-l"></span>
			<span class="sk-ar">
				<span class="shimmer" style:width="92%"></span>
				<span class="shimmer" style:width="64%" style:animation-delay="0.12s"></span>
			</span>
			<span class="sk-tr">
				<span class="shimmer" style:animation-delay="0.24s"></span>
				<span class="shimmer" style:animation-delay="0.32s"></span>
				<span class="shimmer" style:width="55%" style:animation-delay="0.4s"></span>
			</span>
		</div>
	{/if}
	{#if featured}
		<a class="card feature press" draggable="false" href={featured.href} aria-label={tr('Doa pilihan', 'Featured dua')}>
			<div class="label">{trText(featured.category, featured.categoryEn)}</div>
			<p class="ar" lang="ar">{featured.arabic}</p>
			<div class="disp ft">{doaTitle(featured)}</div>
			<p class="tr">{readingTr(featured)}</p>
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
	.hact {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.atur {
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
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
		/* satu warna untuk semua menu: navy lembut, supaya Beranda tidak ramai */
		--tint: var(--navy-soft);
		--tint-ink: var(--navy);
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
		/* kartu setinggi isinya sendiri, bukan disamakan dengan kartu tertinggi */
		align-items: flex-start;
		box-sizing: border-box;
		gap: 32px;
		margin: 0 -16px;
		padding: 2px 16px 10px;
		overflow-x: auto;
		/* Hanya geser ke samping. Tingginya mengikuti kartu yang tampil, jadi kartu yang lebih tinggi melebihi
		   deretan; tanpa ini deretan ikut bisa digulir ke atas-bawah (dan serong) di dalam dirinya sendiri. */
		overflow-y: hidden;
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
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='none' stroke='%23E59B78' stroke-width='.8' stroke-linejoin='round'%3E%3Crect x='25' y='25' width='50' height='50' rx='8'/%3E%3Crect x='25' y='25' width='50' height='50' rx='8' transform='rotate(45 50 50)'/%3E%3Ccircle cx='50' cy='50' r='16'/%3E%3C/g%3E%3C/svg%3E")
			center/contain no-repeat;
		/* ornamen berputar sangat pelan (satu putaran tiap 90 detik), di lapisan sendiri supaya mulus */
		will-change: rotate;
		animation: orn-spin 90s linear infinite;
	}
	@keyframes orn-spin {
		to {
			rotate: 1turn;
		}
	}
	.feature > * {
		position: relative;
	}
	.feature .ar {
		font-size: calc(26px * var(--ar-scale, 1));
		margin: 8px 0 4px;
	}
	/* kerangka kartu ayat: baris Arab rata kanan, terjemahan rata kiri */
	.sk {
		display: flex;
		flex-direction: column;
		gap: 14px;
		cursor: default;
	}
	.sk-l {
		width: 92px;
		height: 10px;
	}
	.sk-ar,
	.sk-tr {
		display: flex;
		flex-direction: column;
		gap: 9px;
	}
	.sk-ar {
		align-items: flex-end;
		margin: 6px 0 2px;
	}
	.sk-ar .shimmer {
		height: 20px;
	}
	.sk-tr .shimmer {
		width: 100%;
		height: 10px;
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
