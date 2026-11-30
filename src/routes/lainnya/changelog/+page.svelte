<script lang="ts">
	import SubPage from '#lib/components/SubPage.svelte';
	import { locale, tr } from '#lib/i18n.svelte.ts';

	let { data } = $props();

	const dateOf = (iso: string) =>
		iso
			? new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${iso}T12:00:00`))
			: '';
</script>

<SubPage
	title="Changelog"
	sub={tr(
		'Yang baru di tiap versi Muslims Daily.',
		"What's new in each version of Muslims Daily. Notes are in Indonesian."
	)}
>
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
					<ul>
						{#each r.notes as item, k (k)}
							<li lang="id">
								{#each item as part, pi (pi)}{#if part.k === 'bold'}<strong>{part.v}</strong>{:else}{part.v}{/if}{/each}
							</li>
						{/each}
					</ul>
				</section>
			</li>
		{/each}
	</ol>
</SubPage>

<style>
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
	ul {
		margin: 8px 0 0;
		padding-left: 18px;
	}
	ul li {
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--ink2);
		margin: 4px 0;
	}
	ul li::marker {
		color: var(--ink3);
	}
	strong {
		color: var(--ink);
	}
</style>
