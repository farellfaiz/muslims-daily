<script lang="ts">
	import Icon from './Icon.svelte';
	import Picker from './Picker.svelte';
	import PlaceBadge from './PlaceBadge.svelte';
	import { WILAYAH, wilayahById, wilayahName } from '#lib/wilayah.ts';
	import { placeLabel, tr } from '#lib/i18n.svelte.ts';
	import { settings, toast } from '#lib/state/app.svelte.ts';

	/** Pilihan lokasi jadwal salat: GPS atau semua kabupaten/kota. Dipakai halaman Lokasi dan onboarding. */
	const s = $derived(settings.value);
	let locating = $state(false);
	function pickCity(id: string) {
		const w = wilayahById(id);
		if (!w) return;
		const name = wilayahName(w);
		settings.value = { ...s, place: w.id, label: name, lat: w.lat, lng: w.lng };
		toast.say(tr(`Lokasi diganti ke ${name}`, `Location changed to ${name}`));
	}

	// Lokasi GPS dipakai menghitung jadwal di perangkat. Hanya bila notifikasi adzan dinyalakan, versi yang
	// dibulatkan (~1 km) ikut dikirim ke server push (lihat src/lib/state/push.svelte.ts).
	function useGps() {
		if (!navigator.geolocation) return toast.say(tr('Browser ini tidak mendukung lokasi', "This browser doesn't support location"));
		locating = true;
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				locating = false;
				const lat = Math.round(pos.coords.latitude * 1e4) / 1e4;
				const lng = Math.round(pos.coords.longitude * 1e4) / 1e4;
				settings.value = { ...s, place: 'gps', label: 'Lokasi saya', lat, lng };
				toast.say(tr('Jadwal memakai lokasi kamu', 'Prayer times now use your location'));
			},
			() => {
				locating = false;
				toast.say(tr('Izin lokasi ditolak. Pilih kota dari daftar.', 'Location access was denied. Pick a city from the list.'));
			},
			{ enableHighAccuracy: false, timeout: 10000, maximumAge: 3600000 }
		);
	}

	// label lengkap ("Kota Bogor" / "Kabupaten Bogor") dan provinsi sebagai subjudul, yang ikut dicari
	const cityOptions = WILAYAH.map((w) => ({ value: w.id, label: wilayahName(w), sub: w.prov }));
	// id lama ("bogor") tetap menunjuk ke pilihan yang benar
	const current = $derived(s.place === 'gps' ? '' : (wilayahById(s.place)?.id ?? s.place));
	// subjudul kartu: provinsi untuk kabupaten/kota, koordinat untuk GPS.
	// Jakarta satu entri untuk seluruh provinsi DKI Jakarta, jadi subjudulnya "Seluruh wilayah".
	const prov = $derived.by(() => {
		if (s.place === 'gps') return '';
		const p = wilayahById(s.place)?.prov ?? '';
		return s.place === 'jakarta' ? tr('Seluruh wilayah', 'Whole region') : p;
	});
	// hint: catatan privasi lokasi. Onboarding mematikannya (adzan belum mungkin menyala di sana; penjelasan lengkap ada di halaman Adzan).
	let { hint = true }: { hint?: boolean } = $props();
</script>

<!-- lokasi terpilih: lambang daerahnya (skeleton selama dimuat), nama, dan provinsi -->
<div class="loc">
	<PlaceBadge place={s.place} lat={s.lat} lng={s.lng} />
	<div class="grow">
		<div class="v">{placeLabel(s)}</div>
		<div class="sub" class:num={!prov}>{prov || `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`}</div>
	</div>
	<span class="pi" aria-hidden="true"><Icon name="pin" size={15} /></span>
</div>
<button class="btn press" onclick={useGps} disabled={locating}>
	<Icon name="locate" size={18} />{locating ? tr('Mencari lokasi…', 'Finding your location…') : tr('Gunakan lokasi saya', 'Use my location')}
</button>
<div class="field">
	<div class="fh">
		<span class="label">{tr('Atau cari kabupaten/kota', 'Or search a regency or city')}</span>
		<span class="cnt num">{tr(`${WILAYAH.length} daerah`, `${WILAYAH.length} places`)}</span>
	</div>
	<!-- nilai terpilih sudah tampil di kartu atas, jadi tombolnya berupa ajakan mencari -->
	<Picker
		label={tr('Kabupaten/kota', 'Regency or city')}
		options={cityOptions}
		value={current}
		icon="search"
		prompt={tr('Cari nama daerah atau provinsi', 'Search a place or province')}
		searchable
		searchPlaceholder={tr('Cari kabupaten, kota, atau provinsi', 'Search regencies, cities, or provinces')}
		onchange={pickCity}
	/>
</div>
{#if hint}
<p class="hint">
	<span class="hi" aria-hidden="true"><Icon name="device" size={15} /></span>
	<span>
		{tr(
			'Lokasi dipakai menghitung jadwal di HP kamu. Kalau notifikasi adzan dinyalakan, lokasi yang sudah dibulatkan (sekitar 1 km) ikut dikirim ke server, supaya notifikasi tetap datang walau aplikasi ditutup.',
			'Your location is used to calculate prayer times on your phone. If you turn on adhan notifications, a rounded location (about 1 km) is sent to our server so notifications still arrive when the app is closed.'
		)}
	</span>
</p>
{/if}
<style>
	.grow {
		flex: 1;
		min-width: 0;
	}
	.loc {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 12px 0;
		padding: 10px 12px;
		border-radius: 16px;
		background: var(--card);
		border: 1px solid var(--line);
		color: var(--navy);
	}
	.pi {
		flex: none;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--navy-soft);
		color: var(--navy);
	}
	.v {
		font-weight: 700;
		font-size: 14.5px;
		color: var(--ink);
	}
	.sub {
		display: block;
		font-size: 12px;
		color: var(--ink2);
		margin-top: 2px;
		line-height: 1.5;
	}
	.btn {
		width: 100%;
		height: 46px;
		border-radius: 14px;
		background: var(--navy);
		color: var(--on-navy);
		font-weight: 700;
		font-size: 14px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}
	.btn:disabled {
		opacity: 0.6;
	}
	.field {
		display: block;
		margin-top: 14px;
	}
	.fh {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 6px;
	}
	.cnt {
		font-size: 11.5px;
		font-weight: 700;
		color: var(--ink3);
	}
	/* catatan privasi: kotak lembut dengan ikon HP, bukan teks lepas */
	.hint {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		margin: 12px 0 0;
		padding: 10px 12px;
		border-radius: 14px;
		background: color-mix(in srgb, var(--teal-soft) 55%, var(--card));
		font-size: 12px;
		line-height: 1.5;
		color: var(--ink2);
	}
	.hi {
		flex: none;
		width: 26px;
		height: 26px;
		display: grid;
		place-items: center;
		border-radius: 9px;
		background: var(--teal-soft);
		color: var(--teal-ink);
	}
</style>
