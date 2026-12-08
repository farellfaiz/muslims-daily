<script lang="ts">
	import { slide } from 'svelte/transition';
	import Icon from './Icon.svelte';
	import { accountMessage, PASSWORD_MIN } from '#lib/accountText.ts';
	import { tr } from '#lib/i18n.svelte.ts';
	import { profile, toast } from '#lib/state/app.svelte.ts';
	import { codeOf, googleUrl, login, register } from '#lib/state/sync.svelte.ts';

	/**
	 * Masuk atau daftar: tombol Google, lalu email dan password. Dipakai di Lainnya > Akun dan di onboarding.
	 * back: halaman tujuan sepulang dari Google. askName: tampilkan kolom nama panggilan saat daftar; namanya
	 * disimpan di `profile` (ikut sinkron) dan jadi sapaan di langkah terakhir onboarding.
	 * rows: Google dan email berupa dua ubin kecil berdampingan, untuk onboarding.
	 */
	let {
		back = '/lainnya/akun',
		askName = true,
		rows = false,
		busy = $bindable(false),
		error = $bindable(''),
		ondone
	}: { back?: '/lainnya/akun' | '/'; askName?: boolean; rows?: boolean; busy?: boolean; error?: string; ondone?: () => void } = $props();

	let mode = $state<'login' | 'daftar'>('login');
	let email = $state('');
	let password = $state('');
	let name = $state(profile.value.name);
	let showPass = $state(false);
	// Form email baru muncul setelah tombolnya diketuk, supaya pilihan awal cukup dua tombol sejajar.
	let showEmail = $state(false);
	// Di onboarding form muncul di bawah layar: geser pelan supaya kelihatan.
	const reveal = (n: HTMLElement) => void requestAnimationFrame(() => n.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }));
	const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		if (password.length < PASSWORD_MIN && mode === 'daftar') return void (error = accountMessage('password'));
		busy = true;
		try {
			if (mode === 'daftar') {
				if (askName && name.trim()) profile.value = { ...profile.value, name: name.trim().slice(0, 40) };
				await register(email, password);
			} else await login(email, password);
			password = '';
			toast.say(tr('Sudah masuk. Data mulai disinkronkan.', 'Signed in. Syncing your data.'));
			ondone?.();
		} catch (err) {
			error = accountMessage(codeOf(err));
		} finally {
			busy = false;
		}
	}
</script>

{#snippet gIcon()}<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"> <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" /> <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z" /> <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z" /> <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" /> </svg>{/snippet}
{#snippet mIcon()}<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4.5 7.5l7.5 5.5 7.5-5.5" /></svg>{/snippet}
{#if rows}
	<div class="rows">
		<button class="item press" disabled={busy} onclick={() => ((busy = true), location.assign(googleUrl(back)))}>
			<span class="door">{@render gIcon()}</span>
			<span class="tx"><span class="n">Google</span><span class="d">{tr('Tanpa password', 'No password')}</span></span>
		</button>
		<button class="item press" class:on={showEmail} aria-expanded={showEmail} disabled={busy} onclick={() => (showEmail = !showEmail)}>
			<span class="door">{@render mIcon()}</span>
			<span class="tx"><span class="n">Email</span><span class="d">{tr('Pakai password', 'With a password')}</span></span>
		</button>
	</div>
{:else}
	<div class="opts">
		<button class="google press" disabled={busy} onclick={() => ((busy = true), location.assign(googleUrl(back)))}>
			{@render gIcon()}<span>{tr('Lanjut dengan Google', 'Continue with Google')}</span>
		</button>
		{#if !showEmail}
			<button class="google press" disabled={busy} onclick={() => (showEmail = true)}>
				{@render mIcon()}<span>{tr('Lanjut dengan email', 'Continue with email')}</span>
			</button>
		{/if}
	</div>
{/if}
{#if showEmail}
<div class="reveal" {@attach reveal}>
{#if !rows}<div class="or"><span>{tr('atau pakai email', 'or use email')}</span></div>{/if}

<div class="seg" role="tablist" style:--i={mode === 'login' ? 0 : 1}>
	<span class="thumb" aria-hidden="true"></span>
	<button role="tab" aria-selected={mode === 'login'} onclick={() => ((mode = 'login'), (error = ''))}>{tr('Masuk', 'Sign in')}</button>
	<button role="tab" aria-selected={mode === 'daftar'} onclick={() => ((mode = 'daftar'), (error = ''))}>{tr('Daftar', 'Sign up')}</button>
</div>

<form class="form" onsubmit={submit}>
	{#if mode === 'daftar' && askName}
		<label class="field" transition:slide={{ duration: reduce ? 0 : 260 }}>
			<span class="fl">{tr('Nama panggilan', 'Name')} <em>{tr('opsional', 'optional')}</em></span>
			<span class="box">
				<svg class="lead" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.9-3.6 3.9-5.6 7.5-5.6s6.6 2 7.5 5.6" /></svg>
				<input bind:value={name} autocomplete="nickname" maxlength="60" placeholder={tr('Mis. Fatimah', 'e.g. Aisha')} />
			</span>
		</label>
	{/if}
	<label class="field">
		<span class="fl">Email</span>
		<span class="box">
			<svg class="lead" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4.5 7.5l7.5 5.5 7.5-5.5" /></svg>
			<input
				type="email"
				bind:value={email}
				autocomplete="email"
				inputmode="email"
				autocapitalize="off"
				spellcheck="false"
				placeholder="nama@email.com"
				required
			/>
		</span>
	</label>
	<label class="field">
		<span class="fl">Password</span>
		<span class="box">
			<svg class="lead" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>
			<input
				type={showPass ? 'text' : 'password'}
				bind:value={password}
				autocomplete={mode === 'daftar' ? 'new-password' : 'current-password'}
				minlength={mode === 'daftar' ? PASSWORD_MIN : undefined}
				maxlength="128"
				placeholder={mode === 'daftar' ? tr(`Minimal ${PASSWORD_MIN} karakter`, `At least ${PASSWORD_MIN} characters`) : ''}
				required
			/>
			<button type="button" class="eye" aria-label={showPass ? tr('Sembunyikan password', 'Hide password') : tr('Lihat password', 'Show password')} aria-pressed={showPass} onclick={() => (showPass = !showPass)}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" />
					{#if showPass}<path d="M4 20L20 4" />{/if}
				</svg>
			</button>
		</span>
	</label>
	{#if error}<p class="err" role="alert" transition:slide={{ duration: reduce ? 0 : 200 }}>{error}</p>{/if}
	<button class="btn go-btn press" type="submit" disabled={busy}>
		<span>{busy ? tr('Sebentar…', 'One moment…') : mode === 'daftar' ? tr('Buat akun', 'Create account') : tr('Masuk', 'Sign in')}</span>
		{#if !busy}<Icon name="arrowR" size={17} stroke={2.2} />{/if}
	</button>
</form>
</div>
{/if}

<style>
	.google {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		min-height: 50px;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line-strong);
		color: var(--ink);
		font-size: 15px;
		font-weight: 700;
		transition: border-color 0.2s, background 0.2s;
	}
	.google:hover {
		background: var(--sunk);
	}
	.google:disabled {
		opacity: 0.6;
	}
	.opts {
		display: grid;
		gap: 10px;
	}
	/* baris seperti daftar ibadah di onboarding: pintu lengkung kecil, nama, keterangan */
	/* dua ubin berdampingan, seperti pilihan tampilan Al-Qur'an di onboarding */
	.rows {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.rows + .reveal {
		margin-top: 14px;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-radius: 14px;
		background: var(--card);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
		color: var(--ink);
		text-align: left;
		transition:
			border-color 0.25s var(--ease),
			box-shadow 0.25s var(--ease),
			background 0.25s var(--ease);
	}
	.item.on {
		background: color-mix(in srgb, var(--navy-soft) 60%, var(--card));
		border-color: transparent;
		box-shadow: inset 0 0 0 1.5px var(--navy);
	}
	.item:disabled {
		opacity: 0.6;
	}
	.door {
		position: relative;
		width: 34px;
		height: 40px;
		flex: none;
		display: grid;
		place-items: center;
		padding-top: 5px;
		border-radius: 999px 999px 9px 9px;
		background: linear-gradient(180deg, var(--card) -30%, var(--navy-soft) 85%);
		border: 1px solid var(--line);
		color: var(--navy);
	}
	.door :global(svg) {
		width: 17px;
		height: 17px;
	}
	.tx {
		min-width: 0;
		display: grid;
	}
	.door::after {
		content: '';
		position: absolute;
		inset: 3px;
		border-radius: inherit;
		border: 1px solid currentColor;
		opacity: 0.16;
	}
	.door .ic {
		stroke: var(--navy);
	}
	.n {
		font-weight: 700;
		font-size: 14.5px;
	}
	.d {
		font-size: 12px;
		line-height: 1.35;
		color: var(--ink2);
	}
	.opts {
		display: grid;
		gap: 10px;
	}
	.ic {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: var(--ink2);
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.reveal {
		animation: reveal 0.28s var(--ease) both;
	}
	@keyframes reveal {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.reveal {
			animation: none;
		}
	}
	.or {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 16px 2px;
		font-size: 12px;
		color: var(--ink3);
	}
	.or::before,
	.or::after {
		content: '';
		flex: 1;
		border-top: 1px solid var(--line);
	}
	.seg {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 4px;
		border-radius: 13px;
		background: var(--sunk);
	}
	.seg .thumb {
		position: absolute;
		top: 4px;
		bottom: 4px;
		left: 4px;
		width: calc(50% - 4px);
		border-radius: 10px;
		background: var(--card);
		box-shadow: 0 1px 2px rgba(34, 56, 79, 0.08), 0 4px 12px -6px rgba(34, 56, 79, 0.25);
		transform: translateX(calc(var(--i) * 100%));
		transition: transform 0.35s var(--ease);
	}
	.seg button {
		position: relative;
		padding: 9px 0;
		font-size: 14px;
		font-weight: 600;
		color: var(--ink2);
		transition: color 0.2s;
	}
	.seg button[aria-selected='true'] {
		color: var(--ink);
		font-weight: 700;
	}
	.form {
		display: grid;
		gap: 14px;
		margin-top: 16px;
	}
	label {
		display: grid;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
		color: var(--ink2);
	}
	label em {
		font-style: normal;
		font-weight: 500;
		color: var(--ink3);
	}
	.fl {
		padding-left: 2px;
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
	.box:has(.eye) input {
		padding-right: 48px;
	}
	.eye {
		position: absolute;
		right: 4px;
		width: 40px;
		height: 40px;
		display: grid;
		place-items: center;
		border-radius: 10px;
		color: var(--ink2);
	}
	.eye svg {
		width: 19px;
		height: 19px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.eye[aria-pressed='true'] {
		color: var(--navy);
	}
	.go-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		margin-top: 2px;
		box-shadow: 0 8px 20px -10px var(--navy);
	}
	.go-btn :global(svg) {
		transition: transform 0.25s var(--ease);
	}
	.go-btn:hover :global(svg) {
		transform: translateX(3px);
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
	.btn {
		margin: 0;
	}
	.err {
		margin: 0;
	}
	input:focus {
		outline: none;
	}
</style>
