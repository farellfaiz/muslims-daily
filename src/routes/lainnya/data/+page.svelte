<script lang="ts">
	import { onMount } from 'svelte';
	import BackupCard from '#lib/components/BackupCard.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import SubPage from '#lib/components/SubPage.svelte';
	import UpdateCheck from '#lib/components/UpdateCheck.svelte';
	import { DEFAULT_ARABIC_FONT, fontByKey } from '#lib/arabicFont.ts';
	import { FONT_CACHE, formatSize, remainingBytes, SURAT_COUNT } from '#lib/offline.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { arabicFont } from '#lib/state/app.svelte.ts';
	import { offline } from '#lib/state/offline.svelte.ts';
	import { wipeUserData } from '#lib/state/reset.ts';

	// Ruang yang dipakai app di HP ini (semua cache dan data), dari perkiraan browser.
	let used = $state<number | null>(null);
	let fontSaved = $state(true);
	const font = $derived(fontByKey(arabicFont.value.key));
	const isDefaultFont = $derived(font.key === DEFAULT_ARABIC_FONT);

	async function measure() {
		await offline.count();
		try {
			used = (await navigator.storage?.estimate?.())?.usage ?? null;
		} catch {
			used = null;
		}
	}
	onMount(() => {
		measure();
	});
	// angka ruang terpakai ikut bergerak selama menyimpan dan setelah dihapus
	$effect(() => {
		void offline.quran;
		const id = setTimeout(measure, 400);
		return () => clearTimeout(id);
	});
	// font pilihan (selain bawaan) tersimpan saat pertama dipakai
	$effect(() => {
		const key = font.key;
		if (key === DEFAULT_ARABIC_FONT) return void (fontSaved = true);
		const part = key === 'noto' ? 'noto-naskh' : key;
		caches
			.open(FONT_CACHE)
			.then((c) => c.keys())
			.then((keys) => (fontSaved = keys.some((r) => r.url.includes(part))))
			.catch(() => (fontSaved = false));
	});

	const en = $derived(isEn());
	const all = $derived(offline.quran >= SURAT_COUNT);
	const quranSize = $derived(formatSize(__QURAN_BYTES__ - remainingBytes(offline.quran, __QURAN_BYTES__), en));
	const leftSize = $derived(formatSize(remainingBytes(offline.quran, __QURAN_BYTES__), en));
	const pct = $derived(offline.quran / SURAT_COUNT);

	let confirmDel = $state(false);
	const del = async () => {
		confirmDel = false;
		await offline.deleteQuran();
	};

	// Hapus semua data: konfirmasi lewat lembar bawah, lalu app dimuat ulang dari awal.
	let confirmWipe = $state(false);
	let wiping = $state(false);
	async function wipe() {
		wiping = true;
		await wipeUserData();
	}
</script>

<SubPage
	title="Data"
	sub={tr(
		'Semua data cuma tersimpan di HP ini. Cadangkan, cek yang tersimpan offline, atau mulai lagi dari awal.',
		'All your data lives only on this phone. Back it up, check what is saved offline, or start fresh.'
	)}
>
	<div class="label sec-h first">{tr('Cadangan', 'Backup')}</div>
	<p class="sec-s">
		{tr(
			'Simpan catatan salat, favorit, dan pengaturan ke file, lalu pulihkan di HP lain.',
			'Save your prayer log, favorites, and settings to a file, then restore them on another phone.'
		)}
	</p>
	<BackupCard />

	<div class="label sec-h">{tr('Penyimpanan offline', 'Offline storage')}</div>
	<p class="sec-s">{tr('Yang sudah tersimpan di HP, supaya tetap bisa dibuka tanpa internet.', 'What is saved on your phone, so it still opens without internet.')}</p>
	<section class="total">
		<div class="tl">{tr('Dipakai Muslims Daily di HP ini', 'Used by Muslims Daily on this phone')}</div>
		<div class="tv num">{used === null ? '–' : formatSize(used, en)}</div>
		<p class="tn">
			{offline.ready
				? tr('Jadwal, doa, dan dzikir siap dipakai tanpa internet.', 'Prayer times, duas, and dhikr work without internet.')
				: tr('Masih menyiapkan. Biarkan app terbuka sebentar.', 'Still getting ready. Keep the app open for a moment.')}
		</p>
	</section>

	<section class="card list">
		<div class="row">
			<span class="ico"><Icon name="device" size={19} /></span>
			<span class="grow">
				<span class="rt">{tr('Inti aplikasi', 'App essentials')}</span>
				<span class="rs">
					{offline.ready
						? tr('Jadwal, doa, dzikir, arti per kata', 'Prayer times, duas, dhikr, word meanings')
						: offline.waiting
							? tr('Menunggu internet', 'Waiting for internet')
							: tr(`Menyimpan · ${Math.round(offline.progress * 100)}%`, `Saving · ${Math.round(offline.progress * 100)}%`)}
				</span>
			</span>
			{#if offline.ready}<span class="ok"><Icon name="checkCircle" size={20} /></span>{/if}
		</div>

		<div class="row quran">
			<span class="ico"><Icon name="book" size={19} /></span>
			<span class="grow">
				<span class="rt">Al-Qur'an</span>
				<span class="rs">
					{all
						? tr(`Semua ${SURAT_COUNT} surat · ${quranSize}`, `All ${SURAT_COUNT} surahs · ${quranSize}`)
						: tr(`${offline.quran} dari ${SURAT_COUNT} surat · ${quranSize}`, `${offline.quran} of ${SURAT_COUNT} surahs · ${quranSize}`)}
				</span>
				{#if !all}<span class="bar" aria-hidden="true"><span style:width="{pct * 100}%"></span></span>{/if}
			</span>
			{#if all}
				<span class="ok"><Icon name="checkCircle" size={20} /></span>
			{:else}
				<span class="pct num">{Math.round(pct * 100)}%</span>
			{/if}
		</div>
		<div class="acts">
			{#if !all}
				<button class="save press" disabled={offline.saving || !offline.ready} onclick={() => offline.saveQuran()}>
					{#if !offline.saving && offline.ready}<Icon name="download" size={16} />{/if}
					<span>
						{offline.saving
							? offline.waiting
								? tr('Menunggu internet…', 'Waiting for internet…')
								: tr('Sedang menyimpan…', 'Saving…')
							: offline.ready
								? tr('Simpan semua', 'Save all')
								: tr('Tunggu inti aplikasi', 'Waiting for app essentials')}
					</span>
					{#if !offline.saving && offline.ready}<span class="sz num">{leftSize}</span>{/if}
				</button>
			{/if}
			{#if offline.quran > 0 && !offline.saving}
				<button class="del press" class:wide={all} aria-label={tr('Hapus surat tersimpan', 'Remove saved surahs')} onclick={() => (confirmDel = true)}>
					<Icon name="trash" size={17} />{#if all}<span>{tr('Hapus surat tersimpan', 'Remove saved surahs')}</span>{/if}
				</button>
			{/if}
		</div>

		<div class="row">
			<span class="ico ar" lang="ar" aria-hidden="true" style:font-family={font.family}>ب</span>
			<span class="grow">
				<span class="rt">{tr('Huruf Arab', 'Arabic font')}</span>
				<span class="rs">
					{font.name} · {isDefaultFont
						? tr('bawaan', 'default')
						: fontSaved
							? tr('tersimpan', 'saved')
							: tr('tersimpan saat dipakai', 'saved once it is used')}
				</span>
			</span>
			{#if fontSaved}<span class="ok"><Icon name="checkCircle" size={20} /></span>{/if}
		</div>
	</section>

	<p class="note">
		{offline.ready
			? tr(
					'Surat yang pernah dibuka otomatis tersimpan. Huruf Arab lain disimpan saat dipilih.',
					'Surahs you open are saved automatically. Other Arabic fonts are saved once you pick them.'
				)
			: tr("Al-Qur'an bisa disimpan setelah inti aplikasi selesai.", 'You can save the Quran once the app essentials are ready.')}
	</p>

	<div class="label upd-h">{tr('Update', 'Updates')}</div>
	<UpdateCheck card />

	<div class="label sec-h">{tr('Hapus data', 'Delete data')}</div>
	<button class="card wipe-row press" onclick={() => (confirmWipe = true)}>
		<span class="ico rose"><Icon name="trash" size={19} /></span>
		<span class="grow">
			<span class="rt">{tr('Hapus semua data', 'Delete all data')}</span>
			<span class="rs">{tr('Mulai lagi dari awal di HP ini', 'Start fresh on this phone')}</span>
		</span>
		<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
	</button>
</SubPage>

<Sheet bind:open={confirmWipe} title={tr('Hapus semua data?', 'Delete all data?')}>
	<p class="body">
		{tr(
			'Catatan salat dan ibadah, doa favorit, koleksi doa, ayat tersimpan, dan semua pengaturan di HP ini dihapus. Ini tidak bisa dibatalkan.',
			"Your prayer and worship logs, favorite duas, dua collections, saved verses, and all settings on this phone will be deleted. This can't be undone."
		)}
	</p>
	<p class="body more">
		{tr("Surat Al-Qur'an yang tersimpan untuk offline tetap ada. Simpan cadangan dulu kalau masih mau dipakai nanti.", 'Quran surahs saved for offline stay. Save a backup first if you want your data later.')}
	</p>
	<button class="btn danger press" disabled={wiping} onclick={wipe}>
		{wiping ? tr('Menghapus…', 'Deleting…') : tr('Hapus semua', 'Delete everything')}
	</button>
	<button class="btn ghost press" disabled={wiping} onclick={() => (confirmWipe = false)}>{tr('Batal', 'Cancel')}</button>
</Sheet>

<Sheet bind:open={confirmDel} title={tr('Hapus surat tersimpan?', 'Remove saved surahs?')}>
	<p class="body">
		{tr(
			`${offline.quran} surat (${quranSize}) dihapus dari HP. Surat diunduh lagi saat dibuka, jadi butuh internet.`,
			`${offline.quran} surahs (${quranSize}) will be removed from your phone. They download again when opened, so you will need internet.`
		)}
	</p>
	<button class="btn danger press" onclick={del}>{tr('Hapus', 'Remove')}</button>
	<button class="btn ghost press" onclick={() => (confirmDel = false)}>{tr('Batal', 'Cancel')}</button>
</Sheet>

<style>
	.total {
		padding: 16px 18px;
		border-radius: var(--r-md);
		background: var(--navy);
		color: var(--on-navy);
	}
	.tl {
		font-size: 12.5px;
		opacity: 0.85;
	}
	.tv {
		font-family: var(--f-disp);
		font-size: 32px;
		line-height: 1.2;
		margin-top: 2px;
	}
	.tn {
		font-size: 12.5px;
		opacity: 0.85;
		margin-top: 4px;
	}
	.list {
		margin-top: 14px;
		overflow: hidden;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px 14px 12px 16px;
		position: relative;
	}
	.row + .row::before,
	.acts + .row::before {
		content: '';
		position: absolute;
		top: 0;
		left: 66px;
		right: 0;
		border-top: 1px solid var(--line);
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
	.ico.ar {
		font-size: 22px;
		line-height: 1;
		padding-bottom: 4px;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.rt {
		display: block;
		font-size: 15px;
		font-weight: 600;
	}
	.rs {
		display: block;
		font-size: 12.5px;
		color: var(--ink2);
		margin-top: 1px;
	}
	.ok {
		color: var(--teal-ink);
		display: grid;
	}
	.bar {
		display: block;
		height: 5px;
		border-radius: 3px;
		background: var(--sunk);
		margin-top: 8px;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		min-width: 0;
		border-radius: inherit;
		background: var(--navy);
		transition: width 0.3s linear;
	}
	.pct {
		flex: none;
		align-self: flex-start;
		margin-top: 2px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink2);
	}
	.acts {
		display: flex;
		gap: 8px;
		padding: 2px 14px 14px 66px;
	}
	.acts:empty {
		display: none;
	}
	.save {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 40px;
		padding: 0 14px;
		border-radius: 12px;
		background: var(--navy);
		color: var(--on-navy);
		font-size: 13.5px;
		font-weight: 700;
	}
	.save .sz {
		padding: 2px 8px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--on-navy) 16%, transparent);
		font-size: 12px;
		font-weight: 600;
	}
	.save:disabled {
		background: var(--sunk);
		color: var(--ink2);
		font-weight: 600;
	}
	.del {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 0 13px;
		min-height: 40px;
		border-radius: 12px;
		border: 1px solid var(--line);
		color: var(--ink2);
		font-size: 13px;
		font-weight: 600;
	}
	.del.wide {
		flex: 1;
	}
	.upd-h {
		margin: 22px 4px 8px;
	}
	.sec-h {
		margin: 26px 4px 4px;
	}
	.sec-h.first {
		margin-top: 18px;
	}
	.sec-s {
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--ink2);
		margin: 0 4px 10px;
	}
	.wipe-row {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		text-align: left;
		padding: 12px 14px 12px 16px;
		margin-top: 8px;
		color: inherit;
	}
	.ico.rose {
		background: var(--rose-soft);
		color: var(--rose);
	}
	.go {
		display: inline-grid;
		color: var(--ink3);
	}
	.body.more {
		margin-top: 8px;
	}
	.btn:disabled {
		opacity: 0.6;
	}
	.note {
		font-size: 12.5px;
		line-height: 1.55;
		color: var(--ink2);
		margin: 12px 4px 0;
	}
	.body {
		font-size: 14px;
		line-height: 1.6;
		color: var(--ink2);
	}
	.btn {
		display: block;
		width: 100%;
		padding: 14px 0;
		border-radius: 16px;
		font-size: 15px;
		font-weight: 700;
		text-align: center;
	}
	.btn.danger {
		margin-top: 20px;
		background: var(--coral);
		color: #fff;
	}
	.btn.ghost {
		margin-top: 6px;
		color: var(--navy);
	}
</style>
