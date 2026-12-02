// Lihat https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {}
	/** versi dari package.json, disuntikkan saat build (vite.config.ts) */
	const __APP_VERSION__: string;
	/** hash commit pendek build ini, kosong bila tidak diketahui */
	const __APP_COMMIT__: string;
	/** perkiraan unduhan isi 114 surat (byte, gzip), dihitung saat build */
	const __QURAN_BYTES__: number;
	interface Window {
		/** dipanggil saat aplikasi siap; splash di app.html lalu menutup diri */
		__splashDone?: () => void;
		/** splash sudah hilang (atau tidak ditampilkan sesi ini); event 'splash:gone' juga dikirim */
		__splashGone?: boolean;
	}
}

export {};
