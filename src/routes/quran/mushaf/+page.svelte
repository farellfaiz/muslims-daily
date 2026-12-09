<script lang="ts">
	import { flushSync, onDestroy, onMount, untrack } from 'svelte';
	import { afterNavigate, goto, replaceState } from '$app/navigation';
	import Icon from '#lib/components/Icon.svelte';
	import MushafLeaf from '#lib/components/MushafLeaf.svelte';
	import ReadOpts from '#lib/components/ReadOpts.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import Words from '#lib/components/Words.svelte';
	import { PAGES, pageVerses } from '#lib/halaman.ts';
	import { loadSurat } from '#lib/mushaf.ts';
	import { juzOf, quranText, type SuratData } from '#lib/quran.ts';
	import { pageOf, quranAmount } from '#lib/ibadah.ts';
	import { addVerses, hasTanda, pageSessionKeys, parseV, toggleTanda, vkey } from '#lib/baca.ts';
	import { dateKey } from '#lib/date.ts';
	import { Persisted } from '#lib/state/persisted.svelte.ts';
	import { clock, ibadah, ibadahPrefs, quranLast, reading, toast } from '#lib/state/app.svelte.ts';
	import { bacaLast, bacaSesi, bacaUI, mulaiBaca, tandaAyat } from '#lib/state/baca.svelte.ts';
	import { tr } from '#lib/i18n.svelte.ts';
	import { ayatTr, suratArti } from '#lib/trData.ts';
	import { tour } from '#lib/state/tour.svelte.ts';

	let { data } = $props();

	const opt = $derived(reading.value);
	const starts = $derived(data.starts);
	const list = $derived(data.list);
	const count = (s: number) => list[s - 1]?.ayat ?? 0;

	// Halaman yang tampil. Membalik halaman tidak memuat ulang rute: URL cukup diganti (lihat di bawah).
	let page = $state(untrack(() => data.page));
	// isi surat yang sudah dimuat (null = belum tersimpan dan sedang offline). $state.raw: datanya besar dan
	// tidak pernah diubah di tempat, jadi tidak perlu dibungkus proxy.
	let isi = $state.raw<Record<number, SuratData | null>>(untrack(() => data.isi));
	$effect(() => {
		const d = data;
		untrack(() => {
			page = d.page;
			isi = { ...isi, ...d.isi };
		});
	});

	// Lembar tetangga (sebelum dan sesudah) sudah dipasang dan dipadatkan di belakang, jadi saat jari mulai
	// menggeser tidak ada tata letak yang dihitung. Dipasang setelah halaman pertama tampil dan app santai.
	let warm = $state(false);
	const win = $derived(warm ? [page - 1, page, page + 1].filter((x) => x >= 1 && x <= PAGES) : [page]);
	// Daftar ayat per halaman disimpan, jadi saat halaman dibalik lembar yang tetap terpasang menerima daftar
	// yang sama persis dan tidak dipadatkan ulang (tiap pemadatan memaksa beberapa kali tata letak satu halaman).
	const pv = $derived.by(() => {
		void starts;
		void list;
		return new Map<number, [number, number][]>();
	});
	const versesOf = (p: number) => {
		let v = pv.get(p);
		if (!v) pv.set(p, (v = pageVerses(starts, count, p)));
		return v;
	};
	const items = $derived(new Map(win.map((p) => [p, versesOf(p)])));
	const cur = $derived(items.get(page) ?? []);
	const first = $derived(cur[0] ?? [1, 1]);

	let retry = $state(0);
	$effect(() => {
		void retry;
		for (const its of items.values())
			for (const s of new Set(its.map(([x]) => x)))
				if (!(s in untrack(() => isi))) loadSurat(s).then((d) => (isi = { ...isi, [s]: d }));
	});
	onMount(() => {
		// sambungan kembali: surat yang tadi gagal dimuat dicoba lagi
		const online = () => {
			isi = Object.fromEntries(Object.entries(isi).filter(([, d]) => d));
			retry++;
		};
		addEventListener('online', online);
		const idle = 'requestIdleCallback' in window ? requestIdleCallback(() => (warm = true), { timeout: 1200 }) : setTimeout(() => (warm = true), 300);
		return () => {
			removeEventListener('online', online);
			if ('cancelIdleCallback' in window) cancelIdleCallback(idle as number);
			clearTimeout(idle as ReturnType<typeof setTimeout>);
		};
	});

	const juzAt = $derived(new Map(data.juz.map((z) => [vkey(z.s[0][0], z.s[0][1]), z.j])));
	const juzNo = (p: number) => {
		const v = p === page ? first : (items.get(p)?.[0] ?? starts[p - 1]);
		return juzOf(data.juz, v[0], v[1]);
	};
	const names = $derived([...new Set(cur.map(([s]) => s))].map((n) => list[n - 1]?.nama ?? ''));
	const title = $derived(names.length > 2 ? `${names[0]} – ${names.at(-1)}` : names.join(', '));

	// ---------- tanda dibaca, bookmark, sesi ----------
	const prefs = $derived(ibadahPrefs.value);
	const tracked = $derived(prefs.setup && prefs.tracked.includes('quran'));
	const sess = $derived(bacaSesi.value);
	const todayKey = $derived(dateKey(clock.now ?? new Date()));
	const read = $derived.by(() => {
		if (!tracked) return new Set<string>();
		return new Set([...(ibadah.value[todayKey]?.read ?? []), ...(sess.active ? sess.verses : [])]);
	});
	const marks = $derived(new Set(tandaAyat.value.items.map((t) => vkey(t.s, t.a))));
	const amount = $derived(quranAmount({ ...ibadah.value[todayKey], read: [...read] }, prefs.quranUnit, starts).total);
	const goal = $derived(prefs.quranGoal);
	const ringP = $derived(goal ? Math.min(1, amount / goal) : 1);
	const sessOn = $derived(tracked && sess.active);
	// medali yang baru masuk sesi: riak sekali
	let fresh = $state(new Set<string>());
	$effect(() => {
		if (!fresh.size) return;
		const t = setTimeout(() => (fresh = new Set()), 1200);
		return () => clearTimeout(t);
	});

	// sesi baca dilebur ke tab Al-Qur'an di navigasi (cincin target + waktu)
	$effect(() => {
		bacaUI.ring = sessOn ? { amount, goal } : null;
	});
	$effect(() => {
		if (cur.length) bacaUI.at = { s: first[0], a: first[1] };
	});
	$effect(() => {
		bacaUI.full = full;
	});
	onDestroy(() => {
		bacaUI.at = null;
		bacaUI.ring = null;
		bacaUI.full = false;
	});

	// Terakhir dibaca = awal halaman yang tampil (disimpan sedikit tertunda), dan URL ikut nomor halaman
	// supaya bisa dibuka lagi atau dibagikan. Ganti URL tanpa memuat ulang rute (shallow routing).
	let mounted = false;
	$effect(() => {
		const [s, a] = first;
		const p = page;
		if (!cur.length) return;
		const t = setTimeout(() => {
			if (quranLast.value.s !== s || quranLast.value.a !== a) quranLast.value = { s, a };
		}, 600);
		if (mounted && new URLSearchParams(location.search).get('p') !== String(p)) replaceState(`/quran/mushaf?p=${p}`, {});
		return () => clearTimeout(t);
	});

	// Halaman tidak ikut tergulir: yang bergerak hanya lembar mushaf.
	onMount(() => {
		mounted = true;
		// dibuka langsung (tautan, home screen): tampilan Mushaf ikut tersimpan, jadi tautan surat berikutnya ke sini juga
		if (reading.value.view !== 'mushaf') reading.value = { ...reading.value, view: 'mushaf' };
		const root = document.documentElement;
		root.classList.add('mushaf-on');
		return () => root.classList.remove('mushaf-on');
	});

	// ---------- ayat tujuan dan ?baca=1 ----------
	let flash = $state('');
	let flashT: ReturnType<typeof setTimeout>;
	const doFlash = (k: string) => {
		flash = '';
		requestAnimationFrame(() => (flash = k));
		clearTimeout(flashT);
		flashT = setTimeout(() => (flash = ''), 1700);
	};
	afterNavigate(({ to }) => {
		if (!to?.url) return;
		const m = to.url.hash.match(/^#a(\d+)-(\d+)$/);
		const baca = to.url.searchParams.get('baca') === '1';
		if (m) doFlash(`${m[1]}:${m[2]}`);
		if (baca && tracked && !bacaSesi.value.active) {
			const [s, a] = m ? [Number(m[1]), Number(m[2])] : first;
			mulaiBaca(s, a);
			fresh = new Set([vkey(s, a)]);
		}
		if (m || baca) replaceState(`/quran/mushaf?p=${page}`, {});
	});

	// ---------- tampilan ----------
	let opts = $state(false);
	let full = $state(false);
	let swap = $state(false);
	function setFull(on: boolean) {
		if (on === full) return;
		opts = false;
		// halaman memudar sebentar, bilah bergeser keluar, lalu halaman dipadatkan ulang untuk bidang barunya
		swap = true;
		setTimeout(() => {
			full = on;
			swap = false;
			if (on) toast.say(tr('Keluar lewat tombol di pojok halaman', 'Exit with the button in the page corner'));
		}, 160);
	}
	// A−/A+: beri tahu bila halaman ini memakai huruf lebih kecil supaya muat
	let sizeAsked = false;
	let lastSize = untrack(() => opt.size);
	$effect(() => {
		if (opt.size !== lastSize) {
			lastSize = opt.size;
			sizeAsked = true;
		}
	});
	function onfit(p: number, fs: number) {
		if (p !== page || !sizeAsked) return;
		sizeAsked = false;
		toast.say(
			fs < opt.size
				? tr(`Huruf ${opt.size} px, halaman ini ${fs} px supaya muat`, `Text ${opt.size} px, this page ${fs} px to fit`)
				: tr(`Huruf ${opt.size} px`, `Text ${opt.size} px`)
		);
	}

	let cameFromApp = $state(false);
	afterNavigate(({ from }) => {
		if (from?.url && from.url.pathname !== '/quran/mushaf') cameFromApp = true;
	});
	const back = () => (cameFromApp ? history.back() : goto('/quran'));

	// ---------- membalik halaman ----------
	// dir +1 = berikutnya. Mushaf dibuka kanan ke kiri: geser ke kanan = halaman berikutnya (datang dari kiri).
	// Satu nilai progres f (0..1) menggerakkan semua lapisan, jadi jari, ketukan, dan tombol memakai jalur yang
	// sama. Hanya transform dan opacity (GPU, aman untuk Safari iOS, tanpa filter).
	const els: Record<number, HTMLElement> = {};
	let stage: HTMLElement | undefined = $state();
	type Turn = { dir: 1 | -1; np: number; top: HTMLElement; under: HTMLElement; cur: HTMLElement; nl: HTMLElement; w: number; f: number };
	let busy = false;
	const GAP = 14;
	const PAR = 0.3;
	const DIM = 0.45;
	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const part = (el: HTMLElement, c: string) => el.querySelector<HTMLElement>(c)!;

	function setupTurn(dir: 1 | -1): Turn | null {
		const np = page + dir;
		if (np < 1 || np > PAGES) return null;
		if (!warm) flushSync(() => (warm = true));
		const c = els[page];
		const n = els[np];
		if (!c || !n) return null;
		// halaman yang bergerak selalu di atas: berikutnya = halaman sekarang terangkat; sebelumnya = halaman lama menutup lagi
		const top = dir > 0 ? c : n;
		const under = dir > 0 ? n : c;
		top.style.zIndex = '2';
		under.style.zIndex = '1';
		n.style.visibility = 'visible';
		const T: Turn = { dir, np, top, under, cur: c, nl: n, w: stage!.offsetWidth, f: 0 };
		apply(T, 0);
		return T;
	}
	const tx = (el: HTMLElement, x: number) => (el.style.transform = `translate3d(${x}px,0,0)`);
	function apply(T: Turn, f: number) {
		T.f = f;
		const W = T.w + GAP;
		const lift = T.dir > 0 ? f : 1 - f; // seberapa jauh halaman atas sudah tergeser
		tx(T.top, lift * W);
		tx(T.under, -(1 - lift) * W * PAR);
		part(T.under, '.shade').style.opacity = String((1 - lift) * DIM);
		// bayangan di tepi kiri halaman atas: muncul cepat saat terangkat, memudar menjelang lepas
		part(T.top, '.cast').style.opacity = String(Math.min(1, lift * 5) * (1 - lift * 0.7));
	}
	function clear(el: HTMLElement) {
		el.style.transform = el.style.zIndex = el.style.visibility = '';
		part(el, '.shade').style.opacity = '';
		part(el, '.cast').style.opacity = '';
	}
	function settle(T: Turn, to: 0 | 1, v = 0) {
		busy = true;
		const from = T.f;
		// makin cepat jari dilepas, makin singkat sisa animasinya
		const dur = reduced() ? 1 : Math.max(170, Math.min(440, (440 * Math.abs(to - from)) / (1 + Math.abs(v) * 2)));
		const t0 = performance.now();
		const ease = (t: number) => 1 - Math.pow(1 - t, 3);
		const step = (now: number) => {
			const t = Math.min(1, (now - t0) / dur);
			apply(T, from + (to - from) * ease(t));
			if (t < 1) return void requestAnimationFrame(step);
			clear(T.cur);
			clear(T.nl);
			if (to === 1) {
				// halaman yang dibalik ke depan selama sesi = sudah dibaca
				if (T.dir > 0 && sessOn) bacaSesi.value = addVerses(bacaSesi.value, pageSessionKeys(cur, bacaSesi.value));
				page = T.np;
				opts = false;
			}
			busy = false;
		};
		requestAnimationFrame(step);
	}
	function turn(dir: 1 | -1) {
		if (busy) return;
		const T = setupTurn(dir);
		if (!T) return nudge(dir);
		ayahOpen = false;
		settle(T, 1);
	}
	function nudge(dir: 1 | -1) {
		els[page]?.animate([{ transform: 'none' }, { transform: `translate3d(${dir * 16}px,0,0)` }, { transform: 'none' }], {
			duration: 320,
			easing: 'cubic-bezier(.3,.7,.2,1)'
		});
		toast.say(dir > 0 ? tr('Ini halaman terakhir', 'This is the last page') : tr('Ini halaman pertama', 'This is the first page'));
	}

	// geser dengan jari: halaman ikut jari 1:1
	let x0: number | null = null;
	let y0 = 0;
	let dx = 0;
	let lock: 'x' | 'y' | null = null;
	let T: Turn | null = null;
	let edge = false;
	let hist: [number, number][] = [];
	function down(e: PointerEvent) {
		if (busy || e.button > 0) return;
		x0 = e.clientX;
		y0 = e.clientY;
		dx = 0;
		lock = null;
		T = null;
		edge = false;
		hist = [[performance.now(), e.clientX]];
		hideHint();
	}
	function move(e: PointerEvent) {
		if (x0 === null || busy) return;
		dx = e.clientX - x0;
		const dy = e.clientY - y0;
		hist.push([performance.now(), e.clientX]);
		if (hist.length > 6) hist.shift();
		if (!lock && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
			lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
			if (lock === 'x')
				try {
					stage?.setPointerCapture(e.pointerId);
				} catch {
					/* pointer sudah lepas */
				}
		}
		if (lock !== 'x') return;
		const dir = dx > 0 ? 1 : -1;
		if (T && T.dir !== dir) {
			clear(T.cur);
			clear(T.nl);
			T = null;
		}
		if (!T && !edge) {
			T = setupTurn(dir);
			if (!T) edge = true;
			else ayahOpen = false;
		}
		// ujung mushaf: karet
		if (edge) return void (els[page] && tx(els[page], dx * 0.18));
		if (T) apply(T, Math.min(1, Math.abs(dx) / T.w));
	}
	function up() {
		if (x0 === null) return;
		x0 = null;
		if (lock !== 'x') return;
		// kecepatan dari beberapa titik terakhir (px/ms), positif = searah halaman berikutnya
		const [ta, xa] = hist[0];
		const [tb, xb] = hist.at(-1)!;
		const v = (xb - xa) / Math.max(1, tb - ta);
		if (edge) {
			const el = els[page];
			el?.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.3,.7,.2,1)' });
			if (el) el.style.transform = '';
			nudge(dx > 0 ? 1 : -1);
			return;
		}
		if (!T) return;
		const along = v * T.dir;
		settle(T, along > 0.3 || (T.f > 0.4 && along > -0.2) ? 1 : 0, v);
		T = null;
	}
	function click(e: MouseEvent) {
		if (Math.abs(dx) > 8 || busy) return;
		const t = e.target as HTMLElement;
		const a = t.closest<HTMLElement>('[data-k]');
		if (a) return openAyah(a.dataset.k!);
		if (t.closest('[data-exit]')) return setFull(false);
		if (t.closest('[data-jump]')) return openJump();
		// ketuk tepi: kiri = berikutnya, kanan = sebelumnya
		const r = stage!.getBoundingClientRect();
		const x = (e.clientX - r.left) / r.width;
		if (x < 0.14) turn(1);
		else if (x > 0.86) turn(-1);
		else opts = false;
	}
	function key(e: KeyboardEvent) {
		if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input')) return;
		if (e.key === 'ArrowLeft') turn(1);
		if (e.key === 'ArrowRight') turn(-1);
	}


	// ---------- petunjuk sekali ----------
	const hint = new Persisted<{ seen: boolean }>('mushaf-hint', { seen: false });
	let hintOn = $state(false);
	function hideHint() {
		if (!hintOn) return;
		hintOn = false;
		hint.value = { seen: true };
	}
	onMount(() => {
		// selama tour, kartu tour sudah menjelaskan halaman ini
		if (hint.value.seen || tour.active) return;
		const a = setTimeout(() => (hintOn = true), 600);
		const b = setTimeout(hideHint, 6000);
		return () => {
			clearTimeout(a);
			clearTimeout(b);
		};
	});

	// ---------- lembar ayat ----------
	let ayahOpen = $state(false);
	let sel = $state('');
	$effect(() => {
		if (!ayahOpen) sel = '';
	});
	function openAyah(k: string) {
		hideHint();
		opts = false;
		sel = k;
		ayahOpen = true;
	}
	const selV = $derived.by(() => {
		if (!sel) return null;
		const [s, a] = parseV(sel);
		const v = isi[s]?.ayat[a - 1];
		if (!v) return null;
		const i = cur.findIndex(([x, y]) => x === s && y === a);
		return { s, a, v, ar: quranText(v.w.map((w) => w[0]).join(' ')), lat: v.w.map((w) => w[1]).join(' '), prev: cur[i - 1], next: cur[i + 1] };
	});
	const selName = $derived(selV ? (list[selV.s - 1]?.nama ?? '') : '');
	function startHere() {
		if (!selV) return;
		mulaiBaca(selV.s, selV.a);
		fresh = new Set([sel]);
		ayahOpen = false;
		toast.say(tr(`Mulai baca dari ${selName} ${selV.s}:${selV.a}`, `Reading from ${selName} ${selV.s}:${selV.a}`));
	}
	function endHere() {
		if (!selV) return;
		const keys = pageSessionKeys(cur, bacaSesi.value, { s: selV.s, a: selV.a });
		fresh = new Set(keys.filter((k) => !bacaSesi.value.verses.includes(k)));
		bacaSesi.value = addVerses(bacaSesi.value, keys);
		bacaUI.endAt = { s: selV.s, a: selV.a };
		ayahOpen = false;
		bacaUI.sheet = true;
	}
	function toggleMark() {
		if (!selV) return;
		const was = hasTanda(tandaAyat.value.items, selV.s, selV.a);
		tandaAyat.value = { items: toggleTanda(tandaAyat.value.items, selV.s, selV.a, Date.now()) };
		toast.say(was ? tr('Dihapus dari bookmark', 'Removed from bookmarks') : tr('Disimpan ke bookmark', 'Saved to bookmarks'));
	}
	async function copyAyat() {
		if (!selV) return;
		try {
			await navigator.clipboard.writeText(`${selV.ar}\n\n${ayatTr(selV.v)}\n\n(QS. ${selName}: ${selV.a})`);
			toast.say(tr('Ayat disalin', 'Verse copied'));
		} catch {
			toast.say(tr('Tidak bisa menyalin', "Couldn't copy"));
		}
	}

	// ---------- pilih halaman ----------
	let jumping = $state(false);
	let jumpValue = $state('');
	let jTab = $state<'surat' | 'juz' | 'tanda'>('surat');
	function openJump() {
		hideHint();
		opts = false;
		jumpValue = '';
		jumping = true;
	}
	function jumpTo(p: number, k?: string) {
		if (!Number.isInteger(p) || p < 1 || p > PAGES) return;
		jumping = false;
		if (p !== page) {
			swap = true;
			setTimeout(() => {
				page = p;
				swap = false;
			}, 140);
		}
		if (k) setTimeout(() => doFlash(k), p !== page ? 220 : 0);
	}
	function submitJump(e: SubmitEvent) {
		e.preventDefault();
		jumpTo(Number(jumpValue));
	}
	const curJuz = $derived(juzOf(data.juz, first[0], first[1]));
	const juzPage = (j: number) => {
		const z = data.juz[j - 1];
		return z ? pageOf(starts, z.s[0][0], z.s[0][1]) : 1;
	};
	const lastPage = $derived(bacaLast.value.s ? pageOf(starts, bacaLast.value.s, bacaLast.value.a) : 0);
</script>

<svelte:head>
	<title>{tr('Halaman', 'Page')} {page} · {title} · Muslims Daily</title>
	<meta name="description" content={tr(`Mushaf Madinah halaman ${page}: ${title}.`, `Madinah mushaf page ${page}: ${title}.`)} />
</svelte:head>
<svelte:window onkeydown={key} />

{#snippet star()}
	<svg viewBox="0 0 30 30" aria-hidden="true"><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" /><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" transform="rotate(45 15 15)" /></svg>
{/snippet}

<div class="mushaf" class:full>
	<section
		class="stage"
		class:swap
		bind:this={stage}
		aria-roledescription="mushaf"
		aria-label={tr(`Halaman ${page} dari ${PAGES}`, `Page ${page} of ${PAGES}`)}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		onclick={click}
		role="presentation"
	>
		{#each win as p (p)}
			<div class="leaf" class:on={p === page} data-tour={p === page ? 'mushaf' : undefined} bind:this={els[p]} aria-hidden={p !== page} inert={p !== page}>
				<MushafLeaf
					{p}
					items={items.get(p) ?? []}
					{isi}
					{list}
					{juzAt}
					juzNo={juzNo(p)}
					size={opt.size}
					{read}
					{marks}
					sel={p === page ? sel : ''}
					flash={p === page ? flash : ''}
					{fresh}
					sess={sessOn}
					ring={ringP}
					bg={p !== page}
					{onfit}
				/>
				<span class="shade" aria-hidden="true"></span>
				<span class="cast" aria-hidden="true"></span>
				{#if p === page}
					<button class="fsx press" data-exit aria-label={tr('Keluar dari layar penuh', 'Exit full screen')} tabindex={full ? 0 : -1}>
						<Icon name="shrink" size={14} />
					</button>
				{/if}
			</div>
		{/each}
	</section>

	<header class="top" inert={full}>
		<div class="tb">
			<button class="ib press" aria-label={tr('Kembali', 'Back')} onclick={back}><Icon name="back" /></button>
			<button class="ttl press" data-tour="pilih-halaman" aria-haspopup="dialog" aria-label={tr(`${title}, halaman ${page}. Pilih halaman`, `${title}, page ${page}. Pick a page`)} onclick={openJump}>
				<b><span>{title}</span><Icon name="chevron" size={14} stroke={2.4} /></b>
				<small>Juz <span class="num">{curJuz}</span> · {tr('Halaman', 'Page')} <span class="num">{page}</span> {tr('dari', 'of')} <span class="num">{PAGES}</span></small>
			</button>
			<button class="ib press" data-tour="layar-penuh" aria-label={tr('Layar penuh', 'Full screen')} onclick={() => setFull(true)}><Icon name="expand" /></button>
			<button
				class="ib press"
				class:on={opts}
				aria-label={tr('Pilihan tampilan', 'Display options')}
				aria-expanded={opts}
				aria-controls="mushaf-opts"
				onclick={() => (opts = !opts)}><Icon name="sliders" /></button
			>
		</div>
		<div class="opts" id="mushaf-opts" class:open={opts} inert={!opts}>
			<div>
				<div class="ob">
					<span class="k">{tr('Tampilan baca', 'Reading view')}</span>
					<div class="ro"><ReadOpts /></div>
					<small>{tr('Latin, Terjemahan, dan Per kata tampil saat ayat diketuk. Pindah ke tampilan Scroll lewat Lainnya.', 'Latin, Translation, and Word by word show when you tap a verse. Switch to Scroll view in More.')}</small>
				</div>
			</div>
		</div>
	</header>

	<div class="hint" class:show={hintOn} role="status" aria-hidden={!hintOn}>
		<span><Icon name="arrowR" size={15} />{tr('Geser ke kanan untuk halaman berikutnya', 'Swipe right for the next page')}</span>
		<span><Icon name="hand" size={15} />{tr('Ketuk ayat untuk arti dan menu', 'Tap a verse for its meaning and menu')}</span>
		<span><Icon name="chevron" size={15} />{tr('Ketuk judul untuk pilih halaman', 'Tap the title to pick a page')}</span>
	</div>
</div>

<Sheet
	bind:open={ayahOpen}
	title={selName}
	sub={selV ? tr(`${selV.s}:${selV.a} · Juz ${juzOf(data.juz, selV.s, selV.a)} · Halaman ${page}`, `${selV.s}:${selV.a} · Juz ${juzOf(data.juz, selV.s, selV.a)} · Page ${page}`) : ''}
>
	{#if selV}
		<div class="ah">
			<span class="md" aria-hidden="true">{@render star()}<b class="num">{selV.a}</b></span>
			{#if read.has(sel)}<span class="tag">{tr('Dibaca', 'Read')}</span>{/if}
			<span class="stp">
				<button class="press" disabled={!selV.prev} aria-label={tr('Ayat sebelumnya', 'Previous verse')} onclick={() => selV.prev && (sel = vkey(...selV.prev))}
					><Icon name="back" size={14} stroke={2.2} />{#if selV.prev}<span class="num">{selV.prev[1]}</span>{/if}</button
				>
				<button class="press" disabled={!selV.next} aria-label={tr('Ayat berikutnya', 'Next verse')} onclick={() => selV.next && (sel = vkey(...selV.next))}
					>{#if selV.next}<span class="num">{selV.next[1]}</span>{/if}<Icon name="chevron" size={14} stroke={2.2} /></button
				>
			</span>
		</div>
		{#key sel}
			<div class="av">
				{#if opt.wbw}
					<Words words={selV.v.w} lat={opt.lat} size={opt.size} />
				{:else}
					<p class="aar" lang="ar" style:font-size="{opt.size}px">{selV.ar}</p>
					{#if opt.lat}<p class="alat">{selV.lat}</p>{/if}
				{/if}
				{#if opt.tr}<p class="atr">{ayatTr(selV.v)}</p>{/if}
				{#if !opt.tr && !opt.lat && !opt.wbw}
					<p class="src">{tr('Terjemahan, Latin, dan Per kata sedang disembunyikan. Nyalakan lewat ikon pengaturan.', 'Translation, Latin, and Word by word are hidden. Turn them on with the settings icon.')}</p>
				{/if}
			</div>
		{/key}
		<div class="acts">
			{#if tracked}
				{#if sess.active}
					<button class="hi press" onclick={endHere}><Icon name="checkCircle" size={18} />{tr('Selesai di ayat ini', 'Finish at this verse')}</button>
				{:else}
					<button class="hi press" onclick={startHere}><span class="pf"><Icon name="play" size={10} /></span>{tr('Mulai baca dari ayat ini', 'Start reading from here')}</button>
				{/if}
			{/if}
			<div class="row2">
				<button class="press" onclick={toggleMark}
					><Icon name="bookmark" size={17} />{marks.has(sel) ? tr('Hapus bookmark', 'Remove bookmark') : tr('Simpan ke bookmark', 'Save to bookmarks')}</button
				>
				<button class="press" onclick={copyAyat}><Icon name="copy" size={17} />{tr('Salin ayat', 'Copy verse')}</button>
			</div>
		</div>
		{#if opt.wbw || opt.lat}
			<p class="src">{tr('Transliterasi dan arti per kata dari quran.com.', 'Transliteration and word-by-word meanings from quran.com.')}</p>
		{/if}
	{/if}
</Sheet>

<Sheet bind:open={jumping} title={tr('Pilih halaman', 'Pick a page')}>
	<form class="jf" onsubmit={submitJump}>
		<input
			bind:value={jumpValue}
			type="number"
			inputmode="numeric"
			min="1"
			max={PAGES}
			placeholder={tr(`1 sampai ${PAGES}`, `1 to ${PAGES}`)}
			aria-label={tr('Nomor halaman', 'Page number')}
		/>
		<button class="go press" type="submit">{tr('Buka', 'Go')}</button>
	</form>
	<div class="quick">
		{#if lastPage}
			<button class="gold press" onclick={() => jumpTo(lastPage, vkey(bacaLast.value.s, bacaLast.value.a))}
				><Icon name="restore" size={14} />{tr('Terakhir dibaca', 'Last read')} · {tr('Hal', 'p.')} <span class="num">{lastPage}</span></button
			>
		{/if}
		<button class="press" onclick={() => jumpTo(juzPage(curJuz))}>{tr(`Awal juz ${curJuz}`, `Juz ${curJuz} start`)} · {tr('Hal', 'p.')} <span class="num">{juzPage(curJuz)}</span></button>
	</div>
	<div class="tabs" role="tablist">
		<button role="tab" aria-selected={jTab === 'surat'} onclick={() => (jTab = 'surat')}>{tr('Surat', 'Surah')}</button>
		<button role="tab" aria-selected={jTab === 'juz'} onclick={() => (jTab = 'juz')}>Juz</button>
		<button role="tab" aria-selected={jTab === 'tanda'} onclick={() => (jTab = 'tanda')}>Bookmark</button>
	</div>
	<div class="lst">
		{#if jTab === 'surat'}
			{#each list as s (s.n)}
				{@const p = pageOf(starts, s.n, 1)}
				<button class="li" class:cur={cur.some(([x, y]) => x === s.n && y === 1) || (p <= page && pageOf(starts, s.n, s.ayat) >= page)} onclick={() => jumpTo(p)}>
					<span class="n">{@render star()}<b class="num">{s.n}</b></span>
					<span class="m"><b>{s.nama}</b><span>{suratArti(s)} · <span class="num">{s.ayat}</span> {tr('ayat', 'verses')}</span></span>
					<span class="p">{tr('Hal', 'p.')} <span class="num">{p}</span></span>
				</button>
			{/each}
		{:else if jTab === 'juz'}
			{#each data.juz as z (z.j)}
				{@const p = juzPage(z.j)}
				<button class="li" class:cur={z.j === curJuz} onclick={() => jumpTo(p)}>
					<span class="n">{@render star()}<b class="num">{z.j}</b></span>
					<span class="m"><b>Juz {z.j}</b><span>{tr('Mulai', 'Starts at')} {list[z.s[0][0] - 1]?.nama} <span class="num">{z.s[0][0]}:{z.s[0][1]}</span></span></span>
					<span class="p">{tr('Hal', 'p.')} <span class="num">{p}</span></span>
				</button>
			{/each}
		{:else if tandaAyat.value.items.length}
			{#each tandaAyat.value.items as t (vkey(t.s, t.a))}
				{@const p = pageOf(starts, t.s, t.a)}
				<button class="li" class:cur={p === page} onclick={() => jumpTo(p, vkey(t.s, t.a))}>
					<span class="n">{@render star()}<b class="num">{t.a}</b></span>
					<span class="m"><b>{list[t.s - 1]?.nama} <span class="num">{t.s}:{t.a}</span></b><span>Juz <span class="num">{juzOf(data.juz, t.s, t.a)}</span></span></span>
					<span class="p">{tr('Hal', 'p.')} <span class="num">{p}</span></span>
				</button>
			{/each}
		{:else}
			<p class="src">{tr('Belum ada bookmark. Ketuk ayat lalu Simpan ke bookmark.', 'No bookmarks yet. Tap a verse, then Save to bookmarks.')}</p>
		{/if}
	</div>
</Sheet>

<style>
	/* Halaman ini satu layar penuh: dokumen tidak tergulir (lihat app.css .mushaf-on). */
	.mushaf {
		--leaf: #fffcf6;
		--leaf-in: #ffffff;
		--orn: #c7a96a;
		--orn2: rgba(51, 80, 111, 0.28);
		--hl: rgba(176, 125, 36, 0.15);
		--shade: rgba(18, 30, 44, 0.55);
		--cast: rgba(18, 30, 44, 0.22);
		--top-h: calc(env(safe-area-inset-top, 0px) + 66px);
		position: fixed;
		inset: 0;
		z-index: 5;
		max-width: 430px;
		margin: 0 auto;
		background: var(--paper);
		overflow: hidden;
	}
	:global(:root[data-theme='dark']) .mushaf {
		--leaf: #14202d;
		--leaf-in: #182636;
		--orn: #8b7444;
		--orn2: rgba(157, 193, 231, 0.22);
		--hl: rgba(224, 178, 90, 0.17);
		--shade: rgba(0, 0, 0, 0.6);
		--cast: rgba(0, 0, 0, 0.55);
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .mushaf {
			--leaf: #14202d;
			--leaf-in: #182636;
				--orn: #8b7444;
			--orn2: rgba(157, 193, 231, 0.22);
			--hl: rgba(224, 178, 90, 0.17);
			--shade: rgba(0, 0, 0, 0.6);
			--cast: rgba(0, 0, 0, 0.55);
		}
	}
	/* ---------- panggung ---------- */
	.stage {
		position: absolute;
		top: var(--top-h);
		left: 8px;
		right: 8px;
		bottom: calc(14px + var(--safe-b) + var(--nav-h) + 12px);
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		transition: opacity 0.16s;
	}
	.full .stage {
		top: calc(env(safe-area-inset-top, 0px) + 10px);
		bottom: calc(var(--safe-b) + 12px);
	}
	.stage.swap {
		opacity: 0;
	}
	.leaf {
		position: absolute;
		inset: 0 4px;
		visibility: hidden;
		will-change: transform;
	}
	.leaf.on {
		visibility: visible;
	}
	/* Peredup halaman bawah dan bayangan tepi: masing-masing lapisan sendiri (will-change: opacity), di luar
	   bingkai halaman yang membulat, supaya opacity-nya berubah tiap frame tanpa menggambar ulang teks Arab
	   (dulu kedua halaman digambar ulang tiap frame, geseran patah-patah di iPhone). Tanpa clip/mask. */
	.shade {
		position: absolute;
		inset: 0;
		z-index: 4;
		border-radius: 14px;
		background: var(--shade);
		opacity: 0;
		pointer-events: none;
		will-change: opacity;
	}
	/* bayangan di tepi kiri halaman yang sedang terangkat */
	.cast {
		will-change: opacity;
		position: absolute;
		top: 2%;
		bottom: 2%;
		left: -22px;
		width: 22px;
		border-radius: 12px 0 0 12px;
		background: linear-gradient(270deg, var(--cast), transparent);
		opacity: 0;
		pointer-events: none;
	}
	/* tombol keluar layar penuh: menggantikan medali sudut kanan bawah bingkai */
	.fsx {
		position: absolute;
		right: -5px;
		bottom: -2px;
		z-index: 5;
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--leaf-in);
		border: 1.2px solid var(--orn);
		color: var(--gold-ink);
		box-shadow: 0 0 0 3px var(--leaf);
		opacity: 0;
		scale: 0.6;
		pointer-events: none;
		transition:
			opacity 0.25s var(--ease),
			scale 0.35s var(--ease);
	}
	.full .fsx {
		opacity: 1;
		scale: 1;
		pointer-events: auto;
		transition-delay: 0.15s;
	}
	/* ---------- bilah atas ---------- */
	.top {
		position: absolute;
		inset: 0 0 auto;
		z-index: 10;
		padding: calc(env(safe-area-inset-top, 0px) + 14px) 12px 6px;
		background: var(--paper);
		transition: transform 0.35s var(--ease);
	}
	.full .top {
		transform: translateY(-105%);
	}
	.tb {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.ib {
		width: 40px;
		height: 40px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		color: var(--ink);
		transition:
			background 0.25s var(--ease),
			color 0.25s var(--ease);
	}
	.ib.on {
		background: var(--navy);
		border-color: var(--navy);
		color: var(--on-navy);
	}
	.ttl {
		flex: 1;
		min-width: 0;
		padding: 2px 6px;
		border-radius: 12px;
		text-align: left;
		transition: background 0.2s;
	}
	.ttl:active {
		background: var(--sunk);
	}
	.ttl b {
		display: flex;
		align-items: center;
		gap: 4px;
		font-family: var(--f-disp);
		font-weight: 500;
		font-size: 18px;
		letter-spacing: -0.01em;
	}
	.ttl b span {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ttl b :global(svg) {
		flex: none;
		color: var(--ink3);
		rotate: 90deg;
	}
	.ttl small {
		display: block;
		font-size: 11.5px;
		color: var(--ink2);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.opts {
		display: grid;
		grid-template-rows: 0fr;
		opacity: 0;
		transition:
			grid-template-rows 0.32s var(--ease),
			opacity 0.2s var(--ease);
	}
	.opts.open {
		grid-template-rows: 1fr;
		opacity: 1;
	}
	.opts > div {
		min-height: 0;
		overflow: hidden;
	}
	.ob {
		display: grid;
		gap: 8px;
		margin-top: 10px;
		padding: 12px;
		border-radius: var(--r-md);
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
	}
	.k {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink3);
	}
	.ro {
		display: flex;
	}
	.ob small {
		font-size: 11px;
		line-height: 1.45;
		color: var(--ink3);
	}
	/* ---------- petunjuk ---------- */
	.hint {
		position: absolute;
		left: 50%;
		bottom: calc(14px + var(--safe-b) + var(--nav-h) + 26px);
		z-index: 9;
		display: flex;
		flex-direction: column;
		gap: 7px;
		padding: 11px 14px;
		border-radius: 16px;
		background: var(--ink);
		color: var(--paper);
		font-size: 11.5px;
		font-weight: 600;
		white-space: nowrap;
		opacity: 0;
		translate: -50% 8px;
		transition:
			opacity 0.4s var(--ease),
			translate 0.4s var(--ease);
		pointer-events: none;
	}
	.hint.show {
		opacity: 0.94;
		translate: -50% 0;
	}
	.hint span {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.hint :global(svg) {
		color: var(--gold-soft);
	}
	.hint span:last-child :global(svg) {
		rotate: 90deg;
	}
	/* ---------- lembar ayat ---------- */
	.ah {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.md {
		position: relative;
		width: 30px;
		height: 30px;
		flex: none;
		display: grid;
		place-items: center;
	}
	.md :global(svg),
	.n :global(svg) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: var(--navy-soft);
		stroke: color-mix(in srgb, var(--navy) 45%, transparent);
	}
	.md b,
	.n b {
		position: relative;
		font-size: 10px;
		font-weight: 800;
		color: var(--navy);
	}
	.tag {
		padding: 3px 8px;
		border-radius: 99px;
		background: var(--gold-soft);
		color: var(--gold-ink);
		font-size: 10.5px;
		font-weight: 800;
	}
	.stp {
		display: flex;
		gap: 4px;
		margin-left: auto;
	}
	.stp button {
		display: flex;
		align-items: center;
		gap: 2px;
		height: 30px;
		padding: 0 9px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		font-size: 12px;
		font-weight: 800;
		color: var(--navy);
	}
	.stp button:disabled {
		opacity: 0.35;
	}
	.av {
		animation: fade-in 0.25s var(--ease) both;
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	.aar {
		margin: 12px 0 0;
		font-family: var(--f-quran);
		line-height: 2.1;
		direction: rtl;
		text-align: right;
	}
	.alat {
		margin: 6px 0 0;
		font-size: 13.5px;
		line-height: 1.6;
		font-style: italic;
		color: var(--navy);
	}
	.atr {
		margin: 8px 0 0;
		font-size: 14px;
		line-height: 1.65;
		color: var(--ink2);
	}
	.acts {
		display: grid;
		gap: 6px;
		margin-top: 16px;
	}
	.acts button {
		display: flex;
		align-items: center;
		gap: 10px;
		height: 46px;
		padding: 0 12px;
		border-radius: 14px;
		background: var(--sunk);
		font-size: 13px;
		font-weight: 700;
		text-align: left;
		color: var(--ink);
	}
	.acts button :global(svg) {
		flex: none;
		color: var(--navy);
	}
	.acts .hi {
		background: var(--gold-soft);
		color: var(--gold-ink);
	}
	.acts .hi :global(svg) {
		color: var(--gold);
	}
	.pf {
		width: 22px;
		height: 22px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--gold);
	}
	.acts .pf :global(svg) {
		fill: #fff;
		stroke: none;
		color: #fff;
		margin-left: 1px;
	}
	.row2 {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}
	.src {
		margin: 12px 0 0;
		font-size: 11.5px;
		line-height: 1.5;
		color: var(--ink3);
	}
	/* ---------- lembar pilih halaman ---------- */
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
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
		font-size: 12px;
		font-weight: 800;
	}
	.quick .gold {
		background: var(--gold-soft);
		color: var(--gold-ink);
	}
	.tabs {
		display: flex;
		gap: 4px;
		margin-top: 14px;
		padding: 3px;
		border-radius: 12px;
		background: var(--sunk);
	}
	.tabs button {
		flex: 1;
		height: 32px;
		border-radius: 9px;
		font-size: 12px;
		font-weight: 700;
		color: var(--ink2);
		transition:
			background 0.25s var(--ease),
			color 0.25s var(--ease);
	}
	.tabs button[aria-selected='true'] {
		background: var(--card);
		color: var(--navy);
		box-shadow: 0 2px 8px -4px var(--frame-shadow);
	}
	.lst {
		margin-top: 6px;
	}
	.li {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 9px 4px;
		border-bottom: 1px solid var(--line);
		text-align: left;
		/* daftar 114 surat: baris di luar layar tidak digambar dulu */
		content-visibility: auto;
		contain-intrinsic-size: auto 52px;
	}
	.n {
		position: relative;
		width: 30px;
		height: 30px;
		flex: none;
		display: grid;
		place-items: center;
	}
	.n :global(svg) {
		fill: var(--card);
	}
	.m {
		flex: 1;
		min-width: 0;
	}
	.m b {
		display: block;
		font-size: 13.5px;
	}
	.m > span {
		font-size: 11.5px;
		color: var(--ink2);
	}
	.p {
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	.li.cur .p {
		color: var(--gold-ink);
	}
	.li.cur .n :global(svg) {
		fill: var(--gold-soft);
		stroke: var(--gold);
	}
	@media (prefers-reduced-motion: reduce) {
		.stage,
		.top,
		.fsx,
		.hint,
		.av {
			transition: none;
			animation: none;
		}
	}
</style>
