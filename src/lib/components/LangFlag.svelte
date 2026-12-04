<script lang="ts">
	// Bendera pilihan bahasa (Indonesia, Inggris). Digambar langsung di sini, bukan file dari /flags/, supaya
	// sudah tampil di layar sambutan walau belum pernah online (file bendera tidak ikut precache).
	// Bentuk bingkainya (kotak bulat, pil) diatur pemakainya; bendera mengisi penuh dan terpotong di tengah.
	let { code }: { code: string } = $props();
	const uid = $props.id();
</script>

<svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
	{#if code === 'en'}
		<defs>
			<clipPath id="{uid}-t"><path d="M30 15h30v15zv15H0zH0V0zV0h30z" /></clipPath>
		</defs>
		<rect width="60" height="30" fill="#012169" />
		<path d="M0 0l60 30M60 0L0 30" stroke="#fff" stroke-width="6" />
		<path d="M0 0l60 30M60 0L0 30" clip-path="url(#{uid}-t)" stroke="#c8102e" stroke-width="4" />
		<path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10" />
		<path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6" />
	{:else}
		<rect width="60" height="15" fill="#e70011" />
		<rect y="15" width="60" height="15" fill="#fff" />
	{/if}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
