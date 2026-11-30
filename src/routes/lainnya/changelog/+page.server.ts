import md from '../../../../CHANGELOG.md?raw';
import { parseChangelog } from '#lib/changelog.ts';
import type { PageServerLoad } from './$types';

// Diurai saat prerender. Aplikasi hanya menampilkan kelompok "Ringkasan" tiap versi (bahasa sehari-hari);
// catatan teknis lengkap tetap di CHANGELOG.md untuk pengembang.
export const load: PageServerLoad = () => ({
	releases: parseChangelog(md).map((r) => ({
		version: r.version,
		date: r.date,
		notes: r.groups.find((g) => g.title === 'Ringkasan')?.items ?? []
	}))
});
