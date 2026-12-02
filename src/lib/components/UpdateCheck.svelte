<script lang="ts">
	import Icon from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { update } from '#lib/state/update.svelte.ts';

	/**
	 * Cek pembaruan dan pasang versi baru (Lainnya > Penyimpanan offline dan Changelog). Biasanya app sudah
	 * memperbarui diri sendiri; tombol ini untuk yang ingin memastikan sekarang juga.
	 */
	const s = $derived(update.status);
	const busy = $derived(s === 'checking' || s === 'downloading');
	const note = $derived(
		update.ready
			? tr('Versi baru sudah diunduh. Pasang sekarang, app dimuat ulang sebentar.', 'The new version is downloaded. Install now; the app reloads briefly.')
			: s === 'checking'
				? tr('Memeriksa versi terbaru…', 'Checking for the latest version…')
				: s === 'downloading'
					? tr('Ada versi baru, sedang diunduh…', 'A new version is available, downloading…')
					: s === 'latest'
						? tr('Sudah versi terbaru.', "You're on the latest version.")
						: s === 'offline'
							? tr('Tidak ada internet. Coba lagi nanti.', 'No internet. Try again later.')
							: s === 'error'
								? tr('Belum bisa memeriksa. Coba lagi nanti.', "Couldn't check right now. Try again later.")
								: tr('App biasanya memperbarui diri sendiri.', 'The app usually updates itself.')
	);
</script>

<section class="card upd" class:ready={update.ready} aria-live="polite">
	<span class="ico" aria-hidden="true">
		{#if busy}<span class="spin"></span>{:else if s === 'latest' && !update.ready}<Icon name="checkCircle" size={20} />{:else}<Icon name="restore" size={19} />{/if}
	</span>
	<span class="tx">
		<span class="t">Muslims Daily <span class="num">v{__APP_VERSION__}</span></span>
		<span class="n" class:ok={s === 'latest' && !update.ready}>{note}</span>
	</span>
	{#if update.ready}
		<button class="btn pri press" onclick={() => update.apply()}>{tr('Pasang sekarang', 'Install now')}</button>
	{:else}
		<button class="btn press" disabled={busy} onclick={() => update.check()}>
			{s === 'checking' ? tr('Memeriksa…', 'Checking…') : s === 'downloading' ? tr('Mengunduh…', 'Downloading…') : tr('Cek pembaruan', 'Check for updates')}
		</button>
	{/if}
</section>

<style>
	.upd {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 14px 14px 16px;
	}
	.ico {
		width: 36px;
		height: 36px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 11px;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.ready .ico {
		background: var(--teal-soft);
		color: var(--teal-ink);
	}
	.spin {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		border: 2.2px solid color-mix(in srgb, var(--navy) 25%, transparent);
		border-top-color: var(--navy);
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin {
		to {
			rotate: 360deg;
		}
	}
	.tx {
		flex: 1;
		min-width: 0;
	}
	.t {
		display: block;
		font-size: 15px;
		font-weight: 600;
	}
	.t .num {
		color: var(--ink2);
		font-weight: 600;
	}
	.n {
		display: block;
		margin-top: 2px;
		font-size: 12.5px;
		line-height: 1.45;
		color: var(--ink2);
	}
	.n.ok {
		color: var(--teal-ink);
	}
	.btn {
		flex: none;
		padding: 10px 14px;
		border-radius: 13px;
		background: var(--sunk);
		color: var(--navy);
		font-size: 13px;
		font-weight: 700;
		white-space: nowrap;
	}
	.btn:disabled {
		opacity: 0.7;
	}
	.btn.pri {
		background: var(--teal-ink);
		color: var(--card);
	}
	@media (prefers-reduced-motion: reduce) {
		.spin {
			animation-duration: 2s;
		}
	}
</style>
