import { redirect } from '@sveltejs/kit';

// Halaman ini sudah digabung ke Lainnya › Data. Alamat lama tetap dibuka supaya tautan lama tidak putus.
export function load() {
	redirect(308, '/lainnya/data');
}
