<script lang="ts">
	import Icon from './Icon.svelte';
	import { KOLEKSI_ICONS, type KoleksiIcon } from '#lib/koleksi.ts';
	import { tr } from '#lib/i18n.svelte.ts';

	/** Pilihan ikon koleksi: grid kotak berwarna, yang dipilih diberi cincin dan sedikit membesar. */
	let { value = $bindable('dua') }: { value?: KoleksiIcon } = $props();
	const NAMES: Record<KoleksiIcon, [string, string]> = {
		dua: ['Doa', 'Dua'],
		heart: ['Hati', 'Heart'],
		star: ['Bintang', 'Star'],
		moon: ['Bulan', 'Moon'],
		sun: ['Matahari', 'Sun'],
		home: ['Rumah', 'Home'],
		book: ['Kitab', 'Book'],
		mosque: ['Masjid', 'Mosque'],
		beads: ['Tasbih', 'Prayer beads'],
		compass: ['Safar', 'Travel'],
		hand: ['Sedekah', 'Charity'],
		sunrise: ['Pagi', 'Morning']
	};
</script>

<div class="pick" role="radiogroup" aria-label={tr('Ikon koleksi', 'Collection icon')}>
	{#each KOLEKSI_ICONS as it (it.key)}
		<button
			type="button"
			class="ic tn-{it.tone} press"
			role="radio"
			aria-checked={value === it.key}
			aria-label={tr(...NAMES[it.key])}
			onclick={() => (value = it.key)}
		>
			<Icon name={it.key} size={19} />
		</button>
	{/each}
</div>

<style>
	.pick {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 8px;
	}
	.ic {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 14px;
		background: var(--tint);
		color: var(--ink-t);
		transition:
			transform 0.2s var(--ease),
			box-shadow 0.2s var(--ease);
	}
	.ic[aria-checked='true'] {
		transform: scale(1.06);
		box-shadow:
			0 0 0 2px var(--card),
			0 0 0 4px var(--ink-t);
	}
</style>
