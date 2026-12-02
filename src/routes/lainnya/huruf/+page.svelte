<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import SubPage from '#lib/components/SubPage.svelte';
	import fatihah from '../../../../static/data/quran/1.json';
	import { ARABIC_FONTS, DEFAULT_ARABIC_FONT, fontByKey, type ArabicFontKey } from '#lib/arabicFont.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { arabicNum, quranText, type SuratData } from '#lib/quran.ts';
	import { AR_SIZE, arabicFont, clampArSize, reading } from '#lib/state/app.svelte.ts';

	// Pratinjau: Al-Fatihah ayat 1 sampai 4 (data Qur'an yang sama dengan halaman surat).
	const AYAT = (fatihah as SuratData).ayat.slice(0, 4).map((v) => quranText(v.w.map((w) => w[0]).join(' ')));
	const BASMALAH = AYAT[0];

	const current = $derived(fontByKey(arabicFont.value.key));
	const size = $derived(reading.value.size);
	const pick = (key: ArabicFontKey) => (arabicFont.value = { ...arabicFont.value, key });
	const open = $derived(arabicFont.value.preview);
	const togglePreview = () => (arabicFont.value = { ...arabicFont.value, preview: !open });
	const setSize = (n: number) => (reading.value = { ...reading.value, size: clampArSize(n) });
	const pct = $derived(Math.round((size / AR_SIZE.def) * 100));
	// posisi isian slider (0 sampai 100%) untuk latar jalurnya
	const fill = $derived(((size - AR_SIZE.min) / (AR_SIZE.max - AR_SIZE.min)) * 100);
</script>

<SubPage
	title={tr('Huruf Arab', 'Arabic font')}
	sub={tr(
		"Dipakai untuk ayat Al-Qur'an, doa, dan dzikir. Pilih yang paling nyaman dibaca.",
		'Used for Quran verses, duas, and dhikr. Pick the one that reads best for you.'
	)}
>
	<!-- Ukuran huruf Arab untuk seluruh aplikasi: sama dengan tombol A−/A+ di layar baca. -->
	<section class="card size">
		<div class="sh">
			<div class="label">{tr('Ukuran huruf', 'Text size')}</div>
			<span class="pct num">{pct}%</span>
		</div>
		<p class="ar demo" lang="ar" style:font-family={current.family} style:font-size="{size}px">{BASMALAH}</p>
		<div class="sl">
			<button class="step" aria-label={tr('Perkecil huruf Arab', 'Smaller Arabic text')} disabled={size <= AR_SIZE.min} onclick={() => setSize(size - AR_SIZE.step)}
				><span class="a sm" lang="ar">ب</span></button
			>
			<input
				type="range"
				min={AR_SIZE.min}
				max={AR_SIZE.max}
				step="1"
				value={size}
				style:--fill="{fill}%"
				aria-label={tr('Ukuran huruf Arab', 'Arabic text size')}
				aria-valuetext="{pct}%"
				oninput={(e) => setSize(+e.currentTarget.value)}
			/>
			<button class="step" aria-label={tr('Perbesar huruf Arab', 'Larger Arabic text')} disabled={size >= AR_SIZE.max} onclick={() => setSize(size + AR_SIZE.step)}
				><span class="a lg" lang="ar">ب</span></button
			>
		</div>
		<div class="sf">
			<p class="hint0">
				{tr("Berlaku untuk ayat Al-Qur'an, doa, dzikir, dan kartu di Beranda.", 'Applies to Quran verses, duas, dhikr, and the Home cards.')}
			</p>
			{#if size !== AR_SIZE.def}
				<button class="reset press" onclick={() => setSize(AR_SIZE.def)}>{tr('Bawaan', 'Default')}</button>
			{/if}
		</div>
	</section>

	<section class="card preview" class:open>
		<div class="ph">
			<button class="pt" aria-expanded={open} aria-controls="font-preview" onclick={togglePreview}>
				<span class="label">{tr('Pratinjau', 'Preview')} · {current.name}</span>
				<span class="chev" aria-hidden="true"><Icon name="chevron" size={15} stroke={2.4} /></span>
			</button>
		</div>
		<!-- Dilipat dengan grid-template-rows supaya buka/tutupnya beranimasi tanpa mengukur tinggi. -->
		<div class="pb" id="font-preview" inert={!open} aria-live="polite">
			<div>
				<p class="ar pv" lang="ar" style:font-family={current.family} style:font-size="{size}px">
					{#each AYAT as a, i (i)}{a} <span class="end">﴿{arabicNum(i + 1)}﴾</span> {/each}
				</p>
				<div class="cap">QS. Al-Fatihah: <span class="num">1-4</span></div>
			</div>
		</div>
	</section>

	<div class="sec-h"><h2>{tr('Pilihan huruf', 'Fonts')}</h2></div>
	<div class="opts" role="radiogroup" aria-label={tr('Pilihan huruf Arab', 'Arabic font choices')}>
		{#each ARABIC_FONTS as f (f.key)}
			{@const on = current.key === f.key}
			<button class="card opt press" role="radio" aria-checked={on} onclick={() => pick(f.key)}>
				<span class="spec" lang="ar" style:font-family={f.family}>{BASMALAH}</span>
				<span class="info">
					<span class="grow">
						<span class="v"
							>{f.name}{#if f.key === DEFAULT_ARABIC_FONT}<span class="chip">{tr('Bawaan', 'Default')}</span>{/if}</span
						>
						<span class="sub">{isEn() ? f.noteEn : f.note}</span>
					</span>
					<span class="tick" aria-hidden="true"><Icon name="check" size={14} stroke={2.6} /></span>
				</span>
			</button>
		{/each}
	</div>
	<p class="hint">
		{tr(
			'Huruf selain Scheherazade New diunduh sekali saat pertama dipakai, setelah itu tetap tampil saat offline.',
			'Fonts other than Scheherazade New are downloaded once the first time you use them, then they work offline too.'
		)}
	</p>
</SubPage>

<style>
	.size {
		padding: 14px 16px 14px;
		margin-bottom: 12px;
	}
	.sh {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.pct {
		padding: 2px 9px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
		font-size: 12px;
		font-weight: 800;
	}
	/* contoh langsung: tinggi tetap supaya slider tidak ikut bergeser saat huruf membesar */
	.demo {
		height: 92px;
		margin: 6px 0 4px;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		line-height: 1.6;
		white-space: nowrap;
		overflow: hidden;
		color: var(--navy);
		transition: font-size 0.15s var(--ease);
	}
	.sl {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.step {
		width: 38px;
		height: 38px;
		flex: none;
		display: grid;
		place-items: center;
		border-radius: 12px;
		background: var(--sunk);
		color: var(--navy);
		transition: opacity 0.2s var(--ease);
	}
	.step:disabled {
		opacity: 0.4;
	}
	.a {
		font-family: var(--f-ar);
		line-height: 1;
	}
	.a.sm {
		font-size: 16px;
	}
	.a.lg {
		font-size: 26px;
	}
	input[type='range'] {
		flex: 1;
		min-width: 0;
		height: 28px;
		margin: 0;
		background: transparent;
		appearance: none;
		-webkit-appearance: none;
		cursor: pointer;
	}
	input[type='range']::-webkit-slider-runnable-track {
		height: 6px;
		border-radius: 999px;
		background: linear-gradient(to right, var(--navy) var(--fill), var(--line-strong) var(--fill));
	}
	input[type='range']::-moz-range-track {
		height: 6px;
		border-radius: 999px;
		background: linear-gradient(to right, var(--navy) var(--fill), var(--line-strong) var(--fill));
	}
	input[type='range']::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: 22px;
		height: 22px;
		margin-top: -8px;
		border-radius: 50%;
		background: var(--card);
		border: 2px solid var(--navy);
		box-shadow: var(--shadow);
	}
	input[type='range']::-moz-range-thumb {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--card);
		border: 2px solid var(--navy);
		box-shadow: var(--shadow);
	}
	input[type='range']:focus-visible {
		outline: 2px solid var(--navy);
		outline-offset: 4px;
		border-radius: 999px;
	}
	.sf {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-top: 10px;
	}
	.hint0 {
		flex: 1;
		margin: 0;
		font-size: 12px;
		line-height: 1.5;
		color: var(--ink3);
	}
	.reset {
		flex: none;
		height: 28px;
		padding: 0 11px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 700;
		color: var(--navy);
		background: var(--navy-soft);
	}
	.preview {
		padding: 6px 18px;
		margin-bottom: 12px;
	}
	.ph {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		min-height: 42px;
	}
	.pt {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 0;
		text-align: left;
		color: var(--ink2);
	}
	.pt .label {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* chevron: ke bawah saat terlipat, ke atas saat terbuka */
	.chev {
		display: inline-flex;
		color: var(--ink3);
		transform: rotate(90deg);
		transition: transform 0.28s var(--ease);
	}
	.open .chev {
		transform: rotate(-90deg);
	}
	.pb {
		display: grid;
		grid-template-rows: 0fr;
		opacity: 0;
		transition:
			grid-template-rows 0.3s var(--ease),
			opacity 0.2s var(--ease);
	}
	.open .pb {
		grid-template-rows: 1fr;
		opacity: 1;
	}
	.pb > div {
		min-height: 0;
		overflow: hidden;
	}
	.open .pb > div {
		padding-bottom: 10px;
	}
	.pv {
		margin: 2px 0 0;
		line-height: 2.3;
		transition: font-size 0.2s var(--ease);
	}
	.end {
		color: var(--peach-ink);
		white-space: nowrap;
	}
	.cap {
		margin-top: 4px;
		font-size: 11.5px;
		color: var(--ink3);
		text-align: right;
	}
	.opts {
		display: grid;
		gap: 10px;
	}
	.opt {
		display: block;
		width: 100%;
		padding: 6px;
		text-align: left;
		color: inherit;
		transition:
			border-color 0.25s var(--ease),
			box-shadow 0.25s var(--ease),
			transform 0.18s var(--ease);
	}
	.opt[aria-checked='true'] {
		border-color: var(--navy);
		box-shadow:
			0 0 0 1px var(--navy),
			var(--shadow);
	}
	/* panel contoh huruf: latar krem dengan pola bintang tipis, berubah biru lembut saat dipilih */
	.spec {
		position: relative;
		display: block;
		padding: 14px 16px 10px;
		border-radius: calc(var(--r-md) - 6px);
		background:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Cg fill='none' stroke='%2333506F' stroke-opacity='.07' stroke-linejoin='round'%3E%3Crect x='12' y='12' width='16' height='16' rx='3'/%3E%3Crect x='12' y='12' width='16' height='16' rx='3' transform='rotate(45 20 20)'/%3E%3C/g%3E%3C/svg%3E")
				0 0 / 40px 40px,
			var(--sunk);
		direction: rtl;
		text-align: center;
		font-size: 30px;
		line-height: 1.9;
		color: var(--navy);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: clip;
		transition: background-color 0.25s var(--ease);
	}
	.opt[aria-checked='true'] .spec {
		background-color: var(--navy-soft);
	}
	.info {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 10px 8px;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.v {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 700;
		font-size: 15px;
		color: var(--ink);
	}
	.chip {
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--peach-soft);
		color: var(--peach-ink);
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.sub {
		display: block;
		font-size: 12.5px;
		color: var(--ink2);
		margin-top: 3px;
		line-height: 1.5;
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
	.opt[aria-checked='true'] .tick {
		border-color: var(--navy);
		background: var(--navy);
		color: var(--on-navy);
		transform: scale(1.05);
	}
	.hint {
		font-size: 12px;
		color: var(--ink3);
		margin: 12px 4px 0;
		line-height: 1.5;
		text-align: center;
	}
</style>
