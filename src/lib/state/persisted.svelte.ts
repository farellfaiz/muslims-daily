import { browser } from '$app/env';
import { SYNC_KEYS } from '#lib/syncKeys.ts';

/**
 * State reaktif yang tersimpan di localStorage perangkat.
 * Semua data pengguna (catatan salat, favorit, pengaturan) tersimpan di HP-nya sendiri, tanpa pelacakan.
 * Pengecualiannya: bila notifikasi adzan dinyalakan, pengaturan jadwalnya dikirim ke server push
 * (lihat push.svelte.ts), dan bila pengguna masuk akun, bagian di SYNC_KEYS ikut sinkron (lihat sync.svelte.ts).
 *
 * Perubahan wajib lewat `value = ...` (ganti objek utuh), bukan mutasi dalam,
 * supaya setiap perubahan pasti tersimpan.
 */
export class Persisted<T> {
	/** Semua yang sudah dibuat, menurut nama kuncinya (tanpa `md:`). Dipakai sinkron akun. */
	static all = new Map<string, Persisted<unknown>>();

	readonly name: string;
	#key: string;
	#initial: T;
	#value = $state() as T;

	constructor(key: string, initial: T) {
		this.name = key;
		this.#key = 'md:' + key;
		Persisted.all.set(key, this as Persisted<unknown>);
		this.#value = initial;
		this.#initial = initial;
		if (browser) {
			try {
				const raw = localStorage.getItem(this.#key);
				if (raw) this.#value = { ...initial, ...JSON.parse(raw) };
			} catch {
				/* storage diblokir (mode privat): pakai nilai awal */
			}
		}
	}

	get value(): T {
		return this.#value;
	}

	set value(v: T) {
		this.apply(v);
		if (syncTrack.on && SYNCED.has(this.name)) markDirty(this.name);
	}

	/** Baca ulang isi yang ditulis tab lain (JSON dari localStorage), dilengkapi nilai awal seperti saat dibuat. */
	reload(raw: string) {
		this.#value = { ...this.#initial, ...JSON.parse(raw) };
	}

	/** Ganti isi tanpa dicatat sebagai perubahan untuk sinkron (dipakai saat menerima data dari akun). */
	apply(v: T) {
		this.#value = v;
		if (browser) {
			try {
				localStorage.setItem(this.#key, JSON.stringify(v));
			} catch {
				/* penuh atau diblokir: state tetap jalan di memori */
			}
		}
	}
}

const SYNCED = new Set<string>(SYNC_KEYS);

// App terbuka di dua tab sekaligus: perubahan di tab lain ikut tampil di sini. Tanpa ini tab yang tertinggal
// bisa mengirim isi lamanya ke akun dan menimpa perubahan dari tab lain.
if (browser) {
	addEventListener('storage', (e) => {
		if (!e.key?.startsWith('md:') || e.storageArea !== localStorage) return;
		const name = e.key.slice(3);
		if (name === 'akun') syncTrack.on = signedIn();
		const p = Persisted.all.get(name);
		if (!p) return;
		try {
			if (e.newValue) p.reload(e.newValue);
		} catch {
			/* isi rusak: biarkan */
		}
	});
}
const DIRTY_KEY = 'md:sync-dirty';

/**
 * Pencatat perubahan untuk sinkron akun. Aktif selama ada akun yang masuk di HP ini, sejak halaman dibuka,
 * jadi perubahan sebelum kode sinkron selesai diunduh tetap tercatat. `changed` dipasang oleh sync.svelte.ts.
 */
export const syncTrack: { on: boolean; changed: ((key: string) => void) | null } = { on: signedIn(), changed: null };

function signedIn(): boolean {
	if (!browser) return false;
	try {
		return !!JSON.parse(localStorage.getItem('md:akun') ?? '{}').token;
	} catch {
		return false;
	}
}

/** Bagian yang berubah di HP ini dan belum diterima server. */
export function dirtyKeys(): string[] {
	try {
		const v = JSON.parse(localStorage.getItem(DIRTY_KEY) ?? '[]');
		return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : [];
	} catch {
		return [];
	}
}

export function setDirty(keys: string[]): void {
	try {
		if (keys.length) localStorage.setItem(DIRTY_KEY, JSON.stringify([...new Set(keys)]));
		else localStorage.removeItem(DIRTY_KEY);
	} catch {
		/* storage diblokir */
	}
}

function markDirty(name: string): void {
	const cur = dirtyKeys();
	if (!cur.includes(name)) setDirty([...cur, name]);
	syncTrack.changed?.(name);
}
