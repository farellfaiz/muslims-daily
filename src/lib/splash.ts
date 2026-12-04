/**
 * Jalankan `f` setelah splash hilang (langsung bila splash tidak tampil sesi ini).
 * Kerja latar yang berat (pemasangan service worker, pemuatan kode tab lain) ditunda sampai di sini:
 * selama splash, CPU dan GPU HP dipakai animasinya, dan kerja tambahan membuat lentera dan pintunya tersendat.
 */
export function afterSplash(f: () => void): () => void {
	if (typeof window === 'undefined') return () => {};
	if (window.__splashGone) {
		f();
		return () => {};
	}
	addEventListener('splash:gone', f, { once: true });
	return () => removeEventListener('splash:gone', f);
}
