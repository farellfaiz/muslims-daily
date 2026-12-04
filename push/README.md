# Server notifikasi adzan (Web Push)

Di iPhone, PWA dibekukan begitu ditinggal, jadi penjadwal di halaman tidak bisa memunculkan notifikasi saat
aplikasi ditutup. Server kecil ini yang mengirimnya lewat Web Push: Cloudflare Worker, D1, dan Cron Trigger
tiap menit.

- `POST /subscribe` menyimpan langganan push beserta `PushConfig` (lokasi dibulatkan ~1 km, metode, koreksi,
  zona waktu, bahasa, pilihan adzan), lalu menghitung notifikasi berikutnya.
- `POST /unsubscribe` menghapusnya (saat notifikasi dimatikan di aplikasi).
- Cron tiap menit mengambil baris yang `next_at`-nya jatuh tempo, mengirim push (terenkripsi, VAPID), lalu
  menghitung notifikasi berikutnya. Langganan yang dibalas 404/410 dihapus.

Jadwal dan teks memakai kode yang sama dengan aplikasi (`src/lib/adzan.ts`, `src/lib/adzanPush.ts`,
`src/lib/prayer.ts`). Enkripsi Web Push dan VAPID ditulis sendiri di `src/webpush.ts` dengan WebCrypto,
tanpa pustaka luar. Tes: `npm test` di root repo (`push/test/`).

## Pasang (sekali)

Semua perintah dijalankan dari folder `push/`, memakai akun Cloudflare yang sama dengan Pages.

1. Login: `npx wrangler login`
2. Buat database: `npx wrangler d1 create muslims-daily-push`, lalu salin `database_id` ke `wrangler.toml`.
3. Buat tabel: `npx wrangler d1 execute muslims-daily-push --remote --file=schema.sql`
4. Buat kunci VAPID: `node scripts/vapid-keys.mjs`. Simpan keduanya di pengelola kata sandi.
5. Pasang rahasia: `npx wrangler secret put VAPID_PUBLIC_KEY` lalu `npx wrangler secret put VAPID_PRIVATE_KEY`
6. Deploy: `npx wrangler deploy`. Alamatnya `https://muslims-daily-push.farellfaiz.workers.dev`
   (bisa diganti domain sendiri seperti `push.muslimsdaily.id` di tab **Domains & Routes** worker).
7. Alamat worker dan kunci publik ditulis di `PUSH` di `vite.config.ts` (keduanya publik). Bila berganti,
   ubah di sana, atau timpa lewat variabel build `PUSH_URL` dan `VAPID_PUBLIC_KEY` (Pages atau file `.env`).
   `PUSH_URL=off` membuat build tanpa Web Push.

Sudah terpasang (4 Des 2026): database, tabel, kedua rahasia, dan worker di akun yang memegang Pages.
`ALLOWED_ORIGINS` di `wrangler.toml` menentukan origin mana yang boleh berlangganan.

## Batas paket gratis

Workers gratis membatasi 50 subrequest dan sekitar 10 ms CPU per putaran cron. Karena itu satu putaran
memproses paling banyak `BATCH` (bawaan 40) langganan yang jatuh tempo; sisanya terkirim menit berikutnya.
Selama pengguna masih sedikit ini cukup. Kalau notifikasi mulai telat semenit atau lebih, naikkan ke paket
Workers Paid lalu besarkan `BATCH` (mis. 500).

Log pengiriman: `npx wrangler tail`.

## Mengganti kunci VAPID

Ganti kedua rahasia di worker dan `VAPID_PUBLIC_KEY` di Pages, lalu deploy keduanya. Aplikasi
berlangganan ulang dengan kunci baru saat dibuka; langganan lama ditolak layanan push dan terhapus
setelah 20 kali gagal.
