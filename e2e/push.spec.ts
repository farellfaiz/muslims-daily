import { expect, go, test, waitForServiceWorker } from './fixtures.ts';

/**
 * Notifikasi adzan dari server (Web Push). Layanan push sungguhan tidak bisa dipakai di tes, jadi
 * pesan push disuntikkan langsung ke service worker lewat DevTools Protocol (khusus Chromium).
 * Chromium tanpa layar selalu menolak izin notifikasi, jadi showNotification di service worker
 * diganti perekam: yang diuji isi dan tag notifikasinya.
 */
test.describe('notifikasi adzan lewat push', () => {
	test.skip(({ browserName }) => browserName !== 'chromium', 'butuh DevTools Protocol Chromium');

	test('service worker memunculkan notifikasi dari push, dengan tag dan tautannya', async ({ returning: page, context, errors }) => {
		await go(page, '/');
		await waitForServiceWorker(page);
		const sw = context.serviceWorkers()[0];
		await sw.evaluate(() => {
			const g = self as unknown as { __shown: unknown[] };
			g.__shown = [];
			ServiceWorkerRegistration.prototype.showNotification = async function (title: string, opts?: NotificationOptions) {
				g.__shown.push({ title, body: opts?.body, tag: opts?.tag, url: (opts?.data as { url?: string })?.url, icon: opts?.icon });
			};
		});

		const cdp = await context.newCDPSession(page);
		const origin = new URL(page.url()).origin;
		const registrationId = await new Promise<string>((resolve) => {
			cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
				const r = registrations.find((x: { scopeURL: string; isDeleted: boolean }) => x.scopeURL === origin + '/' && !x.isDeleted);
				if (r) resolve(r.registrationId);
			});
			void cdp.send('ServiceWorker.enable');
		});

		// Halaman yang terbuka dikabari, supaya penjadwal cadangan tidak memunculkan notifikasi yang sama.
		await page.evaluate(() => {
			const w = window as unknown as { __told: string[] };
			w.__told = [];
			navigator.serviceWorker.addEventListener('message', (e) => e.data?.type === 'adzan-push' && w.__told.push(e.data.tag));
		});

		const alert = {
			at: Date.now(),
			title: 'Waktu Isya',
			body: 'Sudah masuk waktu Isya, pukul 19.05 · Jakarta',
			tag: 'adzan-2026-12-2-isya-adzan',
			lang: 'id',
			url: '/'
		};
		await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId, data: JSON.stringify(alert) });

		await expect.poll(() => page.evaluate(() => (window as unknown as { __told: string[] }).__told)).toEqual([alert.tag]);
		const shown = await sw.evaluate(() => (self as unknown as { __shown: unknown[] }).__shown);
		expect(shown).toEqual([{ title: alert.title, body: alert.body, tag: alert.tag, url: '/', icon: '/icons/icon-192.png' }]);

		// isi rusak tetap memunculkan notifikasi (Safari mencabut langganan bila push tidak memunculkan apa pun)
		await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId, data: 'bukan json' });
		await expect.poll(() => sw.evaluate(() => (self as unknown as { __shown: { title: string }[] }).__shown.at(-1)?.title)).toBe('Muslims Daily');
		expect(errors).toEqual([]);
	});

	test('halaman adzan menjelaskan apa yang dikirim ke server', async ({ returning: page, errors }) => {
		await go(page, '/lainnya/adzan');
		await expect(page.getByText('Supaya notifikasi tetap datang walau aplikasi ditutup')).toBeVisible();
		await expect(page.getByText(/tanpa server/i)).toHaveCount(0);
		expect(errors).toEqual([]);
	});
});
