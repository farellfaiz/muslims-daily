// Kerangka aplikasi tanpa isi, untuk service worker (lihat src/service-worker/sw.ts).
// Tanpa SSR, HTML hasil prerender tidak memuat halaman apa pun; saat disajikan di URL lain
// (mis. /doa/doa-keseharian/doa-bercermin), router SvelteKit merender halaman sesuai URL itu
// dengan data __data.json yang sudah tersimpan. Berbeda dengan 404.html, file ini selalu
// dikirim server dengan status 200, syarat agar bisa di-precache.
export const ssr = false;
