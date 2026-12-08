import { describe, expect, it } from 'vitest';
import { resolve } from './sync.ts';

describe('resolve', () => {
	it('catatan salat digabung', () => {
		const a = { logs: { '2026-12-07': { subuh: true } }, udzurDays: [], udzurSince: null };
		const b = { logs: { '2026-12-07': { isya: true }, '2026-12-08': { subuh: true } }, udzurDays: ['2026-12-01'], udzurSince: null };
		expect(resolve('tracker', a, b, false)).toEqual({
			logs: { '2026-12-07': { subuh: true, isya: true }, '2026-12-08': { subuh: true } },
			udzurDays: ['2026-12-01'],
			udzurSince: null
		});
	});

	it('pengaturan: milik HP ini, kecuali baru masuk', () => {
		expect(resolve('settings', { method: 'kemenag' }, { method: 'mwl' }, false)).toEqual({ method: 'kemenag' });
		expect(resolve('settings', { method: 'kemenag' }, { method: 'mwl' }, true)).toEqual({ method: 'mwl' });
	});

	it('favorit dan koleksi doa digabung, tampilan ikut aturan pengaturan', () => {
		const l = { view: 'card', sort: 'kat', favs: [1, 2], readOn: '2026-12-08', read: [5], koleksi: [{ id: 'a', name: 'Pagi', ids: [1] }] };
		const r = { view: 'list', sort: 'az', favs: [2, 3], readOn: '2026-12-07', read: [9], koleksi: [{ id: 'a', name: 'Pagi', ids: [4] }, { id: 'b', name: 'Safar', ids: [7] }] };
		const out = resolve('doa', l, r, false) as typeof l;
		expect(out.view).toBe('card');
		expect(out.favs).toEqual([1, 2, 3]);
		expect(out.koleksi.map((k) => [k.id, k.ids])).toEqual([['a', [1, 4]], ['b', [7]]]);
		expect([out.readOn, out.read]).toEqual(['2026-12-08', [5]]);
		expect((resolve('doa', l, r, true) as typeof l).view).toBe('list');
	});

	it('posisi baca terakhir: yang terbaru', () => {
		expect(resolve('baca-last', { s: 1, a: 1, at: 5 }, { s: 2, a: 3, at: 9 }, false)).toEqual({ s: 2, a: 3, at: 9 });
		expect(resolve('baca-last', { s: 1, a: 1, at: 10 }, { s: 2, a: 3, at: 9 }, true)).toEqual({ s: 1, a: 1, at: 10 });
	});

	it('nama panggilan: tidak tertimpa nama kosong, saat baru masuk nama di akun didahulukan', () => {
		expect(resolve('profile', { name: 'Ais' }, { name: '' }, true)).toEqual({ name: 'Ais' });
		expect(resolve('profile', { name: '' }, { name: 'Aisyah' }, false)).toEqual({ name: 'Aisyah' });
		expect(resolve('profile', { name: 'Ais' }, { name: 'Aisyah' }, true)).toEqual({ name: 'Aisyah' });
		expect(resolve('profile', { name: 'Ais' }, { name: 'Aisyah' }, false)).toEqual({ name: 'Ais' });
	});

	it('isi server kosong: pakai milik HP ini', () => {
		expect(resolve('tracker', { logs: {} }, null, true)).toEqual({ logs: {} });
	});
});
