<script lang="ts">
	import Flame from './Flame.svelte';
	import PeriodNav from './PeriodNav.svelte';
	import { swipe } from '#lib/swipe.ts';
	import { addDays, dateKey, daysBetween, formatRange } from '#lib/date.ts';
	import { habitStreak, pageOf, quranAmount, type IbadahLog, type IbadahPrefs, type PageStarts } from '#lib/ibadah.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';

	/**
	 * Tab Al-Qur'an di Tracker: cincin target hari ini + streak, batang 14 hari terakhir, dan posisi baca
	 * (peta 30 juz) dengan rata-rata, hari terbanyak, dan perkiraan khatam.
	 * Posisi baca hanya diketahui dari bacaan di aplikasi; bacaan mushaf yang diisi manual tidak punya posisi.
	 */
	let { log, prefs, starts, today }: { log: IbadahLog; prefs: IbadahPrefs; starts: PageStarts | null; today: Date } = $props();

	const ayat = $derived(prefs.quranUnit === 'ayat');
	const unit = $derived(ayat ? tr('ayat', 'verses') : tr('halaman', 'pages'));
	const unitShort = $derived(ayat ? tr('ayat', 'v') : tr('hlm', 'p'));
	const goal = $derived(prefs.quranGoal);
	const todayKey = $derived(dateKey(today));
	const amount = (k: string) => quranAmount(log[k], prefs.quranUnit, starts).total;

	// hari ini
	const now = $derived(amount(todayKey));
	const ringP = $derived(goal ? Math.min(1, now / goal) : now > 0 ? 1 : 0);
	const streak = $derived(habitStreak(log, today, (d) => quranAmount(d, prefs.quranUnit, starts).total >= Math.max(1, goal)));

	// 14 hari terakhir
	const days = $derived(Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)).map((d) => ({ d, k: dateKey(d), v: amount(dateKey(d)) })));
	const total14 = $derived(days.reduce((n, x) => n + x.v, 0));
	// batang 14 hari bisa mundur per 14 hari; rata-rata, terbanyak, dan khatam tetap dari 14 hari terakhir
	let offset = $state(0);
	const shown = $derived(
		offset === 0 ? days : Array.from({ length: 14 }, (_, i) => addDays(today, i - 13 + offset * 14)).map((d) => ({ d, k: dateKey(d), v: amount(dateKey(d)) }))
	);
	const shownTotal = $derived(shown.reduce((n, x) => n + x.v, 0));
	const shownLabel = $derived(offset === 0 ? tr('14 hari terakhir', 'Last 14 days') : formatRange(shown[0].d, shown[13].d, locale()));
	const max = $derived(Math.max(goal, ...shown.map((x) => x.v), 1));
	const avg = $derived(total14 / 14);
	const best = $derived(Math.max(0, ...days.map((x) => x.v)));
	const wd = $derived(new Intl.DateTimeFormat(locale(), { weekday: 'narrow' }));
	const fmt1 = (n: number) => n.toLocaleString(locale(), { maximumFractionDigits: 1 });

	// posisi baca: ayat terakhir yang dibaca di aplikasi (hari terbaru yang punya bacaan)
	const pos = $derived.by(() => {
		if (!starts) return null;
		const keys = Object.keys(log).filter((k) => log[k]?.read?.length).sort();
		const last = keys.at(-1);
		const v = last ? log[last].read!.at(-1) : undefined;
		if (!v) return null;
		const [s, a] = v.split(':').map(Number);
		const page = pageOf(starts, s, a);
		return { page, juz: juzOf(page) };
	});

	// mushaf Madinah 604 halaman: juz 1 di halaman 1-21, juz 2-29 masing-masing 20 halaman mulai halaman 22,
	// juz 30 di halaman 582-604
	const juzStart = (n: number) => (n === 1 ? 1 : 22 + (n - 2) * 20);
	const juzOf = (page: number) => (page < 22 ? 1 : Math.min(30, Math.floor((page - 22) / 20) + 2));

	// halaman yang pernah dibaca di aplikasi (semua hari); tiap kotak juz terisi sesuai bagiannya yang sudah dibaca,
	// jadi juz yang belum dibaca tetap kosong walau juz sesudahnya sudah
	const readPages = $derived.by(() => {
		const set = new Set<number>();
		if (!starts) return set;
		for (const d of Object.values(log)) {
			for (const v of d?.read ?? []) {
				const [s, a] = v.split(':').map(Number);
				set.add(pageOf(starts, s, a));
			}
		}
		return set;
	});
	const juzFill = $derived(
		Array.from({ length: 30 }, (_, i) => {
			const a = juzStart(i + 1);
			const b = i === 29 ? 604 : juzStart(i + 2) - 1;
			let n = 0;
			for (let pg = a; pg <= b; pg++) if (readPages.has(pg)) n++;
			return n / (b - a + 1);
		})
	);

	// perkiraan khatam dengan kecepatan rata-rata 14 hari; dari posisi baca bila satuannya halaman
	const khatam = $derived.by(() => {
		if (avg <= 0) return null;
		const left = ayat ? 6236 : 604 - readPages.size;
		const d = Math.max(1, Math.ceil(left / avg));
		return d < 45 ? tr(`±${d} hari`, `~${d} days`) : tr(`±${Math.round(d / 30)} bln`, `~${Math.round(d / 30)} mo`);
	});
</script>

<div class="stack">
	<!-- hero: target hari ini -->
	<section class="card hero">
		<svg class="ring" viewBox="0 0 48 48" role="img" aria-label="{now} {unit}{goal ? ` / ${goal}` : ''}">
			<circle cx="24" cy="24" r="20" class="trk" />
			{#if ringP}<circle cx="24" cy="24" r="20" class="arc" pathLength="100" stroke-dasharray="{ringP * 100} 100" transform="rotate(-90 24 24)" />{/if}
			<text x="24" y="27.5" text-anchor="middle" class="rt num">{goal ? `${now}/${goal}` : now}</text>
		</svg>
		<div class="hx">
			<span class="k">{tr('Hari ini', 'Today')}</span>
			<p class="hv"><b class="num disp">{now}</b>{goal ? tr(`dari ${goal} ${unit}`, `of ${goal} ${unit}`) : unit}</p>
			{#if goal}
				<span class="chip" class:zero={!streak}>
					<Flame size={12} lit={streak > 0} />
					{streak ? tr(`Target tercapai ${streak} hari berturut-turut`, `Goal met ${streak} days in a row`) : tr('Target belum tercapai hari ini', 'Goal not met yet today')}
				</span>
			{/if}
		</div>
	</section>

	<!-- batang 14 hari -->
	<section class="card">
		<div class="ch">
			<PeriodNav
				bind:offset
				label={shownLabel}
				sub={tr(`${shownTotal} ${unit} dibaca`, `${shownTotal} ${unit} read`)}
				{today}
				range={[shown[0].d, shown[13].d]}
				toOffset={(d) => -Math.floor(daysBetween(d, today) / 14)}
				tone="gold"
			/>
		</div>
		<div class="bars" use:swipe={{ next: () => offset < 0 && (offset += 1), prev: () => (offset -= 1) }} style:--goal="{goal ? (goal / max) * 100 : 0}%">
			{#if goal}<span class="gl" aria-hidden="true"></span>{/if}
			{#each shown as x, i (x.k)}
				<span
					class="bar"
					class:on={x.v > 0}
					class:now={x.k === todayKey}
					style:height="{Math.max(x.v ? (x.v / max) * 100 : 0, 7)}%"
					style:animation-delay="{i * 35}ms"
					title="{x.d.toLocaleDateString(locale())}: {x.v} {unit}"
				></span>
			{/each}
		</div>
		<div class="dl" aria-hidden="true">
			{#each shown as x (x.k)}<span class:now={x.k === todayKey}>{wd.format(x.d)}</span>{/each}
		</div>
		{#if goal}
			<p class="leg"><span class="lg-line" aria-hidden="true"></span>{tr(`Target harian: ${goal} ${unit}`, `Daily goal: ${goal} ${unit}`)}</p>
		{/if}
		<p class="hint">{tr('Bacaan di aplikasi tercatat lewat Mulai baca. Dari mushaf, isi sendiri di Beranda.', 'Reading in the app is logged with Start reading. For a printed mushaf, add it on Home.')}</p>
	</section>

	<!-- posisi baca + angka -->
	<section class="card">
		{#if pos}
			<span class="k">{tr('Bacaan terakhir di aplikasi', 'Last read in the app')}</span>
			<p class="pv"><b class="disp">Juz {pos.juz}</b><span>· {tr(`halaman ${pos.page}`, `page ${pos.page}`)}</span></p>
			<div class="juz">
				{#each juzFill as f, i (i)}
					<span
						class="jz"
						class:full={f >= 1}
						class:cur={i + 1 === pos.juz}
						style:--f="{f * 100}%"
						title={tr(`Juz ${i + 1}: ${Math.round(f * 100)}% dibaca`, `Juz ${i + 1}: ${Math.round(f * 100)}% read`)}
					><span class="num">{i + 1}</span></span>
				{/each}
			</div>
			<p class="hint">{tr('Kotak terisi sesuai bagian juz yang sudah dibaca di aplikasi. Bacaan dari mushaf tidak mengubah posisi ini.', 'Each box fills with the part of that juz read in the app. Reading from a printed mushaf does not change this.')}</p>
		{/if}
		<div class="st3" class:top={!pos}>
			<div><span class="k">{tr('Rata-rata', 'Average')}</span><b class="num disp">{fmt1(avg)}</b><small>{unitShort}/{tr('hari', 'day')}</small></div>
			<div><span class="k">{tr('Terbanyak', 'Most')}</span><b class="num disp">{best}</b><small>{unitShort}</small></div>
			<div><span class="k">{tr('Khatam', 'Completion')}</span><b class="num disp">{khatam ?? '–'}</b></div>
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
	.hero {
		display: flex;
		align-items: center;
		gap: 16px;
		background: linear-gradient(150deg, var(--gold-soft), var(--card) 72%);
	}
	.ring {
		width: 76px;
		height: 76px;
		flex: none;
	}
	.trk,
	.arc {
		fill: none;
		stroke-width: 5;
	}
	.trk {
		stroke: color-mix(in srgb, var(--gold) 18%, var(--card));
	}
	.arc {
		stroke: var(--gold);
		stroke-linecap: round;
		animation: grow 0.9s var(--ease) both;
	}
	@keyframes grow {
		from {
			stroke-dasharray: 0 100;
		}
	}
	.rt {
		font-family: var(--f-disp);
		font-size: 11px;
		fill: var(--gold-ink);
	}
	.hx {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
		min-width: 0;
	}
	.hv {
		margin: 0;
		display: flex;
		align-items: baseline;
		gap: 6px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink2);
	}
	.hv b {
		font-size: 30px;
		font-weight: 500;
		line-height: 1;
		color: var(--gold-ink);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-top: 4px;
		padding: 4px 10px 4px 7px;
		border-radius: 999px;
		background: var(--card);
		color: var(--gold-ink);
		font-size: 11.5px;
		font-weight: 700;
		box-shadow: 0 1px 0 rgb(34 56 79 / 0.04);
	}
	.chip.zero {
		color: var(--ink3);
	}
	.ch {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	/* batang membulat bergradasi emas, garis target putus-putus */
	.bars {
		position: relative;
		display: flex;
		align-items: flex-end;
		gap: 4px;
		height: 110px;
		margin-top: 14px;
	}
	.gl {
		position: absolute;
		left: 0;
		right: 0;
		bottom: var(--goal);
		border-top: 1.5px dashed color-mix(in srgb, var(--gold) 70%, transparent);
		pointer-events: none;
	}
	/* keterangan garis target di bawah grafik */
	.leg {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		margin: 10px 0 0;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink2);
	}
	.lg-line {
		width: 20px;
		border-top: 1.5px dashed var(--gold);
	}
	.bar {
		flex: 1;
		min-width: 0;
		border-radius: 7px 7px 3px 3px;
		background: color-mix(in srgb, var(--gold) 16%, var(--card));
		transform-origin: bottom;
		animation: up 0.6s var(--ease) both;
	}
	.bar.on {
		background: linear-gradient(color-mix(in srgb, var(--gold) 75%, #fff), var(--gold));
	}
	.bar.now {
		box-shadow:
			0 0 0 2px var(--card),
			0 0 0 3.5px var(--gold);
	}
	@keyframes up {
		from {
			transform: scaleY(0);
		}
	}
	.dl {
		display: flex;
		gap: 4px;
		margin-top: 6px;
	}
	.dl span {
		flex: 1;
		text-align: center;
		font-size: 9.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	.dl span.now {
		color: var(--ink);
	}
	.hint {
		margin: 12px 0 0;
		font-size: 12px;
		color: var(--ink3);
	}
	.pv {
		display: flex;
		align-items: baseline;
		gap: 6px;
		margin: 6px 0 0;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--ink2);
	}
	.pv b {
		font-size: 22px;
		font-weight: 500;
		line-height: 1;
		color: var(--gold-ink);
	}
	/* 30 kotak juz bernomor: terisi dari bawah sesuai bagian juz yang sudah dibaca */
	.juz {
		display: grid;
		grid-template-columns: repeat(10, minmax(0, 1fr));
		gap: 4px;
		margin-top: 12px;
	}
	.jz {
		position: relative;
		overflow: hidden;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 7px;
		background: linear-gradient(to top, color-mix(in srgb, var(--gold) 55%, var(--card)) var(--f), color-mix(in srgb, var(--gold) 12%, var(--card)) var(--f));
		font-size: 10.5px;
		font-weight: 800;
		color: color-mix(in srgb, var(--gold-ink) 60%, var(--card));
	}
	.jz.full {
		background: var(--gold);
		color: #fff;
	}
	.jz.cur {
		box-shadow: inset 0 0 0 2px var(--gold-ink);
		color: var(--gold-ink);
	}
	.jz.full.cur {
		color: #fff;
	}
	.jz span {
		position: relative;
	}
	.st3 {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
		margin-top: 12px;
	}
	.st3.top {
		margin-top: 0;
	}
	.st3 div {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 9px 10px;
		border-radius: 12px;
		background: var(--sunk);
		min-width: 0;
	}
	.st3 .k {
		font-size: 9.5px;
		letter-spacing: 0.03em;
		white-space: nowrap;
	}
	.st3 b {
		font-size: 19px;
		font-weight: 500;
		line-height: 1.1;
		color: var(--gold-ink);
		white-space: nowrap;
	}
	.st3 small {
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
	}
</style>
