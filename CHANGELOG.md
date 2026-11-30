# Changelog

Semua perubahan penting Muslims Daily dicatat di sini. Versi yang sedang terpasang terlihat di bagian bawah halaman **Lainnya** (mis. `v1.1.0 · a1b2c3d`), jadi tiap build bisa dicocokkan dengan commit-nya.

## Aturan versi

Pakai [Semantic Versioning](https://semver.org/lang/id/) `MAYOR.MINOR.PATCH`:

- **MAYOR** (**x**.0.0): perubahan besar yang mengubah cara pakai, atau membuat data lama (backup, catatan salat) perlu dipindahkan.
- **MINOR** (1.**x**.0): fitur baru atau perubahan yang terasa oleh pengguna, misalnya layar baru atau alur baru.
- **PATCH** (1.x.**y**): perbaikan bug, rapikan tampilan, ganti teks, atau optimasi.

Setiap commit yang mengubah aplikasi:

1. Tambah catatan di bagian versi teratas (kelompok **Baru**, **Diubah**, **Diperbaiki**).
2. Naikkan `version` di `package.json` sesuai aturan di atas. Beberapa commit boleh masuk ke versi yang sama selama belum dirilis.
3. Setelah dirilis atau di-deploy, beri tag git: `git tag -a v1.1.0 -m v1.1.0`.

Commit yang hanya menyentuh dokumen, landing page, atau skrip tidak wajib menaikkan versi aplikasi, cukup dicatat bila penting.

## 1.1.0 (2026-11-26)

### Baru
- Panduan tone of voice di `docs/tone-of-voice.md`.
- Versi aplikasi dan hash commit tampil di bagian bawah halaman Lainnya.

### Diubah
- Tagline jadi "Teman ibadahmu sehari-hari" di landing (judul hero, title halaman) dan onboarding.
- Onboarding dan splash memakai bingkai yang sama dengan aplikasi: kolom krem di tengah, latar biru langit dengan pola bintang.
- Animasi nav bawah ditulis ulang memakai transform dan opacity saja supaya mulus, termasuk di iPhone.

### Diperbaiki
- Tour: pindah ke halaman Kumpulan doa tidak lagi lambat dan kartunya tidak tampil dobel.
- Tour: sorotan tidak meleset bila Lanjut diketuk saat halaman masih bergulir.
- Strip biru di pinggir kanan onboarding dan splash.

## 1.0.0 (2026-11-08)

Rilis pertama. Mencakup semua commit sampai `aea1ae0`, termasuk persiapan deploy ke Cloudflare Pages.

- Jadwal salat dengan hero langit siang dan malam, koreksi jadwal per salat, dan pengaturan imsak.
- Tracker salat: sudah atau belum, streak, heatmap, konsistensi per salat.
- Kumpulan doa dari NU Online dan buku Kemenag RI, dengan favorit dan koleksi pribadi.
- Dzikir setelah salat dan dzikir pagi petang dengan penghitung.
- Al-Qur'an: daftar surat, juz, halaman baca, arti per kata, dan progres baca.
- Kiblat dengan kompas.
- Notifikasi adzan, ajakan install ke home screen, splash, tour aplikasi.
- Mode gelap, dua bahasa (Indonesia dan English), backup dan restore data.
- Landing page dengan animasi scroll.
- Onboarding layar penuh untuk pengguna baru: bahasa, isi aplikasi, lokasi, dan tawaran tour.
- Udzur ditandai per hari langsung dari kartu catatan salat di Beranda.
- Landing: tampilan mobile yang lebih rapi, animasi lebih ringan, tombol Lanjut, dan toggle bahasa.
