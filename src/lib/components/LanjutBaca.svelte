<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';
	import { daysAgo, nextVerse } from '#lib/baca.ts';
	import { quranAmount, type PageStarts } from '#lib/ibadah.ts';
	import { loadPageStarts } from '#lib/halaman.ts';
	import { dateKey } from '#lib/date.ts';
	import type { Surat } from '#lib/quran.ts';
	import { ibadah, ibadahPrefs } from '#lib/state/app.svelte.ts';
	import { bacaLast, bacaSesi, loadSuratList } from '#lib/state/baca.svelte.ts';
	import { tr } from '#lib/i18n.svelte.ts';

	/**
	 * Pintasan Beranda: buka ayat sesudah sesi baca terakhir dan langsung memulai sesi baru.
	 * Belum pernah ada sesi: mulai dari Al-Fatihah 1. Cincin di kanan = target Al-Qur'an hari ini.
	 */
	let { now }: { now: Date } = $props();

	let list = $state<Surat[]>([]);
	let starts = $state<PageStarts | null>(null);
	onMount(() => {
		loadSuratList().then((l) => (list = l), () => {});
		loadPageStarts().then((s) => (starts = s), () => {});
	});

	const last = $derived(bacaLast.value);
	const sess = $derived(bacaSesi.value);
	const target = $derived.by(() => {
		if (!last.s || !list.length) return { s: 1, a: 1 };
		return nextVerse(last.s, last.a, (s) => list[s - 1]?.ayat ?? 1);
	});
	const name = $derived(list[target.s - 1]?.nama ?? "Al-Fatihah");
	const ago = $derived(last.s ? daysAgo(last.at, now.getTime()) : -1);
	const when = $derived(
		ago < 0
			? 'Track progress'
			: ago === 0
				? tr('Terakhir dibaca hari ini', 'Last read today')
				: ago === 1
					? tr('Terakhir dibaca kemarin', 'Last read yesterday')
					: tr(`Terakhir dibaca ${ago} hari lalu`, `Last read ${ago} days ago`)
	);

	const goal = $derived(ibadahPrefs.value.quranGoal);
	const amount = $derived(quranAmount(ibadah.value[dateKey(now)], ibadahPrefs.value.quranUnit, starts).total);
	const p = $derived(goal ? Math.min(1, amount / goal) : 0);
	// sesi masih berjalan: kembali ke sesi itu, bukan memulai yang baru
	const href = $derived(sess.active ? `/quran/${sess.verses.at(-1)?.split(':')[0] ?? target.s}` : `/quran/${target.s}?baca=1#a${target.a}`);
</script>

<a class="card lanjut press" data-tour="lanjut" {href}>
	<span class="ar" aria-hidden="true" lang="ar">اقرأ</span>
	<span class="door" aria-hidden="true"><Icon name="book" size={18} /></span>
	<span class="tx">
		<span class="k">{sess.active ? tr('Sesi baca berjalan', 'Reading session running') : last.s ? tr('Lanjut baca', 'Continue reading') : tr('Mulai baca', 'Start reading')}</span>
		<b class="disp">{name} <span class="num">{target.a}</span></b>
		<small>{sess.active ? tr('Ketuk untuk kembali', 'Tap to go back') : when}</small>
	</span>
	{#if goal}
		<span class="ring" role="img" aria-label={tr(`Target hari ini ${amount} dari ${goal}`, `Today ${amount} of ${goal}`)}>
			<svg viewBox="0 0 24 24">
				<circle cx="12" cy="12" r="9.5" class="trk" />
				{#if p}<circle cx="12" cy="12" r="9.5" class="arc" pathLength="100" stroke-dasharray="{p * 100} 100" />{/if}
			</svg>
			<span class="num">{amount}/{goal}</span>
		</span>
	{/if}
</a>

<style>
	.lanjut {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 12px;
		margin-top: 10px;
		padding: 14px 14px 14px 15px;
		background: linear-gradient(150deg, var(--gold-soft), var(--card) 70%);
		border-color: color-mix(in srgb, var(--gold) 22%, var(--line));
		color: var(--ink);
		text-decoration: none;
	}
	.ar {
		position: absolute;
		z-index: -1;
		right: -8px;
		bottom: -26px;
		font-family: var(--f-ar);
		font-size: 64px;
		line-height: 1;
		color: var(--gold);
		opacity: 0.09;
	}
	/* ikon dalam pintu lengkung emas, motif ubin pintu di seluruh app */
	.door {
		width: 40px;
		height: 45px;
		flex: none;
		display: grid;
		place-items: center;
		padding-top: 4px;
		border-radius: 999px 999px 10px 10px;
		background: var(--gold);
		color: #fff;
		box-shadow: 0 6px 14px -8px color-mix(in srgb, var(--gold) 80%, transparent);
	}
	.tx {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.k {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--gold-ink);
	}
	.tx b {
		font-size: 18px;
		font-weight: 500;
		line-height: 1.15;
	}
	.tx small {
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	.ring {
		position: relative;
		margin-left: auto;
		width: 40px;
		height: 40px;
		flex: none;
	}
	.ring svg {
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
	}
	.trk,
	.arc {
		fill: none;
		stroke-width: 3;
	}
	.trk {
		stroke: color-mix(in srgb, var(--gold) 20%, var(--card));
	}
	.arc {
		stroke: var(--gold);
		stroke-linecap: round;
	}
	.ring .num {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 10px;
		font-weight: 800;
		color: var(--gold-ink);
	}
</style>
