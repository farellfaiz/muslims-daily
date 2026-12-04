<script lang="ts">
	import PeriodNav from './PeriodNav.svelte';
	import { monthSpan } from '#lib/periods.ts';
	import { swipe } from '#lib/swipe.ts';
	import { dateKey, dateFormat } from '#lib/date.ts';
	import type { IbadahLog } from '#lib/ibadah.ts';
	import { rupiah } from '#lib/ibadahMeta.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';
	import { smoothPath } from '#lib/spark.ts';

	/**
	 * Tab Sedekah di Tracker: hero berisi total nominal bulan ini dengan garis nominal harian, lalu kalender
	 * titik yang makin pekat untuk nominal yang makin besar (garis tepi saja untuk sedekah tanpa nominal),
	 * tiga angka: rata-rata, terbesar, dan jumlah hari tanpa nominal, lalu grafik batang total per bulan
	 * selama 6 bulan (ketuk batang untuk membuka bulan itu).
	 */
	let { log, today }: { log: IbadahLog; today: Date } = $props();

	const todayKey = $derived(dateKey(today));
	// bulan yang dilihat (0 = bulan ini, bisa mundur)
	let offset = $state(0);
	const base = $derived(new Date(today.getFullYear(), today.getMonth() + offset, 1));
	const days = $derived.by(() => {
		const n = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
		return Array.from({ length: n }, (_, i) => {
			const d = new Date(base.getFullYear(), base.getMonth(), i + 1);
			const k = dateKey(d);
			return { d, k, v: log[k]?.sedekah };
		});
	});
	const given = $derived(days.filter((x) => x.v !== undefined));
	const amounts = $derived(given.map((x) => x.v ?? 0).filter((v) => v > 0));
	const total = $derived(amounts.reduce((a, b) => a + b, 0));
	const max = $derived(Math.max(0, ...amounts));
	const avg = $derived(amounts.length ? total / amounts.length : 0);
	const noAmount = $derived(given.filter((x) => !x.v).length);
	const monthName = $derived(dateFormat(locale(), offset === 0 || base.getFullYear() === today.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' }).format(base));

	// nominal ditulis lengkap (Rp88.500); huruf mengecil untuk angka panjang supaya muat di kotak sempit
	const full = (n: number) => rupiah(Math.round(n));
	// total besar di hero: mengecil mengikuti panjang angka supaya selalu muat satu baris (maks 36px)
	const fitBig = (t: string) => `min(36px, calc(100cqi / ${(t.length * 0.6).toFixed(2)}))`;
	// ±0,56em per karakter di huruf angka; dibatasi 24px
	const fit = (t: string) => `min(24px, calc(100cqi / ${(t.length * 0.56).toFixed(2)}))`;

	// garis nominal harian di seluruh bulan; hari tanpa nominal dan yang belum tiba di garis dasar
	const spark = $derived.by(() => {
		const n = days.length;
		const top = Math.max(1, max);
		const pts = days.map((x, i) => [2 + (i / (n - 1)) * 96, 36 - ((x.k <= todayKey ? (x.v ?? 0) : 0) / top) * 30] as const);
		const line = smoothPath(pts);
		return { line, area: `${line} L98 40 L2 40 Z` };
	});

	// kalender titik, Senin di kiri; tingkat 1-3 dibanding nominal terbesar bulan ini
	const lead = $derived((base.getDay() + 6) % 7);
	const WD = $derived(Array.from({ length: 7 }, (_, i) => dateFormat(locale(), { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))));
	// grafik 6 bulan berakhir di bulan ini; kalau yang dilihat lebih lama, jendela ikut mundur
	let hover = $state<number | null>(null);
	const months = $derived.by(() => {
		const end = offset < -5 ? offset : 0;
		return Array.from({ length: 6 }, (_, i) => {
			const off = end - 5 + i;
			const first = new Date(today.getFullYear(), today.getMonth() + off, 1);
			const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
			let total = 0;
			let days = 0;
			for (let d = 1; d <= n; d++) {
				const v = log[dateKey(new Date(first.getFullYear(), first.getMonth(), d))]?.sedekah;
				if (v === undefined) continue;
				days++;
				total += v;
			}
			return {
				off,
				total,
				days,
				short: dateFormat(locale(), { month: 'short' }).format(first),
				long: dateFormat(locale(), { month: 'long', year: 'numeric' }).format(first)
			};
		});
	});
	// angka yang ditampilkan di atas grafik: batang yang disentuh, kalau tidak ada bulan yang dilihat
	const pick = $derived(months.find((m) => m.off === (hover ?? offset)));
	const mtop = $derived(Math.max(1, ...months.map((m) => m.total)));
	// perubahan dibanding bulan sebelumnya, hanya kalau dua-duanya punya nominal
	const cur = $derived(months.find((m) => m.off === offset));
	const prev = $derived(months.find((m) => m.off === offset - 1));
	const trend = $derived(cur?.total && prev?.total ? Math.round(((cur.total - prev.total) / prev.total) * 100) : null);
	const prevName = $derived(prev ? dateFormat(locale(), { month: 'long' }).format(new Date(today.getFullYear(), today.getMonth() + prev.off, 1)) : '');

	const level = (v: number | undefined) => (v === undefined ? '' : !v ? 'l0' : v <= max / 3 ? 'l1' : v <= (max * 2) / 3 ? 'l2' : 'l3');
</script>

<div class="stack">
	<!-- hero: total bulan ini + garis nominal -->
	<section class="card hero">
		<div class="ht">
			<PeriodNav bind:offset label={monthName} sub={total ? tr(`${given.length} hari bersedekah`, `${given.length} days of charity`) : ''} {today} span={monthSpan(today)} tone="teal" />
		</div>
		{#if total}
			<p class="tv"><b class="num disp" style:font-size={fitBig(full(total))}>{full(total)}</b></p>
			{#if offset < 0 || today.getDate() >= 3}<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
				<defs>
					<linearGradient id="sedekah-fill" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stop-color="var(--teal)" stop-opacity="0.26" />
						<stop offset="1" stop-color="var(--teal)" stop-opacity="0" />
					</linearGradient>
				</defs>
				<path d={spark.area} fill="url(#sedekah-fill)" />
				<path d={spark.line} class="ln" />
			</svg>{:else}<span class="gap"></span>{/if}
		{:else}
			<p class="tv"><b class="num disp">{given.length}</b><small>{offset === 0 ? tr('hari bersedekah bulan ini', 'days of charity this month') : tr('hari bersedekah', 'days of charity')}</small></p>
		{/if}
	</section>

	<!-- kalender titik -->
	<section class="card">
		<div class="ch">
			<span class="k">{tr('Kalender', 'Calendar')}</span>
			{#if max}<span class="k">{tr('makin pekat, makin besar', 'darker = larger')}</span>{/if}
		</div>
		<div class="heat" use:swipe={{ next: () => offset < 0 && (offset += 1), prev: () => (offset -= 1) }}>
			{#each WD as w, i (i)}<span class="w">{w}</span>{/each}
			{#each { length: lead } as _, i (i)}<span></span>{/each}
			{#each days as x (x.k)}
				<span
					class="dot {level(x.v)}"
					class:fu={x.k > todayKey}
					class:now={x.k === todayKey}
					title="{x.d.toLocaleDateString(locale())}{x.v !== undefined ? `: ${x.v ? rupiah(x.v) : tr('sedekah', 'charity')}` : ''}"
				><span class="num">{x.d.getDate()}</span></span>
			{/each}
		</div>
		<div class="st3">
			{#each [{ l: tr('Rata-rata', 'Average'), v: avg }, { l: tr('Terbesar', 'Largest'), v: max }] as s (s.l)}
				{@const t = full(s.v)}
				<div class:nil={!s.v}>
					<span class="k">{s.l}</span>
					{#if s.v}
						<p class="sv"><b class="num disp" style:font-size={fit(t)}>{t}</b></p>
					{:else}
						<p class="sv"><span class="dash" aria-label={tr('belum ada', 'none yet')}></span></p>
					{/if}
				</div>
			{/each}
			<div class="row" class:nil={!noAmount}>
				<span class="k">{tr('Tanpa nominal', 'No amount')}</span>
				<p class="sv"><b class="num disp">{noAmount}</b><small>{tr('hari', noAmount === 1 ? 'day' : 'days')}</small></p>
			</div>
		</div>
		<p class="hint">{tr('Nominal opsional dan hanya tersimpan di HP kamu.', 'Amounts are optional and stay on your phone.')}</p>
	</section>

	<!-- grafik 6 bulan: total nominal per bulan, ketuk batang untuk membuka bulannya -->
	<section class="card">
		<div class="ch">
			<span class="k">{tr('6 bulan terakhir', 'Last 6 months')}</span>
			{#if trend !== null}
				<span class="tr" class:dn={trend < 0}>{trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}% <em>{tr(`dari ${prevName}`, `vs ${prevName}`)}</em></span>
			{/if}
		</div>
		{#if pick}
			<p class="ro">
				<b class="num disp">{pick.total ? full(pick.total) : pick.days ? tr(`${pick.days} hari`, `${pick.days} days`) : '–'}</b>
				<span>{pick.long}{#if pick.total}{' · '}{tr(`${pick.days} hari`, `${pick.days} days`)}{/if}</span>
			</p>
		{/if}
		<div class="mbars" role="group" aria-label={tr('Total sedekah per bulan', 'Charity total per month')} onpointerleave={() => (hover = null)}>
			{#each months as m, i (m.off)}
				<button
					type="button"
					class="mb"
					class:sel={m.off === offset}
					class:show={pick?.off === m.off}
					onclick={() => (offset = m.off)}
					onpointerenter={() => (hover = m.off)}
					onfocus={() => (hover = m.off)}
					onblur={() => (hover = null)}
					aria-label="{m.long}: {m.total ? full(m.total) : tr('belum ada nominal', 'no amount yet')}, {tr(`${m.days} hari`, `${m.days} days`)}"
					aria-pressed={m.off === offset}
				>
					<span class="col" aria-hidden="true">
						<span class="fill" class:empty={!m.total} style:height="{m.total ? Math.max((m.total / mtop) * 100, 6) : 0}%" style:animation-delay="{i * 50}ms"></span>
					</span>
					<span class="ml" aria-hidden="true">{m.short}</span>
				</button>
			{/each}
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
		position: relative;
		overflow: hidden;
		padding-bottom: 0;
		background: linear-gradient(150deg, var(--teal-soft), var(--card) 72%);
	}
	.ht {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.hd {
		font-size: 12.5px;
		font-weight: 800;
		color: var(--ink2);
	}
	/* sejajar tengah dengan judul bulan di atasnya */
	.tv {
		container-type: inline-size;
		display: flex;
		justify-content: center;
		align-items: baseline;
		gap: 4px;
		margin: 10px 0 0;
		color: var(--teal-ink);
	}
	.tv b {
		font-size: 36px;
		font-weight: 500;
		line-height: 1;
		white-space: nowrap;
	}
	.tv small {
		font-size: 12px;
		font-weight: 800;
	}
	.tv:last-child {
		padding-bottom: 14px;
	}
	.spark {
		display: block;
		width: calc(100% + 32px);
		height: 56px;
		margin: 8px -16px 0;
		animation: reveal 0.9s var(--ease) both;
	}
	@keyframes reveal {
		from {
			clip-path: inset(-4px 100% -4px 0);
		}
		to {
			clip-path: inset(-4px 0 -4px 0);
		}
	}
	/* awal bulan: garis belum bermakna, cukup ruang kosong di bawah angka */
	.gap {
		display: block;
		height: 14px;
	}
	.ln {
		fill: none;
		stroke: var(--teal);
		stroke-width: 2;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.ch {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.heat {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 6px;
		margin-top: 12px;
		justify-items: center;
	}
	.w {
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	/* titik tanggal: latar makin pekat sesuai nominal */
	.dot {
		width: 100%;
		max-width: 38px;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--sunk);
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink3);
		transition: background 0.25s var(--ease);
	}
	.dot.l0 {
		background: var(--card);
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--teal) 55%, transparent);
		color: var(--teal-ink);
	}
	.dot.l1 {
		background: color-mix(in srgb, var(--teal) 30%, var(--card));
		color: var(--teal-ink);
	}
	.dot.l2 {
		background: color-mix(in srgb, var(--teal) 62%, var(--card));
		color: #fff;
	}
	.dot.l3 {
		background: var(--teal);
		color: #fff;
	}
	.dot.fu {
		opacity: 0.45;
	}
	.dot.now {
		outline: 2px solid var(--teal);
		outline-offset: 2px;
	}
	.st3 {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 6px;
		margin-top: 14px;
	}
	.st3 div {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 6px;
		min-height: 66px;
		padding: 11px 12px;
		border-radius: 14px;
		background: linear-gradient(160deg, var(--teal-soft), var(--sunk) 80%);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--teal) 12%, transparent);
		min-width: 0;
		container-type: inline-size;
		transition: background 0.25s var(--ease);
	}
	/* hari tanpa nominal: baris tipis selebar kartu, label kiri, angka kanan */
	.st3 div.row {
		grid-column: 1 / -1;
		flex-direction: row;
		align-items: center;
		min-height: 0;
		padding: 9px 12px;
	}
	.row .sv {
		min-height: 0;
	}
	.row .sv b {
		font-size: 18px;
	}
	/* belum ada isinya: kotak polos, angka meredup */
	.st3 div.nil {
		background: var(--sunk);
		box-shadow: none;
	}
	.st3 .k {
		font-size: 10px;
		letter-spacing: 0.04em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.sv {
		display: flex;
		align-items: baseline;
		gap: 2px;
		margin: 0;
		min-height: 24px;
		color: var(--teal-ink);
		white-space: nowrap;
	}
	.sv b {
		font-size: 24px;
		font-weight: 500;
		line-height: 1;
	}
	.sv small {
		font-size: 10.5px;
		font-weight: 800;
		opacity: 0.75;
	}
	.sv small:last-child {
		margin-left: 1px;
	}
	.nil .sv {
		color: var(--ink3);
	}
	.dash {
		align-self: center;
		width: 18px;
		height: 3px;
		border-radius: 2px;
		background: color-mix(in srgb, var(--ink3) 45%, transparent);
	}
	/* tren dibanding bulan sebelumnya */
	.tr {
		font-size: 11.5px;
		font-weight: 800;
		color: var(--teal-ink);
		white-space: nowrap;
	}
	.tr.dn {
		color: var(--ink2);
	}
	.tr em {
		font-style: normal;
		font-weight: 600;
		color: var(--ink3);
	}
	/* grafik 6 bulan: satu kolom = satu tombol, area sentuh setinggi grafik */
	.mbars {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 2px;
		margin-top: 10px;
	}
	.mb {
		all: unset;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		min-width: 0;
		padding: 4px 0 2px;
		border-radius: 10px;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.mb:focus-visible {
		outline: 2px solid var(--teal);
		outline-offset: 1px;
	}
	/* pembacaan nilai: berganti mengikuti batang yang disentuh */
	.ro {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 8px 0 0;
		min-width: 0;
	}
	.ro b {
		font-size: 22px;
		font-weight: 500;
		line-height: 1;
		color: var(--ink);
		white-space: nowrap;
	}
	.ro span {
		font-size: 12px;
		font-weight: 700;
		color: var(--ink3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.col {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 100%;
		height: 96px;
	}
	.fill {
		width: min(28px, 70%);
		border-radius: 6px 6px 2px 2px;
		background: color-mix(in srgb, var(--teal) 32%, var(--card));
		transform-origin: bottom;
		animation: up 0.6s var(--ease) both;
		transition: background 0.25s var(--ease);
	}
	/* bulan tanpa nominal: alas tipis supaya kolomnya tetap terbaca */
	.fill.empty {
		height: 4px !important;
		background: var(--sunk);
	}
	.mb.show:not(.sel) .fill:not(.empty) {
		background: color-mix(in srgb, var(--teal) 55%, var(--card));
	}
	.mb.sel .fill:not(.empty) {
		background: linear-gradient(color-mix(in srgb, var(--teal) 70%, #fff), var(--teal));
	}
	@keyframes up {
		from {
			transform: scaleY(0);
		}
	}
	.ml {
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
		text-transform: capitalize;
	}
	.mb.sel .ml {
		color: var(--ink);
		font-weight: 800;
	}
	.hint {
		margin: 12px 0 0;
		font-size: 12px;
		color: var(--ink3);
	}
</style>
