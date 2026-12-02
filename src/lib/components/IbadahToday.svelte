<script lang="ts">
	import { dateFormat } from '#lib/date.ts';
	import { onMount } from 'svelte';
	import Icon, { type IconName } from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import {
		PUASA,
		RAWATIB,
		SUNNAH,
		quranAmount,
		setQuranManual,
		setSedekah,
		suggestPuasa,
		sunnahDone,
		togglePuasa,
		toggleSunnah,
		type PageStarts,
		type PuasaKind,
		type SunnahKey
	} from '#lib/ibadah.ts';
	import { ibadahInfo, puasaName, rawatibName, rupiah, sunnahInfo } from '#lib/ibadahMeta.ts';
	import { loadPageStarts } from '#lib/halaman.ts';
	import { ibadah, ibadahPrefs } from '#lib/state/app.svelte.ts';
	import { bacaLast, loadSuratList } from '#lib/state/baca.svelte.ts';
	import { nextVerse } from '#lib/baca.ts';
	import { swipe } from '#lib/swipe.ts';
	import type { Surat } from '#lib/quran.ts';
	import { locale, prayerName, tr } from '#lib/i18n.svelte.ts';

	/**
	 * Ibadah selain salat wajib untuk satu hari (Beranda, di bawah kartu salat; ikut hari yang dipilih di sana).
	 * Kartu ringkas: satu pintu lengkung per ibadah, progres mengikuti garis tepi pintu, penuh berwarna bila selesai.
	 * Ketuk kartu atau pintu → lembar pencatatan dengan pintu yang sama sebagai tab, satu ibadah per tampilan.
	 */
	let { day, dayKey, isToday }: { day: Date; dayKey: string; isToday: boolean } = $props();

	type K = 'sunnah' | 'quran' | 'puasa' | 'sedekah';
	const t = (id: string, en: string) => tr(id, en);
	const prefs = $derived(ibadahPrefs.value);
	const log = $derived(ibadah.value[dayKey]);

	let starts = $state<PageStarts | null>(null);
	let list = $state<Surat[]>([]);
	onMount(() => {
		loadPageStarts().then((s) => (starts = s), () => {});
		loadSuratList().then((l) => (list = l), () => {});
	});

	// ---- salat sunnah ----
	const picks = $derived(prefs.sunnah.filter((k) => k !== 'rawatib'));
	// semua salat sunnah tetap tampil (yang dipilih dulu); yang tidak dipilih tetap bisa dicatat, tidak dihitung ke target
	const allSunnah = $derived([...picks, ...SUNNAH.filter((k) => k !== 'rawatib' && !prefs.sunnah.includes(k))]);
	const doneSet = $derived(new Set(log?.s ?? []));
	const tapSunnah = (k: SunnahKey | (typeof RAWATIB)[number]['key']) => (ibadah.value = toggleSunnah(ibadah.value, dayKey, k));
	const sunnahTotal = $derived(prefs.sunnah.length);
	const sunnahN = $derived(sunnahDone(log, prefs.sunnah));

	// ---- Al-Qur'an ----
	const unit = $derived(prefs.quranUnit);
	const unitShort = $derived(unit === 'ayat' ? tr('ayat', 'verses') : tr('hlm', 'p'));
	const unitLong = $derived(unit === 'ayat' ? tr('ayat', 'verses') : tr('halaman', 'pages'));
	const amount = $derived(quranAmount(log, unit, starts));
	const goal = $derived(prefs.quranGoal);
	const manual = $derived((unit === 'ayat' ? log?.qa : log?.qp) ?? 0);
	const setManual = (n: number) => (ibadah.value = setQuranManual(ibadah.value, dayKey, unit, Math.max(0, Math.min(9999, n))));
	// "Lanjut baca": ayat sesudah sesi terakhir, langsung memulai sesi baca
	const next = $derived.by(() => {
		const l = bacaLast.value;
		return l.s && list.length ? nextVerse(l.s, l.a, (s) => list[s - 1]?.ayat ?? 1) : { s: 1, a: 1 };
	});
	const lastName = $derived(bacaLast.value.s && list.length ? `${list[bacaLast.value.s - 1]?.nama} ${bacaLast.value.a}` : '');
	const nextName = $derived(list.length ? `${list[next.s - 1]?.nama} ${next.a}` : '');
	const bacaHref = $derived(`/quran/${next.s}?baca=1#a${next.a}`);

	// ---- puasa ----
	// saran hanya dari jenis puasa yang dipilih pengguna; tanpa saran, dicatat sebagai "Sunnah lain"
	const suggest = $derived(suggestPuasa(day, prefs.puasa));
	const puasa = $derived(log?.puasa);
	const tapPuasa = () => (ibadah.value = togglePuasa(ibadah.value, dayKey, puasa ?? suggest ?? 'lain'));
	function setKind(k: PuasaKind) {
		if (puasa === k) return;
		const base = puasa ? togglePuasa(ibadah.value, dayKey, puasa) : ibadah.value;
		ibadah.value = togglePuasa(base, dayKey, k);
	}

	// ---- sedekah ----
	const sedekah = $derived(log?.sedekah);
	const AMOUNTS = [5000, 10000, 20000, 50000];
	let amtOpen = $state(false);
	let amtDraft = $state('');
	const tapSedekah = () => (ibadah.value = setSedekah(ibadah.value, dayKey, sedekah === undefined ? 0 : undefined));
	const pickAmount = (n: number) => {
		amtOpen = false;
		ibadah.value = setSedekah(ibadah.value, dayKey, n);
	};
	function saveAmt(e: SubmitEvent) {
		e.preventDefault();
		pickAmount(Number(amtDraft.replace(/\D/g, '')) || 0);
	}
	const shortRp = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString(locale(), { maximumFractionDigits: 1 })} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : String(n));

	// ---- pintu: satu per ibadah yang dicatat ----
	const tiles = $derived(
		(
			[
				prefs.tracked.includes('sunnah') && prefs.sunnah.length
					? { k: 'sunnah' as K, icon: 'sunrise' as IconName, tone: 'coral', name: 'Sunnah', p: sunnahTotal ? sunnahN / sunnahTotal : 0, v: `${sunnahN}/${sunnahTotal}` }
					: null,
				prefs.tracked.includes('quran')
					? {
							k: 'quran' as K,
							icon: 'book' as IconName,
							tone: 'gold',
							name: "Al-Qur'an",
							p: goal ? Math.min(1, amount.total / goal) : amount.total > 0 ? 1 : 0,
							v: goal ? `${amount.total}/${goal} ${unitShort}` : `${amount.total} ${unitShort}`
						}
					: null,
				prefs.tracked.includes('puasa')
					? { k: 'puasa' as K, icon: 'moon' as IconName, tone: 'plum', name: tr('Puasa', 'Fasting'), p: puasa ? 1 : 0, v: puasa ? tr('Sudah', 'Done') : tr('Belum', 'Not yet') }
					: null,
				prefs.tracked.includes('sedekah')
					? {
							k: 'sedekah' as K,
							icon: 'hand' as IconName,
							tone: 'teal',
							name: tr('Sedekah', 'Charity'),
							p: sedekah !== undefined ? 1 : 0,
							v: sedekah ? `Rp${shortRp(sedekah)}` : sedekah === 0 ? tr('Sudah', 'Done') : tr('Belum', 'Not yet')
						}
					: null
			] as const
		).filter((x) => x !== null)
	);
	const doneCount = $derived(tiles.filter((x) => x.p >= 1).length);

	// ---- lembar pencatatan ----
	let open = $state(false);
	let tab = $state<K>('sunnah');
	const openAt = (k?: K) => {
		tab = k ?? tiles.find((x) => x.p < 1)?.k ?? tiles[0]?.k ?? 'sunnah';
		amtOpen = false;
		open = true;
	};
	const idx = $derived(Math.max(0, tiles.findIndex((x) => x.k === tab)));
	const go = (d: number) => {
		const n = tiles[idx + d];
		if (n) tab = n.k;
	};
	const dayLabel = $derived(dateFormat(locale(), { weekday: 'long', day: 'numeric', month: 'short' }).format(day));
	const title = $derived(isToday ? tr('Ibadah hari ini', "Today's worship") : dayLabel);
</script>

{#snippet door(x: (typeof tiles)[number], size: number)}
	<span class="door t-{x.tone}" class:full={x.p >= 1}>
		{#if x.p < 1}
			<!-- progres mengikuti garis tepi pintu, dari kiri bawah memutar ke kanan bawah -->
			<svg class="edge" viewBox="0 0 40 46" preserveAspectRatio="none" aria-hidden="true">
				<path d="M2 44V20C2 9.5 10 3 20 1.5C30 3 38 9.5 38 20V44" class="trk" />
				<path d="M2 44V20C2 9.5 10 3 20 1.5C30 3 38 9.5 38 20V44" class="prg" class:zero={x.p <= 0} pathLength="100" stroke-dasharray="{x.p * 100} 100" />
			</svg>
		{/if}
		<Icon name={x.icon} {size} />
		{#if x.p >= 1}<span class="ck" aria-hidden="true"><Icon name="check" size={9} stroke={3.4} /></span>{/if}
	</span>
{/snippet}

{#if tiles.length}
	<section class="card ib" data-tour="ibadah">
		<div class="hd">
			<span class="tt">{title} <span class="cnt num">{doneCount}/{tiles.length}</span></span>
			<button class="tp press" onclick={() => openAt()}>Track progress<Icon name="chevron" size={13} stroke={2.4} /></button>
		</div>
		<div class="doors" style:--n={tiles.length}>
			{#each tiles as x (x.k)}
				<button class="dcol press" aria-label="{x.name}: {x.v}" onclick={() => openAt(x.k)}>
					{@render door(x, 19)}
					<span class="dn">{x.name}</span>
					<span class="dv num">{x.v}</span>
				</button>
			{/each}
		</div>
	</section>
{/if}

<Sheet bind:open title={title}>
	<div class="tabs" role="tablist" style:--n={tiles.length}>
		{#each tiles as x (x.k)}
			<button class="dcol tb press" role="tab" aria-selected={tab === x.k} onclick={() => ((tab = x.k), (amtOpen = false))}>
				{@render door(x, 17)}
				<span class="dn">{x.name}</span>
			</button>
		{/each}
	</div>

	<div class="panel t-{tiles[idx]?.tone}" role="tabpanel" use:swipe={{ next: () => go(1), prev: () => go(-1) }}>
		{#key tab}
			<div class="pin">
				{#if tab === 'sunnah'}
					<div class="ph">
						{@render ring(sunnahTotal ? sunnahN / sunnahTotal : 0, `${sunnahN}`, tr(`dari ${sunnahTotal}`, `of ${sunnahTotal}`))}
						<div class="px">
							<b class="disp">{ibadahInfo('sunnah', t).name}</b>
							<small>{sunnahN >= sunnahTotal ? tr('Semua sudah dikerjakan', 'All done') : tr('Ketuk yang sudah dikerjakan', 'Tap the ones you did')}</small>
						</div>
					</div>
					{#if allSunnah.length}
						<div class="tgs">
							{#each allSunnah as k (k)}
								{@const si = sunnahInfo(k, t)}
								<button class="tg press" class:tgt={prefs.sunnah.includes(k)} aria-pressed={doneSet.has(k)} onclick={() => tapSunnah(k)}>
									{#if prefs.sunnah.includes(k)}<span class="tb-t">Target</span>{/if}
									<span class="o"><Icon name={doneSet.has(k) ? 'check' : si.icon} size={14} stroke={doneSet.has(k) ? 3 : 1.8} /></span>{si.name}
								</button>
							{/each}
						</div>
					{/if}
					<!-- rawatib selalu tampil; dihitung ke target hanya bila dipilih -->
					<span class="k">Rawatib{#if prefs.sunnah.includes('rawatib')}<span class="tb-t in">Target</span>{/if}</span>
						<div class="tgs raw">
							{#each RAWATIB as r (r.key)}
								<button class="tg sm press" class:tgt={prefs.sunnah.includes('rawatib')} aria-pressed={doneSet.has(r.key)} onclick={() => tapSunnah(r.key)}>
									<span class="o"><Icon name={doneSet.has(r.key) ? 'check' : 'mosque'} size={12} stroke={doneSet.has(r.key) ? 3 : 1.8} /></span>{rawatibName(r.key, prayerName, t)}
								</button>
							{/each}
						</div>
				{:else if tab === 'quran'}
					<div class="ph">
						{@render ring(goal ? amount.total / goal : amount.total > 0 ? 1 : 0, `${amount.total}`, goal ? tr(`dari ${goal} ${unitShort}`, `of ${goal} ${unitShort}`) : unitShort)}
						<div class="px">
							<b class="disp">{goal && amount.total >= goal ? tr('Target tercapai', 'Goal reached') : tr(`${amount.total} ${unitLong} hari ini`, `${amount.total} ${unitLong} today`)}</b>
							<small>{goal ? tr(`Target ${goal} ${unitLong} sehari`, `Goal ${goal} ${unitLong} a day`) : ''}</small>
							{#if lastName}<small class="ink">{tr(`Terakhir: ${lastName}`, `Last: ${lastName}`)}</small>{/if}
						</div>
					</div>
					<div class="two">
						<div>
							<span class="k">{tr('Di aplikasi', 'In the app')}</span>
							<b class="num">{amount.auto} {unitShort}</b>
							<small>{tr('dari sesi baca', 'from reading sessions')}</small>
						</div>
						<div>
							<span class="k">{tr('Dari mushaf', 'From a mushaf')}</span>
							<div class="stp">
								<button class="press" aria-label={tr('Kurangi', 'Less')} disabled={manual <= 0} onclick={() => setManual(manual - 1)}><Icon name="minus" size={14} /></button>
								<b class="num">{manual}</b>
								<button class="press" aria-label={tr('Tambah', 'More')} onclick={() => setManual(manual + 1)}><Icon name="plus" size={14} /></button>
							</div>
						</div>
					</div>
					{#if isToday}
						<a class="cta press" href={bacaHref} onclick={() => (open = false)}>
							<span class="pf"><Icon name="play" size={10} /></span>{bacaLast.value.s ? tr('Lanjut baca', 'Continue reading') : tr('Mulai baca', 'Start reading')}{nextName ? ` · ${nextName}` : ''}
						</a>
					{/if}
				{:else if tab === 'puasa'}
					<button class="big press" aria-pressed={!!puasa} onclick={tapPuasa}>
						<span class="bi"><Icon name="moon" size={20} /></span>
						<span class="bx">
							<b>{puasa ? tr('Berpuasa hari ini', 'Fasting today') : tr('Puasa hari ini?', 'Fasting today?')}</b>
							<small>{puasa ? puasaName(puasa, t) : suggest && isToday ? tr(`Saran: ${puasaName(suggest, t)}`, `Suggested: ${puasaName(suggest, t)}`) : tr('Ketuk untuk mencatat', 'Tap to log')}</small>
						</span>
						<span class="sw" aria-hidden="true"></span>
					</button>
					{#if puasa}
						<span class="k">{tr('Jenis puasa', 'Type of fast')}</span>
						<div class="kinds">
							{#each PUASA as k (k)}
								<button class="kd press" class:tgt={prefs.puasa.includes(k)} aria-pressed={puasa === k} onclick={() => setKind(k)}>{#if prefs.puasa.includes(k)}<span class="kd-d" aria-hidden="true"></span>{/if}{puasaName(k, t)}</button>
							{/each}
						</div>
					{/if}
				{:else if tab === 'sedekah'}
					<button class="big press" aria-pressed={sedekah !== undefined} onclick={tapSedekah}>
						<span class="bi"><Icon name="hand" size={20} /></span>
						<span class="bx">
							<b>{sedekah !== undefined ? tr('Sudah sedekah', 'Gave charity') : tr('Sedekah hari ini?', 'Charity today?')}</b>
							<small>{sedekah ? rupiah(sedekah) : tr('Nominal opsional', 'Amount optional')}</small>
						</span>
						<span class="sw" aria-hidden="true"></span>
					</button>
					<span class="k">{tr('Nominal', 'Amount')}</span>
					<div class="kinds">
						<button class="kd press" aria-pressed={sedekah === 0} onclick={() => pickAmount(0)}>{tr('Tanpa nominal', 'No amount')}</button>
						{#each AMOUNTS as n (n)}
							<button class="kd press" aria-pressed={sedekah === n} onclick={() => pickAmount(n)}>{shortRp(n)}</button>
						{/each}
						<button class="kd press" aria-pressed={amtOpen || (!!sedekah && !AMOUNTS.includes(sedekah))} onclick={() => ((amtDraft = sedekah ? String(sedekah) : ''), (amtOpen = true))}>
							{sedekah && !AMOUNTS.includes(sedekah) ? shortRp(sedekah) : tr('Lainnya', 'Other')}
						</button>
					</div>
					{#if amtOpen}
						<form class="amt" onsubmit={saveAmt}>
							<span>Rp</span>
							<input type="text" inputmode="numeric" bind:value={amtDraft} placeholder="25.000" aria-label={tr('Nominal sedekah', 'Charity amount')} />
							<button class="press" type="submit">{tr('Simpan', 'Save')}</button>
						</form>
					{/if}
				{/if}
			</div>
		{/key}
	</div>
	{#if tiles.length > 1}<p class="hint">{tr('Geser untuk ibadah lain', 'Swipe for the others')}</p>{/if}
</Sheet>

{#snippet ring(p: number, big: string, small: string)}
	<span class="ring" aria-hidden="true">
		<svg viewBox="0 0 48 48">
			<circle cx="24" cy="24" r="20" class="rt" />
			<circle cx="24" cy="24" r="20" class="ra" class:zero={p <= 0} pathLength="100" stroke-dasharray="{Math.min(1, p) * 100} 100" />
		</svg>
		<span class="rv"><b class="num disp">{big}</b><small>{small}</small></span>
	</span>
{/snippet}

<style>
	.t-coral {
		--c: var(--coral);
		--s: var(--coral-soft);
		--k: var(--coral-ink);
	}
	.t-gold {
		--c: var(--gold);
		--s: var(--gold-soft);
		--k: var(--gold-ink);
	}
	.t-plum {
		--c: var(--plum);
		--s: var(--plum-soft);
		--k: var(--plum-ink);
	}
	.t-teal {
		--c: var(--teal);
		--s: var(--teal-soft);
		--k: var(--teal-ink);
	}
	/* ---------- kartu ringkas ---------- */
	.ib {
		margin-top: 10px;
		padding: 14px 14px 12px;
	}
	.hd {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 12px;
	}
	.tt {
		font-size: 14px;
		font-weight: 800;
	}
	.cnt {
		margin-left: 4px;
		padding: 1px 7px;
		border-radius: 999px;
		background: var(--sunk);
		font-size: 11px;
		color: var(--ink2);
	}
	/* tombol yang jelas untuk mencatat */
	.tp {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		height: 30px;
		padding: 0 9px 0 12px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
		font-size: 12px;
		font-weight: 800;
		white-space: nowrap;
	}
	.doors,
	.tabs {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 8px;
	}
	.dcol {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		min-width: 0;
		color: inherit;
	}
	.dn {
		font-size: 11.5px;
		font-weight: 800;
		color: var(--ink);
		white-space: nowrap;
	}
	.dv {
		margin-top: -3px;
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
		white-space: nowrap;
	}
	/* pintu lengkung: garis pintu tipis di dalam, progres di garis tepi, penuh berwarna bila selesai */
	.door {
		position: relative;
		width: 100%;
		max-width: 76px;
		aspect-ratio: 1 / 1.1;
		display: grid;
		place-items: center;
		border-radius: 999px 999px 12px 12px;
		/* belum selesai: pintu netral, warna ibadah hanya di garis progres; selesai: penuh berwarna */
		background: var(--sunk);
		color: var(--ink3);
		transition:
			background 0.35s var(--ease),
			color 0.35s var(--ease);
	}
	.door::after {
		content: '';
		position: absolute;
		inset: 5px;
		border-radius: 999px 999px 8px 8px;
		border: 1px solid currentColor;
		opacity: 0.2;
		pointer-events: none;
	}
	.door.full {
		background: var(--c);
		color: #fff;
	}
	.door.full::after {
		opacity: 0.4;
	}
	.edge {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	/* tanpa vector-effect: non-scaling-stroke, karena itu merusak hitungan pathLength pada stroke-dasharray */
	.trk,
	.prg {
		fill: none;
		stroke-width: 2.4;
		stroke-linecap: round;
	}
	.trk {
		stroke: transparent;
	}
	/* garis progres selalu ada (panjang 0 dan transparan saat kosong) supaya progres pertama juga tumbuh beranimasi */
	.prg {
		stroke: var(--c);
		transition:
			stroke-dasharray 0.6s var(--ease),
			stroke-opacity 0.2s var(--ease);
	}
	.prg.zero,
	.ra.zero {
		stroke-opacity: 0;
	}
	.ck {
		position: absolute;
		top: 12%;
		right: 8%;
		width: 15px;
		height: 15px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fff;
		color: var(--c);
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.15);
		animation: pop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);
	}
	@keyframes pop {
		from {
			transform: scale(0);
		}
	}
	/* ---------- lembar pencatatan ---------- */
	.tabs {
		margin-bottom: 14px;
	}
	.tb .door {
		aspect-ratio: 1 / 0.92;
		transition:
			transform 0.25s var(--ease),
			box-shadow 0.25s var(--ease),
			background 0.35s var(--ease);
	}
	.tb[aria-selected='true'] .door {
		transform: translateY(-3px);
		box-shadow:
			0 0 0 2px var(--card),
			0 0 0 3.5px var(--c);
	}
	.tb .dn {
		font-size: 10.5px;
		color: var(--ink2);
	}
	.tb[aria-selected='true'] .dn {
		color: var(--ink);
	}
	.panel {
		border-radius: 18px;
		padding: 14px;
		background: linear-gradient(160deg, var(--s), var(--card) 72%);
		border: 1px solid color-mix(in srgb, var(--c) 22%, var(--line));
	}
	.pin {
		animation: rise 0.25s var(--ease) both;
	}
	.ph {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.ring {
		position: relative;
		width: 78px;
		height: 78px;
		flex: none;
	}
	.ring svg {
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
	}
	.rt,
	.ra {
		fill: none;
		stroke-width: 4.5;
	}
	.rt {
		stroke: color-mix(in srgb, var(--c) 20%, var(--card));
	}
	.ra {
		stroke: var(--c);
		stroke-linecap: round;
		transition:
			stroke-dasharray 0.6s var(--ease),
			stroke-opacity 0.2s var(--ease);
	}
	.rv {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		line-height: 1;
		text-align: center;
	}
	.rv b {
		font-size: 22px;
		font-weight: 500;
		color: var(--k);
	}
	.rv small {
		margin-top: 2px;
		font-size: 9.5px;
		font-weight: 800;
		color: var(--ink3);
	}
	.px {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}
	.px b {
		font-size: 18px;
		font-weight: 500;
		line-height: 1.2;
	}
	.px small {
		font-size: 12px;
		font-weight: 600;
		color: var(--ink2);
	}
	.px small.ink {
		color: var(--k);
		font-weight: 700;
	}
	.k {
		display: block;
		margin: 14px 0 7px;
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink3);
	}
	.tgs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 7px;
		margin-top: 14px;
	}
	.tgs.raw {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		margin-top: 0;
	}
	.tg {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		padding: 11px 6px;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line);
		font-size: 12px;
		font-weight: 800;
		color: var(--ink2);
		transition:
			border-color 0.2s var(--ease),
			color 0.2s var(--ease);
	}
	.tg.sm {
		flex-direction: row;
		justify-content: flex-start;
		padding: 8px 10px;
		font-size: 11.5px;
		text-align: left;
	}
	.tg .o {
		width: 28px;
		height: 28px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--s);
		color: var(--k);
		transition: background 0.2s var(--ease);
	}
	.tg.sm .o {
		width: 22px;
		height: 22px;
	}
	/* ibadah yang jadi target: garis tepi berwarna lembut dan label kecil "Target" */
	.tg.tgt {
		position: relative;
		border-color: color-mix(in srgb, var(--c) 45%, var(--line));
		background: color-mix(in srgb, var(--s) 45%, var(--card));
	}
	.tb-t {
		position: absolute;
		top: -7px;
		left: 50%;
		translate: -50% 0;
		padding: 1px 7px;
		border-radius: 999px;
		background: var(--c);
		color: #fff;
		font-size: 9px;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		line-height: 1.5;
	}
	.tb-t.in {
		position: static;
		translate: none;
		margin-left: 6px;
		vertical-align: 1px;
	}
	.kd.tgt {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border-color: color-mix(in srgb, var(--c) 45%, var(--line));
		background: color-mix(in srgb, var(--s) 45%, var(--card));
		color: var(--k);
	}
	.kd-d {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--c);
	}
	.kd.tgt[aria-pressed='true'] .kd-d {
		background: #fff;
	}
	.tg[aria-pressed='true'] {
		border-color: var(--c);
		color: var(--k);
	}
	.tg[aria-pressed='true'] .o {
		background: var(--c);
		color: #fff;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 14px;
	}
	.two > div {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px 12px;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line);
	}
	.two .k {
		margin: 0 0 2px;
	}
	.two b {
		font-size: 17px;
		font-weight: 800;
	}
	.two small {
		font-size: 10.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	.stp {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
	}
	.stp button {
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		border-radius: 10px;
		background: var(--sunk);
		color: var(--ink);
	}
	.stp button:disabled {
		opacity: 0.35;
	}
	.cta {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 46px;
		margin-top: 12px;
		border-radius: 14px;
		background: var(--c);
		color: #fff;
		font-size: 13.5px;
		font-weight: 800;
		text-decoration: none;
	}
	.pf {
		width: 22px;
		height: 22px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgb(255 255 255 / 0.25);
	}
	.pf :global(svg) {
		fill: #fff;
		stroke: none;
		margin-left: 1px;
	}
	/* puasa dan sedekah: satu tombol besar dengan saklar */
	.big {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px;
		border-radius: 16px;
		background: var(--card);
		border: 1px solid var(--line);
		text-align: left;
		color: inherit;
	}
	.bi {
		width: 44px;
		height: 49px;
		flex: none;
		display: grid;
		place-items: center;
		padding-top: 4px;
		border-radius: 999px 999px 11px 11px;
		background: var(--s);
		color: var(--k);
		transition: background 0.3s var(--ease);
	}
	.big[aria-pressed='true'] .bi {
		background: var(--c);
		color: #fff;
	}
	.bx {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.bx b {
		font-size: 14.5px;
		font-weight: 800;
	}
	.bx small {
		font-size: 12px;
		font-weight: 600;
		color: var(--ink2);
	}
	.sw {
		position: relative;
		margin-left: auto;
		width: 44px;
		height: 26px;
		flex: none;
		border-radius: 999px;
		background: var(--line-strong);
		transition: background 0.25s var(--ease);
	}
	.sw::after {
		content: '';
		position: absolute;
		left: 3px;
		top: 3px;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.2);
		transition: translate 0.25s var(--ease);
	}
	.big[aria-pressed='true'] .sw {
		background: var(--c);
	}
	.big[aria-pressed='true'] .sw::after {
		translate: 18px 0;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.kd {
		height: 32px;
		padding: 0 12px;
		border-radius: 999px;
		background: var(--card);
		border: 1px solid var(--line);
		font-size: 12px;
		font-weight: 800;
		color: var(--ink2);
	}
	.kd[aria-pressed='true'] {
		background: var(--c);
		border-color: var(--c);
		color: #fff;
	}
	.amt {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 10px;
		font-weight: 800;
		color: var(--ink2);
	}
	.amt input {
		flex: 1;
		min-width: 0;
		height: 40px;
		padding: 0 12px;
		border: 0;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
		font: inherit;
		font-size: 16px;
		color: var(--ink);
	}
	.amt input:focus {
		outline: 0;
		box-shadow: inset 0 0 0 1.5px var(--c);
	}
	.amt button {
		height: 40px;
		padding: 0 14px;
		border-radius: 12px;
		background: var(--c);
		color: #fff;
		font-weight: 800;
	}
	.hint {
		margin: 10px 0 0;
		text-align: center;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink3);
	}
</style>
