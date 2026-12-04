/**
 * Tour aplikasi: langkah-langkah dan hitungan posisi kartu penjelasnya.
 * Tanpa akses DOM supaya bisa dites; komponen Tour.svelte yang mengukur dan menggambar.
 *
 * Ada dua versi: singkat (hal utama) dan lengkap (semua fitur). Tiap langkah menyorot elemen dengan atribut `data-tour="<target>"` di halaman `route`
 * (tanpa `route`: elemen yang ada di semua halaman, mis. navigasi bawah).
 */

export interface TourStep {
	route?: string;
	target: string;
	title: string;
	body: string;
	/** padanan bahasa Inggris; dipilih komponen sesuai bahasa aktif */
	titleEn: string;
	bodyEn: string;
	/** elemen yang hanya ada pada keadaan tertentu (mis. ibadah tertentu dicatat): bila tidak ada, cepat dilewati */
	optional?: boolean;
	/** sorot elemen ini bila target tidak ada (mis. bulan hanya tampil saat malam) */
	fallback?: string;
	/** minta halaman membuka sesuatu selama langkah ini (event tour:open / tour:close), mis. lembar Target ibadah */
	open?: string;
}

export type TourMode = 'short' | 'full';

const S = {
	hero: {
		route: '/',
		target: 'hero',
		title: 'Jadwal salat',
		body: 'Hitung mundur ke salat berikutnya. Warna langitnya ikut waktu asli, dari Subuh sampai malam.',
		titleEn: 'Prayer times',
		bodyEn: 'Counts down to the next prayer. The sky follows the real time of day, from Fajr to night.'
	},
	bulan: {
		route: '/',
		target: 'bulan-card',
		open: 'bulan',
		title: 'Fase bulan',
		body: 'Fase bulan hari ini: berapa persen terang, umur bulan, dan kapan bulan baru. Saat malam, tap bulan di langit buat membukanya. Bantu buat puasa Ayyamul bidh.',
		titleEn: 'Moon phase',
		bodyEn: "Today's moon phase: how lit it is, its age, and when the next new moon is. At night, tap the moon in the sky to open it. Handy for Ayyamul bidh fasts."
	},
	lokasi: {
		route: '/',
		target: 'lokasi',
		title: 'Lokasi',
		body: 'Tap di sini buat ganti kota atau pakai GPS, biar jadwalnya sesuai tempat kamu.',
		titleEn: 'Location',
		bodyEn: 'Tap here to change your city or use GPS, so the times match where you are.'
	},
	menu: {
		route: '/',
		target: 'menu',
		title: 'Menu',
		body: "Jalan pintas ke doa, dzikir, Al-Qur'an, dan arah kiblat.",
		titleEn: 'Menu',
		bodyEn: 'Shortcuts to duas, dhikr, the Quran, and the Qibla direction.'
	},
	catatan: {
		route: '/',
		target: 'catatan',
		title: 'Catatan salat',
		body: 'Tap salat yang sudah kamu kerjakan, centangnya ikut warna langit waktunya. Salat berikutnya disorot dengan hitung mundur.',
		titleEn: 'Prayer log',
		bodyEn: "Tap each prayer once you've prayed; the tick takes on the colour of that time's sky. The next prayer is highlighted with a countdown."
	},
	target: {
		route: '/',
		target: 'pilih-target',
		title: 'Target ibadah',
		body: "Pilih ibadah yang mau kamu jaga: salat sunnah, Al-Qur'an, puasa, sedekah. Ini mengatur yang tampil di Laporan. Buka lagi kapan saja lewat tombol di samping Catatan ibadah.",
		titleEn: 'Worship goals',
		bodyEn: 'Pick what you want to keep up: sunnah prayers, Quran, fasting, charity. This shapes what your Report shows. Reopen it anytime from the button next to Worship log.',
		open: 'target'
	},
	ibadah: {
		route: '/',
		target: 'ibadah',
		title: 'Ibadah hari ini',
		body: 'Tiap pintu satu ibadah. Garis tepinya terisi sesuai progres, pintunya penuh berwarna kalau selesai. Tap Track progress buat mencatat.',
		titleEn: "Today's worship",
		bodyEn: 'Each door is one act of worship. Its edge fills with your progress and the door turns solid when done. Tap Track progress to log.',
		optional: true
	},
	harian: {
		route: '/',
		target: 'harian',
		title: 'Ayat dan doa hari ini',
		body: 'Satu ayat dan satu doa pilihan yang berganti tiap hari. Geser buat pindah kartu.',
		titleEn: 'Verse and dua of the day',
		bodyEn: 'A verse and a dua that change every day. Swipe to switch cards.'
	},
	cariSurat: {
		route: '/quran',
		target: 'cari-surat',
		title: 'Cari surat atau ayat',
		body: 'Ketik nama surat, atau langsung nomor ayat seperti 2:255 atau "baqarah 255".',
		titleEn: 'Find a surah or verse',
		bodyEn: 'Type a surah name, or jump straight to a verse like 2:255 or "baqarah 255".'
	},
	quranTab: {
		route: '/quran',
		target: 'quran-tab',
		title: 'Surat, juz, dan bookmark',
		body: 'Lihat per surat atau per juz. Ayat yang kamu simpan muncul di tab Bookmark.',
		titleEn: 'Surahs, juz, and bookmarks',
		bodyEn: 'Browse by surah or by juz. Verses you save show up in the Bookmark tab.'
	},
	surat: {
		route: '/quran/1',
		target: 'surat',
		title: 'Halaman surat',
		body: 'Di kepala surat ada nomor surat dan jumlah ayatnya. Tampilan Latin, terjemahan, dan per kata bisa diatur di bilah atas.',
		titleEn: 'Surah page',
		bodyEn: 'The header shows the surah number and its verse count. Toggle transliteration, translation, and word by word from the top bar.'
	},
	pilihAyat: {
		route: '/quran/1',
		target: 'pilih-ayat',
		title: 'Pilih ayat',
		body: 'Lompat ke ayat mana pun: ketik nomornya, pakai pintasan awal juz, atau pilih dari kisi.',
		titleEn: 'Pick a verse',
		bodyEn: 'Jump to any verse: type its number, use the juz shortcuts, or pick it from the grid.'
	},
	nomorAyat: {
		route: '/quran/1',
		target: 'nomor-ayat',
		title: 'Menu ayat',
		body: 'Tap nomor ayat buat mulai baca dari ayat itu, simpan ke bookmark, atau salin ayatnya.',
		titleEn: 'Verse menu',
		bodyEn: 'Tap a verse number to start reading from there, save it to bookmarks, or copy it.'
	},
	mulaiBaca: {
		route: '/quran/1',
		target: 'mulai-baca',
		title: 'Sesi baca',
		body: 'Tap Mulai baca buat track progress. Ayat yang kamu lewati selama sesi tercatat, lalu simpan ke Laporan saat Selesai.',
		titleEn: 'Reading session',
		bodyEn: 'Tap Start reading to track progress. Verses you pass during the session are counted, then save them to your Report when you finish.',
		optional: true
	},
	mushaf: {
		route: '/quran/mushaf',
		target: 'mushaf',
		title: 'Mode Mushaf',
		body: 'Satu layar satu halaman, seperti mushaf cetak. Geser ke kanan buat halaman berikutnya, lalu tap ayat mana pun buat lihat terjemahan, bookmark, atau mulai baca dari situ.',
		titleEn: 'Mushaf mode',
		bodyEn: 'One page per screen, like a printed mushaf. Swipe right for the next page, and tap any verse for its translation, a bookmark, or to start reading from there.'
	},
	pilihHalaman: {
		route: '/quran/mushaf',
		target: 'pilih-halaman',
		title: 'Pilih halaman',
		body: 'Tap judul atau nomor halaman di bawah buat lompat ke halaman, surat, juz, atau bookmark.',
		titleEn: 'Pick a page',
		bodyEn: 'Tap the title or the page number at the bottom to jump to a page, surah, juz, or bookmark.'
	},
	layarPenuh: {
		route: '/quran/mushaf',
		target: 'layar-penuh',
		title: 'Layar penuh',
		body: 'Sembunyikan bilah atas dan navigasi biar fokus baca. Keluar lewat tombol bulat di pojok halaman.',
		titleEn: 'Full screen',
		bodyEn: 'Hide the top bar and navigation to focus on reading. Exit with the round button at the corner of the page.'
	},
	sesiHalaman: {
		route: '/quran/mushaf',
		target: 'mulai-baca',
		title: 'Sesi baca',
		body: 'Tap Mulai baca buat track progress. Halaman yang kamu balik ke depan ikut tercatat, lalu simpan ke Laporan saat Selesai.',
		titleEn: 'Reading session',
		bodyEn: 'Tap Start reading to track progress. Pages you turn forward are counted, then save them to your Report when you finish.',
		optional: true
	},
	doa: {
		route: '/doa',
		target: 'doa',
		title: 'Kumpulan doa',
		body: 'Ratusan doa per kategori, lengkap dengan Arab, latin, dan terjemahan. Bisa di-search, disimpan ke favorit, atau dikelompokkan jadi koleksi sendiri.',
		titleEn: 'Dua collection',
		bodyEn: 'Hundreds of duas by category, with Arabic, transliteration, and translation. Search them, save favourites, or group them into your own collections.'
	},
	dzikir: {
		route: '/dzikir',
		target: 'dzikir',
		open: 'dzikir-pagi',
		title: 'Dzikir',
		body: 'Pilih dzikir setelah salat atau pagi dan petang; waktunya mengikuti langit. Tap tombol di bawah tiap selesai baca, hitungannya jalan sendiri.',
		titleEn: 'Dhikr',
		bodyEn: 'Pick after-prayer or morning and evening dhikr. Tap the button below after each recitation and it keeps count for you.'
	},
	overview: {
		route: '/tracker',
		target: 'overview',
		title: 'Laporan',
		body: 'Ringkasan ibadahmu per pekan atau per bulan. Geser atau pakai panah buat lihat pekan dan bulan sebelumnya.',
		titleEn: 'Report',
		bodyEn: 'A summary of your worship by week or by month. Swipe or use the arrows to see earlier weeks and months.',
		optional: true
	},
	tabIbadah: {
		route: '/tracker',
		target: 'tab-ibadah',
		title: 'Detail per ibadah',
		body: "Tiap ibadah punya halamannya sendiri: salat, Al-Qur'an dengan peta 30 juz, kalender puasa dengan tanggal Hijriah, dan sedekah.",
		titleEn: 'Details per worship',
		bodyEn: 'Each act of worship has its own page: prayers, the Quran with a 30-juz map, a fasting calendar with Hijri dates, and charity.',
		optional: true
	},
	jadwal: {
		route: '/lainnya',
		target: 'jadwal',
		title: 'Pengaturan jadwal',
		body: 'Ganti lokasi, metode perhitungan, mazhab Ashar, dan koreksi menit kalau jadwal di masjid sekitarmu beda sedikit.',
		titleEn: 'Prayer time settings',
		bodyEn: 'Change your location, calculation method, Asr school, and minute adjustments if your local mosque differs slightly.'
	},
	huruf: {
		route: '/lainnya',
		target: 'huruf',
		title: 'Huruf Arab dan tampilan',
		body: 'Pilih jenis dan ukuran huruf Arab, lalu atur tema terang atau dark mode dan bahasa.',
		titleEn: 'Arabic font and display',
		bodyEn: 'Choose the Arabic font and size, then set light or dark mode and the language.'
	},
	tampilanQuran: {
		route: '/lainnya',
		target: 'tampilan-quran',
		title: "Tampilan Al-Qur'an",
		body: 'Pilih Scroll buat baca per surat dengan terjemahan, atau Mushaf buat satu layar satu halaman. Bisa diganti kapan saja.',
		titleEn: 'Quran view',
		bodyEn: 'Pick Scroll to read by surah with translation, or Mushaf for one page per screen. Switch anytime.'
	},
	backup: {
		route: '/lainnya',
		target: 'backup',
		title: 'Backup',
		body: 'Semua catatan cuma tersimpan di HP kamu. Simpan backup sesekali biar aman kalau ganti HP.',
		titleEn: 'Backup',
		bodyEn: 'Everything is stored only on your phone. Save a backup now and then so it stays safe if you switch phones.'
	},
	nav: {
		target: 'nav',
		title: 'Navigasi',
		body: 'Pindah halaman dari sini: Beranda, Laporan, Quran, Doa, dan Lainnya.',
		titleEn: 'Navigation',
		bodyEn: 'Switch pages from here: Home, Report, Quran, Duas, and More.'
	},
	tour: {
		route: '/lainnya',
		target: 'tour',
		title: 'Mau ulang tour?',
		body: 'Tour ini bisa kamu buka lagi kapan saja dari sini, singkat atau lengkap. Selamat beribadah!',
		titleEn: 'Want the tour again?',
		bodyEn: 'You can open this tour again from here anytime, short or full. May Allah accept your worship!'
	}
} satisfies Record<string, TourStep>;

/** Tour singkat: hal-hal utama saja. */
export const TOUR_SHORT: TourStep[] = [S.hero, S.catatan, S.ibadah, S.menu, S.nav, S.tour];

/** Langkah Al-Qur'an per tampilan: layar surat (Scroll) atau halaman mushaf. */
const QURAN_STEPS = {
	gulir: [S.surat, S.pilihAyat, S.nomorAyat, S.mulaiBaca],
	mushaf: [S.mushaf, S.pilihHalaman, S.layarPenuh, S.sesiHalaman]
} satisfies Record<ReadView, TourStep[]>;

export type ReadView = 'gulir' | 'mushaf';

const full = (view: ReadView): TourStep[] => [
	S.hero,
	S.bulan,
	S.lokasi,
	S.catatan,
	S.target,
	S.ibadah,
	S.harian,
	S.cariSurat,
	S.quranTab,
	...QURAN_STEPS[view],
	S.doa,
	S.dzikir,
	S.overview,
	S.tabIbadah,
	S.jadwal,
	S.huruf,
	S.tampilanQuran,
	S.backup,
	S.nav,
	S.tour
];

/** Tour lengkap: semua fitur satu per satu, dari Beranda, Al-Qur'an, Doa, Dzikir, Laporan, sampai Lainnya.
 * Langkah Al-Qur'an mengikuti tampilan baca, karena layar surat langsung pindah ke mushaf di mode Mushaf. */
export const TOUR_FULL: TourStep[] = full('gulir');
export const TOUR_FULL_MUSHAF: TourStep[] = full('mushaf');

export const tourSteps = (mode: TourMode, view: ReadView = 'gulir') => (mode === 'short' ? TOUR_SHORT : view === 'mushaf' ? TOUR_FULL_MUSHAF : TOUR_FULL);

export interface Box {
	top: number;
	left: number;
	width: number;
	height: number;
}

/** Jarak sorotan dari tepi elemen. */
export const PAD = 8;
/** Jarak kartu dari sorotan dan dari tepi layar. */
export const GAP = 12;

/**
 * Posisi atas kartu penjelas: di bawah sorotan bila muat, di atasnya bila tidak,
 * dan bila dua-duanya tidak muat (elemen hampir setinggi layar, mis. hero) kartu menempel di atas
 * layar. Bagian atas elemen besar biasanya hiasan, isi pentingnya (mis. hitung mundur) di bawah.
 * `bottomInset` = ruang yang tertutup navigasi bawah, supaya kartu tidak tertindih.
 */
export function cardTop(spot: Box, cardH: number, viewH: number, bottomInset = 0): number {
	const below = spot.top + spot.height + GAP;
	if (below + cardH <= viewH - bottomInset - GAP) return below;
	const above = spot.top - GAP - cardH;
	if (above >= GAP) return above;
	return GAP;
}

/** Kotak sorotan: elemen ditambah PAD, dipotong supaya tetap di dalam layar. */
export function spotlight(el: Box, viewW: number, viewH: number): Box {
	const top = Math.max(4, el.top - PAD);
	const left = Math.max(4, el.left - PAD);
	const right = Math.min(viewW - 4, el.left + el.width + PAD);
	const bottom = Math.min(viewH - 4, el.top + el.height + PAD);
	return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}
