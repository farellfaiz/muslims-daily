<script lang="ts">
	import { onMount } from 'svelte';
	import { APP_URL, REPO_URL } from '#lib/config.ts';
	import { launch } from '#lib/launch.ts';
	import { isEn, toggleLang, tr } from '#lib/i18n.svelte.ts';
	import { onFrame } from '#lib/scroll.ts';
	import Icon from './Icon.svelte';

	type Key = 'fitur' | 'privasi' | 'install';

	let scrolled = $state(false);
	let dark = $state(false);
	let active = $state<Key | null>(null);
	let linksEl = $state<HTMLElement>();
	let pill = $state({ x: 0, w: 0 });

	/*
		Bagian yang sedang dibaca: yang melewati garis 40% tinggi layar.
		Tiap link hanya menyala di satu rentang yang berurutan, supaya pilnya tidak bolak-balik.
		"Fitur lainnya" (setelah Privasi), hero, Open source, dan penutup tidak menandai apa pun.
	*/
	function readActive(): Key | null {
		const y = innerHeight * 0.4;
		const anchor = document.getElementById('fitur');
		const zones: [Element | null | undefined, Key, Element | null | undefined][] = [
			[anchor, 'fitur', anchor?.closest('section')],
			[document.getElementById('privasi'), 'privasi', null],
			[document.getElementById('install'), 'install', null]
		];
		// Dari bawah: bagian berikutnya bisa menumpuk di atas ujung adegan Journey, yang belakangan menang.
		for (const [start, key, end] of zones.reverse()) {
			if (!start) continue;
			const top = start.getBoundingClientRect().top;
			const bottom = (end ?? start).getBoundingClientRect().bottom;
			if (top <= y && bottom > y) return key;
		}
		return null;
	}

	function placePill() {
		const a = active && linksEl?.querySelector<HTMLElement>(`a[href="#${active}"]`);
		if (a && a.offsetWidth) pill = { x: a.offsetLeft, w: a.offsetWidth };
	}

	$effect(() => {
		void active;
		void isEn();
		placePill();
	});

	onMount(() => {
		dark = document.documentElement.dataset.theme === 'dark';
		const ro = new ResizeObserver(placePill);
		if (linksEl) ro.observe(linksEl);
		const stop = onFrame(() => {
			const s = scrollY > 8;
			if (s !== scrolled) scrolled = s;
			const a = readActive();
			if (a !== active) active = a;
		});
		return () => {
			ro.disconnect();
			stop();
		};
	});

	function toggleTheme() {
		dark = !dark;
		const root = document.documentElement;
		root.dataset.theme = dark ? 'dark' : 'light';
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0A121B' : '#D3E4F3');
		try {
			localStorage.setItem('mdl:theme', dark ? 'dark' : 'light');
		} catch {
			/* storage diblokir: tema tetap berlaku selama halaman terbuka */
		}
	}
</script>

<nav class:scrolled aria-label={tr('Navigasi utama', 'Main navigation')}>
	<div class="bar">
		<a class="brand" href="/" aria-label={tr('Muslims Daily, ke atas', 'Muslims Daily, back to top')}>
			<img src="/icons/icon-192.png" alt="" width="30" height="30" />
			<span class="disp">Muslims Daily</span>
		</a>
		<div class="links" bind:this={linksEl}>
			<span class="pill" class:on={active} style:--x="{pill.x}px" style:--w="{pill.w}px" aria-hidden="true"></span>
			<a href="#fitur" class:cur={active === 'fitur'} aria-current={active === 'fitur' ? 'location' : undefined}>{tr('Fitur', 'Features')}</a>
			<a href="#privasi" class:cur={active === 'privasi'} aria-current={active === 'privasi' ? 'location' : undefined}>{tr('Privasi', 'Privacy')}</a>
			<a href="#install" class:cur={active === 'install'} aria-current={active === 'install' ? 'location' : undefined}>Install</a>
			<a class="gh" href={REPO_URL}>GitHub</a>
		</div>
		<div class="actions">
			<!-- Bendera yang tampil adalah bahasa tujuannya. -->
			<button
				class="lang"
				onclick={toggleLang}
				aria-label={tr('Switch to English', 'Ganti ke Bahasa Indonesia')}
				title={tr('Switch to English', 'Ganti ke Bahasa Indonesia')}
			>
				<span class="flag">
					{#if isEn()}
						<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="10" fill="#E70011" /><rect y="10" width="30" height="10" fill="#fff" /></svg>
					{:else}
						<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
							<clipPath id="uk-t"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z" /></clipPath>
							<rect width="60" height="30" fill="#012169" />
							<path d="M0,0L60,30M60,0L0,30" stroke="#fff" stroke-width="6" />
							<path d="M0,0L60,30M60,0L0,30" clip-path="url(#uk-t)" stroke="#C8102E" stroke-width="4" />
							<path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10" />
							<path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6" />
						</svg>
					{/if}
				</span>
			</button>
			<!-- Saklar langit: siang biru pastel, malam navy berbintang. Bulatannya membawa matahari atau bulan. -->
			<button
				class="theme"
				class:dark
				role="switch"
				aria-checked={dark}
				aria-label={tr('Dark mode', 'Dark mode')}
				onclick={toggleTheme}
			>
				<span class="stars" aria-hidden="true"><i></i><i></i><i></i></span>
				<span class="knob" aria-hidden="true">
					<span class="ico sun"><Icon name="sun" size={14} /></span>
					<span class="ico moon"><Icon name="moon" size={14} /></span>
				</span>
			</button>
			<a class="go" href={APP_URL} use:launch><span class="long">{tr('Buka aplikasi', 'Open app')}</span><span class="short">{tr('Buka app', 'Open app')}</span><span class="arr" aria-hidden="true"><Icon name="arrow" size={15} /></span></a>
		</div>
	</div>
</nav>

<style>
	/* Pil mengambang seperti nav bawah aplikasinya: menyatu di atas langit apa pun. */
	nav {
		position: fixed;
		z-index: 50;
		top: 10px;
		left: 0;
		right: 0;
		padding: 0 calc(var(--gutter) - 6px);
		pointer-events: none;
	}
	.bar {
		pointer-events: auto;
		height: 56px;
		max-width: calc(var(--wrap) + 28px);
		margin: 0 auto;
		padding: 0 8px 0 12px;
		border-radius: 999px;
		display: flex;
		align-items: center;
		gap: 12px;
		transition:
			background 0.35s var(--ease),
			box-shadow 0.35s var(--ease);
	}
	nav.scrolled .bar {
		background: var(--paper-glass);
		-webkit-backdrop-filter: blur(18px) saturate(170%);
		backdrop-filter: blur(18px) saturate(170%);
		box-shadow:
			inset 0 0 0 1px var(--line),
			0 16px 36px -20px rgba(15, 26, 38, 0.5);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		text-decoration: none;
	}
	/* Ikonnya sudah punya kotak sendiri: tanpa bayangan supaya tidak dobel bingkai. */
	.brand img {
		border-radius: 9px;
	}
	.brand span {
		font-size: 19px;
		white-space: nowrap;
	}
	.links {
		position: relative;
		display: none;
		gap: 2px;
		margin: 0 auto;
	}
	/* Pil bagian aktif: satu elemen yang bergeser ke link yang sedang dibaca. */
	.pill {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		width: var(--w);
		transform: translateX(var(--x));
		border-radius: 999px;
		background: var(--navy-soft);
		opacity: 0;
		transition:
			transform 0.45s var(--ease),
			width 0.45s var(--ease),
			opacity 0.25s;
	}
	.pill.on {
		opacity: 1;
	}
	.links a {
		position: relative;
		padding: 8px 12px;
		border-radius: 999px;
		font-size: 14px;
		font-weight: 700;
		text-decoration: none;
		color: var(--ink);
		opacity: 0.78;
		transition:
			opacity 0.2s,
			background 0.2s;
	}
	.links a:hover {
		opacity: 1;
	}
	.links a.cur {
		opacity: 1;
		color: var(--navy);
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 4px;
		margin-left: auto;
	}
	/* Bendera tanpa wadah: cukup benderanya, sedikit terangkat saat hover. */
	.lang {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 10px;
		background: none;
		transition: transform 0.2s var(--ease);
	}
	.lang:hover {
		transform: translateY(-1px);
	}
	.flag {
		position: relative;
		display: block;
		width: 24px;
		height: 16px;
		border-radius: 4px;
		overflow: hidden;
		box-shadow: 0 2px 6px -2px rgba(15, 26, 38, 0.35);
	}
	.flag svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	/* Garis tipis supaya putih bendera tidak hilang di atas kertas krem. */
	.flag::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px rgba(15, 26, 38, 0.14);
	}
	/* Saklar tema */
	.theme {
		position: relative;
		width: 54px;
		height: 30px;
		margin: 0 6px 0 4px;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9ebfa, #bcd8f1);
		box-shadow: inset 0 0 0 1px rgba(34, 56, 79, 0.1), inset 0 1px 3px rgba(34, 56, 79, 0.12);
		overflow: hidden;
		transition: background 0.4s var(--ease);
	}
	.theme.dark {
		background: linear-gradient(180deg, #2a4766, #172a40);
		box-shadow: inset 0 0 0 1px rgba(190, 212, 236, 0.22), inset 0 1px 3px rgba(0, 0, 0, 0.35);
	}
	.knob {
		position: absolute;
		top: 3px;
		left: 3px;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: #fff;
		color: #e0875f;
		box-shadow: 0 2px 6px -1px rgba(15, 26, 38, 0.3);
		transition:
			transform 0.45s cubic-bezier(0.5, 1.5, 0.4, 1),
			background 0.4s,
			color 0.4s;
	}
	.theme.dark .knob {
		transform: translateX(24px);
		background: #3b5b7e;
		color: #f6dfae;
	}
	.ico {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		transition:
			opacity 0.3s,
			transform 0.45s var(--ease);
	}
	.ico.moon {
		opacity: 0;
		transform: rotate(-90deg) scale(0.6);
	}
	.theme.dark .ico.sun {
		opacity: 0;
		transform: rotate(90deg) scale(0.6);
	}
	.theme.dark .ico.moon {
		opacity: 1;
		transform: none;
	}
	.stars i {
		position: absolute;
		width: 2px;
		height: 2px;
		border-radius: 50%;
		background: #fff;
		opacity: 0;
		transform: translateY(4px);
		transition:
			opacity 0.4s,
			transform 0.5s var(--ease);
	}
	.stars i:nth-child(1) {
		top: 8px;
		left: 10px;
	}
	.stars i:nth-child(2) {
		top: 17px;
		left: 17px;
		width: 1.5px;
		height: 1.5px;
		transition-delay: 0.06s;
	}
	.stars i:nth-child(3) {
		top: 11px;
		left: 22px;
		width: 1.5px;
		height: 1.5px;
		transition-delay: 0.12s;
	}
	.theme.dark .stars i {
		opacity: 0.85;
		transform: none;
	}
	.theme:hover .knob {
		box-shadow: 0 3px 9px -1px rgba(15, 26, 38, 0.4);
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 40px;
		padding: 0 12px 0 16px;
		border-radius: 999px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--navy) 88%, #fff), var(--navy));
		color: var(--on-navy);
		font-size: 14px;
		font-weight: 700;
		text-decoration: none;
		white-space: nowrap;
		margin-left: 4px;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.18),
			0 8px 18px -10px rgba(15, 26, 38, 0.55);
		transition:
			transform 0.2s var(--ease),
			box-shadow 0.2s var(--ease);
	}
	.go:hover {
		transform: translateY(-1px);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.22),
			0 12px 22px -10px rgba(15, 26, 38, 0.6);
	}
	.go:active {
		transform: translateY(0) scale(0.98);
	}
	/* Panah dalam lingkaran kecil, bergeser sedikit saat hover. */
	.arr {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.16);
		transition: transform 0.25s var(--ease);
	}
	.go:hover .arr {
		transform: translateX(2px);
	}
	.links a:focus-visible,
	.lang:focus-visible,
	.theme:focus-visible,
	.go:focus-visible {
		outline: 2px solid var(--navy);
		outline-offset: 2px;
	}
	.go .short {
		display: none;
	}
	@media (max-width: 520px) {
		.go .long {
			display: none;
		}
		.go .short {
			display: inline;
		}
	}
	/* Tanpa blur di HP: nav menempel di atas adegan yang terus bergerak, dan blur dihitung ulang tiap frame. */
	@media (max-width: 899px) {
		nav.scrolled .bar {
			background: var(--paper);
			-webkit-backdrop-filter: none;
			backdrop-filter: none;
		}
	}
	/* Tiga kontrol plus nama aplikasi: di HP kecil dirapatkan, di yang paling sempit cukup ikonnya. */
	@media (max-width: 430px) {
		.actions {
			gap: 2px;
		}
		.lang {
			width: 32px;
		}
		.arr {
			display: none;
		}
		.go {
			padding: 0 14px;
		}
		.theme {
			margin: 0 4px 0 2px;
		}
		.brand span {
			font-size: 17px;
		}
	}
	@media (max-width: 386px) {
		.brand span {
			display: none;
		}
	}
	/* Tablet dan laptop kecil: link utama tetap tampil, GitHub menyusul di layar lebar. */
	@media (min-width: 700px) {
		.links {
			display: flex;
		}
	}
	@media (max-width: 959px) {
		.links .gh {
			display: none;
		}
	}
</style>
