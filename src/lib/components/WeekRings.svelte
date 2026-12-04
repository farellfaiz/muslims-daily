<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { DayPoint, IbadahKey } from '#lib/ibadah.ts';
	import Icon from './Icon.svelte';
	import DatePicker from './DatePicker.svelte';
	import { weekSpan } from '#lib/periods.ts';
	import { addDays, dateKey, dateFormat } from '#lib/date.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';
	import { swipe } from '#lib/swipe.ts';
	import { ibadahInfo } from '#lib/ibadahMeta.ts';

	/**
	 * Overview mingguan: satu set cincin per hari. Cincin untuk ibadah yang punya kadar (salat wajib dari 5,
	 * sunnah dari pilihan, Al-Qur'an dari target), dari luar ke dalam. Lubang di tengah untuk ibadah
	 * ya/tidak: puasa dan/atau sedekah. Bila keduanya dicatat, lingkaran tengah dibelah dua.
	 * Satu pekan Senin-Minggu; bisa mundur ke pekan sebelumnya lewat tombol atau geser, seperti kalender bulan.
	 * Hari yang belum tiba tampil pudar.
	 */
	let {
		points,
		tracked,
		goal,
		today,
		offset = $bindable(0),
		head
	}: { points: DayPoint[]; tracked: IbadahKey[]; goal: number; today: Date; offset?: number; head?: Snippet } = $props();

	// judul "Week X • Januari 2026": bulan dan urutan pekan diambil dari hari Kamis (pekan milik bulan
	// tempat sebagian besar harinya berada)
	const title = $derived.by(() => {
		const thu = points[3]?.date ?? today;
		const n = Math.ceil(thu.getDate() / 7);
		return `Week ${n} • ${dateFormat(locale(), { month: 'long', year: 'numeric' }).format(thu)}`;
	});
	// versi ringkas untuk baris bersama judul: "Week 1 · Des", tahun ditulis bila bukan tahun ini
	const shortTitle = $derived.by(() => {
		const thu = points[3]?.date ?? today;
		const n = Math.ceil(thu.getDate() / 7);
		const m = dateFormat(locale(), { month: 'short' }).format(thu).replace('.', '');
		return `Week ${n} · ${m}${thu.getFullYear() !== today.getFullYear() ? ` ${thu.getFullYear()}` : ''}`;
	});
	const go = (d: number) => {
		if (offset + d > 0) return;
		offset += d;
	};

	const RING_KEYS = ['wajib', 'sunnah', 'quran'] as const;
	// Isi berwarna, jalur netral: warna hanya muncul di bagian yang sudah dikerjakan. Warna dibedakan juga
	// lewat hue: navy, coral, emas, ungu, teal.
	const COLOR: Record<IbadahKey, string> = {
		wajib: 'var(--navy)',
		sunnah: 'var(--coral)',
		quran: 'var(--gold)',
		puasa: 'var(--plum)',
		sedekah: 'var(--teal)'
	};
	const TRACK = 'var(--sunk)';

	const rings = $derived(RING_KEYS.filter((k) => tracked.includes(k)));
	const center = $derived((['puasa', 'sedekah'] as const).filter((k) => tracked.includes(k)));

	// ukuran: viewBox 48, tebal cincin 4.4, jarak 1.6
	const SW = 4.4;
	const GAP = 1.6;
	const R0 = 24 - SW / 2 - 0.5;
	const radius = (i: number) => R0 - i * (SW + GAP);
	const holeR = $derived(rings.length ? radius(rings.length - 1) - SW / 2 - GAP : 15);

	const value = (p: DayPoint, k: (typeof RING_KEYS)[number]): number | null => {
		if (k === 'wajib') return p.wajib;
		if (k === 'sunnah') return p.sunnah;
		return goal ? Math.min(1, p.quran / goal) : p.quran > 0 ? 1 : 0;
	};
	const done = (p: DayPoint, k: 'puasa' | 'sedekah') => (k === 'puasa' ? p.puasa : p.sedekah !== undefined);

	// legenda: cincin kecil untuk ibadah berkadar, lingkaran penuh untuk isi tengah
	const legend = $derived([...rings.map((k) => ({ k, ring: true })), ...center.map((k) => ({ k, ring: false }))]);
	const name = (k: IbadahKey) => (k === 'quran' ? "Al-Qur'an" : ibadahInfo(k, (id, en) => tr(id, en)).name);

	const todayKey = $derived(dateKey(today));
	const fmt = $derived(dateFormat(locale(), { weekday: 'short' }));

	let pickOpen = $state(false);

	// Busur tumbuh saat pertama tampil (dan tiap ganti pekan). Mulai dua frame setelah dipasang, supaya
	// tidak bertabrakan dengan kerja memasang halaman.
	let grown = $state(false);
	$effect(() => {
		void points[0]?.key;
		grown = false;
		const id = requestAnimationFrame(() => requestAnimationFrame(() => (grown = true)));
		return () => cancelAnimationFrame(id);
	});
</script>

<div class="mh" class:compact={!!head}>
	{#if head}
		{@render head()}
		<span class="mnav">
			<button class="nav press" aria-label={tr('Pekan sebelumnya', 'Previous week')} onclick={() => go(-1)}><Icon name="back" size={14} /></button>
			<button class="mt press" title={title} aria-haspopup="dialog" onclick={() => (pickOpen = true)}>{shortTitle}</button>
			<button class="nav press" aria-label={tr('Pekan berikutnya', 'Next week')} disabled={offset >= 0} onclick={() => go(1)}><Icon name="chevron" size={14} /></button>
		</span>
	{:else}
		<button class="nav press" aria-label={tr('Pekan sebelumnya', 'Previous week')} onclick={() => go(-1)}><Icon name="back" size={16} /></button>
		<button class="mt press" aria-haspopup="dialog" onclick={() => (pickOpen = true)}>{title}</button>
		<button class="nav press" aria-label={tr('Pekan berikutnya', 'Next week')} disabled={offset >= 0} onclick={() => go(1)}><Icon name="chevron" size={16} /></button>
	{/if}
</div>

<div class="week" use:swipe={{ next: () => go(1), prev: () => go(-1) }}>
	{#each points as p, i (p.key)}
		<div class="day" class:today={p.key === todayKey} class:fut={p.key > todayKey}>
			<span class="ring">
			{#if p.key === todayKey}<span class="halo" aria-hidden="true"></span>{/if}
			<svg viewBox="0 0 48 48" role="img" aria-label="{p.date.toLocaleDateString(locale())}">
				{#each rings as k, ri (k)}
					{@const v = value(p, k)}
					{@const r = radius(ri)}
					<circle cx="24" cy="24" {r} fill="none" stroke={TRACK} stroke-width={SW} stroke-dasharray={v === null ? '1.5 2.5' : undefined} />
					{#if v}
						<circle
							class="arc"
							cx="24"
							cy="24"
							{r}
							fill="none"
							stroke={COLOR[k]}
							stroke-width={SW}
							stroke-linecap="round"
							pathLength="100"
							stroke-dasharray="{grown ? Math.max(v * 100, 0.01) : 0} 100"
							transform="rotate(-90 24 24)"
							style:transition-delay="{grown ? i * 50 + ri * 70 : 0}ms"
						/>
					{/if}
				{/each}
				{#if center.length === 1}
					{@const k = center[0]}
					<circle cx="24" cy="24" r={holeR} fill={done(p, k) ? COLOR[k] : TRACK} class="fill" />
				{:else if center.length === 2}
					<!-- dua-duanya dicatat: belah dua, kiri puasa, kanan sedekah, dipisah garis tipis -->
					<path d="M24 {24 - holeR} A{holeR} {holeR} 0 0 0 24 {24 + holeR} Z" fill={done(p, 'puasa') ? COLOR.puasa : TRACK} class="fill" />
					<path d="M24 {24 - holeR} A{holeR} {holeR} 0 0 1 24 {24 + holeR} Z" fill={done(p, 'sedekah') ? COLOR.sedekah : TRACK} class="fill" />
					<line x1="24" y1={24 - holeR} x2="24" y2={24 + holeR} class="sep" />
				{/if}
				{#if center.length}<circle cx="24" cy="24" r={holeR} class="rim" />{/if}
			</svg>
			</span>
			<span class="dl">{fmt.format(p.date)}</span>
		</div>
	{/each}
</div>

{#if legend.length}
	<ul class="lg" aria-label={tr('Keterangan', 'Legend')}>
		{#each legend as it (it.k)}
			<li>
				<svg viewBox="0 0 14 14" aria-hidden="true">
					{#if it.ring}
						<circle cx="7" cy="7" r="5" class="lt" />
						<circle cx="7" cy="7" r="5" class="la" stroke={COLOR[it.k]} pathLength="100" stroke-dasharray="70 100" transform="rotate(-90 7 7)" />
					{:else}
						<circle cx="7" cy="7" r="5" fill={COLOR[it.k]} />
					{/if}
				</svg>
				{name(it.k)}
			</li>
		{/each}
	</ul>
{/if}

<DatePicker
	bind:open={pickOpen}
	title={tr('Pilih pekan', 'Pick a week')}
	span={weekSpan(today)}
	{today}
	{offset}
	onpick={(o) => (offset = o)}
/>

<style>
	.mh {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 12px;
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

	.fut {
		opacity: 0.4;
	}
	.week {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 4px;
	}
	.day {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}
	.ring {
		position: relative;
		display: block;
		width: 100%;
		max-width: 46px;
	}
	svg {
		position: relative;
		width: 100%;
		height: auto;
		display: block;
	}
	/* Busur tumbuh lewat stroke-dasharray (digambar thread utama, tapi murah: lingkaran kecil, tanpa filter).
	   Yang dulu membuatnya patah-patah adalah filter drop-shadow beranimasi di cincin hari ini (sekarang .halo)
	   dan panel tab lain yang dimuat di tengah animasi (sekarang ditunda, lihat tracker/+page.svelte). */
	.arc {
		transition: stroke-dasharray 0.9s var(--ease);
	}
	.fill {
		transition: fill 0.3s var(--ease);
	}
	.sep {
		stroke: var(--card);
		stroke-width: 1.4;
	}
	.rim {
		fill: none;
		stroke: var(--card);
		stroke-width: 1.2;
	}
	/* legenda di tengah, di antara cincin dan kartu ringkasan */
	.lg {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		margin: 16px 0 0;
		padding: 0;
		list-style: none;
	}
	.lg li {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px 4px 7px;
		border-radius: 999px;
		background: var(--sunk);
		font-size: 11px;
		font-weight: 700;
		color: var(--ink2);
		white-space: nowrap;
	}
	.lg svg {
		width: 13px;
		height: 13px;
		flex: none;
	}
	.lt,
	.la {
		fill: none;
		stroke-width: 2.6;
	}
	.lt {
		stroke: var(--line);
	}
	.la {
		stroke-linecap: round;
	}
	.dl {
		font-size: 11px;
		font-weight: 700;
		color: var(--ink3);
	}
	.today .dl {
		color: var(--ink);
	}
	/* Cincin hari ini bersinar pelan: bayangan di lapisan sendiri di belakang cincin, yang dianimasikan hanya
	   opacity-nya. Dulu filter drop-shadow yang dianimasikan, digambar ulang tiap frame (berat di iOS). */
	.halo {
		position: absolute;
		inset: 4%;
		border-radius: 50%;
		box-shadow: 0 2px 9px rgb(34 56 79 / 0.3);
		animation: glow 2.8s ease-in-out infinite;
	}
	@keyframes glow {
		50% {
			opacity: 0.25;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.halo {
			animation: none;
		}
	}
</style>
