import { Persisted } from './persisted.svelte.ts';

/** Akun yang masuk di HP ini. Dipisah dari sync.svelte.ts supaya halaman lain bisa membacanya tanpa mengunduh kode sinkron. */
export interface AccountUser {
	id: string;
	email: string;
	name: string;
	/** sudah punya password (bukan hanya Google) */
	hasPassword: boolean;
	google: boolean;
}

export const akun = new Persisted<{ token: string; user: AccountUser | null }>('akun', { token: '', user: null });
