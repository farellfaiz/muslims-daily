// Lihat https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {}
	/** versi dari package.json, disuntikkan saat build (vite.config.ts) */
	const __APP_VERSION__: string;
	/** hash commit pendek build ini, kosong bila tidak diketahui */
	const __APP_COMMIT__: string;
	/** perkiraan unduhan isi 114 surat (byte, gzip), dihitung saat build */
	const __QURAN_BYTES__: number;
	/** alamat server notifikasi adzan (push/), kosong bila Web Push tidak dipasang */
	const __PUSH_URL__: string;
	/** alamat server akun dan sinkron (account/), kosong bila fitur akun dimatikan */
	const __ACCOUNT_URL__: string;
	/** kunci VAPID publik server push (base64url) */
	const __VAPID_PUBLIC_KEY__: string;
	interface Window {
		/** dipanggil saat aplikasi siap; splash di app.html lalu menutup diri */
		__splashDone?: () => void;
		/** splash sudah hilang (atau tidak ditampilkan sesi ini); event 'splash:gone' juga dikirim */
		__splashGone?: boolean;
	}
}

export {};
