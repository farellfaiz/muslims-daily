<script lang="ts">
	/**
	 * Gambar kecil untuk pilihan tampilan baca Al-Qur'an (Lainnya > Tampilan).
	 * Scroll: kartu surat dengan kartus, pil nomor ayat, baris Arab dan terjemahan yang bisa digulir.
	 * Mushaf: lembar berbingkai emas dengan baris rata penuh dan medali nomor halaman di garis bawah.
	 * Warnanya dari token tema, jadi ikut terang/gelap. `on`: ubin terpilih (isi bergerak sedikit).
	 */
	let { view, on = false }: { view: 'gulir' | 'mushaf'; on?: boolean } = $props();
	const uid = $props.id();
	const STAR = 'M0 -4.2L1.2 -2.9L3 -3L2.9 -1.2L4.2 0L2.9 1.2L3 3L1.2 2.9L0 4.2L-1.2 2.9L-3 3L-2.9 1.2L-4.2 0L-2.9 -1.2L-3 -3L-1.2 -2.9Z';
</script>

<svg viewBox="0 0 96 72" class:on aria-hidden="true">
	{#if view === 'gulir'}
		<defs>
			<clipPath id="{uid}-c"><rect x="14" y="4" width="68" height="64" rx="8" /></clipPath>
			<linearGradient id="{uid}-f" x1="0" y1="0" x2="0" y2="1">
				<stop offset=".7" stop-color="#fff" />
				<stop offset="1" stop-color="#000" />
			</linearGradient>
			<mask id="{uid}-m"><rect x="0" y="0" width="96" height="72" fill="url(#{uid}-f)" /></mask>
		</defs>
		<rect x="14" y="4" width="68" height="64" rx="8" class="card" />
		<g clip-path="url(#{uid}-c)" mask="url(#{uid}-m)">
			<g class="scroll">
				<path d="M28 10H68C71 10 72 13 74 15C72 17 71 20 68 20H28C25 20 24 17 22 15C24 13 25 10 28 10Z" class="cart" />
				<rect x="38" y="13.5" width="20" height="3" rx="1.5" class="ink" />
				{#each [26, 46, 66] as y (y)}
					<rect x="20" y={y} width="10" height="4.5" rx="2.25" class="pill" />
					<rect x="38" y={y + 7} width="38" height="3" rx="1.5" class="ink" />
					<rect x="46" y={y + 12} width="30" height="3" rx="1.5" class="ink" />
					<rect x="20" y={y + 17.5} width="44" height="2" rx="1" class="soft" />
				{/each}
			</g>
		</g>
		<rect x="78.5" y="12" width="1.6" height="16" rx=".8" class="bar" />
	{:else}
		<g class="under"><rect x="17" y="6" width="62" height="62" rx="5" class="leaf2" /></g>
		<g class="page">
			<rect x="17" y="4" width="62" height="64" rx="5" class="leaf" />
			<rect x="21" y="8" width="54" height="55" rx="3" class="frame" />
			<rect x="23" y="10" width="50" height="51" rx="2" class="inner" />
			{#each [[21, 8], [75, 8], [21, 63], [75, 63]] as [x, y] (`${x}-${y}`)}
				<path d={STAR} transform="translate({x} {y}) scale(.55)" class="corner" />
			{/each}
			<path d="M31 13H65C67.5 13 68.5 15 70 17C68.5 19 67.5 21 65 21H31C28.5 21 27.5 19 26 17C27.5 15 28.5 13 31 13Z" class="cart" />
			<rect x="40" y="16" width="16" height="2.6" rx="1.3" class="ink" />
			{#each [25, 30.5, 36, 41.5, 47, 52.5] as y, i (y)}
				<rect x={i === 5 ? 34 : 27} y={y} width={i === 5 ? 28 : 42} height="2.6" rx="1.3" class="ink" />
			{/each}
			{#each [[52, 26.3], [36, 37.3], [58, 48.3]] as [x, y] (x)}
				<circle cx={x} cy={y} r="1.9" class="end" />
			{/each}
			<path d={STAR} transform="translate(48 63) scale(.95)" class="pno" />
		</g>
	{/if}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.card {
		fill: var(--card);
		stroke: var(--line-strong);
	}
	.cart {
		fill: var(--navy-soft);
		stroke: color-mix(in srgb, var(--navy) 40%, transparent);
		stroke-width: 0.8;
	}
	.ink {
		fill: color-mix(in srgb, var(--ink) 55%, transparent);
	}
	.soft {
		fill: color-mix(in srgb, var(--ink2) 30%, transparent);
	}
	.pill {
		fill: var(--sunk);
		stroke: color-mix(in srgb, var(--navy) 35%, transparent);
		stroke-width: 0.6;
	}
	.bar {
		fill: color-mix(in srgb, var(--navy) 45%, transparent);
	}
	/* mushaf: krem kertas di luar bingkai, putih di dalam garis biru */
	.leaf {
		fill: #fffcf6;
		stroke: var(--line-strong);
	}
	.leaf2 {
		fill: #efe6d6;
	}
	.frame {
		fill: none;
		stroke: #c7a96a;
		stroke-width: 0.9;
	}
	.inner {
		fill: #fff;
		stroke: rgba(51, 80, 111, 0.28);
		stroke-width: 0.6;
	}
	.corner {
		fill: #fffcf6;
		stroke: #c7a96a;
		stroke-width: 1.2;
	}
	.end {
		fill: #fbf0d9;
		stroke: #b07d24;
		stroke-width: 0.7;
	}
	.pno {
		fill: #fff;
		stroke: #c7a96a;
		stroke-width: 0.9;
	}
	:global(:root[data-theme='dark']) .leaf,
	:global(:root[data-theme='dark']) .corner {
		fill: #14202d;
	}
	:global(:root[data-theme='dark']) .inner,
	:global(:root[data-theme='dark']) .pno {
		fill: #182636;
	}
	:global(:root[data-theme='dark']) .leaf2 {
		fill: #22303f;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .leaf,
		:global(:root:not([data-theme='light'])) .corner {
			fill: #14202d;
		}
		:global(:root:not([data-theme='light'])) .inner,
		:global(:root:not([data-theme='light'])) .pno {
			fill: #182636;
		}
		:global(:root:not([data-theme='light'])) .leaf2 {
			fill: #22303f;
		}
	}
	/* terpilih: isi gulir naik sedikit, lembar mushaf terangkat dari tumpukannya (hanya transform) */
	.scroll,
	.page,
	.under {
		transition: transform 0.5s var(--ease);
	}
	.on .scroll {
		transform: translateY(-8px);
	}
	.on .page {
		transform: translate(-2px, -1px) rotate(-1.5deg);
		transform-origin: 48px 68px;
	}
	.on .under {
		transform: translate(2px, 1px) rotate(1.5deg);
		transform-origin: 48px 68px;
	}
</style>
