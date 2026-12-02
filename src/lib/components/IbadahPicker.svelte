<script lang="ts">
	import { untrack } from 'svelte';
	import Icon from './Icon.svelte';
	import { IBADAH, PUASA_TARGETS, SUNNAH, type IbadahKey, type IbadahPrefs, type PuasaKind, type SunnahKey } from '#lib/ibadah.ts';
	import { ibadahInfo, puasaName, sunnahInfo } from '#lib/ibadahMeta.ts';
	import { tr } from '#lib/i18n.svelte.ts';

	/**
	 * Pilih ibadah yang mau dicatat. Mengubah salinan pengaturan, lalu `onsave` dipanggil dengan hasilnya.
	 * Dipakai di halaman Tracker (pertama kali), lembar "Atur" di Tracker/Beranda, dan onboarding.
	 * Mode `embedded` (onboarding): tanpa tombol Simpan; tiap perubahan dikirim lewat `onchange`,
	 * dan yang memanggil yang menyimpan saat pengguna lanjut.
	 */
	let {
		prefs,
		onsave,
		cta,
		embedded = false,
		onchange
	}: { prefs: IbadahPrefs; onsave?: (p: IbadahPrefs) => void; cta?: string; embedded?: boolean; onchange?: (p: IbadahPrefs) => void } = $props();

	// salinan yang diedit; pengguna lama yang sudah mencatat salat langsung mendapat "Salat wajib" terpilih
	// (sengaja salinan awal saja: lembar dibuat ulang tiap dibuka)
	let draft = $state<IbadahPrefs>(untrack(() => ({ ...prefs, tracked: prefs.setup ? [...prefs.tracked] : ['wajib'], sunnah: [...prefs.sunnah], puasa: [...(prefs.puasa ?? [])] })));
	let warn = $state(false);

	const t = (id: string, en: string) => tr(id, en);
	/** Bentuk akhir yang disimpan: sunnah dan puasa yang dicentang tanpa pilihan diberi isian bawaan. */
	function finalize(d: IbadahPrefs): IbadahPrefs {
		const on = (k: IbadahKey) => d.tracked.includes(k);
		return {
			...d,
			sunnah: on('sunnah') && !d.sunnah.length ? ['dhuha'] : d.sunnah,
			puasa: on('puasa') && !d.puasa.length ? ['ramadan'] : d.puasa,
			setup: true
		};
	}
	const has = (k: IbadahKey) => draft.tracked.includes(k);
	function toggle(k: IbadahKey) {
		warn = false;
		draft.tracked = has(k) ? draft.tracked.filter((x) => x !== k) : IBADAH.filter((x) => x === k || draft.tracked.includes(x));
	}
	function togglePuasaTarget(k: PuasaKind) {
		draft.puasa = draft.puasa.includes(k) ? draft.puasa.filter((x) => x !== k) : PUASA_TARGETS.filter((x) => x === k || draft.puasa.includes(x));
	}
	// kapan tiap jenis puasa jatuh, sebagai keterangan kecil di ubinnya
	const puasaWhen = (k: PuasaKind) =>
		({
			ramadan: tr('Sebulan penuh', 'The whole month'),
			'senin-kamis': tr('Tiap Senin dan Kamis', 'Every Monday and Thursday'),
			'ayyamul-bidh': tr('13–15 tiap bulan Hijriah', '13th–15th of each Hijri month'),
			arafah: tr('9 Dzulhijjah', '9 Dhul Hijjah'),
			asyura: tr('9–10 Muharram', '9–10 Muharram'),
			qadha: tr('Mengganti puasa Ramadan', 'Making up Ramadan fasts'),
			lain: ''
		})[k];
	function toggleSunnah(k: SunnahKey) {
		draft.sunnah = draft.sunnah.includes(k) ? draft.sunnah.filter((x) => x !== k) : SUNNAH.filter((x) => x === k || draft.sunnah.includes(x));
	}
	const step = (d: number) => (draft.quranGoal = Math.max(0, Math.min(draft.quranUnit === 'ayat' ? 999 : 60, draft.quranGoal + d)));
	function setUnit(u: 'halaman' | 'ayat') {
		if (draft.quranUnit === u) return;
		draft.quranUnit = u;
		// target ikut wajar: 2 halaman kira-kira 30 ayat
		draft.quranGoal = u === 'ayat' ? Math.max(5, draft.quranGoal * 15) : Math.max(1, Math.round(draft.quranGoal / 15));
	}

	function save() {
		if (!draft.tracked.length) return void (warn = true);
		onsave?.(finalize(draft));
	}
	// Mode tertanam: kirim salinan tiap kali pilihan berubah
	$effect(() => {
		if (onchange) onchange(finalize($state.snapshot(draft)));
	});
</script>

<div class="picker">
	<!-- pesan pembuka: pintu lengkung siang (seperti ubin tema Terang) + teks -->
	<div class="calm">
		<svg class="cd" viewBox="0 0 40 48" aria-hidden="true">
			<defs>
				<linearGradient id="calm-sky" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#a9cbea" />
					<stop offset="1" stop-color="#e3eef8" />
				</linearGradient>
				<clipPath id="calm-arch"><path d="M3 48V21C3 11 11 5 20 1C29 5 37 11 37 21V48Z" /></clipPath>
			</defs>
			<g clip-path="url(#calm-arch)">
				<rect width="40" height="48" fill="url(#calm-sky)" />
				<circle cx="24" cy="23" r="5" fill="#eda07d" />
				<circle cx="24" cy="23" r="9" fill="#eda07d" opacity=".18" />
				<path d="M0 48V38C10 32 26 31 40 36V48Z" fill="#fdf3ea" />
			</g>
			<path d="M3 48V21C3 11 11 5 20 1C29 5 37 11 37 21V48" fill="none" stroke="#33506f" stroke-width="2.4" stroke-linejoin="round" />
		</svg>
		<p>
			<span class="th"><span class="tip">Tips</span><b>{tr('Mulai perlahan', 'Start slowly')}</b></span>
			{tr('Ibadah lain bisa ditambahkan kapan saja lewat tombol Atur.', 'You can add more anytime from the Edit button.')}
		</p>
	</div>

	{#each IBADAH as k (k)}
		{@const info = ibadahInfo(k, t)}
		{@const on = has(k)}
		<div class="item t-{info.tone}" class:on>
			<button class="main press" aria-pressed={on} onclick={() => toggle(k)}>
				<span class="door"><Icon name={info.icon} size={21} /></span>
				<span class="grow">
					<span class="n">{info.name}</span>
					<span class="d">{info.note}</span>
				</span>
				<span class="tick" aria-hidden="true"><Icon name="check" size={13} stroke={3} /></span>
			</button>

			{#if on && k === 'sunnah'}
				<!-- empat pintu lengkung kecil: terisi = dicatat -->
				<div class="more" role="group" aria-label={tr('Salat sunnah yang dicatat', 'Sunnah prayers to log')}>
					<div class="doors">
						{#each SUNNAH as s (s)}
							{@const si = sunnahInfo(s, t)}
							<button class="sd press" aria-pressed={draft.sunnah.includes(s)} onclick={() => toggleSunnah(s)}>
								<span class="sdoor"><Icon name={si.icon} size={19} /></span>
								<span class="sl">{si.name}</span>
							</button>
						{/each}
					</div>
				</div>
			{/if}

			{#if on && k === 'puasa'}
				<div class="more" role="group" aria-label={tr('Jenis puasa yang dijaga', 'Fasts to keep')}>
					<div class="pks">
						{#each PUASA_TARGETS as pk (pk)}
							{@const sel = draft.puasa.includes(pk)}
							<button class="pk press" aria-pressed={sel} onclick={() => togglePuasaTarget(pk)}>
								<span class="pkc" aria-hidden="true"><Icon name="moon" size={14} stroke={2} /></span>
								<span class="pkt">
									<span class="pkn">{puasaName(pk, t)}</span>
									<span class="pkw">{puasaWhen(pk)}</span>
								</span>
							</button>
						{/each}
					</div>
				</div>
			{/if}

			{#if on && k === 'quran'}
				{@const ayat = draft.quranUnit === 'ayat'}
				{@const days = draft.quranGoal ? Math.ceil((ayat ? 6236 : 604) / draft.quranGoal) : 0}
				<div class="more">
					<div class="line">
						<span class="ml">{tr('Satuan', 'Unit')}</span>
						<div class="seg" role="group" aria-label={tr("Satuan bacaan Al-Qur'an", 'Quran reading unit')}>
							<button aria-pressed={!ayat} onclick={() => setUnit('halaman')}>{tr('Halaman', 'Pages')}</button>
							<button aria-pressed={ayat} onclick={() => setUnit('ayat')}>{tr('Ayat', 'Verses')}</button>
						</div>
					</div>
					<div class="line">
						<span class="ml">{tr('Target per hari', 'Daily goal')}</span>
						<div class="step">
							<button class="press" aria-label={tr('Kurangi target', 'Lower the goal')} onclick={() => step(ayat ? -5 : -1)}><Icon name="minus" size={15} /></button>
							<span class="sv"><b class="num">{draft.quranGoal || '-'}</b> {ayat ? tr('ayat', 'verses') : tr('halaman', 'pages')}</span>
							<button class="press" aria-label={tr('Tambah target', 'Raise the goal')} onclick={() => step(ayat ? 5 : 1)}><Icon name="plus" size={15} /></button>
						</div>
					</div>
					<!-- wadah sendiri: perkiraan khatam (angka rata kanan) lalu info pencatatan otomatis -->
					<div class="notes">
						{#if days}
							<div class="kh">
								<span class="khi"><Icon name="book" size={17} /></span>
								<span class="kht">
									<span class="khl">{tr('Khatam sekitar', 'Finish in about')}</span>
									<span class="khs">{tr('dengan target ini', 'at this pace')}</span>
								</span>
								<span class="khv"><b class="num">{days}</b> {tr('hari', 'days')}</span>
							</div>
						{/if}
						<div class="auto"><Icon name="check" size={13} stroke={2.6} />{tr('Bacaan di aplikasi tercatat otomatis.', 'Reading in the app is logged automatically.')}</div>
					</div>
				</div>
			{/if}
		</div>
	{/each}

	{#if !embedded}
		{#if warn}<p class="warn" role="alert">{tr('Pilih minimal satu ibadah dulu.', 'Pick at least one first.')}</p>{/if}
		<button class="save press" onclick={save}>
			{cta ?? tr('Simpan', 'Save')}{#if draft.tracked.length}<span class="cnt num">{draft.tracked.length}</span>{/if}
		</button>
	{/if}
</div>

<style>
	.picker {
		display: grid;
		gap: 8px;
	}
	.item {
		--tint: var(--navy-soft);
		--ink-t: var(--navy);
		position: relative;
		isolation: isolate;
		border-radius: var(--r-md);
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		overflow: hidden;
		transition:
			border-color 0.25s var(--ease),
			box-shadow 0.25s var(--ease);
	}
	.t-coral {
		--tint: var(--coral-soft);
		--ink-t: var(--coral-ink);
	}
	.t-plum {
		--tint: var(--plum-soft);
		--ink-t: var(--plum-ink);
	}
	.t-gold {
		--tint: var(--gold-soft);
		--ink-t: var(--gold-ink);
	}
	.t-teal {
		--tint: var(--teal-soft);
		--ink-t: var(--teal-ink);
	}
	.item.on {
		border-color: var(--ink-t);
		box-shadow:
			0 0 0 1px var(--ink-t),
			var(--shadow);
	}
	/* saat dipilih, warna ibadahnya memudar dari kiri atas ke seluruh kartu, tanpa sambungan */
	.item::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: linear-gradient(160deg, var(--tint) 0%, var(--card) 72%);
		opacity: 0;
		transition: opacity 0.4s var(--ease);
	}
	.item.on::before {
		opacity: 1;
	}
	.main {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		padding: 10px 14px 10px 10px;
		text-align: left;
		color: var(--ink);
		border-radius: inherit;
	}
	.main:focus {
		outline: none;
	}
	.main:focus-visible {
		outline: 2px solid var(--ink-t);
		outline-offset: -3px;
	}
	/* pintu lengkung seperti ubin menu Beranda */
	.door {
		position: relative;
		width: 46px;
		height: 52px;
		flex: none;
		display: grid;
		place-items: center;
		padding-top: 6px;
		border-radius: 999px 999px 12px 12px;
		background: linear-gradient(180deg, var(--card) -30%, var(--tint) 85%);
		border: 1px solid var(--line);
		color: var(--ink-t);
		transition: transform 0.3s var(--ease);
	}
	.door::after {
		content: '';
		position: absolute;
		inset: 4px;
		border-radius: inherit;
		border: 1px solid currentColor;
		opacity: 0.16;
	}
	.on .door {
		transform: translateY(-1px);
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.n {
		display: block;
		font-weight: 700;
		font-size: 15px;
	}
	.d {
		display: block;
		margin-top: 2px;
		font-size: 12.5px;
		color: var(--ink2);
	}
	.tick {
		width: 24px;
		height: 24px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 1.6px solid var(--line-strong);
		color: transparent;
		transition: all 0.25s var(--ease);
	}
	.on .tick {
		border-color: var(--ink-t);
		background: var(--ink-t);
		color: var(--card);
	}
	/* pengaturan di bawah nama ibadah, lebar penuh dengan jarak yang sama di kiri dan kanan */
	.more {
		padding: 4px 16px 16px;
		animation: open 0.3s var(--ease);
	}
	@keyframes open {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	/* salat sunnah: pintu lengkung berasio tetap seperti ubin menu Beranda, nama di bawahnya */
	.doors {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}
	.sd {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
		padding: 0;
		color: var(--ink3);
	}
	.sdoor {
		position: relative;
		width: 100%;
		max-width: 60px;
		aspect-ratio: 1 / 1.12;
		display: grid;
		place-items: center;
		padding-top: 6px;
		border-radius: 999px 999px 14px 14px;
		background: var(--card);
		border: 1px solid var(--line-strong);
		transition:
			background 0.25s var(--ease),
			border-color 0.25s var(--ease),
			color 0.25s var(--ease),
			transform 0.25s var(--ease);
	}
	.sdoor::after {
		content: '';
		position: absolute;
		inset: 4px;
		border-radius: inherit;
		border: 1px solid currentColor;
		opacity: 0.14;
	}
	.sl {
		font-size: 12px;
		font-weight: 700;
		color: var(--ink2);
	}
	.sd[aria-pressed='true'] {
		color: var(--ink-t);
	}
	.sd[aria-pressed='true'] .sdoor {
		background: linear-gradient(180deg, var(--card) -30%, var(--tint) 85%);
		border-color: var(--ink-t);
		transform: translateY(-1px);
	}
	.sd[aria-pressed='true'] .sl {
		color: var(--ink);
	}
	.sd:focus,
	.seg button:focus,
	.step button:focus {
		outline: none;
	}
	.sd:focus-visible .sdoor,
	.seg button:focus-visible,
	.step button:focus-visible {
		outline: 2px solid var(--ink-t);
		outline-offset: 2px;
	}
	/* jenis puasa: ubin dua kolom setinggi sama; bulan sabit terisi = dijaga */
	.pks {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-auto-rows: 1fr;
		gap: 8px;
	}
	.pk {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px 10px 10px;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line);
		text-align: left;
		transition:
			background 0.25s var(--ease),
			border-color 0.25s var(--ease),
			box-shadow 0.25s var(--ease);
	}
	.pk:focus {
		outline: none;
	}
	.pk:focus-visible {
		outline: 2px solid var(--ink-t);
		outline-offset: 2px;
	}
	@media (hover: hover) {
		.pk:not([aria-pressed='true']):hover {
			border-color: var(--line-strong);
		}
	}
	.pk[aria-pressed='true'] {
		background: linear-gradient(135deg, var(--tint), color-mix(in srgb, var(--tint) 35%, var(--card)));
		border-color: color-mix(in srgb, var(--ink-t) 55%, transparent);
		box-shadow: var(--shadow);
	}
	.pkc {
		width: 30px;
		height: 30px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--sunk);
		color: var(--ink3);
		transition:
			background 0.25s var(--ease),
			color 0.25s var(--ease),
			transform 0.3s var(--ease);
	}
	.pk[aria-pressed='true'] .pkc {
		background: var(--ink-t);
		color: var(--card);
		transform: rotate(-12deg);
	}
	.pkt {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 2px;
	}
	.pkn {
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink);
	}
	.pkw {
		font-size: 11.5px;
		line-height: 1.35;
		color: var(--ink3);
	}
	.pk[aria-pressed='true'] .pkw {
		color: var(--ink2);
	}
	/* Al-Qur'an: dua kontrol sama tinggi dan sama lebar, rata kanan */
	.line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 52px;
	}
	.line + .line {
		border-top: 1px solid var(--line);
	}
	.ml {
		font-size: 13px;
		font-weight: 600;
		color: var(--ink2);
	}
	.seg,
	.step {
		width: 172px;
		height: 38px;
		flex: none;
		display: flex;
		align-items: center;
		padding: 3px;
		border-radius: 12px;
		background: var(--sunk);
	}
	.seg button {
		flex: 1;
		height: 100%;
		border-radius: 9px;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--ink2);
		transition: all 0.2s var(--ease);
	}
	.seg button[aria-pressed='true'] {
		background: var(--card);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	/* stepper: tombol di kedua ujung, angka di tengah */
	.step {
		justify-content: space-between;
	}
	.step button {
		width: 32px;
		height: 32px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 9px;
		background: var(--card);
		color: var(--ink-t);
		box-shadow: var(--shadow);
	}
	.sv {
		flex: 1;
		text-align: center;
		font-size: 12.5px;
		font-weight: 600;
		color: var(--ink2);
	}
	.sv b {
		font-family: var(--f-disp);
		font-size: 17px;
		font-weight: 500;
		color: var(--ink);
	}
	/* keterangan Al-Qur'an: satu wadah selebar penuh */
	.notes {
		margin-top: 12px;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		overflow: hidden;
	}
	.kh {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 14px;
	}
	.khi {
		width: 38px;
		height: 38px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 12px;
		background: var(--tint);
		color: var(--ink-t);
	}
	.kht {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 1px;
	}
	.khl {
		font-size: 13px;
		font-weight: 700;
		color: var(--ink);
	}
	.khs {
		font-size: 12px;
		color: var(--ink3);
	}
	.khv {
		flex: none;
		display: inline-flex;
		align-items: baseline;
		gap: 4px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-t);
	}
	.khv b {
		font-family: var(--f-disp);
		font-size: 28px;
		font-weight: 500;
		line-height: 1;
	}
	.auto {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 9px 14px;
		border-top: 1px solid var(--line);
		background: var(--paper);
		font-size: 12px;
		font-weight: 600;
		color: var(--ink2);
	}
	.auto :global(svg) {
		color: var(--ink-t);
		flex: none;
	}
	/* kartu pembuka: pintu lengkung utuh di kiri, sejajar tengah dengan teks, dengan cahaya matahari di belakangnya */
	.calm {
		position: relative;
		display: flex;
		align-items: center;
		gap: 16px;
		margin-bottom: 4px;
		padding: 14px 16px 14px 18px;
		border-radius: var(--r-md);
		background:
			radial-gradient(circle at 42px 50%, rgb(237 160 125 / 0.22), transparent 64px),
			linear-gradient(120deg, color-mix(in srgb, var(--sky) 55%, var(--card)) 0%, var(--paper) 68%);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		overflow: hidden;
	}
	.cd {
		width: 44px;
		height: 53px;
		flex: none;
		filter: drop-shadow(0 3px 6px rgb(34 56 79 / 0.14));
	}
	.calm p {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
		color: var(--ink2);
	}
	.th {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 3px;
	}
	/* badge Tips */
	.tip {
		display: inline-flex;
		align-items: center;
		height: 20px;
		padding: 0 8px;
		border-radius: 999px;
		background: var(--navy);
		color: var(--on-navy);
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.calm b {
		display: block;
		font-family: var(--f-disp);
		font-size: 17.5px;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--ink);
	}
	.warn {
		margin: 0;
		text-align: center;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--rose);
	}
	.save {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 50px;
		margin-top: 4px;
		border-radius: 16px;
		background: var(--navy);
		color: var(--on-navy);
		font-weight: 800;
		font-size: 15px;
	}
	.cnt {
		min-width: 22px;
		height: 22px;
		padding: 0 6px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: var(--peach-sun);
		color: #4a2414;
		font-size: 12px;
	}
</style>
