<script lang="ts">
	import Icon from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { update } from '#lib/state/update.svelte.ts';

	/**
	 * Bilah versi + cek update (Lainnya > Tentang, menyatu di bawah kartunya; Penyimpanan offline sebagai kartu
	 * sendiri). Biasanya app sudah meng-update diri sendiri; tombol ini untuk yang ingin memastikan sekarang juga.
	 * Semua animasinya transform/opacity, jadi dikerjakan GPU.
	 */
	let { card = false }: { card?: boolean } = $props();

	const s = $derived(update.status);
	const busy = $derived(s === 'checking' || s === 'downloading');
	const ok = $derived(s === 'latest' && !update.ready);
	const v = `v${__APP_VERSION__}`;
	const note = $derived(
		update.ready
			? tr('Update siap di-install', 'Update ready to install')
			: s === 'checking'
				? tr('Mengecek update…', 'Checking for updates…')
				: s === 'downloading'
					? tr('Mengunduh update…', 'Downloading the update…')
					: s === 'latest'
						? tr('sudah terbaru', 'up to date')
						: s === 'offline'
							? tr('tidak ada internet', 'no internet')
							: s === 'error'
								? tr('belum bisa dicek', "couldn't check")
								: tr('update otomatis', 'updates automatically')
	);
	// versi ikut ditampilkan, kecuali saat sedang bekerja atau siap install (kalimatnya sudah lengkap)
	const withVer = $derived(!update.ready && !busy);
</script>

<div class="upd" class:card class:ready={update.ready} class:busy class:ok>
	<span class="dot" aria-hidden="true"><i></i></span>
	<span class="tx" aria-live="polite">
		{#key note}
			<span class="lab">
				{#if withVer}<b class="num">{v}</b> <span class="sep">·</span> {/if}{note}
			</span>
		{/key}
	</span>
	{#if update.ready}
		<button class="act go press" onclick={() => update.apply()}>{tr('Install', 'Install')}</button>
	{:else}
		<button class="act press" disabled={busy} onclick={() => update.check()} aria-label={tr('Cek update', 'Check for updates')}>
			<span class="ic">
				{#if busy}
					<!-- saat mengecek: cincin tipis dengan satu busur yang berputar (border HTML, diputar GPU) -->
					<span class="ring-spin" aria-hidden="true"></span>
				{:else if ok}
					{#key s}<span class="pop"><Icon name="check" size={15} stroke={2.4} /></span>{/key}
				{:else}
					<Icon name="restore" size={15} stroke={2.2} />
				{/if}
			</span>
			{busy ? tr('Mengecek', 'Checking') : tr('Cek update', 'Check')}
		</button>
	{/if}
</div>

<style>
	.upd {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 48px;
		padding: 8px 10px 8px 16px;
		border-top: 1px solid var(--line);
		overflow: hidden;
		isolation: isolate;
	}
	.upd.card {
		border: 1px solid var(--line);
		border-radius: var(--r-md);
		background: var(--card);
		box-shadow: var(--shadow);
	}
	/* lapisan warna di belakang: krem lembut biasa, emas saat update siap (berganti lewat opacity) */
	.upd::before,
	.upd::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		transition: opacity 0.5s var(--ease);
	}
	.upd::before {
		background: color-mix(in srgb, var(--cream) 55%, transparent);
	}
	.upd::after {
		background: var(--gold-soft);
		opacity: 0;
	}
	.upd.ready::after {
		opacity: 1;
	}

	/* titik status: teal, berdenyut saat bekerja, emas saat update siap */
	.dot {
		position: relative;
		flex: none;
		width: 8px;
		height: 8px;
	}
	.dot i,
	.dot::after {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: var(--teal);
		transition: background 0.4s;
	}
	.dot::after {
		content: '';
		opacity: 0;
	}
	.busy .dot i,
	.busy .dot::after {
		background: var(--navy-2);
	}
	.busy .dot::after {
		animation: ping 1.2s ease-out infinite;
	}
	.ok .dot i {
		animation: pop 0.45s cubic-bezier(0.3, 1.6, 0.5, 1);
	}
	.ready .dot i,
	.ready .dot::after {
		background: var(--gold);
	}
	.ready .dot::after {
		animation: ping 1.8s ease-out infinite;
	}
	@keyframes ping {
		from {
			transform: scale(1);
			opacity: 0.6;
		}
		to {
			transform: scale(3);
			opacity: 0;
		}
	}
	@keyframes pop {
		from {
			transform: scale(0.3);
		}
	}

	.tx {
		position: relative;
		flex: 1;
		min-width: 0;
		height: 20px;
		font-size: 12.5px;
		color: var(--ink2);
	}
	/* teks status berganti dengan naik dan memudar */
	.lab {
		position: absolute;
		inset: 0;
		line-height: 20px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		animation: lab-in 0.35s var(--ease) both;
	}
	@keyframes lab-in {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}
	.lab b {
		font-weight: 700;
		color: var(--ink);
	}
	.sep {
		color: var(--ink3);
	}
	.ok .lab {
		color: var(--teal-ink);
	}
	.ready .lab {
		color: var(--gold-ink);
		font-weight: 700;
	}

	.act {
		position: relative;
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 12px;
		border-radius: 999px;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--navy);
		white-space: nowrap;
		overflow: hidden;
	}
	.act:not(.go) {
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.act:disabled {
		cursor: default;
	}
	.ic {
		display: inline-grid;
		place-items: center;
	}
	/* bar melingkar: lintasan pudar + satu busur warna penuh, ikut warna teks tombol */
	.ring-spin {
		display: block;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		border: 2.2px solid color-mix(in srgb, currentColor 22%, transparent);
		border-top-color: currentColor;
		animation:
			ring-in 0.25s var(--ease) both,
			spin 0.8s linear infinite;
	}
	@keyframes ring-in {
		from {
			opacity: 0;
		}
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	.pop {
		display: inline-grid;
		color: var(--teal-ink);
		animation: pop 0.45s cubic-bezier(0.3, 1.6, 0.5, 1);
	}
	/* tombol Install: navy, masuk sambil membesar, kilau tipis lewat sesekali */
	.act.go {
		padding: 0 16px;
		background: var(--navy);
		color: var(--on-navy);
		animation: go-in 0.45s cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}
	.act.go::after {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		width: 60%;
		background: linear-gradient(100deg, transparent, rgb(255 255 255 / 0.35), transparent);
		transform: translateX(-120%);
		animation: sheen 3.2s ease-in-out 0.8s infinite;
	}
	@keyframes go-in {
		from {
			opacity: 0;
			transform: scale(0.7);
		}
	}
	@keyframes sheen {
		0%,
		55% {
			transform: translateX(-120%);
		}
		100% {
			transform: translateX(260%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.busy .dot::after,
		.ready .dot::after,
		.act.go::after {
			animation: none;
		}
		.ring-spin {
			animation-duration: 0.25s, 2s;
		}
	}
</style>
