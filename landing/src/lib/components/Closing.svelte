<script lang="ts">
	import { APP_URL } from '#lib/config.ts';
	import { launch } from '#lib/launch.ts';
	import { prayerName, tr } from '#lib/i18n.svelte.ts';
	import { live } from '#lib/live.svelte.ts';
	import { reveal } from '#lib/scroll.ts';
	import { countdown, FIELD_STARS, SKY, skyGradient, type Phase } from '#lib/sky.ts';
	import Icon from './Icon.svelte';

	/*
		Penutup di bawah langit yang sama dengan hero: warnanya ikut waktu salat pengunjung saat ini,
		matahari (atau bulan saat Isya) di posisinya, dan bukit krem yang menyambung ke footer.
		Sebelum jam pengunjung diketahui (prerender), tampil langit Dhuha seperti pintu di hero.
	*/
	const phase = $derived<Phase>(live.phase ?? 'dhuha');
	const night = $derived(phase === 'isya');
	/** Posisi matahari/bulan per fase: [kiri %, atas %], menjauhi teks di tengah. */
	const ORB: Record<Phase, [number, number]> = {
		subuh: [10, 70],
		dhuha: [10, 26],
		dzuhur: [86, 14],
		ashar: [88, 30],
		maghrib: [90, 66],
		isya: [88, 18]
	};
</script>

<section class="sec closing" class:light={SKY[phase].light} aria-labelledby="close-h">
	<div class="skies" aria-hidden="true">
		{#each Object.keys(SKY) as p (p)}
			<div class="sky" class:on={p === phase} style:background={skyGradient(p as Phase)}></div>
		{/each}
	</div>
	<div class="stars" style:--o={SKY[phase].stars} aria-hidden="true">
		{#each FIELD_STARS as bg, i (i)}<i style:background-image={bg} style:animation-delay="{i * -1.5}s"></i>{/each}
	</div>
	<span class="orb" class:moon={night} style:--x="{ORB[phase][0]}%" style:--y="{ORB[phase][1]}%" aria-hidden="true"></span>
	<svg class="hill" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true">
		<path d="M0 160V118C260 46 640 10 1010 8C1200 6 1350 26 1440 46V160Z" />
	</svg>
	<div class="wrap inner rv" use:reveal>
		<img src="/icons/icon-192.png" alt="" width="84" height="84" />
		<h2 class="h2" id="close-h">{tr('Mulai dari salat berikutnya', 'Start with your next prayer')}</h2>
		<p class="sub">{tr('Untuk kamu yang sedang belajar istiqamah.', 'For anyone learning to stay consistent.')}</p>
		<p class="live" aria-live="off">
			{#if live.next && live.now}
				<span class="pulse" aria-hidden="true"></span>
				{tr('Menuju', 'Until')} {prayerName(live.next.key)}
				<b class="num">{countdown(+live.next.at - +live.now)}</b>
				<span class="where">{live.place.name}</span>
			{:else}
				<!-- memuat: bentuk pil yang sama, isinya berkilau sampai jam pengunjung siap -->
				<span class="pulse" aria-hidden="true"></span>
				<span role="status">{tr('Memuat jadwal', 'Loading times')}<span class="ld" aria-hidden="true"><i></i><i></i><i></i></span></span>
				<span class="shimmer sk-n" aria-hidden="true"></span>
			{/if}
		</p>
		<div class="cta">
			<a class="btn primary" href={APP_URL} use:launch>{tr('Buka aplikasi', 'Open app')} <Icon name="arrow" size={18} /></a>
			<a class="btn ghost" href="#install">{tr('Cara install', 'How to install')}</a>
		</div>
	</div>
</section>

<style>
	.closing {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		text-align: center;
		padding-bottom: clamp(150px, 17vw, 240px);
	}
	/* ---------- langit hidup ---------- */
	.skies,
	.sky,
	.stars,
	.stars i {
		position: absolute;
		inset: 0;
	}
	.skies {
		z-index: -2;
	}
	.sky {
		opacity: 0;
		transition: opacity 1.4s var(--ease);
	}
	.sky.on {
		opacity: 1;
	}
	.stars {
		z-index: -1;
		bottom: 30%;
		opacity: var(--o);
		transition: opacity 1.4s;
	}
	.stars i {
		background-repeat: no-repeat;
		animation: twinkle 4.5s ease-in-out infinite;
	}
	@keyframes twinkle {
		50% {
			opacity: 0.35;
		}
	}
	.orb {
		position: absolute;
		z-index: -1;
		left: var(--x);
		top: var(--y);
		width: clamp(56px, 6vw, 88px);
		aspect-ratio: 1;
		border-radius: 50%;
		translate: -50% -50%;
		background: var(--peach-sun);
		box-shadow:
			0 0 0 clamp(12px, 1.4vw, 20px) rgba(237, 160, 125, 0.22),
			0 0 90px 30px rgba(237, 160, 125, 0.28);
		transition:
			left 1.4s var(--ease),
			top 1.4s var(--ease);
	}
	/* Bulan sabit saat Isya: bulatan krem dipotong bayangan warna langit. */
	.orb.moon {
		width: clamp(40px, 4.4vw, 64px);
		background: transparent;
		box-shadow:
			inset clamp(-16px, -1.6vw, -10px) clamp(5px, 0.6vw, 8px) 0 0 #f4e7c8,
			0 0 70px 8px rgba(244, 231, 200, 0.16);
	}
	.hill {
		position: absolute;
		z-index: -1;
		left: 0;
		right: 0;
		bottom: -1px;
		width: 100%;
		height: clamp(90px, 12vw, 170px);
		fill: var(--paper);
	}
	/* Langit gelap (Subuh, Maghrib, Isya): teks terang. */
	.light .h2 {
		color: #fff;
	}
	.light .sub {
		color: rgba(255, 255, 255, 0.82);
	}
	/* Tombol navy tenggelam di langit gelap: jadi putih, tombol kedua jadi garis tipis. */
	.light :global(.btn.primary) {
		background: #fff;
		color: #22384f;
	}
	.light :global(.btn.ghost) {
		background: rgba(255, 255, 255, 0.12);
		color: #fff;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
	}
	.inner {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	img {
		border-radius: 22px;
		box-shadow: var(--shadow-lg);
		margin-bottom: 28px;
	}
	.h2 {
		max-width: 760px;
	}
	@media (prefers-reduced-motion: reduce) {
		.stars i {
			animation: none;
		}
	}
	.sub {
		margin: 14px 0 0;
		font-size: 16px;
		color: #4a5b6d;
	}
	.h2 {
		color: #22384f;
		transition: color 0.6s;
	}
	.live {
		display: inline-flex;
		align-items: center;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		margin: 22px 0 0;
		padding: 10px 18px;
		border-radius: 999px;
		background: var(--card);
		box-shadow: var(--shadow);
		font-size: 14.5px;
		font-weight: 700;
		color: var(--ink2);
	}
	.live b {
		color: var(--ink);
		font-size: 16px;
	}
	.sk-n {
		width: 74px;
		height: 16px;
	}
	.where {
		padding-left: 8px;
		border-left: 1px solid var(--line-strong);
		font-weight: 600;
	}
	.pulse {
		position: relative;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--peach);
	}
	/* Lingkaran terpisah: transform dan opacity jalan di GPU, box-shadow tidak. */
	.pulse::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: var(--peach);
		animation: pulse 2s ease-out infinite;
	}
	@keyframes pulse {
		from {
			opacity: 0.35;
		}
		to {
			opacity: 0;
			transform: scale(2.4);
		}
	}
	.cta {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 10px;
		margin-top: 30px;
	}
</style>
