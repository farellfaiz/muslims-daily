import { expect, go, test, waitForServiceWorker } from './fixtures.ts';

test.describe('penyimpanan offline', () => {
	test('pemasangan pertama: pil progres, tawaran Al-Qur\'an setelah onboarding, lalu surat terbaca offline', async ({ page, context, errors }) => {
		test.setTimeout(120_000);
		await page.goto('/');

		// pil muncul selama precache, lalu berubah jadi siap
		const pill = page.getByRole('status').filter({ hasText: /Menyiapkan offline|Siap dipakai tanpa internet/ });
		await expect(pill).toBeVisible();
		await expect(page.getByRole('status').filter({ hasText: 'Siap dipakai tanpa internet' })).toBeVisible({ timeout: 45_000 });

		// tawaran tidak menumpuk di atas onboarding
		const offer = page.getByRole('dialog', { name: "Simpan Al-Qur'an untuk dibaca offline?" });
		await page.waitForTimeout(3500);
		await expect(offer).toBeHidden();
		await expect(page.locator('#splash')).toHaveCount(0);
		await page.getByRole('dialog', { name: 'Selamat datang' }).getByRole('button', { name: 'Lewati' }).click();

		// setelah onboarding: tawaran dengan ukuran nyata
		await expect(offer).toBeVisible();
		await expect(offer).toContainText(/Sekitar 1,\d MB/);
		await offer.getByRole('button', { name: 'Simpan semua' }).click();
		await expect(offer).toBeHidden();
		await expect(page.getByRole('status').filter({ hasText: "Al-Qur'an tersimpan" })).toBeVisible({ timeout: 60_000 });

		await go(page, '/lainnya/penyimpanan');
		await expect(page.getByText(/^Semua 114 surat ·/)).toBeVisible();

		// surat yang belum pernah dibuka tetap terbaca tanpa internet
		await context.setOffline(true);
		await page.goto('/quran/36');
		await expect(page.getByRole('heading', { name: 'Ya-Sin' })).toBeVisible();
		await expect(page.getByText(/belum tersimpan di HP/)).toBeHidden();
		await expect(page.getByRole('button', { name: /^Ayat 1\b/ }).first()).toBeVisible();
		await context.setOffline(false);
		expect(errors).toEqual([]);
	});

	test('halaman Penyimpanan offline: simpan semua lalu hapus', async ({ returning: page, errors }) => {
		test.setTimeout(120_000);
		await go(page, '/');
		await waitForServiceWorker(page);
		await page.getByRole('navigation', { name: 'Navigasi utama' }).locator('a[href="/lainnya"]').click();
		await page.getByRole('link', { name: /Penyimpanan offline/ }).click();
		await expect(page).toHaveTitle(/Penyimpanan offline/);
		await expect(page.getByText(/Jadwal, doa, dan dzikir siap dipakai tanpa internet/)).toBeVisible();

		await page.getByRole('button', { name: /Simpan semua/ }).click();
		await expect(page.getByText(/^Semua 114 surat ·/)).toBeVisible({ timeout: 60_000 });

		await page.getByRole('button', { name: 'Hapus surat tersimpan' }).click();
		const confirm = page.getByRole('dialog', { name: 'Hapus surat tersimpan?' });
		await expect(confirm).toContainText('114 surat');
		await confirm.getByRole('button', { name: 'Hapus', exact: true }).click();
		await expect(page.getByText(/^0 dari 114 surat/)).toBeVisible();
		expect(errors).toEqual([]);
	});
});
