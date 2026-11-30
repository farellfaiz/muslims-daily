/**
 * Aturan murni untuk ajakan "pasang di layar utama". Tanpa akses DOM supaya bisa dites.
 */

/**
 * Cara memasang yang tersedia di browser ini.
 * - prompt: browser punya dialog pasang bawaan (Chrome, Edge, Samsung Internet)
 * - ios: Safari di iPhone/iPad, lewat tombol Bagikan lalu "Tambah ke Layar Utama"
 * - ios-other: browser lain di iPhone/iPad; pasang lewat Safari
 * - inapp: browser di dalam aplikasi lain (Instagram, Facebook, TikTok, dll.), tidak bisa memasang
 * - manual: browser lain, lewat menunya (langkahnya menurut `InstallEnv`)
 */
export type InstallPlatform = 'prompt' | 'ios' | 'ios-other' | 'inapp' | 'manual';

export type InstallOS = 'ios' | 'android' | 'desktop';
export type InstallBrowser = 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'opera' | 'other';

/** Perangkat dan browser yang terdeteksi, untuk menyesuaikan langkah di lembar panduan. */
export interface InstallEnv {
	os: InstallOS;
	browser: InstallBrowser;
	/** iPad (bukan iPhone): tombol Bagikan Safari ada di kanan atas */
	ipad: boolean;
	inapp: boolean;
}

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|musical_ly|BytedanceWebview|Snapchat|; wv\)/i;

export function detectEnv(ua: string, maxTouchPoints = 0): InstallEnv {
	// iPadOS mengaku sebagai Mac; bedanya hanya di layar sentuh.
	const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
	const ios = ipad || /iPhone|iPod/.test(ua);
	const os: InstallOS = ios ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop';
	let browser: InstallBrowser;
	if (ios) {
		// di iOS semua browser memakai mesin Safari; namanya ada di penanda khusus
		browser = /CriOS/.test(ua)
			? 'chrome'
			: /FxiOS/.test(ua)
				? 'firefox'
				: /EdgiOS/.test(ua)
					? 'edge'
					: /OPiOS|OPT\//.test(ua)
						? 'opera'
						: /Version\/[\d.]+.*Safari/.test(ua)
							? 'safari'
							: 'other';
	} else {
		browser = /SamsungBrowser/.test(ua)
			? 'samsung'
			: /Edg(A|e)?\//.test(ua)
				? 'edge'
				: /OPR\/|Opera/.test(ua)
					? 'opera'
					: /Firefox\//.test(ua)
						? 'firefox'
						: /Chrome\//.test(ua)
							? 'chrome'
							: /Version\/[\d.]+.*Safari/.test(ua)
								? 'safari'
								: 'other';
	}
	return { os, browser, ipad, inapp: IN_APP.test(ua) };
}

export function detectPlatform(ua: string, maxTouchPoints = 0, hasPrompt = false): InstallPlatform {
	const env = detectEnv(ua, maxTouchPoints);
	if (env.inapp) return 'inapp';
	if (hasPrompt) return 'prompt';
	if (env.os === 'ios') return env.browser === 'safari' ? 'ios' : 'ios-other';
	return 'manual';
}

/** "iPhone · Safari", "Android · Chrome", "Laptop · Firefox" untuk label di lembar panduan. */
export function envLabel(env: InstallEnv, en = false): string {
	const dev = env.os === 'ios' ? (env.ipad ? 'iPad' : 'iPhone') : env.os === 'android' ? 'Android' : en ? 'Computer' : 'Laptop/PC';
	const NAMES: Record<InstallBrowser, string> = {
		safari: 'Safari',
		chrome: 'Chrome',
		edge: 'Edge',
		firefox: 'Firefox',
		samsung: 'Samsung Internet',
		opera: 'Opera',
		other: en ? 'other browser' : 'browser lain'
	};
	return `${dev} · ${env.inapp ? (en ? 'in-app browser' : 'browser di dalam aplikasi') : NAMES[env.browser]}`;
}

export interface VisitState {
	/** jumlah kunjungan sejauh ini */
	visits: number;
	/** waktu terakhir aplikasi terlihat (ms) */
	lastSeen: number;
	/** kunjungan ke berapa ajakan terakhir ditutup (0 = belum pernah) */
	dismissedAt: number;
	/** sudah pernah dipasang dari browser ini */
	installed: boolean;
}

export const emptyVisits = (): VisitState => ({ visits: 0, lastSeen: 0, dismissedAt: 0, installed: false });

/** Jeda minimal antara dua kunjungan. Lebih singkat dari ini dianggap kunjungan yang sama. */
export const VISIT_GAP = 30 * 60 * 1000;

/** Kunjungan saat ajakan pasang ditawarkan. */
export const OFFER_AT = [1, 5];

/** Catat aplikasi terlihat pada `now`; menambah kunjungan bila sudah lama tidak dibuka. */
export function touchVisit(s: VisitState, now: number): VisitState {
	const fresh = now - s.lastSeen >= VISIT_GAP;
	return { ...s, visits: fresh ? s.visits + 1 : s.visits, lastSeen: now };
}

/** Kartu ajakan muncul di kunjungan pertama dan kelima, sampai ditutup pada kunjungan itu. */
export function shouldOffer(s: VisitState): boolean {
	return !s.installed && OFFER_AT.includes(s.visits) && s.dismissedAt !== s.visits;
}
