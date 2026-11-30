<script lang="ts">
	import { flagUrl, logoUrl, nearestWilayah, wilayahById } from '#lib/wilayah.ts';

	/**
	 * Lambang lokasi jadwal di kepala kartu jadwal (Lainnya):
	 * - kabupaten/kota dari daftar: lambang daerahnya, atau bendera Indonesia bila lambangnya tidak ada;
	 * - GPS di Indonesia: lambang daerah terdekat (paling jauh 40 km), selain itu bendera Indonesia;
	 * - GPS di luar Indonesia: bendera negaranya (bulat);
	 * - selebihnya (mis. di laut, atau data belum termuat): pintu lengkung seperti ikon aplikasi.
	 * Negara dari GPS ditentukan offline oleh country-coder, yang hanya dimuat saat lokasi GPS dipakai.
	 */
	let { place, lat, lng }: { place: string; lat: number; lng: number } = $props();

	type Badge = { kind: 'logo' | 'flag'; src: string } | null;
	let badge = $state<Badge>(null);
	let failed = $state(false);

	$effect(() => {
		const p = place;
		const la = lat;
		const ln = lng;
		failed = false;
		let alive = true;
		resolve(p, la, ln).then(
			(b) => alive && (badge = b),
			() => alive && (badge = null)
		);
		return () => (alive = false);
	});

	async function resolve(p: string, la: number, ln: number): Promise<Badge> {
		if (p !== 'gps') {
			const w = wilayahById(p);
			if (!w) return null;
			return w.logo ? { kind: 'logo', src: logoUrl(w) } : { kind: 'flag', src: flagUrl('id') };
		}
		const { iso1A2Code } = await import('@rapideditor/country-coder');
		const iso = iso1A2Code([ln, la]);
		if (!iso) return null;
		if (iso !== 'ID') return { kind: 'flag', src: flagUrl(iso) };
		const w = nearestWilayah(la, ln);
		return w?.logo ? { kind: 'logo', src: logoUrl(w) } : { kind: 'flag', src: flagUrl('id') };
	}
</script>

{#if badge && !failed}
	<img
		class="b {badge.kind}"
		src={badge.src}
		alt=""
		width={badge.kind === 'flag' ? 34 : 36}
		height={badge.kind === 'flag' ? 34 : 40}
		decoding="async"
		onerror={() => (failed = true)}
	/>
{:else}
	<svg class="b door" viewBox="0 0 34 40" aria-hidden="true">
		<path d="M3 40V18C3 9 10 4 17 1C24 4 31 9 31 18V40Z" fill="#d3e4f3" />
		<circle cx="20" cy="18" r="4" fill="#eda07d" />
		<path d="M3 40V32C10 28 22 28 31 31V40Z" fill="#fdf3ea" />
		<path d="M3 40V18C3 9 10 4 17 1C24 4 31 9 31 18V40" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" />
	</svg>
{/if}

<style>
	.b {
		flex: none;
		display: block;
	}
	.door {
		width: 30px;
		height: 36px;
	}
	/* lambang: bentuknya beragam, jadi dimuat utuh di kotak tetap */
	.logo {
		width: 36px;
		height: 40px;
		object-fit: contain;
		filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.12));
	}
	.flag {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		object-fit: cover;
		box-shadow:
			0 0 0 2px var(--card),
			0 1px 3px rgb(0 0 0 / 0.18);
	}
</style>
