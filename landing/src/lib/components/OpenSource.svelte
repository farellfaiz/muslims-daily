<script lang="ts">
	import { REPO_URL } from '#lib/config.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { reveal } from '#lib/scroll.ts';
	import Icon from './Icon.svelte';

	/*
		Terminal yang "mengetik" sendiri saat masuk layar: tiap baris muncul huruf demi huruf,
		lalu keluaran Vite dan kursor berkedip. Tanpa animasi (reduced motion), semuanya langsung tampil.
	*/
	const COMMANDS: [string, string][] = [
		['git clone', REPO_URL],
		['cd', 'muslims-daily'],
		['npm', 'install'],
		['npm run', 'dev']
	];
	const CPS = 34; // milidetik per huruf
	const LINES = (() => {
		let t = 250;
		return COMMANDS.map(([cmd, arg]) => {
			const n = cmd.length + 1 + arg.length;
			const line = { cmd, arg, n, delay: t, dur: n * CPS };
			t += line.dur + 380;
			return line;
		});
	})();
	const DONE = LINES[LINES.length - 1].delay + LINES[LINES.length - 1].dur + 300;

	let copied = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	async function copy() {
		try {
			await navigator.clipboard.writeText(COMMANDS.map(([c, a]) => `${c} ${a}`).join('\n'));
			copied = true;
			clearTimeout(copyTimer);
			copyTimer = setTimeout(() => (copied = false), 1800);
		} catch {
			/* clipboard diblokir: biarkan, teksnya tetap bisa diseleksi manual */
		}
	}
</script>

<section id="kode" class="sec oss" aria-labelledby="oss-h">
	<div class="wrap grid">
		<div class="text rv" use:reveal>
			<span class="label">{tr('Kontribusi', 'Contribute')}</span>
			<h2 class="h2" id="oss-h">Open source project</h2>
			<p class="lead">
				{#if isEn()}All the code is on GitHub under the MIT license, and you can use it in your own project. Found a bug or a typo? Report it in an issue, or send a pull request.{:else}Semua kodenya ada di GitHub dengan lisensi MIT, bisa dipakai buat proyekmu sendiri. Nemu bug atau salah tulis? Lapor lewat issue, atau langsung kirim <span class="nw">pull request</span>.{/if}
			</p>
			<div class="cta">
				<a class="btn primary" href={REPO_URL}><Icon name="github" size={18} /> {tr('Lihat di GitHub', 'View on GitHub')}</a>
			</div>
		</div>

		<figure class="term rv" use:reveal style:--d="120ms" style:--done="{DONE}ms">
			<figcaption>
				<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
				<span class="file">~/muslims-daily</span>
				<button type="button" class="copy" class:ok={copied} onclick={copy} aria-label={tr('Salin perintah', 'Copy commands')}>
					{#if copied}
						<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
						{tr('Tersalin', 'Copied')}
					{:else}
						<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></svg>
						{tr('Salin', 'Copy')}
					{/if}
				</button>
			</figcaption>
			<pre><code>{#each LINES as l, i (i)}<span class="ln" style:--n={l.n} style:--delay="{l.delay}ms" style:--dur="{l.dur}ms"><span class="p">$</span> <span class="ty"><span class="c">{l.cmd}</span> <span class="a">{l.arg}</span></span></span>
{/each}<span class="out">  <span class="ok">➜</span>  Local:   <span class="a">http://localhost:5173/</span></span>
<span class="ln last"><span class="p">$</span> <span class="caret"></span></span></code></pre>
		</figure>
	</div>
</section>

<style>
	.oss {
		background: var(--paper);
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 48px;
		align-items: center;
	}
	.text .label {
		display: block;
		margin-bottom: 14px;
	}
	.text .lead {
		margin-top: 18px;
	}
	.cta {
		margin-top: 28px;
	}
	.term {
		min-width: 0;
		margin: 0;
		border-radius: var(--r-lg);
		background: #17253f;
		color: #e9eef4;
		box-shadow: var(--shadow-lg);
		overflow: hidden;
	}
	figcaption {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px 12px 12px 18px;
		border-bottom: 1px solid rgba(190, 212, 236, 0.12);
	}
	.dots {
		display: flex;
		gap: 6px;
	}
	.dots i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: rgba(190, 212, 236, 0.25);
	}
	.file {
		font-family: ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace;
		font-size: 12.5px;
		color: #8fa3b8;
	}
	.copy {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		height: 30px;
		padding: 0 12px;
		border-radius: 999px;
		font-size: 12.5px;
		font-weight: 700;
		color: #c4d1de;
		background: rgba(190, 212, 236, 0.08);
		transition:
			background 0.2s,
			color 0.2s;
	}
	.copy:hover {
		background: rgba(190, 212, 236, 0.16);
		color: #fff;
	}
	.copy.ok {
		color: #9fdcb4;
	}
	.copy svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.copy:focus-visible {
		outline: 2px solid #9dc1e7;
		outline-offset: 2px;
	}
	pre {
		margin: 0;
		padding: 22px 24px 26px;
		white-space: pre;
		overflow-x: auto;
		scrollbar-width: thin;
		font-family: ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace;
		font-size: clamp(13px, 1.15vw, 15px);
		line-height: 2;
	}
	.p {
		color: #f1b493;
		user-select: none;
	}
	.c {
		color: #f4f7fa;
	}
	.a {
		color: #9dc1e7;
	}
	.out {
		color: #8fa3b8;
	}
	.out .ok {
		color: #9fdcb4;
	}
	.caret {
		display: inline-block;
		width: 0.6em;
		height: 1.15em;
		vertical-align: -0.2em;
		background: #e9eef4;
		animation: blink 1.05s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	/* Mengetik: teks perintah dibuka huruf demi huruf. Baris keluaran dan kursor menyusul setelahnya. */
	.ty {
		display: inline-block;
		vertical-align: top;
	}
	:global(.motion) .term .ty {
		clip-path: inset(0 100% 0 0);
	}
	:global(.motion) .term .ln,
	:global(.motion) .term .out {
		opacity: 0;
	}
	:global(.motion) .term:global(.in) .ln {
		animation: show 0s linear var(--delay) forwards;
	}
	:global(.motion) .term:global(.in) .ty {
		animation: type var(--dur) steps(var(--n), jump-start) var(--delay) forwards;
	}
	:global(.motion) .term:global(.in) .out,
	:global(.motion) .term:global(.in) .ln.last {
		animation: show 0.3s ease var(--done) forwards;
	}
	@keyframes type {
		to {
			clip-path: inset(0 -2px 0 0);
		}
	}
	@keyframes show {
		to {
			opacity: 1;
		}
	}
	@media (min-width: 960px) {
		.grid {
			grid-template-columns: 1fr 1fr;
			gap: 80px;
		}
	}
</style>
