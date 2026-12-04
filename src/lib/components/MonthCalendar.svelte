<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import DatePicker from './DatePicker.svelte';
	import { monthSpan } from '#lib/periods.ts';
	import { dateKey, dateFormat } from '#lib/date.ts';
	import { PRAYERS } from '#lib/prayer.ts';
	import { isUdzur, type TrackerData } from '#lib/tracker.ts';
	import { quranAmount, sunnahDone, type IbadahKey, type IbadahLog, type IbadahPrefs, type PageStarts } from '#lib/ibadah.ts';
	import { puasaName, rupiah } from '#lib/ibadahMeta.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';
	import { swipe } from '#lib/swipe.ts';

	/**
	 * Overview bulanan: kalender biasa. Salat wajib = garis progres yang mengikuti tepi kartu tanggal
	 * (terisi searah jarum jam, 5/5 = penuh dan latar kartu ikut berwarna). Ibadah lain = titik kecil di bawah
	 * angka tanggal. Ketuk tanggal untuk melihat rinciannya. Bisa mundur ke bulan-bulan sebelumnya.
	 */
	let {
		tracker,
		log,
		prefs,
		starts,
		today,
		offset = $bindable(0),
		head
	}: { tracker: TrackerData; log: IbadahLog; prefs: IbadahPrefs; starts: PageStarts | null; today: Date; offset?: number; head?: Snippet } = $props();

	const t = (id: string, en: string) => tr(id, en);
	const on = (k: IbadahKey) => prefs.tracked.includes(k);
	const COLOR: Record<string, string> = { sunnah: 'var(--coral)', quran: 'var(--gold)', puasa: 'var(--plum)', sedekah: 'var(--teal)' };

	// offset bulan (0 = bulan ini) di-bind dari halaman Tracker supaya ringkasan ikut bulan yang dilihat
	const base = $derived(new Date(today.getFullYear(), today.getMonth() + offset, 1));
	const todayKey = $derived(dateKey(today));
	const cells = $derived.by(() => {
		const lead = (base.getDay() + 6) % 7; // Senin di kiri
		const n = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
		return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => new Date(base.getFullYear(), base.getMonth(), i + 1))] as (Date | null)[];
	});
	const title = $derived(dateFormat(locale(), { month: 'long', year: 'numeric' }).format(base));
	// versi ringkas untuk baris bersama judul: "Desember", tahun ditulis bila bukan tahun ini
	const shortTitle = $derived(
		dateFormat(locale(), base.getFullYear() === today.getFullYear() ? { month: 'long' } : { month: 'short', year: 'numeric' }).format(base)
	);
	const WD = $derived(Array.from({ length: 7 }, (_, i) => dateFormat(locale(), { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))));

	const prayed = (k: string) => PRAYERS.filter((p) => tracker.logs[k]?.[p.key]).length;
	const dots = (k: string) => {
		const d = log[k];
		const out: string[] = [];
		if (on('sunnah') && sunnahDone(d, prefs.sunnah) > 0) out.push('sunnah');
		if (on('quran') && quranAmount(d, prefs.quranUnit, starts).total > 0) out.push('quran');
		if (on('puasa') && d?.puasa) out.push('puasa');
		if (on('sedekah') && d?.sedekah !== undefined) out.push('sedekah');
		return out;
	};

	let picked = $state<string | null>(null);
	const pickedDate = $derived(picked ? cells.find((d) => d && dateKey(d) === picked) ?? null : null);
	const detail = $derived.by(() => {
		if (!picked) return [];
		const d = log[picked];
		const items: { tone: string; text: string }[] = [];
		if (on('wajib'))
			items.push({
				tone: 'navy',
				text: isUdzur(tracker, picked, todayKey) ? tr('Salat wajib: udzur', 'Prayers: excused') : tr(`Salat wajib ${prayed(picked)}/5`, `Prayers ${prayed(picked)}/5`)
			});
		if (on('sunnah') && d?.s?.length) items.push({ tone: 'coral', text: tr(`Salat sunnah ${sunnahDone(d, prefs.sunnah)}/${prefs.sunnah.length}`, `Sunnah prayers ${sunnahDone(d, prefs.sunnah)}/${prefs.sunnah.length}`) });
		if (on('quran')) {
			const q = quranAmount(d, prefs.quranUnit, starts).total;
			if (q) items.push({ tone: 'gold', text: `${q} ${prefs.quranUnit === 'ayat' ? tr('ayat', 'verses') : tr('halaman', 'pages')}` });
		}
		if (on('puasa') && d?.puasa) items.push({ tone: 'plum', text: tr(`Puasa ${puasaName(d.puasa, t)}`, `Fast: ${puasaName(d.puasa, t)}`) });
		if (on('sedekah') && d?.sedekah !== undefined) items.push({ tone: 'teal', text: d.sedekah ? tr(`Sedekah ${rupiah(d.sedekah)}`, `Charity ${rupiah(d.sedekah)}`) : tr('Sedekah', 'Charity') });
		return items;
	});
	const pickedLabel = $derived(pickedDate ? dateFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(pickedDate) : '');
	let pickOpen = $state(false);
</script>

<div class="mh" class:compact={!!head}>
	{#if head}
		{@render head()}
		<span class="mnav">
			<button class="nav press" aria-label={tr('Bulan sebelumnya', 'Previous month')} onclick={() => ((offset -= 1), (picked = null))}><Icon name="back" size={14} /></button>
			<button class="mt press" title={title} aria-haspopup="dialog" onclick={() => (pickOpen = true)}>{shortTitle}</button>
			<button class="nav press" aria-label={tr('Bulan berikutnya', 'Next month')} disabled={offset >= 0} onclick={() => ((offset += 1), (picked = null))}><Icon name="chevron" size={14} /></button>
		</span>
	{:else}
		<button class="nav press" aria-label={tr('Bulan sebelumnya', 'Previous month')} onclick={() => ((offset -= 1), (picked = null))}><Icon name="back" size={16} /></button>
		<button class="mt press" aria-haspopup="dialog" onclick={() => (pickOpen = true)}>{title}</button>
		<button class="nav press" aria-label={tr('Bulan berikutnya', 'Next month')} disabled={offset >= 0} onclick={() => ((offset += 1), (picked = null))}><Icon name="chevron" size={16} /></button>
	{/if}
</div>

<div class="grid" use:swipe={{ next: () => offset < 0 && ((offset += 1), (picked = null)), prev: () => ((offset -= 1), (picked = null)) }}>
	{#each WD as w, i (i)}<span class="wd">{w}</span>{/each}
	{#each cells as d, i (i)}
		{#if d}
			{@const k = dateKey(d)}
			{@const fut = k > todayKey}
			{@const ud = on('wajib') && isUdzur(tracker, k, todayKey)}
			{@const n = on('wajib') && !ud ? prayed(k) : 0}
			<button
				class="cell"
				class:full={n === 5}
				class:ud
				class:now={k === todayKey}
				class:fut
				class:sel={picked === k}
				disabled={fut}
				aria-label="{d.toLocaleDateString(locale())}{on('wajib') ? `, ${ud ? tr('udzur', 'excused') : `${n}/5`}` : ''}"
				onclick={() => (picked = picked === k ? null : k)}
			>
				{#if on('wajib') && !fut && !ud}
					<!-- progres salat wajib mengikuti tepi kartu -->
					<svg class="edge" viewBox="0 0 40 40" aria-hidden="true">
						<rect x="1.5" y="1.5" width="37" height="37" rx="11" class="trk" />
						{#if n}<rect x="1.5" y="1.5" width="37" height="37" rx="11" class="prg" pathLength="100" stroke-dasharray="{n * 20} 100" />{/if}
					</svg>
				{/if}
				<span class="dn num">{d.getDate()}</span>
				<span class="dots">
					{#each dots(k) as c (c)}<i style:background={COLOR[c]}></i>{/each}
				</span>
			</button>
		{:else}
			<span></span>
		{/if}
	{/each}
</div>

{#if picked && pickedDate}
	<div class="det">
		<span class="dt">{pickedLabel}</span>
		{#if detail.length}
			<div class="chips">
				{#each detail as it (it.text)}<span class="chip t-{it.tone}">{it.text}</span>{/each}
			</div>
		{:else}
			<span class="none">{tr('Belum ada catatan hari itu.', 'Nothing logged that day.')}</span>
		{/if}
	</div>
{/if}

<DatePicker
	bind:open={pickOpen}
	title={tr('Pilih bulan', 'Pick a month')}
	span={monthSpan(today)}
	{today}
	{offset}
	onpick={(o) => ((offset = o), (picked = null))}
/>

<style>
	.mh {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}
	.mt {
		padding: 3px 8px;
		border-radius: 9px;
		font-family: var(--f-disp);
		font-size: 16px;
		font-weight: 500;
		color: var(--ink);
		transition: background 0.2s var(--ease);
	}
	.mt:hover {
		background: var(--sunk);
	}
	.nav {
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		border-radius: 10px;
		background: var(--sunk);
		color: var(--ink2);
	}
	.nav:disabled {
		opacity: 0.35;
	}
	/* dengan head (judul pemilih periode): satu baris, judul di kiri, navigasi ringkas di kanan */
	.mh.compact {
		gap: 8px;
	}
	.mnav {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	.compact .nav {
		width: 26px;
		height: 26px;
		border-radius: 9px;
	}
	.compact .mt {
		font-size: 13.5px;
		white-space: nowrap;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 5px;
	}
	.wd {
		text-align: center;
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
		padding-bottom: 2px;
	}
	/* kartu tanggal persegi supaya sudut progres tidak terdistorsi */
	.cell {
		position: relative;
		aspect-ratio: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		border-radius: 28%;
		background: var(--card);
		color: var(--ink);
		transition:
			background 0.25s var(--ease),
			transform 0.2s var(--ease);
	}
	.cell:focus {
		outline: none;
	}
	.cell:focus-visible {
		outline: 2px solid var(--navy);
		outline-offset: 2px;
	}
	.cell.full {
		background: var(--navy-soft);
	}
	.cell.ud {
		background: repeating-linear-gradient(135deg, var(--sunk) 0 3px, var(--card) 3px 6px);
	}
	.cell.fut {
		background: transparent;
		opacity: 0.4;
	}
	.cell.sel {
		transform: scale(1.06);
		box-shadow: var(--shadow);
	}
	.edge {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.trk {
		fill: none;
		stroke: var(--line);
		stroke-width: 2;
	}
	.prg {
		fill: none;
		stroke: var(--navy);
		stroke-width: 2.6;
		stroke-linecap: round;
		transition: stroke-dasharray 0.6s var(--ease);
	}
	.dn {
		position: relative;
		font-size: 12px;
		font-weight: 700;
		line-height: 1;
	}
	.now .dn {
		width: 20px;
		height: 20px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--navy);
		color: var(--on-navy);
		font-size: 11px;
	}
	.dots {
		position: relative;
		display: flex;
		gap: 2px;
		height: 4px;
	}
	.dots i {
		width: 4px;
		height: 4px;
		border-radius: 50%;
	}
	.det {
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
		animation: rise 0.25s var(--ease) both;
	}
	.dt {
		display: block;
		font-weight: 800;
		font-size: 13px;
		margin-bottom: 8px;
	}
	.none {
		font-size: 12.5px;
		color: var(--ink3);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 700;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.chip.t-coral {
		background: var(--coral-soft);
		color: var(--coral-ink);
	}
	.chip.t-plum {
		background: var(--plum-soft);
		color: var(--plum-ink);
	}
	.chip.t-peach {
		background: var(--peach-soft);
		color: var(--peach-ink);
	}
	.chip.t-gold {
		background: var(--gold-soft);
		color: var(--gold-ink);
	}
	.chip.t-rose {
		background: var(--rose-soft);
		color: var(--rose);
	}
	.chip.t-teal {
		background: var(--teal-soft);
		color: var(--teal-ink);
	}
</style>
