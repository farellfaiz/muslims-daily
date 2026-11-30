<script lang="ts">
	import type { ThemeMode } from '#lib/state/app.svelte.ts';

	/**
	 * Gambar kecil untuk pilihan tema: jendela pintu lengkung seperti hero Beranda. Terang = langit siang
	 * dengan matahari, Gelap = langit malam dengan bulan sabit, Device = separuh siang separuh malam.
	 * Warnanya tetap (bukan token tema) supaya tiap ubin selalu memperlihatkan temanya sendiri.
	 */
	let { mode }: { mode: ThemeMode } = $props();
	const uid = $props.id();
	const ARCH = 'M16 66V34C16 20 28 11 40 5C52 11 64 20 64 34V66Z';
</script>

<svg viewBox="0 0 80 66" aria-hidden="true">
	<defs>
		<linearGradient id="{uid}-day" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#a9cbea" />
			<stop offset="1" stop-color="#e3eef8" />
		</linearGradient>
		<linearGradient id="{uid}-night" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#0d1824" />
			<stop offset="1" stop-color="#27425e" />
		</linearGradient>
		<clipPath id="{uid}-arch"><path d={ARCH} /></clipPath>
		<clipPath id="{uid}-left"><rect x="0" y="0" width="40" height="66" /></clipPath>
		<clipPath id="{uid}-right"><rect x="40" y="0" width="40" height="66" /></clipPath>
	</defs>

	{#snippet day(sx = 47)}
		<rect width="80" height="66" fill="url(#{uid}-day)" />
		<circle cx={sx} cy="30" r="6" fill="#eda07d" />
		<circle cx={sx} cy="30" r="10" fill="#eda07d" opacity=".18" />
		<path d="M10 66V52C24 44 44 42 70 50V66Z" fill="#fdf3ea" />
	{/snippet}
	{#snippet night()}
		<rect width="80" height="66" fill="url(#{uid}-night)" />
		<circle cx="27" cy="20" r=".9" fill="#e9eef4" />
		<circle cx="52" cy="16" r=".7" fill="#e9eef4" opacity=".8" />
		<circle cx="57" cy="34" r=".8" fill="#e9eef4" opacity=".7" />
		<circle cx="23" cy="38" r=".6" fill="#e9eef4" opacity=".6" />
		<path d="M44 23a8 8 0 1 0 6 12a6.5 6.5 0 1 1-6-12Z" fill="#f3e3c4" />
		<path d="M10 66V52C24 44 44 42 70 50V66Z" fill="#172535" />
	{/snippet}

	<g clip-path="url(#{uid}-arch)">
		{#if mode === 'light'}
			{@render day()}
		{:else if mode === 'dark'}
			{@render night()}
		{:else}
			<g clip-path="url(#{uid}-left)">{@render day(29)}</g>
			<g clip-path="url(#{uid}-right)">{@render night()}</g>
			<line x1="40" y1="0" x2="40" y2="66" stroke="#fff" stroke-opacity=".5" stroke-width=".8" />
		{/if}
	</g>
	<path d={ARCH} fill="none" stroke={mode === 'dark' ? '#9dc1e7' : '#33506f'} stroke-width="3" stroke-linejoin="round" />
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
