<script lang="ts">
	import { navigating, page } from '$app/state';
	import Icon, { type IconName } from './Icon.svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { clock, ibadahPrefs } from '#lib/state/app.svelte.ts';
	import { clockText } from '#lib/baca.ts';
	import { bacaSesi, bacaUI, mulaiBaca } from '#lib/state/baca.svelte.ts';
	import { offline } from '#lib/state/offline.svelte.ts';
	import { update } from '#lib/state/update.svelte.ts';
	import { SURAT_COUNT } from '#lib/offline.ts';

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
		/^\/quran\/(\d+|mushaf)/.test(path) && !!bacaUI.at && !bacaSesi.value.active && ibadahPrefs.value.setup && ibadahPrefs.value.tracked.includes('quran')
	);
	// Mode Mushaf: sesi baca dilebur ke tab ini (cincin target + waktu, ketuk = selesai), supaya halaman mushaf
	// tidak makin pendek oleh bilah sesi. Layar penuh: navigasi ikut keluar layar.
	const onHal = $derived(path === '/quran/mushaf');
	const sessMode = $derived(onHal && bacaSesi.value.active && !!bacaUI.ring);
	const ring = $derived(bacaUI.ring ?? { amount: 0, goal: 0 });
	const ringReached = $derived(ring.goal > 0 && ring.amount >= ring.goal);
	const elapsed = $derived(sessMode ? clockText((clock.now?.getTime() ?? Date.now()) - bacaSesi.value.start) : '');
	const away = $derived(onHal && bacaUI.full);
	// Cincin progres offline di ikon Lainnya (halaman Penyimpanan ada di sana): saat mengunduh inti aplikasi atau
	// menyimpan semua surat, lalu teal sebentar saat selesai. Titik: kabar "Siap dipakai tanpa internet" belum
	// dilihat di Lainnya. Tidak ditampilkan di tab Lainnya sendiri, karena kartunya sudah ada di halaman itu.
	const ringP = $derived(offline.pill === 'quran' ? offline.quran / SURAT_COUNT : offline.pill === 'core' ? offline.progress : 1);
	// Pembaruan yang diunduh di latar (tanpa angka progres): busur yang berputar pelan.
	const updating = $derived(update.downloading && offline.pill === 'off');
	const ringOn = $derived(offline.pill !== 'off' || updating);
	const ringDone = $derived(offline.pill === 'core-done' || offline.pill === 'quran-done');
	const dotOn = $derived(offline.notice && !ringOn);
	const moreLabel = $derived(
		updating
			? tr('Lainnya, mengunduh update', 'More, downloading an update')
			: offline.pill === 'core' || offline.pill === 'quran'
			? offline.waiting
				? tr('Lainnya, menunggu internet', 'More, waiting for internet')
				: tr(`Lainnya, menyiapkan offline ${Math.round(ringP * 100)}%`, `More, getting ready for offline ${Math.round(ringP * 100)}%`)
			: ringDone || dotOn
				? tr('Lainnya, siap dipakai tanpa internet', 'More, ready to use offline')
				: undefined
	);
	const startHere = (e: MouseEvent) => {
		if (sessMode) {
			e.preventDefault();
			bacaUI.sheet = true;
			return;
		}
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
<nav aria-label={tr('Navigasi utama', 'Main navigation')} data-tour="nav" class:away inert={away} style:--ai={activeIdx} style:--grow={activeIdx < 0 ? 1 : sessMode ? 3.3 : 2.4}>
	<span class="pill" class:hide={activeIdx < 0} class:gold={goMode || sessMode} aria-hidden="true"></span>
	{#each items as it, i (it.href)}
		<a
			href={it.href}
			aria-current={i === activeIdx ? 'page' : undefined}
			style:--i={i}
			style:--on={i === activeIdx ? 1 : 0}
			style:--after={activeIdx >= 0 && i > activeIdx ? 1 : 0}
			onclick={it.href === '/quran' ? startHere : undefined}
			aria-label={it.href === '/quran' && sessMode
				? tr(`Sesi baca ${elapsed}, ${ring.amount} dari ${ring.goal}. Ketuk untuk selesai`, `Reading session ${elapsed}, ${ring.amount} of ${ring.goal}. Tap to finish`)
				: it.href === '/quran' && goMode
					? tr('Mulai baca, track progress', 'Start reading, track progress')
					: it.href === '/lainnya'
						? moreLabel
						: undefined}
		>
			{#if it.href === '/quran' && sessMode}
				<span class="c"
					><span class="go"
						><span class="rg"
							><svg viewBox="0 0 36 36" aria-hidden="true"
								><circle class="t" cx="18" cy="18" r="15" /><circle
									class="r"
									cx="18"
									cy="18"
									r="15"
									pathLength="100"
									stroke-dasharray="{(ring.goal ? Math.min(1, ring.amount / ring.goal) : 1) * 100} 100"
								/></svg
							><i class="num">{ring.goal ? `${ring.amount}/${ring.goal}` : ring.amount}</i></span
						><span class="gt"
							><b class="num">{elapsed}</b><small>{ringReached ? tr('Target tercapai', 'Goal reached') : tr('Ketuk untuk selesai', 'Tap to finish')}</small></span
						></span
					></span
				>
			{:else if it.href === '/quran' && goMode}
				<span class="c"><span class="go" data-tour="mulai-baca"><span class="pl"><Icon name="play" size={12} /></span><span class="gt"><b>{tr('Mulai baca', 'Start reading')}</b><small>Track progress</small></span></span></span>
			{:else}
				<span class="c"
					><span class="g"
						><span class="ic"
							><Icon name={it.icon} />{#if it.href === '/lainnya' && i !== activeIdx}{#if ringOn}<svg
										class="ring"
										class:done={ringDone}
										class:wait={offline.waiting && !ringDone}
										class:spin={updating}
										viewBox="0 0 40 40"
										aria-hidden="true"
										><circle class="t" cx="20" cy="20" r="17" /><circle
											class="a"
											cx="20"
											cy="20"
											r="17"
											pathLength="100"
											stroke-dasharray="{updating ? 28 : Math.max(3, ringP * 100)} 100"
										/></svg
									>{:else if dotOn}<span class="dot" aria-hidden="true"></span>{/if}{/if}</span
						><span class="txt">{it.label}</span></span
					></span
				>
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
		/* tanpa backdrop-filter: latar sudah hampir pekat, sedangkan blur di iOS digambar ulang tiap frame saat menggulir */
		padding: 7px;
		box-shadow: 0 18px 40px -16px var(--nav-shadow);
		view-transition-name: bottom-nav;
		transition: transform 0.35s var(--ease);
		/* 100cqw di dalam nav = lebar isi nav, dasar hitungan posisi tab */
		container-type: inline-size;
	}
	nav.away {
		transform: translateX(-50%) translateY(calc(100% + 14px + var(--safe-b) + 10px));
	}
	/* cincin target sesi baca (mode Mushaf) */
	.rg {
		position: relative;
		width: 30px;
		height: 30px;
		flex: none;
	}
	.rg svg {
		width: 100%;
		height: 100%;
		rotate: -90deg;
	}
	.rg circle {
		fill: none;
		stroke-width: 3;
	}
	.rg .t {
		stroke: color-mix(in srgb, var(--gold) 25%, transparent);
	}
	.rg .r {
		stroke: var(--gold);
		stroke-linecap: round;
		transition: stroke-dasharray 0.6s var(--ease);
	}
	.rg i {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-style: normal;
		font-size: 9px;
		font-weight: 800;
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
	/* cincin progres offline dan titik kabar di ikon Lainnya */
	.ic {
		position: relative;
		display: inline-grid;
		place-items: center;
	}
	.ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 36px;
		height: 36px;
		margin: -18px 0 0 -18px;
		rotate: -90deg;
		pointer-events: none;
		animation: fade-in 0.3s var(--ease) both;
	}
	.ring circle {
		fill: none;
		stroke-width: 3;
	}
	.ring .t {
		stroke: color-mix(in srgb, var(--nav-ink) 35%, transparent);
	}
	.ring .a {
		stroke: var(--peach-sun);
		stroke-linecap: round;
		transition:
			stroke-dasharray 0.3s linear,
			stroke 0.3s;
	}
	.ring.spin {
		animation:
			fade-in 0.3s var(--ease) both,
			ring-spin 1.4s linear infinite;
	}
	@keyframes ring-spin {
		to {
			rotate: 270deg;
		}
	}
	.ring.wait .a {
		stroke: var(--nav-ink);
	}
	.ring.done .a {
		stroke: var(--teal);
	}
	.dot {
		position: absolute;
		top: -3px;
		right: -4px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--teal);
		box-shadow: 0 0 0 2px var(--nav-bg);
		animation: fade-in 0.3s var(--ease) both;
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
