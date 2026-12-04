<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import { clockText, emptySession, expand, segments, type Segment } from '#lib/baca.ts';
	import { addRead, pageOf, quranAmount, type PageStarts } from '#lib/ibadah.ts';
	import { loadPageStarts } from '#lib/halaman.ts';
	import { dateKey } from '#lib/date.ts';
	import type { Surat } from '#lib/quran.ts';
	import { clock, ibadah, ibadahPrefs, toast } from '#lib/state/app.svelte.ts';
	import { bacaLast, bacaSesi, bacaUI, loadSuratList } from '#lib/state/baca.svelte.ts';
	import { tr } from '#lib/i18n.svelte.ts';

	/**
	 * Bilah sesi baca di atas navigasi bawah (hanya di halaman Al-Qur'an) dan lembar "Selesai".
	 * Cincin = target harian Al-Qur'an, termasuk ayat sesi ini yang belum disimpan. Saat target tercapai:
	 * lingkaran emas dengan bintang putih yang terus berkelip, sekali halo dan kilau menyapu bilah.
	 */
	let starts = $state<PageStarts | null>(null);
	let list = $state<Surat[]>([]);
	onMount(() => {
		loadPageStarts().then((s) => (starts = s), () => {});
		loadSuratList().then((l) => (list = l), () => {});
	});

	const sess = $derived(bacaSesi.value);
	// mode Mushaf: sesi tampil di tab Al-Qur'an navigasi (BottomNav), bukan bilah ini, supaya halaman tidak makin pendek
	const onQuran = $derived(page.url.pathname.startsWith('/quran') && page.url.pathname !== '/quran/mushaf');
	const show = $derived(sess.active && onQuran);
	const prefs = $derived(ibadahPrefs.value);
	const goal = $derived(prefs.quranGoal);
	const unit = $derived(prefs.quranUnit === 'ayat' ? tr('ayat', 'verses') : tr('halaman', 'pages'));
	const todayKey = $derived(dateKey(clock.now ?? new Date()));

	// jumlah hari ini bila ayat-ayat ini ikut dihitung
	const amountWith = (verses: string[]) => {
		const day = ibadah.value[todayKey];
		return quranAmount({ ...day, read: [...new Set([...(day?.read ?? []), ...verses])] }, prefs.quranUnit, starts).total;
	};
	const amount = $derived(amountWith(sess.verses));
	const reached = $derived(goal > 0 && amount >= goal);
	const ringP = $derived(goal ? Math.min(1, amount / goal) : 0);
	const elapsed = $derived(clockText((clock.now?.getTime() ?? Date.now()) - sess.start));

	// halo dan kilau hanya sekali, tepat saat target baru tercapai (bukan saat halaman dibuka dengan target sudah tercapai)
	let cel = $state(false);
	let was = untrack(() => reached);
	$effect(() => {
		const r = reached;
		if (r && !was && show) {
			cel = true;
			const id = setTimeout(() => (cel = false), 2400);
			was = r;
			return () => clearTimeout(id);
		}
		was = r;
	});

	// ---------- lembar Selesai ----------
	let segs = $state<Segment[]>([]);
	$effect(() => {
		if (!bacaUI.sheet) return;
		untrack(() => {
			const s = segments(bacaSesi.value.verses);
			const end = bacaUI.endAt;
			if (end) {
				const g = s.find((x) => x.s === end.s);
				if (g) {
					g.to = end.a;
					g.from = Math.min(g.from, end.a);
				} else s.push({ s: end.s, from: end.a, to: end.a });
			}
			segs = s;
		});
	});
	$effect(() => {
		if (!bacaUI.sheet) bacaUI.endAt = null;
	});
	const count = (s: number) => list[s - 1]?.ayat ?? 286;
	const name = (s: number) => list[s - 1]?.nama ?? `${tr('Surat', 'Surah')} ${s}`;
	const step = (i: number, k: 'from' | 'to', d: number) => {
		const g = segs[i];
		const v = Math.min(count(g.s), Math.max(1, g[k] + d));
		segs[i] = k === 'from' ? { ...g, from: Math.min(v, g.to) } : { ...g, to: Math.max(v, g.from) };
	};
	const picked = $derived(expand(segs));
	const pages = $derived(starts ? new Set(picked.map((v) => pageOf(starts!, ...(v.split(':').map(Number) as [number, number])))).size : 0);
	const sheetAmount = $derived(amountWith(picked));
	const minutes = $derived(Math.max(1, Math.round(((clock.now?.getTime() ?? Date.now()) - sess.start) / 60000)));

	function save() {
		if (picked.length) {
			ibadah.value = addRead(ibadah.value, todayKey, picked);
			const last = segs.at(-1)!;
			bacaLast.value = { s: last.s, a: last.to, at: Date.now() };
			toast.say(tr(`Tersimpan: ${picked.length} ayat`, `Saved: ${picked.length} verses`));
		}
		bacaSesi.value = emptySession();
		bacaUI.sheet = false;
	}
	function discard() {
		bacaSesi.value = emptySession();
		bacaUI.sheet = false;
	}
</script>

{#if show}
	<div class="bar" class:done={reached} class:cel role="status" aria-label={tr('Sesi baca berjalan', 'Reading session running')}>
		<span class="sweep" aria-hidden="true"></span>
		<span class="rw" aria-hidden="true">
			<span class="halo"></span>
			<span class="disc"></span>
			<svg class="r" viewBox="0 0 24 24">
				<circle cx="12" cy="12" r="10" class="trk" />
				<circle cx="12" cy="12" r="10" class="arc" pathLength="100" stroke-dasharray="{(reached ? 1 : ringP) * 100} 100" />
			</svg>
			<span class="dot"></span>
			<span class="star"><Icon name="stars" size={17} /></span>
			<span class="burst">{#each { length: 8 } as _, i (i)}<i style:--a="{i * 45}deg"></i>{/each}</span>
		</span>
		<span class="tx">
			<b><span class="num">{sess.verses.length}</span> {tr('ayat', 'verses')} · <span class="num">{elapsed}</span></b>
			<small>
				{#if goal}
					{reached ? tr('Target hari ini tercapai', "Today's goal reached") : tr(`Target ${amount} dari ${goal} ${unit}`, `Goal ${amount} of ${goal} ${unit}`)}
				{:else}
					{tr(`Sesi baca · ${amount} ${unit} hari ini`, `Reading session · ${amount} ${unit} today`)}
				{/if}
			</small>
		</span>
		<button class="end press" onclick={() => (bacaUI.sheet = true)}><Icon name="checkCircle" size={15} />{tr('Selesai', 'Done')}</button>
	</div>
{/if}

<Sheet bind:open={bacaUI.sheet} title={tr('Sesi baca selesai', 'Reading session done')}>
	<p class="dur">{tr(`${minutes} menit`, `${minutes} min`)}</p>
	{#each segs as g, i (g.s)}
		<div class="sg">
			<span class="sn disp">{name(g.s)}</span>
			<div class="rg">
				<div class="st">
					<span class="k">{tr('Dari', 'From')}</span>
					<b class="num disp">{tr('Ayat', 'Verse')} {g.from}</b>
					<div class="stp">
						<button class="press" aria-label={tr('Kurangi', 'Less')} disabled={g.from <= 1} onclick={() => step(i, 'from', -1)}><Icon name="minus" size={14} /></button>
						<button class="press" aria-label={tr('Tambah', 'More')} disabled={g.from >= g.to} onclick={() => step(i, 'from', 1)}><Icon name="plus" size={14} /></button>
					</div>
				</div>
				<span class="ar" aria-hidden="true"><Icon name="chevron" size={16} /></span>
				<div class="st">
					<span class="k">{tr('Sampai', 'To')}</span>
					<b class="num disp">{tr('Ayat', 'Verse')} {g.to}</b>
					<div class="stp">
						<button class="press" aria-label={tr('Kurangi', 'Less')} disabled={g.to <= g.from} onclick={() => step(i, 'to', -1)}><Icon name="minus" size={14} /></button>
						<button class="press" aria-label={tr('Tambah', 'More')} disabled={g.to >= count(g.s)} onclick={() => step(i, 'to', 1)}><Icon name="plus" size={14} /></button>
					</div>
				</div>
			</div>
		</div>
	{/each}
	<div class="row3">
		<div><small>{tr('Ayat', 'Verses')}</small><b class="num">{picked.length}</b></div>
		<div><small>{tr('Halaman', 'Pages')}</small><b class="num">{pages}</b></div>
		{#if goal}<div><small>{tr('Target', 'Goal')}</small><b class="num">{Math.min(sheetAmount, 9999)}/{goal}</b></div>{/if}
	</div>
	<button class="save press" onclick={save}>{tr('Simpan ke Laporan', 'Save to Report')}</button>
	<button class="lite press" onclick={discard}>{tr('Buang sesi', 'Discard session')}</button>
</Sheet>

<style>
	.bar {
		position: fixed;
		z-index: 19;
		left: 50%;
		bottom: calc(14px + var(--safe-b) + var(--nav-h) + 8px);
		/* translate (bukan transform) supaya animasi rise tidak menimpa posisi tengah */
		translate: -50% 0;
		width: calc(min(430px, 100%) - 28px);
		height: 56px;
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 0 7px 0 8px;
		overflow: hidden;
		border-radius: 18px;
		background: var(--card);
		border: 1px solid color-mix(in srgb, var(--gold) 40%, var(--line));
		box-shadow: 0 14px 30px -16px var(--nav-shadow);
		animation: rise 0.35s var(--ease) both;
	}
	.rw {
		position: relative;
		width: 40px;
		height: 40px;
		flex: none;
	}
	.r {
		position: relative;
		z-index: 1;
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
	}
	.trk,
	.arc {
		fill: none;
		stroke-width: 2.6;
	}
	.trk {
		stroke: color-mix(in srgb, var(--gold) 20%, var(--card));
	}
	.arc {
		stroke: var(--gold);
		stroke-linecap: round;
		transition: stroke-dasharray 0.9s var(--ease);
	}
	/* titik sesi berdenyut */
	.dot {
		position: absolute;
		z-index: 2;
		left: 50%;
		top: 50%;
		width: 8px;
		height: 8px;
		margin: -4px;
		border-radius: 50%;
		background: var(--peach);
		transition:
			opacity 0.3s,
			transform 0.4s;
	}
	.dot::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: inherit;
		animation: halo-dot 1.6s ease-out infinite;
	}
	@keyframes halo-dot {
		to {
			transform: scale(2.6);
			opacity: 0;
		}
	}
	.disc {
		position: absolute;
		inset: 2px;
		border-radius: 50%;
		background: var(--gold);
		transform: scale(0);
		transition: transform 0.55s cubic-bezier(0.3, 1.5, 0.5, 1) 0.45s;
	}
	.star {
		position: absolute;
		z-index: 2;
		inset: 0;
		display: grid;
		place-items: center;
		color: #fff;
		opacity: 0;
		transform: scale(0.2) rotate(-60deg);
		transition:
			opacity 0.3s 0.7s,
			transform 0.6s cubic-bezier(0.3, 1.7, 0.5, 1) 0.7s;
	}
	.star :global(svg) {
		fill: #fff;
		stroke: #fff;
		stroke-width: 1.2;
		filter: drop-shadow(0 0 3px rgb(255 255 255 / 0.95)) drop-shadow(0 0 7px rgb(255 236 190 / 0.8));
	}
	.done .dot {
		opacity: 0;
		transform: scale(2);
	}
	.done .disc {
		transform: scale(1);
	}
	.done .star {
		opacity: 1;
		transform: none;
	}
	/* bintang putih terus berkelip pelan selama sesi berjalan */
	.done .star :global(svg) {
		animation: twinkle 2.8s ease-in-out 1.5s infinite;
	}
	@keyframes twinkle {
		50% {
			transform: scale(0.86) rotate(14deg);
			filter: drop-shadow(0 0 1px rgb(255 255 255 / 0.5));
		}
	}
	.burst {
		position: absolute;
		inset: -4px;
		pointer-events: none;
	}
	.burst i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 4px;
		height: 4px;
		margin: -2px;
		border-radius: 50%;
		background: var(--gold);
		opacity: 0;
	}
	.cel .burst i {
		animation: burst 0.9s ease-out 0.8s both;
	}
	@keyframes burst {
		0% {
			opacity: 1;
			transform: rotate(var(--a)) translateY(0);
		}
		100% {
			opacity: 0;
			transform: rotate(var(--a)) translateY(-28px);
		}
	}
	.halo {
		position: absolute;
		inset: 0;
		border-radius: 50%;
	}
	.cel .halo {
		animation: halo 1.2s ease-out 0.8s;
	}
	@keyframes halo {
		0% {
			box-shadow: 0 0 0 0 color-mix(in srgb, var(--gold) 70%, transparent);
		}
		100% {
			box-shadow: 0 0 0 18px transparent;
		}
	}
	.sweep {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -50%;
		width: 40%;
		background: linear-gradient(100deg, transparent, color-mix(in srgb, var(--gold) 26%, transparent), transparent);
		pointer-events: none;
	}
	.cel .sweep {
		animation: sweep 1.1s ease-in-out 1s;
	}
	@keyframes sweep {
		to {
			left: 120%;
		}
	}
	.tx {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.tx b {
		font-size: 13px;
		font-weight: 800;
		white-space: nowrap;
	}
	.tx small {
		font-size: 11px;
		font-weight: 700;
		color: var(--ink3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.end {
		margin-left: auto;
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 38px;
		padding: 0 13px 0 11px;
		border-radius: 999px;
		background: var(--gold-soft);
		color: var(--gold-ink);
		font-size: 12.5px;
		font-weight: 800;
		transition:
			background 0.4s 1s,
			color 0.4s 1s;
	}
	.done .end {
		background: var(--gold);
		color: #fff;
	}
	/* lembar Selesai */
	.dur {
		margin: 0 0 12px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink2);
	}
	.sg + .sg {
		margin-top: 14px;
	}
	.sn {
		font-size: 22px;
		color: var(--gold-ink);
	}
	.rg {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 8px;
		margin-top: 8px;
	}
	.ar {
		display: grid;
		color: var(--ink3);
	}
	.st {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 10px 12px;
		border-radius: 14px;
		background: var(--sunk);
	}
	.k {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink3);
	}
	.st b {
		font-size: 18px;
		font-weight: 500;
	}
	.stp {
		display: flex;
		gap: 6px;
		margin-top: 4px;
	}
	.stp button {
		flex: 1;
		height: 30px;
		display: grid;
		place-items: center;
		border-radius: 9px;
		background: var(--card);
		border: 1px solid var(--line);
		color: var(--ink);
	}
	.stp button:disabled {
		opacity: 0.35;
	}
	.row3 {
		display: flex;
		gap: 8px;
		margin-top: 14px;
	}
	.row3 div {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 9px 11px;
		border-radius: 12px;
		background: var(--gold-soft);
		color: var(--gold-ink);
	}
	.row3 small {
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink3);
	}
	.row3 b {
		font-size: 17px;
		font-weight: 800;
	}
	.save {
		width: 100%;
		height: 48px;
		margin-top: 16px;
		border-radius: 14px;
		background: var(--gold);
		color: #fff;
		font-size: 14.5px;
		font-weight: 800;
	}
	.lite {
		width: 100%;
		height: 40px;
		margin-top: 4px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink3);
	}
</style>
