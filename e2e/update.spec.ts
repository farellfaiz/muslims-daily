import { expect, go, reload, test, waitForServiceWorker } from './fixtures.ts';

test.describe('pembaruan aplikasi', () => {
	test('setelah berganti versi: pemberitahuan "Diperbarui ke vX" sekali, menuju Changelog', async ({ returning: page, errors }) => {
		// HP ini terakhir membuka versi lama
		await page.addInitScript(() => {
			if (!sessionStorage.getItem('e2e-ver')) {
				localStorage.setItem('md:version', '2.0.0');
				sessionStorage.setItem('e2e-ver', '1');
			}
		});
		await go(page, '/');
		const note = page.getByRole('link', { name: /Diperbarui ke v\d+\.\d+\.\d+/ });
		await expect(note).toBeVisible();
		await expect(note).toContainText('Lihat yang baru');
		await note.click();
		await expect(page).toHaveTitle(/Changelog/);

		// sudah dilihat: tidak muncul lagi
		await go(page, '/');
		await page.waitForTimeout(800);
		await expect(page.getByRole('link', { name: /Diperbarui ke v/ })).toHaveCount(0);
		await reload(page);
		await page.waitForTimeout(800);
		await expect(page.getByRole('link', { name: /Diperbarui ke v/ })).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('pengguna baru tidak melihat pemberitahuan versi', async ({ page, errors }) => {
		await go(page, '/');
		await page.waitForTimeout(800);
		await expect(page.getByRole('link', { name: /Diperbarui ke v/ })).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('Cek pembaruan di Penyimpanan offline dan Changelog', async ({ returning: page, context, errors }) => {
		await go(page, '/');
		await waitForServiceWorker(page);
		await page.getByRole('navigation', { name: 'Navigasi utama' }).locator('a[href="/lainnya"]').click();
		await page.getByRole('link', { name: /Penyimpanan offline/ }).click();

		// tidak ada versi baru di server tes: sudah terbaru
		await page.getByRole('button', { name: 'Cek pembaruan' }).click();
		await expect(page.getByText('Sudah versi terbaru.')).toBeVisible();

		// tanpa internet: pesan yang jelas
		await context.setOffline(true);
		await page.getByRole('button', { name: 'Cek pembaruan' }).click();
		await expect(page.getByText('Tidak ada internet. Coba lagi nanti.')).toBeVisible();
		await context.setOffline(false);

		// kartu yang sama di Changelog
		await page.goBack();
		await page.getByRole('link', { name: /Changelog/ }).click();
		await expect(page).toHaveTitle(/Changelog/);
		await expect(page.getByRole('button', { name: 'Cek pembaruan' })).toBeVisible();
		expect(errors).toEqual([]);
	});
});
