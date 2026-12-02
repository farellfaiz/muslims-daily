import { test as base, expect, type Page } from '@playwright/test';

/**
 * Waktu tetap untuk semua tes: Rabu 2 Desember 2026 pukul 20.30 WIB. Semua salat hari ini sudah
 * lewat, jadi kelimanya bisa dicentang, dan hasil hitungan jadwal selalu sama.
 */
export const NOW = new Date('2026-12-02T20:30:00+07:00');

type Fixtures = {
	/** pengguna lama: onboarding sudah dilewati */
	returning: Page;
	/** galat JavaScript yang tertangkap selama tes; dicek kosong di akhir */
	errors: string[];
};

export const test = base.extend<Fixtures>({
	errors: async ({ page }, use) => {
		const errors: string[] = [];
		// Gagal unduh saat sengaja offline bukan galat aplikasi. Chrome mencatatnya sebagai
		// "Failed to load resource"; WebKit sebagai page error no-response dari Workbox atau URL datanya saja.
		const expected = /Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_FAILED|no-response|\/data\/quran\//;
		page.on('pageerror', (e) => {
			if (!expected.test(e.message)) errors.push(e.message);
		});
		page.on('console', (m) => {
			if (m.type() === 'error' && !expected.test(m.text())) errors.push(m.text());
		});
		await use(errors);
		expect(errors, 'tidak ada galat JavaScript').toEqual([]);
	},
	page: async ({ page }, use) => {
		await page.clock.setFixedTime(NOW);
		await use(page);
	},
	returning: async ({ page }, use) => {
		await page.addInitScript(() => {
			if (!localStorage.getItem('md:tour')) localStorage.setItem('md:tour', JSON.stringify({ offered: true, done: false }));
			// tawaran simpan Al-Qur'an diuji sendiri di offline-storage.spec.ts
			if (!localStorage.getItem('md:offline')) localStorage.setItem('md:offline', JSON.stringify({ offered: true }));
		});
		await use(page);
	}
});

export { expect };

/** Tunggu sampai service worker aktif dan mengendalikan halaman (perlu untuk tes offline). */
export async function waitForServiceWorker(page: Page) {
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
	});
	if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
	await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 20_000 }).toBe(true);
	// precache selesai: kerangka /shell sudah ada di cache
	await expect
		.poll(
			() =>
				page.evaluate(async () => {
					for (const k of await caches.keys()) {
						const keys = await (await caches.open(k)).keys();
						if (keys.some((r) => new URL(r.url).pathname === '/shell')) return true;
					}
					return false;
				}),
			{ timeout: 30_000 }
		)
		.toBe(true);
}

/** Buka halaman dan tunggu splash hilang, seperti pengguna yang menunggu app siap disentuh. */
export async function go(page: Page, url: string) {
	await page.goto(url);
	await expect(page.locator('#splash')).toHaveCount(0);
}

/** Muat ulang dan tunggu splash hilang. */
export async function reload(page: Page) {
	await page.reload();
	await expect(page.locator('#splash')).toHaveCount(0);
}
