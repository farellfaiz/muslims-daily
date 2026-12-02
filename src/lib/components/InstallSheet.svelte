<script lang="ts">
	import Icon from './Icon.svelte';
	import StarNum from './StarNum.svelte';
	import { trackerSummary } from '#lib/backup.ts';
	import { tracker } from '#lib/state/app.svelte.ts';
	import { install } from '#lib/state/install.svelte.ts';
	import { isEn, tr } from '#lib/i18n.svelte.ts';
	import { envLabel } from '#lib/install.ts';
	import { installGuide } from '#lib/installSteps.ts';

	let dlg: HTMLDialogElement | undefined = $state();
	const p = $derived(install.platform);
	// Di iPhone, aplikasi terpasang punya penyimpanan sendiri, terpisah dari Safari.
	const hasData = $derived(trackerSummary(tracker.value).days > 0);

	$effect(() => {
		if (!dlg) return;
		if (install.sheet && !dlg.open) dlg.showModal();
		else if (!install.sheet && dlg.open) dlg.close();
	});

	const close = () => (install.sheet = false);
	const isEnglish = $derived(isEn());
	// langkah menurut perangkat dan browser yang terdeteksi
	const guide = $derived(installGuide(p, install.env, isEnglish));
	const ICON = { share: 'share', dots: 'dots', dotsV: 'dotsV', menu: 'list', plus: 'plus' } as const;
	const deviceIcon = $derived(install.env.os === 'desktop' ? 'grid' : 'device');

	// Toast tertutup lembar ini (dialog selalu di lapisan teratas), jadi status salin ada di tombolnya.
	let copied = $state('');
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(location.origin);
			copied = tr('Tautan disalin', 'Link copied');
		} catch {
			copied = location.origin.replace(/^https?:\/\//, '');
		}
	}
</script>

<dialog
	bind:this={dlg}
	class="sheet"
	aria-labelledby="install-title"
	onclose={close}
	onclick={(e) => e.target === dlg && close()}
>
	<div class="sheet-in">
		<div class="sheet-h">
			<h2 id="install-title">{p === 'inapp' ? tr('Buka di browser dulu', 'Open in your browser first') : install.env.os === 'desktop'
						? tr('Install di komputer', 'Install on your computer')
						: tr('Install ke home screen', 'Install to your home screen')}</h2>
			<button class="x press" aria-label={tr('Tutup', 'Close')} onclick={close}><Icon name="x" size={18} /></button>
		</div>
		<!-- Perangkat yang terdeteksi, supaya jelas kenapa langkahnya seperti ini. Baru dirender setelah
		     deteksi selesai: hasil prerender menganggap komputer, dan ikon {@html} tidak diperbaiki saat hydration. -->
		{#if install.ready}
		<div class="env" aria-label="{tr('Terdeteksi', 'Detected')}: {envLabel(install.env, isEnglish)}">
			<span class="ei" aria-hidden="true"><Icon name={deviceIcon} size={13} stroke={2} /></span>
			{#each envLabel(install.env, isEnglish).split(' · ') as part, i (i)}
				{#if i > 0}<span class="sep" aria-hidden="true"></span>{/if}
				<span aria-hidden="true">{part}</span>
			{/each}
		</div>
		{/if}

		{#if p === 'inapp'}
			<p class="lead">
				{tr(
					'Kamu sedang membuka Muslims Daily dari dalam aplikasi lain. Dari sini aplikasi belum bisa di-install.',
					"You're opening Muslims Daily inside another app. It can't be installed from here."
				)}
			</p>
			<ol>
				{#if isEnglish}
					<li><StarNum n={1} /><span>Tap the <b>⋯</b> or <b>⋮</b> menu in the corner of the screen.</span></li>
					<li><StarNum n={2} /><span>Choose <b>Open in browser</b> (Safari or Chrome).</span></li>
					<li><StarNum n={3} /><span>In the browser, open the menu and tap <b>Add to Home Screen</b> or <b>Install app</b>.</span></li>
				{:else}
					<li><StarNum n={1} /><span>Ketuk menu <b>⋯</b> atau <b>⋮</b> di pojok layar.</span></li>
					<li><StarNum n={2} /><span>Pilih <b>Buka di browser</b> (Safari atau Chrome).</span></li>
					<li><StarNum n={3} /><span>Di browser, buka menu <b>Lainnya</b> lalu ketuk <b>Pasang di layar utama</b>.</span></li>
				{/if}
			</ol>
			<button class="btn ghost press" onclick={copyLink}>
				<Icon name={copied ? 'check' : 'copy'} size={17} />{copied || tr('Salin tautan', 'Copy link')}
			</button>
		{:else}
			<ul class="perks">
				{#if install.env.os === 'desktop'}
					<li><Icon name="check" size={15} />{tr('Terbuka di jendelanya sendiri, tanpa tab browser', 'Opens in its own window, without browser tabs')}</li>
				{:else}
					<li><Icon name="check" size={15} />{tr('Sekali tap dari home screen, tampil layar penuh', 'One tap from your home screen, full screen')}</li>
				{/if}
				<li><Icon name="check" size={15} />{tr('Tetap jalan tanpa internet', 'Works offline')}</li>
				{#if install.env.os === 'ios'}
					<li>
						<Icon name="check" size={15} />{tr(
							'Catatan salat tidak dihapus Safari walau lama tidak dibuka',
							"Safari won't clear your prayer log, even if you don't open it for a while"
						)}
					</li>
					<li><Icon name="check" size={15} />{tr('Notifikasi adzan bisa dinyalakan', 'Adhan notifications can be turned on')}</li>
				{/if}
			</ul>

			{#if guide.warn}
				<p class="warn"><Icon name="info" size={16} /><span>{guide.warn}</span></p>
			{/if}

			<ol>
				{#each guide.steps as step, i (i)}
					<li>
						<StarNum n={i + 1} />
						<span
							>{#each step as seg, k (k)}{#if typeof seg === 'string'}{seg}{:else if 'b' in seg}<b>{seg.b}</b>{:else}<span class="ic"
										><Icon name={ICON[seg.i]} size={15} /></span
									>{/if}{/each}</span
						>
					</li>
				{/each}
			</ol>

			{#if guide.copy}
				<button class="btn ghost press" onclick={copyLink}>
					<Icon name={copied ? 'check' : 'copy'} size={17} />{copied || tr('Salin tautan', 'Copy link')}
				</button>
			{/if}

			{#if install.env.os === 'ios' && hasData}
				<p class="note">
					<Icon name="info" size={16} />
					{#if isEnglish}
						<span>
							On iPhone, the installed app starts with an empty log. Save a
							<a href="/lainnya/cadangan" onclick={close}>backup</a> here first, then restore it in the app.
						</span>
					{:else}
						<span>
							Di iPhone, aplikasi yang di-install mulai dengan catatan kosong. Simpan
							<a href="/lainnya/cadangan" onclick={close}>cadangan</a> dulu di sini, lalu pulihkan dari aplikasinya.
						</span>
					{/if}
				</p>
			{/if}

			{#if guide.hint}
				<p class="hint">{guide.hint}</p>
			{/if}
		{/if}
	</div>
</dialog>

<style>
	.sheet {
		margin: auto auto 0;
		width: 100%;
		max-width: 430px;
		max-height: 86dvh;
		padding: 0;
		border: 0;
		border-radius: var(--r-lg) var(--r-lg) 0 0;
		background: var(--card);
		color: var(--ink);
		border-top: 1px solid var(--line-strong);
		box-shadow: 0 -10px 40px -20px var(--frame-shadow);
	}
	.sheet[open] {
		animation: sheet-up 0.32s var(--ease);
	}
	.sheet::backdrop {
		background: rgba(15, 26, 38, 0.45);
		animation: fade 0.25s var(--ease);
	}
	@keyframes sheet-up {
		from {
			transform: translateY(100%);
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet[open],
		.sheet::backdrop {
			animation: none;
		}
	}
	.sheet-in {
		padding: 18px 18px calc(22px + var(--safe-b));
	}
	.sheet-h {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 10px;
	}
	.sheet-h h2 {
		margin: 0;
		font-family: var(--f-disp);
		font-weight: 500;
		font-size: 21px;
		letter-spacing: -0.02em;
	}
	.x {
		width: 36px;
		height: 36px;
		flex: none;
		border-radius: 50%;
		background: var(--sunk);
		color: var(--ink2);
		display: grid;
		place-items: center;
	}
	/* perangkat terdeteksi: ikon dalam lingkaran, lalu "Android · Chrome" dengan titik pemisah di tengah */
	.env {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 30px;
		margin: -2px 0 12px;
		padding: 0 12px 0 4px;
		border-radius: 999px;
		background: var(--navy-soft);
		color: var(--navy);
		font-size: 12.5px;
		font-weight: 700;
		line-height: 1;
	}
	.ei {
		width: 22px;
		height: 22px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--card);
		color: var(--navy);
		box-shadow: var(--shadow);
	}
	.sep {
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: currentColor;
		opacity: 0.4;
	}
	.warn {
		display: flex;
		gap: 10px;
		margin: 10px 0 2px;
		padding: 12px 14px;
		border-radius: 14px;
		background: var(--rose-soft);
		color: var(--rose);
		font-size: 13px;
		font-weight: 600;
		line-height: 1.5;
	}
	.warn :global(svg) {
		flex: none;
		margin-top: 2px;
	}
	.lead {
		margin: 0 0 6px;
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--ink2);
	}
	.perks {
		list-style: none;
		margin: 0 0 6px;
		padding: 12px 14px;
		border-radius: 14px;
		background: var(--sunk);
		display: grid;
		gap: 7px;
	}
	.perks li {
		display: flex;
		gap: 8px;
		align-items: flex-start;
		font-size: 12.5px;
		line-height: 1.45;
	}
	.perks :global(svg) {
		color: var(--navy);
		flex: none;
		margin-top: 1px;
	}
	ol {
		list-style: none;
		padding: 0;
		margin: 6px 0 4px;
	}
	ol li {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 9px 0;
		font-size: 14px;
		line-height: 1.5;
		border-bottom: 1px solid var(--line);
	}
	ol li:last-child {
		border-bottom: 0;
	}
	ol li :global(.star) {
		flex: none;
	}
	.ic {
		display: inline-grid;
		vertical-align: -3px;
		color: var(--navy);
	}
	.note {
		display: flex;
		gap: 10px;
		margin: 10px 0 0;
		padding: 12px 14px;
		border-radius: 14px;
		background: var(--peach-soft);
		color: var(--peach-ink);
		font-size: 12.5px;
		line-height: 1.5;
	}
	.note :global(svg) {
		flex: none;
		margin-top: 1px;
	}
	.note a {
		color: inherit;
		font-weight: 700;
	}
	.hint {
		font-size: 12px;
		color: var(--ink3);
		margin: 8px 0 0;
		line-height: 1.5;
	}
	.btn {
		width: 100%;
		height: 46px;
		margin-top: 12px;
		border-radius: 14px;
		font-weight: 700;
		font-size: 14px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}
	.btn.ghost {
		background: transparent;
		color: var(--navy);
		border: 1.4px solid var(--line-strong);
	}
</style>
