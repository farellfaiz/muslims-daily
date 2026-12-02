import { expect, go, test, waitForServiceWorker } from './fixtures.ts';
import type { Page } from '@playwright/test';

/** tombol Lainnya di navigasi bawah; label pembaca layarnya menyebut status offline */
const moreTab = (page: Page) => page.getByRole('navigation', { name: 'Navigasi utama' }).locator('a[href="/lainnya"]');
const card = (page: Page) => page.getByRole('status').filter({ has: page.getByRole('heading') });

test.describe('penyimpanan offline', () => {
	test("pemasangan pertama: cincin di Lainnya, tawaran Al-Qur'an setelah onboarding, lalu surat terbaca offline", async ({ page, context, errors }) => {
		test.setTimeout(120_000);
		await page.goto('/');

		// cincin progres di tombol Lainnya selama precache, lalu siap
		await expect(moreTab(page)).toHaveAttribute('aria-label', /Lainnya, (menyiapkan offline \d+%|siap dipakai tanpa internet)/);
		await expect(moreTab(page)).toHaveAttribute('aria-label', 'Lainnya, siap dipakai tanpa internet', { timeout: 45_000 });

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

		// pindah lewat navigasi app (bukan muat ulang) supaya penyimpanan yang sedang berjalan tidak terputus
		await moreTab(page).click();
		await page.getByRole('link', { name: /Penyimpanan offline/ }).click();
		await expect(page.getByText(/^Semua 114 surat ·/)).toBeVisible({ timeout: 60_000 });

		// surat yang belum pernah dibuka tetap terbaca tanpa internet
		await context.setOffline(true);
		await page.goto('/quran/36');
		await expect(page.getByRole('heading', { name: 'Ya-Sin' })).toBeVisible();
		await expect(page.getByText(/belum tersimpan di HP/)).toBeHidden();
		await expect(page.getByRole('button', { name: /^Ayat 1\b/ }).first()).toBeVisible();
		await context.setOffline(false);
		expect(errors).toEqual([]);
	});

	test('selama pemasangan: tidak ada yang menutupi isi, kartu di Lainnya menjelaskan, lalu ditutup dengan Oke', async ({ returning: page, context, browserName, errors }) => {
		test.skip(browserName !== 'chromium', 'menahan permintaan service worker hanya bisa di Chromium');
		test.setTimeout(90_000);
		// pemasangan inti sengaja diperlambat supaya masih berjalan saat membuka Laporan dan Lainnya
		await context.route(/\/data\/per-kata\.json$/, async (route) => {
			await new Promise((r) => setTimeout(r, 12_000));
			await route.continue();
		});
		await go(page, '/');
		await expect(moreTab(page)).toHaveAttribute('aria-label', /Lainnya, menyiapkan offline \d+%/);

		// tombol paling bawah Laporan bisa diketuk: tidak ada pil melayang
		await page.getByRole('navigation', { name: 'Navigasi utama' }).locator('a[href="/tracker"]').click();
		await page.getByRole('button', { name: /Salat sunnah/ }).click();
		await page.getByRole('button', { name: 'Mulai' }).click();
		await expect(page.getByRole('heading', { name: 'Mau mulai dari mana?' })).toBeHidden();

		// Lainnya: kartu menjelaskan proses, tanpa tombol tutup selama mengunduh
		await moreTab(page).click();
		await expect(card(page)).toContainText('Menyiapkan offline');
		await expect(card(page)).toContainText(/\d+%/);
		await expect(card(page).getByRole('button')).toHaveCount(0);

		// selesai: kartu berganti, ditutup lewat "Oke, mengerti"
		await expect(card(page)).toContainText('Siap dipakai tanpa internet', { timeout: 40_000 });
		await card(page).getByRole('button', { name: 'Oke, mengerti' }).click();
		await expect(card(page)).toHaveCount(0);

		// kabar sudah dibaca: tidak muncul lagi, tombol Lainnya kembali biasa
		await page.getByRole('navigation', { name: 'Navigasi utama' }).locator('a[href="/"]').click();
		await expect(moreTab(page)).not.toHaveAttribute('aria-label', /siap dipakai/);
		await moreTab(page).click();
		await expect(page).toHaveTitle(/Lainnya/);
		await expect(card(page)).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('selesai saat di Beranda: titik di Lainnya sampai kartunya dilihat', async ({ returning: page, errors }) => {
		test.setTimeout(90_000);
		await go(page, '/');
		await waitForServiceWorker(page);
		// cincin teal sebentar lalu titik; labelnya tetap menyebut siap sampai Lainnya dibuka
		await page.waitForTimeout(3500);
		await expect(moreTab(page)).toHaveAttribute('aria-label', 'Lainnya, siap dipakai tanpa internet');
		await expect(moreTab(page).locator('.dot')).toHaveCount(1);

		await moreTab(page).click();
		await expect(card(page)).toContainText('Siap dipakai tanpa internet');
		// meninggalkan Lainnya tanpa menekan Oke juga dihitung sudah dilihat
		await page.getByRole('navigation', { name: 'Navigasi utama' }).locator('a[href="/"]').click();
		await expect(moreTab(page).locator('.dot')).toHaveCount(0);
		await moreTab(page).click();
		await expect(page).toHaveTitle(/Lainnya/);
		await expect(card(page)).toHaveCount(0);
		expect(errors).toEqual([]);
	});

	test('halaman Penyimpanan offline: simpan semua lalu hapus', async ({ returning: page, errors }) => {
		test.setTimeout(120_000);
		await go(page, '/');
		await waitForServiceWorker(page);
		await moreTab(page).click();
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
