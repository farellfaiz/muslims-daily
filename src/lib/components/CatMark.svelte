<script lang="ts">
	import CatIcon from './CatIcon.svelte';

	/**
	 * Ikon kategori besar, miring, dan samar di sudut kanan bawah kartu, ditambah pendar lembut.
	 * Mengisi ruang kosong kartu kategori dan kartu doa. Kartu induknya perlu
	 * position: relative, overflow: hidden, dan isolation: isolate.
	 */
	let { slug, alt = false }: { slug: string; alt?: boolean } = $props();
</script>

<span class="mark" class:alt aria-hidden="true">
	<span class="ic"><CatIcon {slug} size={100} /></span>
</span>

<style>
	.mark {
		--tint: var(--navy-soft);
		--ink-t: var(--navy);
		position: absolute;
		z-index: -1;
		inset: 0;
		pointer-events: none;
	}
	.mark.alt {
		--tint: var(--peach-soft);
		--ink-t: var(--peach-ink);
	}
	.mark::before {
		content: '';
		position: absolute;
		right: -24px;
		bottom: -24px;
		width: 92px;
		height: 92px;
		border-radius: 50%;
		background: radial-gradient(circle, var(--tint), transparent 70%);
		opacity: 0.45;
	}
	.ic {
		position: absolute;
		right: -26px;
		bottom: -30px;
		display: grid;
		color: var(--ink-t);
		opacity: 0.09;
		transform: rotate(-14deg);
		transition:
			transform 0.5s var(--ease),
			opacity 0.3s;
	}
	.ic :global(svg) {
		stroke-width: 1;
	}
	:global(:hover) > .mark .ic {
		transform: rotate(-6deg) scale(1.06);
		opacity: 0.13;
	}
</style>
