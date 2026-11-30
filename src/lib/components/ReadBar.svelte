<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import Icon from './Icon.svelte';
	import ReadOpts from './ReadOpts.svelte';
	import { tr } from '#lib/i18n.svelte.ts';

	/**
	 * Bilah atas layar baca: kembali, Latin, Terjemahan, Per kata, dan ukuran huruf Arab.
	 * Pilihan disimpan bersama (md:reading), jadi sama di Dzikir dan Al-Qur'an.
	 * `options={false}`: hanya tombol kembali, bila pilihan diletakkan di tempat lain (bilah lengket surat).
	 */
	let { fallback = '/', options = true }: { fallback?: string; options?: boolean } = $props();

	// Kembali ke halaman sebelumnya bila datang dari dalam aplikasi; bila dibuka langsung, ke `fallback`.
	let cameFromApp = $state(false);
	afterNavigate(({ from }) => (cameFromApp = !!from));
	const back = () => (cameFromApp ? history.back() : goto(fallback));
</script>

<div class="bar">
	<button class="back press" aria-label={tr('Kembali', 'Back')} onclick={back}><Icon name="back" /></button>
	{#if options}<ReadOpts />{/if}
</div>

<style>
	.bar {
		display: flex;
		align-items: center;
		gap: 8px;
		padding-top: 18px;
	}
	.back {
		width: 40px;
		height: 40px;
		flex: none;
		border-radius: 14px;
		display: grid;
		place-items: center;
		background: var(--card);
		box-shadow: var(--shadow);
		border: 1px solid var(--line);
	}
</style>
