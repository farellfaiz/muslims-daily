<script lang="ts">
	/**
	 * Cuplikan hidup tampilan baca Al-Qur'an untuk onboarding, memakai Al-Fatihah yang asli.
	 * Scroll: kartu surat dengan pil nomor ayat dan terjemahan, isinya bergulir pelan naik-turun.
	 * Mushaf: lembar berbingkai emas di atas tumpukan, sesekali tergeser ke kanan seperti dibalik jari.
	 * Dua lapis selalu ada; yang tidak dipilih memudar. Animasi hanya transform dan opacity.
	 */
	import { tr } from '#lib/i18n.svelte.ts';

	let { view }: { view: 'gulir' | 'mushaf' } = $props();

	const AYAT: [string, string][] = [
		['بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', 'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.'],
		['ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ', 'Segala puji bagi Allah, Tuhan seluruh alam,'],
		['ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', 'Yang Maha Pengasih, Maha Penyayang,'],
		['مَـٰلِكِ يَوْمِ ٱلدِّينِ', 'Pemilik hari pembalasan.'],
		['إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', 'Hanya kepada Engkaulah kami menyembah dan hanya kepada Engkaulah kami mohon pertolongan.'],
		['ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', 'Tunjukilah kami jalan yang lurus,'],
		['صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ', '(yaitu) jalan orang-orang yang telah Engkau beri nikmat kepadanya; bukan (jalan) mereka yang dimurkai, dan bukan (pula jalan) mereka yang sesat.']
	];
	const NUM = ['١', '٢', '٣', '٤', '٥', '٦', '٧'];
</script>

{#snippet star()}
	<svg viewBox="0 0 30 30" aria-hidden="true"><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" /><rect x="6.5" y="6.5" width="17" height="17" rx="3.5" transform="rotate(45 15 15)" /></svg>
{/snippet}

<div class="pv v-{view}" aria-hidden="true">
	<!-- Scroll: potongan layar surat -->
	<div class="lay sc" class:on={view === 'gulir'}>
		<div class="scr">
			<div class="bar"><i class="bk"></i><b>Al-Fatihah</b><i class="op"></i></div>
			<div class="vp">
				<div class="list">
					<!-- kepala surat seperti layar surat: kartus lancip, medali nomor surat dan jumlah ayat -->
					<div class="head">
						<div class="kc">
							<svg class="cf" viewBox="0 0 300 66" preserveAspectRatio="none">
								<path class="o" d="M30 4H270C282 4 288 22 296 33C288 44 282 62 270 62H30C18 62 12 44 4 33C12 22 18 4 30 4Z" />
								<path class="i" d="M38 10H262C272 10 277 24 283 33C277 42 272 56 262 56H38C28 56 23 42 17 33C23 24 28 10 38 10Z" />
							</svg>
							<span class="md l">{@render star()}<b class="num">1</b></span>
							<span class="md r">{@render star()}<b class="num">7</b></span>
							<span class="ka ar">سورة الفاتحة</span>
						</div>
						<b class="nm disp">Al-Fatihah</b>
						<span class="mt">{tr('Pembukaan', 'The Opening')} · {tr('Makkiyah', 'Meccan')} · Juz <span class="num">1</span></span>
					</div>
					{#each AYAT as [ar, id], i (i)}
						<div class="ay">
							<span class="no num">1:{i + 1}</span>
							<p class="ar" lang="ar" dir="rtl">{ar} <span class="em">﴿{NUM[i]}﴾</span></p>
							<p class="id" lang="id">{id}</p>
						</div>
					{/each}
				</div>
			</div>
		</div>
	</div>

	<!-- Mushaf: halaman pertama di atas tumpukan, dibalik pelan -->
	<div class="lay ms" class:on={view === 'mushaf'}>
		<div class="stack">
			<span class="sh s2"></span>
			<span class="sh s1"></span>
			<div class="pg">
				<div class="frm">
					<span class="cn tl">{@render star()}</span><span class="cn tr">{@render star()}</span><span class="cn bl">{@render star()}</span><span class="cn br">{@render star()}</span>
					<div class="inn">
						<!-- kepala surat seperti halaman mushaf: kartus, medali, Latin · arti · Makkiyah -->
						<div class="sk">
							<svg class="cf" viewBox="0 0 300 50" preserveAspectRatio="none">
								<path class="o" d="M26 3H274C285 3 290 15 297 25C290 35 285 47 274 47H26C15 47 10 35 3 25C10 15 15 3 26 3Z" />
								<path class="i" d="M33 7.5H267C276 7.5 280 17 286 25C280 33 276 42.5 267 42.5H33C24 42.5 20 33 14 25C20 17 24 7.5 33 7.5Z" />
							</svg>
							<span class="md l">{@render star()}<b class="num">1</b></span>
							<span class="md r">{@render star()}<b class="num">7</b></span>
							<span class="sx">
								<b class="ar">سورة الفاتحة</b>
								<span class="shi"><b>Al-Fatihah</b> · {tr('Pembukaan', 'The Opening')} · {tr('Makkiyah', 'Meccan')}</span>
							</span>
						</div>
						<p class="txt" lang="ar" dir="rtl">
							{#each AYAT as [ar], i (i)}{ar}&nbsp;<span class="end">{@render star()}<b>{NUM[i]}</b></span>{' '}{/each}
						</p>
					</div>
					<span class="pno">{@render star()}<b class="num">1</b></span>
				</div>
			</div>
			<span class="tip"></span>
		</div>
	</div>
</div>

<style>
	.pv {
		--leaf: #fffcf6;
		--leaf-in: #ffffff;
		--orn: #c7a96a;
		--rule: rgba(51, 80, 111, 0.22);
		--under: #efe6d6;
		position: relative;
		height: 250px;
		border-radius: 22px;
		overflow: hidden;
		background: var(--sunk);
		box-shadow: inset 0 0 0 1px var(--line);
		transition: background 0.5s var(--ease);
		isolation: isolate;
	}
	.pv.v-mushaf {
		background: color-mix(in srgb, var(--gold-soft) 70%, var(--sunk));
	}
	/* motif bintang tipis di latar, seperti latar aplikasi */
	.pv::before {
		content: '';
		position: absolute;
		inset: 0;
		background-image: var(--pattern);
		opacity: 0.35;
		-webkit-mask: radial-gradient(120% 90% at 50% 0%, #000, transparent 75%);
		mask: radial-gradient(120% 90% at 50% 0%, #000, transparent 75%);
		pointer-events: none;
	}
	.lay {
		position: absolute;
		inset: 0;
		opacity: 0;
		transform: translateY(10px) scale(0.97);
		transition:
			opacity 0.4s var(--ease),
			transform 0.5s var(--ease);
	}
	.lay.on {
		opacity: 1;
		transform: none;
	}
	.ar {
		font-family: var(--f-ar);
	}

	/* ---------- Scroll ---------- */
	.scr {
		position: absolute;
		left: 22px;
		right: 22px;
		top: 18px;
		bottom: -14px;
		display: flex;
		flex-direction: column;
		border-radius: 20px;
		background: var(--paper);
		box-shadow:
			0 0 0 1px var(--line),
			0 18px 34px -20px var(--frame-shadow, rgba(34, 56, 79, 0.4));
		overflow: hidden;
	}
	.bar {
		flex: none;
		display: flex;
		align-items: center;
		gap: 8px;
		height: 34px;
		padding: 0 10px;
		border-bottom: 1px solid var(--line);
	}
	.bar b {
		flex: 1;
		font-size: 12px;
		font-weight: 800;
		color: var(--ink);
	}
	.bar i {
		width: 18px;
		height: 18px;
		border-radius: 7px;
		background: var(--sunk);
	}
	.vp {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		-webkit-mask: linear-gradient(180deg, #000 78%, transparent);
		mask: linear-gradient(180deg, #000 78%, transparent);
	}
	.list {
		padding: 10px 12px 0;
		animation: roll 14s var(--ease) infinite;
		animation-play-state: paused;
	}
	.on .list {
		animation-play-state: running;
	}
	@keyframes roll {
		0%,
		12% {
			transform: translateY(0);
		}
		48%,
		62% {
			transform: translateY(-230px);
		}
		100% {
			transform: translateY(0);
		}
	}
	.head {
		margin: -10px -12px 4px;
		padding: 12px 12px 10px;
		text-align: center;
		background: linear-gradient(180deg, color-mix(in srgb, var(--navy-soft) 65%, var(--paper)), var(--paper) 85%);
	}
	.kc,
	.sk {
		position: relative;
		display: grid;
		place-items: center;
	}
	.kc {
		height: 44px;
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
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.cf .i {
		fill: var(--card);
		stroke: color-mix(in srgb, var(--navy) 22%, transparent);
		vector-effect: non-scaling-stroke;
	}
	.sk .cf .i {
		fill: var(--leaf-in);
	}
	.md {
		position: absolute;
		top: 50%;
		width: 21px;
		height: 21px;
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
	.md :global(svg) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: var(--card);
		stroke: color-mix(in srgb, var(--navy) 50%, transparent);
	}
	.md b {
		position: relative;
		font-size: 7.5px;
		font-weight: 800;
		color: var(--navy);
	}
	.ka {
		position: relative;
		font-size: 17px;
		line-height: 1.4;
		color: var(--ink);
	}
	.nm {
		display: block;
		margin-top: 6px;
		font-size: 17px;
		font-weight: 500;
		letter-spacing: -0.02em;
		color: var(--ink);
	}
	.mt {
		display: block;
		margin-top: 1px;
		font-size: 10px;
		color: var(--ink2);
	}
	.em {
		font-size: 0.8em;
		color: var(--gold-ink);
	}
	.ay {
		position: relative;
		padding: 8px 0 9px;
		border-bottom: 1px solid var(--line);
	}
	.no {
		position: absolute;
		left: 0;
		top: 12px;
		padding: 2px 7px;
		border-radius: 99px;
		font-size: 9.5px;
		font-weight: 800;
		color: var(--navy);
		background: var(--sunk);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--navy) 22%, transparent);
	}
	.ay .ar {
		margin: 0 0 0 40px;
		font-size: 19px;
		line-height: 1.85;
		text-align: right;
		color: var(--ink);
	}
	.ay .id {
		margin: 2px 0 0;
		font-size: 11px;
		line-height: 1.45;
		color: var(--ink2);
	}

	/* ---------- Mushaf ---------- */
	.stack {
		position: absolute;
		left: 50%;
		top: 9px;
		width: 174px;
		height: 232px;
		margin-left: -87px;
	}
	.sh,
	.pg {
		position: absolute;
		inset: 0;
		border-radius: 10px;
	}
	.sh {
		background: var(--under);
		box-shadow: 0 0 0 1px var(--line);
	}
	.s1 {
		transform: translate(5px, 4px) rotate(2deg);
	}
	.s2 {
		transform: translate(-5px, 6px) rotate(-2.5deg);
		opacity: 0.7;
	}
	.pg {
		background: var(--leaf);
		box-shadow:
			0 0 0 1px var(--line-strong),
			0 16px 30px -18px rgba(60, 40, 10, 0.45);
		transform-origin: 50% 100%;
		animation: turn 6s var(--ease) infinite;
		animation-play-state: paused;
	}
	.on .pg,
	.on .tip {
		animation-play-state: running;
	}
	/* geser jari ke kanan: lembar ikut sedikit lalu kembali (petunjuk, bukan benar-benar pindah) */
	@keyframes turn {
		0%,
		45%,
		100% {
			transform: none;
		}
		62% {
			transform: translateX(26px) rotate(3deg);
		}
		74% {
			transform: none;
		}
	}
	.tip {
		position: absolute;
		left: 22%;
		bottom: 34%;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--navy) 30%, transparent);
		box-shadow:
			0 0 0 6px color-mix(in srgb, var(--navy) 10%, transparent),
			inset 0 0 0 1.5px rgb(255 255 255 / 0.7);
		opacity: 0;
		animation: tip 6s var(--ease) infinite;
		animation-play-state: paused;
	}
	@keyframes tip {
		0%,
		38% {
			opacity: 0;
			transform: translateX(0) scale(0.8);
		}
		45% {
			opacity: 1;
			transform: translateX(0) scale(1);
		}
		62% {
			opacity: 1;
			transform: translateX(62px) scale(1);
		}
		70%,
		100% {
			opacity: 0;
			transform: translateX(70px) scale(0.8);
		}
	}
	.frm {
		position: absolute;
		inset: 7px;
		border: 1px solid var(--orn);
		border-radius: 4px;
	}
	.inn {
		position: absolute;
		inset: 3px;
		display: flex;
		flex-direction: column;
		padding: 7px 7px 12px;
		border: 1px solid var(--rule);
		border-radius: 2px;
		background: var(--leaf-in);
	}
	.cn {
		position: absolute;
		z-index: 1;
		width: 11px;
		height: 11px;
	}
	.cn.tl {
		left: -6px;
		top: -6px;
	}
	.cn.tr {
		right: -6px;
		top: -6px;
	}
	.cn.bl {
		left: -6px;
		bottom: -6px;
	}
	.cn.br {
		right: -6px;
		bottom: -6px;
	}
	.cn :global(svg),
	.pno :global(svg),
	.end :global(svg) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: var(--leaf);
		stroke: var(--orn);
		stroke-width: 1.4;
	}
	/* kepala surat mushaf, versi kecil dari MushafLeaf */
	.sk {
		height: 31px;
		margin: 0 0 3px;
	}
	.sk .md {
		width: 15px;
		height: 15px;
		left: auto;
		right: auto;
	}
	.sk .md.l {
		left: 6%;
	}
	.sk .md.r {
		right: 6%;
	}
	.sk .md :global(svg) {
		fill: var(--leaf-in);
	}
	.sk .md b {
		font-size: 6px;
	}
	.sx {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		max-width: 70%;
		min-width: 0;
	}
	.sx .ar {
		font-weight: 400;
		font-size: 11.5px;
		line-height: 1.15;
		color: var(--ink);
	}
	.shi {
		max-width: 100%;
		font-size: 5.6px;
		line-height: 1.25;
		color: var(--ink2);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.shi b {
		font-weight: 800;
		color: var(--navy);
	}
	.txt {
		margin: auto 0;
		font-family: var(--f-ar);
		font-size: 10.8px;
		line-height: 1.85;
		text-align: center;
		color: var(--ink);
	}
	.end {
		position: relative;
		display: inline-grid;
		place-items: center;
		width: 1.15em;
		height: 1.15em;
		vertical-align: 0.12em;
	}
	.end b {
		position: relative;
		font-size: 0.56em;
		font-weight: 400;
		line-height: 1;
		color: var(--gold-ink);
	}
	.pno {
		position: absolute;
		left: 50%;
		bottom: -10px;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		margin-left: -10px;
	}
	.pno b {
		position: relative;
		font-size: 8.5px;
		font-weight: 800;
		color: var(--gold-ink);
	}

	:global(:root[data-theme='dark']) .pv {
		--leaf: #14202d;
		--leaf-in: #182636;
		--orn: #a98a52;
		--rule: rgba(190, 212, 236, 0.16);
		--under: #22303f;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .pv {
			--leaf: #14202d;
			--leaf-in: #182636;
			--orn: #a98a52;
			--rule: rgba(190, 212, 236, 0.16);
			--under: #22303f;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.list,
		.pg,
		.tip {
			animation: none;
		}
	}
</style>
