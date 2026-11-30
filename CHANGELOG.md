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

## 1.4.0 (2026-11-30)

### Baru
- Menu Changelog di Lainnya: daftar perubahan tiap versi, versi yang sedang dipakai ditandai.
- Ukuran huruf Arab global di Lainnya > Huruf Arab: slider dengan contoh langsung dan tombol kembali ke bawaan. Ukurannya sama dengan tombol A−/A+ di layar baca, dan sekarang ikut mengubah kartu Ayat hari ini dan Doa pilihan di Beranda.
- Pratinjau di Lainnya > Huruf Arab bisa dibuka dan dilipat (bawaannya tertutup), posisinya diingat.

### Diubah
- Huruf Arab bawaan sekarang Scheherazade New (ikut disimpan untuk offline). Yang sudah memilih Amiri tetap memakai Amiri; Amiri sekarang diunduh saat dipilih.
- Kartu pilihan di Lainnya > Huruf Arab dirapikan: panel contoh huruf besar berpola, label Bawaan, dan tanda centang.
- Bagian Tampilan di Lainnya dirapikan: Huruf Arab paling atas dengan ubin pintu lengkung, lalu Tema dan Bahasa dipisah garis tipis.
- Pilihan Tema jadi tiga ubin bergambar pintu lengkung (siang, malam, dan separuh-separuh untuk Device) dengan tanda centang; pilihan Bahasa memakai indikator yang meluncur.
- Halaman Lainnya ditata ulang: banner Install navy dengan gambar pintu lengkung, lalu Tampilan, lalu satu kartu ringkasan jadwal (lokasi, metode, imsak) dengan tiga ubin Metode, Koreksi, dan Adzan. Ubin Adzan berwarna rose bila izin notifikasi ditolak. Cadangan data dan Tour aplikasi dikumpulkan di satu daftar.

## 1.3.0 (2026-11-30)

### Baru
- Pilihan huruf Arab di Lainnya > Huruf Arab: Amiri (bawaan), Scheherazade New, Noto Naskh Arabic, dan Harmattan, dengan pratinjau Al-Fatihah dan tombol ukuran huruf. Berlaku untuk ayat, doa, dan dzikir. Huruf selain Amiri diunduh saat pertama dipakai lalu disimpan untuk offline.

### Diperbaiki
- Kartu Ayat hari ini dan Doa pilihan bisa digeser dengan mouse di laptop; sebelumnya yang terseret malah link kartunya.

## 1.2.0 (2026-11-30)

### Baru
- Kartu "Ayat hari ini" di Beranda: satu ayat pilihan per hari (teks Utsmani + terjemahan Kemenag dari data Al-Qur'an yang sudah ada), tap untuk membuka ayat itu di suratnya. Daftar ayat ada di `src/lib/server/ayat.ts`.
- Ayat hari ini dan Doa pilihan jadi satu deretan yang bisa di-swipe, dengan fade in/out dan titik penanda.

### Diubah
- Teks Al-Qur'an memakai font Amiri Quran: tanda waqaf dan harakat bertumpuk tidak lagi saling tabrak, jarak baris lebih lega.
- Halaman surat: setelah bilah atas tergulir, pilihan Latin, Terjemahan, Per kata, dan ukuran huruf bisa dibuka di bilah lengket lewat tombol di sebelah "Ke ayat" (bawaannya tertutup, pilihannya diingat).

### Diperbaiki
- Tanda waqaf di Al-Qur'an tidak lagi melayang sendiri (data quran.com menaruh spasi sebelum tanda itu).
- Tidak ada lagi mim kecil melayang di bawah kata (mis. "هُدًى"): kode tanwin quran.com diganti tanwin terbuka untuk idgham/ikhfa', dan harakat + mim kecil untuk iqlab, seperti di Mushaf Madinah.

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
