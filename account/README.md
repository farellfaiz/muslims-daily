# Server akun dan sinkron

Akun di Muslims Daily itu opsional. Gunanya satu: catatan salat dan ibadah, favorit dan koleksi doa, ayat
tersimpan, posisi baca, dan pengaturan ikut pindah ke HP lain. Tanpa akun aplikasi tetap jalan penuh dan offline.

Cloudflare Worker + D1, tanpa pustaka luar. Password di-hash PBKDF2-SHA256 (100.000 iterasi, batas Workers),
token sesi acak 32 byte yang disimpan di database hanya sha256-nya.

- Masuk: email + password, atau Google (OAuth dengan PKCE). Apple belum (butuh Apple Developer Program).
- Token dikirim lewat header `Authorization: Bearer`, bukan cookie: aplikasi dan server beda domain.
- Sinkron per bagian (`src/lib/syncKeys.ts`): tiap bagian punya `rev`. HP mengirim perubahan beserta rev terakhir
  yang ia kenal; bila HP lain sudah mengubah lebih dulu, server membalas 409 dengan isi terbaru, HP
  menggabungkannya (`src/lib/sync.ts`) lalu mengirim lagi. Catatan digabung, pengaturan ikut HP yang mengubah.
- Lupa password: belum ada reset lewat email (butuh layanan kirim email). Untuk sementara, pemilik email
  Gmail bisa masuk lewat Google dengan email yang sama lalu memasang password baru.
- Masuk lewat Google dengan email yang sama dengan akun email+password menautkan keduanya. Karena email
  pendaftaran tidak diverifikasi, password lama dan semua sesinya dicabut saat itu (melindungi dari orang
  yang lebih dulu mendaftarkan email milik orang lain).

Tes: `npm test` di root repo (`account/test/`).

## Pasang (sekali)

Semua perintah dari folder `account/`, memakai akun Cloudflare yang sama dengan Pages dan `push/`.

1. Buat database: `npx wrangler d1 create muslims-daily-account`, lalu salin `database_id` ke `wrangler.toml`.
2. Buat tabel: `npx wrangler d1 execute muslims-daily-account --remote --file=schema.sql`
3. Deploy: `npx wrangler deploy`. Alamatnya `https://muslims-daily-account.farellfaiz.workers.dev`
   (sudah tertulis di `ACCOUNT_URL` di `vite.config.ts`; bisa ditimpa variabel build `ACCOUNT_URL`,
   `ACCOUNT_URL=off` menyembunyikan fitur akun).
4. Cek: buka alamat itu, harus muncul `{"ok":true,...}`.

**Deploy worker ini dulu sebelum aplikasinya.** Begitu aplikasi versi ini terpasang, halaman Akun langsung
memanggil alamat di atas.

## Login Google

1. Buka [Google Cloud Console](https://console.cloud.google.com/), buat project (mis. `Muslims Daily`).
2. **APIs & Services > OAuth consent screen**: pilih *External*, isi nama aplikasi, email dukungan, logo,
   domain `muslimsdaily.id`, dan tautan kebijakan privasi. Scope cukup `openid`, `email`, `profile`
   (tidak perlu verifikasi Google untuk scope ini). Pindahkan status ke *In production*.
3. **Credentials > Create credentials > OAuth client ID**, jenis *Web application*:
   - Authorized redirect URI: `https://muslims-daily-account.farellfaiz.workers.dev/auth/google/callback`
   - Authorized JavaScript origins tidak perlu diisi (yang dipakai alur redirect di server).
4. Pasang rahasianya:
   `npx wrangler secret put GOOGLE_CLIENT_ID` lalu `npx wrangler secret put GOOGLE_CLIENT_SECRET`
5. Cek: `GET /` sekarang membalas `"google":true`.

Selama rahasia Google belum dipasang, tombol Google mengembalikan pesan "belum tersedia"; daftar dan masuk
pakai email tetap jalan.

## Origin

`ALLOWED_ORIGINS` di `wrangler.toml` mengatur siapa yang boleh memanggil API dan ke mana hasil login Google
dikembalikan. Tambahkan domain lain (mis. preview Pages) di sana bila perlu.

## Coba di laptop

`npx wrangler dev` menjalankan worker di `http://localhost:8787` dengan D1 lokal
(`npx wrangler d1 execute muslims-daily-account --local --file=schema.sql` dulu). Jalankan aplikasi dengan
`ACCOUNT_URL=http://localhost:8787` di `.env.local`.

## Data

- `users`: email, nama panggilan, hash password, id Google.
- `sessions`: sha256 token, berlaku setahun sejak terakhir dipakai.
- `stores`: isi tiap bagian yang disinkronkan (JSON), per akun.
- `oauth`, `attempts`: sementara (state login Google, batas percobaan login), dibersihkan cron harian.

Hapus akun dari aplikasi menghapus `users`, `sessions`, dan `stores` milik akun itu.
