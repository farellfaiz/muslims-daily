<script lang="ts">
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { reveal } from '#lib/scroll.ts';
	import data from '#lib/screens.json';
	import '@fontsource/scheherazade-new/arabic-400.css';
	import Icon from './Icon.svelte';
	import Phone, { type Shot } from './Phone.svelte';

	const shot = (id: string) => data.screens.find((s) => s.id === id) as Shot;

	const SHOWCASE = $derived([
		{
			shot: shot('tracker-bulan'),
			title: tr('Kalender bulanan', 'Monthly calendar'),
			text: tr(
				'Sebulan penuh dalam satu layar. Tepi tiap tanggal menunjukkan progres salat wajib, titiknya untuk ibadah lain.',
				'A full month on one screen. The edge of each date shows your obligatory prayers, the dots show everything else.'
			)
		},
		{
			shot: shot('tracker-puasa'),
			title: tr('Puasa sunnah', 'Sunnah fasting'),
			text: tr(
				'Pilih puasa yang mau dijaga, misalnya Senin-Kamis atau Ayyamul bidh. Kalender Hijriah menandai harinya.',
				'Pick the fasts you want to keep, like Monday-Thursday or Ayyamul bidh. The Hijri calendar marks the days.'
			)
		},
		{
			shot: shot('tracker-sedekah'),
			title: tr('Catatan sedekah', 'Charity log'),
			text: tr(
				'Cukup tandai sudah, nominalnya opsional. Totalnya terkumpul per bulan, cuma kamu yang bisa lihat.',
				'Just mark it done, the amount is optional. Totals add up per month, and only you can see them.'
			)
		},
		{
			shot: shot('kiblat'),
			title: tr('Kompas kiblat', 'Qibla compass'),
			text: tr(
				'Kompasnya ikut berputar saat HP digerakkan. Begitu pas menghadap kiblat, layarnya menyala dan HP bergetar.',
				"The compass turns as you move your phone. Once you're facing the qibla, the screen lights up and your phone vibrates."
			)
		},
		{
			shot: shot('lainnya'),
			title: tr('Lokasi se-Indonesia', 'All of Indonesia'),
			text: tr(
				'Pilih dari 508 kabupaten dan kota, lengkap dengan lambang daerahnya. Atau pakai GPS.',
				'Pick from 508 regencies and cities, each with its coat of arms. Or just use GPS.'
			)
		},
		{
			shot: shot('doa-kategori'),
			title: tr('Doa per kategori', 'Duas by category'),
			text: tr(
				'19 kategori, dari doa sehari-hari sampai doa para nabi. Simpan ke favorit atau koleksi sendiri.',
				'19 categories, from everyday duas to the duas of the prophets. Save them to favorites or your own collection.'
			)
		}
	]);
	const METHODS = ['Kemenag RI', 'MUIS Singapura', 'Muslim World League', 'Umm al-Qura'];
</script>

<section class="sec more" aria-labelledby="more-h" data-stop>
	<div class="wrap">
		<div class="sec-head rv" use:reveal>
			<h2 class="h2" id="more-h">{tr('Fitur lainnya', 'More features')}</h2>
		</div>

		<div class="grid">
			{#each SHOWCASE as c, i (c.shot.id)}
				<article class="card show rv" use:reveal style:--d="{i * 90}ms">
					<h3>{c.title}</h3>
					<p>{c.text}</p>
					<div class="peek">
						<Phone shots={[c.shot]} />
					</div>
				</article>
			{/each}

			<!-- Kartu kecil: tiap fitur punya ilustrasi mini di atas, supaya terbaca sebelum teksnya dibaca. -->
			<article class="card small rv" use:reveal>
				<div class="viz stack" aria-hidden="true">
					<div class="trow"><span>Subuh</span><b class="num">04.03</b><span class="pill">+2 {tr('menit', 'min')}</span></div>
					<div class="trow"><span>Maghrib</span><b class="num">17.49</b><span class="pill">−1 {tr('menit', 'min')}</span></div>
					<ul class="chips">
						{#each METHODS as m (m)}<li>{m}</li>{/each}
					</ul>
				</div>
				<h3>{tr('4 metode perhitungan', '4 calculation methods')}</h3>
				<p>{tr("Bawaannya Kemenag RI, Ashar bisa Syafi'i atau Hanafi. Tiap waktu bisa digeser per menit.", "Kemenag RI by default, with Shafi'i or Hanafi Asr. Each time can be shifted by the minute.")}</p>
			</article>
			<article class="card small rv" use:reveal style:--d="90ms">
				<div class="viz stack" aria-hidden="true">
					<span class="pill big"><Icon name="wifiOff" size={15} /> {tr('Tanpa sinyal', 'No signal')}</span>
					<div class="trow wide"><span>{tr('Menuju Ashar', 'Until Asr')}</span><b class="num">01:12:40</b></div>
				</div>
				<h3>{tr('Bisa offline', 'Works offline')}</h3>
				<p>{tr('Jadwal dihitung di HP, jadi tetap jalan tanpa internet.', 'Prayer times are calculated on your phone, so they keep working without internet.')}</p>
			</article>
			<article class="card small rv" use:reveal style:--d="180ms">
				<div class="viz stack" aria-hidden="true">
					<p class="stat disp num">&lt;100 KB</p>
					<div class="meter"><span></span></div>
					<div class="meter-l"><span>{tr('JavaScript per halaman', 'JavaScript per page')}</span><span>gzip</span></div>
				</div>
				<h3>{tr('Ringan', 'Lightweight')}</h3>
				<p>{tr('Kebuka cepat, termasuk di HP spek standar.', 'Opens fast, even on a basic phone.')}</p>
			</article>
			<article class="card small rv" use:reveal>
				<div class="viz stack" aria-hidden="true">
					<div class="notif">
						<span class="n-ico"><Icon name="bell" size={16} /></span>
						<span class="n-txt"><b>{tr('Waktunya Maghrib', "It's time for Maghrib")}</b><span>17.49 · Jakarta</span></span>
						<span class="n-now">{tr('sekarang', 'now')}</span>
					</div>
					<div class="notif ghost">{tr('10 menit lagi Isya', 'Isha in 10 minutes')}</div>
				</div>
				<h3>{tr('Notifikasi adzan', 'Adhan notifications')}</h3>
				<p>{tr('Atur per salat, plus pengingat sebelum waktunya. Di iPhone, install dulu ke home screen.', 'Set them per prayer, with a reminder before it starts. On iPhone, install it to your home screen first.')}</p>
			</article>
			<article class="card small rv" use:reveal style:--d="90ms">
				<div class="viz stack" aria-hidden="true">
					<div class="seg"><span class:on={!isEn()}>ID</span><span class:on={isEn()}>EN</span></div>
					<div class="swap"><b>{tr('Jadwal salat', 'Prayer times')}</b><span>⇄</span><span>{tr('Prayer times', 'Jadwal salat')}</span></div>
				</div>
				<h3>{tr('Indonesia atau English', 'Indonesian or English')}</h3>
				<p>{tr("Menu, terjemahan doa, dzikir, dan Al-Qur'an ikut bahasa yang kamu pilih.", 'Menus and the translations of duas, dhikr, and the Quran follow the language you pick.')}</p>
			</article>
			<article class="card small rv" use:reveal style:--d="180ms">
				<div class="viz stack" aria-hidden="true">
					<span class="ar" lang="ar" dir="rtl">بِسْمِ اللّٰهِ</span>
					<div class="arches">
						<span class="arch light"><i></i></span>
						<span class="arch dark"><i></i></span>
						<span class="arch auto"></span>
					</div>
				</div>
				<h3>{tr('Huruf Arab & tema', 'Arabic font & theme')}</h3>
				<p>{tr('Scheherazade New atau Amiri, tema terang, gelap, atau ikut HP.', 'Scheherazade New or Amiri, with a light, dark, or follow-your-phone theme.')}</p>
			</article>
		</div>
	</div>
</section>

<style>
	.more {
		background: var(--paper);
	}
	.grid {
		display: grid;
		gap: 16px;
	}
	.card {
		position: relative;
		border-radius: var(--r-lg);
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		overflow: hidden;
	}
	.card h3 {
		margin: 0;
		font-family: var(--f-disp);
		font-optical-sizing: auto;
		font-weight: 500;
		font-size: clamp(22px, 2vw, 26px);
		line-height: 1.12;
		letter-spacing: -0.02em;
	}
	.card p {
		margin: 10px 0 0;
		font-size: 15px;
		line-height: 1.6;
		color: var(--ink2);
	}
	.show {
		padding: 28px 26px 0;
		display: flex;
		flex-direction: column;
		background: linear-gradient(180deg, var(--card) 0%, var(--card) 45%, var(--sunk) 100%);
	}
	/*
		Hanya bagian atas HP yang terlihat, seperti mengintip dari bawah kartu.
		Mask memotong semua yang keluar dari kotak ini, jadi kotaknya diberi ruang di atas dan samping
		untuk gerakan hover, tombol samping HP, dan bayangannya.
	*/
	.peek {
		width: min(calc(min(270px, 74%) + 48px), 100%);
		margin: 6px auto 0;
		height: 358px;
		overflow: hidden;
		padding: 28px 24px 0;
		mask: linear-gradient(180deg, #000 83%, transparent);
	}
	.peek :global(.phone) {
		transition: transform 0.7s var(--ease);
	}
	.show:hover .peek :global(.phone) {
		transform: translateY(-14px);
	}
	.small {
		padding: 26px 24px 28px;
	}
	/* Ilustrasi mini di kartu kecil */
	.viz {
		height: 156px;
		margin-bottom: 22px;
		padding: 16px;
		border-radius: 18px;
		background: var(--sunk);
		box-sizing: border-box;
	}
	.stack {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}
	.trow {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 7px 10px;
		border-radius: 12px;
		background: var(--card);
		box-shadow: var(--shadow);
		font-size: 13px;
		color: var(--ink2);
	}
	.trow b {
		margin-left: auto;
		color: var(--ink);
		font-weight: 700;
	}
	.trow.wide {
		width: 86%;
		padding: 10px 14px;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 9px;
		border-radius: 999px;
		background: var(--peach-soft);
		color: var(--peach-ink);
		font-size: 11.5px;
		font-weight: 700;
		white-space: nowrap;
	}
	.pill.big {
		padding: 6px 12px;
		font-size: 12.5px;
		background: var(--card);
		color: var(--ink2);
		box-shadow: var(--shadow);
	}
	.chips {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 4px;
		margin: 2px 0 0;
		padding: 0;
	}
	.chips li {
		padding: 3px 8px;
		border-radius: 999px;
		background: var(--card);
		font-size: 11px;
		font-weight: 700;
		color: var(--ink2);
	}
	.chips li:first-child {
		background: var(--navy);
		color: var(--on-navy);
	}
	.stat {
		margin: 0 !important;
		font-size: 44px !important;
		line-height: 1 !important;
		color: var(--ink) !important;
		letter-spacing: -0.03em;
	}
	.meter {
		width: 100%;
		height: 8px;
		border-radius: 999px;
		background: var(--card);
		overflow: hidden;
	}
	.meter span {
		display: block;
		width: 16%;
		height: 100%;
		border-radius: inherit;
		background: var(--peach-sun);
	}
	.meter-l {
		display: flex;
		justify-content: space-between;
		width: 100%;
		font-size: 11.5px;
		color: var(--ink3);
	}
	.notif {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 9px 11px;
		border-radius: 14px;
		background: var(--card);
		box-shadow: var(--shadow);
		box-sizing: border-box;
	}
	.notif.ghost {
		width: 88%;
		padding: 7px 12px;
		font-size: 12px;
		color: var(--ink3);
		box-shadow: none;
	}
	.n-ico {
		display: grid;
		place-items: center;
		flex: none;
		width: 30px;
		height: 30px;
		border-radius: 9px;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.n-txt {
		display: flex;
		flex-direction: column;
		min-width: 0;
		font-size: 12px;
		color: var(--ink2);
	}
	.n-txt b {
		font-size: 13px;
		color: var(--ink);
	}
	.n-now {
		margin-left: auto;
		align-self: flex-start;
		font-size: 11px;
		color: var(--ink3);
	}
	.seg {
		display: flex;
		padding: 3px;
		border-radius: 999px;
		background: var(--card);
		box-shadow: var(--shadow);
	}
	.seg span {
		padding: 5px 16px;
		border-radius: 999px;
		font-size: 12.5px;
		font-weight: 800;
		color: var(--ink3);
	}
	.seg span.on {
		background: var(--navy);
		color: var(--on-navy);
	}
	.swap {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13.5px;
		color: var(--ink3);
	}
	.swap b {
		color: var(--ink);
	}
	.ar {
		font-family: 'Scheherazade New', 'Amiri', serif;
		font-size: 32px;
		line-height: 1.3;
		color: var(--ink);
	}
	.arches {
		display: flex;
		gap: 8px;
	}
	/* Tiga pilihan tema sebagai pintu lengkung kecil, seperti di halaman Lainnya aplikasinya. */
	.arch {
		position: relative;
		width: 32px;
		height: 40px;
		border-radius: 16px 16px 5px 5px;
		overflow: hidden;
		box-shadow: inset 0 0 0 1px var(--line-strong);
	}
	.arch.light {
		background: #d3e4f3;
	}
	.arch.dark {
		background: #17253f;
	}
	.arch.auto {
		background: linear-gradient(90deg, #d3e4f3 50%, #17253f 50%);
	}
	.arch i {
		position: absolute;
		top: 13px;
		left: 50%;
		width: 9px;
		height: 9px;
		margin-left: -4.5px;
		border-radius: 50%;
		background: #eda07d;
	}
	.arch.dark i {
		background: #f4e7c8;
	}
	@media (min-width: 720px) {
		.grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (min-width: 1040px) {
		.grid {
			grid-template-columns: repeat(3, 1fr);
		}
		.peek {
			height: 388px;
		}
	}
</style>
