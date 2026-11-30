import { json } from '@sveltejs/kit';
import { dailyAyat } from '#lib/server/ayat.ts';

/** Kumpulan ayat untuk kartu "Ayat hari ini" di beranda, file terpisah seperti /data/daily.json. */
export const prerender = true;

export async function GET() {
	return json(await dailyAyat());
}
