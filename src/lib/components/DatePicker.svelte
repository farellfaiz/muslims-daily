<script lang="ts">
	import { untrack } from 'svelte';
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import { dateKey, dateFormat, formatMonthYear } from '#lib/date.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';
	import type { Span } from '#lib/periods.ts';

	/**
	 * Date picker di lembar bawah, satu komponen untuk semua satuan waktu (lihat periods.ts).
	 * Pilihan tidak langsung dipakai: ketuk tanggal/bulan/pintasan → rentangnya disorot dan labelnya muncul
	 * di kaki lembar, lalu tombol di kaki menerapkan. Judul bulan bisa diketuk untuk lompat ke bulan lain,
	 * judul tahun untuk lompat ke tahun lain, jadi tidak perlu menekan panah berulang kali.
	 */
	type Tone = 'navy' | 'coral' | 'gold' | 'plum' | 'teal';
	type Mark = 'full' | 'part' | 'none' | 'ud' | null;
	let {
		open = $bindable(false),
		title,
		span,
		today,
		offset,
		onpick,
		tone = 'navy',
		cta,
		minDate,
		mark,
		noteAt
	}: {
		open?: boolean;
		title: string;
		span: Span;
		today: Date;
		offset: number;
		onpick: (o: number) => void;
		tone?: Tone;
		cta?: string;
		minDate?: Date;
		/** tanda kecil di bawah tanggal, mis. jumlah salat tercatat */
		mark?: (d: Date) => Mark;
		/** keterangan tambahan di kaki untuk pilihan saat ini, mis. "3/5 salat" */
		noteAt?: (o: number) => string;
	} = $props();

	const todayKey = $derived(dateKey(today));
	const minKey = $derived(minDate ? dateKey(minDate) : '');
	const minYear = $derived(minDate ? minDate.getFullYear() : today.getFullYear() - 9);
	const baseLevel = $derived<'days' | 'months'>(span.kind === 'month' || span.kind === 'months' ? 'months' : 'days');

	let sel = $state(0);
	let level = $state<'days' | 'months' | 'years'>('days');
	let view = $state(new Date()); // tanggal 1 bulan yang tampil (level days) / tahun yang tampil (level months)

	const focus = (o: number) => {
		const end = span.rangeAt(o)[1];
		const ref = end > today ? today : end;
		view = new Date(ref.getFullYear(), ref.getMonth(), 1);
	};
	// tiap lembar dibuka: mulai dari periode yang sedang dilihat
	$effect.pre(() => {
		if (!open) return;
		untrack(() => {
			sel = offset;
			level = baseLevel;
			focus(offset);
		});
	});

	const range = $derived(span.rangeAt(sel));
	const rk = $derived([dateKey(range[0]), dateKey(range[1])] as const);
	// ujung yang ditandai tegas: hari terakhir rentang, tidak melewati hari ini
	const endKey = $derived(rk[1] > todayKey ? todayKey : rk[1]);
	const pickTo = (o: number) => {
		sel = Math.min(0, o);
	};
	const pickChip = (o: number) => {
		pickTo(o);
		focus(o);
		level = baseLevel;
	};
	const apply = () => {
		onpick(sel);
		open = false;
	};

	// ---------- level days ----------
	const WD = $derived(Array.from({ length: 7 }, (_, i) => dateFormat(locale(), { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))));
	const cells = $derived.by(() => {
		const lead = (view.getDay() + 6) % 7;
		const n = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
		return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))] as (Date | null)[];
	});
	const off = (k: string) => k > todayKey || (!!minKey && k < minKey);

	// ---------- level months ----------
	const monthNames = $derived(Array.from({ length: 12 }, (_, i) => dateFormat(locale(), { month: 'short' }).format(new Date(2024, i, 1)).replace('.', '')));
	const mFirst = (m: number) => new Date(view.getFullYear(), m, 1);
	const mLast = (m: number) => new Date(view.getFullYear(), m + 1, 0);
	const mOff = (m: number) => dateKey(mFirst(m)) > todayKey || (!!minKey && dateKey(mLast(m)) < minKey);
	const tapMonth = (m: number) => {
		if (baseLevel === 'months') {
			const last = mLast(m);
			pickTo(span.toOffset(last > today ? today : last));
		} else {
			view = mFirst(m);
			level = 'days';
		}
	};

	// ---------- level years ----------
	const years = $derived(Array.from({ length: today.getFullYear() - minYear + 1 }, (_, i) => minYear + i));

	// ---------- kepala: panah + judul yang bisa diketuk ----------
	const head = $derived(level === 'days' ? cap(formatMonthYear(view, locale())) : level === 'months' ? String(view.getFullYear()) : tr('Pilih tahun', 'Pick a year'));
	const canPrev = $derived(
		level === 'days'
			? !minDate || new Date(view.getFullYear(), view.getMonth(), 0) >= new Date(minDate.getFullYear(), minDate.getMonth(), 1)
			: view.getFullYear() > minYear
	);
	const canNext = $derived(level === 'days' ? view < new Date(today.getFullYear(), today.getMonth(), 1) : view.getFullYear() < today.getFullYear());
	const shift = (n: number) => (view = level === 'days' ? new Date(view.getFullYear(), view.getMonth() + n, 1) : new Date(view.getFullYear() + n, 0, 1));
	const up = () => (level = level === 'days' ? 'months' : 'years');
	function cap(s: string) {
		return s.charAt(0).toUpperCase() + s.slice(1);
	}
</script>

<Sheet bind:open {title}>
	<div class="dp t-{tone}">
		{#if span.chips.length}
			<div class="chips">
				{#each span.chips as c (c.o)}
					<button class="chip press" class:on={sel === c.o} onclick={() => pickChip(c.o)}>{c.label}</button>
				{/each}
			</div>
		{/if}

		<div class="hd">
			{#if level !== 'years'}
				<button class="nv press" aria-label={level === 'days' ? tr('Bulan sebelumnya', 'Previous month') : tr('Tahun sebelumnya', 'Previous year')} disabled={!canPrev} onclick={() => shift(-1)}><Icon name="back" size={15} /></button>
			{:else}<span class="nv-sp"></span>{/if}
			<button class="ht press" disabled={level === 'years'} aria-label={tr('Ganti bulan atau tahun', 'Change month or year')} onclick={up}>
				{head}{#if level !== 'years'}<span class="hc"><Icon name="chevron" size={12} stroke={2.4} /></span>{/if}
			</button>
			{#if level !== 'years'}
				<button class="nv press" aria-label={level === 'days' ? tr('Bulan berikutnya', 'Next month') : tr('Tahun berikutnya', 'Next year')} disabled={!canNext} onclick={() => shift(1)}><Icon name="chevron" size={15} /></button>
			{:else}<span class="nv-sp"></span>{/if}
		</div>

		{#if level === 'days'}
			<div class="days">
				{#each WD as w, i (i)}<span class="wd">{w}</span>{/each}
				{#each cells as d, i (i)}
					{#if d}
						{@const k = dateKey(d)}
						{@const inR = k >= rk[0] && k <= rk[1] && k <= todayKey}
						{@const m = mark && k <= todayKey ? mark(d) : null}
						<button
							class="dy num"
							class:in={inR && span.kind !== 'day'}
							class:a={inR && (k === rk[0] || d.getDay() === 1 || d.getDate() === 1)}
							class:b={inR && (k === endKey || d.getDay() === 0)}
							class:end={k === endKey}
							class:cur={k === todayKey}
							disabled={off(k)}
							aria-pressed={inR}
							onclick={() => pickTo(span.toOffset(d))}
						>
							{d.getDate()}
							{#if m}<i class="mk {m}"></i>{/if}
						</button>
					{:else}
						<span></span>
					{/if}
				{/each}
			</div>
			{#if mark}
				<div class="lg">
					<span><i class="mk full"></i>{tr('Lengkap', 'Complete')}</span>
					<span><i class="mk part"></i>{tr('Sebagian', 'Partly')}</span>
					<span><i class="mk none"></i>{tr('Kosong', 'Empty')}</span>
				</div>
			{/if}
		{:else if level === 'months'}
			<div class="months">
				{#each monthNames as name, m (m)}
					{@const a = dateKey(mFirst(m))}
					{@const z = dateKey(mLast(m))}
					{@const inR = baseLevel === 'months' && a <= endKey && z >= rk[0]}
					{@const isEnd = endKey >= a && endKey <= z}
					{@const band = inR && span.kind === 'months'}
					<button
						class="mo press"
						class:in={band}
						class:a={band && (m % 4 === 0 || a <= rk[0])}
						class:b={band && (m % 4 === 3 || isEnd)}
						class:end={baseLevel === 'months' ? isEnd : false}
						class:here={baseLevel === 'days' && isEnd}
						class:cur={todayKey >= a && todayKey <= z}
						disabled={mOff(m)}
						onclick={() => tapMonth(m)}>{name}</button
					>
				{/each}
			</div>
		{:else}
			<div class="years">
				{#each years as y (y)}
					<button
						class="mo press"
						class:cur={y === today.getFullYear()}
						class:here={y === view.getFullYear()}
						onclick={() => ((view = new Date(y, 0, 1)), (level = 'months'))}>{y}</button
					>
				{/each}
			</div>
		{/if}

		<div class="ft">
			<span class="fl">
				<b>{span.labelAt(sel)}</b>
				{#if noteAt}<small>{noteAt(sel)}</small>{/if}
			</span>
			<button class="go press" onclick={apply}>{cta ?? tr('Lihat', 'Show')}</button>
		</div>
	</div>
</Sheet>

<style>
	.t-navy {
		--tn: var(--navy);
		--tn-soft: var(--navy-soft);
		--tn-ink: var(--navy);
		--tn-on: var(--on-navy);
	}
	.t-coral {
		--tn: var(--coral);
		--tn-soft: var(--coral-soft);
		--tn-ink: var(--coral-ink);
		--tn-on: #fff;
	}
	.t-gold {
		--tn: var(--gold);
		--tn-soft: var(--gold-soft);
		--tn-ink: var(--gold-ink);
		--tn-on: #fff;
	}
	.t-plum {
		--tn: var(--plum);
		--tn-soft: var(--plum-soft);
		--tn-ink: var(--plum-ink);
		--tn-on: #fff;
	}
	.t-teal {
		--tn: var(--teal);
		--tn-soft: var(--teal-soft);
		--tn-ink: var(--teal-ink);
		--tn-on: #fff;
	}
	.dp {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding-bottom: 4px;
	}
	/* pintasan */
	.chips {
		display: flex;
		gap: 6px;
		overflow-x: auto;
		scrollbar-width: none;
		margin: 0 -2px;
		padding: 0 2px;
	}
	.chip {
		flex: none;
		height: 32px;
		padding: 0 13px;
		border-radius: 999px;
		background: var(--card);
		border: 1px solid var(--line-strong);
		font-size: 12px;
		font-weight: 700;
		color: var(--ink2);
		white-space: nowrap;
		transition:
			background 0.2s var(--ease),
			color 0.2s var(--ease),
			border-color 0.2s var(--ease);
	}
	.chip.on {
		background: var(--tn);
		border-color: var(--tn);
		color: var(--tn-on);
	}
	/* kepala */
	.hd {
		display: grid;
		grid-template-columns: 34px minmax(0, 1fr) 34px;
		align-items: center;
		gap: 8px;
	}
	.nv,
	.nv-sp {
		width: 34px;
		height: 34px;
	}
	.nv {
		display: grid;
		place-items: center;
		border-radius: 11px;
		background: var(--sunk);
		color: var(--ink2);
	}
	.nv:disabled {
		opacity: 0.3;
	}
	.ht {
		justify-self: center;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border-radius: 10px;
		font-family: var(--f-disp);
		font-size: 18px;
		font-weight: 500;
		color: var(--ink);
	}
	.ht:not(:disabled):hover {
		background: var(--sunk);
	}
	.hc {
		display: grid;
		color: var(--tn-ink);
		rotate: 90deg;
	}
	/* kalender tanggal */
	.days {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		row-gap: 4px;
	}
	.wd {
		padding-bottom: 2px;
		text-align: center;
		font-size: 11px;
		font-weight: 700;
		color: var(--ink3);
	}
	.dy {
		position: relative;
		height: 42px;
		display: grid;
		place-items: center;
		align-content: center;
		gap: 3px;
		border-radius: 12px;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink);
		transition:
			background 0.2s var(--ease),
			color 0.2s var(--ease);
	}
	.dy:not(:disabled):not(.in):not(.end):hover {
		background: var(--sunk);
	}
	.dy.in {
		background: var(--tn-soft);
		color: var(--tn-ink);
		border-radius: 0;
	}
	.dy.in.a {
		border-top-left-radius: 12px;
		border-bottom-left-radius: 12px;
	}
	.dy.in.b {
		border-top-right-radius: 12px;
		border-bottom-right-radius: 12px;
	}
	.dy.end {
		background: var(--tn);
		color: var(--tn-on);
		border-radius: 12px;
	}
	/* ujung pita: pita lembut tetap menyambung di belakang, kotak tegas di atasnya */
	.dy.in.end,
	.mo.in.end {
		isolation: isolate;
		background: var(--tn-soft);
	}
	.dy.in.end {
		border-radius: 0 12px 12px 0;
	}
	.dy.in.end.a {
		border-radius: 12px;
	}
	.dy.in.end::before,
	.mo.in.end::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: 12px;
		background: var(--tn);
	}
	.dy.cur:not(.end) {
		box-shadow: inset 0 0 0 1.5px var(--tn);
	}
	.dy:disabled {
		opacity: 0.28;
	}
	/* tanda jumlah salat */
	.mk {
		display: block;
		width: 14px;
		height: 3px;
		border-radius: 2px;
		background: var(--line-strong);
	}
	.mk.full {
		background: var(--tn);
	}
	.mk.part {
		background: color-mix(in srgb, var(--tn) 40%, transparent);
	}
	.mk.ud {
		background: var(--plum);
	}
	.dy.end .mk {
		background: var(--tn-on);
		opacity: 0.85;
	}
	.dy.end .mk.none {
		opacity: 0.35;
	}
	.lg {
		display: flex;
		justify-content: center;
		gap: 14px;
		font-size: 11px;
		font-weight: 600;
		color: var(--ink2);
	}
	.lg span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	/* grid bulan / tahun */
	.months,
	.years {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		row-gap: 8px;
	}
	.years {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		column-gap: 8px;
	}
	.mo {
		height: 48px;
		border-radius: 14px;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink);
		transition:
			background 0.2s var(--ease),
			color 0.2s var(--ease);
	}
	.mo:not(:disabled):not(.in):not(.end):hover {
		background: var(--sunk);
	}
	.mo.in {
		background: var(--tn-soft);
		color: var(--tn-ink);
		border-radius: 0;
	}
	.mo.in.a {
		border-top-left-radius: 14px;
		border-bottom-left-radius: 14px;
	}
	.mo.in.b {
		border-top-right-radius: 14px;
		border-bottom-right-radius: 14px;
	}
	.mo.end {
		background: var(--tn);
		color: var(--tn-on);
		border-radius: 14px;
	}
	.mo.in.end {
		position: relative;
		border-radius: 0 14px 14px 0;
	}
	.mo.in.end.a {
		border-radius: 14px;
	}
	.mo.in.end::before {
		border-radius: 14px;
	}
	.mo.here {
		background: var(--tn-soft);
		color: var(--tn-ink);
	}
	.mo.cur:not(.end) {
		box-shadow: inset 0 0 0 1.5px var(--tn);
	}
	.mo:disabled {
		opacity: 0.28;
	}
	/* kaki: pilihan saat ini + tombol terapkan */
	.ft {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
	}
	.fl {
		flex: 1;
		min-width: 0;
		display: grid;
		line-height: 1.3;
	}
	.fl b {
		font-size: 14px;
		font-weight: 700;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.fl small {
		font-size: 12px;
		color: var(--ink2);
	}
	.go {
		flex: none;
		height: 42px;
		padding: 0 20px;
		border-radius: 14px;
		background: var(--tn);
		color: var(--tn-on);
		font-size: 13.5px;
		font-weight: 800;
	}
</style>
