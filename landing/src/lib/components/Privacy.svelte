<script lang="ts">
	import { onMount } from 'svelte';
	import { tr } from '#lib/i18n.svelte.ts';
	import { motionOn, onFrame, range, reveal, styler } from '#lib/scroll.ts';
	import Icon, { type IconName } from './Icon.svelte';

	/*
		Malam setelah adegan Journey. Kalimat besar menyala kata demi kata mengikuti gulir,
		lalu bukit krem dan matahari kecil menutup bagian ini seperti fajar hari berikutnya.
	*/
	const WORDS = $derived(
		tr(
			'Tanpa iklan, tanpa pelacak. Catatan ibadahmu tetap milikmu sendiri.',
			'No ads, no trackers. Your worship log stays yours.'
		).split(' ')
	);
	// Indeks kata yang disorot: iklan, pelacak (ID) / ads, trackers (EN). Urutannya sama di kedua bahasa.
	const HOT = new Set([1, 3]);

	const FACTS: { key: 'lokasi' | 'sinkron' | 'kode'; icon: IconName; title: string; text: string }[] = $derived([
		{
			key: 'lokasi',
			icon: 'pin',
			title: tr('Lokasi tetap di HP', 'Your location stays put'),
			text: tr(
				'Jadwal dihitung di HP. Lokasi GPS dibulatkan, dan baru dikirim ke server kalau kamu menyalakan notifikasi adzan. Atau pilih saja dari 508 kabupaten dan kota.',
				'Prayer times are calculated on your phone. GPS location is rounded, and only sent to our server if you turn on adhan notifications. Or just pick from 508 regencies and cities.'
			)
		},
		{
			key: 'sinkron',
			icon: 'cloud',
			title: tr('Sinkron antarperangkat', 'Syncs across devices'),
			text: tr(
				'Masuk pakai Google atau email, catatan dan pengaturan ikut ke HP, tablet, atau laptop lain. Nggak mau pakai akun? Tetap bisa pindah lewat file backup.',
				'Sign in with Google or email, and your log and settings follow you to another phone, tablet, or laptop. Rather not sign in? You can still move it with a backup file.'
			)
		},
		{
			key: 'kode',
			icon: 'code',
			title: tr('Bisa diperiksa', 'Open to inspect'),
			text: tr(
				'Kodenya ada di GitHub, jadi apa saja yang dilakukan app ini bisa dicek sendiri.',
				'The code is on GitHub, so you can check what the app does yourself.'
			)
		}
	]);

	let track = $state<HTMLElement>();
	let para = $state<HTMLElement>();

	onMount(() => {
		if (!motionOn()) return;
		const set = styler();
		return onFrame(() => {
			if (!track || !para) return;
			const r = track.getBoundingClientRect();
			const h = innerHeight;
			if (r.bottom < 0 || r.top > h) return;
			// Mulai menyala saat kalimat masuk layar, selesai sebelum kalimat dilepas.
			set(para, '--p', range(-r.top, -h * 0.5, r.height - h * 1.15).toFixed(3));
		});
	});
</script>

<section id="privasi" class="privacy">
	<div class="track" bind:this={track}>
		<span class="stop" data-stop aria-hidden="true"></span>
		<div class="pin">
			<div class="wrap">
				<p class="label">{tr('Privasi', 'Privacy')}</p>
				<h2 class="big disp" bind:this={para} style:--n={WORDS.length}>
					{#each WORDS as w, i (i)}<span class:hot={HOT.has(i)} style:--i={i}>{w}</span>{' '}{/each}
				</h2>
			</div>
		</div>
	</div>
	<div class="wrap">
		<ul class="facts" data-stop>
			{#each FACTS as f, i (f.key)}
				<li class="rv" use:reveal style:--d="{i * 90}ms">
					<!-- Ilustrasi mini yang membuktikan isi kartunya, serasi dengan kartu Fitur lainnya. -->
					<div class="viz" aria-hidden="true">
						{#if f.key === 'lokasi'}
							<span class="mono raw">-6.2088347, 106.8455992</span>
							<span class="down">↓</span>
							<span class="chip mono hot"><Icon name="pin" size={13} /> -6.2088, 106.8456</span>
							<span class="note">{tr('dibulatkan dulu', 'rounded first')}</span>
						{:else if f.key === 'sinkron'}
							<div class="phones">
								<span class="dev"><span class="phone"></span><span class="note">{tr('HP lama', 'Old phone')}</span></span>
								<span class="hop">
									<span class="chip file"><Icon name="cloud" size={13} /> {tr('Akun', 'Account')}</span>
									<span class="arrow">→</span>
								</span>
								<span class="dev"><span class="phone new"></span><span class="note">{tr('HP baru', 'New phone')}</span></span>
							</div>
						{:else}
							<pre class="code"><code><span class="k">localStorage</span>.setItem(
  <span class="s">'md:tracker'</span>, …)
<span class="c">// {tr('sinkron kalau masuk', 'synced if signed in')}</span></code></pre>
						{/if}
					</div>
					<h3>{f.title}</h3>
					<p>{f.text}</p>
				</li>
			{/each}
		</ul>
	</div>
	<div class="dawn" aria-hidden="true">
		<span class="sun"></span>
		<svg viewBox="0 0 1440 200" preserveAspectRatio="none">
			<path d="M0 200V170C260 80 640 26 1010 22C1200 20 1350 40 1440 62V200Z" />
		</svg>
	</div>
</section>

<style>
	.privacy {
		position: relative;
		color: #e9eef4;
		background:
			radial-gradient(1100px 620px at 85% 70%, rgba(59, 85, 130, 0.32), transparent 62%),
			linear-gradient(180deg, #0f1a26 0%, #101d2c 55%, #13243a 100%);
		padding-bottom: clamp(120px, 16vw, 220px);
		overflow: clip;
	}
	.pin {
		padding: clamp(96px, 12vw, 160px) 0 clamp(40px, 6vw, 80px);
	}
	.track {
		position: relative;
	}
	.stop {
		position: absolute;
		top: 0;
		left: 0;
	}
	/* Ruang gulir supaya kalimat sempat menyala sambil tertahan di layar. */
	:global(.motion) .track {
		height: 170vh;
	}
	/* Tombol "Lanjut" berhenti saat kalimatnya sudah menyala semua (lihat rentang --p di atas). */
	:global(.motion) .stop {
		top: 58vh;
	}
	:global(.motion) .pin {
		position: sticky;
		top: 0;
		height: 100vh;
		display: grid;
		align-items: center;
		padding: var(--nav-h) 0 0;
	}
	.label {
		color: #f1b493;
		margin: 0 0 22px;
	}
	.big {
		margin: 0;
		max-width: 1020px;
		font-size: clamp(38px, 6.2vw, 92px);
		line-height: 1.04;
		letter-spacing: -0.035em;
		text-wrap: balance;
	}
	.big span.hot {
		color: #f1b493;
	}
	:global(.motion) .big {
		--p: 0;
	}
	:global(.motion) .big span {
		opacity: clamp(0.16, calc(var(--p) * (var(--n) + 3) - var(--i)), 1);
	}
	.facts {
		scroll-margin-top: calc(var(--nav-h) + 20px);
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 14px;
	}
	.facts li {
		padding: 26px 24px 28px;
		border-radius: var(--r-lg);
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(190, 212, 236, 0.1);
	}
	/* Ilustrasi mini (bagian ini selalu malam, jadi warnanya tetap) */
	.viz {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 150px;
		padding: 14px;
		border-radius: 18px;
		background: rgba(157, 193, 231, 0.07);
		box-sizing: border-box;
	}
	.mono {
		font-family: ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace;
		font-size: 12px;
	}
	.raw {
		color: #71849a;
		text-decoration: line-through;
	}
	.down,
	.arrow {
		color: #71849a;
		font-size: 14px;
		line-height: 1;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 11px;
		border-radius: 999px;
		background: #172535;
		color: #c4d1de;
		white-space: nowrap;
	}
	.chip.hot {
		color: #f1b493;
		box-shadow: inset 0 0 0 1px rgba(241, 180, 147, 0.25);
	}
	.chip.file {
		background: #233a54;
		color: #e9eef4;
		font-size: 12.5px;
		font-weight: 700;
	}
	.note {
		font-size: 11.5px;
		color: #71849a;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.phones {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.dev {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}
	.phone {
		width: 34px;
		height: 60px;
		border-radius: 9px;
		box-shadow: inset 0 0 0 1.5px #4a6585;
	}
	.phone.new {
		box-shadow: inset 0 0 0 1.5px #9dc1e7;
	}
	.hop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}
	.arrow {
		color: #9dc1e7;
	}
	.code {
		align-self: stretch;
		margin: 0;
		padding: 12px 14px;
		border-radius: 12px;
		background: #0f1a26;
		font-family: ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace;
		font-size: 12px;
		line-height: 1.65;
		color: #c4d1de;
		white-space: pre;
		overflow: hidden;
	}
	.code .k {
		color: #9dc1e7;
	}
	.code .s {
		color: #f1b493;
	}
	.code .c {
		color: #71849a;
	}
	.facts h3 {
		margin: 22px 0 8px;
		font-size: 18px;
		font-weight: 700;
	}
	.facts p {
		margin: 0;
		font-size: 15px;
		line-height: 1.6;
		color: #a9b8c8;
	}
	@media (min-width: 820px) {
		.facts {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	.dawn {
		position: absolute;
		left: 0;
		right: 0;
		bottom: -1px;
		height: clamp(90px, 13vw, 190px);
	}
	.dawn svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: var(--paper);
	}
	.dawn .sun {
		position: absolute;
		right: 16%;
		top: 4%;
		width: clamp(56px, 7vw, 96px);
		aspect-ratio: 1;
		border-radius: 50%;
		background: #eda07d;
		box-shadow:
			0 0 0 clamp(12px, 1.6vw, 22px) rgba(237, 160, 125, 0.16),
			0 0 120px 30px rgba(237, 160, 125, 0.22);
	}
</style>
