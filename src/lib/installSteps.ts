/**
 * Langkah "install ke home screen" menurut perangkat dan browser yang terdeteksi (lihat detectEnv).
 * Bagian teks: string biasa, `{ b }` untuk tebal, `{ i }` untuk ikon kecil di dalam kalimat.
 */
import type { InstallEnv, InstallPlatform } from './install.ts';

export type Seg = string | { b: string } | { i: 'share' | 'dots' | 'dotsV' | 'menu' | 'plus' };

export interface InstallGuide {
	/** peringatan di atas langkah, mis. harus lewat Safari */
	warn?: string;
	steps: Seg[][];
	/** tampilkan tombol salin tautan (untuk pindah browser) */
	copy?: boolean;
	/** catatan kecil di bawah langkah */
	hint?: string;
}

export function installGuide(p: InstallPlatform, env: InstallEnv, en: boolean): InstallGuide {
	const t = (id: string, eng: string) => (en ? eng : id);
	const notFound =
		env.os === 'desktop'
			? t(
					'Kalau pilihan itu tidak ada, mungkin aplikasi sudah terpasang. Cari di menu Start atau Launchpad.',
					"Don't see that option? The app may already be installed. Look in your Start menu or Launchpad."
				)
			: t(
					'Kalau pilihan itu tidak ada, mungkin aplikasi sudah terpasang. Cari ikonnya di home screen.',
					"Don't see that option? The app may already be installed. Look for its icon on your home screen."
				);
	const iosShare: Seg[][] = [
		[
			t('Ketuk tombol ', 'Tap the '),
			{ b: t('Bagikan', 'Share') },
			' ',
			{ i: 'share' },
			env.ipad ? t(' di kanan atas Safari.', ' button at the top right of Safari.') : t(' di bilah bawah Safari.', " button in Safari's bottom bar.")
		],
		[t('Gulir ke bawah, pilih ', 'Scroll down and choose '), { b: t('Tambah ke Layar Utama', 'Add to Home Screen') }, '.'],
		[t('Ketuk ', 'Tap '), { b: t('Tambah', 'Add') }, t('. Ikon Muslims Daily muncul di home screen.', '. The Muslims Daily icon shows up on your home screen.')]
	];

	if (p === 'ios') return { steps: iosShare };

	if (p === 'ios-other')
		return {
			warn: t(
				'Di iPhone dan iPad, Muslims Daily di-install lewat Safari. Browser lain di iOS sering tidak punya pilihan ini.',
				"On iPhone and iPad, Muslims Daily is installed from Safari. Other iOS browsers often don't have this option."
			),
			copy: true,
			steps: [
				[t('Salin tautan dengan tombol di bawah, lalu buka ', 'Copy the link with the button below, then open '), { b: 'Safari' }, '.'],
				[t('Tempel tautannya di search bar Safari dan buka.', "Paste the link into Safari's address bar and open it.")],
				[
					t('Ketuk ', 'Tap '),
					{ b: t('Bagikan', 'Share') },
					' ',
					{ i: 'share' },
					t(', pilih ', ', choose '),
					{ b: t('Tambah ke Layar Utama', 'Add to Home Screen') },
					t(', lalu ', ', then '),
					{ b: t('Tambah', 'Add') },
					'.'
				]
			]
		};

	if (env.os === 'android') {
		if (env.browser === 'samsung')
			return {
				hint: notFound,
				steps: [
					[t('Ketuk menu ', 'Tap the menu '), { i: 'menu' }, t(' di bilah bawah.', ' in the bottom bar.')],
					[t('Pilih ', 'Choose '), { b: t('Tambahkan halaman ke', 'Add page to') }, t(', lalu ', ', then '), { b: t('Layar utama', 'Home screen') }, '.'],
					[t('Ketuk ', 'Tap '), { b: t('Tambah', 'Add') }, t('. Ikonnya muncul di home screen.', '. The icon shows up on your home screen.')]
				]
			};
		if (env.browser === 'firefox')
			return {
				hint: notFound,
				steps: [
					[t('Ketuk menu ', 'Tap the menu '), { i: 'dots' }, t(' di pojok kanan.', ' in the corner.')],
					[t('Pilih ', 'Choose '), { b: t('Instal', 'Install') }, t(' atau ', ' or '), { b: t('Tambahkan ke layar utama', 'Add to Home screen') }, '.'],
					[t('Ketuk ', 'Tap '), { b: t('Tambah', 'Add') }, t('. Ikonnya muncul di home screen.', '. The icon shows up on your home screen.')]
				]
			};
		// Chrome, Edge, Opera, dan browser Android lain berbasis Chromium
		return {
			hint: notFound,
			steps: [
				[t('Ketuk menu ', 'Tap the menu '), { i: 'dots' }, t(' di kanan atas.', ' at the top right.')],
				[t('Pilih ', 'Choose '), { b: t('Instal aplikasi', 'Install app') }, t(' atau ', ' or '), { b: t('Tambahkan ke layar utama', 'Add to Home screen') }, '.'],
				[t('Ketuk ', 'Tap '), { b: t('Instal', 'Install') }, t('. Ikonnya muncul di home screen.', '. The icon shows up on your home screen.')]
			]
		};
	}

	// komputer
	if (env.browser === 'chrome')
		return {
			hint: notFound,
			steps: [
				[t('Klik tombol ', 'Click the '), { b: 'Install' }, t(' di ujung kanan search bar.', ' button at the right end of the address bar.')],
				[
					t('Tidak ada? Buka menu ', 'Not there? Open the menu '),
					{ i: 'dotsV' },
					t(', pilih ', ', choose '),
					{ b: 'Cast, save, and share' },
					t(', lalu ', ', then '),
					{ b: 'Install Muslims Daily…' }
				],
				[t('Muslims Daily terbuka di jendelanya sendiri dan ada di menu Start atau Launchpad.', 'Muslims Daily opens in its own window and appears in your Start menu or Launchpad.')]
			]
		};
	if (env.browser === 'edge')
		return {
			hint: notFound,
			steps: [
				[
					t('Klik ikon ', 'Click the '),
					{ b: t('Instal', 'Install') },
					' ',
					{ i: 'plus' },
					t(' di ujung kanan search bar.', ' icon at the right end of the address bar.')
				],
				[
					t('Tidak ada? Buka menu ', "Not there? Open the menu "),
					{ i: 'dots' },
					t(', cari ', ', look for '),
					{ b: t('Aplikasi', 'Apps') },
					t(', lalu ', ', then '),
					{ b: t('Instal', 'Install') },
					'.'
				],
				[t('Muslims Daily terbuka di jendelanya sendiri dan ada di menu Start atau Launchpad.', 'Muslims Daily opens in its own window and appears in your Start menu or Launchpad.')]
			]
		};
	if (env.browser === 'safari')
		return {
			hint: t('Butuh macOS Sonoma (14) atau yang lebih baru.', 'Needs macOS Sonoma (14) or later.'),
			steps: [
				[t('Klik menu ', 'Click the '), { b: 'File' }, t(' di bilah menu atas.', ' menu in the top menu bar.')],
				[t('Pilih ', 'Choose '), { b: t('Tambahkan ke Dock', 'Add to Dock') }, '.'],
				[t('Klik ', 'Click '), { b: t('Tambah', 'Add') }, t('. Ikonnya muncul di Dock.', '. The icon shows up in your Dock.')]
			]
		};
	if (env.browser === 'firefox')
		return {
			warn: t(
				'Firefox di komputer belum bisa meng-install aplikasi web. Pakai Chrome atau Edge.',
				"Firefox on desktop can't install web apps yet. Use Chrome or Edge."
			),
			copy: true,
			steps: [
				[t('Salin tautan dengan tombol di bawah.', 'Copy the link with the button below.')],
				[t('Buka di ', 'Open it in '), { b: 'Chrome' }, t(' atau ', ' or '), { b: 'Edge' }, '.'],
				[t('Klik ikon ', 'Click the '), { b: t('Instal', 'Install') }, ' ', { i: 'plus' }, t(' di ujung kanan search bar.', ' icon at the right end of the address bar.')]
			]
		};
	return {
		hint: notFound,
		steps: [
			[t('Buka menu browser, biasanya ', 'Open the browser menu, usually '), { i: 'dots' }, t(' di pojok atas.', ' in the top corner.')],
			[t('Pilih ', 'Choose '), { b: t('Instal aplikasi', 'Install app') }, t(' atau ', ' or '), { b: t('Tambahkan ke layar utama', 'Add to Home screen') }, '.'],
			[t('Ikuti konfirmasinya. Ikonnya muncul di home screen.', 'Confirm, and the icon shows up on your home screen.')]
		]
	};
}
