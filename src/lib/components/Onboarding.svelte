<script lang="ts">
	import LangFlag from '#lib/components/LangFlag.svelte';
	import { fade, fly } from 'svelte/transition';
	import { SKY } from './Hero.svelte';
	import Flame from './Flame.svelte';
	import IbadahPicker from './IbadahPicker.svelte';
	import Icon, { type IconName } from './Icon.svelte';
	import LocationForm from './LocationForm.svelte';
	import PlaceBadge from './PlaceBadge.svelte';
	import ReadViewArt from './ReadViewArt.svelte';
	import ThemeArt from './ThemeArt.svelte';
	import ReadViewPreview from './ReadViewPreview.svelte';
	import AuthForm from './AuthForm.svelte';
	import { onMount } from 'svelte';
	import { accountMessage } from '#lib/accountText.ts';
	import { accountAvailable, akun, codeOf, finishGoogle, googleReturn } from '#lib/state/sync.svelte.ts';
	import { formatTime, tzLabel } from '#lib/date.ts';
	import { IBADAH, type IbadahPrefs } from '#lib/ibadah.ts';
	import { ibadahInfo } from '#lib/ibadahMeta.ts';
	import { LANGS, lang, placeLabel, prayerName, tr } from '#lib/i18n.svelte.ts';
	import { nextPrayer } from '#lib/prayer.ts';
	import { clock, ibadahPrefs, profile, reading, schedule, settings, theme, type ThemeMode } from '#lib/state/app.svelte.ts';
	import { tour } from '#lib/state/tour.svelte.ts';
	import { TOUR_FULL, TOUR_SHORT, tourSteps, type TourMode } from '#lib/tour.ts';

	/**
	 * Perkenalan layar penuh saat aplikasi pertama dibuka: bahasa, isi aplikasi, ibadah yang mau dijaga,
	 * tampilan baca Al-Qur'an, lokasi, nama panggilan dan akun (opsional), lalu sapaan dan pilihan tour. Langit di pintu berganti tiap langkah dan mataharinya berjalan
	 * dari Subuh sampai Maghrib; di langkah terakhir langit Maghrib memenuhi bagian atas layar sebagai perayaan.
	 * Rancangan: design/prototype/onboarding-sambutan.html.
	 */
	// Langkah Al-Qur'an di antara Dzuhur dan Ashar: siang yang mulai hangat.
	// Langkah akun di antara Ashar dan Maghrib: sore keemasan.
	const SKIES = [
		SKY.subuh.g,
		SKY.dhuha.g,
		SKY.dzuhur.g,
		'linear-gradient(180deg,#9EC3E6 0%,#D2D8E0 60%,#EDE3D8 100%)',
		SKY.ashar.g,
		'linear-gradient(180deg,#E8B98E 0%,#F1D2B4 55%,#F6E6D6 100%)',
		SKY.maghrib.g
	];
	// Posisi matahari tiap langkah, dalam persen ukuran matahari dari titik tengahnya.
	const SUN = [
		[-125, 35],
		[-75, -105],
		[-30, -150],
		[40, -135],
		[100, -75],
		[122, -10],
		[135, 55]
	];
	const IBADAH_STEP = 2;
	const QURAN_STEP = 3;
	const LOCATION_STEP = 4;
	const ACCOUNT_STEP = 5;
	const LAST = SKIES.length - 1;

	// Bintang dan konfeti ditaruh deterministik (seperti Hero) supaya tidak berubah tiap render.
	const STARS = Array.from({ length: 16 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 55, s: 1.2 + (i % 4) * 0.5, d: 2.4 + (i % 5) * 0.7, dl: (i % 7) * 0.4, glow: i % 6 === 0 }));
	const CONFETTI = Array.from({ length: 12 }, (_, i) => ({
		x: 8 + ((i * 41) % 86),
		d: 2.2 + (i % 4) * 0.45,
		dl: (i % 5) * 0.5,
		c: ['#f2d9a8', '#ffffff', '#9fe1cb', '#f5c4b3'][i % 4],
		s: 4 + (i % 3),
		round: i % 2 === 1
	}));

	// Kembali dari login Google (halaman sempat pindah ke Google): lanjutkan di langkah akun.
	const fromGoogle = typeof location !== 'undefined' && /(^|[#&])(code|error)=/.test(location.hash);
	let step = $state(fromGoogle ? ACCOUNT_STEP : 0);
	let authBusy = $state(false);
	let authError = $state('');
	const signedIn = $derived(!!akun.value.token);
	onMount(() => {
		const g = googleReturn();
		if (g?.error) authError = accountMessage(g.error);
		if (g?.code) {
			authBusy = true;
			finishGoogle(g.code)
				.catch((e) => (authError = accountMessage(codeOf(e))))
				.finally(() => (authBusy = false));
		}
	});
	// Nama panggilan langsung tersimpan (dan ikut ke akun bila nanti masuk).
	const setName = (v: string) => (profile.value = { ...profile.value, name: v.slice(0, 40) });
	let root = $state<HTMLDivElement>();
	let body = $state<HTMLDivElement>();
	// tepi area gulir: pudar atas/bawah hanya bila ada isi yang tersembunyi, pintu menyusut saat digulir
	let fadeTop = $state(false);
	let fadeBottom = $state(false);
	let shrunk = $state(false);
	function edges() {
		if (!body) return;
		fadeTop = body.scrollTop > 2;
		fadeBottom = body.scrollHeight - body.clientHeight - body.scrollTop > 2;
		shrunk = body.scrollTop > 24;
	}
	// tiap pindah langkah: gulir ke atas lalu hitung ulang tepinya setelah isi baru tergambar
	$effect(() => {
		void step;
		if (!body) return;
		body.scrollTop = 0;
		// setelah frame tergambar: layout sudah dihitung, jadi membaca ukurannya tidak memaksa hitung ulang
		requestAnimationFrame(() => setTimeout(edges));
	});

	const features: { icon: IconName; title: string; body: string }[] = $derived([
		{
			icon: 'sun',
			title: tr('Jadwal salat dan kiblat', 'Prayer times and qibla'),
			body: tr('Hitung mundur ke salat berikutnya sesuai lokasimu, plus arah kiblat.', 'A countdown to the next prayer for your location, plus the qibla.')
		},
		{
			icon: 'grid',
			title: tr('Tracker ibadah', 'Worship tracker'),
			body: tr('Catat salat dan ibadah lain yang mau kamu jaga, lengkap dengan streak dan grafiknya.', 'Log your prayers and the other habits you want to keep, with streaks and charts.')
		},
		{
			icon: 'book',
			title: "Al-Qur'an",
			body: tr('Mulai sesi baca, simpan ayat ke bookmark, lalu lanjut dari ayat terakhir.', 'Start a reading session, bookmark verses, and pick up where you left off.')
		},
		{
			icon: 'dua',
			title: tr('Doa dan dzikir', 'Duas and dhikr'),
			body: tr('Ratusan doa yang bisa disimpan ke koleksi, plus dzikir pagi petang.', 'Hundreds of duas you can save to collections, plus morning and evening dhikr.')
		}
	]);

	// Tema di langkah sambutan: langsung berlaku, jadi sisa onboarding sudah tampil sesuai pilihan.
	const THEMES: [ThemeMode, string][] = $derived([
		['system', 'Device'],
		['light', tr('Terang', 'Light')],
		['dark', tr('Gelap', 'Dark')]
	]);

	const themeNow = $derived(THEMES.find((t) => t[0] === theme.value.mode) ?? THEMES[0]);
	const nextTheme = () => (theme.value = { mode: THEMES[(THEMES.indexOf(themeNow) + 1) % THEMES.length][0] });
	const langNow = $derived(LANGS.find((l) => l.code === lang.value.code) ?? LANGS[0]);
	const nextLang = () => (lang.value = { code: LANGS[(LANGS.indexOf(langNow) + 1) % LANGS.length].code });

	// Tampilan baca Al-Qur'an: langsung tersimpan saat dipilih, cuplikannya ikut berganti.
	const VIEWS = $derived([
		{ v: 'gulir' as const, name: 'Scroll', icon: 'list' as IconName, sub: tr('Per surat, dengan terjemahan', 'By surah, with translation') },
		{ v: 'mushaf' as const, name: 'Mushaf', icon: 'book' as IconName, sub: tr('Satu layar satu halaman', 'One page per screen') }
	]);

	// Pilihan ibadah dari IbadahPicker (mode tertanam). Disimpan saat lanjut dari langkahnya,
	// jadi Beranda dan Laporan sudah siap begitu onboarding selesai. Kosong = pilih nanti di Laporan.
	let draft = $state<IbadahPrefs | null>(null);
	function saveIbadah() {
		if (!draft) return;
		if (draft.tracked.length) ibadahPrefs.value = { ...draft, setup: true };
		else if (ibadahPrefs.value.setup) ibadahPrefs.value = { ...ibadahPrefs.value, tracked: [], setup: false };
	}
	// Versi tanpa fitur akun melewati langkah akun.
	const skip = (n: number) => n === ACCOUNT_STEP && !accountAvailable();
	function goNext() {
		if (step === IBADAH_STEP) saveIbadah();
		step += skip(step + 1) ? 2 : 1;
	}
	function goBack() {
		step -= skip(step - 1) ? 2 : 1;
	}
	const kept = $derived(ibadahPrefs.value.setup ? IBADAH.filter((k) => ibadahPrefs.value.tracked.includes(k)) : []);

	const next = $derived.by(() => {
		const now = clock.now;
		if (!now) return null;
		const t = schedule(now);
		const n = nextPrayer(now, t.today, t.tomorrow);
		const mins = Math.max(0, Math.round((+n.at - +now) / 60000));
		const h = Math.floor(mins / 60);
		const m = mins % 60;
		const left = h ? tr(`${h} j ${m} m`, `${h}h ${m}m`) : tr(`${m} m`, `${m}m`);
		return { ...n, tz: tzLabel(now), left };
	});

	let mode = $state<TourMode>('short');
	function startTour() {
		tour.start();
		// pilihan singkat/lengkap sudah dibuat di sini, jadi layar pilihan di tour dilewati
		tour.choose(mode, tourSteps(mode, reading.value.view));
	}

	// Halaman di belakang tidak bisa difokus atau digulir selama onboarding terbuka.
	$effect(() => {
		const behind = document.querySelectorAll<HTMLElement>('.app, [data-tour="nav"]');
		const html = document.documentElement;
		behind.forEach((e) => (e.inert = true));
		html.style.overflow = 'hidden';
		root?.focus({ preventScroll: true });
		return () => {
			behind.forEach((e) => (e.inert = false));
			html.style.overflow = '';
		};
	});
</script>

<div
	class="ob"
	class:fin={step === LAST}
	bind:this={root}
	role="dialog"
	aria-modal="true"
	aria-label={tr('Selamat datang', 'Welcome')}
	tabindex="-1"
	style:--sx="{SUN[step][0]}%"
	style:--sy="{SUN[step][1]}%"
	out:fade|global={{ duration: 260 }}
>
	<div class="col">
		<!-- motif bintang samar di atas yang memudar ke bawah, seperti latar aplikasi -->
		<span class="motif" class:strong={step === 0} aria-hidden="true"></span>

		{#if step === LAST}
			<!-- perayaan: langit Maghrib selebar layar, konfeti, pintu kaca, centang di puncak bukit -->
			<div class="cel" aria-hidden="true" transition:fade={{ duration: 300 }}>
				<div class="cstars">
					{#each STARS as s, i (i)}<i class:glow={s.glow} style:left="{s.x}%" style:top="{s.y * 0.7}%" style:width="{s.s}px" style:height="{s.s}px" style:animation-duration="{s.d}s" style:animation-delay="{s.dl}s"></i>{/each}
				</div>
				<div class="conf">
					{#each CONFETTI as c, i (i)}<i style:left="{c.x}%" style:width="{c.s}px" style:height="{c.s}px" style:background={c.c} style:border-radius={c.round ? '50%' : '1.5px'} style:animation-duration="{c.d}s" style:animation-delay="{c.dl}s"></i>{/each}
				</div>
				<span class="csun"></span>
				<span class="cdoor"></span>
				<span class="chill"></span>
				<span class="cck"><Icon name="check" size={20} /></span>
			</div>
		{/if}

		<div class="bar">
			{#if step > 0}
				<button class="back press" aria-label={tr('Sebelumnya', 'Previous')} onclick={goBack}><Icon name="back" size={18} /></button>
			{:else}
				<span></span>
			{/if}
			{#if step < LAST}
				<button class="skip" onclick={() => tour.decline()}>{tr('Lewati', 'Skip')}</button>
			{/if}
		</div>

		{#if step < LAST}
			<div class="dwrap">
				{#if step === 0}<span class="glow" aria-hidden="true"></span>{/if}
				<div class="door s{step}" class:shrunk aria-hidden="true">
					<div class="win">
						{#each SKIES as g, i (i)}<i class="sky" class:on={i === step} style:background={g}></i>{/each}
						<div class="stars" class:on={step === 0}>
							{#each STARS as s, i (i)}<i class:glow={s.glow} style:left="{s.x}%" style:top="{s.y}%" style:width="{s.s}px" style:height="{s.s}px" style:animation-duration="{s.d}s" style:animation-delay="{s.dl}s"></i>{/each}
						</div>
						<div class="sun"></div>
						<div class="hill"></div>
					</div>
				</div>
				{#if step === 0}
					<!-- cuplikan isi aplikasi yang melayang di sekitar pintu -->
					<span class="chip c1" aria-hidden="true"><span class="ci tn-navy"><Icon name="mosque" size={13} /></span>{next ? `${prayerName(next.key)} ${formatTime(next.at)}` : prayerName('subuh')}</span>
					<span class="chip c2" aria-hidden="true"><span class="ci tn-peach"><Flame size={13} /></span>{tr('7 hari', '7 days')}</span>
					<span class="chip c3" aria-hidden="true"><span class="ci tn-gold"><Icon name="book" size={13} /></span>{tr('Al-Kahfi : 10', 'Al-Kahf : 10')}</span>
				{/if}
			</div>
		{/if}

		<div class="body" class:ft={fadeTop} class:fb={fadeBottom} bind:this={body} onscroll={edges}>
			{#key step}
				<div class="pane">
					{#if step === 0}
						<div class="welcome">
							<p class="salam ar" lang="ar">السَّلَامُ عَلَيْكُمْ</p>
							<h1 class="disp">Assalamu'alaikum</h1>
							<p class="lead">{tr('Selamat datang di Muslims Daily, aplikasi yang akan menjadi teman ibadahmu sehari-hari.', 'Welcome to Muslims Daily, the app that will be your daily worship companion.')}</p>
							<div class="orn" aria-hidden="true"><i></i><b></b><i></i></div>
						</div>
						<!-- dua kartu toggle: kiri tema, kanan bahasa. Ketuk untuk berganti; titik di pojok menunjukkan pilihan ke berapa -->
						<div class="langs" role="group" aria-label={tr('Tema dan bahasa', 'Theme and language')}>
							<button class="lc tg press" onclick={nextTheme} aria-label={tr(`Tema: ${themeNow[1]}. Ketuk untuk ganti`, `Theme: ${themeNow[1]}. Tap to change`)}>
								<span class="ab th">
									{#key themeNow[0]}<span class="sw" in:fly={{ y: 10, duration: 260 }} out:fade={{ duration: 120 }}><ThemeArt mode={themeNow[0]} /></span>{/key}
								</span>
								<span class="lt">
									<span class="st">{#key themeNow[0]}<b in:fly={{ y: 8, duration: 240 }} out:fade={{ duration: 100 }}>{themeNow[1]}</b>{/key}</span>
									<small>{tr('Tema', 'Theme')}</small>
								</span>
								<span class="pips" aria-hidden="true">{#each THEMES as t (t[0])}<i class:on={t[0] === themeNow[0]}></i>{/each}</span>
							</button>
							<button class="lc tg press" onclick={nextLang} aria-label={tr(`Bahasa: ${langNow.label}. Ketuk untuk ganti`, `Language: ${langNow.label}. Tap to change`)}>
								<span class="ab">
									{#key langNow.code}<span class="sw" in:fly={{ y: 10, duration: 260 }} out:fade={{ duration: 120 }}><LangFlag code={langNow.code} /></span>{/key}
								</span>
								<span class="lt">
									<span class="st">{#key langNow.code}<b in:fly={{ y: 8, duration: 240 }} out:fade={{ duration: 100 }}>{langNow.label}</b>{/key}</span>
									<small>{tr('Bahasa', 'Language')}</small>
								</span>
								<span class="pips" aria-hidden="true">{#each LANGS as l (l.code)}<i class:on={l.code === langNow.code}></i>{/each}</span>
							</button>
						</div>
						<div class="trust">
							<span><Icon name="heart" size={13} />{tr('Akun opsional', 'Account optional')}</span>
							<span><Icon name="device" size={13} />{tr('Tetap jalan offline', 'Works offline')}</span>
						</div>
					{:else if step === 1}
						<h1 class="disp">{tr('Isinya apa aja?', "What's inside")}</h1>
						<ul class="feat">
							{#each features as f (f.icon)}
								<li>
									<span class="fi"><Icon name={f.icon} size={19} /></span>
									<span><b>{f.title}</b><small>{f.body}</small></span>
								</li>
							{/each}
						</ul>
						<p class="note">{tr('Akun opsional. Tanpa masuk pun, semua catatan tersimpan di HP kamu.', 'An account is optional. Without one, everything stays on your phone.')}</p>
					{:else if step === IBADAH_STEP}
						<h1 class="disp">{tr('Mau jaga apa dulu?', 'What do you want to keep up?')}</h1>
						<div class="picker">
							<IbadahPicker prefs={ibadahPrefs.value} embedded onchange={(p) => (draft = p)} />
						</div>
						{#if draft && !draft.tracked.length}<p class="note">{tr('Boleh dikosongkan. Kamu bisa memilih nanti di halaman Laporan.', 'You can leave this empty and choose later in Report.')}</p>{/if}
					{:else if step === QURAN_STEP}
						<h1 class="disp">{tr("Baca Al-Qur'an enaknya gimana?", 'How do you like to read the Quran?')}</h1>
						<p class="lead">{tr('Pilih tampilan yang paling nyaman buat kamu.', 'Pick the view that feels right for you.')}</p>
						<div class="rv">
							<ReadViewPreview view={reading.value.view} />
						</div>
						<!-- ubin bergambar, sama dengan Lainnya > Tampilan Al-Qur'an -->
						<div class="rvo" role="radiogroup" aria-label={tr("Tampilan baca Al-Qur'an", 'Quran reading view')}>
							{#each VIEWS as it (it.v)}
								{@const on = reading.value.view === it.v}
								<button class="rvb press" role="radio" aria-checked={on} onclick={() => (reading.value = { ...reading.value, view: it.v })}>
									<span class="rva"><ReadViewArt view={it.v} {on} /></span>
									<span class="rvn"><Icon name={it.icon} size={14} />{it.name}</span>
									<span class="rvd">{it.sub}</span>
									<span class="rck" aria-hidden="true"><Icon name="check" size={11} stroke={3} /></span>
								</button>
							{/each}
						</div>
						<p class="note">{tr('Bisa diganti kapan saja di Lainnya.', 'You can switch anytime in More.')}</p>
					{:else if step === LOCATION_STEP}
						<h1 class="disp">{tr('Kamu di mana?', 'Where are you?')}</h1>
						<p class="lead">{tr('Jadwal salat dan arah kiblat dihitung dari sini.', 'Prayer times and the qibla are calculated from here.')}</p>
						<LocationForm hint={false} />
					{:else if step === ACCOUNT_STEP}
						<h1 class="disp">{tr('Simpan ke akun', 'Save to an account')}</h1>
						<p class="lead">{tr('Ganti-ganti tablet, HP, atau laptop? Catatanmu ikut ke mana pun kamu masuk.', 'Switching between tablet, phone, and laptop? Your logs follow wherever you sign in.')}</p>
						<!-- pratinjau: centang Maghrib di tablet, titik menyeberang, lalu centang yang sama muncul di HP -->
						<div class="syn">
							<svg viewBox="0 0 300 144" aria-hidden="true">
								<path class="sy-arc" d="M138 30Q170 -2 204 22" />
								<circle class="sy-trav" r="3.6" />
								{#each [{ x: 18, y: 30, w: 136, h: 102, r: 12, cx: 40, gap: 23, cy: 76, cr: 8, fs: 9 }, { x: 204, y: 14, w: 80, h: 122, r: 15, cx: 218, gap: 13, cy: 70, cr: 5.4, fs: 8 }] as d, j (j)}
									<rect class="sy-dev" x={d.x} y={d.y} width={d.w} height={d.h} rx={d.r} />
									<text class="sy-th" x={d.x + 12} y={d.y + 24} font-size={d.fs}>{tr('Hari ini', 'Today')}</text>
									{#each ['S', 'D', 'A', 'M', 'I'] as l, i (l)}
										<circle class="sy-dot" class:done={i < 3} class:fa={i === 3 && !j} class:fb={i === 3 && j} cx={d.cx + i * d.gap} cy={d.cy} r={d.cr} />
										<text class="sy-l" x={d.cx + i * d.gap} y={d.cy + d.cr + 11}>{l}</text>
									{/each}
									<rect class="sy-bar" x={d.x + 12} y={d.y + d.h - 16} width={d.w - 24} height="4" rx="2" />
									<rect class="sy-bar on" class:fa={!j} class:fb={!!j} x={d.x + 12} y={d.y + d.h - 16} width={d.w - 24} height="4" rx="2" />
								{/each}
							</svg>
						</div>
						{#if signedIn && akun.value.user}
							<div class="in" in:fly={{ y: 8, duration: 260 }}>
								<span class="inck"><Icon name="check" size={14} stroke={2.6} /></span>
								<span>
									<b>{tr('Sudah masuk', 'Signed in')}</b>
									<small>{akun.value.user.email}</small>
								</span>
							</div>
						{:else}
							<div class="auth"><AuthForm back="/" rows bind:busy={authBusy} bind:error={authError} /></div>
							<p class="note">{tr('Boleh dilewati. Bisa masuk kapan saja di Lainnya > Akun.', 'Optional. You can sign in anytime from More > Account.')}</p>
						{/if}
					{:else}
						<div class="done">
							<!-- sapaan sekaligus kolom nama; lebarnya mengikuti isi lewat salinan teks tak terlihat -->
							<h1 class="disp hin">
								Hi, <label class="nm">
									<span class="nmw" aria-hidden="true">{profile.value.name || tr('nama kamu', 'your name')}</span>
									<input
										value={profile.value.name}
										oninput={(e) => setName(e.currentTarget.value)}
										autocomplete="nickname"
										autocapitalize="words"
										maxlength="40"
										aria-label={tr('Nama panggilan', 'Your name')}
										placeholder={tr('nama kamu', 'your name')}
										size="1"
									/>
								</label>
							</h1>
							<p class="ready">{tr('Semuanya sudah siap.', "You're all set.")}</p>
							{#if next}
								<div class="np">
									<span class="label">{tr('Salat berikutnya', 'Next prayer')}</span>
									<b class="disp num">{prayerName(next.key)} {formatTime(next.at)} <small>{next.tz}</small></b>
									<span class="city">
										<span class="emb"><PlaceBadge place={settings.value.place} lat={settings.value.lat} lng={settings.value.lng} /></span>
										{placeLabel(settings.value)} · {tr(`${next.left} lagi`, `in ${next.left}`)}
									</span>
								</div>
							{/if}
							{#if kept.length}
								<div class="keep" role="list" aria-label={tr('Yang kamu jaga', 'You are keeping up')}>
									<span class="kl"></span>
									{#each kept as k, i (k)}
										{@const info = ibadahInfo(k, tr)}
										<span class="kd tn-{info.tone}" role="listitem" title={info.name} aria-label={info.name} style:animation-delay="{0.42 + i * 0.08}s"><Icon name={info.icon} size={15} /></span>
									{/each}
									<span class="kl"></span>
								</div>
							{/if}
							<!-- pilihan tour: cuplikan ponsel seperti di layar pilihan tour, versi ringkas -->
							<div class="opts" role="radiogroup" aria-label={tr('Pilih tour', 'Choose a tour')}>
								<button class="opt" role="radio" aria-checked={mode === 'short'} onclick={() => (mode = 'short')}>
									<span class="okc" aria-hidden="true"><Icon name="check" size={12} /></span>
									<span class="shots" aria-hidden="true">
										<span class="ph front"><i class="pwin day"><i class="phill"></i></i><i class="ln"></i><i class="ln s"></i><i class="pdoors"><i></i><i></i><i></i><i></i></i></span>
									</span>
									<b>{tr('Tour singkat', 'Quick tour')}</b>
									<em class="num">{tr(`${TOUR_SHORT.length} langkah · ±1 menit`, `${TOUR_SHORT.length} steps · ~1 min`)}</em>
								</button>
								<button class="opt" role="radio" aria-checked={mode === 'full'} onclick={() => (mode = 'full')}>
									<span class="okc" aria-hidden="true"><Icon name="check" size={12} /></span>
									<span class="shots" aria-hidden="true">
										<span class="ph pback l"><i class="par">سورة</i><i class="ln"></i><i class="ln s"></i><i class="ln"></i></span>
										<span class="ph pback r"><i class="rings"><i></i><i></i><i></i><i></i></i><i class="ln"></i><i class="ln s"></i></span>
										<span class="ph front"><i class="pwin night"><i class="st"></i><i class="phill"></i></i><i class="ln"></i><i class="ln s"></i><i class="pdoors"><i></i><i></i><i></i><i></i></i></span>
									</span>
									<b>{tr('Tour lengkap', 'Full tour')}</b>
									<em class="num">{tr(`${TOUR_FULL.length} langkah · ±3 menit`, `${TOUR_FULL.length} steps · ~3 min`)}</em>
								</button>
							</div>
							<p class="note tn">{tr('Tour bisa dibuka lagi kapan saja dari menu Lainnya.', 'You can reopen the tour anytime from More.')}</p>
						</div>
					{/if}
				</div>
			{/key}
		</div>

		<div class="foot">
			{#if step < LAST}
				<div class="dots" aria-hidden="true">
					{#each SKIES as _, i (i)}<span class:on={i === step}></span>{/each}
				</div>
				<button class="go press" class:alt={step === ACCOUNT_STEP && !signedIn && accountAvailable()} disabled={authBusy} onclick={goNext}>
					{step === ACCOUNT_STEP && !signedIn && accountAvailable() ? tr('Lewati dulu', 'Skip for now') : tr('Lanjut', 'Next')}
				</button>
			{:else}
				<button class="go wide start press" onclick={startTour}>
					<span class="pi" aria-hidden="true"><Icon name="play" size={13} /></span>
					<span class="sl">{mode === 'short' ? tr('Mulai tour singkat', 'Start the quick tour') : tr('Mulai tour lengkap', 'Start the full tour')}</span>
					<span class="arw" aria-hidden="true"><Icon name="chevron" size={16} stroke={2.2} /></span>
				</button>
				<button class="later" onclick={() => tour.decline()}>{tr('Langsung pakai', 'Jump right in')}</button>
			{/if}
		</div>
	</div>
</div>

<style>
	.ob {
		--ogee: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cpath d='M0 100V52C0 33 13 23 29 15C39 10 46 6 50 0C54 6 61 10 71 15C87 23 100 33 100 52V100Z'/%3E%3C/svg%3E");
		/* tinggi langit perayaan di langkah terakhir; isi di bawahnya ikut menyesuaikan */
		--celh: clamp(230px, 38dvh, 304px);
		position: fixed;
		inset: 0;
		z-index: 60;
		display: flex;
		flex-direction: column;
		/* Di luar kolom sama dengan latar aplikasi: biru langit dengan pola bintang tipis. */
		background: var(--sky);
		outline: none;
	}
	.ob::before {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		opacity: var(--pattern-o, 0.5);
		background-image: var(--pattern);
	}
	.col {
		position: relative;
		overflow: hidden;
		background: var(--paper);
		flex: 1;
		min-height: 0;
		width: 100%;
		max-width: 430px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		padding: env(safe-area-inset-top, 0px) 22px calc(16px + var(--safe-b));
	}
	@media (min-width: 520px) {
		.col {
			box-shadow:
				0 0 0 1px var(--line),
				0 30px 80px -30px var(--frame-shadow);
		}
	}
	.motif {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 420px;
		pointer-events: none;
		background-image: var(--pattern);
		opacity: 0.25;
		-webkit-mask: linear-gradient(180deg, #000 0%, transparent 90%);
		mask: linear-gradient(180deg, #000 0%, transparent 90%);
		transition: opacity 0.6s;
	}
	.motif.strong {
		opacity: 0.5;
	}
	.fin .motif {
		opacity: 0;
	}
	.bar {
		position: relative;
		z-index: 3;
		flex: none;
		height: 56px;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.back {
		width: 38px;
		height: 38px;
		border-radius: 12px;
		display: grid;
		place-items: center;
		background: var(--sunk);
		color: var(--navy);
	}
	.fin .back {
		background: rgb(255 255 255 / 0.85);
		color: #33506f;
	}
	.skip {
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink2);
		padding: 8px 2px;
	}

	/* ---------- pintu ---------- */
	.dwrap {
		position: relative;
		z-index: 1;
		flex: none;
		align-self: center;
	}
	.door {
		position: relative;
		height: clamp(140px, 36dvh, 300px);
		aspect-ratio: 148 / 188;
		background: var(--arch);
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
		border-radius: 0 0 22px 22px;
		transition: height 0.5s var(--ease);
		animation: door-in 0.8s var(--ease) both;
	}
	@keyframes door-in {
		from {
			opacity: 0;
			transform: translateY(14px) scale(0.96);
		}
	}
	.door.s1 {
		height: clamp(110px, 25dvh, 200px);
	}
	/* langkah ibadah dan lokasi butuh ruang, jadi pintunya mengecil; menyusut lagi saat isinya digulir */
	.door.s2,
	.door.s3,
	.door.s4,
	.door.s5 {
		height: clamp(84px, 15dvh, 124px);
	}
	.door.shrunk {
		height: 78px;
	}
	.win {
		position: absolute;
		inset: 8% 9% 0;
		overflow: hidden;
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
	}
	.sky {
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity 0.7s ease;
	}
	.sky.on {
		opacity: 1;
	}
	.stars,
	.cstars {
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity 0.7s;
	}
	.stars.on {
		opacity: 1;
	}
	.cstars {
		opacity: 0.4;
	}
	.stars i,
	.cstars i {
		position: absolute;
		border-radius: 50%;
		background: #fff;
		animation: tw 2.8s ease-in-out infinite;
	}
	.stars i.glow,
	.cstars i.glow {
		box-shadow: 0 0 6px 1px rgb(255 255 255 / 0.6);
	}
	@keyframes tw {
		0%,
		100% {
			opacity: 0.25;
			transform: scale(0.7);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}
	.sun {
		position: absolute;
		left: 50%;
		top: 56%;
		width: 30%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--peach-sun);
		box-shadow:
			0 0 0 9px rgba(237, 160, 125, 0.22),
			0 0 30px 6px rgba(237, 160, 125, 0.3);
		transform: translate(-50%, -50%) translate(var(--sx), var(--sy));
		transition: transform 0.8s var(--ease);
	}
	.hill {
		position: absolute;
		left: -30%;
		right: -30%;
		bottom: -29%;
		height: 60%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: var(--cream);
	}
	/* cahaya lembut di belakang pintu, hanya di sambutan */
	.glow {
		position: absolute;
		left: 50%;
		top: -40px;
		width: 380px;
		height: 380px;
		translate: -50% 0;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(237, 160, 125, 0.22), rgba(167, 202, 234, 0.18) 45%, transparent 70%);
		animation: breathe 6s ease-in-out infinite;
		pointer-events: none;
	}
	@keyframes breathe {
		50% {
			scale: 1.07;
			opacity: 0.8;
		}
	}
	.chip {
		position: absolute;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
		padding: 6px 11px 6px 7px;
		border-radius: 99px;
		background: var(--card);
		color: var(--ink);
		font-size: 12px;
		font-weight: 700;
		box-shadow:
			0 8px 20px -10px rgba(34, 56, 79, 0.35),
			0 0 0 1px var(--line);
		animation:
			chip-in 0.6s var(--ease) both,
			float 5s ease-in-out infinite;
	}
	.ci {
		width: 22px;
		height: 22px;
		border-radius: 8px;
		display: grid;
		place-items: center;
		background: var(--tint);
		color: var(--ink-t);
	}
	/* jarak ke tepi layar: chip boleh keluar dari sisi pintu, tapi selalu tersisa 10px dari tepi kolom */
	.dwrap {
		--edge: calc((100% - min(100vw, 430px)) / 2 + 10px);
	}
	.c1 {
		left: max(-82px, var(--edge));
		top: 21%;
		animation-delay: 0.6s, 0.6s;
	}
	.c2 {
		right: max(-70px, var(--edge));
		top: 44%;
		animation-delay: 0.75s, 1.4s;
	}
	.c3 {
		left: max(-66px, var(--edge));
		top: 71%;
		animation-delay: 0.9s, 2.2s;
	}
	@keyframes chip-in {
		from {
			opacity: 0;
			transform: translateY(8px) scale(0.9);
		}
	}
	@keyframes float {
		50% {
			translate: 0 -5px;
		}
	}

	/* ---------- isi ---------- */
	.body {
		position: relative;
		z-index: 2;
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 18px 2px 8px;
		scrollbar-width: none;
		/* pudar panjang di tepi yang masih menyembunyikan isi, supaya tidak terpotong tajam di bawah pintu */
		/* --top: batas atas tempat isi boleh tampil (langkah terakhir: di bawah langit perayaan) */
		--top: 0px;
		--ft: 0px;
		--fb: 0px;
		--a1: 0;
		--a2: 0;
		--b1: 0;
		--b2: 0;
		-webkit-mask: linear-gradient(180deg, transparent 0, transparent var(--top), rgb(0 0 0 / calc(1 - var(--a1))) var(--top), rgb(0 0 0 / calc(1 - var(--a2))) calc(var(--top) + var(--ft) * 0.4), #000 calc(var(--top) + var(--ft)), #000 calc(100% - var(--fb)), rgb(0 0 0 / calc(1 - var(--b2))) calc(100% - var(--fb) * 0.4), rgb(0 0 0 / calc(1 - var(--b1))) 100%);
		mask: linear-gradient(180deg, transparent 0, transparent var(--top), rgb(0 0 0 / calc(1 - var(--a1))) var(--top), rgb(0 0 0 / calc(1 - var(--a2))) calc(var(--top) + var(--ft) * 0.4), #000 calc(var(--top) + var(--ft)), #000 calc(100% - var(--fb)), rgb(0 0 0 / calc(1 - var(--b2))) calc(100% - var(--fb) * 0.4), rgb(0 0 0 / calc(1 - var(--b1))) 100%);
	}
	.body::-webkit-scrollbar {
		display: none;
	}
	.body.ft {
		--ft: 48px;
		--a1: 1;
		--a2: 0.7;
	}
	.body.fb {
		--fb: 40px;
		--b1: 1;
		--b2: 0.7;
	}
	/* langkah terakhir: isi dimulai di bawah langit perayaan */
	.fin .body {
		padding-top: calc(var(--celh) - 86px);
		/* Isi yang digulir menghilang di garis awal judul, tidak naik menimpa lencana centang dan langit. */
		--top: calc(var(--celh) - 86px);
	}
	.pane {
		animation: rise 0.35s var(--ease) both;
	}
	h1 {
		margin: 0;
		font-weight: 500;
		font-size: 30px;
		line-height: 1.15;
	}
	.lead {
		margin: 8px 0 0;
		font-size: 14.5px;
		line-height: 1.55;
		color: var(--ink2);
	}
	.note {
		margin: 14px 0 0;
		font-size: 12px;
		color: var(--ink3);
	}

	/* langkah 1: sambutan */
	.welcome {
		text-align: center;
	}
	.welcome h1 {
		font-size: 32px;
	}
	.salam {
		margin: 0 0 2px;
		font-size: 28px;
		line-height: 1.5;
		text-align: center;
		color: var(--peach-ink);
	}
	.orn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 150px;
		margin: 14px auto 0;
	}
	.orn i {
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, transparent, var(--peach));
	}
	.orn i:last-child {
		background: linear-gradient(90deg, var(--peach), transparent);
	}
	.orn b {
		width: 7px;
		height: 7px;
		rotate: 45deg;
		border-radius: 1.5px;
		box-shadow: inset 0 0 0 1.2px var(--peach);
	}
	.langs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		margin-top: 20px;
	}
	.lc {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
		padding: 12px;
		border-radius: 16px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		text-align: left;
		transition:
			box-shadow 0.2s var(--ease),
			background 0.2s var(--ease);
	}
	/* bendera dalam kotak bulat; garis tipis di tepi supaya putih bendera tidak menyatu dengan kartu */
	.ab {
		position: relative;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 10px;
		overflow: hidden;
	}
	.ab::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px var(--line-strong);
	}
	.lt {
		min-width: 0;
	}
	.lt b {
		display: block;
		font-size: 14.5px;
	}
	.lt small {
		display: block;
		margin-top: 1px;
		font-size: 11px;
		font-weight: 600;
		color: var(--ink3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* kartu toggle tema dan bahasa */
	.tg {
		position: relative;
		padding-right: 22px;
	}
	.ab.th {
		opacity: 1;
		background: var(--sunk);
	}
	.ab.th::after {
		display: none;
	}
	.sw {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
	}
	/* gambar pintu tema: lengkungnya kira-kira selebar kotak */
	.th .sw :global(svg) {
		position: absolute;
		left: 50%;
		top: 3px;
		width: 52px;
		max-width: none;
		translate: -50% 0;
	}
	.ab:not(.th) .sw > :global(*) {
		width: 100%;
		height: 100%;
	}
	.st {
		position: relative;
		display: grid;
		height: 20px;
	}
	.st b {
		grid-area: 1 / 1;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		white-space: nowrap;
	}
	.pips {
		position: absolute;
		top: 9px;
		right: 9px;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.pips i {
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: var(--line-strong);
		transition:
			background 0.2s,
			height 0.25s var(--ease);
	}
	.pips i.on {
		height: 10px;
		border-radius: 2px;
		background: var(--navy);
	}
	.trust {
		display: flex;
		justify-content: center;
		gap: 14px;
		margin-top: 14px;
		font-size: 12px;
		font-weight: 600;
		color: var(--ink3);
	}
	.trust span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}

	/* langkah 2: fitur */
	.feat {
		list-style: none;
		margin: 14px 0 0;
		padding: 0;
		display: grid;
		gap: 12px;
	}
	.feat li {
		display: flex;
		gap: 12px;
		align-items: center;
	}
	.fi {
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 13px;
		display: grid;
		place-items: center;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.feat b {
		display: block;
		font-size: 14px;
	}
	.feat small {
		display: block;
		margin-top: 1px;
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--ink2);
	}

	/* nama di sapaan langkah terakhir: input selebar isinya, garis putus-putus tipis */
	.hin {
		white-space: nowrap;
	}
	.nm {
		display: inline-grid;
		grid-template-columns: minmax(0, auto);
		max-width: calc(100% - 2.2em);
		vertical-align: baseline;
	}
	.nmw,
	.nm input {
		grid-area: 1 / 1;
		min-width: 2ch;
		padding: 0 2px;
		font: inherit;
		line-height: inherit;
		letter-spacing: inherit;
		white-space: pre;
	}
	.nmw {
		visibility: hidden;
		overflow: hidden;
	}
	.nm input {
		width: 100%;
		min-width: 0;
		border: 0;
		border-bottom: 1.5px dashed color-mix(in srgb, var(--navy) 35%, transparent);
		background: none;
		color: inherit;
		text-align: center;
		transition: border-color 0.2s;
	}
	.nm input::placeholder {
		color: var(--ink3);
	}
	.nm input:focus {
		outline: none;
		border-bottom: 1.5px solid var(--navy);
	}
	/* panggung pratinjau sinkron: senada dengan pratinjau mushaf di langkah Al-Qur'an */
	.syn {
		margin-top: 14px;
		padding: 12px 10px 8px;
		border-radius: var(--r-md);
		background:
			radial-gradient(70% 60% at 58% 0%, rgb(237 160 125 / 0.2), transparent 70%),
			linear-gradient(180deg, color-mix(in srgb, var(--sky) 45%, var(--card)) 0%, var(--paper) 80%);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
	}
	.syn svg {
		display: block;
		width: 100%;
		max-width: 340px;
		height: auto;
		margin: 0 auto;
		overflow: visible;
	}
	.sy-dev {
		fill: var(--card);
		stroke: var(--line-strong);
		stroke-width: 1.4;
	}
	.sy-th {
		fill: var(--ink);
		font-family: var(--f-disp);
	}
	.sy-l {
		fill: var(--ink3);
		font-size: 7px;
		font-weight: 700;
		text-anchor: middle;
	}
	.sy-dot {
		fill: var(--card);
		stroke: var(--line-strong);
		stroke-width: 1.3;
	}
	.sy-dot.done,
	.sy-dot.fa,
	.sy-dot.fb {
		fill: var(--teal);
		stroke: var(--teal);
	}
	.sy-bar {
		fill: var(--sunk);
	}
	.sy-bar.on {
		fill: var(--teal);
		transform-box: fill-box;
		transform: scaleX(0.6);
	}
	.sy-arc {
		fill: none;
		stroke: var(--navy);
		stroke-opacity: 0.4;
		stroke-width: 1.5;
		stroke-dasharray: 2 5;
		stroke-linecap: round;
	}
	.sy-trav {
		fill: var(--peach-sun);
		stroke: var(--card);
		stroke-width: 1.4;
		offset-path: path('M138 30Q170 -2 204 22');
		offset-rotate: 0deg;
		animation: sy-strav 4.4s var(--ease) infinite;
	}
	.sy-dot.fa {
		animation: sy-fa 4.4s var(--ease) infinite;
	}
	.sy-dot.fb {
		animation: sy-fb 4.4s var(--ease) infinite;
	}
	.sy-bar.on.fa {
		animation: sy-bar-a 4.4s var(--ease) infinite;
	}
	.sy-bar.on.fb {
		animation: sy-bar-b 4.4s var(--ease) infinite;
	}
	@keyframes sy-strav {
		0%,
		22% {
			offset-distance: 0%;
			opacity: 0;
		}
		28% {
			opacity: 1;
		}
		50% {
			offset-distance: 100%;
			opacity: 1;
		}
		56%,
		100% {
			offset-distance: 100%;
			opacity: 0;
		}
	}
	@keyframes sy-fa {
		0%,
		8% {
			fill: var(--card);
			stroke: var(--line-strong);
		}
		16%,
		92% {
			fill: var(--teal);
			stroke: var(--teal);
		}
		100% {
			fill: var(--card);
			stroke: var(--line-strong);
		}
	}
	@keyframes sy-fb {
		0%,
		50% {
			fill: var(--card);
			stroke: var(--line-strong);
		}
		58%,
		92% {
			fill: var(--teal);
			stroke: var(--teal);
		}
		100% {
			fill: var(--card);
			stroke: var(--line-strong);
		}
	}
	@keyframes sy-bar-a {
		0%,
		8% {
			transform: scaleX(0.6);
		}
		16%,
		92% {
			transform: scaleX(0.8);
		}
		100% {
			transform: scaleX(0.6);
		}
	}
	@keyframes sy-bar-b {
		0%,
		50% {
			transform: scaleX(0.6);
		}
		58%,
		92% {
			transform: scaleX(0.8);
		}
		100% {
			transform: scaleX(0.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sy-trav,
		.sy-dot.fa,
		.sy-dot.fb,
		.sy-bar.on.fa,
		.sy-bar.on.fb {
			animation: none;
		}
		.sy-trav {
			opacity: 0;
		}
	}
	.auth {
		margin-top: 12px;
	}
	.in {
		margin-top: 12px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 16px;
		border-radius: 16px;
		background: var(--teal-soft);
	}
	.inck {
		flex: none;
		width: 30px;
		height: 30px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--teal);
		color: #fff;
	}
	.in b {
		display: block;
		font-size: 14.5px;
	}
	.in small {
		display: block;
		font-size: 12.5px;
		color: var(--ink2);
	}
	.go.alt {
		background: var(--sunk);
		color: var(--ink);
	}
	.go:disabled {
		opacity: 0.6;
	}
	.ready {
		margin-top: 4px;
		font-size: 14px;
		color: var(--ink2);
	}

	/* langkah 3: pemilih ibadah (IbadahPicker tertanam) */
	.picker {
		margin-top: 14px;
	}

	/* langkah Al-Qur'an: cuplikan besar, dua pilihan di bawahnya */
	.rv {
		margin-top: 14px;
	}
	.rvo {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 10px;
	}
	/* sama dengan ubin tema dan tampilan di Lainnya */
	.rvb {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 9px 8px 10px;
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
	.rvb[aria-checked='true'] {
		background: var(--card);
		border-color: var(--navy);
		box-shadow:
			0 0 0 1px var(--navy),
			var(--shadow);
		color: var(--ink);
	}
	.rva {
		width: 100%;
		max-width: 76px;
		margin-bottom: 2px;
		transition: transform 0.3s var(--ease);
	}
	.rvb[aria-checked='true'] .rva {
		transform: translateY(-1px) scale(1.04);
	}
	.rvn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 12.5px;
		font-weight: 700;
	}
	.rvd {
		font-size: 11px;
		line-height: 1.35;
		text-align: center;
		color: var(--ink3);
	}
	.rck {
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
	.rvb[aria-checked='true'] .rck {
		opacity: 1;
		transform: none;
	}

	/* ---------- langkah terakhir: perayaan + ringkasan ---------- */
	.cel {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		z-index: 0;
		height: var(--celh);
		overflow: hidden;
		background: linear-gradient(180deg, #4e5287 0%, #b87c93 52%, #f2a07c 100%);
	}
	.conf {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.conf i {
		position: absolute;
		top: -8px;
		opacity: 0;
		animation: fall 2.6s linear infinite;
	}
	@keyframes fall {
		0% {
			opacity: 0;
			transform: translateY(0) rotate(0);
		}
		10% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(calc(var(--celh) - 20px)) rotate(240deg);
		}
	}
	.csun {
		position: absolute;
		left: 66%;
		top: 46%;
		width: 54px;
		height: 54px;
		border-radius: 50%;
		background: var(--peach-sun);
		box-shadow:
			0 0 0 12px rgba(237, 160, 125, 0.25),
			0 0 44px 10px rgba(237, 160, 125, 0.35);
		animation: sun-set 2.6s var(--ease) both;
	}
	@keyframes sun-set {
		from {
			top: 14%;
		}
	}
	.cdoor {
		position: absolute;
		left: 50%;
		bottom: 46px;
		width: 110px;
		aspect-ratio: 148 / 188;
		translate: -50% 0;
		background: rgb(255 255 255 / 0.2);
		-webkit-mask: var(--ogee) 0 0/100% 100% no-repeat;
		mask: var(--ogee) 0 0/100% 100% no-repeat;
	}
	.chill {
		position: absolute;
		left: -15%;
		right: -15%;
		bottom: -70px;
		height: 136px;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: var(--paper);
	}
	.cck {
		position: absolute;
		left: 50%;
		bottom: 44px;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--teal);
		color: #fff;
		box-shadow:
			0 0 0 4px var(--paper),
			0 10px 20px -8px rgba(42, 140, 134, 0.6);
		opacity: 0;
		transform: translateX(-50%) scale(0.4);
		animation: ck-pop 0.6s var(--ease) 0.35s forwards;
	}
	@keyframes ck-pop {
		60% {
			opacity: 1;
			transform: translateX(-50%) scale(1.15);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) scale(1);
		}
	}
	.done {
		text-align: center;
	}
	.np {
		display: grid;
		justify-items: center;
		gap: 2px;
		margin-top: 16px;
	}
	.np b {
		font-size: 25px;
		font-weight: 500;
		line-height: 1.15;
	}
	.np b small {
		font-family: var(--f-body);
		font-size: 11px;
		font-weight: 800;
		color: var(--ink3);
	}
	.city {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12.5px;
		font-weight: 600;
		color: var(--ink2);
	}
	/* lambang daerah versi kecil: PlaceBadge diperkecil di dalam kotak tetap */
	.emb {
		position: relative;
		flex: none;
		width: 17px;
		height: 19px;
	}
	.emb > :global(*) {
		position: absolute;
		left: 50%;
		top: 50%;
		translate: -50% -50%;
		scale: 0.47;
	}
	/* pintu ibadah yang dijaga, diapit garis tipis */
	.keep {
		display: flex;
		align-items: center;
		gap: 7px;
		margin-top: 14px;
	}
	.kl {
		flex: 1;
		height: 1px;
		margin: 0 3px;
		background: linear-gradient(90deg, transparent, var(--line-strong));
	}
	.kl:last-child {
		background: linear-gradient(90deg, var(--line-strong), transparent);
	}
	.kd {
		position: relative;
		flex: none;
		width: 32px;
		height: 37px;
		display: grid;
		place-items: center;
		padding-top: 4px;
		border-radius: 999px 999px 9px 9px;
		background: linear-gradient(180deg, var(--card) -30%, var(--tint) 85%);
		border: 1px solid var(--line);
		color: var(--ink-t);
		animation: rise 0.45s var(--ease) both;
	}
	.kd::after {
		content: '';
		position: absolute;
		inset: 3px;
		border-radius: inherit;
		border: 1px solid currentColor;
		opacity: 0.16;
	}
	/* pilihan tour: cuplikan ponsel dari layar pilihan tour (Tour.svelte), versi ringkas dan bisa dipilih */
	.opts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		margin-top: 16px;
		text-align: left;
	}
	.opt {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		width: 100%;
		padding: 9px 11px 11px;
		border-radius: 16px;
		background: var(--card);
		border: 1px solid var(--line);
		text-align: left;
		transition:
			background 0.2s var(--ease),
			box-shadow 0.2s var(--ease),
			transform 0.15s var(--ease);
	}
	.opt:active {
		transform: scale(0.98);
	}
	.opt[aria-checked='true'] {
		background: color-mix(in srgb, var(--navy-soft) 60%, var(--card));
		border-color: transparent;
		box-shadow: inset 0 0 0 1.5px var(--navy);
	}
	.opt b {
		font-size: 14px;
		font-weight: 800;
	}
	.opt em {
		font-style: normal;
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink2);
	}
	.opt[aria-checked='true'] em {
		color: var(--navy);
	}
	.okc {
		position: absolute;
		z-index: 2;
		right: 7px;
		top: 7px;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--card);
		color: transparent;
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
		transition:
			background 0.2s,
			color 0.2s,
			box-shadow 0.2s;
	}
	.opt[aria-checked='true'] .okc {
		background: var(--navy);
		color: var(--on-navy);
		box-shadow: none;
	}
	.shots {
		position: relative;
		align-self: stretch;
		height: 92px;
		margin-bottom: 7px;
	}
	.ph {
		position: absolute;
		left: 50%;
		top: 3px;
		width: 54px;
		height: 96px;
		margin-left: -27px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 4px;
		border-radius: 10px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: 0 2px 6px rgb(20 35 60 / 0.1);
		scale: 0.86;
		transform-origin: 50% 0;
		transition:
			rotate 0.35s var(--ease),
			translate 0.35s var(--ease);
	}
	.ph i {
		display: block;
		font-style: normal;
	}
	.ph.pback {
		height: 88px;
		top: 8px;
	}
	.ph.l {
		rotate: -9deg;
		translate: -17px 0;
	}
	.ph.r {
		rotate: 8deg;
		translate: 17px 0;
	}
	.opt[aria-checked='true'] .ph.l {
		rotate: -13deg;
		translate: -22px 0;
	}
	.opt[aria-checked='true'] .ph.r {
		rotate: 12deg;
		translate: 22px 0;
	}
	.opt[aria-checked='true'] .ph.front {
		translate: 0 -3px;
	}
	@media (hover: hover) {
		.opt:hover .ph.l {
			rotate: -13deg;
			translate: -22px 0;
		}
		.opt:hover .ph.r {
			rotate: 12deg;
			translate: 22px 0;
		}
		.opt:hover .ph.front {
			translate: 0 -3px;
		}
	}
	.pwin {
		position: relative;
		height: 34px;
		border-radius: 20px 20px 3px 3px;
		overflow: hidden;
	}
	.pwin.day {
		background: linear-gradient(180deg, #93bfe8, #e2eef8);
	}
	.pwin.night {
		background: linear-gradient(180deg, #17253f, #3b5582);
	}
	.pwin.day::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 9px;
		width: 8px;
		height: 8px;
		margin-left: -4px;
		border-radius: 50%;
		background: #f2b27a;
	}
	.pwin.night::before {
		content: '';
		position: absolute;
		left: 26px;
		top: 8px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		box-shadow: -2px 1px 0 0 #f1eee6;
	}
	.pwin .st {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle, #fff 0.7px, transparent 1px) 8px 6px / 14px 11px;
		opacity: 0.7;
	}
	.phill {
		position: absolute;
		left: -6px;
		right: -6px;
		bottom: -9px;
		height: 18px;
		border-radius: 50%;
		background: var(--cream);
	}
	.ln {
		height: 4px;
		border-radius: 2px;
		background: var(--line);
	}
	.ln.s {
		width: 60%;
	}
	.pdoors {
		display: grid !important;
		grid-template-columns: repeat(4, 1fr);
		gap: 2px;
		margin-top: auto;
	}
	.pdoors i {
		height: 12px;
		border-radius: 5px 5px 1px 1px;
		background: var(--sunk);
	}
	.par {
		font-family: var(--f-ar);
		font-size: 12px;
		text-align: center;
		color: var(--navy);
		padding: 5px 0 2px;
		border-radius: 6px;
		background: var(--navy-soft);
	}
	.rings {
		display: grid !important;
		grid-template-columns: repeat(4, 1fr);
		gap: 2px;
		padding: 4px 0 2px;
	}
	.rings i {
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px solid var(--line);
	}
	.rings i:nth-child(-n + 2) {
		border-color: var(--navy);
	}
	.note.tn {
		margin-top: 10px;
		text-align: center;
	}

	/* ---------- kaki ---------- */
	.foot {
		position: relative;
		z-index: 2;
		flex: none;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding-top: 8px;
	}
	.dots {
		flex: 1;
		display: flex;
		gap: 5px;
	}
	.dots span {
		width: 7px;
		height: 7px;
		border-radius: 99px;
		background: var(--line-strong);
		transition: width 0.3s var(--ease);
	}
	.dots span.on {
		width: 20px;
		background: var(--peach);
	}
	.go {
		height: 50px;
		padding: 0 34px;
		border-radius: 16px;
		font-size: 15px;
		font-weight: 700;
		background: var(--navy);
		color: var(--on-navy);
	}
	.go.wide {
		width: 100%;
	}
	/* tombol mulai tour: gradasi navy, kilau tipis yang lewat sekali, ikon putar dan panah */
	.go.start {
		position: relative;
		overflow: hidden;
		display: flex;
		align-items: center;
		gap: 10px;
		height: 54px;
		padding: 0 14px 0 8px;
		border-radius: 18px;
		background: linear-gradient(180deg, color-mix(in srgb, var(--navy) 82%, #fff), var(--navy) 70%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.18),
			0 12px 24px -14px rgba(34, 56, 79, 0.75);
	}
	.go.start::after {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: -40%;
		width: 34%;
		background: linear-gradient(100deg, transparent, rgb(255 255 255 / 0.22), transparent);
		transform: skewX(-18deg);
		animation: shine 1.1s var(--ease) 1.1s both;
		pointer-events: none;
	}
	@keyframes shine {
		to {
			left: 120%;
		}
	}
	.start .pi {
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 13px;
		display: grid;
		place-items: center;
		background: rgb(255 255 255 / 0.16);
		color: var(--on-navy);
	}
	.start .sl {
		flex: 1;
		text-align: center;
		margin-left: -10px;
	}
	.start .arw {
		flex: none;
		display: grid;
		opacity: 0.75;
		transition: translate 0.2s var(--ease);
	}
	@media (hover: hover) {
		.go.start:hover .arw {
			translate: 3px 0;
		}
	}
	/* "Langsung pakai" sebagai tautan teks, supaya tombol utama tetap satu */
	.later {
		width: 100%;
		height: 40px;
		font-size: 14px;
		font-weight: 700;
		color: var(--ink2);
	}
	@media (prefers-reduced-motion: reduce) {
		.ph {
			transition: none;
		}
	}
</style>
