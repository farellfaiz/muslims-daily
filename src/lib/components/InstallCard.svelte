<script lang="ts">
	import { slide } from 'svelte/transition';
	import { cubicIn } from 'svelte/easing';
	import { install } from '#lib/state/install.svelte.ts';
	import { tr } from '#lib/i18n.svelte.ts';

	// Kunjungan pertama: perkenalan. Kunjungan kelima: pengingat untuk yang sudah sering mampir.
	const again = $derived(install.visits > 1);
	const cta = $derived(install.platform === 'prompt' ? tr('Install', 'Install') : tr('Lihat caranya', 'Show me how'));

	// animasi tutup: kartu mengecil dan memudar, lalu tingginya melipat supaya konten di bawahnya naik halus.
	// Untuk animasi keluar t berjalan 1 → 0 lewat easing(1 - p); cubicIn membuatnya langsung bergerak saat diketuk
	// dan melambat di akhir.
	function close(node: HTMLElement) {
		const fold = slide(node, { duration: 380 });
		return {
			duration: 380,
			easing: cubicIn,
			css: (t: number, u: number) => `${fold.css?.(t, u) ?? ''};opacity:${Math.min(1, t * 1.6)};transform:scale(${0.94 + 0.06 * t});`
		};
	}
</script>

{#if install.offer}
	<!-- kartu putih: ikon + teks di atas, dua tombol sejajar selebar kartu di bawah -->
	<aside class="card offer" aria-label={tr('Install aplikasi', 'Install the app')} out:close>
		<div class="top">
			<img src="/icons/icon-192.png" alt="" width="44" height="44" />
			<div class="grow">
			<div class="t">{again ? tr('Sudah lima kali mampir', "You've stopped by five times") : tr('Install di home screen', 'Add to your home screen')}</div>
			<p>
				{again
					? tr(
							'Install Muslims Daily supaya jadwal salat tinggal sekali ketuk.',
							'Install Muslims Daily and your prayer times are one tap away.'
						)
					: tr(
							'Jadwal salat tinggal sekali ketuk, tampil layar penuh, dan tetap jalan tanpa internet.',
							'Prayer times one tap away, full screen, and it still works offline.'
						)}
			</p>
			</div>
		</div>
		<div class="acts">
			<button class="later press" onclick={() => install.dismiss()}>{tr('Nanti saja', 'Not now')}</button>
			<button class="go press" onclick={() => install.ask()}>{cta}</button>
		</div>
	</aside>
{/if}

<style>
	.offer {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		padding: 14px;
		margin-top: 14px;
		animation: rise 0.4s var(--ease) backwards;
	}
	/* cahaya biru tipis dari kanan atas */
	.offer::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 0;
		background: radial-gradient(110% 90% at 100% 0%, color-mix(in srgb, var(--navy-soft) 80%, transparent), transparent 60%);
	}
	.top {
		display: flex;
		gap: 12px;
		align-items: flex-start;
	}
	img {
		border-radius: 12px;
		flex: none;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.t {
		font-weight: 700;
		font-size: 14.5px;
		color: var(--ink);
	}
	p {
		margin: 2px 0 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--ink2);
	}
	.acts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 12px;
	}
	.acts button {
		height: 40px;
		border-radius: 999px;
		font-weight: 700;
		font-size: 13px;
		transition: background 0.2s var(--ease);
	}
	.later {
		background: var(--sunk);
		color: var(--ink2);
	}
	.later:hover {
		background: color-mix(in srgb, var(--ink) 8%, var(--sunk));
	}
	.go {
		background: var(--navy);
		color: var(--on-navy);
	}
</style>
