<script lang="ts">
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import { trackerSummary } from '#lib/backup.ts';
	import { formatLong } from '#lib/date.ts';
	import { LANGS, lang, locale, prayerName, tr } from '#lib/i18n.svelte.ts';
	import { METHODS, PRAYERS } from '#lib/prayer.ts';
	import { arabicFont, backupMeta, settings, theme, tracker, type ThemeMode } from '#lib/state/app.svelte.ts';
	import { fontByKey } from '#lib/arabicFont.ts';
	import { install } from '#lib/state/install.svelte.ts';
	import { adzanSummary } from '#lib/state/adzan.svelte.ts';
	import { tour } from '#lib/state/tour.svelte.ts';

	const INSTALL_SUB = $derived({
		prompt: tr('Sekali ketuk, tanpa toko aplikasi', 'One tap, no app store'),
		ios: tr('Lewat tombol Bagikan di Safari', 'Through the Share button in Safari'),
		inapp: tr('Buka di Safari atau Chrome dulu', 'Open in Safari or Chrome first'),
		manual: tr('Lewat menu browser', 'Through the browser menu')
	});
	const installSub = $derived(
		install.installed
			? tr('Sudah terpasang. Buka dari layar utama', 'Already installed. Open it from your home screen')
			: INSTALL_SUB[install.platform]
	);

	const s = $derived(settings.value);

	// Ringkasan pengaturan saat ini, ditampilkan sebagai subjudul tiap baris.
	const method = $derived(METHODS.find((m) => m.key === s.method)?.name ?? '');
	const adjusted = $derived(PRAYERS.filter((p) => s.adjust[p.key]));
	const adjustSum = $derived(
		adjusted.length
			? adjusted.map((p) => `${prayerName(p.key)} ${s.adjust[p.key]! > 0 ? '+' : '−'}${Math.abs(s.adjust[p.key]!)}`).join(', ')
			: tr('Tanpa koreksi', 'No adjustments')
	);
	const lastBackup = $derived(backupMeta.value.lastAt ? new Date(backupMeta.value.lastAt) : null);
	const neverBackedUp = $derived(!lastBackup && trackerSummary(tracker.value).days > 0);

	const ROWS: { href: string; icon: IconName; title: string; sub: string; warn?: boolean }[] = $derived([
		{
			href: '/lainnya/lokasi',
			icon: 'pin',
			title: tr('Lokasi jadwal salat', 'Prayer times location'),
			sub: s.place === 'gps' ? tr('Lokasi saya (GPS)', 'My location (GPS)') : s.label
		},
		{
			href: '/lainnya/metode',
			icon: 'sun',
			title: tr('Metode perhitungan', 'Calculation method'),
			sub: `${method} · ${prayerName('ashar')} ${s.madhab === 'hanafi' ? 'Hanafi' : "Syafi'i"}`
		},
		{ href: '/lainnya/adzan', icon: 'bell', title: tr('Notifikasi adzan', 'Adhan notifications'), sub: adzanSummary() || ' ' },
		{
			href: '/lainnya/koreksi',
			icon: 'sliders',
			title: tr('Koreksi jadwal', 'Time adjustments'),
			sub: `${adjustSum} · ${tr(`imsak ${s.imsak} menit`, `imsak ${s.imsak} min`)}`
		},
		{
			href: '/lainnya/cadangan',
			icon: 'download',
			title: tr('Cadangan data', 'Data backup'),
			sub: lastBackup
				? tr(`Terakhir ${formatLong(lastBackup, locale())}`, `Last backup ${formatLong(lastBackup, locale())}`)
				: tr('Belum pernah dicadangkan', 'Never backed up'),
			warn: neverBackedUp
		}
	]);

	const THEMES: [ThemeMode, string, 'device' | 'sun' | 'moon'][] = $derived([
		['system', 'Device', 'device'],
		['light', tr('Terang', 'Light'), 'sun'],
		['dark', tr('Gelap', 'Dark'), 'moon']
	]);

	let creditsDlg: HTMLDialogElement | undefined = $state();
	// [nama sumber (tidak diterjemahkan), jenis, keterangan]
	const CREDITS = $derived([
		['Pillars', 'Prayer Times & Qibla', tr('Desain aplikasi ini terinspirasi darinya.', "This app's design was inspired by it.")],
		[
			'NU Online',
			'quran.nu.or.id/doa',
			tr(
				'Sumber kumpulan doa: teks Arab, transliterasi, terjemahan, dan keterangan sumbernya.',
				'Source of the dua collection: Arabic text, transliteration, translation, and source notes.'
			)
		],
		[
			'Hisnul Muslim',
			tr('Edisi Indonesia', 'Indonesian edition'),
			tr(
				'Terjemahan dzikir pagi petang (alih bahasa H. Mahrus Ali). Teks Arab dari hisnmuslim.com.',
				'Translation of the morning and evening dhikr (translated by H. Mahrus Ali). Arabic text from hisnmuslim.com.'
			)
		],
		[
			'NU Online · Wirdul Lathif',
			'quran.nu.or.id/wirid',
			tr(
				'Versi kedua dzikir pagi petang: teks Arab, transliterasi, dan terjemahan.',
				'A second version of the morning and evening dhikr: Arabic text, transliteration, and translation.'
			)
		],
		[
			'adhan',
			tr('Pustaka perhitungan', 'Calculation library'),
			tr('Menghitung jadwal salat dan arah kiblat.', 'Calculates prayer times and the qibla direction.')
		],
		[
			'quran.com',
			tr("Teks Al-Qur'an", 'Quran text'),
			tr('Teks Utsmani, transliterasi, dan arti per kata.', 'Uthmani text, transliteration, and word-by-word meanings.')
		],
		[
			'Kementerian Agama RI',
			tr('Terjemahan & doa', 'Translation & duas'),
			tr(
				"Terjemahan ayat Al-Qur'an, dan doa tambahan dari buku Kumpulan Doa Sehari-hari (2013). Teks Arab doa disalin dari buku; transliterasi dan terjemahannya disusun ulang.",
				'Quran verse translations, plus extra duas from the book Kumpulan Doa Sehari-hari (2013). The Arabic text of the duas is copied from the book; their transliteration and translation were rewritten.'
			)
		]
	]);
</script>

<svelte:head><title>{tr('Lainnya', 'More')} · Muslims Daily</title></svelte:head>

<header class="page-head">
	<div class="label">{tr('Pengaturan', 'Settings')}</div>
	<h1>{tr('Lainnya', 'More')}</h1>
</header>

{#if install.ready && !install.standalone}
	<div class="card list">
		<button class="row press" onclick={() => install.ask()}>
			<span class="ico"><Icon name="device" size={19} /></span>
			<span class="grow">
				<span class="rt">{tr('Pasang di layar utama', 'Install to home screen')}</span>
				<span class="rs">{installSub}</span>
			</span>
			<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
		</button>
	</div>
{/if}

<div class="card list">
	<button class="row press" data-tour="tour" onclick={() => tour.start()}>
		<span class="ico"><Icon name="flag" size={19} /></span>
		<span class="grow">
			<span class="rt">{tr('Tour aplikasi', 'App tour')}</span>
			<span class="rs">{tr('Kenalan lagi sama fitur-fitur utama', 'Get to know the main features again')}</span>
		</span>
		<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
	</button>
</div>

<nav class="card list" aria-label={tr('Pengaturan jadwal dan data', 'Schedule and data settings')}>
	{#each ROWS as r (r.href)}
		<a class="row press" href={r.href}>
			<span class="ico"><Icon name={r.icon} size={19} /></span>
			<span class="grow">
				<span class="rt">{r.title}</span>
				<span class="rs" class:warn={r.warn}>{r.sub}</span>
			</span>
			<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
		</a>
	{/each}
</nav>

<section class="card group">
	<div class="label">{tr('Tampilan', 'Appearance')}</div>
	<div class="seg wide" role="group" aria-label={tr('Tema tampilan', 'Theme')}>
		{#each THEMES as [m, name, icon] (m)}
			<button class="ti" aria-pressed={theme.value.mode === m} onclick={() => (theme.value = { mode: m })}><Icon name={icon} size={16} />{name}</button>
		{/each}
	</div>
	<p class="hint">
		{tr('Mode gelap nyaman untuk tahajud dan membaca doa di malam hari.', 'Dark mode is easy on the eyes for tahajjud and reading duas at night.')}
	</p>

	<div class="label mt">{tr('Huruf Arab', 'Arabic font')}</div>
	<a class="font press" href="/lainnya/huruf">
		<span class="fa" lang="ar" style:font-family={fontByKey(arabicFont.value.key).family}>بِسْمِ ٱللَّهِ</span>
		<span class="grow">{fontByKey(arabicFont.value.key).name}</span>
		<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
	</a>

	<div class="label mt">Bahasa · Language</div>
	<div class="seg wide" role="group" aria-label="Bahasa · Language">
		{#each LANGS as l (l.code)}
			<button aria-pressed={lang.value.code === l.code} lang={l.code} onclick={() => (lang.value = { code: l.code })}>{l.label}</button>
		{/each}
	</div>
	<p class="hint">
		{tr("Isi doa, dzikir, dan terjemahan Al-Qur'an tetap berbahasa Indonesia.", 'Duas, dhikr, and Quran translations stay in Indonesian.')}
	</p>
</section>

<div class="sec-h"><h2>{tr('Tentang', 'About')}</h2></div>
<section class="card about">
	<img src="/icons/icon-192.png" alt="" width="56" height="56" />
	<div>
		<div class="v">Muslims Daily</div>
		<p class="sub">
			{tr(
				'Aplikasi open source, gratis, tanpa iklan, dan tanpa akun. Semua catatan tersimpan di perangkatmu sendiri.',
				'Open source and free, with no ads and no account. Everything you log stays on your own device.'
			)}
		</p>
	</div>
</section>
<button class="card credits-btn press" onclick={() => creditsDlg?.showModal()}>
	<Icon name="heart" size={18} />
	<span class="grow">{tr('Kredit', 'Credits')}</span>
	<Icon name="chevron" size={16} />
</button>
<p class="ver num">Muslims Daily v{__APP_VERSION__}{__APP_COMMIT__ ? ` · ${__APP_COMMIT__}` : ''}</p>

<dialog
	bind:this={creditsDlg}
	class="sheet"
	aria-labelledby="credits-title"
	onclick={(e) => e.target === creditsDlg && creditsDlg?.close()}
>
	<div class="sheet-in">
		<div class="sheet-h">
			<h2 id="credits-title">{tr('Kredit', 'Credits')}</h2>
			<button class="x press" aria-label={tr('Tutup', 'Close')} onclick={() => creditsDlg?.close()}><Icon name="x" size={18} /></button>
		</div>
		{#each CREDITS as [name, kind, desc] (name)}
			<div class="crow">
				<div class="v">{name} <span class="kind">{kind}</span></div>
				<div class="sub">{desc}</div>
			</div>
		{/each}
	</div>
</dialog>

<style>
	.font {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-top: 8px;
		padding: 8px 12px;
		border-radius: 12px;
		border: 1px solid var(--line);
		color: var(--ink);
		font-weight: 700;
		font-size: 14px;
		text-decoration: none;
	}
	.fa {
		font-size: 22px;
		line-height: 1.7;
		color: var(--navy);
		direction: rtl;
	}
	.list {
		padding: 4px 0;
		margin-bottom: 12px;
	}
	.row {
		display: flex;
		width: 100%;
		text-align: left;
		align-items: center;
		gap: 14px;
		padding: 12px 14px 12px 16px;
		color: inherit;
		text-decoration: none;
		position: relative;
	}
	/* garis pemisah mulai setelah ikon, seperti daftar pengaturan di HP */
	.row + .row::before {
		content: '';
		position: absolute;
		top: 0;
		left: 66px;
		right: 0;
		border-top: 1px solid var(--line);
	}
	.row:active {
		background: var(--sunk);
	}
	.ico {
		width: 36px;
		height: 36px;
		flex: none;
		border-radius: 11px;
		display: grid;
		place-items: center;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.rt {
		display: block;
		font-weight: 700;
		font-size: 14.5px;
		color: var(--ink);
	}
	.rs {
		display: block;
		margin-top: 2px;
		font-size: 12.5px;
		color: var(--ink2);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.rs.warn {
		color: var(--peach-ink);
		font-weight: 600;
	}
	.go {
		display: inline-grid;
		color: var(--ink3);
	}
	.group {
		padding: 16px;
		margin-bottom: 12px;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.v {
		font-weight: 700;
		font-size: 14.5px;
		color: var(--ink);
	}
	.sub {
		display: block;
		font-size: 12px;
		color: var(--ink2);
		margin-top: 2px;
		line-height: 1.5;
	}
	.hint {
		font-size: 12px;
		color: var(--ink3);
		margin: 12px 0 0;
		line-height: 1.5;
	}
	.mt {
		margin-top: 18px;
	}
	.wide {
		display: flex;
		width: 100%;
		margin-top: 8px;
	}
	.wide button {
		flex: 1;
	}
	.ti {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
	}
	.about {
		display: flex;
		gap: 14px;
		align-items: center;
		padding: 16px;
	}
	.ver {
		margin: 14px 0 0;
		text-align: center;
		font-size: 12px;
		color: var(--ink3, var(--ink2));
	}
	.credits-btn {
		margin-top: 12px;
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 16px;
		text-align: left;
		color: var(--navy);
		font-weight: 700;
		font-size: 14.5px;
	}
	.credits-btn .grow {
		color: var(--ink);
	}
	.credits-btn :global(svg:last-child) {
		color: var(--ink3);
	}
	.sheet {
		margin: auto auto 0;
		width: 100%;
		max-width: 430px;
		max-height: 80dvh;
		padding: 0;
		border: 0;
		border-radius: var(--r-lg) var(--r-lg) 0 0;
		background: var(--card);
		color: var(--ink);
		border-top: 1px solid var(--line-strong);
		box-shadow: 0 -10px 40px -20px var(--frame-shadow);
	}
	.sheet[open] {
		animation: sheet-up 0.32s var(--ease);
	}
	.sheet::backdrop {
		background: rgba(15, 26, 38, 0.45);
		animation: fade 0.25s var(--ease);
	}
	@keyframes sheet-up {
		from {
			transform: translateY(100%);
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet[open],
		.sheet::backdrop {
			animation: none;
		}
	}
	.sheet-in {
		padding: 18px 18px calc(22px + var(--safe-b));
	}
	.sheet-h {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 6px;
	}
	.sheet-h h2 {
		margin: 0;
		font-family: var(--f-disp);
		font-weight: 500;
		font-size: 21px;
		letter-spacing: -0.02em;
	}
	.x {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: var(--sunk);
		color: var(--ink2);
		display: grid;
		place-items: center;
	}
	.crow {
		padding: 12px 0;
		border-bottom: 1px solid var(--line);
	}
	.crow:last-child {
		border-bottom: 0;
	}
	.kind {
		font-weight: 500;
		font-size: 12px;
		color: var(--ink3);
		margin-left: 4px;
	}
	.about img {
		border-radius: 16px;
		flex: none;
	}
	.about p {
		margin: 2px 0 0;
	}
</style>
