import { expect, go, reload, test, waitForServiceWorker } from './fixtures.ts';

test.describe('pengguna baru', () => {
	test('onboarding tampil sekali dan bisa dilewati', async ({ page, errors }) => {
		await go(page, '/');
		const welcome = page.getByRole('dialog', { name: 'Selamat datang' });
		await expect(welcome).toBeVisible();
		await welcome.getByRole('button', { name: 'Lewati' }).click();
		await expect(welcome).toBeHidden();
		await reload(page);
		await expect(page.getByRole('region', { name: 'Waktu salat berikutnya' })).toBeVisible();
		await expect(page.getByRole('dialog', { name: 'Selamat datang' })).toBeHidden();
		expect(errors).toEqual([]);
	});

	test('onboarding sudah tampil begitu splash hilang, walau splash sudah pernah dilihat di sesi ini', async ({ page, errors }) => {
		// sesi yang sama (mis. data dihapus lalu dibuka lagi): dulu splash dilewati dan Beranda sempat dipakai
		await page.addInitScript(() => sessionStorage.setItem('md:splash', '1'));
		await page.goto('/');
		await expect(page.locator('#splash')).toHaveCount(1);
		await expect(page.locator('#splash')).toHaveCount(0);
		await expect(page.getByRole('dialog', { name: 'Selamat datang' })).toBeVisible({ timeout: 1000 });
		expect(errors).toEqual([]);
	});

	test('pengguna lama tidak menunggu splash lagi di sesi yang sama', async ({ returning: page, errors }) => {
		await page.addInitScript(() => sessionStorage.setItem('md:splash', '1'));
		await page.goto('/');
		await expect(page.locator('#splash')).toHaveCount(0, { timeout: 1000 });
		await expect(page.getByRole('region', { name: 'Waktu salat berikutnya' })).toBeVisible();
		expect(errors).toEqual([]);
	});
});

test.describe('beranda', () => {
	test('jadwal salat tampil dan salat bisa dicentang', async ({ returning: page, errors }) => {
		await go(page, '/');
		const hero = page.getByRole('region', { name: 'Waktu salat berikutnya' });
		await expect(hero).toContainText(/Pukul \d{2}\.\d{2}/);

		const log = page.getByRole('group', { name: 'Catatan salat per hari' });
		const subuh = log.getByRole('button', { name: /Subuh/ });
		await expect(subuh).toHaveAttribute('aria-pressed', 'false');
		await subuh.click();
		await expect(subuh).toHaveAttribute('aria-pressed', 'true');

		// tersimpan di perangkat
		await reload(page);
		await expect(page.getByRole('group', { name: 'Catatan salat per hari' }).getByRole('button', { name: /Subuh/ })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(errors).toEqual([]);
	});

	test('navigasi bawah membuka semua tab', async ({ returning: page, errors }) => {
		await go(page, '/');
		const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
		for (const [href, title] of [
			['/tracker', /Laporan ibadah/],
			['/quran', /Al-Qur'an/],
			['/doa', /Kumpulan doa/],
			['/lainnya', /Lainnya/],
			['/', /^Muslims Daily$/]
		] as const) {
			await nav.locator(`a[href="${href}"]`).click();
			await expect(page).toHaveURL(href);
			await expect(page).toHaveTitle(title);
		}
		expect(errors).toEqual([]);
	});
});

test.describe('laporan', () => {
	test('atur ibadah lalu buka tiap tab', async ({ returning: page, errors }) => {
		await go(page, '/tracker');
		await expect(page.getByRole('heading', { name: 'Mau mulai dari mana?' })).toBeVisible();
		for (const name of ['Salat sunnah', 'Baca Al-Qur\'an', 'Puasa', 'Sedekah']) await page.getByRole('button', { name: new RegExp(name) }).click();
		await page.getByRole('button', { name: 'Mulai' }).click();

		const tabs = page.getByRole('tablist', { name: 'Ibadah' });
		await expect(tabs).toBeVisible();
		// panel tiap tab diunduh terpisah; harus tetap tampil saat tabnya dibuka
		for (const [tab, heading] of [
			["Al-Qur'an", 'Baca Al-Qur\'an'],
			['Puasa', 'Puasa'],
			['Sedekah', 'Sedekah']
		]) {
			await tabs.getByRole('tab', { name: tab }).click();
			await expect(page.getByRole('tabpanel').getByRole('heading', { name: heading })).toBeVisible();
		}
		expect(errors).toEqual([]);
	});
});

test.describe('doa', () => {
	test('buka doa dari kategori dan tandai favorit', async ({ returning: page, errors }) => {
		await go(page, '/doa/doa-keseharian');
		await expect(page).toHaveTitle(/Doa Keseharian/);
		await page.getByRole('link', { name: /Doa Bercermin/ }).click();
		await expect(page).toHaveURL('/doa/doa-keseharian/doa-bercermin');
		await expect(page.getByRole('heading', { name: 'Doa Bercermin' })).toBeVisible();
		// tunggu crossfade antarhalaman selesai: daftar kategori sudah dilepas
		await expect(page.getByRole('link', { name: /Simpan ke koleksi/ })).toHaveCount(0);

		const fav = page.getByRole('button', { name: 'Favorit', exact: true });
		await fav.click();
		await expect(fav).toHaveAttribute('aria-pressed', 'true');
		await reload(page);
		await expect(page.getByRole('button', { name: 'Favorit', exact: true })).toHaveAttribute('aria-pressed', 'true');
		expect(errors).toEqual([]);
	});
});

test.describe('tour', () => {
	test('tour singkat dari Lainnya berjalan dan bisa dilewati', async ({ returning: page, errors }) => {
		await go(page, '/lainnya');
		await page.getByText('Tour aplikasi').click();
		const pick = page.getByRole('dialog', { name: 'Pilih tour' });
		await expect(pick).toBeVisible();
		await pick.getByRole('button', { name: /Tour singkat/ }).click();

		// tour pindah ke Beranda dan menyorot langkah pertama
		const card = page.getByRole('dialog', { name: 'Tour aplikasi' });
		await expect(page).toHaveURL('/');
		await expect(card).toContainText('1 / 6');
		await card.getByRole('button', { name: 'Lanjut' }).click();
		await expect(card).toContainText('2 / 6');
		await card.getByRole('button', { name: 'Lewati' }).click();
		await expect(card).toBeHidden();
		expect(errors).toEqual([]);
	});
});

test.describe('offline', () => {
	test('setelah sekali dibuka, halaman tetap terbuka tanpa internet', async ({ returning: page, context, errors }) => {
		await go(page, '/');
		await waitForServiceWorker(page);
		await context.setOffline(true);

		// HTML tiap doa tidak di-precache: dirender dari kerangka /shell + __data.json
		await go(page, '/doa/doa-perjalanan/doa-naik-kendaraan');
		await expect(page.getByRole('heading', { name: 'Doa Naik Kendaraan' })).toBeVisible();

		await go(page, '/tracker');
		await expect(page).toHaveTitle(/Laporan ibadah/);

		// isi surat belum pernah dibuka: halaman tetap tampil dengan pesan yang jelas
		await go(page, '/quran/36');
		await expect(page.getByRole('heading', { name: 'Ya-Sin' })).toBeVisible();
		await expect(page.getByText(/belum tersimpan di HP/)).toBeVisible();

		await context.setOffline(false);
		expect(errors).toEqual([]);
	});
});
