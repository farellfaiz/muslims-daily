<script lang="ts" module>
	// Busur kuadratik di koordinat 360x200, sama dengan hero aplikasinya.
	const [X0, X1, CX, CY, Y0] = [22, 338, 180, -30, 192];
	const PAD = 0.04;
	function arcPoint(f: number): [number, number] {
		const t = PAD + (1 - 2 * PAD) * Math.min(1, Math.max(0, f));
		const u = 1 - t;
		return [u * u * X0 + 2 * u * t * CX + t * t * X1, u * u * Y0 + 2 * u * t * CY + t * t * Y0];
	}
</script>

<script lang="ts">
	import { arcLabel, prayerName, tr } from '#lib/i18n.svelte.ts';
	import { live } from '#lib/live.svelte.ts';
	import { countdown, DOOR_STARS, formatTime, PHASES, SKY, skyGradient } from '#lib/sky.ts';

	/*
		Pintu lengkung bawang dari ikon aplikasinya, dengan langit yang hidup:
		warna, matahari atau bulan, dan hitung mundur mengikuti jam sungguhan di kota pengunjung.
		Saat digulir, Journey memperbesar pintu ini, memudarkan `inner`, dan memunculkan `dawn` (langit Subuh).
	*/
	let {
		el = $bindable(),
		inner = $bindable(),
		dawn = $bindable()
	}: { el?: HTMLElement; inner?: HTMLElement; dawn?: HTMLElement } = $props();

	const phase = $derived(live.phase ?? 'dhuha');
	const arc = $derived(live.arc);
	const frac = (d: Date) => (arc ? (+d - +arc.start) / (+arc.end - +arc.start) : 0.5);
	const points = $derived(arc ? arc.points.map((p) => ({ ...p, pt: arcPoint(frac(p.at)) })) : []);
	const body = $derived(arcPoint(live.minute && arc ? frac(new Date(live.minute * 60000)) : 0.5));
	const isNight = $derived(arc?.mode === 'night');
	const highlight = $derived.by(() => {
		if (!arc?.lastThird) return '';
		const a = frac(arc.lastThird.from);
		const b = frac(arc.lastThird.to);
		return Array.from({ length: 25 }, (_, i) => arcPoint(a + ((b - a) * i) / 24).join(',')).join(' ');
	});
	const ink = $derived(SKY[phase].light ? '#fff' : '#33506F');
	const tz = $derived(live.place.tz);
	// Jam pengunjung baru diketahui setelah halaman hidup di browser; sebelum itu tampil skeleton.
	const ready = $derived(!!(live.next && live.now));
</script>

<div class="door" bind:this={el}>
	<div class="win" class:loading={!ready} style:color={ink}>
		{#each PHASES as p (p)}
			<div class="sky" class:on={p === phase} style:background={skyGradient(p)}></div>
		{/each}
		<div class="stars" class:off={!SKY[phase].stars} style:opacity={SKY[phase].stars} aria-hidden="true">
			{#each DOOR_STARS as bg, i (i)}
				<i style:background-image={bg} style:animation-delay="{i}s"></i>
			{/each}
		</div>
		<div class="inner" bind:this={inner}>
			<svg class="path" viewBox="0 0 360 200" aria-hidden="true">
				<path class="track" d="M{X0} {Y0} Q{CX} {CY} {X1} {Y0}" fill="none" stroke="currentColor" stroke-opacity=".38" stroke-width="1.2" stroke-dasharray="3 5" />
				{#if highlight}
					<polyline class="third" points={highlight} />
				{/if}
				{#each points as p (p.label)}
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
				class:moon={isNight}
				style:left="{(body[0] / 360) * 100}%"
				style:top="calc(var(--arc-top) + {body[1] * 0.27778}cqw)"
				aria-hidden="true"
			></div>
			<svg class="hill" viewBox="0 0 360 150" preserveAspectRatio="none" aria-hidden="true">
				<path d="M0 150V128C55 62 150 26 240 24C292 23 330 33 360 46V150Z" />
			</svg>
			<div class="txt" aria-live="off">
				{#if ready && live.next && live.now}
					<div class="now">{tr(`Menuju ${prayerName(live.next.key)}`, `Until ${prayerName(live.next.key)}`)}</div>
					<div class="cd disp num">{countdown(+live.next.at - +live.now)}</div>
					<div class="sub">
						{tr('Pukul', 'At')} {tr(formatTime(live.next.at, tz), formatTime(live.next.at, tz).replace('.', ':'))} {live.place.zone} · {live.place.name}
					</div>
				{:else}
					<!-- memuat: titik memantul + skeleton berkilau seukuran hitung mundur, seperti di aplikasinya -->
					<div class="now" role="status">{tr('Memuat jadwal', 'Loading times')}<span class="ld" aria-hidden="true"><i></i><i></i><i></i></span></div>
					<div class="cd" aria-hidden="true"><span class="shimmer sk-cd"></span></div>
					<div class="sub" aria-hidden="true"><span class="shimmer sk-sub"></span></div>
				{/if}
			</div>
		</div>
		<div class="sky dawn" bind:this={dawn} style:background={skyGradient('subuh')}></div>
	</div>
</div>

<style>
	.door {
		--ogee: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cpath d='M0 100V52C0 33 13 23 29 15C39 10 46 6 50 0C54 6 61 10 71 15C87 23 100 33 100 52V100Z'/%3E%3C/svg%3E");
		position: relative;
		height: 100%;
		aspect-ratio: 0.88;
		transform-origin: 50% 80%;
	}
	/* Bingkai di-mask sendiri, supaya jendela yang isinya beranimasi tidak kena dua mask bertumpuk. */
	.door::before {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--arch);
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
	}
	.win {
		--arc-top: 16cqh;
		position: absolute;
		inset: 8.5% 7% 0 7%;
		overflow: hidden;
		container-type: size;
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
		transition: color 1.2s;
	}
	.sky {
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity 1.4s var(--ease);
	}
	.sky.on {
		opacity: 1;
	}
	.sky.dawn {
		opacity: 0;
		transition: none;
		will-change: opacity;
	}
	.stars {
		position: absolute;
		inset: 0;
		transition:
			opacity 1.4s,
			visibility 0s;
	}
	.stars.off {
		visibility: hidden;
		transition:
			opacity 1.4s,
			visibility 0s 1.4s;
	}
	.stars i {
		position: absolute;
		inset: 0;
		background-size: 100% 100%;
		will-change: opacity;
		animation: tw 3s ease-in-out infinite;
	}
	/* Bintang berhenti saat tidak terlihat: siang hari, atau pintu sudah dilewati. */
	.stars.off i,
	.door:global(.idle) .stars i {
		will-change: auto;
		animation: none;
	}
	@keyframes tw {
		50% {
			opacity: 0.25;
		}
	}
	.inner {
		position: absolute;
		inset: 0;
		will-change: opacity;
	}
	.path {
		position: absolute;
		left: 0;
		top: var(--arc-top);
		width: 100%;
		height: auto;
		aspect-ratio: 360 / 200;
		overflow: visible;
	}
	.path text {
		font-size: 9.5px;
		font-weight: 700;
		fill: currentColor;
		fill-opacity: 0.85;
		font-family: var(--f-body);
		transition: fill-opacity 0.4s;
	}
	.path text.mk {
		font-weight: 600;
		fill-opacity: 0.7;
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
		width: 13cqw;
		height: 13cqw;
		margin: -6.5cqw 0 0 -6.5cqw;
		border-radius: 50%;
		background: var(--peach-sun);
		box-shadow: 0 0 0 3.6cqw rgba(237, 160, 125, 0.18);
		transition:
			left 1.2s var(--ease),
			top 1.2s var(--ease);
	}
	.body.moon {
		width: 9cqw;
		height: 9cqw;
		margin: -4.5cqw 0 0 -4.5cqw;
		background: #f1eee6;
		box-shadow:
			0 0 0 3cqw rgba(241, 238, 230, 0.12),
			inset -2cqw -0.9cqw 0 #d9d4c6;
	}
	.hill {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		width: 100%;
		height: 38cqh;
		fill: var(--cream);
	}
	.txt {
		position: absolute;
		right: 6cqw;
		bottom: 5.5cqh;
		text-align: right;
		color: var(--ink);
	}
	.now {
		font-size: clamp(10px, 3.3cqw, 15px);
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--peach-ink);
	}
	.cd {
		font-weight: 400;
		font-size: clamp(34px, 13.4cqw, 84px);
		line-height: 1;
		margin: 1.2cqw 0 1cqw;
	}
	.sub {
		font-size: clamp(11.5px, 3.6cqw, 16px);
		color: var(--ink2);
		font-weight: 600;
		min-height: 1.2em;
	}
	/* ---------- memuat ---------- */
	.sk-cd {
		width: clamp(150px, 54cqw, 330px);
		height: clamp(30px, 11cqw, 70px);
		border-radius: 14px;
		--sunk: color-mix(in srgb, var(--ink) 9%, transparent);
	}
	.sk-sub {
		width: clamp(90px, 32cqw, 200px);
		height: 0.8em;
		--sunk: color-mix(in srgb, var(--ink) 8%, transparent);
	}
	/* garis busur mengalir pelan, matahari bernapas dengan riak cahaya */
	.loading .track {
		animation: march 0.9s linear infinite;
	}
	@keyframes march {
		to {
			stroke-dashoffset: -16;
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
</style>
