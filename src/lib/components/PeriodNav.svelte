<script lang="ts">
	import { fly } from 'svelte/transition';
	import Icon from './Icon.svelte';
	import DatePicker from './DatePicker.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import type { Span } from '#lib/periods.ts';

	/**
	 * Pemilih waktu di kepala kartu: panah mundur, judul periode di tengah, panah maju.
	 * Ketuk judul untuk membuka DatePicker sesuai satuan periodenya (`span`, lihat periods.ts):
	 * blok 7/14 hari dipilih lewat kalender tanggal, heatmap 6 bulan lewat grid bulan, bulan lewat grid bulan.
	 * Maju berhenti di periode yang memuat hari ini (offset 0). Chip "Sekarang" muncul saat melihat masa lalu.
	 */
	type Tone = 'navy' | 'coral' | 'gold' | 'plum' | 'teal';
	let {
		offset = $bindable(0),
		label,
		sub = '',
		today,
		span,
		tone = 'navy'
	}: {
		offset?: number;
		label: string;
		sub?: string;
		today: Date;
		span: Span;
		tone?: Tone;
	} = $props();

	// arah animasi judul: maju geser dari kanan, mundur dari kiri
	let dir = $state(1);
	let prev = offset;
	$effect.pre(() => {
		dir = offset >= prev ? 1 : -1;
		prev = offset;
	});

	const isMonth = $derived(span.kind === 'month');
	const unitPrev = $derived(isMonth ? tr('Bulan sebelumnya', 'Previous month') : tr('Periode sebelumnya', 'Previous period'));
	const unitNext = $derived(isMonth ? tr('Bulan berikutnya', 'Next month') : tr('Periode berikutnya', 'Next period'));
	let open = $state(false);
</script>

<div class="pn t-{tone}">
	<button class="nv press" aria-label={unitPrev} onclick={() => (offset -= 1)}><Icon name="back" size={15} /></button>
	<div class="mid">
		<button class="lb press" aria-haspopup="dialog" onclick={() => (open = true)}>
			<span class="ic"><Icon name="calendar" size={14} /></span>
			<span class="lw">
				{#key label}<span class="lt" in:fly={{ x: 14 * dir, duration: 260 }}>{label}</span>{/key}
			</span>
			<span class="dd"><Icon name="chevron" size={11} stroke={2.6} /></span>
		</button>
		{#if sub || offset < 0}
			<span class="sb">
				{#if sub}<span class="st">{sub}</span>{/if}
				{#if offset < 0}<button class="now press" onclick={() => (offset = 0)}>{tr('Sekarang', 'Now')}</button>{/if}
			</span>
		{/if}
	</div>
	<button class="nv press" aria-label={unitNext} disabled={offset >= 0} onclick={() => (offset += 1)}><Icon name="chevron" size={15} /></button>
</div>

<DatePicker
	bind:open
	title={isMonth ? tr('Pilih bulan', 'Pick a month') : span.kind === 'months' ? tr('Pilih periode', 'Pick a period') : tr('Pilih rentang', 'Pick a range')}
	{span}
	{today}
	{offset}
	{tone}
	onpick={(o) => (offset = o)}
/>

<style>
	.t-navy {
		--tn: var(--navy);
		--tn-soft: var(--navy-soft);
		--tn-ink: var(--navy);
	}
	.t-coral {
		--tn: var(--coral);
		--tn-soft: var(--coral-soft);
		--tn-ink: var(--coral-ink);
	}
	.t-gold {
		--tn: var(--gold);
		--tn-soft: var(--gold-soft);
		--tn-ink: var(--gold-ink);
	}
	.t-plum {
		--tn: var(--plum);
		--tn-soft: var(--plum-soft);
		--tn-ink: var(--plum-ink);
	}
	.t-teal {
		--tn: var(--teal);
		--tn-soft: var(--teal-soft);
		--tn-ink: var(--teal-ink);
	}
	/* bilah selebar kartu: panah di kedua sisi, judul di tengah */
	.pn {
		flex: 1;
		width: 100%;
		display: grid;
		grid-template-columns: 34px minmax(0, 1fr) 34px;
		align-items: center;
		gap: 8px;
	}
	.nv {
		width: 34px;
		height: 34px;
		display: grid;
		place-items: center;
		border-radius: 11px;
		background: var(--sunk);
		color: var(--ink2);
		transition:
			background 0.2s var(--ease),
			color 0.2s var(--ease),
			opacity 0.2s var(--ease);
	}
	.nv:not(:disabled):hover {
		background: var(--tn-soft);
		color: var(--tn-ink);
	}
	.nv:disabled {
		opacity: 0.3;
	}
	.mid {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		min-width: 0;
	}
	.lb {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		max-width: 100%;
		padding: 4px 10px;
		border-radius: 10px;
		color: var(--ink);
		transition: background 0.2s var(--ease);
	}
	.lb:hover {
		background: var(--sunk);
	}
	.ic {
		display: grid;
		color: var(--tn-ink);
	}
	.dd {
		display: grid;
		color: var(--ink3);
		rotate: 90deg;
	}
	.lw {
		display: grid;
		overflow: hidden;
	}
	.lt {
		grid-area: 1 / 1;
		font-family: var(--f-disp);
		font-size: 16px;
		font-weight: 500;
		line-height: 1.2;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.sb {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		max-width: 100%;
		min-height: 20px;
	}
	.st {
		font-size: 11px;
		font-weight: 700;
		color: var(--ink3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.now {
		flex: none;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--tn-soft);
		color: var(--tn-ink);
		font-size: 10.5px;
		font-weight: 800;
		animation: pop 0.25s var(--ease);
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.85);
		}
	}

</style>
