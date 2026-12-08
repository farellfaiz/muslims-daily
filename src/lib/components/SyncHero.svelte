<script lang="ts">
	import Icon from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';

	/**
	 * Kartu navy di Akun: dua HP dengan pintu lengkung yang sama, titik kecil bolak-balik di
	 * antaranya (data ikut pindah), lalu daftar yang ikut tersimpan.
	 */

	const PERKS = $derived([
		tr('Catatan salat & ibadah', 'Prayer & worship logs'),
		tr('Doa favorit & koleksi', 'Favorite duas & collections'),
		tr('Ayat tersimpan', 'Saved verses'),
		tr('Pengaturan & tampilan', 'Settings & appearance')
	]);
</script>

<section class="hero">
	<svg class="art" viewBox="0 0 260 112" aria-hidden="true">
		{#each [34, 170] as x, i (x)}
			<g transform="translate({x} 10)">
				<rect class="ph" width="56" height="92" rx="13" />
				<rect class="scr" x="5" y="9" width="46" height="74" rx="8" />
				<path class="dr" d="M14 83V48c0-9 6-14 14-18 8 4 14 9 14 18v35z" />
				<circle class="sun" cx={i ? 33 : 24} cy="49" r="4.5" />
				<path class="hill" d="M14 83v-9c8-4 20-4 28-1v10z" />
				<rect class="notch" x="21" y="3.5" width="14" height="2.5" rx="1.25" />
			</g>
		{/each}
		<path class="arc" d="M96 44Q130 8 164 44" />
		<path class="arc" d="M96 72Q130 104 164 72" />
		<circle class="dot a" r="3.4" />
		<circle class="dot b" r="3.4" />
	</svg>
	<ul class="perks">
		{#each PERKS as p (p)}
			<li><span class="tick"><Icon name="check" size={11} stroke={3} /></span>{p}</li>
		{/each}
	</ul>
</section>

<style>
	.hero {
		position: relative;
		padding: 18px 18px 16px;
		border-radius: var(--r-md);
		/* cahaya fajar samar di pojok, senada dengan langit onboarding */
		background:
			radial-gradient(120% 80% at 100% 0%, color-mix(in srgb, var(--peach-sun) 22%, transparent), transparent 60%),
			var(--navy);
		color: var(--on-navy);
		overflow: hidden;
	}
	.art {
		display: block;
		width: 100%;
		max-width: 300px;
		height: auto;
		margin: 0 auto;
	}
	.ph {
		fill: color-mix(in srgb, var(--on-navy) 14%, transparent);
		stroke: color-mix(in srgb, var(--on-navy) 40%, transparent);
		stroke-width: 1.5;
	}
	.scr {
		fill: var(--sky);
	}
	.dr {
		fill: #fdf3ea;
		opacity: 0.55;
	}
	.sun {
		fill: var(--peach-sun);
	}
	.hill {
		fill: #fdf3ea;
	}
	.notch {
		fill: color-mix(in srgb, var(--on-navy) 45%, transparent);
	}
	.arc {
		fill: none;
		stroke: color-mix(in srgb, var(--on-navy) 45%, transparent);
		stroke-width: 1.6;
		stroke-dasharray: 2 5;
		stroke-linecap: round;
	}
	.dot {
		fill: var(--peach-sun);
		offset-rotate: 0deg;
		animation: travel 2.6s var(--ease) infinite;
	}
	.dot.a {
		offset-path: path('M96 44Q130 8 164 44');
	}
	.dot.b {
		offset-path: path('M164 72Q130 104 96 72');
		animation-delay: 1.3s;
	}
	@keyframes travel {
		0% {
			offset-distance: 0%;
			opacity: 0;
		}
		15%,
		85% {
			opacity: 1;
		}
		100% {
			offset-distance: 100%;
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot {
			animation: none;
			offset-distance: 50%;
		}
	}
	.perks {
		list-style: none;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px 12px;
		margin: 14px 0 0;
		padding: 14px 0 0;
		border-top: 1px solid color-mix(in srgb, var(--on-navy) 16%, transparent);
	}
	.perks li {
		display: flex;
		align-items: flex-start;
		gap: 7px;
		font-size: 12.5px;
		line-height: 1.35;
		font-weight: 600;
	}
	.tick {
		flex: none;
		width: 17px;
		height: 17px;
		margin-top: -0.5px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--peach-sun);
		color: #22384f;
	}
</style>
