<script lang="ts">
	import { fly } from 'svelte/transition';
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import { addDays, dateKey, formatMonthYear } from '#lib/date.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';

	/**
	 * Pemilih waktu di kepala kartu Tracker: panah mundur, judul periode di tengah, panah maju.
	 * Ketuk judul untuk membuka date picker di lembar bawah:
	 *  - mode "month": grid 12 bulan per tahun, offset = selisih bulan dari bulan ini;
	 *  - mode "day": kalender tanggal, rentang yang sedang dilihat disorot, offset dihitung lewat `toOffset`.
	 * Maju berhenti di periode yang memuat hari ini (offset 0). Chip "Sekarang" muncul saat melihat masa lalu.
	 */
	type Tone = 'navy' | 'coral' | 'gold' | 'plum' | 'teal';
	let {
		offset = $bindable(0),
		label,
		sub = '',
		today,
		mode = 'day',
		range,
		toOffset,
		tone = 'navy'
	}: {
		offset?: number;
		label: string;
		sub?: string;
		today: Date;
		mode?: 'day' | 'month';
		/** rentang hari yang sedang dilihat (mode day), untuk disorot di kalender */
		range?: [Date, Date];
		/** tanggal yang diketuk → offset periode yang memuatnya (mode day) */
		toOffset?: (d: Date) => number;
		tone?: Tone;
	} = $props();

	// arah animasi judul: maju geser dari kanan, mundur dari kiri
	let dir = $state(1);
	let prev = offset;
	$effect.pre(() => {
		dir = offset >= prev ? 1 : -1;
		prev = offset;
	});

	const unitPrev = $derived(mode === 'month' ? tr('Bulan sebelumnya', 'Previous month') : tr('Periode sebelumnya', 'Previous period'));
	const unitNext = $derived(mode === 'month' ? tr('Bulan berikutnya', 'Next month') : tr('Periode berikutnya', 'Next period'));

	// ---------- date picker ----------
	let open = $state(false);
	const todayKey = $derived(dateKey(today));
	// bulan yang tampil di picker (mode day) / tahun (mode month)
	let view = $state(new Date());
	const openPicker = () => {
		const ref = mode === 'month' ? new Date(today.getFullYear(), today.getMonth() + offset, 1) : (range?.[1] ?? today);
		view = new Date(ref.getFullYear(), ref.getMonth(), 1);
		open = true;
	};
	const choose = (o: number) => {
		offset = Math.min(0, o);
		open = false;
	};

	// mode month
	const viewYear = $derived(view.getFullYear());
	const shownMonth = $derived(new Date(today.getFullYear(), today.getMonth() + offset, 1));
	const monthShort = $derived(Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale(), { month: 'short' }).format(new Date(2024, i, 1)).replace('.', '')));
	const monthOffset = (y: number, m: number) => (y - today.getFullYear()) * 12 + (m - today.getMonth());

	// mode day
	const WD = $derived(Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))));
	const cells = $derived.by(() => {
		const lead = (view.getDay() + 6) % 7;
		const n = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
		return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))] as (Date | null)[];
	});
	const rk = $derived(range ? [dateKey(range[0]), dateKey(range[1])] : null);
	const atNowMonth = $derived(view.getFullYear() === today.getFullYear() && view.getMonth() === today.getMonth());
	const shift = (n: number) => (view = mode === 'month' ? new Date(view.getFullYear() + n, 0, 1) : new Date(view.getFullYear(), view.getMonth() + n, 1));
</script>

<div class="pn t-{tone}">
	<button class="nv press" aria-label={unitPrev} onclick={() => (offset -= 1)}><Icon name="back" size={15} /></button>
	<div class="mid">
		<button class="lb press" aria-haspopup="dialog" onclick={openPicker}>
			<span class="ic"><Icon name="calendar" size={14} /></span>
			<span class="lw">
				{#key label}<span class="lt" in:fly={{ x: 14 * dir, duration: 260 }}>{label}</span>{/key}
			</span>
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

<Sheet bind:open title={mode === 'month' ? tr('Pilih bulan', 'Pick a month') : tr('Pilih tanggal', 'Pick a date')}>
	<div class="pk t-{tone}">
		<div class="ph">
			<button class="nv press" aria-label={mode === 'month' ? tr('Tahun sebelumnya', 'Previous year') : tr('Bulan sebelumnya', 'Previous month')} onclick={() => shift(-1)}><Icon name="back" size={15} /></button>
			<span class="pt">{mode === 'month' ? viewYear : formatMonthYear(view, locale())}</span>
			<button
				class="nv press"
				aria-label={mode === 'month' ? tr('Tahun berikutnya', 'Next year') : tr('Bulan berikutnya', 'Next month')}
				disabled={mode === 'month' ? viewYear >= today.getFullYear() : atNowMonth}
				onclick={() => shift(1)}><Icon name="chevron" size={15} /></button
			>
		</div>

		{#if mode === 'month'}
			<div class="months">
				{#each monthShort as m, i (i)}
					{@const o = monthOffset(viewYear, i)}
					<button
						class="mo press"
						class:sel={viewYear === shownMonth.getFullYear() && i === shownMonth.getMonth()}
						class:cur={o === 0}
						disabled={o > 0}
						onclick={() => choose(o)}>{m}</button
					>
				{/each}
			</div>
		{:else}
			<div class="days">
				{#each WD as w, i (i)}<span class="wd">{w}</span>{/each}
				{#each cells as d, i (i)}
					{#if d}
						{@const k = dateKey(d)}
						{@const inR = !!rk && k >= rk[0] && k <= rk[1]}
						<button
							class="dy num"
							class:in={inR}
							class:a={inR && (k === rk![0] || d.getDay() === 1)}
							class:b={inR && (k === rk![1] || d.getDay() === 0)}
							class:cur={k === todayKey}
							disabled={k > todayKey}
							aria-pressed={inR}
							onclick={() => toOffset && choose(toOffset(d))}>{d.getDate()}</button
						>
					{:else}
						<span></span>
					{/if}
				{/each}
			</div>
			<p class="hint">{tr(`Menampilkan ${label}. Ketuk tanggal untuk pindah ke periodenya.`, `Showing ${label}. Tap a date to jump to its period.`)}</p>
		{/if}

		{#if offset < 0}
			<button class="back press" onclick={() => choose(0)}>{mode === 'month' ? tr('Kembali ke bulan ini', 'Back to this month') : tr('Kembali ke hari ini', 'Back to today')}</button>
		{/if}
	</div>
</Sheet>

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

	/* ---------- date picker ---------- */
	.pk {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding-bottom: 6px;
	}
	.ph {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.pt {
		font-family: var(--f-disp);
		font-size: 18px;
		font-weight: 500;
	}
	.months {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.mo {
		height: 50px;
		border-radius: 14px;
		background: var(--sunk);
		font-size: 14px;
		font-weight: 700;
		color: var(--ink);
		transition:
			background 0.2s var(--ease),
			color 0.2s var(--ease);
	}
	.mo.cur {
		box-shadow: inset 0 0 0 1.5px var(--tn);
	}
	.mo.sel {
		background: var(--tn);
		color: #fff;
		box-shadow: none;
	}
	.mo:disabled,
	.dy:disabled {
		opacity: 0.3;
	}
	.days {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		row-gap: 4px;
	}
	.wd {
		padding-bottom: 4px;
		text-align: center;
		font-size: 11px;
		font-weight: 700;
		color: var(--ink3);
	}
	/* rentang yang sedang dilihat = pita lembut yang menyambung, ujung-ujungnya membulat */
	.dy {
		height: 40px;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink);
		border-radius: 12px;
		transition: background 0.2s var(--ease);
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
	.dy.cur {
		box-shadow: inset 0 0 0 1.5px var(--tn);
	}
	.dy:not(:disabled):not(.in):hover {
		background: var(--sunk);
	}
	.hint {
		margin: 0;
		font-size: 12px;
		line-height: 1.5;
		color: var(--ink3);
		text-align: center;
	}
	.back {
		height: 44px;
		border-radius: 14px;
		background: var(--tn-soft);
		color: var(--tn-ink);
		font-size: 13.5px;
		font-weight: 800;
	}
</style>
