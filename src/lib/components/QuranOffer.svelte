<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { formatSize, netKind, remainingBytes, SURAT_COUNT } from '#lib/offline.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { offline } from '#lib/state/offline.svelte.ts';
	import { tour } from '#lib/state/tour.svelte.ts';

	/**
	 * Tawaran sekali untuk menyimpan semua surat, setelah inti aplikasi tersimpan. Ditunda selama onboarding
	 * atau tour supaya tidak menumpuk di atasnya. Progres penyimpanannya tampil sebagai cincin di tombol
	 * Lainnya (BottomNav.svelte) dan di halaman Penyimpanan offline.
	 */
	let open = $state(false);
	$effect(() => {
		if (offline.offerPending && !tour.fresh && !tour.active && !open) {
			open = true;
			offline.markOffered();
		}
	});
	const conn = typeof navigator !== 'undefined' ? (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection : undefined;
	const net = netKind(conn);
	const size = $derived(formatSize(remainingBytes(offline.quran, __QURAN_BYTES__), isEn()));
	const save = () => {
		open = false;
		offline.saveQuran();
	};
</script>

<Sheet bind:open title={tr("Simpan Al-Qur'an untuk dibaca offline?", 'Save the Quran to read offline?')}>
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
	<button class="btn ghost press" onclick={() => (open = false)}>{tr('Saat dibuka saja', 'Only when I open them')}</button>
	<p class="hint">{tr('Bisa diubah nanti di Lainnya', 'You can change this later in More')}</p>
</Sheet>

<style>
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
