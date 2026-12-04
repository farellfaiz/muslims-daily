# Icon app

Arsip dan alternatif icon. Folder ini tidak ikut di-build. Icon yang dipakai app ada di `static/` dan `static/icons/`.

- `v1-asli/`: icon asli (PNG) sebelum redesign.
- `alt-1/`: bukit masuk ke dalam pintu, kedua sudut bawah membulat, gambar 10% lebih besar. Di versi maskable gambarnya diperkecil (skala 0.9) supaya kaki pintu tidak terpotong saat Android memotongnya jadi lingkaran.

Untuk merender SVG sebuah alternatif jadi PNG ukuran app (hasilnya di `<folder>/png/`):

```
node design/icon/render.mjs design/icon/alt-1
```
