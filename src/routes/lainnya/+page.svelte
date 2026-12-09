<script lang="ts">
	import { goto } from '$app/navigation';
	import PageHead from '#lib/components/PageHead.svelte';
	import UpdateCheck from '#lib/components/UpdateCheck.svelte';
	import LangFlag from '#lib/components/LangFlag.svelte';
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import PlaceBadge from '#lib/components/PlaceBadge.svelte';
	import { wilayahById, wilayahName } from '#lib/wilayah.ts';
	import ThemeArt from '#lib/components/ThemeArt.svelte';
	import ReadViewArt from '#lib/components/ReadViewArt.svelte';
	import { trackerSummary } from '#lib/backup.ts';
	import { formatLong } from '#lib/date.ts';
	import { LANGS, lang, locale, prayerName, tr } from '#lib/i18n.svelte.ts';
	import { METHODS, PRAYERS } from '#lib/prayer.ts';
	import { arabicFont, backupMeta, reading, settings, theme, tracker, type ThemeMode } from '#lib/state/app.svelte.ts';
	import { fontByKey } from '#lib/arabicFont.ts';
	import { install } from '#lib/state/install.svelte.ts';
	import { adzan, adzanSummary } from '#lib/state/adzan.svelte.ts';
	import { tour } from '#lib/state/tour.svelte.ts';
	import { offline } from '#lib/state/offline.svelte.ts';
	import OfflineCard from '#lib/components/OfflineCard.svelte';
	import { akun } from '#lib/state/akun.svelte.ts';

	const INSTALL_SUB = $derived({
		prompt: tr('Sekali ketuk, tanpa toko aplikasi', 'One tap, no app store'),
		ios: tr('Lewat tombol Bagikan di Safari', 'Through the Share button in Safari'),
		'ios-other': tr('Di iPhone, install lewat Safari', 'On iPhone, install it from Safari'),
		inapp: tr('Buka di Safari atau Chrome dulu', 'Open in Safari or Chrome first'),
		manual: tr('Lewat menu browser', 'Through the browser menu')
	});
	const installSub = $derived(
		install.installed
			? tr('Sudah terpasang. Buka dari layar utama', 'Already installed. Open it from your home screen')
			: INSTALL_SUB[install.platform]
	);

	const s = $derived(settings.value);
	const arFont = $derived(fontByKey(arabicFont.value.key));

	const lastBackup = $derived(backupMeta.value.lastAt ? new Date(backupMeta.value.lastAt) : null);
	// sudah masuk akun: data tersimpan di akun, tidak perlu diingatkan mencadangkan
	const neverBackedUp = $derived(!akun.value.token && !lastBackup && trackerSummary(tracker.value).days > 0);

	// nama dari data wilayah (label tersimpan dari versi lama bisa saja "Bogor", bukan "Kota Bogor")
	const place = $derived.by(() => {
		if (s.place === 'gps') return tr('Lokasi saya (GPS)', 'My location (GPS)');
		const w = wilayahById(s.place);
		return w ? wilayahName(w) : s.label;
	});
	const method = $derived(METHODS.find((m) => m.key === s.method)?.name ?? '');
	const madhab = $derived(s.madhab === 'hanafi' ? 'Hanafi' : "Syafi'i");
	const adjusted = $derived(PRAYERS.filter((p) => s.adjust[p.key]));
	const adjustSum = $derived(
		adjusted.length
			? adjusted.map((p) => `${prayerName(p.key)} ${s.adjust[p.key]! > 0 ? '+' : '−'}${Math.abs(s.adjust[p.key]!)}`).join(', ')
			: tr('Tanpa koreksi', 'No adjustments')
	);

	// Label status di kanan baris adzan bila perlu perhatian; penjelasan lengkapnya ada di subjudul.
	const adzanIssue = $derived(
		!adzan.ready
			? ''
			: adzan.support === 'ios-install'
				? tr('Install dulu', 'Install first')
				: adzan.support === 'ok' && adzan.permission === 'denied'
					? tr('Ditolak', 'Blocked')
					: ''
	);

	// Baris pengaturan jadwal: judul lengkap + subjudul yang memuat SEMUA yang diatur di halamannya.
	const SCHED: { href: string; icon: IconName; title: string; sub: string; tone: string; issue?: string }[] = $derived([
		{
			href: '/lainnya/metode',
			icon: 'sun',
			title: tr('Metode perhitungan', 'Calculation method'),
			sub: `${method} · ${prayerName('ashar')} ${madhab}`,
			tone: 'gold'
		},
		{
			href: '/lainnya/koreksi',
			icon: 'sliders',
			title: tr('Koreksi jadwal', 'Time adjustments'),
			sub: `${adjustSum} · ${tr(`imsak ${s.imsak} menit`, `imsak ${s.imsak} min`)}`,
			tone: 'navy'
		},
		{
			href: '/lainnya/adzan',
			icon: 'bell',
			title: tr('Notifikasi adzan', 'Adhan notifications'),
			sub: adzanSummary() || ' ',
			tone: 'peach',
			issue: adzanIssue
		}
	]);

	const backupSub = $derived(
		lastBackup
			? tr(`Terakhir ${formatLong(lastBackup, locale())}`, `Last backup ${formatLong(lastBackup, locale())}`)
			: tr('Belum pernah dicadangkan', 'Never backed up')
	);
	// Baris Data: peringatan cadangan bila perlu, selain itu kapan terakhir dicadangkan dan status offline.
	const dataSub = $derived(
		neverBackedUp
			? tr('Belum pernah dicadangkan', 'Never backed up')
			: `${akun.value.token ? tr('Tersimpan di akun', 'Saved to your account') : backupSub} · ${offline.ready ? tr('siap offline', 'ready offline') : tr('menyiapkan offline', 'getting ready offline')}`
	);

	const THEMES: [ThemeMode, string, 'device' | 'sun' | 'moon'][] = $derived([
		['system', 'Device', 'device'],
		['light', tr('Terang', 'Light'), 'sun'],
		['dark', tr('Gelap', 'Dark'), 'moon']
	]);

	// Tampilan baca Al-Qur'an: Scroll per surat atau Mushaf satu halaman per layar
	const VIEWS = $derived([
		{ v: 'gulir' as const, name: 'Scroll', icon: 'list' as const, sub: tr('Per surat, dengan terjemahan', 'By surah, with translation') },
		{ v: 'mushaf' as const, name: 'Mushaf', icon: 'book' as const, sub: tr('Satu layar satu halaman', 'One page per screen') }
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
			tr('Edisi Indonesia & Inggris', 'Indonesian & English editions'),
			tr(
				'Terjemahan dzikir (edisi Indonesia alih bahasa H. Mahrus Ali). Teks Arab dan edisi Inggris dari hisnmuslim.com.',
				'Dhikr translations (Indonesian edition by H. Mahrus Ali). Arabic text and the English edition from hisnmuslim.com.'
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
			'Wikidata · Wikimedia Commons',
			tr('Daftar wilayah & lambang', 'Regions & emblems'),
			tr(
				'Daftar kabupaten/kota, koordinat, dan lambang daerah. Lambang adalah milik pemerintah daerah masing-masing; Muslims Daily tidak berafiliasi dengan pemerintah daerah mana pun.',
				'The list of regencies and cities, their coordinates, and regional emblems. Each emblem belongs to its regional government; Muslims Daily is not affiliated with any of them.'
			)
		],
		[
			'flag-icons',
			tr('Bendera negara', 'Country flags'),
			tr('Bendera untuk lokasi GPS di luar Indonesia (lisensi MIT).', 'Flags for GPS locations outside Indonesia (MIT license).')
		],
		[
			'country-coder',
			tr('Negara dari lokasi', 'Country from location'),
			tr('Menentukan negara dari koordinat GPS, langsung di HP tanpa internet.', 'Works out the country from GPS coordinates, right on the phone with no internet.')
		],
		[
			'adhan',
			tr('Pustaka perhitungan', 'Calculation library'),
			tr('Menghitung jadwal salat dan arah kiblat.', 'Calculates prayer times and the qibla direction.')
		],
		[
			'quran.com',
			tr("Teks Al-Qur'an", 'Quran text'),
			tr(
				'Teks Utsmani, transliterasi, arti per kata, dan terjemahan Inggris Saheeh International.',
				'Uthmani text, transliteration, word-by-word meanings, and the Saheeh International English translation.'
			)
		],
		[
			'Muslims Daily',
			tr('Terjemahan Inggris doa', 'English dua translations'),
			tr(
				'Doa dan wirid tanpa terjemahan Inggris terbuka, diterjemahkan dari teks Arabnya.',
				'Duas and wird with no open English translation, translated from the Arabic.'
			)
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

<PageHead icon="dots" tone="plum" label={tr('Pengaturan', 'Settings')} title={tr('Lainnya', 'More')} />

<!-- Penjelasan cincin di tombol Lainnya: selama mengunduh, lalu sekali saat sudah bisa dipakai offline. -->
<OfflineCard />

{#if install.ready && !install.standalone}
	<!-- Banner install: pintu lengkung seperti ikon aplikasi, seluruh kartu bisa diketuk. -->
	<button class="banner press" onclick={() => install.ask()}>
		<svg class="door" viewBox="0 0 40 48" aria-hidden="true">
			<path d="M3 48V21C3 11 11 5 20 1C29 5 37 11 37 21V48Z" fill="#d3e4f3" />
			<circle cx="24" cy="22" r="5" fill="#eda07d" />
			<path d="M3 48V38C12 33 26 33 37 37V48Z" fill="#fdf3ea" />
			<path d="M3 48V21C3 11 11 5 20 1C29 5 37 11 37 21V48" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.5" />
		</svg>
		<span class="grow">
			<span class="bt">{install.installed ? tr('Muslims Daily sudah terpasang', 'Muslims Daily is installed') : 'Install Muslims Daily'}</span>
			<span class="bs">{installSub}</span>
		</span>
		{#if !install.installed}<span class="pill">Install</span>{/if}
	</button>
{/if}

<!-- Kartu jadwal salat: lokasi menonjol di kepala kartu, lalu baris pengaturan dengan subjudul lengkap. -->
<section class="card sched" data-tour="jadwal" aria-label={tr('Pengaturan jadwal salat', 'Prayer times settings')}>
	<a class="sh press" href="/lainnya/lokasi">
		<!-- lambang daerah, bendera negara (GPS di luar Indonesia), atau pintu lengkung -->
		<PlaceBadge place={s.place} lat={s.lat} lng={s.lng} />
		<span class="grow">
			<span class="sk">{tr('Jadwal salat untuk', 'Prayer times for')}</span>
			<span class="sp">{place}</span>
		</span>
		<span class="chg">{tr('Ubah', 'Change')}</span>
	</a>
	{#each SCHED as r (r.href)}
		<a class="sl press" href={r.href}>
			<span class="si t-{r.issue ? 'rose' : r.tone}"><Icon name={r.icon} size={18} /></span>
			<span class="grow">
				<span class="rt">{r.title}</span>
				<span class="rs">{r.sub}</span>
			</span>
			{#if r.issue}
				<span class="st">{r.issue}</span>
			{:else}
				<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
			{/if}
		</a>
	{/each}
</section>

<section class="card group">
	<div class="label">{tr('Tampilan', 'Appearance')}</div>
	<!-- Huruf Arab paling atas: ubin pintu lengkung (seperti menu Beranda) berisi contoh huruf yang sedang dipakai. -->
	<a class="font press" data-tour="huruf" href="/lainnya/huruf">
		<span class="arch" lang="ar" style:font-family={arFont.family}>بِسْمِ</span>
		<span class="grow">
			<span class="ft">{tr('Huruf Arab', 'Arabic font')}</span>
			<span class="fn">{arFont.name}</span>
		</span>
		<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
	</a>

	<div class="blk">
		<div class="label">{tr('Tema', 'Theme')}</div>
		<div class="themes" role="radiogroup" aria-label={tr('Tema tampilan', 'Theme')}>
			{#each THEMES as [m, name, icon] (m)}
				{@const on = theme.value.mode === m}
				<button class="tt press" role="radio" aria-checked={on} onclick={() => (theme.value = { mode: m })}>
					<span class="art"><ThemeArt mode={m} /></span>
					<span class="tn"><Icon name={icon} size={14} />{name}</span>
					<span class="ck" aria-hidden="true"><Icon name="check" size={11} stroke={3} /></span>
				</button>
			{/each}
		</div>
		<p class="hint">
			{tr('Mode gelap nyaman untuk tahajud dan membaca doa di malam hari.', 'Dark mode is easy on the eyes for tahajjud and reading duas at night.')}
		</p>
	</div>

	<div class="blk" data-tour="tampilan-quran">
		<div class="label">{tr("Tampilan Al-Qur'an", 'Quran view')}</div>
		<div class="views" role="radiogroup" aria-label={tr("Tampilan baca Al-Qur'an", 'Quran reading view')}>
			{#each VIEWS as it (it.v)}
				{@const on = reading.value.view === it.v}
				<button class="tt vt press" role="radio" aria-checked={on} onclick={() => (reading.value = { ...reading.value, view: it.v })}>
					<span class="art"><ReadViewArt view={it.v} {on} /></span>
					<span class="tn"><Icon name={it.icon} size={14} />{it.name}</span>
					<span class="td">{it.sub}</span>
					<span class="ck" aria-hidden="true"><Icon name="check" size={11} stroke={3} /></span>
				</button>
			{/each}
		</div>
		<p class="hint">
			{reading.value.view === 'mushaf'
				? tr('Seperti mushaf cetak Madinah: geser untuk membalik halaman, ketuk ayat untuk arti dan menu.', 'Like a printed Madinah mushaf: swipe to turn pages, tap a verse for its meaning and menu.')
				: tr('Satu surat dari atas ke bawah, lengkap dengan Latin, terjemahan, dan arti per kata.', 'A whole surah top to bottom, with Latin, translation, and word-by-word meanings.')}
		</p>
	</div>

	<div class="blk">
		<div class="label">Bahasa · Language</div>
		<!-- indikator putih meluncur ke bahasa yang dipilih -->
		<div
			class="langs"
			role="radiogroup"
			aria-label="Bahasa · Language"
			style:--n={LANGS.length}
			style:--i={Math.max(0, LANGS.findIndex((l) => l.code === lang.value.code))}
		>
			<span class="thumb" aria-hidden="true"></span>
			{#each LANGS as l (l.code)}
				<button role="radio" aria-checked={lang.value.code === l.code} lang={l.code} onclick={() => (lang.value = { code: l.code })}>
					<span class="code"><LangFlag code={l.code} /></span>{l.label}
				</button>
			{/each}
		</div>
		<p class="hint">
			{tr("Terjemahan doa, dzikir, dan Al-Qur'an ikut berganti.", 'Translations of duas, dhikr, and the Quran switch too.')}
		</p>
	</div>
</section>

<div class="card list">
	{#if __ACCOUNT_URL__}
		<a class="row press" href="/lainnya/akun">
			<span class="ico"><Icon name="user" size={19} /></span>
			<span class="grow">
				<span class="rt">{tr('Akun', 'Account')}</span>
				<span class="rs">
					{akun.value.token && akun.value.user
						? tr(`Sinkron aktif · ${akun.value.user.email}`, `Syncing · ${akun.value.user.email}`)
						: tr('Masuk supaya data ikut ke HP lain', 'Sign in to take your data to another phone')}
				</span>
			</span>
			<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
		</a>
	{/if}
	<a class="row press" data-tour="backup" href="/lainnya/data">
		<span class="ico" class:t-peach={neverBackedUp}><Icon name="device" size={19} /></span>
		<span class="grow">
			<span class="rt">Data</span>
			<span class="rs" class:warn={neverBackedUp}>{dataSub}</span>
		</span>
		<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
	</a>
	<button class="row press" onclick={() => (tour.replay(), goto('/'))}>
		<span class="ico"><Icon name="sunrise" size={19} /></span>
		<span class="grow">
			<span class="rt">{tr('Mulai onboarding lagi', 'Replay onboarding')}</span>
			<span class="rs">{tr('Ulangi sambutan: nama, ibadah, lokasi, dan akun', 'Go through the welcome again: name, habits, location, and account')}</span>
		</span>
		<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
	</button>
	<button class="row press" data-tour="tour" onclick={() => tour.start()}>
		<span class="ico"><Icon name="flag" size={19} /></span>
		<span class="grow">
			<span class="rt">{tr('Tour aplikasi', 'App tour')}</span>
			<span class="rs">{tr('Kenalan lagi sama fitur-fitur utama', 'Get to know the main features again')}</span>
		</span>
		<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
	</button>
</div>

<div class="sec-h"><h2>{tr('Tentang', 'About')}</h2></div>
<section class="card about-card">
	<div class="about">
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
	</div>
	<!-- versi dan cek update, menyatu di bawah kartu Tentang -->
	<UpdateCheck />
</section>
<button class="card credits-btn press" onclick={() => creditsDlg?.showModal()}>
	<Icon name="heart" size={18} />
	<span class="grow">{tr('Kredit', 'Credits')}</span>
	<Icon name="chevron" size={16} />
</button>
<a class="card credits-btn press" href="/lainnya/changelog">
	<Icon name="list" size={18} />
	<span class="grow">Changelog</span>
	<span class="vtag num">v{__APP_VERSION__}</span>
	<Icon name="chevron" size={16} />
</a>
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
		gap: 14px;
		margin-top: 10px;
		padding: 10px 14px 10px 10px;
		border-radius: 16px;
		background: linear-gradient(120deg, var(--card) 40%, var(--navy-soft));
		border: 1px solid var(--line);
		color: var(--ink);
		text-decoration: none;
	}
	.font:hover .arch {
		transform: translateY(-1px);
	}
	/* pintu lengkung seperti ikon aplikasi, dengan garis lengkung tipis di dalamnya */
	.arch {
		position: relative;
		width: 58px;
		height: 64px;
		flex: none;
		display: grid;
		place-items: center;
		padding-top: 8px;
		border-radius: 999px 999px 14px 14px;
		background: linear-gradient(180deg, var(--card) -30%, var(--navy-soft) 85%);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		color: var(--navy);
		font-size: 21px;
		line-height: 1;
		direction: rtl;
		transition: transform 0.25s var(--ease);
	}
	.arch::after {
		content: '';
		position: absolute;
		inset: 4px;
		border-radius: inherit;
		border: 1px solid currentColor;
		opacity: 0.16;
		pointer-events: none;
	}
	.ft {
		display: block;
		font-weight: 700;
		font-size: 15px;
	}
	.fn {
		display: block;
		margin-top: 2px;
		font-size: 12.5px;
		color: var(--ink2);
	}
	/* blok berikutnya dipisah garis tipis supaya kelompoknya terbaca */
	.blk {
		margin-top: 16px;
		padding-top: 14px;
		border-top: 1px solid var(--line);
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
	.ico.t-peach {
		background: var(--peach-soft);
		color: var(--peach-ink);
	}
	/* ---- banner install ---- */
	.banner {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		margin-bottom: 12px;
		padding: 14px 14px 14px 16px;
		border-radius: var(--r-md);
		background: var(--navy);
		color: var(--on-navy);
		text-align: left;
		box-shadow: var(--shadow);
	}
	.door {
		width: 40px;
		height: 48px;
		flex: none;
	}
	.bt {
		display: block;
		font-weight: 700;
		font-size: 15px;
	}
	.bs {
		display: block;
		margin-top: 2px;
		font-size: 12.5px;
		opacity: 0.78;
	}
	.pill {
		flex: none;
		padding: 7px 13px;
		border-radius: 999px;
		background: var(--peach-sun);
		color: #4a2414;
		font-size: 12.5px;
		font-weight: 800;
	}
	/* ---- kartu jadwal salat ---- */
	.sched {
		overflow: hidden;
		margin-bottom: 12px;
	}
	.sh {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 13px 14px 13px 16px;
		background: var(--navy-soft);
		color: var(--navy);
		text-decoration: none;
	}
	.sk {
		display: block;
		font-size: 12px;
		font-weight: 600;
		color: var(--navy);
		opacity: 0.85;
	}
	.sp {
		display: block;
		margin-top: 1px;
		font-family: var(--f-disp);
		font-size: 20px;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--ink);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.chg {
		flex: none;
		padding: 5px 12px;
		border-radius: 999px;
		background: var(--card);
		color: var(--navy);
		font-size: 12px;
		font-weight: 700;
		box-shadow: var(--shadow);
	}
	.sl {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 11px 14px 11px 16px;
		color: inherit;
		text-decoration: none;
		position: relative;
	}
	.sl + .sl::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50px;
		right: 0;
		border-top: 1px solid var(--line);
	}
	.sl:active {
		background: var(--sunk);
	}
	/* ikon tanpa kotak: cukup warnanya, supaya kepala kartu tetap jadi pusat perhatian */
	.si {
		width: 22px;
		flex: none;
		display: grid;
		place-items: center;
		color: var(--navy);
	}
	.si.t-gold {
		color: var(--gold-ink);
	}
	.si.t-peach {
		color: var(--peach-ink);
	}
	.si.t-rose {
		color: var(--rose);
	}
	.st {
		flex: none;
		padding: 3px 9px;
		border-radius: 999px;
		background: var(--rose-soft);
		color: var(--rose);
		font-size: 11.5px;
		font-weight: 800;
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
	/* ---- tema: tiga ubin bergambar ---- */
	.themes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		margin-top: 10px;
	}
	.tt {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		padding: 8px 6px 9px;
		border-radius: 16px;
		border: 1px solid var(--line);
		background: var(--sunk);
		color: var(--ink2);
		transition:
			border-color 0.25s var(--ease),
			background 0.25s var(--ease),
			box-shadow 0.25s var(--ease),
			color 0.25s var(--ease);
	}
	.tt[aria-checked='true'] {
		background: var(--card);
		border-color: var(--navy);
		box-shadow:
			0 0 0 1px var(--navy),
			var(--shadow);
		color: var(--ink);
	}
	.art {
		width: 100%;
		max-width: 78px;
		transition: transform 0.3s var(--ease);
	}
	.tt[aria-checked='true'] .art {
		transform: translateY(-1px) scale(1.04);
	}
	.tn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 12px;
		font-weight: 700;
	}
	.ck {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 18px;
		height: 18px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--navy);
		color: var(--on-navy);
		opacity: 0;
		transform: scale(0.5);
		transition:
			opacity 0.2s var(--ease),
			transform 0.3s var(--ease);
	}
	.tt[aria-checked='true'] .ck {
		opacity: 1;
		transform: none;
	}
	/* ---- baca Al-Qur'an: dua ubin bergambar, gaya sama dengan tema ---- */
	.views {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 10px;
	}
	.vt {
		gap: 4px;
		padding: 10px 8px 11px;
	}
	.vt .art {
		max-width: 104px;
		margin-bottom: 2px;
	}
	.td {
		font-size: 11px;
		line-height: 1.35;
		text-align: center;
		color: var(--ink3);
	}
	/* ---- bahasa: segmented dengan indikator meluncur ---- */
	.langs {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--n), 1fr);
		margin-top: 10px;
		padding: 4px;
		border-radius: 14px;
		background: var(--sunk);
	}
	.thumb {
		position: absolute;
		top: 4px;
		bottom: 4px;
		left: 4px;
		width: calc((100% - 8px) / var(--n));
		border-radius: 10px;
		background: var(--card);
		box-shadow: var(--shadow);
		transform: translateX(calc(var(--i) * 100%));
		transition: transform 0.35s var(--ease);
	}
	.langs button {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 38px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink3);
		transition: color 0.25s var(--ease);
	}
	.langs button[aria-checked='true'] {
		color: var(--ink);
	}
	/* bendera dalam pil kecil, sebesar label kode bahasa sebelumnya */
	.code {
		position: relative;
		flex: none;
		width: 24px;
		height: 16px;
		border-radius: 5px;
		overflow: hidden;
		opacity: 0.55;
		transition: opacity 0.25s var(--ease);
	}
	.code::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px var(--line-strong);
	}
	.langs button[aria-checked='true'] .code {
		opacity: 1;
	}
	.about-card {
		overflow: hidden;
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
	.credits-btn + .credits-btn {
		margin-top: 8px;
		text-decoration: none;
	}
	.vtag {
		font-size: 12px;
		font-weight: 700;
		color: var(--ink3);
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
