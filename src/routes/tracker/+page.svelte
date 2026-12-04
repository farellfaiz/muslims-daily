<script lang="ts">
	import { onMount } from 'svelte';
	import Heatmap from '#lib/components/Heatmap.svelte';
	import Flame from '#lib/components/Flame.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import IbadahPicker from '#lib/components/IbadahPicker.svelte';
	import MonthCalendar from '#lib/components/MonthCalendar.svelte';
	import WeekRings from '#lib/components/WeekRings.svelte';
	import PrayerGrid from '#lib/components/PrayerGrid.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import PeriodNav from '#lib/components/PeriodNav.svelte';
	import { PRAYERS } from '#lib/prayer.ts';
	import { addDays, dateKey, daysBetween, formatRange, dateFormat } from '#lib/date.ts';
	import { clock, ibadah, ibadahPrefs, tracker } from '#lib/state/app.svelte.ts';
	import { bestStreak, currentStreak, heatmap, isUdzur, prayedCount } from '#lib/tracker.ts';
	import { RAWATIB, habitStreak, series, summarize, type DayPoint, type PageStarts, type SunnahKey } from '#lib/ibadah.ts';
	import { ibadahInfo, sunnahInfo } from '#lib/ibadahMeta.ts';
	import { loadPageStarts } from '#lib/halaman.ts';
	import { smoothPath } from '#lib/spark.ts';
	import { locale, prayerName, tr } from '#lib/i18n.svelte.ts';

	const WEEKS = 26;
	const t = (id: string, en: string) => tr(id, en);

	// Panel tab Al-Qur'an, Puasa, dan Sedekah diunduh terpisah dari halaman ini, lalu dimuat diam-diam
	// saat app santai supaya pindah tab tidak menunggu.
	onMount(() => {
		// Ditunda sampai cincin mingguan selesai tumbuh (~1,6 dtk): memuat panel di tengah animasi membuatnya tersendat.
		const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 0));
		let id = 0;
		const t0 = setTimeout(() => {
			id = idle(() => {
				import('#lib/components/QuranPanel.svelte');
				import('#lib/components/PuasaPanel.svelte');
				import('#lib/components/SedekahPanel.svelte');
			}) as number;
		}, 1800);
		return () => {
			clearTimeout(t0);
			(window.cancelIdleCallback ?? clearTimeout)(id);
		};
	});

	// Statistik dihitung per hari, bukan per detik.
	const day = $derived(clock.now?.toDateString());
	const today = $derived(day ? new Date(day) : null);

	const prefs = $derived(ibadahPrefs.value);
	const log = $derived(ibadah.value);
	const on = (k: 'wajib' | 'sunnah' | 'quran' | 'puasa' | 'sedekah') => prefs.setup && prefs.tracked.includes(k);
	let pickOpen = $state(false);
	const save = (p: typeof prefs) => {
		ibadahPrefs.value = p;
		pickOpen = false;
	};

	let starts = $state<PageStarts | null>(null);
	onMount(() => {
		loadPageStarts().then((s) => (starts = s), () => {});
	});

	// ---------- salat wajib ----------
	const streak = $derived(today ? currentStreak(tracker.value, today) : 0);
	const best = $derived(today ? bestStreak(tracker.value, today) : 0);
	let heatOffset = $state(0);
	const heatEnd = $derived(today ? addDays(today, heatOffset * WEEKS * 7) : null);
	const cols = $derived(today && heatEnd ? heatmap(tracker.value, today, WEEKS, heatEnd) : []);
	// tanggal yang dipilih di picker → blok 26 pekan yang memuatnya (dihitung dari Senin)
	const monday = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
	const heatToOffset = (d: Date) => (today ? -Math.floor(daysBetween(monday(d), monday(today)) / 7 / WEEKS) : 0);
	const heatRange = $derived<[Date, Date] | undefined>(cols.length ? [cols[0][0].date, cols.at(-1)![6].date] : undefined);
	const heatLabel = $derived(
		heatEnd && cols.length ? (heatOffset === 0 ? tr('6 bulan terakhir', 'Last 6 months') : formatRange(cols[0][0].date, cols.at(-1)![6].date, locale())) : ''
	);
	const empty = $derived(Object.keys(tracker.value.logs).length === 0);

	// Keterangan di bawah angka streak: kondisi hari ini, supaya isinya berubah dan berguna.
	const todayNote = $derived.by(() => {
		if (!today) return ' ';
		const key = dateKey(today);
		const n = prayedCount(tracker.value.logs[key]);
		if (isUdzur(tracker.value, key, key)) return tr('Hari ini udzur, streak kamu dijeda dulu.', "You're excused today, so your streak is on pause.");
		if (empty) return tr('Belum ada catatan. Centang salat pertamamu di Beranda.', 'Nothing logged yet. Tick your first prayer on Home.');
		if (n === 5) return tr('Lima waktu hari ini sudah lengkap.', 'All five prayers logged today.');
		if (n === 0) return tr('Hari ini belum ada salat yang dicentang.', 'No prayers ticked yet today.');
		return tr(`Hari ini ${n} dari 5 salat sudah dicentang.`, `${n} of 5 prayers ticked today.`);
	});

	const setView = (v: 'hari' | 'salat') => (ibadahPrefs.value = { ...prefs, prayerView: v });

	// ---------- overview ----------
	let period = $state<'minggu' | 'bulan'>('minggu');
	let periodOpen = $state(false);
	// tutup menu periode saat mengetuk di luar atau menekan Esc
	function outside(node: HTMLElement, close: () => void) {
		const down = (e: PointerEvent) => !node.contains(e.target as Node) && close();
		const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
		document.addEventListener('pointerdown', down);
		document.addEventListener('keydown', key);
		return {
			destroy() {
				document.removeEventListener('pointerdown', down);
				document.removeEventListener('keydown', key);
			}
		};
	}
	let monthOffset = $state(0);
	let weekOffset = $state(0);
	// pekan Senin-Minggu yang sedang dilihat (termasuk hari yang belum tiba, untuk cincin)
	const weekPoints = $derived.by(() => {
		if (!today) return [];
		const sun = addDays(today, 6 - ((today.getDay() + 6) % 7) + weekOffset * 7);
		return series(tracker.value, log, prefs, sun, 7, starts);
	});
	// ringkasan: minggu = pekan yang dilihat sampai hari ini; bulan = seluruh bulan yang dilihat; angka ringkasan hanya menghitung sampai hari ini
	const points = $derived.by(() => {
		if (!today) return [];
		if (period === 'minggu') return weekPoints;
		const last = new Date(today.getFullYear(), today.getMonth() + monthOffset + 1, 0);
		return series(tracker.value, log, prefs, last, last.getDate(), starts);
	});
	const sum = $derived(summarize(points.filter((p) => p.key <= todayKey)));
	const hasAny = $derived(sum.wajib !== null && sum.wajib > 0 || sum.sunnah > 0 || sum.quran > 0 || sum.puasa > 0 || sum.sedekahDays > 0);
	// kartu ringkasan: nama ibadah, nominal sedekah ringkas (20 rb, 1,5 jt)
	type TrailKey = 'wajib' | 'sunnah' | 'quran' | 'puasa' | 'sedekah';
	const shortName = (k: TrailKey) =>
		({ wajib: tr('Salat wajib', 'Prayers'), sunnah: tr('Salat sunnah', 'Sunnah prayers'), quran: "Al-Qur'an", puasa: tr('Puasa', 'Fasting'), sedekah: tr('Sedekah', 'Charity') })[k];
	const mains = $derived(prefs.tracked.filter((k) => k !== 'sedekah'));
	// jejak per hari: on = dikerjakan, half = salat wajib sebagian, ud = udzur
	const mark = (k: TrailKey, p: DayPoint) => {
		if (k === 'wajib') return p.wajib === null ? 'ud' : p.wajib === 1 ? 'on' : p.wajib > 0 ? 'half' : '';
		if (k === 'sunnah') return p.sunnah > 0 ? 'on' : '';
		if (k === 'quran') return p.quran > 0 ? 'on' : '';
		if (k === 'puasa') return p.puasa ? 'on' : '';
		return p.sedekah !== undefined ? 'on' : '';
	};
	// garis nominal sedekah: x merata di periode (Senin-Minggu / tanggal 1-akhir), y dari nominal terbesar
	const spark = $derived.by(() => {
		const n = points.length;
		// semua hari di periode ikut digambar; hari tanpa nominal dan hari yang belum tiba ada di garis dasar
		const past = points.map((p, i) => ({ i, v: p.key <= todayKey ? (p.sedekah ?? 0) : 0 }));
		const max = Math.max(1, ...past.map((p) => p.v));
		const X = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50);
		const Y = (v: number) => 37 - (v / max) * 31;
		const pts = past.map((p) => [X(p.i), Y(p.v)] as const);
		const line = smoothPath(pts);
		const area = pts.length > 1 ? `${line} L${pts[pts.length - 1][0].toFixed(2)} 37 L${pts[0][0].toFixed(2)} 37 Z` : '';
		return { line, area };
	});
	const rate = (k: TrailKey) => {
		const past = points.filter((p) => p.key <= todayKey);
		if (!past.length) return 0;
		if (k === 'wajib') return (sum.wajib ?? 0) / 100;
		return past.filter((p) => mark(k, p) === 'on').length / past.length;
	};
	const shortMoney = (n: number) =>
		n >= 1e6
			? { n: (n / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 }), u: tr('jt', 'm') }
			: n >= 1e3
				? { n: String(Math.round(n / 1e3)), u: tr('rb', 'k') }
				: { n: String(n), u: '' };
	const toggleOverview = () => (ibadahPrefs.value = { ...prefs, overview: !prefs.overview });

	// ---------- tab per ibadah ----------
	type Tab = 'salat' | 'quran' | 'puasa' | 'sedekah';
	const tabs = $derived(
		[
			on('wajib') || on('sunnah') ? { key: 'salat' as Tab, name: tr('Salat', 'Prayers'), icon: 'mosque' as const, tone: 'navy' } : null,
			on('quran') ? { key: 'quran' as Tab, name: "Al-Qur'an", icon: 'book' as const, tone: 'gold' } : null,
			on('puasa') ? { key: 'puasa' as Tab, name: tr('Puasa', 'Fasting'), icon: 'moon' as const, tone: 'plum' } : null,
			on('sedekah') ? { key: 'sedekah' as Tab, name: tr('Sedekah', 'Charity'), icon: 'hand' as const, tone: 'teal' } : null
		].filter((x) => x !== null)
	);
	let picked = $state<Tab | null>(null);
	// tab yang dipilih; bila ibadahnya tidak lagi dicatat, kembali ke tab pertama
	const tab = $derived<Tab>(picked && tabs.some((x) => x.key === picked) ? picked : (tabs[0]?.key ?? 'salat'));

	// ---------- salat sunnah ----------
	// tiap kartu punya pemilih waktunya sendiri; 0 = periode yang memuat hari ini
	let gridOffset = $state(0);
	let sunnahOffset = $state(0);
	const gridEnd = $derived(today ? addDays(today, gridOffset * 14) : null);
	const gridLabel = $derived(gridEnd ? (gridOffset === 0 ? tr('14 hari terakhir', 'Last 14 days') : formatRange(addDays(gridEnd, -13), gridEnd, locale())) : '');
	const week = $derived(today ? Array.from({ length: 7 }, (_, i) => addDays(today, i - 6 + sunnahOffset * 7)) : []);
	const gridRange = $derived<[Date, Date] | undefined>(gridEnd ? [addDays(gridEnd, -13), gridEnd] : undefined);
	const rolling = (step: number) => (d: Date) => (today ? -Math.floor(daysBetween(d, today) / step) : 0);
	const weekLabel = $derived(week.length ? (sunnahOffset === 0 ? tr('7 hari terakhir', 'Last 7 days') : formatRange(week[0], week[6], locale())) : '');
	const dayInitial = $derived(dateFormat(locale(), { weekday: 'narrow' }));
	const sunnahDoneOn = (k: SunnahKey, key: string) => {
		const s = log[key]?.s ?? [];
		return k === 'rawatib' ? RAWATIB.some((r) => s.includes(r.key)) : s.includes(k);
	};
	const rawatibDoneOn = (key: string) => {
		const s = log[key]?.s ?? [];
		return RAWATIB.filter((r) => s.includes(r.key)).length;
	};
	const sunnahStreak = (k: SunnahKey) => (today ? habitStreak(log, today, (d) => !!d && (k === 'rawatib' ? RAWATIB.some((r) => d.s?.includes(r.key)) : !!d.s?.includes(k))) : 0);

	// ---------- Al-Qur'an ----------
	const qUnit = $derived(prefs.quranUnit === 'ayat' ? tr('ayat', 'verses') : tr('halaman', 'pages'));
	const todayKey = $derived(today ? dateKey(today) : '');
</script>

<svelte:head><title>{tr('Laporan ibadah', 'Worship report')} · Muslims Daily</title></svelte:head>

<header class="page-head head">
	<div>
		<div class="label">{tr('Catatan ibadahmu', 'Your worship log')}</div>
		<h1>{tr('Laporan ibadah', 'Worship report')}</h1>
	</div>
	{#if prefs.setup}
		<button class="atur press" onclick={() => (pickOpen = true)}><Icon name="sliders" size={15} />{tr('Atur', 'Edit')}</button>
	{/if}
</header>

{#if !prefs.setup}
	<!-- Pertama kali: pilih dulu ibadah yang mau dicatat. -->
	<section class="intro">
		<h2 class="disp">{tr('Mau mulai dari mana?', 'Where do you want to start?')}</h2>
		<p>
			{tr(
				'Pilih ibadah yang ingin kamu jaga. Catatan ini hanya tersimpan di perangkatmu.',
				'Choose the worship you want to keep up with. This log stays on your device.'
			)}
		</p>
	</section>
	<IbadahPicker prefs={ibadahPrefs.value} onsave={save} cta={tr('Mulai', 'Start')} />
{:else}
	{#snippet trail(k: TrailKey)}
		{#if period === 'minggu'}
			<span class="trail" aria-hidden="true">
				{#each points as p (p.key)}<i class={p.key > todayKey ? 'fut' : mark(k, p)}></i>{/each}
			</span>
		{:else}
			<span class="bar" aria-hidden="true"><i style:width="{rate(k) * 100}%"></i></span>
		{/if}
	{/snippet}
	<!-- ===== Overview (opsional) ===== -->
	<button class="sec-h fold" aria-expanded={prefs.overview} aria-controls="overview" onclick={toggleOverview}>
		<h2>{tr('Overview', 'Overview')}</h2>
		<span class="fb" class:open={prefs.overview}>
			<span class="fi"><Icon name="chart" size={13} /></span>
			<span class="ft">{prefs.overview ? tr('Sembunyikan', 'Hide') : tr('Tampilkan', 'Show')}</span>
			<span class="fc"><Icon name="chevron" size={13} /></span>
		</span>
	</button>
	{#if prefs.overview}
		<section class="card ov" id="overview" data-tour="overview">
			<!-- ornamen: bintang delapan samar di pojok kanan atas dan garis pintu lengkung tipis di tepi kartu -->
			<svg class="orn" viewBox="0 0 100 100" aria-hidden="true">
				<g>
					<rect x="22" y="22" width="56" height="56" rx="9" />
					<rect x="22" y="22" width="56" height="56" rx="9" transform="rotate(45 50 50)" />
					<circle cx="50" cy="50" r="14" />
					<rect x="36" y="36" width="28" height="28" rx="5" transform="rotate(45 50 50)" />
				</g>
			</svg>
			<span class="arch" aria-hidden="true"></span>
			<!-- judul pemilih periode; dirender di baris navigasi WeekRings/MonthCalendar (kiri), navigasi ringkas di kanan -->
			{#snippet periodPick()}
				<div class="ppick" use:outside={() => (periodOpen = false)}>
					<button class="pdd press" aria-haspopup="menu" aria-expanded={periodOpen} onclick={() => (periodOpen = !periodOpen)}>
						{period === 'minggu' ? tr('Mingguan', 'Weekly') : tr('Bulanan', 'Monthly')}
						<span class="pch" class:up={periodOpen}><Icon name="chevron" size={13} stroke={2.4} /></span>
					</button>
					{#if periodOpen}
						<div class="pmenu" role="menu">
							{#each [{ k: 'minggu', n: tr('Mingguan', 'Weekly'), d: tr('Senin sampai Minggu', 'Monday to Sunday') }, { k: 'bulan', n: tr('Bulanan', 'Monthly'), d: tr('Kalender sebulan', 'Full-month calendar') }] as o (o.k)}
								<button
									class="pmi"
									role="menuitemradio"
									aria-checked={period === o.k}
									onclick={() => ((period = o.k as 'minggu' | 'bulan'), (periodOpen = false))}
								>
									<span><b>{o.n}</b><small>{o.d}</small></span>
									{#if period === o.k}<Icon name="check" size={15} stroke={2.6} />{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/snippet}
			{#if today}
				{#if period === 'minggu'}
					<WeekRings points={weekPoints} tracked={prefs.tracked} goal={prefs.quranGoal} {today} bind:offset={weekOffset} head={periodPick} />
				{:else}
					<MonthCalendar tracker={tracker.value} {log} {prefs} {starts} {today} bind:offset={monthOffset} head={periodPick} />
				{/if}
			{/if}
			<!-- ringkasan periode sebagai chip; kosong = satu baris tenang, bukan deretan angka 0 -->
			{#if hasAny}
				<!-- ringkasan 2-2-1: kartu putih per ibadah, sedekah selebar penuh dengan nominal di sisi kanan -->
				<div class="sums">
					{#each mains as k, i (k)}
						{@const info = ibadahInfo(k, t)}
						<div class="sum t-{info.tone}" class:wide={i === mains.length - 1 && mains.length % 2 === 1} style:--i={i}>
							<span class="sn"><span class="pill"><Icon name={info.icon} size={13} /></span>{shortName(k)}</span>
							<b class="sv num">
								{#if k === 'wajib'}{sum.wajib ?? '–'}{#if sum.wajib !== null}<small>%</small>{/if}
								{:else if k === 'sunnah'}{sum.sunnah}<small>{tr('hari', 'days')}</small>
								{:else if k === 'quran'}{sum.quran}<small>{qUnit}</small>
								{:else}{sum.puasa}<small>{tr('hari', 'days')}</small>{/if}
							</b>
							{@render trail(k)}
							<svg class="door" viewBox="0 0 34 40" aria-hidden="true"><path d="M3 40V18C3 9 10 4 17 1C24 4 31 9 31 18V40" /></svg>
							<span class="wm"><Icon name={info.icon} size={20} /></span>
						</div>
					{/each}
					{#if prefs.tracked.includes('sedekah')}
						<div class="sum sed t-teal" style:--i={mains.length}>
							<div class="sx">
								<span class="sn"><span class="pill"><Icon name="hand" size={13} /></span>{shortName('sedekah')}</span>
								<b class="sv num">{sum.sedekahDays}<small>{tr('hari', 'days')}</small></b>
								{@render trail('sedekah')}
							</div>
							{#if sum.sedekahTotal}
								<!-- garis nominal harian di seluruh periode yang dilihat -->
								{#key spark.line}<span class="spark">
									<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
										<defs>
											<linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
												<stop offset="0" stop-color="var(--teal)" stop-opacity="0.22" />
												<stop offset="1" stop-color="var(--teal)" stop-opacity="0" />
											</linearGradient>
										</defs>
										<line x1="0" y1="37" x2="100" y2="37" class="base" />
										<path d={spark.area} fill="url(#spark-fill)" />
										<path d={spark.line} class="ln" />
									</svg>
								</span>{/key}
								<div class="amt">
									<span class="al">{tr('Total dicatat', 'Recorded total')}</span>
									<b class="sv num"><small>Rp</small>{shortMoney(sum.sedekahTotal).n}{#if shortMoney(sum.sedekahTotal).u}<small>{shortMoney(sum.sedekahTotal).u}</small>{/if}</b>
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="empty">{period === 'minggu' ? (weekOffset === 0 ? tr('Belum ada catatan pekan ini.', 'Nothing logged this week yet.') : tr('Tidak ada catatan di pekan ini.', 'Nothing logged in this week.')) : monthOffset === 0 ? tr('Belum ada catatan bulan ini.', 'Nothing logged this month yet.') : tr('Tidak ada catatan di bulan ini.', 'Nothing logged in this month.')}</p>
			{/if}
		</section>
	{/if}

	<!-- ===== Tab per ibadah: salat (wajib + sunnah), Al-Qur'an, puasa, sedekah ===== -->
	{#if tabs.length > 1}
		<div class="tabs" data-tour="tab-ibadah" role="tablist" aria-label={tr('Ibadah', 'Worship')}>
			{#each tabs as it (it.key)}
				<button
					role="tab"
					class="tab t-{it.tone} press"
					aria-selected={tab === it.key}
					aria-controls="pane-{it.key}"
					onclick={() => (picked = it.key)}
				>
					<span class="ti"><Icon name={it.icon} size={15} /></span>{it.name}
				</button>
			{/each}
		</div>
	{/if}
	{#key tab}
	<div class="pane" id="pane-{tab}" role="tabpanel">
	<!-- ===== Salat wajib ===== -->
	{#if tab === 'salat' && on('wajib')}
		<div class="sec-h">
			<h2>{ibadahInfo('wajib', t).name}</h2>
			<div class="seg2 sm" data-tour="tampilan-salat" role="group" aria-label={tr('Tampilan tracker salat', 'Prayer tracker view')}>
				<button aria-pressed={prefs.prayerView === 'hari'} onclick={() => setView('hari')}>{tr('Per hari', 'By day')}</button>
				<button aria-pressed={prefs.prayerView === 'salat'} onclick={() => setView('salat')}>{tr('Per salat', 'By prayer')}</button>
			</div>
		</div>
		<section class="card big" class:lit={streak > 0}>
			<div class="main">
				<div class="count">
					<span class="flame"><Flame size={50} lit={streak > 0} /></span>
					<div class="n num disp">{streak}</div>
				</div>
				<div class="grow">
					<div class="t">{tr('hari berturut-turut', 'day streak')}</div>
					<div class="s">{todayNote}</div>
				</div>
			</div>
			<div class="best">
				<span class="medal" aria-hidden="true"><Icon name="trophy" size={16} /></span>
				<span class="bl">{tr('Rekor terbaik', 'Best streak')}</span>
				<span class="badge num" class:record={best > 0 && streak >= best}>
					{best}
					{tr('hari', best === 1 ? 'day' : 'days')}{best > 0 && streak >= best ? tr(' · sedang berjalan', ' · ongoing') : ''}
				</span>
			</div>
		</section>

		{#if prefs.prayerView === 'salat'}
			<section class="card grid-card">
				<div class="ch">
					{#if today}<PeriodNav bind:offset={gridOffset} label={gridLabel} sub={tr('Tiap salat, per hari', 'Each prayer, by day')} {today} range={gridRange} toOffset={rolling(14)} />{/if}
				</div>
				{#if today && gridEnd}<PrayerGrid data={tracker.value} {today} end={gridEnd} />{/if}
			</section>
		{:else}
			<section class="card heat-card">
				<div class="ch">{#if today}<PeriodNav bind:offset={heatOffset} label={heatLabel} sub={tr('Salat per hari', 'Prayers per day')} {today} range={heatRange} toOffset={heatToOffset} />{/if}</div>
				{#if cols.length}<Heatmap {cols} />{/if}
			</section>
		{/if}
	{/if}

	<!-- ===== Salat sunnah: minggu ini per salat ===== -->
	{#if tab === 'salat' && on('sunnah') && prefs.sunnah.length}
		<div class="sec-h"><h2>{ibadahInfo('sunnah', t).name}</h2></div>
		<section class="card hab t-coral">
			{#if today && week.length}<div class="ch"><PeriodNav bind:offset={sunnahOffset} label={weekLabel} {today} range={[week[0], week[6]]} toOffset={rolling(7)} tone="coral" /></div>{/if}
			<div class="wk" aria-hidden="true">
				<span></span>
				{#each week as d (dateKey(d))}<span class:now={dateKey(d) === todayKey}>{dayInitial.format(d)}</span>{/each}
				<span></span>
			</div>
			{#each prefs.sunnah as k (k)}
				{@const si = sunnahInfo(k, t)}
				{@const st = sunnahStreak(k)}
				<div class="hr">
					<span class="hn"><Icon name={si.icon} size={15} />{si.name}</span>
					{#each week as d (dateKey(d))}
						{#if k === 'rawatib'}
							<!-- rawatib: pie sesuai berapa dari 5 rawatib muakkad yang dikerjakan -->
							{@const n = rawatibDoneOn(dateKey(d))}
							<span
								class="dot pie"
								class:on={n === RAWATIB.length}
								class:now={dateKey(d) === todayKey}
								role="img"
								aria-label="{si.name} {d.toLocaleDateString(locale())}: {n}/{RAWATIB.length}"
							>
								{#if n && n < RAWATIB.length}
									<!-- irisan digambar sebagai garis tebal di lingkaran kecil supaya tepinya halus (conic-gradient bergerigi) -->
									<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="5" pathLength="100" stroke-dasharray="{(n / RAWATIB.length) * 100} 100" /></svg>
								{/if}
							</span>
						{:else}
							{@const done = sunnahDoneOn(k, dateKey(d))}
							<span class="dot" class:on={done} class:now={dateKey(d) === todayKey} aria-label="{si.name} {d.toLocaleDateString(locale())}: {done ? tr('sudah', 'done') : tr('belum', 'not yet')}"></span>
						{/if}
					{/each}
					<span class="hs" class:zero={!st} aria-label={tr(`streak ${st} hari`, `${st}-day streak`)}><Flame size={12} lit={st > 0} /><span class="num">{st || '–'}</span></span>
				</div>
			{/each}
		</section>
	{/if}

	<!-- ===== Al-Qur'an ===== -->
	{#if tab === 'quran' && on('quran')}
		<div class="sec-h"><h2>{ibadahInfo('quran', t).name}</h2></div>
		{#if today}{#await import('#lib/components/QuranPanel.svelte') then { default: QuranPanel }}<QuranPanel {log} {prefs} {starts} {today} />{/await}{/if}
	{/if}

	<!-- ===== Puasa: kalender bulan ini ===== -->
	{#if tab === 'puasa' && on('puasa')}
		<div class="sec-h"><h2>{ibadahInfo('puasa', t).name}</h2></div>
		{#if today}{#await import('#lib/components/PuasaPanel.svelte') then { default: PuasaPanel }}<PuasaPanel {log} {prefs} {today} />{/await}{/if}
	{/if}

	<!-- ===== Sedekah ===== -->
	{#if tab === 'sedekah' && on('sedekah')}
		<div class="sec-h"><h2>{ibadahInfo('sedekah', t).name}</h2></div>
		{#if today}{#await import('#lib/components/SedekahPanel.svelte') then { default: SedekahPanel }}<SedekahPanel {log} {today} />{/await}{/if}
	{/if}
	</div>
	{/key}

{/if}

<Sheet bind:open={pickOpen} title={tr('Target ibadah', 'Worship goals')} sub={tr('Berpengaruh ke tampilan Laporan kamu. Ibadah di luar target tetap bisa di-track.', 'This shapes what your Report shows. You can still track worship outside your goals.')}>
	{#if pickOpen}<IbadahPicker prefs={ibadahPrefs.value} onsave={save} />{/if}
</Sheet>

<style>
	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
	}
	.atur {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 34px;
		margin-bottom: 4px;
		padding: 0 13px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
		font-size: 12.5px;
		font-weight: 800;
	}
	.intro {
		margin: 4px 2px 14px;
	}
	.intro h2 {
		margin: 0;
		font-size: 24px;
		font-weight: 500;
		letter-spacing: -0.02em;
	}
	.intro p {
		margin: 6px 0 0;
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--ink2);
	}
	/* warna per ibadah */
	.t-navy,
	.hab {
		--tint: var(--navy-soft);
		--ink-t: var(--navy);
		--solid: var(--navy);
	}
	.t-coral {
		--tint: var(--coral-soft);
		--ink-t: var(--coral-ink);
		--solid: var(--coral);
	}
	.t-plum {
		--tint: var(--plum-soft);
		--ink-t: var(--plum-ink);
		--solid: var(--plum);
	}
	.t-gold {
		--tint: var(--gold-soft);
		--ink-t: var(--gold-ink);
		--solid: var(--gold);
	}
	.t-teal {
		--tint: var(--teal-soft);
		--ink-t: var(--teal-ink);
		--solid: var(--teal);
	}
	/* tab ibadah: sama lebar, yang aktif jadi kartu putih dengan ikon berwarna */
	.tabs {
		display: grid;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		gap: 4px;
		margin-top: 26px;
		padding: 4px;
		border-radius: 16px;
		background: var(--sunk);
	}
	.tab {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-width: 0;
		padding: 9px 6px;
		border-radius: 12px;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--ink2);
		white-space: nowrap;
		transition:
			background 0.2s var(--ease),
			color 0.2s var(--ease),
			box-shadow 0.2s var(--ease);
	}
	.ti {
		display: grid;
		color: var(--ink3);
		transition: color 0.2s var(--ease);
	}
	.tab[aria-selected='true'] {
		background: var(--card);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.tab[aria-selected='true'] .ti {
		color: var(--ink-t);
	}
	.tab:focus {
		outline: none;
	}
	.tab:focus-visible:not([aria-selected='true']) {
		box-shadow: inset 0 0 0 2px var(--line-strong);
	}
	.pane {
		animation: rise 0.3s var(--ease) both;
	}
	.seg2 {
		display: inline-flex;
		padding: 3px;
		border-radius: 12px;
		background: var(--sunk);
	}
	.seg2 button {
		padding: 6px 12px;
		border-radius: 9px;
		font-size: 12px;
		font-weight: 700;
		color: var(--ink2);
		transition: all 0.2s var(--ease);
	}
	.seg2.sm button {
		padding: 5px 10px;
		font-size: 11.5px;
	}
	.seg2 button[aria-pressed='true'] {
		background: var(--card);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	/* overview */
	.ov {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		padding: 16px;
		/* gradien tipis dari kanan atas, di bawah ornamen bintang */
		background:
			radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--navy-soft) 85%, transparent), transparent 62%),
			var(--card);
		animation: rise 0.3s var(--ease) both;
	}
	.orn {
		position: absolute;
		z-index: -1;
		top: -48px;
		right: -48px;
		width: 196px;
		height: 196px;
		opacity: 0.09;
		pointer-events: none;
	}
	.orn g {
		fill: none;
		stroke: var(--navy);
		stroke-width: 1.1;
		stroke-linejoin: round;
	}
	/* berputar pelan (satu putaran per 50 detik): terasa hidup tanpa mencuri perhatian */
	.orn {
		animation: spin 50s linear infinite;
	}
	@keyframes spin {
		to {
			rotate: 1turn;
		}
	}
	.arch {
		position: absolute;
		z-index: -1;
		inset: 7px;
		border-radius: 140px 140px 16px 16px;
		border: 1px solid var(--navy);
		opacity: 0.07;
		pointer-events: none;
	}
	.ppick {
		position: relative;
		z-index: 3;
		min-width: 0;
	}
	/* judul pemilih: teks judul biasa dengan panah kecil, tanpa latar; latar tipis hanya saat disentuh */
	.pdd {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 30px;
		margin-left: -6px;
		padding: 0 6px;
		border-radius: 9px;
		font-size: 14.5px;
		font-weight: 800;
		color: var(--ink);
		transition: background 0.2s var(--ease);
	}
	.pdd:hover,
	.pdd[aria-expanded='true'] {
		background: var(--sunk);
	}
	.pch {
		display: grid;
		color: var(--ink2);
		rotate: 90deg;
		transition: rotate 0.3s var(--ease);
	}
	.pch.up {
		rotate: -90deg;
	}
	.pmenu {
		position: absolute;
		top: calc(100% + 6px);
		left: 0;
		width: 200px;
		padding: 4px;
		border-radius: 14px;
		background: var(--card);
		box-shadow:
			0 12px 28px -10px rgb(34 56 79 / 0.35),
			0 0 0 1px var(--line);
		transform-origin: 20px 0;
		animation: pmenu-in 0.2s var(--ease);
	}
	@keyframes pmenu-in {
		from {
			opacity: 0;
			transform: translateY(-4px) scale(0.96);
		}
	}
	.pmi {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		width: 100%;
		padding: 9px 10px;
		border-radius: 10px;
		text-align: left;
		color: var(--ink);
		transition: background 0.15s;
	}
	.pmi:hover {
		background: var(--sunk);
	}
	.pmi[aria-checked='true'] {
		background: var(--navy-soft);
		color: var(--navy);
	}
	.pmi b {
		display: block;
		font-size: 13.5px;
		font-weight: 800;
	}
	.pmi small {
		display: block;
		margin-top: 1px;
		font-size: 11.5px;
		font-weight: 600;
		color: var(--ink3);
	}
	/* ringkasan: kartu putih di atas alas lembut, grid 2-2-1 */
	.sums {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 7px;
		margin: 16px -6px -6px;
		padding: 7px;
		border-radius: 18px;
		background: var(--sunk);
	}
	.sum {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		padding: 11px 12px 12px;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: 0 1px 0 rgb(34 56 79 / 0.03), 0 6px 16px -12px rgb(34 56 79 / 0.3);
	}
	.sum {
		animation: rise 0.5s var(--ease) both;
		animation-delay: calc(var(--i, 0) * 70ms + 120ms);
	}
	.sum.wide,
	.sum.sed {
		grid-column: 1 / -1;
	}
	/* sudut kanan bawah: cahaya lembut, garis pintu, dan ikon samar */
	.sum::before {
		content: '';
		position: absolute;
		z-index: -1;
		right: -24px;
		bottom: -24px;
		width: 92px;
		height: 92px;
		border-radius: 50%;
		background: radial-gradient(circle, var(--tint), transparent 70%);
	}
	.door {
		position: absolute;
		z-index: -1;
		right: -2px;
		bottom: -12px;
		width: 48px;
		height: 56px;
		fill: none;
		stroke: var(--ink-t);
		stroke-width: 1.3;
		opacity: 0.14;
	}
	.wm {
		position: absolute;
		z-index: -1;
		right: 12px;
		bottom: 9px;
		display: grid;
		color: var(--ink-t);
		opacity: 0.26;
	}
	.sn {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink2);
		white-space: nowrap;
	}
	.pill {
		width: 22px;
		height: 22px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 7px;
		background: var(--tint);
		color: var(--ink-t);
	}
	.sv {
		display: inline-flex;
		align-items: baseline;
		gap: 3px;
		font-family: var(--f-disp);
		font-size: 24px;
		font-weight: 500;
		line-height: 1;
		color: var(--ink-t);
		white-space: nowrap;
	}
	.sv small {
		font-family: var(--f-body);
		font-size: 11px;
		font-weight: 700;
		color: var(--ink3);
	}
	/* jejak 7 hari */
	.trail {
		display: flex;
		gap: 4px;
	}
	.trail i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--tint);
	}
	.trail i.on {
		background: var(--solid);
	}
	.trail i.half {
		background: color-mix(in srgb, var(--solid) 45%, var(--tint));
	}
	.trail i.fut {
		opacity: 0.45;
	}
	.trail i.ud {
		background: transparent;
		box-shadow: inset 0 0 0 1.5px var(--line);
	}
	.bar {
		display: block;
		width: min(100%, 120px);
		height: 5px;
		border-radius: 999px;
		background: var(--tint);
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--solid);
		transition: width 0.6s var(--ease);
	}
	/* sedekah: hari di kiri, nominal dalam kotak lembut di kanan */
	.sum.sed {
		flex-direction: row;
		align-items: stretch;
		gap: 14px;
	}
	.sx {
		display: flex;
		flex-direction: column;
		gap: 6px;
		flex: none;
		min-width: 0;
	}
	/* garis nominal mengisi penuh ruang antara jumlah hari dan kotak total */
	.spark {
		position: relative;
		flex: 1;
		min-width: 40px;
		margin: 4px 0 2px;
	}
	/* muncul dari kiri ke kanan; pakai clip supaya tebal garis tetap rata walau grafiknya meregang */
	.spark svg {
		animation: draw 0.9s var(--ease) both;
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.base {
		stroke: var(--line);
		stroke-width: 1;
		stroke-dasharray: 2 2;
		vector-effect: non-scaling-stroke;
	}
	.ln {
		fill: none;
		stroke: var(--teal);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.amt {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: flex-end;
		gap: 5px;
		padding: 8px 14px 8px 18px;
		border-radius: 12px;
		background: var(--tint);
	}
	/* sisi kiri bergerigi seperti struk */
	.amt::before {
		content: '';
		position: absolute;
		left: -4px;
		top: 6px;
		bottom: 6px;
		width: 8px;
		background: radial-gradient(circle at 0 50%, var(--card) 3px, transparent 3.5px) 0 0 / 8px 10px repeat-y;
	}
	.al {
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink-t);
		opacity: 0.8;
	}
	.amt .sv small {
		color: var(--ink-t);
		opacity: 0.7;
	}
	@keyframes draw {
		from {
			clip-path: inset(-4px 100% -4px 0);
		}
		to {
			clip-path: inset(-4px 0 -4px 0);
		}
	}
	.empty {
		margin: 14px 0 0;
		padding-top: 12px;
		border-top: 1px solid var(--line);
		font-size: 12.5px;
		color: var(--ink3);
		text-align: center;
	}
	.ch {
		margin-bottom: 12px;
	}
	.grid-card {
		margin-top: 10px;
		padding: 14px;
	}
	/* kartu tiap ibadah */
	.hab {
		padding: 14px 16px;
	}
	.wk,
	.hr {
		display: grid;
		grid-template-columns: 92px repeat(7, minmax(0, 1fr)) 44px;
		align-items: center;
		gap: 4px;
	}
	.wk {
		margin-bottom: 4px;
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
		text-align: center;
	}
	.wk .now {
		color: var(--ink);
	}
	.hr {
		padding: 6px 0;
	}
	.hn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--ink);
	}
	.hn :global(svg) {
		color: var(--ink-t);
	}
	.dot {
		justify-self: center;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--sunk);
		transition: background 0.3s var(--ease);
	}
	.dot.on {
		background: var(--solid);
	}
	/* pie: irisan berwarna sebanyak rawatib yang dikerjakan, dari arah jam 12 searah jarum jam */
	.dot.pie {
		display: grid;
	}
	.dot.pie svg {
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
	}
	.dot.pie circle {
		fill: none;
		stroke: var(--solid);
		stroke-width: 10;
	}
	.dot.now {
		box-shadow: 0 0 0 1.5px var(--card), 0 0 0 2.5px var(--line-strong);
	}
	/* pil streak: api + jumlah hari, berwarna ibadahnya saat berjalan */
	.hs {
		justify-self: end;
		display: inline-flex;
		align-items: center;
		gap: 3px;
		height: 24px;
		padding: 0 8px 0 6px;
		border-radius: 999px;
		background: var(--tint);
		color: var(--ink-t);
		font-size: 12.5px;
		font-weight: 800;
	}
	.hs.zero {
		background: var(--sunk);
		color: var(--ink3);
	}
	.big {
		padding: 18px 18px 14px;
	}
	.main {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.count {
		display: flex;
		align-items: center;
		gap: 1px;
		flex: none;
	}
	.flame {
		color: var(--navy);
		margin-top: -4px;
	}
	.lit .flame :global(svg) {
		transform-origin: 50% 90%;
		animation: flicker 2.4s ease-in-out infinite;
	}
	@keyframes flicker {
		0%,
		100% {
			transform: scale(1) rotate(0deg);
		}
		30% {
			transform: scale(1.06, 0.97) rotate(-2deg);
		}
		60% {
			transform: scale(0.97, 1.04) rotate(1.5deg);
		}
	}
	.big .n {
		font-weight: 400;
		font-size: 58px;
		line-height: 0.9;
		color: var(--navy);
		min-width: 0.6em;
	}
	.best {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 14px;
		padding-top: 12px;
		border-top: 1px dashed var(--line);
	}
	.medal {
		width: 30px;
		height: 30px;
		flex: none;
		border-radius: 10px;
		display: grid;
		place-items: center;
		background: var(--gold-soft);
		color: var(--gold);
	}
	.bl {
		flex: 1;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink2);
	}
	.badge {
		font-size: 12px;
		font-weight: 800;
		padding: 5px 11px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
		white-space: nowrap;
	}
	.badge.record {
		background: var(--gold-soft);
		color: var(--gold-ink);
	}
	.t {
		font-weight: 800;
		font-size: 15px;
	}
	.s {
		font-size: 12.5px;
		color: var(--ink2);
		margin-top: 3px;
		line-height: 1.5;
	}
	.heat-card {
		margin-top: 10px;
		padding: 14px 14px 14px;
		overflow: hidden;
	}
	.fold {
		width: calc(100% - 4px);
		text-align: left;
	}
	/* tombol tampilkan/sembunyikan: pil dengan ikon chart dalam lingkaran dan panah yang berputar */
	.fb {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 32px;
		padding: 0 10px 0 4px;
		border-radius: 999px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: 0 1px 0 rgb(34 56 79 / 0.03), 0 6px 14px -12px rgb(34 56 79 / 0.35);
		font-size: 12px;
		font-weight: 700;
		color: var(--ink2);
		transition:
			background 0.25s var(--ease),
			color 0.25s var(--ease);
	}
	.fi {
		width: 24px;
		height: 24px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.fc {
		display: grid;
		color: var(--ink3);
		rotate: 90deg;
		transition: rotate 0.3s var(--ease);
	}
	.fb.open .fc {
		rotate: -90deg;
	}
	.fold:hover .fb {
		color: var(--ink);
	}
	.fold:focus {
		outline: none;
	}
	.fold:focus-visible .fb {
		box-shadow: 0 0 0 2px var(--line-strong);
	}
</style>
