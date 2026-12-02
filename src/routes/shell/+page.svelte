<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	// Dibuka langsung di /shell: tidak ada isinya, jadi arahkan ke Beranda.
	onMount(() => goto('/', { replaceState: true }));
</script>
