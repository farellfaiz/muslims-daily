<script lang="ts">
	import CatIcon from '#lib/components/CatIcon.svelte';
	import CatMark from '#lib/components/CatMark.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHead from '#lib/components/PageHead.svelte';
	import { iconOf } from '#lib/koleksi.ts';
	import { countUp } from '#lib/countUp.ts';
	import { doaPrefs } from '#lib/state/app.svelte.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { catShort } from '#lib/trData.ts';

	let { data } = $props();
	const favCount = $derived(doaPrefs.value.favs.length);
	const koleksi = $derived(doaPrefs.value.koleksi);
	// grid 2 kolom, maksimal 4 kotak: terbaru di depan; lebih dari 4 = 3 koleksi + kotak "+N lainnya"
	const KOL_MAX = 4;
	const kolShown = $derived.by(() => {
		const newest = [...koleksi].reverse();
		return newest.length > KOL_MAX ? newest.slice(0, KOL_MAX - 1) : newest;
	});
	const kolRest = $derived(koleksi.length - kolShown.length);
	const duas = (n: number) => tr(`${n} doa`, `${n} ${n === 1 ? 'dua' : 'duas'}`);

	// Judul panjang dipotong di tempat yang wajar: setelah "&" dan sebelum "di",
	// jadi "Pernikahan & / Rumah Tangga" dan "Para Nabi / di Al-Quran". Tanda hubung tidak jadi titik potong.
	const lines = (s: string) => s.replace(/-/g, '-⁠').split(/(?<=&) | (?=di )/);

	// Subtitle singkat per kategori, diringkas dari isi doanya. Kategori baru tanpa entri cukup tampil judulnya.
	const NOTE: Record<string, [string, string]> = {
		'doa-keseharian': ['Untuk kegiatan sehari-⁠hari','For everyday moments'],
		'doa-pagi-petang': ['Dibaca tiap pagi dan sore', 'For mornings and evenings'],
		'doa-rezeki': ['Soal kerja dan utang', 'Work and debts'],
		'doa-tolak-bala': ['Mohon dijauhkan dari musibah', 'Protection from harm'],
		'doa-kesehatan': ['Saat sakit atau menjenguk', 'When ill or visiting the sick'],
		'doa-perjalanan': ['Saat naik kendaraan dan bepergian', 'For travel and the road'],
		'doa-ilmu': ['Untuk pelajar dan pengajar', 'For students and teachers'],
		'doa-waktu-tertentu': ['Bulan dan malam yang istimewa', 'Special months and nights'],
		'doa-kualitas-diri': ['Akhlak dan istiqamah', 'Character and steadfastness'],
		'doa-ampunan': ['Istighfar dan mohon ampun', 'Seeking forgiveness'],
		'doa-pernikahan-rumah-tangga': ['Jodoh dan keluarga yang berkah', 'Marriage and family'],
		'doa-hamil-dan-persalinan': ['Selama hamil dan melahirkan', 'Pregnancy and birth'],
		'doa-wudhu': ['Niat dan doa tiap basuhan', 'Each step of wudhu'],
		'doa-para-nabi-di-al-quran': ['Dari Nabi Adam sampai Muhammad ﷺ', 'From Adam to Muhammad ﷺ'],
		'doa-al-quran': ['Diambil langsung dari ayat', 'Taken straight from the verses'],
		'doa-baca-al-quran': ['Setelah khatam atau baca surat', 'After a surah or khatam'],
		'doa-shalat': ['Bacaan saat dan usai salat', 'During and after prayer'],
		'doa-haji-umrah': ['Dari ihram sampai pulang', 'From ihram to coming home'],
		'doa-kematian': ['Takziah dan ziarah kubur', 'Condolences and grave visits']
	};
</script>

<svelte:head>
	<title>{tr('Kumpulan doa', 'Duas')} · Muslims Daily</title>
	<meta
		name="description"
		content={tr(
			`${data.total} doa harian dalam ${data.categories.length} kategori, lengkap dengan teks Arab, transliterasi, dan terjemahan.`,
			`${data.total} daily duas in ${data.categories.length} categories, with Arabic text, transliteration, and translation.`
		)}
	/>
</svelte:head>

<PageHead icon="dua" tone="peach" label={tr('Kumpulan doa', 'Duas')} title={tr('Doa harian', 'Daily duas')} />

<a class="search press" href="/doa/semua?cari">
	<Icon name="search" />
	<span>{tr(`Cari di ${data.total} doa`, `Search ${data.total} duas`)}</span>
</a>

<a class="all press" href="/doa/semua" data-tour="doa">
	<!-- tumpukan lembar doa: mengipas keluar saat muncul, makin terbuka saat hover -->
	<span class="glow" aria-hidden="true"></span>
	<span class="stack" aria-hidden="true">
		<i class="sh s1"></i>
		<i class="sh s2"></i>
		<i class="sh s3"><b></b><b></b><b></b></i>
	</span>
	<span class="label">{tr('Tanpa kategori', 'All in one')}</span>
	<span class="big disp num" use:countUp={data.total}>{data.total}</span>
	<span class="at disp">{tr('Semua doa', 'All duas')}</span>
	<span class="as">{tr('Satu daftar utuh, bisa dicari dan diurutkan', 'One full list you can search and sort')}</span>
	<span class="go"><Icon name="chevron" size={18} stroke={2.2} /></span>
</a>

<div class="duo">
	<a class="card mini press tn-rose" href="/doa/favorit">
		<span class="mico"><Icon name="heart" size={19} /></span>
		<span class="mt">{tr('Favorit', 'Favorites')}</span>
		<span class="ms">{favCount ? duas(favCount) : tr('Belum ada', 'None yet')}</span>
	</a>
	<a class="card mini press tn-peach" href="/dzikir?set=salat">
		<span class="mico" aria-hidden="true"><Icon name="beads" size={20} /></span>
		<span class="mt">{tr('Dzikir & doa', 'Dhikr & duas')}</span>
		<span class="ms">{tr('Setelah salat', 'After prayer')}</span>
	</a>
</div>

<div class="sec-h"><h2>{tr('Koleksi kamu', 'Your collections')}</h2>{#if koleksi.length}<a href="/doa/koleksi" class="label more">{tr('Semua', 'All')}</a>{/if}</div>
{#if koleksi.length}
	<div class="kol">
		{#each kolShown as k, i (k.id)}
			{@const ic = iconOf(k)}
			<!-- kartu koleksi: ikon pilihan di kotak berwarna, nama, jumlah doa; cahaya dan ikon samar di pojok -->
			<a class="card kc tn-{ic.tone} press" href="/doa/koleksi?id={k.id}" style:--i={i}>
				<span class="kwm" aria-hidden="true"><Icon name={ic.key} size={64} stroke={1.2} /></span>
				<span class="kic" aria-hidden="true"><Icon name={ic.key} size={19} /></span>
				<span class="kt">{k.name}</span>
				<span class="ks num">{duas(k.ids.length)}</span>
			</a>
		{/each}
		{#if kolRest > 0}
			<a class="card kc kmore press" href="/doa/koleksi" style:--i={kolShown.length}>
				<span class="kmn disp num">+{kolRest}</span>
				<span class="ks">{tr('koleksi lainnya', kolRest === 1 ? 'more collection' : 'more collections')}</span>
				<span class="kmg">{tr('Lihat semua', 'See all')}<Icon name="chevron" size={14} stroke={2.2} /></span>
			</a>
		{/if}
	</div>
{:else}
	<p class="card ktip">
		<Icon name="plus" size={18} />
		{#if isEn()}
			<span>Group duas your own way, e.g. duas for kids or for travel. Open any dua and tap <b>Collection</b>.</span>
		{:else}
			<span>Kelompokkan doa sendiri, mis. doa harian anak atau doa safar. Buka doa mana pun lalu tap <b>Koleksi</b>.</span>
		{/if}
	</p>
{/if}

<div class="sec-h">
	<h2>{tr('Kategori', 'Categories')}</h2>
	<span class="label">{tr(`${data.categories.length} kategori`, `${data.categories.length} categories`)}</span>
</div>

<nav class="grid" aria-label={tr('Kategori doa', 'Dua categories')}>
	{#each data.categories as c, i (c.slug)}
		<a class="card cat press" class:alt={i % 4 === 1 || i % 4 === 2} href="/doa/{c.slug}" style:--i={Math.min(i, 8)}>
			<span class="ctop">
				<span class="cico"><CatIcon slug={c.slug} /></span>
				<span class="cs num">{duas(c.count)}</span>
			</span>
			<span class="ct">{#each lines(catShort(c)) as p, j}{#if j}{' '}{/if}<span class="tw">{p}</span>{/each}</span>
			{#if NOTE[c.slug]}<span class="cn">{tr(...NOTE[c.slug])}</span>{/if}
			<CatMark slug={c.slug} alt={i % 4 === 1 || i % 4 === 2} />
		</a>
	{/each}
</nav>


<style>
	.search {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		padding: 0 14px;
		border-radius: 16px;
		background: var(--card);
		box-shadow: var(--shadow);
		border: 1px solid var(--line);
		color: var(--ink3);
		font-size: 14px;
		text-decoration: none;
	}
	.all {
		position: relative;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		margin-top: 12px;
		padding: 18px 20px 20px;
		border-radius: var(--r-lg);
		background: var(--navy);
		color: var(--on-navy);
		text-decoration: none;
		box-shadow: 0 18px 36px -20px var(--frame-shadow);
		isolation: isolate;
		/* lapisan sendiri + paint containment: animasi lembar dan cahaya tidak memaksa kartu digambar ulang */
		contain: paint;
		transform: translateZ(0);
		transition: transform 0.3s var(--ease);
	}
	.all:hover {
		transform: translateY(-3px);
	}
	.all:active {
		transform: scale(0.98);
		transition-duration: 0.12s;
	}
	.all:focus-visible {
		outline: 2px solid var(--navy);
		outline-offset: 3px;
	}
	/* cahaya biru lembut di belakang tumpukan, bernapas pelan */
	.glow {
		position: absolute;
		z-index: -1;
		right: -40px;
		bottom: -70px;
		width: 240px;
		height: 240px;
		border-radius: 50%;
		background: radial-gradient(circle, rgb(157 193 231 / 0.26), transparent 65%);
		will-change: scale, opacity;
		animation: breathe-glow 5s ease-in-out infinite;
	}
	@keyframes breathe-glow {
		50% {
			scale: 1.12;
			opacity: 0.7;
		}
	}
	.stack {
		position: absolute;
		z-index: -1;
		right: 26px;
		bottom: -30px;
		width: 104px;
		height: 136px;
	}
	.sh {
		position: absolute;
		inset: 0;
		border-radius: 16px;
		background: rgb(255 255 255 / 0.1);
		border: 1px solid rgb(255 255 255 / 0.22);
		transform-origin: 50% 100%;
		/* rotate dan translate terpisah (bukan transform gabungan): interpolasi kipas dan hover tetap lurus dan mulus,
		   dan dijalankan di compositor */
		will-change: rotate, translate;
		backface-visibility: hidden;
		transition:
			rotate 0.5s var(--ease),
			translate 0.5s var(--ease);
		/* mulai setelah crossfade pindah halaman (0,2 dtk) selesai: selama transisi browser menahan gambar,
		   jadi kipas yang mulai bersamaan terlihat melompat. Sampai saat itu lembar diam dalam posisi tertutup. */
		animation: fan-in 0.9s var(--ease) 0.26s backwards;
	}
	.s1 {
		rotate: -14deg;
		translate: -14px 0;
	}
	.s2 {
		rotate: -5deg;
		translate: 0 0;
		animation-delay: 0.34s;
	}
	/* lembar paling depan: garis-garis teks doa */
	.s3 {
		rotate: 6deg;
		translate: 10px 0;
		background: rgb(255 255 255 / 0.16);
		animation-delay: 0.42s;
		padding: 26px 16px 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.s3 b {
		height: 3px;
		border-radius: 2px;
		background: rgb(255 255 255 / 0.32);
	}
	.s3 b:nth-child(2) {
		width: 70%;
		background: rgb(255 255 255 / 0.2);
	}
	.s3 b:nth-child(3) {
		width: 84%;
		background: rgb(255 255 255 / 0.14);
	}
	/* hanya mengipas, tanpa mulai dari transparan: kalau animasi tertahan, lembar tetap terlihat */
	@keyframes fan-in {
		from {
			rotate: 0deg;
			translate: 0 14px;
		}
	}
	.all:hover .s1 {
		rotate: -20deg;
		translate: -22px 0;
	}
	.all:hover .s2 {
		rotate: -7deg;
		translate: -4px 0;
	}
	.all:hover .s3 {
		rotate: 10deg;
		translate: 16px -6px;
	}
	.all .label {
		color: inherit;
		opacity: 0.7;
	}
	.big {
		font-size: 52px;
		font-weight: 400;
		line-height: 1;
		margin-top: 10px;
		letter-spacing: -0.03em;
	}
	.at {
		font-size: 22px;
		font-weight: 500;
		margin-top: 4px;
	}
	.as {
		font-size: 12.5px;
		opacity: 0.75;
		margin-top: 3px;
		max-width: 62%;
		line-height: 1.45;
	}
	.go {
		position: absolute;
		top: 18px;
		right: 18px;
		width: 34px;
		height: 34px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: color-mix(in srgb, currentColor 14%, transparent);
		transition:
			transform 0.3s var(--ease),
			background 0.3s;
	}
	.all:hover .go {
		transform: translateX(3px);
		background: color-mix(in srgb, currentColor 24%, transparent);
	}
	.more {
		color: var(--navy);
		text-decoration: none;
	}
	.kol {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}
	.kc {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		min-width: 0;
		min-height: 132px;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 3px;
		text-decoration: none;
		/* backwards, bukan both: transform akhir animasi tidak boleh mengunci efek hover/tekan */
		animation: rise 0.45s var(--ease) backwards;
		animation-delay: calc(var(--i, 0) * 60ms);
		transition:
			transform 0.25s var(--ease),
			border-color 0.25s,
			box-shadow 0.25s var(--ease);
	}
	/* hover: kartu naik sedikit, tepi berwarna koleksi, ikon samar membesar */
	.kc:hover {
		transform: translateY(-3px);
		border-color: color-mix(in srgb, var(--ink-t, var(--navy)) 30%, var(--line));
		box-shadow: 0 10px 22px -14px color-mix(in srgb, var(--ink-t, var(--navy)) 55%, transparent);
	}
	.kc:active {
		transform: scale(0.97);
		transition-duration: 0.12s;
	}
	.kc:focus-visible {
		outline: 2px solid var(--ink-t, var(--navy));
		outline-offset: 2px;
	}
	.kwm,
	.kic {
		transition:
			transform 0.35s var(--ease),
			opacity 0.35s;
	}
	.kc:hover .kwm {
		transform: scale(1.12) rotate(6deg);
		opacity: 0.16;
	}
	.kc:hover .kic {
		transform: scale(1.06);
	}
	/* cahaya lembut warna koleksi di pojok kanan bawah */
	.kc::before {
		content: '';
		position: absolute;
		z-index: -1;
		right: -36px;
		bottom: -36px;
		width: 120px;
		height: 120px;
		border-radius: 50%;
		background: radial-gradient(circle, var(--tint), transparent 70%);
	}
	.kwm {
		position: absolute;
		z-index: -1;
		right: -10px;
		bottom: -12px;
		display: grid;
		color: var(--ink-t);
		opacity: 0.1;
		rotate: -12deg;
	}
	/* kotak sisa: garis putus-putus, angka besar, ajakan lihat semua */
	.kmore {
		justify-content: center;
		background: transparent;
		border: 1.5px dashed var(--line-strong);
		box-shadow: none;
	}
	.kmore:hover {
		background: var(--navy-soft);
		border-color: var(--navy);
		box-shadow: none;
	}
	.kmore::before {
		display: none;
	}
	.kmn {
		font-size: 30px;
		font-weight: 400;
		line-height: 1;
		color: var(--navy);
	}
	.kmg {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		margin-top: 10px;
		font-size: 12.5px;
		font-weight: 800;
		color: var(--navy);
	}
	.kic {
		width: 38px;
		height: 38px;
		display: grid;
		place-items: center;
		margin-bottom: auto;
		border-radius: 12px;
		background: var(--tint);
		color: var(--ink-t);
	}
	.kt {
		margin-top: 14px;
	}
	.kt {
		font-family: var(--f-disp);
		font-weight: 500;
		font-size: 16px;
		color: var(--ink);
		line-height: 1.25;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.ks {
		font-size: 12px;
		color: var(--ink3);
		font-weight: 600;
	}
	.ktip {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		margin: 0;
		padding: 14px;
		font-size: 13px;
		line-height: 1.5;
		color: var(--ink2);
		box-shadow: none;
		background: var(--sunk);
		border-color: transparent;
	}
	.ktip :global(svg) {
		flex: none;
		color: var(--navy);
		margin-top: 1px;
	}
	.duo {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		margin-top: 10px;
	}
	.mini {
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-rows: auto auto;
		column-gap: 11px;
		align-items: center;
		padding: 12px 12px;
		text-decoration: none;
		transition:
			transform 0.25s var(--ease),
			border-color 0.25s,
			box-shadow 0.25s var(--ease);
	}
	.mini:hover {
		transform: translateY(-2px);
		border-color: color-mix(in srgb, var(--ink-t) 30%, var(--line));
		box-shadow: 0 10px 22px -14px color-mix(in srgb, var(--ink-t) 55%, transparent);
	}
	.mini:active {
		transform: scale(0.97);
		transition-duration: 0.12s;
	}
	.mini:focus-visible {
		outline: 2px solid var(--ink-t);
		outline-offset: 2px;
	}
	.mini:hover .mico {
		transform: scale(1.08) rotate(-4deg);
	}
	.mico {
		background: var(--tint);
		color: var(--ink-t);
		transition: transform 0.35s var(--ease);
		grid-row: span 2;
		width: 38px;
		height: 38px;
		border-radius: 13px;
		display: grid;
		place-items: center;
	}
	.mt {
		font-weight: 700;
		font-size: 13.5px;
		color: var(--ink);
		align-self: end;
	}
	.ms {
		font-size: 11.5px;
		color: var(--ink2);
		font-weight: 600;
		align-self: start;
		margin-top: 1px;
	}
	/* Lebar kolom dikunci sama dan semua baris sama tinggi, walau nama kategorinya dua baris. */
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-auto-rows: 1fr;
		gap: 10px;
	}
	.cat {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		padding: 14px 14px 13px;
		text-decoration: none;
		--ink-t: var(--navy);
		/* muncul bertahap seperti kartu koleksi; backwards supaya hover/tekan tetap jalan */
		animation: rise 0.45s var(--ease) backwards;
		animation-delay: calc(var(--i, 0) * 45ms);
		transition:
			transform 0.25s var(--ease),
			border-color 0.25s,
			box-shadow 0.25s var(--ease);
	}
	.cat.alt {
		--ink-t: var(--peach-ink);
	}
	/* hover/tekan/fokus sama dengan kartu koleksi */
	.cat:hover {
		transform: translateY(-3px);
		border-color: color-mix(in srgb, var(--ink-t) 30%, var(--line));
		box-shadow: 0 10px 22px -14px color-mix(in srgb, var(--ink-t) 55%, transparent);
	}
	.cat:active {
		transform: scale(0.97);
		transition-duration: 0.12s;
	}
	.cat:focus-visible {
		outline: 2px solid var(--ink-t);
		outline-offset: 2px;
	}
	.cico {
		transition: transform 0.35s var(--ease);
	}
	.cat:hover .cico {
		transform: scale(1.06);
	}
	.ctop {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
	}
	.cico {
		flex: none;
		width: 40px;
		height: 40px;
		border-radius: 14px;
		display: grid;
		place-items: center;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.alt .cico {
		background: var(--peach-soft);
		color: var(--peach-ink);
	}
	.ct {
		margin-top: auto;
		padding-top: 12px;
		font-family: var(--f-disp);
		font-weight: 500;
		font-size: 16px;
		line-height: 1.2;
		letter-spacing: -0.01em;
		color: var(--ink);
	}
	/* tiap potongan judul utuh selama muat; baru terlipat di dalam kalau hurufnya diperbesar */
	.tw {
		display: inline-block;
	}
	.cn {
		margin-top: 3px;
		font-size: 11.5px;
		line-height: 1.35;
		text-wrap: balance;
		color: var(--ink3);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.cs {
		font-size: 11.5px;
		font-weight: 600;
		color: var(--ink2);
		white-space: nowrap;
	}
</style>
