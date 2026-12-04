import { formatTime } from '#lib/date.ts';
import { alertTag, alertText, alertsFor, defaultAdzanPrefs, dueAlerts, notifSupport, type AdzanPrefs, type Alert, type NotifSupport } from '#lib/adzan.ts';
import { roundCoord, type PushConfig } from '#lib/adzanPush.ts';
import { detectEnv } from '#lib/install.ts';
import { lang, prayerName, tr, placeLabel as placeOf } from '#lib/i18n.svelte.ts';
import type { PrayerKey } from '#lib/prayer.ts';
import { Persisted } from './persisted.svelte.ts';
import { schedule, settings, toast } from './app.svelte.ts';
import { pushAvailable, pushOn, syncPush } from './push.svelte.ts';

export const adzanPrefs = new Persisted<AdzanPrefs>('adzan', defaultAdzanPrefs());

/** Jam diperiksa sesering ini. Browser memperlambatnya jadi sekitar semenit sekali saat di latar. */
const TICK = 15_000;
/**
 * Selama langganan push aktif, penjadwal di halaman menunggu sekian lama setelah waktunya dan hanya
 * memunculkan notifikasi yang belum dikirim server. Jadi tetap ada cadangan, tanpa notifikasi dobel.
 */
const PUSH_GRACE = 90_000;
/** Jeda sebelum perubahan pengaturan dikirim ke server, supaya ketukan beruntun cukup sekali kirim. */
const SYNC_DELAY = 1500;

/**
 * Pengelola notifikasi adzan: izin browser, sakelar, langganan Web Push ke server (supaya tetap
 * sampai walau aplikasi ditutup), dan penjadwal cadangan di halaman.
 */
class Adzan {
	/** false selama prerender */
	ready = $state(false);
	support = $state<NotifSupport>('unsupported');
	permission = $state<NotificationPermission>('default');
	#timer: ReturnType<typeof setInterval> | undefined;
	/** pemeriksaan terakhir; notifikasi sebelum aplikasi dibuka tidak dimunculkan */
	#last = new Date();
	/** sejak aplikasi dibuka atau notifikasi dinyalakan; yang lebih awal tidak dimunculkan penjadwal halaman */
	#since = new Date();
	/** tag yang sudah dimunculkan lewat push selama halaman terbuka (dikabari service worker) */
	#pushed = new Set<string>();
	/** hasil kiriman terakhir ke server push */
	push = $state<'idle' | 'ok' | 'fail'>('idle');
	#syncTimer: ReturnType<typeof setTimeout> | undefined;

	get prefs() {
		return adzanPrefs.value;
	}
	/** benar-benar akan memunculkan notifikasi */
	get active() {
		return this.support === 'ok' && this.permission === 'granted' && this.prefs.enabled;
	}

	start() {
		const nav = navigator as Navigator & { standalone?: boolean };
		const standalone = matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
		// semua browser di iPhone/iPad (Safari, Chrome, dll.) butuh aplikasi terpasang untuk notifikasi
		const ios = detectEnv(navigator.userAgent, navigator.maxTouchPoints).os === 'ios';
		this.support = notifSupport('Notification' in window, 'serviceWorker' in navigator, ios, standalone);
		this.permission = this.support === 'ok' ? Notification.permission : 'default';
		this.ready = true;

		this.#last = this.#since = new Date();
		this.#timer = setInterval(() => this.check(), TICK);
		// Kembali ke aplikasi: periksa segera, dan izin mungkin diubah dari pengaturan browser.
		const onVisible = () => {
			if (this.support === 'ok') this.permission = Notification.permission;
			this.check();
		};
		document.addEventListener('visibilitychange', onVisible);
		const onMessage = (e: MessageEvent) => {
			if (e.data?.type === 'adzan-push' && typeof e.data.tag === 'string') this.#pushed.add(e.data.tag);
		};
		navigator.serviceWorker?.addEventListener('message', onMessage);
		// Kirim ulang ke server setiap kali lokasi, metode, koreksi, bahasa, atau pilihan adzan berubah.
		// Kiriman pertama ditunda supaya tidak berebut dengan pembukaan aplikasi.
		let first = true;
		const stopSync = $effect.root(() => {
			$effect(() => {
				const config = this.#config();
				clearTimeout(this.#syncTimer);
				this.#syncTimer = setTimeout(() => void this.#sync(config), first ? 4000 : SYNC_DELAY);
				first = false;
			});
		});
		return () => {
			clearInterval(this.#timer);
			clearTimeout(this.#syncTimer);
			stopSync();
			document.removeEventListener('visibilitychange', onVisible);
			navigator.serviceWorker?.removeEventListener('message', onMessage);
		};
	}

	/** Data untuk server push, atau null bila notifikasi tidak aktif. Membaca state reaktif. */
	#config(): PushConfig | null {
		if (!this.active) return null;
		const s = settings.value;
		return {
			lat: roundCoord(s.lat),
			lng: roundCoord(s.lng),
			method: s.method,
			madhab: s.madhab,
			adjust: { ...s.adjust },
			tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
			lang: lang.value.code,
			place: placeLabel(),
			prefs: { enabled: true, on: { ...this.prefs.on }, before: this.prefs.before }
		};
	}

	async #sync(config: PushConfig | null, force = false) {
		if (!pushAvailable()) return;
		try {
			const ok = await syncPush(config, force);
			this.push = config ? (ok ? 'ok' : 'fail') : 'idle';
		} catch {
			// izin push ditolak, atau browser menolak berlangganan: penjadwal halaman tetap jalan
			this.push = config ? 'fail' : 'idle';
		}
	}

	/** Munculkan notifikasi yang jatuh tempo sejak pemeriksaan terakhir. */
	check() {
		const now = new Date();
		const from = this.#last;
		this.#last = now;
		if (!this.active) return;
		// Push aktif: periksa rentang yang digeser mundur, beri waktu server mengirim duluan.
		const lag = pushOn() ? PUSH_GRACE : 0;
		const to = new Date(+now - lag);
		const lo = new Date(Math.max(+from - lag, +this.#since));
		if (+to <= +lo) return;
		// Rentang bisa melewati tengah malam, jadi jadwal kemarin dan hari ini sama-sama diperiksa.
		const { yesterday, today } = schedule(to);
		const all = [...alertsFor(yesterday, this.prefs), ...alertsFor(today, this.prefs)];
		for (const a of dueAlerts(all, lo, to)) void this.#show(a, lag > 0);
	}

	async #show(a: Alert, viaPushFirst: boolean) {
		const tag = alertTag(a);
		if (this.#pushed.has(tag)) return;
		if (viaPushFirst && (await shownAlready(tag))) return;
		const { title, body } = alertText(a, placeLabel(), this.prefs.before, lang.value.code);
		await notify(title, body, tag);
	}

	/** Minta izin lalu nyalakan. Harus dari ketukan pengguna. */
	async enable() {
		if (this.support !== 'ok') return;
		if (Notification.permission !== 'granted') this.permission = await Notification.requestPermission();
		if (this.permission === 'granted') {
			adzanPrefs.value = { ...this.prefs, enabled: true };
			this.#last = this.#since = new Date();
			toast.say(tr('Notifikasi adzan aktif', 'Adhan notifications are on'));
			// Langsung berlangganan, masih dalam ketukan pengguna (Safari memintanya).
			clearTimeout(this.#syncTimer);
			await this.#sync(this.#config(), true);
		} else if (this.permission === 'denied') {
			toast.say(tr('Izin notifikasi ditolak browser', 'The browser blocked notifications'));
		}
	}

	disable() {
		adzanPrefs.value = { ...this.prefs, enabled: false };
		clearTimeout(this.#syncTimer);
		void this.#sync(null);
	}

	toggle(key: PrayerKey) {
		adzanPrefs.value = { ...this.prefs, on: { ...this.prefs.on, [key]: !this.prefs.on[key] } };
	}

	setBefore(min: number) {
		adzanPrefs.value = { ...this.prefs, before: min };
	}

	/** Notifikasi contoh, supaya pengguna tahu tampilannya dan izinnya benar-benar jalan. */
	async test() {
		const now = new Date();
		const { today, tomorrow } = schedule(now);
		const plain = { ...this.prefs, enabled: true, before: 0 };
		const next = [...alertsFor(today, plain), ...alertsFor(tomorrow, plain)].find((a) => a.at > now);
		const ok = await notify(
			tr('Notifikasi adzan aktif', 'Adhan notifications are on'),
			next
				? tr(
						`Berikutnya ${next.name} pukul ${formatTime(next.at)} · ${placeLabel()}`,
						`Next: ${prayerName(next.key)} at ${formatTime(next.at)} · ${placeLabel()}`
					)
				: tr('Notifikasi muncul saat waktu salat masuk.', "You'll get a notification when each prayer time begins."),
			'adzan-test'
		);
		if (!ok) toast.say(tr('Notifikasi tidak bisa dimunculkan', "Couldn't show the notification"));
	}
}

/** Nama tempat untuk teks notifikasi; lokasi GPS ikut bahasa aktif. */
function placeLabel(): string {
	return placeOf(settings.value);
}

/** Notifikasi dengan tag ini masih tampil (sudah dikirim server lewat push). */
async function shownAlready(tag: string): Promise<boolean> {
	try {
		const reg = await navigator.serviceWorker?.getRegistration();
		return !!reg && (await reg.getNotifications({ tag })).length > 0;
	} catch {
		return false;
	}
}

/** Lewat service worker bila ada (wajib di Android), selain itu langsung dari halaman. */
async function notify(title: string, body: string, tag: string): Promise<boolean> {
	const opts: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
		body,
		tag,
		icon: '/icons/icon-192.png',
		badge: '/icons/icon-192.png',
		lang: lang.value.code,
		vibrate: [200, 100, 200],
		data: { url: '/' }
	};
	try {
		const reg = await navigator.serviceWorker?.getRegistration();
		if (reg) {
			await reg.showNotification(title, opts);
			return true;
		}
		new Notification(title, opts);
		return true;
	} catch {
		return false;
	}
}

export const adzan = new Adzan();

/** Untuk subjudul baris di Lainnya. */
export function adzanSummary(): string {
	if (!adzan.ready) return '';
	if (adzan.support === 'ios-install') return tr('Install dulu ke home screen', 'Install to your home screen first');
	if (adzan.support === 'unsupported') return tr('Tidak didukung browser ini', "This browser doesn't support it");
	if (adzan.permission === 'denied') return tr('Izin ditolak browser', 'Blocked by the browser');
	if (!adzan.active) return tr('Mati', 'Off');
	const on = Object.values(adzan.prefs.on).filter(Boolean).length;
	const b = adzan.prefs.before;
	const before = b ? tr(` · ${b} menit sebelumnya`, ` · ${b} min before`) : '';
	if (on === 5) return tr(`Kelima waktu${before}`, `All 5 prayers${before}`);
	if (on === 0) return tr('Semua waktu dimatikan', 'All prayers turned off');
	return tr(`${on} waktu${before}`, `${on} ${on === 1 ? 'prayer' : 'prayers'}${before}`);
}
