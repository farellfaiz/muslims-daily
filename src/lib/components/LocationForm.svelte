<script lang="ts">
	import Icon from './Icon.svelte';
	import Picker from './Picker.svelte';
	import { WILAYAH, wilayahById, wilayahName } from '#lib/wilayah.ts';
	import { tr } from '#lib/i18n.svelte.ts';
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

	// Lokasi GPS hanya dipakai untuk menghitung jadwal di perangkat. Tidak dikirim ke mana pun.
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
</script>

<div class="loc">
	<Icon name="pin" />
	<div class="grow">
		<div class="v">{s.place === 'gps' ? tr('Lokasi saya', 'My location') : s.label}</div>
		<div class="sub num">{s.lat.toFixed(4)}, {s.lng.toFixed(4)}</div>
	</div>
</div>
<button class="btn press" onclick={useGps} disabled={locating}>
	<Icon name="locate" size={18} />{locating ? tr('Mencari lokasi…', 'Finding your location…') : tr('Gunakan lokasi saya', 'Use my location')}
</button>
<div class="field">
	<span class="label">{tr('Atau pilih kabupaten/kota', 'Or pick a regency or city')}</span>
	<Picker
		label={tr('Kabupaten/kota', 'Regency or city')}
		options={cityOptions}
		value={current}
		placeholder={tr('Lokasi saya (GPS)', 'My location (GPS)')}
		searchable
		searchPlaceholder={tr('Cari kabupaten, kota, atau provinsi', 'Search regencies, cities, or provinces')}
		onchange={pickCity}
	/>
</div>
<p class="hint">
	{tr(
		'Lokasi hanya dipakai menghitung jadwal di HP kamu. Tidak dikirim ke server mana pun.',
		'Your location is only used to calculate prayer times on your phone. It is never sent to any server.'
	)}
</p>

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
	.field .label {
		display: block;
		margin-bottom: 6px;
	}
	.hint {
		font-size: 12px;
		color: var(--ink3);
		margin: 12px 0 0;
		line-height: 1.5;
	}
</style>
