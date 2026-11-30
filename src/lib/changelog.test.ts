import { describe, expect, it } from 'vitest';
import { inline, parseChangelog } from './changelog.ts';
import md from '../../CHANGELOG.md?raw';

describe('changelog', () => {
	it('mengenali kode dan teks tebal', () => {
		expect(inline('Lihat `a.ts` dan **Lainnya** ya')).toEqual([
			{ k: 'text', v: 'Lihat ' },
			{ k: 'code', v: 'a.ts' },
			{ k: 'text', v: ' dan ' },
			{ k: 'bold', v: 'Lainnya' },
			{ k: 'text', v: ' ya' }
		]);
	});

	it('hanya mengambil bagian versi', () => {
		const r = parseChangelog(
			['# Changelog', '## Aturan versi', '- bukan rilis', '## 1.1.0 (2026-11-26)', '### Baru', '- satu', '### Diperbaiki', '- dua', '- tiga'].join('\n')
		);
		expect(r).toEqual([
			{
				version: '1.1.0',
				date: '2026-11-26',
				groups: [
					{ title: 'Baru', items: [[{ k: 'text', v: 'satu' }]] },
					{ title: 'Diperbaiki', items: [[{ k: 'text', v: 'dua' }], [{ k: 'text', v: 'tiga' }]] }
				]
			}
		]);
	});

	it('CHANGELOG.md terurai dan versi teratas sama dengan package.json', async () => {
		const { version } = (await import('../../package.json')).default;
		const r = parseChangelog(md);
		expect(r.length).toBeGreaterThan(0);
		expect(r[0].version).toBe(version);
		for (const rel of r) expect(rel.groups.some((g) => g.items.length)).toBe(true);
	});
});
