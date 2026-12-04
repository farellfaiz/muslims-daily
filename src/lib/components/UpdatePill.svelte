<script lang="ts">
	import { fly } from 'svelte/transition';
	import Icon from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { update } from '#lib/state/update.svelte.ts';

	import { page } from '$app/state';

	/**
	 * Pil kecil saat versi baru siap dan aplikasi sedang dipakai: satu ketuk untuk memakainya sekarang.
	 * Setelah app berganti versi (termasuk diam-diam di latar): "Diperbarui ke vX" sekali, setelah splash
	 * hilang, dengan tautan ke Changelog. Hilang sendiri setelah 10 detik atau saat Changelog dibuka.
	 */
	let splashGone = $state(typeof window !== 'undefined' && !!window.__splashGone);
	$effect(() => {
		if (splashGone) return;
		const on = () => (splashGone = true);
		addEventListener('splash:gone', on, { once: true });
		return () => removeEventListener('splash:gone', on);
	});
	const showUpdated = $derived(!!update.updatedTo && splashGone && !update.ready && !page.url.pathname.startsWith('/lainnya/changelog'));
	$effect(() => {
		if (!update.updatedTo) return;
		if (page.url.pathname.startsWith('/lainnya/changelog')) return update.dismissUpdated();
		if (!showUpdated) return;
		const id = setTimeout(() => update.dismissUpdated(), 10_000);
		return () => clearTimeout(id);
	});
</script>

{#if showUpdated}
	<a class="pill press" href="/lainnya/changelog" transition:fly={{ y: 16, duration: 280 }}>
		<span class="ic" aria-hidden="true"><Icon name="stars" size={14} /></span>
		<span class="tx">{tr(`Sudah di-update ke v${update.updatedTo}`, `Updated to v${update.updatedTo}`)}</span>
		<span class="go">{tr('Lihat yang baru', "See what's new")}</span>
	</a>
{:else if update.ready}
	<button class="pill press" onclick={() => update.apply()} transition:fly={{ y: 16, duration: 280 }}>
		<span class="ic" aria-hidden="true"><Icon name="restore" size={14} /></span>
		<span class="tx">{tr('Versi baru siap', 'A new version is ready')}</span>
		<span class="go">{tr('Muat ulang', 'Reload')}</span>
	</button>
{/if}

<style>
	.pill {
		text-decoration: none;
		position: fixed;
		left: 50%;
		bottom: calc(100px + var(--safe-b));
		z-index: 65;
		translate: -50% 0;
		display: flex;
		align-items: center;
		gap: 10px;
		max-width: calc(100% - 32px);
		padding: 6px 6px 6px 8px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--paper);
		font-size: 13px;
		font-weight: 600;
		white-space: nowrap;
		box-shadow: 0 12px 28px -14px rgba(20, 35, 55, 0.6);
	}
	.ic {
		width: 26px;
		height: 26px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgb(255 255 255 / 0.14);
	}
	.tx {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.go {
		flex: none;
		padding: 6px 12px;
		border-radius: 999px;
		background: var(--peach-sun);
		color: #3a1d10;
		font-weight: 800;
	}
</style>
