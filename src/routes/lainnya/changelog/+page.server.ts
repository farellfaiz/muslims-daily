import md from '../../../../CHANGELOG.md?raw';
import { parseChangelog } from '#lib/changelog.ts';
import type { PageServerLoad } from './$types';

// Diurai saat prerender: halaman hanya membawa data rilis, bukan berkas markdown-nya.
export const load: PageServerLoad = () => ({ releases: parseChangelog(md) });
