<script lang="ts">
	import Icon from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { offline } from '#lib/state/offline.svelte.ts';

	/**
	 * Kartu di atas Lainnya yang menjelaskan cincin di tombol Lainnya (pengguna awam tidak tahu artinya).
	 * - Mengunduh inti aplikasi: cincin berisi persen. Selalu tampil, tidak bisa ditutup.
	 * - Selesai: "Siap dipakai tanpa internet", sekali saja. Hilang lewat "Oke, mengerti" (dengan animasi)
	 *   atau setelah Lainnya ditinggalkan; setelah itu statusnya cukup di baris Penyimpanan offline.
	 */
	const installing = $derived(offline.installing);
	const done = $derived(!installing && offline.notice);
	const pct = $derived(Math.round(offline.progress * 100));

	// kartu selesai sudah terlihat: dianggap dibaca begitu halaman ini ditinggalkan
	let sawDone = false;
	$effect(() => {
		if (done) sawDone = true;
	});
	$effect(() => () => {
		if (sawDone) offline.ackNotice();
	});

	// tutup: memudar sambil naik sedikit, lalu tingginya menyusut supaya isi di bawahnya ikut naik pelan
	let el = $state<HTMLElement>();
	let leaving = $state(false);
	function dismiss() {
		if (!el || leaving) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return offline.ackNotice();
		el.style.maxHeight = `${el.offsetHeight}px`;
		void el.offsetHeight;
		leaving = true;
		setTimeout(() => offline.ackNotice(), 480);
	}
</script>

{#if installing || done}
	<section class="oc" class:done class:wait={offline.waiting && installing} class:leaving bind:this={el} role="status" aria-live="polite">
		<div class="row">
			<div class="ring" aria-hidden="true">
				<svg viewBox="0 0 64 64">
					<circle class="t" cx="32" cy="32" r="28" />
					<circle class="a" cx="32" cy="32" r="28" pathLength="100" stroke-dasharray="{done ? 100 : Math.max(2, pct)} 100" />
				</svg>
				{#if done}<Icon name="check" size={26} stroke={2.4} />{:else}<span class="num">{pct}<small>%</small></span>{/if}
			</div>
			<div class="tx">
				<h2>
					{done
						? tr('Siap dipakai tanpa internet', 'Ready to use offline')
						: offline.waiting
							? tr('Menunggu internet', 'Waiting for internet')
							: tr('Menyiapkan offline', 'Getting ready for offline')}
				</h2>
				<p>
					{done
						? tr(
								'Jadwal salat, doa, dan dzikir sudah tersimpan. Kalau sinyal hilang, semuanya tetap bisa dibuka.',
								'Prayer times, duas, and dhikr are saved. If you lose signal, everything still opens.'
							)
						: offline.waiting
							? tr('Lanjut sendiri begitu tersambung. App tetap bisa dipakai.', 'Continues once you are back online. You can keep using the app.')
							: tr('Jadwal salat, doa, dan dzikir sedang disimpan ke HP.', 'Prayer times, duas, and dhikr are being saved to your phone.')}
				</p>
			</div>
		</div>
		{#if done}
			<div class="acts">
				<button class="ok press" onclick={dismiss}>{tr('Oke, mengerti', 'Got it')}</button>
				<a class="more press" href="/lainnya/penyimpanan">{tr('Lihat penyimpanan', 'See storage')}<Icon name="chevron" size={14} stroke={2.4} /></a>
			</div>
		{/if}
	</section>
{/if}

<style>
	/* Langit lembut dengan bukit krem seperti hero Beranda; selesai: langit teal. */
	.oc {
		position: relative;
		overflow: hidden;
		margin: 18px 0 14px;
		padding: 18px;
		border-radius: 24px;
		border: 1px solid var(--line);
		background: linear-gradient(160deg, var(--card) 0%, color-mix(in srgb, var(--navy-soft) 55%, var(--card)) 58%, var(--navy-soft) 100%);
		box-shadow: var(--shadow);
		transition:
			opacity 0.22s var(--ease),
			transform 0.22s var(--ease),
			max-height 0.32s var(--ease) 0.14s,
			margin 0.32s var(--ease) 0.14s,
			padding 0.32s var(--ease) 0.14s,
			border-width 0.32s 0.14s;
	}
	.oc::before,
	.oc::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}
	.oc::before {
		right: -46px;
		bottom: -62px;
		width: 190px;
		height: 110px;
		background: var(--cream);
	}
	.oc::after {
		right: 52px;
		bottom: -78px;
		width: 150px;
		height: 96px;
		background: color-mix(in srgb, var(--peach-sun) 10%, var(--cream));
	}
	.oc.done {
		border-color: transparent;
		background: linear-gradient(160deg, color-mix(in srgb, var(--teal-soft) 40%, var(--card)) 0%, var(--teal-soft) 70%, color-mix(in srgb, var(--teal) 14%, var(--teal-soft)) 100%);
	}
	.oc.done::before {
		background: color-mix(in srgb, var(--card) 55%, var(--teal-soft));
	}
	.oc.done::after {
		background: color-mix(in srgb, var(--card) 25%, var(--teal-soft));
	}
	.oc.leaving {
		opacity: 0;
		transform: translateY(-6px) scale(0.97);
		max-height: 0 !important;
		margin-top: 0;
		margin-bottom: 0;
		padding-top: 0;
		padding-bottom: 0;
		border-width: 0;
	}
	.row,
	.acts {
		position: relative;
		z-index: 1;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.ring {
		position: relative;
		flex: none;
		width: 62px;
		height: 62px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		color: var(--navy);
		background: color-mix(in srgb, var(--card) 75%, transparent);
		box-shadow: 0 6px 16px -10px var(--nav-shadow);
	}
	.ring svg {
		position: absolute;
		inset: 0;
		rotate: -90deg;
	}
	.ring circle {
		fill: none;
		stroke-width: 4.5;
	}
	.ring .t {
		stroke: var(--sunk);
	}
	.ring .a {
		stroke: var(--peach-sun);
		stroke-linecap: round;
		transition: stroke-dasharray 0.3s linear;
	}
	.wait .ring .a {
		stroke: var(--ink3);
	}
	.done .ring {
		color: var(--teal-ink);
		background: var(--card);
	}
	.done .ring .t {
		stroke: color-mix(in srgb, var(--teal) 14%, transparent);
	}
	.done .ring .a {
		stroke: var(--teal-ink);
	}
	.num {
		font-family: var(--f-disp);
		font-size: 19px;
		color: var(--ink);
	}
	.num small {
		font-size: 11px;
		margin-left: 1px;
		color: var(--ink2);
	}
	.tx {
		flex: 1;
		min-width: 0;
	}
	h2 {
		margin: 0;
		font-family: var(--f-disp);
		font-weight: 500;
		font-size: 19px;
		line-height: 1.2;
		letter-spacing: -0.01em;
		color: var(--ink);
	}
	p {
		margin: 4px 0 0;
		font-size: 13px;
		line-height: 1.5;
		color: var(--ink2);
	}
	.done h2,
	.done p {
		color: var(--teal-ink);
	}
	.done p {
		opacity: 0.88;
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 14px;
	}
	.ok {
		padding: 11px 18px;
		border-radius: 14px;
		background: var(--teal-ink);
		color: var(--card);
		font-size: 13.5px;
		font-weight: 700;
	}
	.more {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		padding: 11px 6px;
		font-size: 13px;
		font-weight: 700;
		color: var(--teal-ink);
		text-decoration: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.oc {
			transition: none;
		}
	}
</style>
