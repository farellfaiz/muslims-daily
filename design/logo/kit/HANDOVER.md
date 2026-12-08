# Serah terima logo Muslims Daily

Dibuat dengan metode [logo-design-skill](https://github.com/kaankiziltug/logo-design-skill), mode Redesign. Arah B "Pintu fajar" dipilih dari ronde 1 (`../round-1/`).

## Alasan

Ikon lama memakai pintu bawang + matahari + bukit, tapi idenya bergantung pada warna: di satu warna matahari dan bukit melebur, di 16 px tinggal pintu kosong. Versi baru menjaga dua aset terkuat (siluet pintu bawang navy dan matahari peach), membuang bukit, dan menjadikan fajar sebagai lubang di kaki pintu. Hasilnya satu bentuk padat yang tetap terbaca di 16 px dan dalam satu warna.

## Isi folder

- `master/`: SVG induk. Simbol (warna, navy, hitam, putih, terbalik-warna, potongan kecil), lockup horizontal dan bertumpuk, wordmark.
- `export/symbol/`: varian simbol, PNG 512/1024, `favicon.ico`, `favicon.svg` (sadar mode gelap), `icon-192/512.png`, `maskable-512.png`, `apple-touch-icon.png`, `site.webmanifest`, `head-snippet.html`.
- `export/horizontal/`, `export/stacked/`: hitam, putih, navy (SVG + PNG 1200).
- `board/presentation.html` + `board/slides/`: papan presentasi dengan mockup app, web, profil sosial, tab, stiker, kartu nama.
- `guidelines.md`: panduan pemakaian.
- `preview-final.html`, `compare-lockups.html`: lembar uji.

## Koreksi yang dilakukan

- Lubang fajar r 38 → 50 (ronde 1), tepi kurva pintu dibuat menyambung mulus (garis singgung segaris di titik sambung).
- Pusat optis simbol 2 unit di atas pusat geometris.
- Versi terbalik ditipiskan sekitar 2 unit (pintu lebih sempit, lubang r 52) supaya tidak tampak lebih tebal di latar gelap.
- Potongan kecil: pintu 6 % lebih besar, ujung lebih pendek, lubang r 56, celah matahari 20 unit (≈ 1,25 px di 16 px).
- Lockup horizontal: tinggi simbol = 2 × tinggi huruf kapital, pita kapital ditengahkan ke pusat optis simbol, jarak = jari-jari lubang fajar. Bertumpuk: simbol 1,5 ×, wordmark 0,8 ×.
- Spasi wordmark: tracking −8 unit, kerning manual untuk "Mu", "Da", "ly".

## Hasil uji

- `svg_audit`: semua simbol 100/100. Lockup dan wordmark 91–92/100, satu peringatan "complex" karena huruf serif Fraunces punya banyak titik; ini wajar untuk huruf dan bukan masalah produksi.
- 16 / 32 / 48 px, blur, cermin: lolos. Diputar 180° terbaca seperti perisai, tidak bermasalah.
- Favicon navy di latar navy hilang; karena itu `favicon.svg` berganti ke krem saat mode gelap. `favicon.ico`/PNG tetap navy.
- Mockup di papan memakai teks contoh bawaan script (nama "Alex Morgan", handle @muslimsdaily, domain muslimsdaily.com). Itu hanya pengisi, bukan akun atau domain yang sudah dicek.

## Yang masih terbuka

- Cek merek dagang dan reverse image search belum dilakukan.
- Padanan Pantone dan CMYK berprofil belum ditentukan.
- Belum dipasang ke app. `static/` dan `static/icons/` masih memakai ikon lama. Pemasangan = salin set ikon web, sesuaikan manifest di `vite.config.ts` dan `src/app.html`, lalu catat versi di CHANGELOG.

## Checklist akhir (process.md §7)

- [x] Tidak ada titik ganda atau path terbuka di simbol; semua path ditutup `Z`.
- [x] Sudut dan kurva siluet bersih.
- [x] Semua teks sudah jadi outline; tidak ada font live, raster, filter, atau efek di master.
- [x] Tidak ada stroke; semua isian.
- [x] Bentuk sewarna sudah satu path; matahari sengaja terpisah oleh celah.
- [x] viewBox konsisten, simbol ditengahkan secara optis.
- [x] Warna persis sesuai palet; versi satu warna dan terbalik tersedia.
- [x] Set file sesuai kit yang ditawarkan.
- [x] Iterasi tersimpan dengan nama versi di `../round-1/`.
