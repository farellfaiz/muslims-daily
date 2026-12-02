<script lang="ts">
	import Flame from './Flame.svelte';
	import { addDays, dateKey } from '#lib/date.ts';
	import { prayerStreak } from '#lib/ibadah.ts';
	import { PRAYERS } from '#lib/prayer.ts';
	import { isUdzur, type TrackerData } from '#lib/tracker.ts';
	import { locale, prayerName, tr } from '#lib/i18n.svelte.ts';

	/**
	 * Tracker salat wajib per salat: tiap baris satu salat, kolom = hari (terlama di kiri, hari ini di kanan).
	 * Warna baris mengikuti langit waktunya, dari fajar (Subuh) sampai malam (Isya), seperti hero Beranda.
	 * Di bawah grid: streak tiap salat sebagai ubin (api + jumlah hari), yang terpanjang ditandai.
	 */
	let { data, today, end = today, days = 14 }: { data: TrackerData; today: Date; end?: Date; days?: number } = $props();

	const todayKey = $derived(dateKey(today));
	const cols = $derived(Array.from({ length: days }, (_, i) => addDays(end, i - days + 1)));
	const initial = $derived(new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }));
	const streaks = $derived(Object.fromEntries(PRAYERS.map((p) => [p.key, prayerStreak(data, today, p.key)])));
	const longest = $derived(Math.max(...Object.values(streaks)));
</script>

<div class="grid" style:--n={days} role="table" aria-label={tr(`Salat wajib ${days} hari terakhir`, `Obligatory prayers, last ${days} days`)}>
	<div class="r head" role="row">
		<span role="columnheader"></span>
		{#each cols as d (dateKey(d))}
			<span class="dh" class:now={dateKey(d) === todayKey} role="columnheader">{initial.format(d)}</span>
		{/each}
	</div>
	{#each PRAYERS as p (p.key)}
		<div class="r p-{p.key}" role="row">
			<span class="pn" role="rowheader">{prayerName(p.key)}</span>
			{#each cols as d (dateKey(d))}
				{@const k = dateKey(d)}
				{@const ud = isUdzur(data, k, todayKey)}
				{@const on = !!data.logs[k]?.[p.key]}
				<span
					class="c"
					class:on
					class:ud
					class:now={k === todayKey}
					class:fu={k > todayKey}
					role="cell"
					aria-label="{prayerName(p.key)} {d.toLocaleDateString(locale())}: {ud ? tr('udzur', 'excused') : on ? tr('sudah', 'done') : tr('belum', 'not yet')}"
				></span>
			{/each}
		</div>
	{/each}
</div>

<!-- streak per salat -->
<div class="streaks" role="list" aria-label={tr('Streak per salat', 'Streak by prayer')}>
	{#each PRAYERS as p (p.key)}
		{@const n = streaks[p.key]}
		<div class="sk p-{p.key}" class:on={n > 0} class:top={n > 0 && n === longest} role="listitem">
			<span class="skn">{prayerName(p.key)}</span>
			<span class="skf"><Flame size={18} lit={n > 0} /></span>
			<span class="skv num">{n > 0 ? n : '–'}</span>
			<span class="skl">{n > 0 ? tr('hari', n === 1 ? 'day' : 'days') : tr('belum', 'none')}</span>
			{#if n > 0 && n === longest}<span class="skt">{tr('Terpanjang', 'Longest')}</span>{/if}
		</div>
	{/each}
</div>

<style>
	.c.fu {
		opacity: 0.35;
	}
	.grid {
		display: grid;
		gap: 5px;
	}
	.r {
		display: grid;
		grid-template-columns: 58px repeat(var(--n), minmax(0, 1fr));
		align-items: center;
		gap: 3px;
		--sky: var(--navy);
	}
	/* langit tiap waktu: fajar peach, siang biru, sore emas, senja rose, malam navy */
	.p-subuh {
		--sky: var(--peach);
	}
	.p-dzuhur {
		--sky: var(--navy-2);
	}
	.p-ashar {
		--sky: var(--gold);
	}
	.p-maghrib {
		--sky: var(--rose);
	}
	.p-isya {
		--sky: var(--navy);
	}
	.dh {
		text-align: center;
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	.dh.now {
		color: var(--ink);
	}
	.pn {
		font-size: 12px;
		font-weight: 700;
		color: var(--ink2);
	}
	/* sel berbentuk pintu lengkung kecil */
	.c {
		height: 20px;
		border-radius: 999px 999px 3px 3px;
		background: var(--sunk);
		transition: background 0.3s var(--ease);
	}
	.c.on {
		background: var(--sky);
	}
	.c.ud {
		background: repeating-linear-gradient(135deg, var(--sunk) 0 3px, var(--line-strong) 3px 4.5px);
	}
	.c.now {
		box-shadow: 0 0 0 1.5px var(--card), 0 0 0 2.5px var(--line-strong);
	}
	/* ubin streak: warna api dan angka mengikuti langit salatnya */
	.streaks {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 6px;
		margin-top: 14px;
		padding-top: 12px;
		border-top: 1px dashed var(--line);
	}
	/* --sky datang dari kelas .p-<salat> pada elemen yang sama */
	.sk {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		padding: 8px 2px 7px;
		border-radius: 999px 999px 12px 12px;
		background: var(--sunk);
		color: var(--ink3);
	}
	.sk.on {
		background: linear-gradient(180deg, var(--card), color-mix(in srgb, var(--sky) 14%, var(--card)));
		border: 1px solid color-mix(in srgb, var(--sky) 30%, transparent);
		color: var(--sky);
	}
	.sk.top {
		border-color: var(--sky);
		box-shadow: 0 0 0 1px var(--sky);
	}
	.skn {
		font-size: 10.5px;
		font-weight: 800;
		color: var(--ink2);
	}
	.skf {
		display: grid;
		margin-top: 2px;
	}
	.skv {
		font-family: var(--f-disp);
		font-size: 20px;
		font-weight: 500;
		line-height: 1.1;
	}
	.sk:not(.on) .skv {
		color: var(--ink3);
	}
	.skl {
		font-size: 10.5px;
		font-weight: 600;
		color: var(--ink3);
	}
	.skt {
		position: absolute;
		bottom: -8px;
		padding: 1px 6px;
		border-radius: 999px;
		background: var(--sky);
		color: var(--card);
		font-size: 9px;
		font-weight: 800;
		letter-spacing: 0.03em;
		white-space: nowrap;
	}
</style>
