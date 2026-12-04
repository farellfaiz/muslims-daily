import { emptySession, startSession, type BacaSession, type Tanda } from '#lib/baca.ts';
import { SURAT_URL, type Surat } from '#lib/quran.ts';
import { Persisted } from './persisted.svelte.ts';

/** Sesi baca yang sedang berjalan (bertahan walau aplikasi ditutup atau pindah surat). */
export const bacaSesi = new Persisted<BacaSession>('baca-sesi', emptySession());
/** Ayat terakhir sesi yang disimpan, untuk "Lanjut baca" di Beranda. s = 0 berarti belum pernah. */
export const bacaLast = new Persisted<{ s: number; a: number; at: number }>('baca-last', { s: 0, a: 0, at: 0 });
/** Ayat tersimpan (bookmark). */
export const tandaAyat = new Persisted<{ items: Tanda[] }>('tanda-ayat', { items: [] });

/** State layar (tidak disimpan): ayat di garis baca dan lembar Selesai. */
class BacaUI {
	/** ayat yang sedang di garis baca halaman surat; null di luar halaman surat */
	at = $state<{ s: number; a: number } | null>(null);
	/** lembar ringkasan sesi terbuka */
	sheet = $state(false);
	/** "Selesai di ayat ini": batas akhir rentang yang dipilih dari menu ayat */
	endAt = $state<{ s: number; a: number } | null>(null);
	/** mode Mushaf sedang layar penuh: navigasi bawah ikut keluar layar */
	full = $state(false);
	/**
	 * Mode Mushaf: sesi baca dilebur ke tab Al-Qur'an di navigasi (cincin target + waktu), bukan bilah di atasnya.
	 * Diisi halaman Mushaf selama terbuka: jumlah hari ini (termasuk sesi) dan target.
	 */
	ring = $state<{ amount: number; goal: number } | null>(null);
}
export const bacaUI = new BacaUI();

export function mulaiBaca(s: number, a: number) {
	bacaSesi.value = startSession(Date.now(), s, a);
}

/** Daftar surat (nama, jumlah ayat), diunduh sekali lalu dipakai ulang. Sudah di-precache untuk offline. */
let suratList: Promise<Surat[]> | null = null;
export function loadSuratList(): Promise<Surat[]> {
	suratList ??= fetch(SURAT_URL).then((r) => {
		if (!r.ok) throw new Error(`${SURAT_URL} ${r.status}`);
		return r.json();
	});
	suratList.catch(() => (suratList = null));
	return suratList;
}
