import { mergeTanda, type Tanda } from './baca.ts';
import { mergeTracker } from './backup.ts';
import { mergeIbadah, type IbadahLog } from './ibadah.ts';
import { merge as mergeKoleksi, type Koleksi } from './koleksi.ts';
import type { TrackerData } from './tracker.ts';
import type { SyncKey } from './syncKeys.ts';

/**
 * Menyatukan isi satu bagian data bila HP ini dan server sama-sama berubah sejak sinkron terakhir.
 *
 * - Catatan (salat, ibadah, favorit dan koleksi doa, ayat tersimpan) digabung: tidak ada centang yang hilang.
 * - Posisi baca terakhir: yang paling baru.
 * - Pengaturan: milik HP ini, kecuali saat baru masuk akun (`fresh`), ketika pengaturan di akun yang dipakai.
 *   Jadi HP baru langsung ikut pengaturan lama, bukan menimpanya dengan nilai bawaan.
 */
export function resolve(key: SyncKey, local: unknown, remote: unknown, fresh: boolean): unknown {
	if (remote === null || typeof remote !== 'object') return local;
	switch (key) {
		case 'tracker':
			return mergeTracker(local as TrackerData, remote as TrackerData);
		case 'ibadah':
			return mergeIbadah(local as IbadahLog, remote as IbadahLog);
		case 'doa': {
			const l = local as DoaLike;
			const r = remote as DoaLike;
			const base = fresh ? { ...l, ...r } : { ...r, ...l };
			return {
				...base,
				favs: [...new Set([...(l.favs ?? []), ...(r.favs ?? [])])],
				koleksi: mergeKoleksi(l.koleksi ?? [], r.koleksi ?? []),
				read: l.readOn === r.readOn ? [...new Set([...(l.read ?? []), ...(r.read ?? [])])] : (l.readOn ?? '') > (r.readOn ?? '') ? l.read : r.read,
				readOn: (l.readOn ?? '') > (r.readOn ?? '') ? l.readOn : r.readOn
			};
		}
		case 'tanda-ayat':
			return { items: mergeTanda((local as { items: Tanda[] }).items ?? [], (remote as { items: Tanda[] }).items ?? []) };
		case 'profile': {
			// nama yang sudah diisi tidak ditimpa nama kosong; saat baru masuk, nama di akun didahulukan
			const l = (local as { name?: string }).name?.trim() ?? '';
			const r = (remote as { name?: string }).name?.trim() ?? '';
			return { ...(local as object), name: fresh ? r || l : l || r };
		}
		case 'baca-last':
			return ((remote as { at: number }).at ?? 0) > ((local as { at: number }).at ?? 0) ? remote : local;
		default:
			return fresh ? remote : local;
	}
}

interface DoaLike {
	favs?: number[];
	koleksi?: Koleksi[];
	readOn?: string;
	read?: number[];
}
