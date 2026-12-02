<script lang="ts">
	import { fly } from 'svelte/transition';
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import { formatSize, netKind, remainingBytes, SURAT_COUNT } from '#lib/offline.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { offline } from '#lib/state/offline.svelte.ts';
	import { tour } from '#lib/state/tour.svelte.ts';

	/**
	 * Pil "Menyiapkan offline" di pemasangan pertama (lalu "Siap dipakai tanpa internet"), pil progres
	 * saat menyimpan semua surat, dan lembar tawaran simpan Al-Qur'an. Tawaran ditunda selama onboarding
	 * atau tour supaya tidak menumpuk di atasnya.
	 */
	const p = $derived(offline.pill);
	const ring = $derived(p === 'quran' ? offline.quran / SURAT_COUNT : offline.progress);
	const title = $derived(
		offline.waiting && (p === 'core' || p === 'quran')
			? tr('Menunggu internet', 'Waiting for internet')
			: p === 'core'
				? tr('Menyiapkan offline', 'Getting ready for offline')
				: p === 'core-done'
					? tr('Siap dipakai tanpa internet', 'Ready to use offline')
					: p === 'quran'
						? tr("Menyimpan Al-Qur'an", 'Saving the Quran')
						: tr("Al-Qur'an tersimpan", 'Quran saved')
	);
	const sub = $derived(
		p === 'core'
			? offline.waiting
				? tr('Lanjut sendiri begitu tersambung', 'Continues once you are back online')
				: tr('Supaya tetap jalan tanpa internet', 'So it keeps working without internet')
			: p === 'core-done'
				? tr('Jadwal, doa, dan dzikir sudah tersimpan', 'Prayer times, duas, and dhikr are saved')
				: p === 'quran'
					? tr(`${offline.quran} dari ${SURAT_COUNT} surat`, `${offline.quran} of ${SURAT_COUNT} surahs`)
					: tr('Semua surat bisa dibaca offline', 'Every surah can be read offline')
	);
	const done = $derived(p === 'core-done' || p === 'quran-done');

	// lembar tawaran: setelah inti siap, tidak selama onboarding atau tour
	let offerOpen = $state(false);
	$effect(() => {
		if (offline.offerPending && !tour.fresh && !tour.active && !offerOpen) {
			offerOpen = true;
			offline.markOffered();
		}
	});
	const conn = (typeof navigator !== 'undefined' ? (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection : undefined);
	const net = netKind(conn);
	const size = $derived(formatSize(remainingBytes(offline.quran, __QURAN_BYTES__), isEn()));
	const save = () => {
		offerOpen = false;
		offline.saveQuran();
	};
</script>

{#if p !== 'off'}
	<div class="pill" class:done class:wait={offline.waiting && !done} role="status" transition:fly={{ y: 16, duration: 280 }}>
		{#if done}
			<span class="ok" aria-hidden="true"><Icon name="check" size={17} stroke={2.4} /></span>
		{:else}
			<svg class="ring" viewBox="0 0 36 36" aria-hidden="true">
				<circle cx="18" cy="18" r="15" class="t" />
				<circle cx="18" cy="18" r="15" class="a" pathLength="100" stroke-dasharray="{Math.max(2, ring * 100)} 100" />
			</svg>
		{/if}
		<span class="tx"><b>{title}</b><small>{sub}</small></span>
		{#if !done && (p === 'quran' || offline.total)}<span class="pct num">{Math.round(ring * 100)}%</span>{/if}
	</div>
{/if}

<Sheet bind:open={offerOpen} title={tr("Simpan Al-Qur'an untuk dibaca offline?", 'Save the Quran to read offline?')}>
	<p class="body">
		{tr(
			`Semua ${SURAT_COUNT} surat disimpan di HP. Setelah itu bisa dibaca kapan saja walau tanpa sinyal.`,
			`All ${SURAT_COUNT} surahs are saved on your phone, so you can read them anytime, even with no signal.`
		)}
	</p>
	<div class="chips">
		<span class="chip">{tr(`Sekitar ${size}`, `About ${size}`)}</span>
		{#if net === 'wifi'}<span class="chip">{tr('Wi-Fi terdeteksi', 'On Wi-Fi')}</span>{/if}
		{#if net === 'cellular'}<span class="chip warn">{tr('Pakai data seluler', 'Using mobile data')}</span>{/if}
		{#if net === 'saver'}<span class="chip warn">{tr('Mode hemat data aktif', 'Data saver is on')}</span>{/if}
	</div>
	<button class="btn pri press" onclick={save}>{tr('Simpan semua', 'Save all')}</button>
	<button class="btn ghost press" onclick={() => (offerOpen = false)}>{tr('Saat dibuka saja', 'Only when I open them')}</button>
	<p class="hint">{tr('Bisa diubah nanti di Lainnya', 'You can change this later in More')}</p>
</Sheet>

<style>
	.pill {
		position: fixed;
		left: 50%;
		bottom: calc(14px + var(--safe-b) + var(--nav-h) + 10px);
		z-index: 64;
		translate: -50% 0;
		width: calc(min(430px, 100%) - 28px);
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		border-radius: 18px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: 0 14px 30px -16px var(--nav-shadow);
	}
	.ring {
		width: 34px;
		height: 34px;
		flex: none;
		rotate: -90deg;
	}
	.ring circle {
		fill: none;
		stroke-width: 4;
	}
	.ring .t {
		stroke: var(--sunk);
	}
	.ring .a {
		stroke: var(--navy);
		stroke-linecap: round;
		transition: stroke-dasharray 0.3s linear;
	}
	.wait .ring .a {
		stroke: var(--ink3);
	}
	.ok {
		width: 34px;
		height: 34px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--teal-soft);
		color: var(--teal-ink);
	}
	.tx {
		flex: 1;
		min-width: 0;
	}
	.tx b {
		display: block;
		font-size: 14px;
	}
	.tx small {
		display: block;
		font-size: 12px;
		color: var(--ink2);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pct {
		font-size: 13px;
		font-weight: 700;
		color: var(--navy);
	}
	.body {
		font-size: 14px;
		line-height: 1.6;
		color: var(--ink2);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 14px;
	}
	.chip {
		font-size: 12px;
		font-weight: 700;
		padding: 5px 10px;
		border-radius: 10px;
		background: var(--sunk);
		color: var(--navy);
	}
	.chip.warn {
		background: color-mix(in srgb, var(--gold) 16%, transparent);
		color: var(--gold);
	}
	.btn {
		display: block;
		width: 100%;
		padding: 14px 0;
		border-radius: 16px;
		font-size: 15px;
		font-weight: 700;
		text-align: center;
	}
	.btn.pri {
		margin-top: 20px;
		background: var(--navy);
		color: var(--on-navy);
	}
	.btn.ghost {
		margin-top: 6px;
		color: var(--navy);
	}
	.hint {
		margin-top: 4px;
		text-align: center;
		font-size: 12px;
		color: var(--ink3);
	}
</style>
