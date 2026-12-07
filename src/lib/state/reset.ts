import { pushSync, syncPush } from './push.svelte.ts';

/**
 * Hapus semua data pengguna di perangkat ini: catatan salat dan ibadah, favorit, koleksi doa,
 * ayat tersimpan, dan semua pengaturan (semua kunci `md:` di localStorage dan sessionStorage).
 * Bila notifikasi adzan lewat server push aktif, langganannya dicabut dulu supaya server ikut lupa.
 *
 * Surat Al-Qur'an dan huruf yang tersimpan untuk offline sengaja dibiarkan: itu salinan isi app,
 * bukan data pribadi, dan bisa dihapus sendiri di halaman Penyimpanan offline.
 *
 * Setelah itu halaman dimuat ulang dari Beranda, supaya semua state mulai lagi dari nilai awal.
 */
export async function wipeUserData(): Promise<void> {
	if (pushSync.value.endpoint) {
		// jangan sampai server yang lambat menahan penghapusan
		await Promise.race([syncPush(null).catch(() => false), new Promise((r) => setTimeout(r, 4000))]);
	}
	for (const store of [localStorage, sessionStorage]) {
		try {
			for (const k of Object.keys(store)) if (k.startsWith('md:')) store.removeItem(k);
		} catch {
			/* storage diblokir: tidak ada yang tersimpan */
		}
	}
	location.replace('/');
}
