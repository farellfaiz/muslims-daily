<script lang="ts">
	import { onMount } from 'svelte';
	import { APP_HOST } from '#lib/config.ts';
	import { tr } from '#lib/i18n.svelte.ts';
	import { reveal } from '#lib/scroll.ts';
	import Icon, { type IconName } from './Icon.svelte';

	/*
		Panduan install: pilih perangkat, lalu tiap langkah punya layar tiruannya sendiri.
		Teks dan label tombol mengikuti panduan install di aplikasinya (src/lib/installSteps.ts di root):
		Chrome di Android, Safari di iPhone, Chrome di komputer.
	*/
	type Os = 'android' | 'ios' | 'desktop';
	type Seg = string | { b: string };

	let os = $state<Os>('android');
	let step = $state(0);

	const TABS: { key: Os; name: string; icon: IconName; via: string }[] = $derived([
		{ key: 'android', name: 'Android', icon: 'android', via: 'Chrome' },
		{ key: 'ios', name: 'iPhone', icon: 'apple', via: 'Safari' },
		{ key: 'desktop', name: tr('Komputer', 'Computer'), icon: 'laptop', via: 'Chrome' }
	]);

	const STEPS: Record<Os, Seg[][]> = $derived({
		android: [
			[tr('Buka ', 'Open '), { b: APP_HOST }, tr(' di Chrome, lalu ketuk menu ⋮ di kanan atas.', ' in Chrome, then tap the ⋮ menu at the top right.')],
			[tr('Pilih ', 'Choose '), { b: tr('Instal aplikasi', 'Install app') }, tr(' atau ', ' or '), { b: tr('Tambahkan ke layar utama', 'Add to Home screen') }, '.'],
			[tr('Ketuk ', 'Tap '), { b: tr('Instal', 'Install') }, tr('. Ikonnya muncul di home screen.', '. The icon shows up on your home screen.')]
		],
		ios: [
			[tr('Buka ', 'Open '), { b: APP_HOST }, tr(' di Safari, lalu ketuk tombol ', ' in Safari, then tap the '), { b: tr('Bagikan', 'Share') }, tr(' di bilah bawah.', ' button in the bottom bar.')],
			[tr('Gulir ke bawah, pilih ', 'Scroll down and choose '), { b: tr('Tambah ke Layar Utama', 'Add to Home Screen') }, '.'],
			[tr('Ketuk ', 'Tap '), { b: tr('Tambah', 'Add') }, tr('. Ikon Muslims Daily muncul di home screen.', '. The Muslims Daily icon shows up on your home screen.')]
		],
		desktop: [
			[tr('Buka ', 'Open '), { b: APP_HOST }, tr(' di Chrome, lalu klik ikon ', ' in Chrome, then click the '), { b: tr('Instal', 'Install') }, tr(' di ujung kanan search bar.', ' icon at the right end of the address bar.')],
			[tr('Klik ', 'Click '), { b: tr('Instal', 'Install') }, tr(' di jendela yang muncul.', ' in the dialog that appears.')],
			[tr('Muslims Daily terbuka di jendelanya sendiri dan ada di menu Start atau Launchpad.', 'Muslims Daily opens in its own window and appears in your Start menu or Launchpad.')]
		]
	});
	const HINT: Record<Os, string> = $derived({
		android: tr('Di Samsung Internet: menu ☰ di bilah bawah, lalu Tambahkan halaman ke > Layar utama.', 'In Samsung Internet: the ☰ menu in the bottom bar, then Add page to > Home screen.'),
		ios: tr('Di iPhone dan iPad, install lewat Safari. Browser lain di iOS sering tidak punya pilihan ini.', "On iPhone and iPad, install from Safari. Other iOS browsers often don't have this option."),
		desktop: tr('Di Edge, ikon Instal ada di tempat yang sama. Di Mac, Safari juga bisa: File > Tambahkan ke Dock.', 'In Edge, the Install icon sits in the same spot. On a Mac, Safari works too: File > Add to Dock.')
	});

	const pick = (k: Os) => {
		os = k;
		step = 0;
	};
	const next = () => (step = (step + 1) % 3);

	// Tab awal mengikuti perangkat pengunjung.
	onMount(() => {
		const ua = navigator.userAgent;
		if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) os = 'ios';
		else if (/Android/.test(ua)) os = 'android';
		else os = 'desktop';
	});
</script>

<section id="install" class="sec install pattern on-sky" aria-labelledby="install-h">
	<div class="wrap">
		<div class="sec-head rv" use:reveal>
			<span class="label">Install</span>
			<h2 class="h2" id="install-h">{tr('Install ke home screen', 'Install to your home screen')}</h2>
			<p class="lead">
				{tr(
					'Muslims Daily itu Progressive Web App (PWA), app berbasis web yang bisa di-install tanpa Play Store atau App Store. Ukurannya kecil dan update-nya jalan sendiri.',
					"Muslims Daily is a Progressive Web App (PWA), a web-based app you can install without the Play Store or App Store. It's small and updates itself."
				)}
			</p>
		</div>

		<div class="panel rv" use:reveal style:--d="100ms">
			<div class="side">
				<div class="tabs" role="tablist" aria-label={tr('Perangkat', 'Device')}>
					{#each TABS as t (t.key)}
						<button role="tab" aria-selected={os === t.key} aria-controls="install-steps" onclick={() => pick(t.key)}>
							<Icon name={t.icon} size={17} />{t.name}
						</button>
					{/each}
				</div>
				<p class="via">via {TABS.find((t) => t.key === os)?.via}</p>

				<ol id="install-steps" class="steps">
					{#each STEPS[os] as segs, i (os + i)}
						<li>
							<button class="st" class:on={step === i} aria-current={step === i ? 'step' : undefined} onclick={() => (step = i)}>
								<span class="n num">{i + 1}</span>
								<span class="tx">{#each segs as s, j (j)}{#if typeof s === 'string'}{s}{:else}<b>{s.b}</b>{/if}{/each}</span>
							</button>
						</li>
					{/each}
				</ol>
				<div class="ctrl">
					<button class="nx" onclick={next}>
						{step < 2 ? tr('Langkah berikutnya', 'Next step') : tr('Ulangi dari awal', 'Start over')}
						<Icon name="arrow" size={16} />
					</button>
					<span class="dots" aria-hidden="true">{#each [0, 1, 2] as d (d)}<i class:on={step === d}></i>{/each}</span>
				</div>
				<p class="hint">{HINT[os]}</p>
			</div>

			<!-- Tiruan layar tiap langkah; dekoratif, isinya sudah tertulis di daftar langkah. -->
			<div class="show">
			<div class="stage" aria-hidden="true">
				{#if os === 'desktop'}
					<div class="laptop">
						<div class="win">
							{#if step < 2}
								<div class="chrome">
									<span class="lights"><i></i><i></i><i></i></span>
									<span class="tabpill"><span class="fav"></span>Muslims Daily</span>
								</div>
								<div class="omni">
									<span class="nav">‹ ›</span>
									<span class="url">{APP_HOST}<span class="inst" class:hl={step === 0}><Icon name="installDesk" size={13} /></span></span>
									<span class="kb">⋮</span>
								</div>
							{:else}
								<div class="chrome app">
									<span class="lights"><i></i><i></i><i></i></span>
									<span class="apptitle"><span class="fav"></span>Muslims Daily</span>
								</div>
							{/if}
							<div class="page">
								<div class="pg-arch"></div>
								<div class="pg-lines"><i></i><i></i><i></i></div>
							</div>
							{#if step === 1}
								<div class="dlg desk">
									<b>{tr('Instal aplikasi?', 'Install app?')}</b>
									<div class="dlg-app"><span class="appicon sm"></span><span><b>Muslims Daily</b><small>{APP_HOST}</small></span></div>
									<div class="dlg-btns"><span>{tr('Batal', 'Cancel')}</span><span class="pri hl">{tr('Instal', 'Install')}</span></div>
								</div>
							{/if}
						</div>
						<div class="base"></div>
					</div>
				{:else}
					<div class="phone" class:ios={os === 'ios'}>
						<div class="scr">
							<span class="island"></span>
							{#if os === 'android'}
								<div class="a-bar">
									<span class="a-url">{APP_HOST}</span>
									<span class="a-kb" class:hl={step === 0}>⋮</span>
								</div>
								<div class="page">
									<div class="pg-arch"></div>
									<div class="pg-lines"><i></i><i></i><i></i></div>
								</div>
								{#if step === 1}
									<div class="menu">
										<div class="m-icons"><span>→</span><span>☆</span><span>⤓</span><span>ⓘ</span><span>↻</span></div>
										<span>{tr('Tab baru', 'New tab')}</span>
										<span>{tr('Tab Samaran baru', 'New Incognito tab')}</span>
										<span>{tr('Histori', 'History')}</span>
										<span>{tr('Download', 'Downloads')}</span>
										<span class="hl">{tr('Instal aplikasi', 'Install app')}</span>
										<span>{tr('Setelan', 'Settings')}</span>
									</div>
								{/if}
								{#if step === 2}
									<div class="scrim"></div>
									<div class="dlg">
										<b>{tr('Instal aplikasi', 'Install app')}</b>
										<div class="dlg-app"><span class="appicon sm"></span><span><b>Muslims Daily</b><small>{APP_HOST}</small></span></div>
										<div class="dlg-btns"><span>{tr('Batal', 'Cancel')}</span><span class="pri hl">{tr('Instal', 'Install')}</span></div>
									</div>
								{/if}
							{:else}
								{#if step < 2}
									<div class="page ios-page">
										<div class="pg-arch"></div>
										<div class="pg-lines"><i></i><i></i><i></i></div>
									</div>
									<div class="i-bottom">
										<span class="i-url">{APP_HOST}</span>
										<div class="i-tools">
											<span>‹</span><span>›</span>
											<span class="i-share" class:hl={step === 0}><Icon name="share" size={13} /></span>
											<Icon name="book" size={13} /><Icon name="tabs" size={13} />
										</div>
									</div>
									{#if step === 1}
										<div class="scrim"></div>
										<div class="sheet">
											<div class="sh-head"><span class="appicon xs"></span><span><b>Muslims Daily</b><small>{APP_HOST}</small></span></div>
											<div class="sh-list">
												<span>{tr('Salin', 'Copy')}</span>
												<span>{tr('Tambah ke Daftar Bacaan', 'Add to Reading List')}</span>
												<span>{tr('Tambah Penanda', 'Add Bookmark')}</span>
												<span class="hl">{tr('Tambah ke Layar Utama', 'Add to Home Screen')}<em>⊞</em></span>
											</div>
										</div>
									{/if}
								{:else}
									<div class="addhome">
										<div class="ah-bar"><span>{tr('Batal', 'Cancel')}</span><b>{tr('Tambah ke Layar Utama', 'Add to Home Screen')}</b><span class="pri hl">{tr('Tambah', 'Add')}</span></div>
										<div class="ah-card">
											<span class="appicon"></span>
											<span class="ah-txt"><b>Muslims Daily</b><small>{APP_HOST}</small></span>
										</div>
									</div>
								{/if}
							{/if}
						</div>
					</div>
				{/if}
			</div>
			<p class="vary">
				{tr(
					'Ilustrasi saja. Tampilan dan menu browser bisa sedikit berbeda di perangkatmu.',
					'Illustration only. Screens and browser menus may look a little different on your device.'
				)}
			</p>
			</div>
		</div>
	</div>
</section>

<style>
	.panel {
		display: grid;
		gap: 28px;
		padding: clamp(20px, 3vw, 36px);
		border-radius: var(--r-lg);
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
	}
	.tabs {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 4px;
		padding: 4px;
		border-radius: 999px;
		background: var(--sunk);
	}
	.tabs button {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 9px 16px;
		border-radius: 999px;
		font-size: 14px;
		font-weight: 700;
		color: var(--ink2);
		transition:
			background 0.2s,
			color 0.2s;
	}
	.tabs button[aria-selected='true'] {
		background: var(--navy);
		color: var(--on-navy);
	}
	.via {
		margin: 10px 0 0 6px;
		font-size: 13px;
		font-weight: 600;
		color: var(--ink3);
	}
	.steps {
		list-style: none;
		margin: 18px 0 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.st {
		display: flex;
		align-items: flex-start;
		gap: 14px;
		width: 100%;
		padding: 14px 16px;
		border-radius: 16px;
		text-align: left;
		font: inherit;
		color: var(--ink2);
		transition:
			background 0.25s,
			color 0.25s;
	}
	.st:hover {
		background: var(--sunk);
	}
	.st.on {
		background: var(--sunk);
		color: var(--ink);
	}
	.n {
		display: grid;
		place-items: center;
		flex: none;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--navy-soft);
		color: var(--navy);
		font-size: 13px;
		font-weight: 800;
		transition: background 0.25s;
	}
	.st.on .n {
		background: var(--peach-sun);
		color: #fff;
	}
	.tx {
		padding-top: 3px;
		font-size: 15px;
		line-height: 1.5;
		font-weight: 600;
	}
	.tx b {
		font-weight: 800;
		color: var(--ink);
	}
	.ctrl {
		display: flex;
		align-items: center;
		gap: 16px;
		margin-top: 18px;
		padding-left: 16px;
	}
	.nx {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 42px;
		padding: 0 18px;
		border-radius: 999px;
		background: var(--navy);
		color: var(--on-navy);
		font-size: 14px;
		font-weight: 700;
	}
	.dots {
		display: flex;
		gap: 6px;
	}
	.dots i {
		width: 7px;
		height: 7px;
		border-radius: 999px;
		background: var(--line-strong);
		transition:
			width 0.3s var(--ease),
			background 0.3s;
	}
	.dots i.on {
		width: 20px;
		background: var(--peach-sun);
	}
	.hint {
		margin: 18px 0 0;
		padding-left: 16px;
		font-size: 13px;
		line-height: 1.55;
		color: var(--ink3);
	}
	.tabs button:focus-visible,
	.st:focus-visible,
	.nx:focus-visible {
		outline: 2px solid var(--navy);
		outline-offset: 2px;
	}

	/* ---------- panggung layar tiruan ---------- */
	.stage {
		display: grid;
		place-items: center;
		min-height: 420px;
		padding: 24px 12px;
		border-radius: 22px;
		background: var(--sunk);
	}
	.vary {
		margin: 10px 4px 0;
		font-size: 12.5px;
		line-height: 1.5;
		text-align: center;
		color: var(--ink3);
	}
	/* Sorotan elemen yang perlu diketuk di langkah ini. */
	.hl {
		box-shadow: 0 0 0 2px #eda07d;
		animation: ping 1.8s ease-out infinite;
	}
	@keyframes ping {
		0% {
			box-shadow:
				0 0 0 2px #eda07d,
				0 0 0 2px rgba(237, 160, 125, 0.5);
		}
		100% {
			box-shadow:
				0 0 0 2px #eda07d,
				0 0 0 10px rgba(237, 160, 125, 0);
		}
	}
	.phone {
		width: 210px;
		height: 410px;
		padding: 7px;
		border-radius: 36px;
		background: #17253f;
		box-shadow: 0 30px 60px -30px rgba(15, 26, 38, 0.6);
	}
	.scr {
		position: relative;
		height: 100%;
		border-radius: 30px;
		background: #faf6f1;
		overflow: hidden;
		font-size: 10px;
		color: #22384f;
	}
	.island {
		position: absolute;
		top: 8px;
		left: 50%;
		width: 62px;
		height: 18px;
		margin-left: -31px;
		border-radius: 999px;
		background: #0b1520;
		z-index: 5;
	}
	/* Android: lubang kamera bulat kecil, bukan pil seperti iPhone. */
	.phone:not(.ios) .island {
		top: 10px;
		width: 11px;
		height: 11px;
		margin-left: -5.5px;
	}
	.phone:not(.ios) {
		border-radius: 30px;
	}
	.phone:not(.ios) .scr {
		border-radius: 24px;
	}
	.page {
		padding: 12px;
	}
	.pg-arch {
		height: 140px;
		border-radius: 70px 70px 14px 14px;
		background: linear-gradient(180deg, #4e5287, #b87c93 60%, #f2a07c);
		box-shadow: inset 0 0 0 7px #33506f;
	}
	.pg-lines {
		display: grid;
		gap: 6px;
		margin-top: 12px;
	}
	.pg-lines i {
		height: 7px;
		border-radius: 4px;
		background: #e6ecf2;
	}
	.pg-lines i:nth-child(2) {
		width: 80%;
	}
	.pg-lines i:nth-child(3) {
		width: 55%;
	}
	/* Android: Chrome dengan bilah alamat di atas */
	.a-bar {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 34px 8px 8px;
		background: #eef2f6;
	}
	.a-url {
		flex: 1;
		padding: 5px 10px;
		border-radius: 999px;
		background: #fff;
		color: #33506f;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.a-kb {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 7px;
		font-size: 14px;
		font-weight: 800;
	}
	.menu {
		position: absolute;
		top: 34px;
		right: 6px;
		z-index: 4;
		display: flex;
		flex-direction: column;
		width: 148px;
		padding: 4px 0 6px;
		border-radius: 10px;
		background: #fff;
		box-shadow: 0 10px 28px -8px rgba(15, 26, 38, 0.4);
	}
	.menu > span {
		padding: 7px 12px;
	}
	.menu > span.hl {
		margin: 2px 5px;
		padding: 7px;
		border-radius: 7px;
		background: #fdf3ea;
		font-weight: 700;
	}
	.m-icons {
		display: flex;
		justify-content: space-between;
		padding: 6px 12px 8px;
		border-bottom: 1px solid #eef2f6;
		color: #5f6f80;
		font-size: 11px;
	}
	.scrim {
		position: absolute;
		inset: 0;
		z-index: 3;
		background: rgba(15, 26, 38, 0.35);
	}
	.dlg {
		position: absolute;
		left: 12px;
		right: 12px;
		top: 130px;
		z-index: 4;
		padding: 14px;
		border-radius: 16px;
		background: #fff;
		box-shadow: 0 16px 36px -12px rgba(15, 26, 38, 0.5);
	}
	.dlg > b {
		font-size: 12px;
	}
	.dlg-app {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 12px 0 14px;
	}
	.dlg-app span:last-child,
	.sh-head span:last-child,
	.ah-txt {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	small {
		font-size: 9px;
		color: #71849a;
	}
	.dlg-btns {
		display: flex;
		justify-content: flex-end;
		gap: 14px;
		align-items: center;
		color: #33506f;
		font-weight: 700;
	}
	.pri {
		padding: 5px 12px;
		border-radius: 999px;
		background: #33506f;
		color: #fff;
	}
	.appicon {
		flex: none;
		position: relative;
		width: 52px;
		height: 52px;
		border-radius: 13px;
		background: #d3e4f3;
		overflow: hidden;
	}
	.appicon::after {
		content: '';
		position: absolute;
		left: 26%;
		right: 26%;
		bottom: 0;
		height: 70%;
		border-radius: 50% 50% 0 0 / 40% 40% 0 0;
		background: #33506f;
	}
	.appicon.sm {
		width: 30px;
		height: 30px;
		border-radius: 8px;
	}
	.appicon.xs {
		width: 24px;
		height: 24px;
		border-radius: 6px;
	}
	/* iPhone: Safari dengan bilah alamat dan toolbar di bawah */
	.ios-page {
		padding-top: 36px;
	}
	.i-bottom {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 8px 10px 14px;
		background: rgba(248, 248, 250, 0.96);
		border-top: 1px solid #e6ecf2;
	}
	.i-url {
		display: block;
		padding: 6px;
		border-radius: 10px;
		background: #e9ecf1;
		text-align: center;
		color: #22384f;
	}
	.i-tools {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: 8px;
		padding: 0 6px;
		color: #3478f6;
		font-size: 13px;
	}
	.i-share {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 7px;
		color: #3478f6;
	}
	.sheet {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 4;
		padding: 12px 10px 18px;
		border-radius: 18px 18px 0 0;
		background: #f2f2f6;
	}
	.sh-head {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 4px 10px;
		border-bottom: 1px solid #e2e5ea;
	}
	.sh-list {
		display: flex;
		flex-direction: column;
		margin-top: 10px;
		border-radius: 10px;
		background: #fff;
		overflow: hidden;
	}
	.sh-list span {
		display: flex;
		justify-content: space-between;
		padding: 8px 10px;
		border-top: 1px solid #f0f2f5;
	}
	.sh-list span:first-child {
		border-top: 0;
	}
	.sh-list span.hl {
		margin: 2px;
		border-radius: 8px;
		background: #fdf3ea;
		font-weight: 700;
	}
	.sh-list em {
		font-style: normal;
	}
	.addhome {
		position: absolute;
		inset: 0;
		padding-top: 36px;
		background: #f2f2f6;
	}
	.ah-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		padding: 0 10px 10px;
		color: #3478f6;
	}
	.ah-bar b {
		color: #22384f;
		font-size: 9.5px;
		text-align: center;
	}
	.ah-bar .pri {
		background: none;
		color: #3478f6;
		font-weight: 700;
	}
	.ah-card {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 6px 10px;
		padding: 12px;
		border-radius: 12px;
		background: #fff;
	}
	/* Komputer: jendela Chrome di atas laptop */
	.laptop {
		width: min(100%, 440px);
	}
	.win {
		position: relative;
		aspect-ratio: 16 / 10;
		border: 8px solid #17253f;
		border-bottom-width: 12px;
		border-radius: 14px 14px 0 0;
		background: #faf6f1;
		overflow: hidden;
		font-size: 10px;
		color: #22384f;
	}
	.base {
		height: 12px;
		margin: 0 -6%;
		border-radius: 0 0 14px 14px;
		background: #2b3c50;
	}
	.chrome {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 8px 0;
		background: #dfe5ec;
	}
	.chrome.app {
		padding-bottom: 6px;
		background: #33506f;
		color: #fff;
	}
	.lights {
		display: flex;
		gap: 4px;
	}
	.lights i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #b4c0cc;
	}
	.tabpill,
	.apptitle {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 5px 10px;
		border-radius: 7px 7px 0 0;
		background: #fff;
	}
	.apptitle {
		padding: 0;
		background: none;
		font-weight: 700;
	}
	.fav {
		width: 9px;
		height: 9px;
		border-radius: 3px;
		background: #33506f;
	}
	.omni {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 8px;
		background: #fff;
		border-bottom: 1px solid #e6ecf2;
	}
	.nav {
		color: #8796a6;
	}
	.url {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 4px 4px 4px 10px;
		border-radius: 999px;
		background: #eef2f6;
	}
	.inst {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 6px;
		color: #33506f;
	}
	.kb {
		font-weight: 800;
	}
	.win .page {
		display: grid;
		grid-template-columns: 0.8fr 1fr;
		gap: 14px;
		align-items: center;
		padding: 14px 18px;
	}
	.win .pg-arch {
		height: 110px;
	}
	.dlg.desk {
		top: 34px;
		right: 14px;
		left: auto;
		width: 190px;
	}

	/* HP: tab, lalu layar tiruan, lalu langkahnya, supaya layar dan langkah tidak berjauhan. */
	@media (max-width: 899px) {
		.panel {
			gap: 0;
		}
		.side {
			display: contents;
		}
		.tabs {
			order: 1;
			justify-self: center;
		}
		.via {
			order: 2;
			margin-left: 0;
			text-align: center;
		}
		.show {
			order: 3;
			margin-top: 14px;
		}
		.stage {
			min-height: 0;
		}
		.steps {
			order: 4;
		}
		.ctrl {
			order: 5;
		}
		.hint {
			order: 6;
		}
	}
	@media (min-width: 900px) {
		.panel {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: center;
			gap: 36px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hl {
			animation: none;
		}
	}
</style>
