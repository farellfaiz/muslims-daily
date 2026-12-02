<script lang="ts">
	import { dateFormat } from '#lib/date.ts';
	import SubPage from '#lib/components/SubPage.svelte';
	import UpdateCheck from '#lib/components/UpdateCheck.svelte';
	import { locale, tr } from '#lib/i18n.svelte.ts';

	let { data } = $props();

	// Label pill selalu berbahasa Inggris; isi catatan tetap berbahasa Indonesia seperti di CHANGELOG.md.
	const GROUPS: Record<string, { label: string; tone: string }> = {
		Baru: { label: 'New', tone: 'peach' },
		Diubah: { label: 'Changed', tone: 'navy' },
		Diperbaiki: { label: 'Fix', tone: 'gold' }
	};
	const group = (t: string) => GROUPS[t] ?? { label: t, tone: 'navy' };

	const dateOf = (iso: string) =>
		iso
			? dateFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${iso}T12:00:00`))
			: '';
</script>

<SubPage
	title="Changelog"
	sub={tr(
		'Apa saja yang baru dan berubah di tiap versi Muslims Daily.',
		"What's new and what changed in each version of Muslims Daily. Notes are in Indonesian."
	)}
>
	<div class="upd"><UpdateCheck /></div>
	<ol class="tl">
		{#each data.releases as r, i (r.version)}
			<li class="rel">
				<span class="dot" class:now={r.version === __APP_VERSION__} aria-hidden="true"></span>
				<section class="card body">
					<header class="rh">
						<span class="ver num">v{r.version}</span>
						{#if r.version === __APP_VERSION__}
							<span class="chip cur">{tr('Versi kamu', 'Your version')}</span>
						{:else if i === 0}
							<span class="chip cur">{tr('Terbaru', 'Latest')}</span>
						{/if}
						<span class="date">{dateOf(r.date)}</span>
					</header>
					{#each r.groups as g, gi (gi)}
						{#if g.title}
							<div class="gt t-{group(g.title).tone}">{group(g.title).label}</div>
						{/if}
						<ul class="t-{group(g.title).tone}">
							{#each g.items as item, k (k)}
								<li lang="id">
									{#each item as part, pi (pi)}{#if part.k === 'code'}<code>{part.v}</code>{:else if part.k === 'bold'}<strong
												>{part.v}</strong
											>{:else}{part.v}{/if}{/each}
								</li>
							{/each}
						</ul>
					{/each}
				</section>
			</li>
		{/each}
	</ol>
</SubPage>

<style>
	.upd {
		margin: 18px 0 6px;
	}
	/* garis waktu: titik per versi di sisi kiri, versi yang sedang dipakai diberi titik peach */
	.tl {
		list-style: none;
		margin: 0;
		padding: 0 0 0 18px;
		position: relative;
	}
	.tl::before {
		content: '';
		position: absolute;
		left: 5px;
		top: 18px;
		bottom: 18px;
		width: 2px;
		border-radius: 2px;
		background: var(--line-strong);
	}
	.rel {
		position: relative;
		margin-bottom: 12px;
	}
	.dot {
		position: absolute;
		left: -18px;
		top: 18px;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--card);
		border: 2px solid var(--navy);
	}
	.dot.now {
		background: var(--peach);
		border-color: var(--peach);
		box-shadow: 0 0 0 4px var(--peach-soft);
	}
	.body {
		padding: 14px 16px 12px;
	}
	.rh {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
		margin-bottom: 4px;
	}
	.ver {
		font-family: var(--f-disp);
		font-size: 20px;
		font-weight: 500;
		letter-spacing: -0.01em;
	}
	.chip {
		padding: 2px 8px;
		border-radius: 999px;
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.cur {
		background: var(--peach-soft);
		color: var(--peach-ink);
	}
	.date {
		margin-left: auto;
		font-size: 12px;
		color: var(--ink3);
		white-space: nowrap;
	}
	.gt {
		display: inline-block;
		margin-top: 10px;
		padding: 3px 9px;
		border-radius: 8px;
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.gt.t-peach {
		background: var(--peach-soft);
		color: var(--peach-ink);
	}
	.gt.t-gold {
		background: var(--gold-soft);
		color: var(--gold-ink);
	}
	ul {
		--bul: var(--navy);
		margin: 6px 0 0;
		padding: 0;
		list-style: none;
	}
	ul.t-peach {
		--bul: var(--peach);
	}
	ul.t-gold {
		--bul: var(--gold);
	}
	ul li {
		position: relative;
		padding-left: 17px;
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--ink2);
		margin: 5px 0;
	}
	/* titik padat sewarna label kelompoknya (Baru/Diubah/Diperbaiki), sejajar baris pertama */
	ul li::before {
		content: '';
		position: absolute;
		left: 3px;
		top: calc(0.775em - 3px);
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--bul);
		box-shadow: 0 0 0 2.5px color-mix(in srgb, var(--bul) 18%, transparent);
	}
	code {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.86em;
		padding: 1px 5px;
		border-radius: 6px;
		background: var(--sunk);
		color: var(--ink);
		word-break: break-word;
	}
	strong {
		color: var(--ink);
	}
</style>
