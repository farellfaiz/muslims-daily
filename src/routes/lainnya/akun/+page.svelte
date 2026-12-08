<script lang="ts">
	import { onMount } from 'svelte';
	import AuthForm from '#lib/components/AuthForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { accountMessage, PASSWORD_MIN } from '#lib/accountText.ts';
	import Sheet from '#lib/components/Sheet.svelte';
	import SubPage from '#lib/components/SubPage.svelte';
	import { formatLong } from '#lib/date.ts';
	import { locale, tr } from '#lib/i18n.svelte.ts';
	import { profile, toast } from '#lib/state/app.svelte.ts';
	import {
		accountAvailable,
		codeOf,
		akun,
		deleteAccount,
		finishGoogle,
		googleReturn,
		logout,
		refreshUser,
		setPassword,
		startSync,
		sync,
		syncNow
	} from '#lib/state/sync.svelte.ts';

	let busy = $state(false);
	let error = $state('');

	const user = $derived(akun.value.user);
	const PERKS = $derived([
		tr('Catatan salat & ibadah', 'Prayer & worship logs'),
		tr('Doa favorit & koleksi', 'Favorite duas & collections'),
		tr('Ayat tersimpan', 'Saved verses'),
		tr('Pengaturan & tampilan', 'Settings & appearance')
	]);
	const on = $derived(!!akun.value.token);
	const message = accountMessage;

	onMount(() => {
		const g = googleReturn();
		if (g?.error) error = message(g.error);
		if (g?.code) {
			busy = true;
			finishGoogle(g.code)
				.then(() => toast.say(tr('Sudah masuk. Data mulai disinkronkan.', 'Signed in. Syncing your data.')))
				.catch((e) => (error = message(codeOf(e))))
				.finally(() => (busy = false));
		} else if (akun.value.token) {
			startSync();
			syncNow({ force: true });
			refreshUser().catch(() => {});
		}
	});

	// Status sinkron, satu baris
	const ago = (t: number) => {
		const min = Math.round((Date.now() - t) / 60_000);
		if (min < 1) return tr('barusan', 'just now');
		if (min < 60) return tr(`${min} menit lalu`, `${min} min ago`);
		const h = Math.round(min / 60);
		if (h < 24) return tr(`${h} jam lalu`, `${h} h ago`);
		return formatLong(new Date(t), locale());
	};
	const status = $derived(
		sync.busy
			? tr('Menyinkronkan…', 'Syncing…')
			: sync.error === 'offline'
				? tr('Offline. Perubahan dikirim saat ada internet.', 'Offline. Changes go up once you are back online.')
				: sync.error
					? tr('Sinkron gagal. Dicoba lagi nanti.', "Sync didn't go through. Will try again.")
					: sync.at
						? tr(`Tersinkron ${ago(sync.at)}`, `Synced ${ago(sync.at)}`)
						: tr('Belum disinkronkan', 'Not synced yet')
	);

	// Password: pasang (akun Google) atau ganti
	let pwOpen = $state(false);
	let pwCur = $state('');
	let pwNext = $state('');
	let pwErr = $state('');
	let pwBusy = $state(false);
	async function savePassword(e: SubmitEvent) {
		e.preventDefault();
		pwErr = '';
		if (pwNext.length < PASSWORD_MIN) return void (pwErr = message('password'));
		pwBusy = true;
		try {
			await setPassword(pwNext, user?.hasPassword ? pwCur : undefined);
			pwOpen = false;
			pwCur = pwNext = '';
			toast.say(tr('Password tersimpan', 'Password saved'));
		} catch (err) {
			pwErr = codeOf(err) === 'wrong' ? tr('Password sekarang salah.', 'Current password is wrong.') : message(codeOf(err));
		} finally {
			pwBusy = false;
		}
	}

	let outOpen = $state(false);
	let outBusy = $state(false);
	async function signOut() {
		outBusy = true;
		await logout();
		outBusy = false;
		outOpen = false;
		toast.say(tr('Sudah keluar', 'Signed out'));
	}

	let delOpen = $state(false);
	let delBusy = $state(false);
	let delErr = $state('');
	async function removeAccount() {
		delBusy = true;
		delErr = '';
		try {
			await deleteAccount();
			delOpen = false;
			toast.say(tr('Akun dihapus', 'Account deleted'));
		} catch (err) {
			delErr = message(codeOf(err));
		} finally {
			delBusy = false;
		}
	}
</script>

<SubPage
	title={tr('Akun', 'Account')}
	sub={on
		? tr('Catatan, favorit, dan pengaturanmu ikut ke HP lain yang masuk ke akun ini.', 'Your logs, favorites, and settings follow you to any phone signed in to this account.')
		: tr(
				'Masuk supaya catatan salat, favorit, dan pengaturan ikut pindah ke HP lain. Tanpa akun pun app tetap jalan seperti biasa.',
				'Sign in so your prayer log, favorites, and settings move with you to another phone. The app works just the same without an account.'
			)}
>
	{#if !accountAvailable()}
		<p class="note">{tr('Fitur akun tidak dipasang di versi ini.', "Accounts aren't set up in this build.")}</p>
	{:else if on && user}
		<section class="card me">
			<span class="av" aria-hidden="true">{(profile.value.name || user.name || user.email).slice(0, 1).toUpperCase()}</span>
			<span class="grow">
				<span class="rt">{profile.value.name || user.name || user.email}</span>
				{#if profile.value.name || user.name}<span class="rs">{user.email}</span>{/if}
				<span class="via">
					{#if user.google}<span class="chip">Google</span>{/if}
					{#if user.hasPassword}<span class="chip">{tr('Email & password', 'Email & password')}</span>{/if}
				</span>
			</span>
		</section>

		<section class="card list">
			<button class="row press" disabled={sync.busy} onclick={() => syncNow()}>
				<span class="ico" class:spin={sync.busy}>{#if sync.busy}<Icon name="restore" size={19} />{:else}<svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.4A3.3 3.3 0 0 0 7 18.5z"/></svg>{/if}</span>
				<span class="grow">
					<span class="rt">{tr('Sinkron', 'Sync')}</span>
					<span class="rs" class:warn={!!sync.error}>{status}</span>
				</span>
				<span class="act">{tr('Sinkronkan', 'Sync now')}</span>
			</button>
			<button class="row press" onclick={() => ((pwOpen = true), (pwErr = ''))}>
				<span class="ico"><svg class="li" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="12" r="3.8"/><path d="M11.8 12h8.7M17.5 12v3M20.5 12v2"/></svg></span>
				<span class="grow">
					<span class="rt">{user.hasPassword ? tr('Ganti password', 'Change password') : tr('Pasang password', 'Set a password')}</span>
					<span class="rs">
						{user.hasPassword
							? tr('Untuk masuk pakai email', 'For signing in with email')
							: tr('Supaya bisa masuk pakai email juga, tanpa Google', 'So you can also sign in with email, without Google')}
					</span>
				</span>
				<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
			</button>
			<button class="row press" onclick={() => (outOpen = true)}>
				<span class="ico"><svg class="li" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4.5H6.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1H14"/><path d="M10.5 12h10M17 8.5l3.5 3.5-3.5 3.5"/></svg></span>
				<span class="grow">
					<span class="rt">{tr('Keluar', 'Sign out')}</span>
					<span class="rs">{tr('Data di HP ini tetap ada', 'Data on this phone stays')}</span>
				</span>
				<span class="go"><Icon name="chevron" size={16} stroke={2.2} /></span>
			</button>
		</section>

		<p class="note">
			{tr(
				'Yang ikut sinkron: catatan salat dan ibadah, doa favorit dan koleksi, ayat tersimpan, posisi baca, lokasi dan metode jadwal, serta tampilan. Pengingat adzan diatur per HP.',
				'What syncs: prayer and worship logs, favorite duas and collections, saved verses, reading position, location and calculation method, and appearance. Adhan reminders are set per phone.'
			)}
		</p>

		<button class="danger-link press" onclick={() => ((delOpen = true), (delErr = ''))}>{tr('Hapus akun', 'Delete account')}</button>
	{:else}
		<!-- Dua HP dengan pintu lengkung yang sama, titik kecil bolak-balik di antaranya: data ikut pindah. -->
		<section class="hero rise">
			<svg class="art" viewBox="0 0 260 112" aria-hidden="true">
				{#each [34, 170] as x, i (x)}
					<g transform="translate({x} 10)">
						<rect class="ph" width="56" height="92" rx="13" />
						<rect class="scr" x="5" y="9" width="46" height="74" rx="8" />
						<path class="dr" d="M14 83V48c0-9 6-14 14-18 8 4 14 9 14 18v35z" />
						<circle class="sun" cx={i ? 33 : 24} cy="49" r="4.5" />
						<path class="hill" d="M14 83v-9c8-4 20-4 28-1v10z" />
						<rect class="notch" x="21" y="3.5" width="14" height="2.5" rx="1.25" />
					</g>
				{/each}
				<path class="arc" d="M96 44Q130 8 164 44" />
				<path class="arc" d="M96 72Q130 104 164 72" />
				<circle class="dot a" r="3.4" />
				<circle class="dot b" r="3.4" />
			</svg>
			<ul class="perks">
				{#each PERKS as p (p)}
					<li><span class="tick"><Icon name="check" size={11} stroke={3} /></span>{p}</li>
				{/each}
			</ul>
		</section>

		<section class="card auth rise" style:animation-delay="60ms">
			<AuthForm bind:busy bind:error />
		</section>

		<p class="note rise" style:animation-delay="120ms">
			{tr(
				'Lupa password? Kalau emailnya Gmail, masuk saja lewat Google dengan email yang sama, lalu pasang password baru. Kami cuma menyimpan email, nama, dan data app-mu: tidak dijual, tidak dipakai iklan.',
				'Forgot your password? If it is a Gmail address, continue with Google using the same email, then set a new password. We only keep your email, name, and app data: never sold, never used for ads.'
			)}
		</p>
	{/if}
</SubPage>

<Sheet bind:open={pwOpen} title={user?.hasPassword ? tr('Ganti password', 'Change password') : tr('Pasang password', 'Set a password')}>
	<form onsubmit={savePassword}>
		{#if user?.hasPassword}
			<label class="sl">
				<span>{tr('Password sekarang', 'Current password')}</span>
				<span class="box"><svg class="lead" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg><input type="password" bind:value={pwCur} autocomplete="current-password" required /></span>
			</label>
		{/if}
		<label class="sl">
			<span>{tr('Password baru', 'New password')}</span>
			<span class="box"><svg class="lead" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg><input type="password" bind:value={pwNext} autocomplete="new-password" minlength={PASSWORD_MIN} maxlength="128" required /></span>
			<span class="hint">{tr(`Minimal ${PASSWORD_MIN} karakter`, `At least ${PASSWORD_MIN} characters`)}</span>
		</label>
		{#if pwErr}<p class="err" role="alert">{pwErr}</p>{/if}
		<button class="btn press" type="submit" disabled={pwBusy}>{pwBusy ? tr('Menyimpan…', 'Saving…') : tr('Simpan', 'Save')}</button>
	</form>
</Sheet>

<Sheet bind:open={outOpen} title={tr('Keluar dari akun?', 'Sign out?')}>
	<p class="body">
		{tr(
			'Catatan dan pengaturan tetap ada di HP ini, tapi perubahan berikutnya tidak lagi ikut ke HP lain. Bisa masuk lagi kapan saja.',
			'Your logs and settings stay on this phone, but new changes stop syncing to your other phones. You can sign back in any time.'
		)}
	</p>
	<button class="btn press" disabled={outBusy} onclick={signOut}>{outBusy ? tr('Sebentar…', 'One moment…') : tr('Keluar', 'Sign out')}</button>
	<button class="btn ghost press" disabled={outBusy} onclick={() => (outOpen = false)}>{tr('Batal', 'Cancel')}</button>
</Sheet>

<Sheet bind:open={delOpen} title={tr('Hapus akun?', 'Delete account?')}>
	<p class="body">
		{tr(
			'Akun dan semua data yang tersimpan di server dihapus. Ini tidak bisa dibatalkan. Data di HP ini tetap ada.',
			"Your account and everything stored on the server will be deleted. This can't be undone. Data on this phone stays."
		)}
	</p>
	{#if delErr}<p class="err" role="alert">{delErr}</p>{/if}
	<button class="btn danger press" disabled={delBusy} onclick={removeAccount}>{delBusy ? tr('Menghapus…', 'Deleting…') : tr('Hapus akun', 'Delete account')}</button>
	<button class="btn ghost press" disabled={delBusy} onclick={() => (delOpen = false)}>{tr('Batal', 'Cancel')}</button>
</Sheet>

<style>
	.me {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 16px;
		margin-top: 18px;
	}
	.av {
		width: 46px;
		height: 46px;
		flex: none;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--navy);
		color: var(--on-navy);
		font-family: var(--f-disp);
		font-size: 21px;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.rt {
		display: block;
		font-size: 15px;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.rs {
		display: block;
		font-size: 12.5px;
		color: var(--ink2);
		margin-top: 1px;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.rs.warn {
		color: var(--rose);
	}
	.via {
		display: flex;
		gap: 6px;
		margin-top: 6px;
	}
	.chip {
		font-size: 11px;
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--sunk);
		color: var(--ink2);
	}
	.list {
		margin-top: 14px;
		overflow: hidden;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		text-align: left;
		color: inherit;
		padding: 12px 14px 12px 16px;
		position: relative;
	}
	.row + .row::before {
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
	.ico.spin :global(svg) {
		animation: spin 1s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(-360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ico.spin :global(svg) {
			animation: none;
		}
	}
	.li {
		width: 19px;
		height: 19px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.act {
		font-size: 13px;
		font-weight: 700;
		color: var(--navy);
	}
	.go {
		display: inline-grid;
		color: var(--ink3);
	}
	.hero {
		margin-top: 18px;
		padding: 18px 18px 16px;
		border-radius: var(--r-md);
		background: var(--navy);
		color: var(--on-navy);
		overflow: hidden;
	}
	.art {
		display: block;
		width: 100%;
		max-width: 300px;
		height: auto;
		margin: 0 auto;
	}
	.ph {
		fill: color-mix(in srgb, var(--on-navy) 14%, transparent);
		stroke: color-mix(in srgb, var(--on-navy) 40%, transparent);
		stroke-width: 1.5;
	}
	.scr {
		fill: var(--sky);
	}
	.dr {
		fill: #fdf3ea;
		opacity: 0.55;
	}
	.sun {
		fill: var(--peach-sun);
	}
	.hill {
		fill: #fdf3ea;
	}
	.notch {
		fill: color-mix(in srgb, var(--on-navy) 45%, transparent);
	}
	.arc {
		fill: none;
		stroke: color-mix(in srgb, var(--on-navy) 45%, transparent);
		stroke-width: 1.6;
		stroke-dasharray: 2 5;
		stroke-linecap: round;
	}
	.dot {
		fill: var(--peach-sun);
		offset-rotate: 0deg;
		animation: travel 2.6s var(--ease) infinite;
	}
	.dot.a {
		offset-path: path('M96 44Q130 8 164 44');
	}
	.dot.b {
		offset-path: path('M164 72Q130 104 96 72');
		animation-delay: 1.3s;
	}
	@keyframes travel {
		0% {
			offset-distance: 0%;
			opacity: 0;
		}
		15%,
		85% {
			opacity: 1;
		}
		100% {
			offset-distance: 100%;
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot {
			animation: none;
			offset-distance: 50%;
		}
	}
	.perks {
		list-style: none;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px 12px;
		margin: 14px 0 0;
		padding: 14px 0 0;
		border-top: 1px solid color-mix(in srgb, var(--on-navy) 16%, transparent);
	}
	.perks li {
		display: flex;
		align-items: flex-start;
		gap: 7px;
		font-size: 12.5px;
		line-height: 1.35;
		font-weight: 600;
	}
	.tick {
		flex: none;
		width: 17px;
		height: 17px;
		margin-top: -0.5px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--peach-sun);
		color: #22384f;
	}
	.auth {
		margin-top: 14px;
		padding: 16px;
	}
	label {
		display: grid;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
		color: var(--ink2);
	}
	.box {
		position: relative;
		display: flex;
		align-items: center;
		border-radius: 13px;
		border: 1.5px solid transparent;
		background: var(--sunk);
		transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
	}
	.box:focus-within {
		border-color: var(--navy);
		background: var(--card);
		box-shadow: 0 0 0 4px var(--navy-soft);
	}
	.lead {
		position: absolute;
		left: 13px;
		width: 18px;
		height: 18px;
		fill: none;
		stroke: var(--ink3);
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;
		transition: stroke 0.2s;
	}
	.box:focus-within .lead {
		stroke: var(--navy);
	}
	input {
		width: 100%;
		min-height: 48px;
		padding: 0 14px 0 42px;
		border: 0;
		border-radius: inherit;
		background: none;
		color: var(--ink);
		font: inherit;
		font-size: 16px;
		font-weight: 500;
	}
	input::placeholder {
		color: var(--ink3);
		font-weight: 400;
	}
	input:focus {
		outline: none;
	}
	.hint {
		font-size: 12px;
		font-weight: 500;
		color: var(--ink3);
	}
	.err {
		font-size: 13px;
		line-height: 1.5;
		color: var(--rose);
		background: var(--rose-soft);
		padding: 10px 12px;
		border-radius: 12px;
	}
	.btn {
		display: block;
		width: 100%;
		padding: 14px 0;
		border-radius: 16px;
		font-size: 15px;
		font-weight: 700;
		text-align: center;
		background: var(--navy);
		color: var(--on-navy);
	}
	.btn:disabled {
		opacity: 0.6;
	}
	.btn.ghost {
		margin-top: 6px;
		background: none;
		color: var(--navy);
	}
	.btn.danger {
		margin-top: 20px;
		background: var(--coral);
		color: #fff;
	}
	.sl {
		margin-bottom: 14px;
	}
	.sl + .err {
		margin-bottom: 14px;
	}
	form .err {
		margin-bottom: 0;
	}
	.body {
		font-size: 14px;
		line-height: 1.6;
		color: var(--ink2);
	}
	.body + .btn {
		margin-top: 20px;
	}
	.note {
		font-size: 12.5px;
		line-height: 1.55;
		color: var(--ink2);
		margin: 12px 4px 0;
	}
	.danger-link {
		display: block;
		margin: 26px auto 0;
		padding: 10px 16px;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--rose);
	}
</style>
