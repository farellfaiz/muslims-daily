# Muslims Daily: panduan logo (ringkas)

## 1. Logo

- **Ide**: pintu bawang yang menyimpan fajar di kakinya. Setiap hari dimulai dari pintu ibadah.
- **Versi**: horizontal (utama) · bertumpuk · simbol saja · wordmark saja.
- **File**: `master/` berisi SVG induk. `export/` berisi varian siap pakai (SVG + PNG) dan set ikon web. Untuk layar pakai SVG/PNG (RGB). Untuk cetak minta percetakan memakai SVG + kode CMYK di bawah.

| Pakai untuk | File |
|---|---|
| Header web, README | `master/md-horizontal-color.svg` |
| Format persegi, splash, poster | `master/md-stacked-color.svg` |
| Ikon app, avatar | `export/symbol/md-symbol-app-icon.svg` |
| Tab browser, ≤ 32 px | `export/symbol/favicon.svg` (otomatis krem di mode gelap) |
| Latar gelap | `*-white.svg` atau `*-reversed-color.svg` |
| Satu warna | `*-black.svg` atau `*-mono-33506f.svg` |

## 2. Ruang kosong

Sisakan ruang kosong selebar **1 × jari-jari lubang fajar** di semua sisi. Ukuran itu sama dengan jarak simbol ke wordmark di lockup horizontal. Ruang ini ikut membesar dan mengecil bersama logo.

## 3. Ukuran minimum

| Versi | Layar | Cetak |
|---|---|---|
| Horizontal | lebar 140 px | lebar 35 mm |
| Bertumpuk | lebar 110 px | lebar 25 mm |
| Simbol | 16 px (pakai versi kecil / `favicon.svg`) | 6 mm |

Di bawah 32 px selalu pakai potongan kecil (`md-symbol-small-*`): ujung pintu lebih pendek, lubang fajar lebih lebar, celah matahari lebih besar.

## 4. Warna

| Nama | HEX | RGB | CMYK (konversi kasar) | Peran |
|---|---|---|---|---|
| Navy pintu | `#33506F` | 51 80 111 | 54 28 0 56 | warna utama, pintu dan wordmark |
| Peach fajar | `#EDA07D` | 237 160 125 | 0 32 47 7 | aksen, hanya untuk matahari |
| Krem | `#FDF3EA` | 253 243 234 | 0 4 8 1 | logo di latar gelap |
| Langit | `#D0E3F3` | 208 227 243 | 14 7 0 5 | latar ikon app |

CMYK di atas hasil hitungan dari RGB, belum dicek dengan profil cetak. Padanan Pantone belum ditentukan; cocokkan di buku warna sebelum cetak.

**Kontras**: navy di putih 8,3:1 · navy di langit 6,3:1 · krem di navy 7,6:1. Peach di putih hanya 2,1:1, jadi peach tidak pernah dipakai sendirian untuk logo atau teks.

**Pasangan yang boleh**: warna penuh di putih/krem/langit · krem + peach di navy · putih di hitam · hitam di putih. Di foto, pakai versi putih atau hitam di area yang tenang.

## 5. Tipografi

- Wordmark: Fraunces (opsz 72, wght 600, SOFT 50, WONK 0), sudah diubah jadi path. Jangan mengetik ulang.
- Huruf app: Fraunces untuk judul, Plus Jakarta Sans untuk isi. Keduanya berlisensi SIL OFL, boleh untuk logo.

## 6. Jangan

Jangan ditarik atau dipipihkan · jangan diberi warna di luar palet · jangan diputar · jangan diberi bayangan, garis tepi, gradasi, atau efek · jangan menggeser atau mengubah ukuran bagian lockup · jangan menaruh matahari peach tanpa pintunya · jangan dipakai di latar ramai tanpa wadah.
