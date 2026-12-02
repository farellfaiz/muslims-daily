<script lang="ts">
	import { navigating, page } from '$app/state';
	import Icon, { type IconName } from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { ibadahPrefs } from '#lib/state/app.svelte.ts';
	import { bacaSesi, bacaUI, mulaiBaca } from '#lib/state/baca.svelte.ts';

	// $derived supaya label ikut berganti saat bahasa diubah
	const items: { href: string; label: string; icon: IconName }[] = $derived([
		{ href: '/', label: tr('Beranda', 'Home'), icon: 'home' },
		{ href: '/tracker', label: tr('Laporan', 'Report'), icon: 'grid' },
		{ href: '/quran', label: 'Quran', icon: 'book' },
		{ href: '/doa', label: tr('Doa', 'Duas'), icon: 'dua' },
		{ href: '/lainnya', label: tr('Lainnya', 'More'), icon: 'dots' }
	]);

	// Pakai tujuan navigasi selagi halaman dimuat, supaya pil langsung bergerak saat tab diketuk.
	const path = $derived(navigating.to?.url.pathname ?? page.url.pathname);
	const activeIdx = $derived(items.findIndex((it) => (it.href === '/' ? path === '/' : path.startsWith(it.href))));

	// Di halaman surat (bila Al-Qur'an dicatat dan belum ada sesi): tab Quran menjadi tombol "Mulai baca".
	// Empat tab lain tetap ada; ketuk memulai sesi dari ayat di garis baca, bukan berpindah halaman.
	const goMode = $derived(
		/^\/quran\/\d+/.test(path) && !!bacaUI.at && !bacaSesi.value.active && ibadahPrefs.value.setup && ibadahPrefs.value.tracked.includes('quran')
	);
	const startHere = (e: MouseEvent) => {
		if (!goMode || !bacaUI.at) return;
		e.preventDefault();
		mulaiBaca(bacaUI.at.s, bacaUI.at.a);
	};
</script>

<!--
	Pil melebar: hanya tab aktif yang menampilkan label. Tab lain cukup ikon,
	jadi lima tab tetap lega. Label tab nonaktif disembunyikan secara visual saja
	(transparan), sehingga pembaca layar tetap membacanya sebagai nama tautan.

	Semua gerak memakai transform dan opacity saja (dihitung dari indeks lewat variabel CSS), bukan
	lebar atau flex-grow. Dengan begitu animasinya dijalankan GPU dan tetap mulus walau halaman baru
	sedang dipasang di thread utama.
-->
<nav aria-label={tr('Navigasi utama', 'Main navigation')} data-tour="nav" style:--ai={activeIdx} style:--grow={activeIdx < 0 ? 1 : 2.4}>
	<span class="pill" class:hide={activeIdx < 0} class:gold={goMode} aria-hidden="true"></span>
	{#each items as it, i (it.href)}
		<a
			href={it.href}
			aria-current={i === activeIdx ? 'page' : undefined}
			style:--i={i}
			style:--on={i === activeIdx ? 1 : 0}
			style:--after={activeIdx >= 0 && i > activeIdx ? 1 : 0}
			onclick={it.href === '/quran' ? startHere : undefined}
			aria-label={it.href === '/quran' && goMode ? tr('Mulai baca, track progress', 'Start reading, track progress') : undefined}
		>
			{#if it.href === '/quran' && goMode}
				<span class="c"><span class="go" data-tour="mulai-baca"><span class="pl"><Icon name="play" size={12} /></span><span class="gt"><b>{tr('Mulai baca', 'Start reading')}</b><small>Track progress</small></span></span></span>
			{:else}
				<span class="c"><span class="g"><Icon name={it.icon} /><span class="txt">{it.label}</span></span></span>
			{/if}
		</a>
	{/each}
</nav>

<style>
	nav {
		position: fixed;
		z-index: 20;
		left: 50%;
		bottom: calc(14px + var(--safe-b));
		transform: translateX(-50%);
		width: calc(min(430px, 100%) - 28px);
		height: var(--nav-h);
		border-radius: 999px;
		background: var(--nav-bg);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		padding: 7px;
		box-shadow: 0 18px 40px -16px var(--nav-shadow);
		view-transition-name: bottom-nav;
		/* 100cqw di dalam nav = lebar isi nav, dasar hitungan posisi tab */
		container-type: inline-size;
	}
	.pill,
	a {
		/* lebar tab biasa (u) dan tab aktif (w-on); jarak antartab 2px */
		--u: calc((100cqw - 8px) / (4 + var(--grow)));
		--w-on: calc(var(--u) * var(--grow));
		position: absolute;
		top: 7px;
		bottom: 7px;
		left: 0;
		border-radius: 999px;
	}
	.pill {
		width: var(--w-on);
		background: var(--nav-active);
		transform: translateX(calc(7px + var(--ai) * (var(--u) + 2px)));
		transition:
			transform 0.45s var(--ease),
			opacity 0.25s;
		will-change: transform;
	}
	/* tab Quran sebagai "Mulai baca": alas emas lembut yang sesekali berkilau */
	.pill.gold {
		background: var(--gold-soft);
		animation: glint 3.6s ease-in-out infinite;
	}
	@keyframes glint {
		0%,
		72%,
		100% {
			box-shadow: 0 0 0 0 transparent;
		}
		82% {
			box-shadow: 0 0 0 4px color-mix(in srgb, var(--gold) 35%, transparent);
		}
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--gold-ink);
		animation: fade-in 0.3s var(--ease) both;
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	.pl {
		width: 28px;
		height: 28px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--gold);
		color: #fff;
		box-shadow: 0 2px 6px -2px color-mix(in srgb, var(--gold) 70%, transparent);
	}
	.pl :global(svg) {
		fill: #fff;
		stroke: none;
		margin-left: 1.5px;
	}
	.gt {
		display: flex;
		flex-direction: column;
		line-height: 1.1;
		white-space: nowrap;
	}
	.gt b {
		font-size: 12.5px;
		font-weight: 800;
	}
	.gt small {
		margin-top: 2px;
		font-size: 10px;
		font-weight: 700;
		opacity: 0.62;
	}
	.pill.hide {
		opacity: 0;
	}
	a {
		--w: calc(var(--u) + var(--on) * (var(--w-on) - var(--u)));
		width: var(--w);
		transform: translateX(calc(7px + var(--i) * (var(--u) + 2px) + var(--after) * (var(--w-on) - var(--u))));
		font-size: 12.5px;
		font-weight: 700;
		text-decoration: none;
		color: var(--nav-ink);
		transition:
			transform 0.45s var(--ease),
			color 0.3s var(--ease);
		will-change: transform;
	}
	a[aria-current='page'] {
		color: var(--ink);
	}
	/* Isi tab selebar tab aktif dan selalu berpusat di tengah tab, supaya tidak meloncat saat lebar tab berganti. */
	.c {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		width: var(--w-on);
		display: flex;
		align-items: center;
		justify-content: center;
		transform: translateX(calc((var(--w) - var(--w-on)) / 2));
		transition: transform 0.45s var(--ease);
		pointer-events: none;
	}
	/* Tab nonaktif: ikon (20px) yang berada di tengah, label tersembunyi di kanannya. */
	.g {
		display: inline-flex;
		align-items: center;
		transform: translateX(calc((1 - var(--on)) * (50% - 10px)));
		transition: transform 0.45s var(--ease);
	}
	.txt {
		margin-left: 7px;
		white-space: nowrap;
		opacity: var(--on);
		transition: opacity 0.15s var(--ease);
	}
	a[aria-current='page'] .txt {
		transition: opacity 0.25s 0.15s var(--ease);
	}
</style>
