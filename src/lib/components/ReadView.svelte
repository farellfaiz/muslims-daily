<script lang="ts">
	import Icon from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { reading } from '#lib/state/app.svelte.ts';

	/**
	 * Tampilan baca Al-Qur'an: Gulir (per surat) atau Mushaf (satu layar = satu halaman Madinah). Disimpan di
	 * md:reading; halaman pemakai yang memindahkan pengguna ke tampilan yang dipilih (`onpick`).
	 */
	let { onpick }: { onpick: (v: 'gulir' | 'mushaf') => void } = $props();
	const view = $derived(reading.value.view);
	function pick(v: 'gulir' | 'mushaf') {
		if (v === view) return;
		reading.value = { ...reading.value, view: v };
		onpick(v);
	}
</script>

<div class="vm" role="radiogroup" aria-label={tr('Tampilan baca', 'Reading view')} style:--x={view === 'mushaf' ? 1 : 0}>
	<span class="knob" aria-hidden="true"></span>
	<button role="radio" aria-checked={view === 'gulir'} onclick={() => pick('gulir')}><Icon name="list" size={16} />{tr('Gulir', 'Scroll')}</button>
	<button role="radio" aria-checked={view === 'mushaf'} onclick={() => pick('mushaf')}><Icon name="book" size={16} />Mushaf</button>
</div>

<style>
	.vm {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		padding: 3px;
		border-radius: 13px;
		background: var(--sunk);
	}
	/* alas tombol terpilih bergeser (transform, GPU), bukan berpindah warna latar */
	.knob {
		position: absolute;
		top: 3px;
		bottom: 3px;
		left: 3px;
		width: calc(50% - 5px);
		border-radius: 10px;
		background: var(--card);
		box-shadow: 0 2px 8px -4px var(--frame-shadow);
		transform: translateX(calc(var(--x) * (100% + 4px)));
		transition: transform 0.3s var(--ease);
	}
	button {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 34px;
		border-radius: 10px;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--ink2);
		transition: color 0.25s var(--ease);
	}
	button[aria-checked='true'] {
		color: var(--navy);
	}
</style>
