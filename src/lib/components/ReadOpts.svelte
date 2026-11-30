<script lang="ts">
	import { tr } from '#lib/i18n.svelte.ts';
	import { AR_SIZE, clampArSize, reading } from '#lib/state/app.svelte.ts';

	/** Pilihan tampilan bacaan: Latin, Terjemahan, Per kata, dan ukuran huruf Arab (disimpan di md:reading). */
	const opt = $derived(reading.value);
	const toggle = (k: 'lat' | 'tr' | 'wbw') => (reading.value = { ...opt, [k]: !opt[k] });
	const resize = (dir: number) => (reading.value = { ...opt, size: clampArSize(opt.size + dir * AR_SIZE.step) });
</script>

<div class="opts" role="group" aria-label={tr('Pilihan tampilan bacaan', 'Reading display options')}>
	<button class="opt" aria-pressed={opt.lat} onclick={() => toggle('lat')}>Latin</button>
	<button class="opt" aria-pressed={opt.tr} onclick={() => toggle('tr')}>{tr('Terjemahan', 'Translation')}</button>
	<button class="opt" aria-pressed={opt.wbw} onclick={() => toggle('wbw')}>{tr('Per kata', 'Word by word')}</button>
	<span class="fs">
		<button aria-label={tr('Perkecil huruf Arab', 'Smaller Arabic text')} onclick={() => resize(-1)}>A−</button>
		<button aria-label={tr('Perbesar huruf Arab', 'Larger Arabic text')} onclick={() => resize(1)} class="big">A+</button>
	</span>
</div>

<style>
	.opts {
		display: flex;
		align-items: center;
		gap: 5px;
		flex: 1;
		min-width: 0;
		/* layar sangat sempit (320px): tombol bisa digeser, tidak merusak tata letak */
		overflow-x: auto;
		scrollbar-width: none;
	}
	.opt {
		height: 30px;
		padding: 0 9px;
		white-space: nowrap;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 700;
		color: var(--ink2);
		border: 1px solid var(--line-strong);
		transition: all 0.25s var(--ease);
	}
	.opt[aria-pressed='true'] {
		background: var(--navy);
		border-color: var(--navy);
		color: var(--on-navy);
	}
	.fs {
		margin-left: auto;
		display: inline-flex;
		gap: 2px;
	}
	.fs button {
		width: 27px;
		height: 30px;
		border-radius: 10px;
		font-weight: 800;
		font-size: 12px;
		color: var(--ink2);
	}
	.fs .big {
		font-size: 14px;
	}
</style>
