import type { Handle } from '@sveltejs/kit/hooks';

// Font Latin utama (judul Fraunces, isi Plus Jakarta Sans) dipreload di <head> halaman prerender,
// supaya unduhannya mulai bersamaan dengan JavaScript, tidak menunggu CSS selesai diurai.
// Subset lain (latin-ext, Arab, Vietnam) tetap diunduh browser hanya bila hurufnya dipakai.
const MAIN_FONT = /(fraunces-latin-opsz|plus-jakarta-sans-latin-wght)-normal/;

export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		preload: (f) => f.type === 'js' || f.type === 'css' || (f.type === 'font' && MAIN_FONT.test(f.path))
	});
