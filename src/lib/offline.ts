/**
 * Fungsi murni untuk penyimpanan offline (pil "Menyiapkan offline", tawaran simpan Al-Qur'an,
 * dan halaman Lainnya > Penyimpanan offline). State-nya di #lib/state/offline.svelte.ts.
 */

export const SURAT_COUNT = 114;
/** cache isi surat, sama dengan nama di src/service-worker/sw.ts */
export const QURAN_CACHE = 'quran-surat';
/** cache font Arab pilihan, sama dengan nama di src/service-worker/sw.ts */
export const FONT_CACHE = 'font-arab';

/** Ukuran untuk dibaca orang: "0 MB", "12 KB", "1,3 MB" (koma desimal untuk bahasa Indonesia). */
export function formatSize(bytes: number, en = false): string {
	if (bytes <= 0) return '0 MB';
	if (bytes < 100 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
	const mb = (bytes / (1024 * 1024)).toFixed(1);
	return `${en ? mb : mb.replace('.', ',')} MB`;
}

/** Nomor surat dari URL isi surat (/data/quran/36.json), atau null. */
export function suratFromUrl(url: string): number | null {
	const m = /\/data\/quran\/(\d+)\.json$/.exec(new URL(url, 'http://x').pathname);
	const n = m ? Number(m[1]) : NaN;
	return n >= 1 && n <= SURAT_COUNT ? n : null;
}

/** Nomor surat yang belum tersimpan, urut dari 1. */
export function missingSurat(saved: Iterable<number>): number[] {
	const have = new Set(saved);
	return Array.from({ length: SURAT_COUNT }, (_, i) => i + 1).filter((n) => !have.has(n));
}

/** Perkiraan unduhan untuk surat yang belum tersimpan, sebanding dengan jumlahnya. */
export function remainingBytes(savedCount: number, totalBytes: number): number {
	const left = Math.max(0, SURAT_COUNT - savedCount);
	return Math.round((left / SURAT_COUNT) * totalBytes);
}

export type NetKind = 'wifi' | 'cellular' | 'saver' | 'unknown';

/**
 * Jenis jaringan dari Network Information API (hanya sebagian browser, terutama Chrome Android).
 * Hemat data lebih penting dari jenis koneksi. Bila tidak diketahui: 'unknown'.
 */
export function netKind(conn?: { type?: string; saveData?: boolean } | null): NetKind {
	if (!conn) return 'unknown';
	if (conn.saveData) return 'saver';
	if (conn.type === 'wifi' || conn.type === 'ethernet') return 'wifi';
	if (conn.type === 'cellular') return 'cellular';
	return 'unknown';
}
