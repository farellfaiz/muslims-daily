<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from './Icon.svelte';

	// Header halaman utama: label + judul, dengan icon besar transparan di kanan sebagai latar.
	// Satu warna palette per halaman. Tombol di kanan (mis. Atur) menumpuk di atas icon lewat z-index.
	let {
		icon,
		tone,
		label,
		title,
		children
	}: {
		icon: IconName;
		tone: 'teal' | 'navy' | 'peach' | 'plum';
		label: string;
		title: string;
		children?: Snippet;
	} = $props();
</script>

<header class="page-head ph {tone}" class:has-end={!!children}>
	<span class="wm"><Icon name={icon} size={64} stroke={1.4} /></span>
	<div class="txt">
		<div class="label">{label}</div>
		<h1>{title}</h1>
	</div>
	{#if children}<div class="end">{@render children()}</div>{/if}
</header>

<style>
	.ph {
		position: relative;
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.teal {
		--t: var(--teal);
		--t-ink: var(--teal-ink);
		--t-op: 0.22;
	}
	.navy {
		--t: var(--navy);
		--t-ink: var(--navy);
		--t-op: 0.18;
	}
	.peach {
		--t: var(--peach);
		--t-ink: var(--peach-ink);
		--t-op: 0.35;
	}
	.plum {
		--t: var(--plum);
		--t-ink: var(--plum-ink);
		--t-op: 0.24;
	}
	.wm {
		position: absolute;
		right: 0;
		top: 12px;
		z-index: 0;
		display: flex;
		color: var(--t);
		opacity: var(--t-op);
		pointer-events: none;
	}
	.txt,
	.end {
		position: relative;
		z-index: 1;
	}
	.txt {
		flex: 1;
		min-width: 0;
	}
	.label {
		color: var(--t-ink);
	}
	/* ada tombol di kanan: judul mengecil sedikit di layar sempit supaya tetap satu baris */
	.has-end h1 {
		font-size: clamp(22px, 6.6vw, 28px);
	}
	.end {
		flex: none;
	}
</style>
