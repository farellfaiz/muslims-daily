import { defineConfig, devices } from '@playwright/test';

// Tes E2E jalan di build produksi (bukan dev server), supaya service worker, precache, dan
// pemecahan kode ikut teruji. Jalankan: `npm run test:e2e` (build dulu, lalu Playwright).
// Port 4180 dipakai khusus tes supaya tidak bentrok dengan preview 4173 atau dev 5174/5175.
const PORT = 4180;
// Dijalankan di CI (GitHub Actions dan sejenisnya)? Dibaca tanpa @types/node.
const CI = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CI;

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	// Satu server preview melayani semua tes; terlalu banyak worker membuat splash dan unduhan lambat.
	workers: 3,
	// Splash tampil minimal ~3 detik sebelum aplikasi bisa disentuh.
	expect: { timeout: 15_000 },
	timeout: 60_000,
	forbidOnly: CI,
	retries: CI ? 1 : 0,
	reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e/report' }]],
	outputDir: 'e2e/results',
	use: {
		baseURL: `http://localhost:${PORT}`,
		locale: 'id-ID',
		timezoneId: 'Asia/Jakarta',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects: [
		// Aplikasi dirancang untuk HP; desktop cukup memastikan kolom tengah tetap jalan.
		{ name: 'mobile', use: { ...devices['Pixel 7'] } },
		// Mesin WebKit (Safari) dengan profil iPhone. Bukan Safari iOS asli, tapi menangkap beda
		// CSS, tata letak, dan perilaku JS khas Safari.
		{ name: 'iphone', use: { ...devices['iPhone 14'] } },
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }
	],
	webServer: {
		command: `npx vite preview --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: !CI,
		timeout: 60_000
	}
});
