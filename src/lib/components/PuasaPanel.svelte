<script lang="ts">
	import Icon from './Icon.svelte';
	import PeriodNav from './PeriodNav.svelte';
	import { monthSpan } from '#lib/periods.ts';
	import { swipe } from '#lib/swipe.ts';
	import { addDays, dateKey, dateFormat } from '#lib/date.ts';
	import { hijriParts, puasaOn, suggestPuasa, type IbadahLog, type IbadahPrefs } from '#lib/ibadah.ts';
	import { puasaName } from '#lib/ibadahMeta.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';

	/**
	 * Tab Puasa di Tracker: hero berisi puasa pilihan berikutnya dan jumlah hari puasa (bulan dan tahun ini),
	 * lalu kalender bulan ini dengan tanggal Hijriah kecil. Hari puasa pilihan bergaris tipis,
	 * ayyamul bidh (13-15 Hijriah) diberi latar lembut.
	 */
	let { log, prefs, today }: { log: IbadahLog; prefs: IbadahPrefs; today: Date } = $props();

	const t = (id: string, en: string) => tr(id, en);
	const todayKey = $derived(dateKey(today));

	// puasa pilihan berikutnya: mulai hari ini bila belum dicatat, sampai setahun ke depan
	const next = $derived.by(() => {
		if (!prefs.puasa.length) return null;
		for (let i = 0; i < 400; i++) {
			const d = addDays(today, i);
			if (i === 0 && log[todayKey]?.puasa) continue;
			const k = suggestPuasa(d, prefs.puasa);
			if (k) return { d, k, i };
		}
		return null;
	});
	const nextDate = $derived(next ? dateFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(next.d) : '');
	const nextWhen = $derived(
		!next ? '' : next.i === 0 ? tr('hari ini', 'today') : next.i === 1 ? tr('besok', 'tomorrow') : tr(`${next.i} hari lagi`, `in ${next.i} days`)
	);

	const monthCount = $derived(Object.keys(log).filter((k) => k.slice(0, 7) === todayKey.slice(0, 7) && log[k]?.puasa).length);
	const yearCount = $derived(Object.keys(log).filter((k) => k.slice(0, 4) === todayKey.slice(0, 4) && log[k]?.puasa).length);

	// kalender per bulan (0 = bulan ini, bisa mundur), Senin di kiri
	let offset = $state(0);
	const base = $derived(new Date(today.getFullYear(), today.getMonth() + offset, 1));
	const cells = $derived.by(() => {
		const lead = (base.getDay() + 6) % 7;
		const n = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
		return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => new Date(base.getFullYear(), base.getMonth(), i + 1))] as (Date | null)[];
	});
	const WD = $derived(Array.from({ length: 7 }, (_, i) => dateFormat(locale(), { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))));
	const title = $derived(dateFormat(locale(), { month: 'long', year: 'numeric' }).format(base));
	// rentang bulan Hijriah di bulan ini, mis. "Jumadilakhir – Rajab 1448 H"
	const hijriTitle = $derived.by(() => {
		try {
			const f = dateFormat(`${locale()}-u-ca-islamic-umalqura`, { month: 'long' });
			const y = dateFormat(`${locale()}-u-ca-islamic-umalqura`, { year: 'numeric' });
			const a = base;
			const b = new Date(base.getFullYear(), base.getMonth() + 1, 0);
			const ma = f.format(a);
			const mb = f.format(b);
			const yr = y.format(b).replace(/\D/g, '');
			return `${ma === mb ? ma : `${ma} – ${mb}`} ${yr} H`;
		} catch {
			return '';
		}
	});
	const chosen = (d: Date) => puasaOn(d).some((x) => prefs.puasa.includes(x));
	const bidh = (d: Date) => {
		const h = hijriParts(d);
		return !!h && h.day >= 13 && h.day <= 15 && h.month !== 9;
	};
</script>

<div class="stack">
	<!-- hero malam: puasa berikutnya -->
	<section class="card hero">
		<span class="moon" aria-hidden="true"><Icon name="moon" size={84} stroke={1.2} /></span>
		<span class="star s1" aria-hidden="true"></span><span class="star s2" aria-hidden="true"></span><span class="star s3" aria-hidden="true"></span>
		{#if next}
			<span class="k">{tr('Berikutnya', 'Next')}</span>
			<p class="nd disp">{nextDate}</p>
			<p class="ns"><span class="pill">{tr(`Puasa ${puasaName(next.k, t)}`, `${puasaName(next.k, t)} fast`)}</span>{nextWhen}</p>
		{:else}
			<span class="k">{tr('Puasa', 'Fasting')}</span>
			<p class="ns">{tr('Pilih jenis puasa yang dijaga lewat Atur.', 'Choose which fasts to keep in Settings.')}</p>
		{/if}
		<div class="cnt">
			<div><b class="num disp">{monthCount}</b><span>{tr('hari bulan ini', 'days this month')}</span></div>
			<div><b class="num disp">{yearCount}</b><span>{tr('hari tahun ini', 'days this year')}</span></div>
		</div>
	</section>

	<!-- kalender dengan tanggal Hijriah -->
	<section class="card">
		<div class="ch">
			<PeriodNav bind:offset label={title} sub={hijriTitle} {today} span={monthSpan(today)} tone="plum" />
		</div>
		<div class="cal" use:swipe={{ next: () => offset < 0 && (offset += 1), prev: () => (offset -= 1) }}>
			{#each WD as w, i (i)}<span class="w">{w}</span>{/each}
			{#each cells as d, i (i)}
				{#if d}
					{@const k = dateKey(d)}
					{@const h = hijriParts(d)}
					<span
						class="c"
						class:f={!!log[k]?.puasa}
						class:t={chosen(d)}
						class:b={bidh(d)}
						class:fu={k > todayKey}
						class:now={k === todayKey}
						title={log[k]?.puasa ? tr(`Puasa ${puasaName(log[k].puasa!, t)}`, `${puasaName(log[k].puasa!, t)} fast`) : undefined}
					>
						<span class="num">{d.getDate()}</span>
						{#if h}<small class="num">{h.day}</small>{/if}
					</span>
				{:else}
					<span></span>
				{/if}
			{/each}
		</div>
		<div class="lg">
			<span><i class="lf"></i>{tr('Berpuasa', 'Fasted')}</span>
			<span><i class="lt"></i>{tr('Puasa pilihan', 'Chosen fast')}</span>
			<span><i class="lb"></i>Ayyamul bidh</span>
		</div>
	</section>
</div>

<style>
	.stack {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.card {
		padding: 14px 16px;
	}
	.k {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink3);
	}
	/* hero: langit malam ungu, bulan sabit samar, tiga bintang kecil */
	.hero {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		border: none;
		background: linear-gradient(160deg, #3b2f5c, #6b4d8f 62%, #9c7bbf);
		color: #fff;
	}
	.hero .k {
		color: rgb(255 255 255 / 0.72);
	}
	.moon {
		position: absolute;
		z-index: -1;
		right: -10px;
		top: -12px;
		display: grid;
		opacity: 0.16;
	}
	.star {
		position: absolute;
		z-index: -1;
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: #fff;
		animation: twinkle 3.2s ease-in-out infinite;
	}
	.s1 {
		right: 34%;
		top: 18%;
	}
	.s2 {
		right: 18%;
		top: 62%;
		animation-delay: 1.1s;
	}
	.s3 {
		right: 46%;
		top: 70%;
		width: 2px;
		height: 2px;
		animation-delay: 2.2s;
	}
	@keyframes twinkle {
		50% {
			opacity: 0.25;
		}
	}
	.nd {
		margin: 6px 0 0;
		font-size: 22px;
		font-weight: 500;
		line-height: 1.15;
	}
	.ns {
		margin: 4px 0 0;
		font-size: 12.5px;
		font-weight: 600;
		opacity: 0.88;
	}
	p.ns:has(.pill) {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 8px;
		opacity: 1;
	}
	.pill {
		padding: 3px 10px;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.16);
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.22);
		font-size: 11.5px;
		font-weight: 700;
	}
	.cnt {
		display: flex;
		gap: 22px;
		margin-top: 14px;
		padding-top: 12px;
		border-top: 1px solid rgb(255 255 255 / 0.16);
	}
	.cnt div {
		display: flex;
		align-items: baseline;
		gap: 6px;
	}
	.cnt b {
		font-size: 24px;
		font-weight: 500;
		line-height: 1;
	}
	.cnt span {
		font-size: 11.5px;
		font-weight: 700;
		opacity: 0.8;
	}
	.ch {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}
	.cal {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 5px;
		margin-top: 12px;
	}
	.w {
		text-align: center;
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	.c {
		aspect-ratio: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		border-radius: 28%;
		background: var(--sunk);
		font-size: 12.5px;
		font-weight: 700;
		color: var(--ink);
		transition: background 0.25s var(--ease);
	}
	.c small {
		font-size: 9px;
		font-weight: 700;
		line-height: 1;
		color: var(--ink3);
	}
	.c.b {
		background: var(--plum-soft);
	}
	.c.t {
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--plum) 45%, transparent);
	}
	.c.f {
		background: var(--plum);
		color: #fff;
		box-shadow: none;
	}
	.c.f small {
		color: rgb(255 255 255 / 0.75);
	}
	.c.fu {
		opacity: 0.5;
	}
	.c.now:not(.f) {
		box-shadow: inset 0 0 0 2px var(--plum);
	}
	.lg {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px 14px;
		margin-top: 12px;
		font-size: 11px;
		font-weight: 700;
		color: var(--ink2);
	}
	.lg span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.lg i {
		width: 11px;
		height: 11px;
		border-radius: 4px;
	}
	.lf {
		background: var(--plum);
	}
	.lt {
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--plum) 45%, transparent);
	}
	.lb {
		background: var(--plum-soft);
	}
</style>
