<script lang="ts">
	import { BISMILLAH, TEMPAT_EN, arabicNum, hasBismillah, quranText, type Surat, type SuratData } from '#lib/quran.ts';
	import { tr } from '#lib/i18n.svelte.ts';
	import { vkey } from '#lib/baca.ts';
	import { arabicFont } from '#lib/state/app.svelte.ts';

	/**
	 * Satu lembar halaman mushaf: bingkai berornamen, kepala surat (kartus), ayat bersambung dengan medali
	 * nomor di akhir ayat, dan nomor halaman di garis bingkai bawah. Ukuran huruf dipadatkan per halaman:
	 * baris dirapatkan dulu, lalu huruf dikecilkan sampai MIN; bila masih tidak muat, halaman boleh digulir.
	 */
	let {
		p,
		items,
		isi,
		list,
		juzAt,
		juzNo,
		size,
		read,
		marks,
		sel = '',
		flash = '',
		fresh,
		sess = false,
		ring = 0,
		bg = false,
		onfit
	}: {
		p: number;
		items: [number, number][];
		isi: Record<number, SuratData | null>;
		list: Surat[];
		/** awal juz: "s:a" -> nomor juz */
		juzAt: Map<string, number>;
		/** juz halaman ini (untuk kepala halaman saat layar penuh) */
		juzNo: number;
		size: number;
		read: Set<string>;
		marks: Set<string>;
		sel?: string;
		flash?: string;
		fresh: Set<string>;
		sess?: boolean;
		ring?: number;
		/** lembar tetangga yang belum tampil: dipadatkan satu langkah per frame supaya layar tidak tertahan */
		bg?: boolean;
		onfit?: (p: number, size: number) => void;
	} = $props();

	const need = $derived([...new Set(items.map(([s]) => s))]);
	const missing = $derived(need.some((n) => isi[n] === null));
	const ready = $derived(items.length > 0 && need.every((n) => isi[n]));
	const first = $derived(items[0] ?? [1, 1]);
	const s0 = $derived(list[first[0] - 1]);

	type Run = { kind: 'head'; s: Surat } | { kind: 'txt'; v: { s: number; a: number; k: string; ar: string; jz?: number }[] };
	// ayat dikelompokkan per surat: kepala surat (bila ayat 1 ada di halaman ini) lalu satu paragraf ayat
	const runs = $derived.by(() => {
		if (!ready) return [] as Run[];
		const out: Run[] = [];
		let cur: Extract<Run, { kind: 'txt' }> | null = null;
		for (const [s, a] of items) {
			if (a === 1) {
				out.push({ kind: 'head', s: list[s - 1] });
				cur = null;
			}
			if (!cur) out.push((cur = { kind: 'txt', v: [] }));
			const k = vkey(s, a);
			const jz = juzAt.get(k);
			cur.v.push({ s, a, k, ar: quranText(isi[s]!.ayat[a - 1].w.map((w) => w[0]).join(' ')), jz: jz && !(s === 1 && a === 1) ? jz : undefined });
		}
		return out;
	});
	const hasMark = $derived(items.some(([s, a]) => marks.has(vkey(s, a))));

	// ---------- padatkan huruf ----------
	const MIN = 16;
	const CANCEL = Symbol();
	let body: HTMLElement | undefined = $state();
	let fit: HTMLElement | undefined = $state();
	// Tiap pemadatan baru membatalkan yang lama. Lembar di belakang (bg) menunggu satu frame sebelum tiap
	// pengukuran: tata letaknya dikerjakan browser saat menggambar frame itu, jadi pengukurannya murah dan
	// geseran halaman yang sedang tampil tetap lancar (dulu semua langkah dikerjakan sekaligus, ratusan ms di HP).
	let run = 0;
	const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
	async function doFit() {
		if (!body || !fit) return;
		const id = ++run;
		const b = body;
		const f = fit;
		b.classList.remove('scrolly');
		const room = b.clientHeight - 8;
		const set = (fs: number, lh: number) => {
			f.style.fontSize = `${fs}px`;
			f.style.setProperty('--lh', String(lh));
		};
		const over = async () => {
			if (bg) await frame();
			if (id !== run) throw CANCEL;
			return f.offsetHeight > room;
		};
		let fs = size;
		let lh = 2.1;
		try {
			set(fs, lh);
			if (await over()) {
				// pencarian biner, bukan langkah kecil: tiap percobaan memaksa tata letak satu halaman
				set(fs, 1.7);
				if (!(await over())) {
					let lo = 1.7;
					let hi = 2.1;
					for (let i = 0; i < 4; i++) {
						const mid = (lo + hi) / 2;
						set(fs, mid);
						if (await over()) hi = mid;
						else lo = mid;
					}
					lh = lo;
				} else {
					lh = 1.7;
					let lo = MIN;
					let hi = fs;
					set(MIN, lh);
					if (await over()) {
						hi = MIN;
						b.classList.add('scrolly');
					} else
						while (hi - lo > 0.5) {
							const mid = (lo + hi) / 2;
							set(mid, lh);
							if (await over()) hi = mid;
							else lo = mid;
						}
					fs = Math.floor((hi === MIN ? MIN : lo) * 2) / 2;
				}
				set(fs, lh);
			}
		} catch (e) {
			if (e === CANCEL) return;
			throw e;
		}
		onfit?.(p, fs);
	}
	// ulangi saat isi, ukuran pilihan, huruf, atau ukuran bidang berubah (layar penuh, putar layar)
	$effect(() => {
		void runs;
		void size;
		void arabicFont.value.key;
		if (!body || !fit) return;
		let raf = requestAnimationFrame(doFit);
		const ro = new ResizeObserver(() => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(doFit);
		});
		ro.observe(body);
		const fonts = () => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(doFit);
		};
		document.fonts?.addEventListener('loadingdone', fonts);
		return () => {
			cancelAnimationFrame(raf);
			run++;
			ro.disconnect();
			document.fonts?.removeEventListener('loadingdone', fonts);
		};
	});
</script>

{#snippet star()}
	<svg viewBox="0 0 30 30" aria-hidden="true"><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" /><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" transform="rotate(45 15 15)" /></svg>
{/snippet}

<div class="pg" class:sess>
	{#if hasMark}<span class="rib" aria-hidden="true"></span>{/if}
	<div class="frame" aria-hidden="true">
		<span class="c tl">{@render star()}</span><span class="c tr">{@render star()}</span><span class="c bl">{@render star()}</span><span class="c br">{@render star()}</span>
	</div>
	<div class="inner">
		<div class="rh">
			<span class="lt">Juz <b class="num">{juzNo}</b></span>
			{#if s0}<span class="lt">{s0.nama}<i class="ar" lang="ar">{s0.arab}</i></span>{/if}
		</div>
		<div class="body" bind:this={body}>
			{#if missing}
				<div class="miss">
					<b class="disp">{tr('Belum tersimpan', 'Not saved yet')}</b>
					{tr(
						'Halaman ini belum tersimpan di HP. Sambungkan internet sekali untuk membukanya, setelah itu bisa dibaca offline.',
						"This page isn't saved on your phone yet. Go online once to open it, and after that you can read it offline."
					)}
				</div>
			{:else}
				<div class="fit" lang="ar" bind:this={fit}>
					{#each runs as r, i (i)}
						{#if r.kind === 'head'}
							<div class="sh">
								<svg class="cf" viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true">
									<path class="o" d="M26 3H274C285 3 290 15 297 25C290 35 285 47 274 47H26C15 47 10 35 3 25C10 15 15 3 26 3Z" />
									<path class="i" d="M33 7.5H267C276 7.5 280 17 286 25C280 33 276 42.5 267 42.5H33C24 42.5 20 33 14 25C20 17 24 7.5 33 7.5Z" />
								</svg>
								<span class="md l" aria-hidden="true">{@render star()}<b class="num">{r.s.n}</b></span>
								<span class="md r" aria-hidden="true">{@render star()}<b class="num">{r.s.ayat}</b></span>
								<span class="sx">
									<b class="nm">سورة {r.s.arab}</b>
									<span class="shi" lang="id"><b>{r.s.nama}</b> · {r.s.arti} · {tr(r.s.tempat, TEMPAT_EN[r.s.tempat])}</span>
								</span>
							</div>
							{#if hasBismillah(r.s.n)}<p class="bsm">{BISMILLAH}</p>{/if}
						{:else}
							<p class="txt">
								{#each r.v as v (v.k)}{#if v.jz}<span class="jz" lang="id">Juz {v.jz}</span>{/if}<span
										class="a"
										class:sel={sel === v.k}
										class:flash={flash === v.k}
										data-k={v.k}>{v.ar}</span
									>&nbsp;<span
										class="end"
										class:rd={read.has(v.k)}
										class:bm={marks.has(v.k)}
										class:fresh={fresh.has(v.k)}
										data-k={v.k}
										role="button"
										aria-label="{tr('Ayat', 'Verse')} {v.s}:{v.a}">{@render star()}<b>{arabicNum(v.a)}</b></span
									>{' '}{/each}
							</p>
						{/if}
					{/each}
				</div>
			{/if}
		</div>
		<div class="ft">
			<button class="pno press" data-jump aria-label={tr(`Halaman ${p}, pilih halaman`, `Page ${p}, pick a page`)}>
				<svg viewBox="0 0 30 30" aria-hidden="true">
					<rect class="st" x="6.5" y="6.5" width="17" height="17" rx="3.5" /><rect class="st" x="6.5" y="6.5" width="17" height="17" rx="3.5" transform="rotate(45 15 15)" />
					<circle class="trk" cx="15" cy="15" r="13" /><circle class="arc" cx="15" cy="15" r="13" pathLength="100" stroke-dasharray="{ring * 100} 100" />
				</svg>
				<b class="num">{p}</b>
			</button>
		</div>
	</div>
	<span class="shade"></span>
</div>

<style>
	.pg {
		position: absolute;
		inset: 0;
		background: var(--leaf);
		border-radius: 14px;
		box-shadow:
			0 1px 0 var(--line),
			0 18px 40px -26px var(--frame-shadow);
		overflow: hidden;
	}
	.shade {
		position: absolute;
		inset: 0;
		z-index: 4;
		pointer-events: none;
		opacity: 0;
		background: var(--shade);
	}
	.frame {
		position: absolute;
		inset: 8px 10px 13px;
		border: 1.2px solid var(--orn);
		border-radius: 10px;
	}
	/* bidang di dalam garis biru: putih, di luarnya tetap krem kertas */
	.frame::after {
		content: '';
		position: absolute;
		inset: 3px;
		border: 1px solid var(--orn2);
		border-radius: 8px;
		background: var(--leaf-in);
	}
	.c {
		position: absolute;
		z-index: 1;
		width: 18px;
		height: 18px;
		display: grid;
		place-items: center;
		color: var(--orn);
		background: var(--leaf);
	}
	.c svg {
		width: 16px;
		height: 16px;
		fill: var(--leaf);
		stroke: currentColor;
		stroke-width: 1.1;
	}
	.tl {
		top: -9px;
		left: -9px;
	}
	.tr {
		top: -9px;
		right: -9px;
	}
	.bl {
		bottom: -9px;
		left: -9px;
	}
	.br {
		bottom: -9px;
		right: -9px;
	}
	:global(.full) .br {
		visibility: hidden;
	}
	.inner {
		position: absolute;
		inset: 14px 16px 26px;
		display: flex;
		flex-direction: column;
	}
	/* kepala halaman: hanya saat layar penuh (saat bilah tampil, infonya ada di bilah atas) */
	.rh {
		display: none;
		justify-content: space-between;
		align-items: center;
		height: 26px;
		flex: none;
		padding: 0 4px;
		border-bottom: 1px solid var(--orn2);
	}
	:global(.full) .rh {
		display: flex;
	}
	.lt {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 11px;
		font-weight: 700;
		color: var(--ink2);
	}
	.lt b {
		font-weight: 800;
		color: var(--ink);
	}
	.ar {
		font-style: normal;
		font-family: var(--f-ar);
		font-size: 15px;
		line-height: 1;
		color: var(--ink3);
	}
	.body {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding: 4px 2px;
	}
	.body:global(.scrolly) {
		overflow-y: auto;
		justify-content: flex-start;
		scrollbar-width: none;
		overscroll-behavior: contain;
		-webkit-mask: linear-gradient(#000 calc(100% - 26px), transparent);
		mask: linear-gradient(#000 calc(100% - 26px), transparent);
	}
	.fit {
		--lh: 2.1;
		flex: none;
		font-family: var(--f-quran);
		color: var(--ink);
	}
	.txt {
		margin: 0;
		direction: rtl;
		text-align: justify;
		text-align-last: center;
		line-height: var(--lh);
		word-spacing: 0.02em;
	}
	.a {
		border-radius: 7px;
		cursor: pointer;
		-webkit-box-decoration-break: clone;
		box-decoration-break: clone;
		transition: background 0.25s;
	}
	/* ayat yang diketuk: emas lembut, tanpa garis tepi */
	.a.sel {
		background: var(--hl);
	}
	.a.flash {
		animation: flash 1.6s var(--ease);
	}
	@keyframes flash {
		0%,
		40% {
			background: var(--hl);
		}
		100% {
			background: transparent;
		}
	}
	/* penanda akhir ayat: medali bintang delapan, sama dengan pil nomor ayat di app */
	.end {
		position: relative;
		display: inline-grid;
		place-items: center;
		width: 1.2em;
		height: 1.2em;
		margin: 0 0.04em;
		vertical-align: 0.12em; /* garis dasar angka di dalam medali; tengah lingkaran jatuh di badan huruf */
		cursor: pointer;
	}
	.end :global(svg) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: none;
		stroke: var(--orn);
		stroke-width: 1.1;
		transition:
			fill 0.4s,
			stroke 0.4s;
	}
	.end b {
		position: relative;
		font-weight: 400;
		font-size: 0.58em;
		line-height: 1;
		color: var(--gold-ink);
		transform: translateY(0.06em);
	}
	/* dibaca hari ini: medali emas */
	.end.rd :global(svg) {
		fill: var(--gold-soft);
		stroke: var(--gold);
	}
	.end.bm::after {
		content: '';
		position: absolute;
		top: -0.12em;
		right: -0.1em;
		width: 0.32em;
		height: 0.32em;
		border-radius: 50%;
		background: var(--peach);
		box-shadow: 0 0 0 2px var(--leaf-in);
	}
	.end.fresh :global(svg) {
		animation: ripple 1s var(--ease);
	}
	@keyframes ripple {
		35% {
			transform: scale(1.35);
		}
	}
	.jz {
		display: inline-block;
		margin: 0 0.2em;
		padding: 1px 7px;
		border-radius: 99px;
		border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent);
		background: var(--gold-soft);
		direction: ltr;
		vertical-align: 0.25em;
		font-family: var(--f-body);
		font-size: 10px;
		font-weight: 800;
		line-height: 1.5;
		color: var(--gold-ink);
	}
	/* kepala surat: kartus lancip dan medali, sama dengan layar gulir */
	.sh {
		position: relative;
		height: 50px;
		display: grid;
		place-items: center;
		margin: 5px 0 1px;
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
		stroke-width: 1.1;
		vector-effect: non-scaling-stroke;
	}
	.cf .i {
		fill: var(--leaf-in);
		stroke: color-mix(in srgb, var(--navy) 22%, transparent);
		vector-effect: non-scaling-stroke;
	}
	.md {
		position: absolute;
		top: 50%;
		width: 24px;
		height: 24px;
		translate: 0 -50%;
		display: grid;
		place-items: center;
	}
	.md.l {
		left: 7%;
	}
	.md.r {
		right: 7%;
	}
	.md :global(svg) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: var(--leaf-in);
		stroke: color-mix(in srgb, var(--navy) 50%, transparent);
	}
	.md b {
		position: relative;
		font-family: var(--f-body);
		font-size: 8.5px;
		font-weight: 800;
		color: var(--navy);
	}
	.sx {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		max-width: 68%;
		min-width: 0;
	}
	.nm {
		font-family: var(--f-ar);
		font-weight: 400;
		font-size: 19px;
		line-height: 1;
		direction: rtl;
	}
	.shi {
		display: block;
		max-width: 100%;
		font-family: var(--f-body);
		font-size: 9.5px;
		line-height: 1.2;
		color: var(--ink2);
		text-align: center;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.shi b {
		font-weight: 800;
		color: var(--navy);
	}
	.bsm {
		margin: 0 0 2px;
		direction: rtl;
		text-align: center;
		line-height: 1.5;
	}
	/* nomor halaman duduk di garis bingkai bawah (titik tengahnya di garis, sejajar tombol keluar layar penuh),
	   tidak memakan baris; saat sesi berjalan jadi cincin target */
	.ft {
		position: absolute;
		left: 50%;
		bottom: -26px;
		z-index: 2;
		translate: -50% 0;
		padding: 0 10px;
	}
	.pno {
		position: relative;
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		margin-top: 4px;
	}
	.pno svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.st {
		fill: var(--leaf-in);
		stroke: var(--orn);
		stroke-width: 1;
	}
	.trk,
	.arc {
		fill: none;
		stroke-width: 2.2;
	}
	.trk {
		stroke: transparent;
	}
	.arc {
		stroke: var(--gold);
		stroke-linecap: round;
		transform: rotate(-90deg);
		transform-origin: center;
		transition: stroke-dasharray 0.6s var(--ease);
		opacity: 0;
	}
	.pno b {
		position: relative;
		font-size: 9.5px;
		font-weight: 800;
		color: var(--ink2);
	}
	.sess .st {
		stroke: transparent;
	}
	.sess .trk {
		stroke: var(--gold-soft);
	}
	.sess .arc {
		opacity: 1;
	}
	.sess .pno b {
		color: var(--gold-ink);
	}
	/* pita bookmark di tepi atas halaman */
	.rib {
		position: absolute;
		top: 0;
		left: 50%;
		z-index: 3;
		width: 14px;
		height: 34px;
		margin-left: -7px;
		background: var(--peach);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%);
		opacity: 0.9;
		animation: rib 0.4s var(--ease) both;
	}
	@keyframes rib {
		from {
			transform: translateY(-100%);
		}
	}
	.miss {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 0 20px;
		text-align: center;
		font-size: 13px;
		line-height: 1.55;
		color: var(--ink2);
	}
	.miss b {
		font-weight: 500;
		font-size: 20px;
		color: var(--ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.a.flash,
		.end.fresh :global(svg),
		.rib {
			animation: none;
		}
	}
</style>
