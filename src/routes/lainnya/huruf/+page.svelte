<script lang="ts">
	import SubPage from '#lib/components/SubPage.svelte';
	import fatihah from '../../../../static/data/quran/1.json';
	import { ARABIC_FONTS, fontByKey, type ArabicFontKey } from '#lib/arabicFont.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { arabicNum, quranText, type SuratData } from '#lib/quran.ts';
	import { arabicFont, reading } from '#lib/state/app.svelte.ts';

	// Pratinjau: Al-Fatihah ayat 1 sampai 4 (data Qur'an yang sama dengan halaman surat).
	const AYAT = (fatihah as SuratData).ayat.slice(0, 4).map((v) => quranText(v.w.map((w) => w[0]).join(' ')));
	const BASMALAH = AYAT[0];

	const current = $derived(fontByKey(arabicFont.value.key));
	const size = $derived(reading.value.size);
	const pick = (key: ArabicFontKey) => (arabicFont.value = { key });
	const resize = (d: number) => (reading.value = { ...reading.value, size: Math.min(46, Math.max(22, size + d)) });
</script>

<SubPage
	title={tr('Huruf Arab', 'Arabic font')}
	sub={tr(
		"Dipakai untuk ayat Al-Qur'an, doa, dan dzikir. Pilih yang paling nyaman dibaca.",
		'Used for Quran verses, duas, and dhikr. Pick the one that reads best for you.'
	)}
>
	<section class="card preview" aria-live="polite">
		<div class="ph">
			<div class="label">{tr('Pratinjau', 'Preview')} · {current.name}</div>
			<span class="fs">
				<button aria-label={tr('Perkecil huruf Arab', 'Smaller Arabic text')} onclick={() => resize(-3)}>A−</button>
				<button aria-label={tr('Perbesar huruf Arab', 'Larger Arabic text')} onclick={() => resize(3)} class="big">A+</button>
			</span>
		</div>
		<p class="ar pv" lang="ar" style:font-family={current.family} style:font-size="{size}px">
			{#each AYAT as a, i (i)}{a} <span class="end">﴿{arabicNum(i + 1)}﴾</span> {/each}
		</p>
		<div class="cap">QS. Al-Fatihah: <span class="num">1-4</span></div>
	</section>

	<section class="card group">
		<div class="label">{tr('Pilihan huruf', 'Fonts')}</div>
		<div class="opts">
			{#each ARABIC_FONTS as f (f.key)}
				<button class="opt" aria-pressed={current.key === f.key} onclick={() => pick(f.key)}>
					<span class="top">
						<span class="radio"></span>
						<span class="grow">
							<span class="v">{f.name}{f.key === 'amiri' ? ` · ${tr('bawaan', 'default')}` : ''}</span>
							<span class="sub">{isEn() ? f.noteEn : f.note}</span>
						</span>
					</span>
					<span class="sample" lang="ar" style:font-family={f.family}>{BASMALAH}</span>
				</button>
			{/each}
		</div>
		<p class="hint">
			{tr(
				'Huruf selain Amiri diunduh sekali saat pertama dipakai, setelah itu tetap tampil saat offline.',
				'Fonts other than Amiri are downloaded once the first time you use them, then they work offline too.'
			)}
		</p>
	</section>
</SubPage>

<style>
	.preview {
		padding: 16px 18px 14px;
		margin-bottom: 12px;
	}
	.ph {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.pv {
		margin: 10px 0 0;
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
	.fs {
		display: inline-flex;
		gap: 2px;
	}
	.fs button {
		width: 30px;
		height: 30px;
		border-radius: 10px;
		font-weight: 800;
		font-size: 12px;
		color: var(--ink2);
	}
	.fs .big {
		font-size: 14px;
	}
	.group {
		padding: 16px;
		margin-bottom: 12px;
	}
	.opts {
		display: grid;
		gap: 8px;
		margin-top: 10px;
	}
	.opt {
		display: block;
		width: 100%;
		padding: 12px;
		border-radius: 14px;
		text-align: left;
		border: 1px solid var(--line);
		transition: all 0.2s var(--ease);
	}
	.opt[aria-pressed='true'] {
		border-color: var(--navy);
		background: var(--navy-soft);
	}
	.top {
		display: flex;
		align-items: flex-start;
		gap: 12px;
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
	.radio {
		width: 18px;
		height: 18px;
		margin-top: 2px;
		border-radius: 50%;
		border: 1.6px solid var(--line-strong);
		flex: none;
		display: grid;
		place-items: center;
	}
	.opt[aria-pressed='true'] .radio {
		border-color: var(--navy);
	}
	.opt[aria-pressed='true'] .radio::after {
		content: '';
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--navy);
	}
	.sample {
		display: block;
		margin-top: 6px;
		direction: rtl;
		text-align: right;
		font-size: 24px;
		line-height: 2;
		color: var(--navy);
	}
	.hint {
		font-size: 12px;
		color: var(--ink3);
		margin: 12px 0 0;
		line-height: 1.5;
	}
</style>
