<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import Icon from '#lib/components/Icon.svelte';
	import ReadBar from '#lib/components/ReadBar.svelte';
	import ReadOpts from '#lib/components/ReadOpts.svelte';
	import ReadView from '#lib/components/ReadView.svelte';
	import { loadPageStarts } from '#lib/halaman.ts';
	import { halHref } from '#lib/mushaf.ts';
	import { pageOf } from '#lib/ibadah.ts';
	import Sheet from '#lib/components/Sheet.svelte';
	import Words from '#lib/components/Words.svelte';
	import { BISMILLAH, TAAWUDZ, TEMPAT_EN, arabicNum, quranText, hasBismillah, juzOf, juzStarts } from '#lib/quran.ts';
	import { ibadah, ibadahPrefs, quranLast, reading, toast } from '#lib/state/app.svelte.ts';
	import { bacaSesi, bacaUI, mulaiBaca, tandaAyat } from '#lib/state/baca.svelte.ts';
	import { addVerse, hasTanda, toggleTanda, vkey } from '#lib/baca.ts';
	import { dateKey } from '#lib/date.ts';
	import { tr } from '#lib/i18n.svelte.ts';

	let { data } = $props();

	const opt = $derived(reading.value);
	const s = $derived(data.surat);
	const ayat = $derived(data.isi?.ayat ?? []);
	const texts = $derived(ayat.map((v) => quranText(v.w.map((w) => w[0]).join(' '))));
	const latins = $derived(ayat.map((v) => v.w.map((w) => w[1]).join(' ')));
	// juz yang dimulai di tengah surat ini, untuk penanda di antara ayat
	const starts = $derived(juzStarts(data.juz, s.n));
	const firstJuz = $derived(juzOf(data.juz, s.n, 1));
	const lastJuz = $derived(juzOf(data.juz, s.n, s.ayat));

	// Ayat yang sedang dibaca (garis baca di sepertiga atas layar) dan progres gulir surat ini.
	let current = $state(1);
	let progress = $state(0);
	$effect(() => {
		if (!list) return;
		const el = list;
		let raf = 0;
		const measure = () => {
			raf = 0;
			const r = el.getBoundingClientRect();
			const span = r.height - innerHeight * 0.6;
			progress = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 1;
		};
		const onScroll = () => (raf ||= requestAnimationFrame(measure));
		measure();
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onScroll, { passive: true });
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onScroll);
			cancelAnimationFrame(raf);
		};
	});

	// Kepala surat sudah tergulir lewat? Bila ya, bilah ringkas (nama, ayat, Pilih ayat, pilihan tampilan) turun dari atas.
	let headEl: HTMLElement | undefined = $state();
	let pastHead = $state(false);
	$effect(() => {
		if (!headEl) return;
		const io = new IntersectionObserver(([e]) => (pastHead = !e.isIntersecting && e.boundingClientRect.top < 0));
		io.observe(headEl);
		return () => io.disconnect();
	});
	const showOpts = $derived(pastHead && opt.opts);

	// Lompat ke ayat: satu lembar berisi kolom nomor, pintasan awal juz, dan kisi semua ayat.
	let jumping = $state(false);
	let jumpValue = $state('');
	const openJump = () => {
		jumpValue = '';
		jumping = true;
	};
	function jumpTo(a: number) {
		if (!Number.isInteger(a) || a < 1 || a > s.ayat) return;
		jumping = false;
		history.replaceState(history.state, '', `#a${a}`);
		goToAyat(a);
	}
	function submitJump(e: SubmitEvent) {
		e.preventDefault();
		jumpTo(Number(jumpValue));
	}
	// juz yang dimulai di tengah surat ini (bukan di ayat 1) untuk pintasan
	const juzChips = $derived([...starts.entries()].filter(([a]) => a > 1));
	const matches = (a: number) => jumpValue !== '' && String(a).startsWith(jumpValue);

	/**
	 * Gulir langsung (bukan smooth) ke ayat, diulang setelah tata letak tenang:
	 * ayat di luar layar belum dirender (content-visibility) sehingga tingginya baru perkiraan.
	 */
	function goToAyat(a: number) {
		const go = () => document.getElementById(`a${a}`)?.scrollIntoView({ block: 'start', behavior: 'instant' });
		go();
		requestAnimationFrame(() => requestAnimationFrame(go));
		setTimeout(go, 300);
		current = a;
	}

	// Sesi baca: progres hanya dicatat saat pengguna memulai sesi ("Mulai baca" di navigasi atau menu ayat).
	// Ayat yang dilewati garis baca selama sesi dikumpulkan; membuka ayat sekadar melihat-lihat tidak tercatat.
	const tracked = $derived(ibadahPrefs.value.setup && ibadahPrefs.value.tracked.includes('quran'));
	const sess = $derived(bacaSesi.value);
	$effect(() => {
		if (data.isi) bacaUI.at = { s: s.n, a: current };
	});
	onDestroy(() => (bacaUI.at = null));
	// ayat yang baru saja masuk sesi: riak emas sekali di pil nomornya
	let fresh = $state('');
	$effect(() => {
		const a = current;
		const n = s.n;
		if (!sess.active || !data.isi) return;
		const k = vkey(n, a);
		if (sess.verses.includes(k)) return;
		// ayat sebelum ayat awal sesi di surat yang sama tidak dihitung: itu bekas lompatan ke ayat tujuan,
		// bukan bacaan (kalau memang dibaca, "Dari" di lembar Selesai bisa dimundurkan)
		const [fs, fa] = sess.verses[0]?.split(':').map(Number) ?? [];
		if (fs === n && a < fa) return;
		bacaSesi.value = addVerse(bacaSesi.value, n, a);
		fresh = k;
	});
	// pil nomor ayat beroutline emas: sudah dibaca hari ini (tersimpan) atau dilewati di sesi berjalan
	const readSet = $derived.by(() => {
		if (!tracked) return new Set<string>();
		return new Set([...(ibadah.value[dateKey(new Date())]?.read ?? []), ...(sess.active ? sess.verses : [])]);
	});

	// ---------- menu nomor ayat ----------
	let menuFor = $state<number | null>(null);
	$effect(() => {
		if (menuFor === null) return;
		const close = (e: Event) => {
			if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
			if (e.type === 'pointerdown' && (e.target as HTMLElement).closest?.('.menu, .no')) return;
			menuFor = null;
		};
		addEventListener('pointerdown', close);
		addEventListener('keydown', close);
		addEventListener('scroll', close, { passive: true });
		return () => {
			removeEventListener('pointerdown', close);
			removeEventListener('keydown', close);
			removeEventListener('scroll', close);
		};
	});
	const marked = (a: number) => hasTanda(tandaAyat.value.items, s.n, a);
	function startFrom(a: number) {
		menuFor = null;
		mulaiBaca(s.n, a);
	}
	function endAt(a: number) {
		menuFor = null;
		bacaSesi.value = addVerse(bacaSesi.value, s.n, a);
		bacaUI.endAt = { s: s.n, a };
		bacaUI.sheet = true;
	}
	function toggleMark(a: number) {
		menuFor = null;
		const was = marked(a);
		tandaAyat.value = { items: toggleTanda(tandaAyat.value.items, s.n, a, Date.now()) };
		toast.say(was ? tr('Dihapus dari bookmark', 'Removed from bookmarks') : tr('Disimpan ke bookmark', 'Saved to bookmarks'));
	}
	async function copyAyat(i: number) {
		menuFor = null;
		const text = `${texts[i]}\n\n${ayat[i].t}\n\n(QS. ${s.nama}: ${i + 1})`;
		try {
			await navigator.clipboard.writeText(text);
			toast.say(tr('Ayat disalin', 'Verse copied'));
		} catch {
			toast.say(tr('Tidak bisa menyalin', "Couldn't copy"));
		}
	}

	// Terakhir dibaca: ayat teratas yang sedang terlihat, disimpan sedikit tertunda supaya tidak menulis tiap gulir.
	let list: HTMLElement | undefined = $state();
	$effect(() => {
		if (!list || !ayat.length) return;
		const el = list;
		const n = s.n;
		let timer: ReturnType<typeof setTimeout>;
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				// ayat saat ini = ayat pertama yang masih terlihat cukup jauh di bawah bilah ringkas;
				// ekor ayat sebelumnya yang tinggal sepotong di atas tidak dihitung
				const first = [...el.querySelectorAll<HTMLElement>('[data-a]')].find((x) => x.getBoundingClientRect().bottom > 120);
				if (!first) return;
				const a = Number(first.dataset.a);
				current = a;
				clearTimeout(timer);
				timer = setTimeout(() => {
					if (quranLast.value.s !== n || quranLast.value.a !== a) quranLast.value = { s: n, a };
				}, 600);
			},
			// garis baca: sepertiga atas layar, mulai di bawah bilah ringkas supaya ekor ayat sebelumnya tidak terhitung
			{ rootMargin: '-64px 0px -62% 0px' }
		);
		for (const el of list.querySelectorAll('[data-a]')) io.observe(el);
		return () => {
			io.disconnect();
			clearTimeout(timer);
		};
	});

	// Tampilan Mushaf dipilih: semua tautan surat (daftar, juz, Lanjut baca, Ayat hari ini) diteruskan ke halaman
	// mushaf yang memuat ayat tujuan. Selama itu layar ini tidak menggambar apa pun, supaya tidak berkedip.
	let stay = $state(false);
	const leaving = $derived(opt.view === 'mushaf' && !stay);
	function toMushaf(n: number, a: number, baca = false) {
		loadPageStarts().then(
			(st) => goto(halHref(pageOf(st, n, a), n, a, baca), { replaceState: true }),
			() => (stay = true)
		);
	}
	const pickView = (v: 'gulir' | 'mushaf') => v === 'mushaf' && toMushaf(s.n, current);

	// Lompat ke #a<nomor> (dari "Lanjutkan membaca", daftar juz, atau pencarian) setelah navigasi selesai.
	// ?baca=1 (dari "Lanjut baca" di Beranda): langsung memulai sesi dari ayat tujuan.
	afterNavigate(async ({ to }) => {
		const m = to?.url.hash.match(/^#a(\d+)$/);
		const a = m ? Number(m[1]) : 1;
		if (leaving) return toMushaf(s.n, a, to?.url.searchParams.get('baca') === '1');
		if (to?.url.searchParams.get('baca') === '1') {
			if (tracked && !bacaSesi.value.active && data.isi) mulaiBaca(s.n, a);
			const u = new URL(location.href);
			u.searchParams.delete('baca');
			history.replaceState(history.state, '', u);
		}
		if (!m) return;
		await tick();
		goToAyat(a);
	});
</script>

<svelte:head>
	<title>{s.nama} · {tr("Al-Qur'an", 'Quran')} · Muslims Daily</title>
	<meta
		name="description"
		content={tr(
			`Surat ${s.nama} (${s.arti}), ${s.ayat} ayat, dengan terjemahan dan arti per kata.`,
			`Surah ${s.nama}, ${s.ayat} verses, with translation and word-by-word meanings.`
		)}
	/>
</svelte:head>

{#if !leaving}
<ReadBar fallback="/quran" />
<div class="view"><ReadView onpick={pickView} /></div>

<!-- Kepala surat ala mushaf cetak: nama Arab di kartus berujung lancip, medali bintang kiri = nomor surat,
	kanan = jumlah ayat. Basmalah/ta'awudz ada di atas ayat 1, dipisah pil "Pilih ayat". -->
{#snippet head()}
	<header class="head" data-tour="surat" bind:this={headEl}>
		<div class="cart">
			<svg class="cf" viewBox="0 0 300 66" preserveAspectRatio="none" aria-hidden="true">
				<path class="o" d="M30 4H270C282 4 288 22 296 33C288 44 282 62 270 62H30C18 62 12 44 4 33C12 22 18 4 30 4Z" />
				<path class="i" d="M38 10H262C272 10 277 24 283 33C277 42 272 56 262 56H38C28 56 23 42 17 33C23 24 28 10 38 10Z" />
			</svg>
			<span class="md l" aria-hidden="true">
				<svg viewBox="0 0 30 30"><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" /><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" transform="rotate(45 15 15)" /></svg>
				<b class="num">{s.n}</b>
			</span>
			<span class="md r" aria-hidden="true">
				<svg viewBox="0 0 30 30"><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" /><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" transform="rotate(45 15 15)" /></svg>
				<b class="num">{s.ayat}</b>
			</span>
			<div class="arab" lang="ar">سورة {s.arab}</div>
		</div>
		<h1 class="disp">{s.nama}</h1>
		<div class="meta">{s.arti} · {tr(s.tempat, TEMPAT_EN[s.tempat])} · Juz <span class="num">{firstJuz}{lastJuz !== firstJuz ? `–${lastJuz}` : ''}</span></div>
		<span class="sr-only">{tr(`Surat ke-${s.n}, ${s.ayat} ayat`, `Surah ${s.n}, ${s.ayat} verses`)}</span>
	</header>
{/snippet}

{#if !data.isi}
	<section class="card solo">{@render head()}</section>
	<section class="card offline">
		<Icon name="info" size={22} />
		<p>
			{tr(
				'Surat ini belum tersimpan di HP. Sambungkan internet sekali untuk membukanya, setelah itu bisa dibaca offline.',
				"This surah isn't saved on your phone yet. Go online once to open it, and after that you can read it offline."
			)}
		</p>
	</section>
{:else}
	<!-- Bilah ringkas: muncul dari atas setelah kepala surat tergulir lewat. Ayat saat ini, Pilih ayat,
		pilihan tampilan, dan garis progres emas. -->
	<div class="sticky" class:show={pastHead} inert={!pastHead}>
		<div class="st">
			<span class="sar" lang="ar">{s.arab}</span>
			<span class="sn">{s.nama}</span>
			<span class="sa">{tr('Ayat', 'Verse')} <span class="num">{current}</span><span class="of num">/{s.ayat}</span></span>
			<button class="jb press" aria-haspopup="dialog" onclick={openJump}>{tr('Pilih ayat', 'Pick a verse')}<Icon name="chevron" size={12} stroke={2.4} /></button>
			<button
				class="tg press"
				aria-expanded={opt.opts}
				aria-controls="read-opts"
				aria-label={opt.opts ? tr('Sembunyikan pilihan tampilan', 'Hide display options') : tr('Tampilkan pilihan tampilan', 'Show display options')}
				onclick={() => (reading.value = { ...opt, opts: !opt.opts })}><Icon name="sliders" size={16} /></button
			>
		</div>
		<!-- Dilipat dengan grid-template-rows supaya buka/tutupnya beranimasi tanpa mengukur tinggi. -->
		<div class="so" id="read-opts" class:open={showOpts} inert={!showOpts}>
			<div><ReadOpts /></div>
		</div>
		<div class="pb" aria-hidden="true"><span style:transform="scaleX({progress})"></span></div>
	</div>

	<!-- Satu kartu: kepala surat, pil "Pilih ayat", pembuka (basmalah atau ta'awudz), lalu ayat-ayat. -->
	<section class="card verses" bind:this={list}>
		{@render head()}
		<div class="divd">
			<i></i>
			<button class="jpill press" data-tour="pilih-ayat" aria-haspopup="dialog" onclick={openJump}>
				<span class="jn" aria-hidden="true">
					<svg viewBox="0 0 30 30"><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" /><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" transform="rotate(45 15 15)" /></svg>
					<b lang="ar">{arabicNum(current)}</b>
				</span>
				{tr('Pilih ayat', 'Pick a verse')}<Icon name="chevron" size={12} stroke={2.4} />
			</button>
			<i></i>
		</div>
		<!-- pembuka sebelum ayat 1: basmalah, atau ta'awudz untuk Al-Fatihah dan At-Taubah -->
		<p class="open" lang="ar" style:font-size="{opt.size}px">{hasBismillah(s.n) ? BISMILLAH : TAAWUDZ}</p>
		{#each ayat as v, i (i)}
			{#if starts.has(i + 1) && i > 0}
				<div class="juz" role="separator"><span>Juz <span class="num">{starts.get(i + 1)}</span></span></div>
			{/if}
			<article class="ay" id="a{i + 1}" data-a={i + 1}>
				<div class="noh">
					<button
						class="no num press"
						data-tour={i === 0 ? 'nomor-ayat' : undefined}
						class:rd={readSet.has(vkey(s.n, i + 1))}
						class:fresh={fresh === vkey(s.n, i + 1)}
						aria-label="{tr('Ayat', 'Verse')} {i + 1}{readSet.has(vkey(s.n, i + 1)) ? `, ${tr('sudah dibaca', 'read')}` : ''}"
						aria-expanded={menuFor === i + 1}
						aria-haspopup="menu"
						onclick={() => (menuFor = menuFor === i + 1 ? null : i + 1)}>{s.n}:{i + 1}</button
					>
					{#if marked(i + 1)}<span class="bm" title={tr('Tersimpan di bookmark', 'Bookmarked')}><Icon name="bookmark" size={13} /></span>{/if}
					{#if menuFor === i + 1}
						<div class="menu" role="menu">
							{#if tracked}
								{#if sess.active}
									<button role="menuitem" class="hi" onclick={() => endAt(i + 1)}><Icon name="checkCircle" size={15} />{tr('Selesai di ayat ini', 'Finish at this verse')}</button>
								{:else}
									<button role="menuitem" class="hi" onclick={() => startFrom(i + 1)}><span class="pf"><Icon name="play" size={11} /></span>{tr('Mulai baca dari ayat ini', 'Start reading from here')}</button>
								{/if}
							{/if}
							<button role="menuitem" onclick={() => toggleMark(i + 1)}><Icon name="bookmark" size={15} />{marked(i + 1) ? tr('Hapus dari bookmark', 'Remove bookmark') : tr('Simpan ke bookmark', 'Save to bookmarks')}</button>
							<button role="menuitem" onclick={() => copyAyat(i)}><Icon name="copy" size={15} />{tr('Salin ayat', 'Copy verse')}</button>
						</div>
					{/if}
				</div>
				{#if opt.wbw}
					<Words words={v.w} lat={opt.lat} size={opt.size} />
				{:else}
					<p class="ar" lang="ar" style:font-size="{opt.size}px">
						{texts[i]} <span class="end">﴿{arabicNum(i + 1)}﴾</span>
					</p>
					{#if opt.lat}<p class="lat">{latins[i]}</p>{/if}
				{/if}
				{#if opt.tr}<p class="tr">{v.t}</p>{/if}
			</article>
		{/each}
	</section>
	{#if sess.active}<div class="spacer" aria-hidden="true"></div>{/if}
	{#if opt.wbw || opt.lat}
		<p class="src">{tr('Transliterasi dan arti per kata dari quran.com.', 'Transliteration and word-by-word meanings from quran.com.')}</p>
	{/if}
{/if}

<Sheet bind:open={jumping} title={tr('Pilih ayat', 'Pick a verse')}>
	<div class="jh"><span class="k">{s.nama} · <span class="num">1–{s.ayat}</span></span></div>
	<form class="jf" onsubmit={submitJump}>
		<input
			bind:value={jumpValue}
			type="number"
			inputmode="numeric"
			min="1"
			max={s.ayat}
			placeholder={tr(`1 sampai ${s.ayat}`, `1 to ${s.ayat}`)}
			aria-label={tr('Nomor ayat', 'Verse number')}
		/>
		<button class="go press" type="submit">{tr('Buka', 'Go')}</button>
	</form>
	<div class="quick">
		{#each juzChips as [a, j] (a)}
			<button class="press" onclick={() => jumpTo(a)}>{tr(`Awal juz ${j}`, `Juz ${j} starts`)} · <span class="num">{s.n}:{a}</span></button>
		{/each}
		<button class="press" onclick={() => jumpTo(s.ayat)}>{tr('Ayat terakhir', 'Last verse')}</button>
	</div>
	<div class="gh">
		<span class="k">{tr('Semua ayat', 'All verses')}</span>
		<span class="lg"><span><i class="lc"></i>{tr('Sekarang', 'Current')}</span>{#if tracked}<span><i class="lr"></i>{tr('Dibaca', 'Read')}</span>{/if}</span>
	</div>
	<div class="grid">
		{#each { length: s.ayat } as _, i (i)}
			<button
				class="press"
				class:cur={current === i + 1}
				class:rd={readSet.has(vkey(s.n, i + 1))}
				class:match={matches(i + 1)}
				class:jz={starts.has(i + 1)}
				aria-label="{tr('Ayat', 'Verse')} {i + 1}"
				onclick={() => jumpTo(i + 1)}><span class="num">{i + 1}</span></button
			>
		{/each}
	</div>
</Sheet>

<nav class="pager" aria-label={tr('Surat lain', 'Other surahs')}>
	{#if data.prev}
		<a class="card pg press" href="/quran/{data.prev.n}">
			<span class="flip"><Icon name="chevron" size={16} stroke={2.2} /></span>
			<span><span class="label">{tr('Sebelumnya', 'Previous')}</span><span class="pn">{data.prev.nama}</span></span>
		</a>
	{:else}<span></span>{/if}
	{#if data.next}
		<a class="card pg next press" href="/quran/{data.next.n}">
			<span><span class="label">{tr('Berikutnya', 'Next')}</span><span class="pn">{data.next.nama}</span></span>
			<Icon name="chevron" size={16} stroke={2.2} />
		</a>
	{/if}
</nav>
{/if}

<style>
	.view {
		margin-top: 10px;
	}
	/* kepala surat ala mushaf: gradasi biru lembut, kartus terang berujung lancip, pita ornamen di dasar */
	.head {
		position: relative;
		/* menempel rapat ke tepi atas kartu, sudutnya ikut membulat */
		margin: -2px -16px 0;
		border-radius: var(--r-md) var(--r-md) 0 0;
		padding: 20px 16px 0;
		text-align: center;
		background: linear-gradient(180deg, color-mix(in srgb, var(--navy-soft) 65%, var(--card)), var(--card) 85%);
	}
	.solo {
		margin-top: 16px;
		padding: 0 16px 20px;
		overflow: hidden;
	}
	/* pemisah: pil "Pilih ayat" di tengah garis, jarak atas dan bawah sama */
	.divd {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-top: 22px;
	}
	.divd i {
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--navy) 28%, transparent));
	}
	.divd i:last-child {
		background: linear-gradient(90deg, color-mix(in srgb, var(--navy) 28%, transparent), transparent);
	}
	.jpill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 11px 0 6px;
		border-radius: 999px;
		background: var(--card);
		border: 1px solid color-mix(in srgb, var(--navy) 18%, var(--line));
		box-shadow: 0 4px 10px -8px var(--nav-shadow);
		font-size: 12px;
		font-weight: 800;
		color: var(--navy);
		white-space: nowrap;
	}
	.jn {
		position: relative;
		width: 22px;
		height: 22px;
		display: grid;
		place-items: center;
	}
	.jn svg,
	.md svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: var(--card);
		stroke: color-mix(in srgb, var(--navy) 50%, transparent);
	}
	.jn b {
		position: relative;
		font-family: var(--f-ar);
		font-size: 12px;
		font-weight: 400;
		line-height: 1;
	}
	.cart {
		position: relative;
		height: 70px;
		display: grid;
		place-items: center;
	}
	.cf {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.cf .o {
		fill: var(--navy-soft);
		stroke: color-mix(in srgb, var(--navy) 40%, transparent);
		stroke-width: 1.2;
		vector-effect: non-scaling-stroke;
	}
	.cf .i {
		fill: var(--card);
		stroke: color-mix(in srgb, var(--navy) 22%, transparent);
		vector-effect: non-scaling-stroke;
	}
	/* medali bintang delapan: kiri nomor surat, kanan jumlah ayat */
	.md {
		position: absolute;
		top: 50%;
		width: 32px;
		height: 32px;
		translate: 0 -50%;
		display: grid;
		place-items: center;
	}
	.md.l {
		left: 9%;
	}
	.md.r {
		right: 9%;
	}
	.md b {
		position: relative;
		font-size: 10.5px;
		font-weight: 800;
		color: var(--navy);
	}
	.arab {
		position: relative;
		font-family: var(--f-ar);
		font-size: 25px;
		line-height: 1.4;
		color: var(--ink);
	}
	h1 {
		margin: 12px 0 0;
		font-size: 26px;
		font-weight: 500;
		letter-spacing: -0.02em;
	}
	.meta {
		margin-top: 4px;
		font-size: 12.5px;
		color: var(--ink2);
	}
	/* basmalah / ta'awudz di atas ayat 1 */
	.open {
		margin: 0;
		padding: 22px 0 18px;
		font-family: var(--f-quran);
		line-height: 2.1;
		text-align: center;
		direction: rtl;
		color: var(--ink);
	}
	.open + .ay {
		border-top: 1px solid var(--line);
	}
	.offline {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		margin-top: 12px;
		padding: 16px;
		color: var(--peach-ink);
	}
	.offline p {
		margin: 0;
		font-size: 13px;
		line-height: 1.55;
		color: var(--ink2);
	}
	/* bilah ringkas: tersembunyi di atas layar, turun saat kepala surat lewat */
	.sticky {
		position: fixed;
		z-index: 8;
		top: 0;
		left: 50%;
		width: min(430px, 100%);
		translate: -50% -110%;
		padding: 8px 16px 0;
		background: var(--paper-glass);
		/* tanpa backdrop-filter: latar sudah hampir pekat, sedangkan blur di iOS digambar ulang tiap frame saat menggulir */
		box-shadow: 0 10px 20px -16px var(--nav-shadow);
		transition: translate 0.35s var(--ease);
	}
	.sticky.show {
		translate: -50% 0;
	}
	.st {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 36px;
	}
	.sar {
		font-family: var(--f-ar);
		font-size: 17px;
		line-height: 1;
		color: var(--navy);
	}
	.sn {
		flex: 1;
		min-width: 0;
		font-weight: 700;
		font-size: 14px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.sa {
		font-size: 12.5px;
		font-weight: 700;
		color: var(--navy);
	}
	.of {
		color: var(--ink3);
		font-weight: 600;
	}
	.jb {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		height: 30px;
		padding: 0 9px 0 11px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 700;
		color: var(--navy);
		background: var(--navy-soft);
	}
	.tg {
		width: 30px;
		height: 30px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 999px;
		color: var(--navy);
		background: var(--navy-soft);
		transition:
			background 0.25s var(--ease),
			color 0.25s var(--ease);
	}
	.tg[aria-expanded='true'] {
		background: var(--navy);
		color: var(--on-navy);
	}
	.so {
		display: grid;
		grid-template-rows: 0fr;
		opacity: 0;
		transition: grid-template-rows 0.28s var(--ease), opacity 0.2s var(--ease);
	}
	.so.open {
		grid-template-rows: 1fr;
		opacity: 1;
	}
	.so > div {
		display: flex;
		min-height: 0;
		overflow: hidden;
	}
	.so.open > div {
		padding-top: 6px;
	}
	/* lembar Pilih ayat */
	.jh {
		margin: -4px 0 10px;
	}
	.k {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink3);
	}
	.jf {
		display: flex;
		gap: 8px;
	}
	.jf input {
		flex: 1;
		min-width: 0;
		height: 46px;
		padding: 0 14px;
		border: 0;
		border-radius: 14px;
		background: var(--card);
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
		font: inherit;
		font-size: 16px;
		font-weight: 700;
		color: var(--ink);
	}
	.jf input:focus {
		outline: 0;
		box-shadow: inset 0 0 0 1.5px var(--navy);
	}
	.go {
		height: 46px;
		padding: 0 18px;
		border-radius: 14px;
		background: var(--navy);
		color: var(--on-navy);
		font-weight: 800;
		font-size: 14px;
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 10px;
	}
	.quick button {
		height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
		font-size: 12px;
		font-weight: 800;
	}
	.gh {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 16px 0 8px;
	}
	.lg {
		display: flex;
		gap: 12px;
		font-size: 11px;
		font-weight: 700;
		color: var(--ink3);
	}
	.lg span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.lg i {
		width: 10px;
		height: 10px;
		border-radius: 3px;
	}
	.lc {
		background: var(--navy);
	}
	.lr {
		box-shadow: inset 0 0 0 1.5px var(--gold);
	}
	/* kisi semua ayat: sekarang biru, dibaca beroutline emas, awal juz bertitik, yang cocok dengan ketikan bergaris */
	.grid {
		display: grid;
		grid-template-columns: repeat(8, minmax(0, 1fr));
		gap: 6px;
	}
	.grid button {
		position: relative;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 10px;
		background: var(--sunk);
		font-size: 12px;
		font-weight: 800;
		color: var(--ink2);
	}
	.grid button.rd {
		background: var(--card);
		box-shadow: inset 0 0 0 1.5px var(--gold);
		color: var(--gold-ink);
	}
	.grid button.match {
		background: var(--card);
		box-shadow: inset 0 0 0 2px var(--navy);
		color: var(--navy);
	}
	.grid button.cur {
		background: var(--navy);
		color: var(--on-navy);
		box-shadow: none;
	}
	.grid button.jz::after {
		content: '';
		position: absolute;
		top: 4px;
		right: 4px;
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--gold);
	}
	.pb {
		height: 3px;
		margin: 8px -16px 0;
	}
	.pb span {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, color-mix(in srgb, var(--gold) 75%, #fff), var(--gold));
		transform-origin: left;
		transition: transform 0.12s linear;
	}
	.juz {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 14px 0 2px;
		border-top: 1px solid var(--line);
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--peach-ink);
	}
	.juz::before,
	.juz::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--peach-line);
	}
	.juz + .ay {
		border-top: 0;
	}
	.verses {
		margin-top: 12px;
		padding: 2px 16px;
	}
	.ay {
		padding: 14px 0 16px;
		border-top: 1px solid var(--line);
		/* di bawah bilah lengket */
		scroll-margin-top: 104px;
		/* surat panjang: ayat di luar layar tidak dirender sampai digulir */
		content-visibility: auto;
		contain-intrinsic-size: auto 180px;
	}
	.ay:first-child {
		border-top: 0;
	}
	.noh {
		position: relative;
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.no {
		display: inline-block;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--sunk);
		font-size: 11px;
		font-weight: 700;
		color: var(--navy);
		transition:
			background 0.35s var(--ease),
			color 0.35s var(--ease),
			box-shadow 0.35s var(--ease);
	}
	/* sudah dibaca: outline dan angka emas */
	.no.rd {
		background: var(--card);
		color: var(--gold-ink);
		box-shadow: inset 0 0 0 1.5px var(--gold);
	}
	.no.fresh {
		animation: ripple 1.4s ease-out;
	}
	@keyframes ripple {
		0% {
			box-shadow:
				inset 0 0 0 1.5px var(--gold),
				0 0 0 0 color-mix(in srgb, var(--gold) 55%, transparent);
		}
		100% {
			box-shadow:
				inset 0 0 0 1.5px var(--gold),
				0 0 0 9px transparent;
		}
	}
	.bm {
		display: grid;
		color: var(--gold);
	}
	.bm :global(svg) {
		fill: currentColor;
	}
	/* menu kecil di bawah pil nomor ayat */
	.menu {
		position: absolute;
		z-index: 6;
		top: calc(100% + 8px);
		left: 0;
		min-width: 214px;
		padding: 5px;
		border-radius: 14px;
		background: var(--navy);
		color: var(--on-navy);
		box-shadow: 0 16px 30px -14px rgb(0 0 0 / 0.55);
		animation: rise 0.2s var(--ease) both;
	}
	.menu::before {
		content: '';
		position: absolute;
		left: 16px;
		top: -5px;
		width: 11px;
		height: 11px;
		border-radius: 2px;
		background: inherit;
		transform: rotate(45deg);
	}
	.menu button {
		position: relative;
		width: 100%;
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 10px 11px;
		border-radius: 10px;
		font-size: 13px;
		font-weight: 700;
		text-align: left;
		color: inherit;
	}
	.menu button + button {
		margin-top: 1px;
	}
	.menu button.hi {
		background: color-mix(in srgb, var(--gold) 22%, transparent);
		color: color-mix(in srgb, var(--gold) 55%, #fff);
	}
	.pf {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--gold);
		color: #fff;
	}
	.pf :global(svg) {
		fill: #fff;
		stroke: none;
		margin-left: 1px;
	}
	.spacer {
		height: 64px;
	}
	.ar {
		margin: 10px 0 0;
		font-family: var(--f-quran);
		line-height: 2.3;
		direction: rtl;
		text-align: right;
	}
	.end {
		color: var(--peach-ink);
		white-space: nowrap;
	}
	.lat {
		margin: 8px 0 0;
		font-size: 13.5px;
		line-height: 1.6;
		font-style: italic;
		color: var(--navy);
	}
	.tr {
		margin: 8px 0 0;
		font-size: 14px;
		line-height: 1.65;
		color: var(--ink2);
	}
	.src {
		margin: 10px 4px 0;
		font-size: 11.5px;
		color: var(--ink3);
		text-align: center;
	}
	.pager {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		margin-top: 14px;
	}
	.pg {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 12px 14px;
		color: var(--ink3);
		text-decoration: none;
	}
	.pg.next {
		grid-column: 2;
		justify-content: flex-end;
		text-align: right;
	}
	.flip {
		display: inline-flex;
		transform: rotate(180deg);
	}
	.pg .label {
		display: block;
	}
	.pn {
		display: block;
		margin-top: 2px;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink);
	}
</style>
