<script lang="ts" module>
	import type { SkyPhase } from '#lib/prayer.ts';

	// Langit tiap waktu. Gradien ini bukan hiasan: ia memberi tahu "sekarang waktu apa" tanpa membaca angka.
	export const SKY: Record<SkyPhase, { g: string; stars: number; ink: string }> = {
		subuh: { g: 'linear-gradient(180deg,#34426E 0%,#7F7BA6 52%,#F1B497 100%)', stars: 0.7, ink: '#fff' },
		dhuha: { g: 'linear-gradient(180deg,#A7CAEA 0%,#CFE2F3 55%,#F7E4D6 100%)', stars: 0, ink: '#33506F' },
		dzuhur: { g: 'linear-gradient(180deg,#93BFE8 0%,#C3DBF1 60%,#E2EEF8 100%)', stars: 0, ink: '#33506F' },
		ashar: { g: 'linear-gradient(180deg,#A9C7E3 0%,#E2CDB8 62%,#F3D2B4 100%)', stars: 0, ink: '#33506F' },
		maghrib: { g: 'linear-gradient(180deg,#4E5287 0%,#B87C93 52%,#F2A07C 100%)', stars: 0.35, ink: '#fff' },
		isya: { g: 'linear-gradient(180deg,#17253F 0%,#26395E 60%,#3B5582 100%)', stars: 1, ink: '#fff' }
	};

	// Bintang ditaruh deterministik supaya tidak "lompat" antara prerender dan browser.
	// Ukuran dan tempo berkelip dibuat beragam; sebagian kecil berpendar supaya langit malam lebih hidup.
	const STARS = Array.from({ length: 40 }, (_, i) => ({
		x: (i * 37) % 100,
		y: (i * 53) % 62,
		delay: (i % 7) * 0.45,
		dur: 2.4 + (i % 5) * 0.7,
		size: 1.3 + (i % 4) * 0.55,
		glow: i % 6 === 0,
		o: 0.55 + (i % 5) / 10
	}));
	// Bintang silang empat sudut yang muncul dan berputar pelan bergantian.
	const SPARKS = [
		{ x: 14, y: 20, delay: 0 },
		{ x: 72, y: 10, delay: 1.1 },
		{ x: 88, y: 38, delay: 2.2 },
		{ x: 34, y: 44, delay: 3.3 },
		{ x: 57, y: 27, delay: 4.4 }
	];

	// Busur kuadratik di koordinat SVG 360x200 (direntang mengikuti lebar jendela).
	// jarak busur dari atas jendela; dinaikkan supaya ruang di atas puncak dan di atas bukit seimbang
	const ARC_TOP = 32;
	// titik kendali tidak terlalu tinggi supaya busurnya landai, bukan setengah lingkaran
	const [X0, X1, CX, CY, Y0] = [22, 338, 180, 14, 192];
	const PAD = 0.04; // ujung busur sedikit ke dalam supaya titik tidak terpotong bingkai
	function arcPoint(f: number): [number, number] {
		const t = PAD + (1 - 2 * PAD) * Math.min(1, Math.max(0, f));
		const u = 1 - t;
		return [u * u * X0 + 2 * u * t * CX + t * t * X1, u * u * Y0 + 2 * u * t * CY + t * t * Y0];
	}
</script>

<script lang="ts">
	import { countdown, formatTime, tzLabel } from '#lib/date.ts';
	import { heroArc, nextPrayer, skyPhase, type DayTimes } from '#lib/prayer.ts';
	import { illumination, litPath, moonAge, moonPhase, nextMainPhase, type MoonPhase } from '#lib/moon.ts';
	import Icon from './Icon.svelte';
	import { settings } from '#lib/state/app.svelte.ts';
	import { isEn, prayerName, tr } from '#lib/i18n.svelte.ts';

	// Label busur dari heroArc (prayer.ts) selalu berbahasa Indonesia; diterjemahkan di sini saat tampil.
	const ARC_EN: Record<string, string> = {
		Subuh: 'Fajr',
		Terbit: 'Sunrise',
		Dzuhur: 'Dhuhr',
		Ashar: 'Asr',
		Maghrib: 'Maghrib',
		Isya: 'Isha',
		'Tengah malam': 'Midnight',
		'1/3 akhir': 'Last 1/3'
	};
	const arcLabel = (l: string) => (isEn() ? (ARC_EN[l] ?? l) : l);

	let {
		now,
		yesterday,
		today,
		tomorrow
	}: { now: Date | null; yesterday: DayTimes | null; today: DayTimes | null; tomorrow: DayTimes | null } = $props();

	const ready = $derived(!!(now && yesterday && today && tomorrow));
	// Matahari/bulan baru boleh bergeser halus setelah tampil di posisinya. Saat hero pertama tampil (atau
	// kembali ke Beranda) ia langsung memudar di tempatnya, bukan meluncur dari posisi awal.
	let settled = $state(false);
	$effect(() => {
		if (!ready || settled) return;
		let id = requestAnimationFrame(() => (id = requestAnimationFrame(() => (settled = true))));
		return () => cancelAnimationFrame(id);
	});
	const arc = $derived(ready ? heroArc(now!, yesterday!, today!, tomorrow!, settings.value.imsak) : null);
	const frac = (d: Date) => (arc ? (+d - +arc.start) / (+arc.end - +arc.start) : 0.5);

	const points = $derived(arc ? arc.points.map((p) => ({ ...p, pt: arcPoint(frac(p.at)) })) : []);

	// Malam: ruas busur sepertiga malam terakhir disorot (disampling jadi garis halus).
	const highlight = $derived.by(() => {
		if (!arc?.lastThird) return '';
		const a = frac(arc.lastThird.from);
		const b = frac(arc.lastThird.to);
		return Array.from({ length: 25 }, (_, i) => arcPoint(a + ((b - a) * i) / 24).join(',')).join(' ');
	});

	const phase = $derived(now && today ? skyPhase(now, today) : 'dzuhur');
	const isNight = $derived(arc?.mode === 'night');
	// tour: buka kartu fase bulan selama langkah "Fase bulan", juga saat siang
	let tourMoon = $state(false);
	// siang hari selama langkah itu: langit sementara dibuat malam dengan bulan di busur, supaya kartunya masuk akal
	const preview = $derived(tourMoon && !isNight);
	const nightView = $derived(isNight || preview);
	const sky = $derived(SKY[preview ? 'isya' : phase]);
	const body = $derived(arcPoint(preview ? 0.36 : now && arc ? frac(now) : 0.5));
	// bentuk bulan mengikuti fase sebenarnya; dihitung ulang per jam, bukan per detik
	const hourStr = $derived(now ? `${now.toDateString()} ${now.getHours()}` : '');
	const age = $derived(hourStr && now ? moonAge(now) : 0);
	const lit = $derived(litPath(age, 20, 20, 15));
	const dark = $derived(1 - illumination(age));
	const miniLit = $derived(litPath(age, 12, 12, 9));

	const PHASE: Record<MoonPhase, [string, string]> = {
		baru: ['Bulan baru', 'New moon'],
		'sabit-awal': ['Sabit awal', 'Waxing crescent'],
		'separuh-awal': ['Separuh awal', 'First quarter'],
		'cembung-awal': ['Cembung awal', 'Waxing gibbous'],
		purnama: ['Purnama', 'Full moon'],
		'cembung-akhir': ['Cembung akhir', 'Waning gibbous'],
		'separuh-akhir': ['Separuh akhir', 'Last quarter'],
		'sabit-akhir': ['Sabit akhir', 'Waning crescent']
	};
	const phaseName = (k: MoonPhase) => tr(...PHASE[k]);
	const nextPh = $derived(nextMainPhase(age));
	// "3 hari lagi" atau "besok" (fase berikutnya selalu minimal sehari lagi)
	const inDays = (d: number) => {
		const n = Math.round(d);
		return n <= 1 ? tr('besok', 'tomorrow') : tr(`${n} hari lagi`, `in ${n} days`);
	};
	const nextLabel = $derived(`${phaseName(nextPh.phase)} ${inDays(nextPh.days)}`);
	// untuk bilah info: nilai ringkas di atas ("8 hari" / "Besok"), keterangan di bawah ("ke bulan baru")
	const nextValue = $derived(Math.round(nextPh.days) <= 1 ? tr('Besok', 'Tomorrow') : tr(`${Math.round(nextPh.days)} hari`, `${Math.round(nextPh.days)} days`));
	const nextCaption = $derived(tr(`ke ${phaseName(nextPh.phase).toLowerCase()}`, `to ${phaseName(nextPh.phase).toLowerCase()}`));

	// kartu detail bulan: muncul saat bulan atau chip diketuk, tertutup sendiri setelah beberapa detik
	let moonOpen = $state(false);
	$effect(() => {
		const on = (e: Event) => (e as CustomEvent).detail === 'bulan' && (tourMoon = true);
		const off = (e: Event) => (e as CustomEvent).detail === 'bulan' && (tourMoon = false);
		addEventListener('tour:open', on);
		addEventListener('tour:close', off);
		return () => {
			removeEventListener('tour:open', on);
			removeEventListener('tour:close', off);
		};
	});
	// animasi tutup kartu fase bulan: memudar sambil naik sedikit dan mengecil, kebalikan dari animasi bukanya
	const mcOut = (_node: Element) => ({
		duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200,
		css: (t: number) => `opacity: ${t}; transform: translateX(-50%) translateY(${(1 - t) * -6}px) scale(${0.96 + 0.04 * t})`
	});
	let moonTimer: ReturnType<typeof setTimeout> | undefined;
	const toggleMoon = () => {
		moonOpen = !moonOpen;
		clearTimeout(moonTimer);
		if (moonOpen) moonTimer = setTimeout(() => (moonOpen = false), 6000);
	};
	$effect(() => () => clearTimeout(moonTimer));

	const next = $derived(ready ? nextPrayer(now!, today!, tomorrow!) : null);
	const tz = $derived(now ? tzLabel(now) : '');
	const inLastThird = $derived(!!(now && arc?.lastThird && now >= arc.lastThird.from && now < arc.lastThird.to));
	// bagian sepertiga malam terakhir yang sudah lewat (0-1), untuk bilah tipis di kolom "Sekarang"
	const thirdDone = $derived(inLastThird && now && arc?.lastThird ? (+now - +arc.lastThird.from) / (+arc.lastThird.to - +arc.lastThird.from) : 0);
</script>

<section class="hero" aria-label={tr('Waktu salat berikutnya', 'Next prayer')} data-tour="hero">
	<!-- bayangan pintu: elemen sendiri di belakang, lihat .shade -->
	<span class="shade" aria-hidden="true"></span>
	<div class="arch">
		<div class="win" class:loading={!ready} style:--sky={sky.g} style:--stars={sky.stars} style:--sky-ink={sky.ink}>
			<div class="stars" class:on={sky.stars > 0} aria-hidden="true">
				{#each STARS as s, i (i)}
					<i
						class:glow={s.glow}
						style:left="{s.x}%"
						style:top="{s.y}%"
						style:width="{s.size}px"
						style:height="{s.size}px"
						style:animation-delay="{s.delay}s"
						style:animation-duration="{s.dur}s"
						style:--o={s.o}
					></i>
				{/each}
				{#each SPARKS as s, i (i)}
					<b style:left="{s.x}%" style:top="{s.y}%" style:animation-delay="{s.delay}s"></b>
				{/each}
			</div>
			<svg class="path" data-tour="langit" style:top="{ARC_TOP}px" viewBox="0 0 360 200" preserveAspectRatio="none" aria-hidden="true">
				<path class="track" d="M{X0} {Y0} Q{CX} {CY} {X1} {Y0}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="3 5" />
				{#if highlight}
					<polyline class="third" points={highlight} />
				{/if}
				{#each preview ? [] : points as p (p.label)}
					{#if p.kind === 'prayer'}
						<circle cx={p.pt[0]} cy={p.pt[1]} r="3.2" fill="currentColor" fill-opacity=".9" />
					{:else}
						<circle cx={p.pt[0]} cy={p.pt[1]} r="3.4" fill="none" stroke="currentColor" stroke-opacity=".85" stroke-width="1.3" />
					{/if}
					<text
						x={p.place === 'right' ? p.pt[0] + 8 : p.pt[0]}
						y={p.place === 'below' ? p.pt[1] + 18 : p.place === 'right' ? p.pt[1] + 3.5 : p.pt[1] - 10}
						text-anchor={p.place === 'right' ? 'start' : 'middle'}
						class:mk={p.kind === 'marker'}
						class:hid={Math.abs(p.pt[0] - body[0]) < 30 && Math.abs(p.pt[1] - body[1]) < 40}>{arcLabel(p.label)}</text
					>
				{/each}
			</svg>
			<div
				class="body"
				class:moon={nightView}
				class:settled
				style:--bx={(body[0] / 360) * 100}
				style:--by="{ARC_TOP + body[1]}px"
				aria-hidden="true"
			>
				{#if nightView && arc}
					<!-- bulan sesuai fase: piringan gelap samar (tetap terlihat saat bulan baru), bagian terang, kawah tipis -->
					<span class="mw">
						<span class="halo"></span>
						<svg viewBox="0 0 40 40">
							<defs><clipPath id="moon-lit"><path d={lit} /></clipPath></defs>
							<circle cx="20" cy="20" r="15" fill="#3a4a6c" fill-opacity={0.5 + 0.25 * dark} />
							<circle cx="20" cy="20" r="15" fill="none" stroke="#f1eee6" stroke-opacity={0.06 + 0.3 * dark} stroke-width="0.8" />
							<path d={lit} fill="#f1eee6" />
							<g clip-path="url(#moon-lit)" fill="#d9d4c6" opacity=".6">
								<circle cx="15.5" cy="16" r="2.4" /><circle cx="24.2" cy="24.5" r="1.7" /><circle cx="21.8" cy="13.2" r="1.1" /><circle cx="13.6" cy="24.4" r="1" />
							</g>
						</svg>
					</span>
				{/if}
			</div>
			<svg class="hill" viewBox="0 0 360 206" preserveAspectRatio="none" aria-hidden="true">
				<path d="M0 206V128C55 62 150 26 240 24C292 23 330 33 360 46V206Z" fill="var(--cream)" />
			</svg>
			<!-- Bukit naik ke kanan seperti ikon; teks rata kanan di bagian bukit yang tinggi. -->
			<div class="txt">
				{#if next && now}
					<div class="now">{tr(`Menuju ${prayerName(next.key)}`, `Until ${prayerName(next.key)}`)}</div>
					<div class="cd num disp" aria-live="off">{countdown(+next.at - +now)}</div>
					<div class="sub">{tr(`Pukul ${formatTime(next.at)} ${tz}`, `At ${formatTime(next.at)} ${tz}`)}</div>
				{:else}
					<!-- memuat: titik memantul + skeleton berkilau seukuran hitung mundur -->
					<div class="now" role="status">{tr('Memuat jadwal', 'Loading times')}<span class="ld" aria-hidden="true"><i></i><i></i><i></i></span></div>
					<div class="cd" aria-hidden="true"><span class="shimmer sk-cd"></span></div>
					<div class="sub" aria-hidden="true"><span class="shimmer sk-sub"></span></div>
				{/if}
			</div>
			<!-- lantai info di tanah krem: nilai di atas, keterangan di bawah, dipisah sekat tipis -->
			{#if !arc}
				<div class="sk-bar shimmer" aria-hidden="true"></div>
			{:else}
				<div class="info">
					{#if arc.mode === 'night'}
						<div class="cell" class:hot={inLastThird}>
							<b>
								{#if inLastThird}
									<!-- bulan sabit dengan bintang kecil: sedang di sepertiga malam terakhir -->
									<svg class="ms" viewBox="0 0 24 24" aria-hidden="true"><path class="cr" d="M14.5 4.2a8 8 0 1 0 5.6 12.3A6.6 6.6 0 0 1 14.5 4.2z" /><path class="sp" d="M18.6 2.8l.55 1.35 1.35.55-1.35.55-.55 1.35-.55-1.35-1.35-.55 1.35-.55z" /></svg>
								{:else}
									<Icon name="star" size={13} />
								{/if}
								{inLastThird ? tr('Sekarang', 'Now') : formatTime(arc.lastThird!.from)}
							</b>
							<span>{tr('1/3 malam akhir', 'Last third')}</span>
							{#if inLastThird}
								<!-- seberapa jauh sepertiga malam terakhir sudah berjalan -->
								<i class="pb" role="progressbar" aria-label={tr('Sepertiga malam terakhir berjalan', 'Last third elapsed')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(thirdDone * 100)}><i style:width="{thirdDone * 100}%"></i></i>
							{/if}
						</div>
						<div class="cell">
							<b class="num">{formatTime(arc.imsak!)}</b>
							<span>{tr('Imsak', 'Imsak')}</span>
						</div>
						<button class="cell tap" aria-expanded={moonOpen} aria-controls="moon-card" aria-label="{nextLabel}. {tr('Info fase bulan', 'Moon phase info')}" onclick={toggleMoon}>
							<b><svg class="mini" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" class="d" /><path d={miniLit} class="l" /></svg>{nextValue}</b>
							<span>{nextCaption}</span>
						</button>
					{:else}
						<div class="cell">
							<b class="num">{formatTime(arc.terbit!)}</b>
							<span>{tr('Terbit', 'Sunrise')}</span>
						</div>
						<div class="cell">
							<b class="num">{formatTime(arc.maghrib!)}</b>
							<span>{tr('Terbenam', 'Sunset')}</span>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</div>

	{#if isNight && arc}
		<!-- area ketuk bulan (bulannya sendiri ada di dalam jendela bermasker, jadi tombolnya di luar) -->
		<button
			class="moon-hit"
			data-tour="bulan"
			style:--x={body[0] / 360}
			style:top="{34 + ARC_TOP + body[1]}px"
			aria-label={tr('Info fase bulan', 'Moon phase info')}
			aria-expanded={moonOpen}
			aria-controls="moon-card"
			onclick={toggleMoon}
		></button>
	{/if}
	<!-- kartu fase bulan: saat malam dibuka dari bulan; tour membukanya kapan saja (siang hari di tengah langit) -->
	{#if (isNight && arc && moonOpen) || tourMoon}
			<div
				class="moon-card"
				id="moon-card"
				role="status"
				data-tour="bulan-card"
				out:mcOut
				style:--x={nightView && arc ? body[0] / 360 : 0.5}
				style:top="{34 + ARC_TOP + (nightView && arc ? body[1] + 30 : 70)}px"
			>
				<svg class="mc-m" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" class="d" /><path d={miniLit} class="l" /></svg>
				<div>
					<b>{phaseName(moonPhase(age))} · {tr(`${Math.round(illumination(age) * 100)}% terang`, `${Math.round(illumination(age) * 100)}% lit`)}</b>
					<span>{tr(`Umur ${Math.round(age)} hari`, `${Math.round(age)} days old`)} · {nextLabel}</span>
				</div>
			</div>
	{/if}

</section>

<style>
	.hero {
		position: relative;
		--ogee: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cpath d='M0 100V45.6C0 28.9 13 20.2 29 13.2C39 8.8 46 5.3 50 0C54 5.3 61 8.8 71 13.2C87 20.2 100 28.9 100 45.6V100Z'/%3E%3C/svg%3E");
	}
	/* Bayangan tipis mengikuti bentuk pintu, bukan kotaknya. Digambar oleh siluet pintu tersendiri di belakang
	   .arch, bukan filter pada .hero: Safari iOS berhenti menggambar filter begitu animasi di dalamnya (bintang,
	   bulan) dikerjakan GPU, sehingga bayangannya hilang sesaat setelah halaman tampil. Siluet ini tanpa isi
	   beranimasi, jadi bayangannya tetap. */
	.shade {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 456px;
		filter: drop-shadow(0 10px 14px rgb(34 56 79 / 0.16)) drop-shadow(0 2px 3px rgb(34 56 79 / 0.08));
		pointer-events: none;
	}
	.shade::before {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--arch);
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
		border-radius: 0 0 26px 26px;
	}
	/* Hero mengambil bentuk ikon aplikasi: pintu lengkung bawang navy, matahari peach, bukit krem. */
	/* pintu ditinggikan 56px untuk lantai info; titik kubah di path diskalakan supaya bentuk kubahnya tetap */
	.arch {
		position: relative;
		height: 456px;
		background: var(--arch);
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
		border-radius: 0 0 26px 26px;
	}
	.win {
		position: absolute;
		inset: 34px 26px 0 26px;
		overflow: hidden;
		container-type: inline-size;
		background: var(--sky);
		color: var(--sky-ink);
		transition: background 1.2s var(--ease);
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
	}
	.stars {
		position: absolute;
		inset: 0;
		opacity: var(--stars);
		transition: opacity 1.2s;
	}
	/* bintang membesar-mengecil sambil berkelip; sebagian berpendar */
	.stars i {
		position: absolute;
		border-radius: 50%;
		background: #fff;
		opacity: var(--o);
		animation: tw 3s ease-in-out infinite;
	}
	.stars i.glow {
		box-shadow: 0 0 6px 1px rgb(255 255 255 / 0.65);
	}
	/* Siang: bintang tidak terlihat, jadi animasinya dijeda. Tanpa ini 40 bintang tetap dihitung ulang
	   main thread di setiap frame selama Beranda terbuka (boros baterai). */
	.stars:not(.on) i,
	.stars:not(.on) b {
		animation-play-state: paused;
	}
	/* bintang silang empat sudut */
	.stars b {
		position: absolute;
		width: 9px;
		height: 9px;
		margin: -4.5px;
		opacity: 0;
		animation: spark 5.5s ease-in-out infinite;
	}
	.stars b::before,
	.stars b::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		border-radius: 2px;
		background: #fff;
		transform: translate(-50%, -50%);
	}
	.stars b::before {
		width: 1.4px;
		height: 9px;
	}
	.stars b::after {
		width: 9px;
		height: 1.4px;
	}
	@keyframes spark {
		0%,
		100% {
			opacity: 0;
			transform: scale(0.3) rotate(0deg);
		}
		45% {
			opacity: 1;
			transform: scale(1) rotate(45deg);
		}
		70% {
			opacity: 0.2;
			transform: scale(0.5) rotate(70deg);
		}
	}
	@keyframes tw {
		0%,
		100% {
			opacity: calc(var(--o) * 0.3);
			transform: scale(0.7);
		}
		50% {
			opacity: var(--o);
			transform: scale(1.2);
		}
	}
	.path {
		position: absolute;
		left: 0;
		right: 0;
		width: 100%;
		height: 200px;
		overflow: visible;
	}
	.path text {
		font-size: 9.5px;
		font-weight: 700;
		fill: currentColor;
		fill-opacity: 0.8;
		font-family: var(--f-body);
	}
	.path text {
		transition: fill-opacity 0.4s;
	}
	.path text.mk {
		font-weight: 600;
		fill-opacity: 0.65;
	}
	.path text.hid {
		fill-opacity: 0;
	}
	.third {
		fill: none;
		stroke: #f2c6a8;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-opacity: 0.9;
	}
	.body {
		position: absolute;
		width: 44px;
		height: 44px;
		margin: -22px 0 0 -22px;
		border-radius: 50%;
		background: var(--peach-sun);
		box-shadow: 0 0 0 12px rgba(237, 160, 125, 0.18);
		/* Posisi lewat translate (dikerjakan GPU), bukan left/top: posisinya diperbarui tiap detik, jadi transisi
		   left/top membuat tata letak dihitung ulang di setiap frame selama Beranda terbuka (patah-patah di iOS).
		   1cqw = 1% lebar .win. */
		left: 0;
		top: 0;
		translate: calc(var(--bx) * 1cqw) var(--by);
		transition: background 1.2s;
		animation: body-in 0.6s var(--ease) both;
	}
	.body.settled {
		transition:
			translate 1.2s var(--ease),
			background 1.2s;
	}
	@keyframes body-in {
		from {
			opacity: 0;
			scale: 0.85;
		}
	}
	.body.moon {
		width: 40px;
		height: 40px;
		margin: -20px 0 0 -20px;
		background: none;
		box-shadow: none;
	}
	/* bulan melayang tipis dan sedikit bergoyang; cahaya di sekelilingnya bernapas pelan */
	.mw {
		position: absolute;
		inset: 0;
		display: grid;
		animation: float 7s ease-in-out infinite;
	}
	.mw svg {
		position: relative;
		width: 100%;
		height: 100%;
	}
	.halo {
		position: absolute;
		inset: -6px;
		border-radius: 50%;
		background: rgb(241 238 230 / 0.12);
		animation: halo 4.5s ease-in-out infinite;
	}
	@keyframes float {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-3px) rotate(2deg);
		}
	}
	@keyframes halo {
		0%,
		100% {
			transform: scale(0.9);
			opacity: 0.6;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}
	.hill {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		width: 100%;
		height: 206px;
	}
	.txt {
		position: absolute;
		right: 20px;
		bottom: 86px;
		text-align: right;
		color: var(--ink);
	}
	.now {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--peach-ink);
	}
	.cd {
		font-weight: 400;
		font-size: 46px;
		line-height: 1;
		margin: 4px 0 3px;
	}
	.sub {
		font-size: 12.5px;
		color: var(--ink2);
		font-weight: 600;
		min-height: 1.2em;
	}
	/* ---------- memuat ---------- */
	/* busur berdenyut pelan, matahari bernapas dengan riak cahaya. Semuanya transform/opacity pada elemen HTML
	   (dikerjakan GPU); animasi garis di dalam SVG (stroke-dashoffset) dikerjakan thread utama, yang saat
	   memuat justru paling sibuk. */
	.loading .path {
		animation: arc-pulse 1.8s ease-in-out infinite;
	}
	@keyframes arc-pulse {
		50% {
			opacity: 0.45;
		}
	}
	.loading .body {
		animation: breathe 2s ease-in-out infinite;
	}
	.loading .body::before,
	.loading .body::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 2px solid rgba(237, 160, 125, 0.55);
		animation: ripple 2s ease-out infinite;
	}
	.loading .body::after {
		animation-delay: 1s;
	}
	@keyframes breathe {
		50% {
			transform: scale(0.9);
		}
	}
	@keyframes ripple {
		from {
			transform: scale(1);
			opacity: 0.9;
		}
		to {
			transform: scale(2.6);
			opacity: 0;
		}
	}
	.ld {
		display: inline-flex;
		gap: 3px;
		margin-left: 5px;
		vertical-align: middle;
	}
	.ld i {
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: currentColor;
		animation: hop 1.1s ease-in-out infinite;
	}
	.ld i:nth-child(2) {
		animation-delay: 0.15s;
	}
	.ld i:nth-child(3) {
		animation-delay: 0.3s;
	}
	@keyframes hop {
		0%,
		60%,
		100% {
			transform: translateY(0);
			opacity: 0.45;
		}
		30% {
			transform: translateY(-4px);
			opacity: 1;
		}
	}
	.sk-cd {
		width: 196px;
		height: 40px;
		border-radius: 14px;
		--sunk: color-mix(in srgb, var(--ink) 9%, transparent);
	}
	.sk-sub {
		width: 112px;
		height: 11px;
		--sunk: color-mix(in srgb, var(--ink) 8%, transparent);
	}
	/* ---------- lantai info di tanah krem ---------- */
	.sk-bar {
		position: absolute;
		left: 14px;
		right: 14px;
		bottom: 12px;
		height: 42px;
		border-radius: 12px;
		--sunk: color-mix(in srgb, var(--ink) 7%, transparent);
	}
	/* garis tipis dengan permata kecil di tengah memisahkan hitung mundur dari info */
	.info {
		position: absolute;
		left: 12px;
		right: 12px;
		bottom: 9px;
		display: flex;
		align-items: stretch;
		padding-top: 9px;
		color: var(--ink);
	}
	.info::before {
		content: '';
		position: absolute;
		top: 0;
		left: 8%;
		right: 8%;
		height: 1px;
		background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--ink) 14%, transparent) 20%, color-mix(in srgb, var(--ink) 14%, transparent) 80%, transparent);
	}
	.info::after {
		content: '';
		position: absolute;
		top: -3px;
		left: 50%;
		width: 6px;
		height: 6px;
		margin-left: -3px;
		rotate: 45deg;
		background: var(--cream);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--peach) 70%, transparent);
	}
	.cell {
		position: relative;
		flex: 1;
		min-width: 0;
		border-radius: 12px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		padding: 8px 6px;
		text-align: center;
	}
	/* sekat pendek di antara kolom, tidak setinggi penuh supaya ringan */
	.cell + .cell::before {
		content: '';
		position: absolute;
		left: 0;
		top: 22%;
		bottom: 22%;
		width: 1px;
		background: color-mix(in srgb, var(--ink) 12%, transparent);
	}
	.cell.hot + .cell::before {
		opacity: 0;
	}
	.cell b {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 13.5px;
		font-weight: 800;
		color: var(--ink);
		white-space: nowrap;
	}
	.cell span {
		max-width: 100%;
		font-size: 11px;
		font-weight: 600;
		color: var(--ink3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cell :global(svg) {
		color: var(--peach);
	}
	/* sepertiga malam terakhir sedang berjalan: biru malam lembut, senada langit Isya */
	.cell.hot {
		gap: 3px;
		background: var(--navy-soft);
		animation: hot-in 0.5s var(--ease) both;
	}
	.cell.hot b {
		color: var(--navy);
	}
	.cell.hot span {
		color: color-mix(in srgb, var(--navy) 72%, transparent);
	}
	@keyframes hot-in {
		from {
			opacity: 0;
			transform: scale(0.96);
		}
	}
	.ms {
		width: 15px;
		height: 15px;
		flex: none;
	}
	.cell .ms {
		color: var(--navy-2);
	}
	.ms .cr {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linejoin: round;
	}
	.ms .sp {
		fill: currentColor;
		transform-origin: 18.6px 4.7px;
		animation: sp 3.2s ease-in-out infinite;
	}
	@keyframes sp {
		50% {
			opacity: 0.35;
			transform: scale(0.7);
		}
	}
	/* bilah tipis: bagian sepertiga malam yang sudah lewat */
	.pb {
		display: block;
		width: 62%;
		height: 3px;
		margin-top: 2px;
		border-radius: 2px;
		overflow: hidden;
		background: color-mix(in srgb, var(--navy) 14%, transparent);
	}
	.pb i {
		display: block;
		height: 100%;
		border-radius: 2px;
		background: var(--navy-2);
		transition: width 1s linear;
	}
	.cell.tap {
		transition: background 0.2s var(--ease);
	}
	.cell.tap:hover,
	.cell.tap[aria-expanded='true'] {
		background: color-mix(in srgb, var(--ink) 6%, transparent);
	}
	/* ikon bulan mini mengikuti fase malam ini */
	.mini,
	.mc-m {
		width: 15px;
		height: 15px;
		flex: none;
	}
	.mini .d,
	.mc-m .d {
		fill: var(--line);
	}
	.mini .l,
	.mc-m .l {
		fill: var(--ink2);
	}
	.moon-hit {
		position: absolute;
		left: calc(26px + (100% - 52px) * var(--x));
		width: 52px;
		height: 52px;
		margin: -26px 0 0 -26px;
		border-radius: 50%;
	}
	.moon-hit:focus-visible {
		outline: 2px solid rgb(255 255 255 / 0.6);
	}
	/* kartu detail: mengikuti posisi bulan, dijepit supaya tidak keluar dari hero */
	.moon-card {
		position: absolute;
		z-index: 2;
		left: clamp(132px, calc(26px + (100% - 52px) * var(--x)), calc(100% - 132px));
		width: min(256px, calc(100% - 24px));
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		border-radius: 14px;
		background: var(--card);
		box-shadow: var(--shadow);
		animation: mc-in 0.25s var(--ease);
	}
	.mc-m {
		width: 30px;
		height: 30px;
	}
	.moon-card b {
		display: block;
		font-size: 12.5px;
		font-weight: 800;
		color: var(--ink);
	}
	.moon-card span {
		display: block;
		margin-top: 2px;
		font-size: 11.5px;
		font-weight: 600;
		color: var(--ink2);
	}
	@keyframes mc-in {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(-6px) scale(0.96);
		}
	}
</style>
