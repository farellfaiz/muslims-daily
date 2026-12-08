# Logo Muslims Daily: ronde 1

Dikerjakan dengan metode [logo-design-skill](https://github.com/kaankiziltug/logo-design-skill), mode Redesign, jalur cepat (tanpa wawancara, asumsi ditulis di bawah).

## Brief

- **Ringkasan**: PWA open source pendamping ibadah harian (jadwal dan catatan salat, doa, dzikir, Al-Qur'an, kiblat).
- **Audiens**: muslim Indonesia yang ingin mulai memperbaiki ibadah. Mereka bertemu logo di home screen, tab browser, dan splash.
- **Kata sifat**: tenang, elegan, akrab, berirama harian, berkarakter. **Hindari kesan**: generik, kaku, ramai.
- **Lanskap kategori**: bulan sabit + bintang, kubah, menara, Ka'bah, tangan berdoa, tasbih, kaligrafi generik. Pintu lengkung bawang juga sudah umum.
- **Hipotesis jenis logo**: simbol ringkas (letterform atau simbol kompak) karena pemakaian utama adalah ikon app.
- **Harus jalan di**: 16 px favicon, ikon app (termasuk dipotong lingkaran di Android), mode gelap, satu warna.
- **Batasan / ekuitas**: pintu bawang navy, matahari peach, bukit krem. Siluet pintu bawang adalah ekuitas terkuat.
- **Kriteria sukses**: terbaca di 16 px dalam satu warna, punya satu ciri yang tidak dimiliki app salat lain.
- **Asumsi**: belum ada pengguna luas sehingga ekuitas masih kecil; keputusan di pemilik app; font Fraunces (OFL, boleh untuk logo).

## Diagnosis ikon sekarang (singkat)

Satu warna: matahari dan bukit melebur jadi gumpalan dengan takik. Di 16 px tinggal pintu kosong. Idenya (fajar di balik pintu) bergantung pada warna.

## Peta kata → konsep

harian → busur matahari, lima waktu, ritme · ibadah → pintu, mihrab, sujud · Muslims/daily → huruf m dan d · tenang → cakrawala, fajar.

Longlist 10 kalimat dan skornya ada di riwayat percakapan. Tiga yang dibangun:

| | Konsep | Jenis | Posisi redesign |
|---|---|---|---|
| A | Lima titik salat di atas cakrawala, Dzuhur paling tinggi | abstrak | revolusi |
| B | Pintu bawang padat, fajar jadi lubang di kakinya | ruang negatif | evolusi |
| C | Huruf m dari dua pintu bawang yang berbagi satu kaki | letterform | tengah |

## Iterasi

- A: v1 terbaca mahkota/orang mengelilingi meja; v2 (titik di cincin) seperti molekul; v3 (busur + matahari) seperti mouse; v4 (kubah berlubang) seperti kepik. v5 = v1 ditengahkan, dibawa ke checkpoint dengan risikonya.
- B: v1 lubang fajar terlalu kecil (mirip rumah); v2 lubang r 38 → 50.
- C: v1 lengkung bulat terlalu dekat dengan "M dua lengkung" McDonald's; v2 puncak dibuat ujung bawang (ogee).

## Hasil uji (svg_audit, preview_sheet, concept_sheet)

- Audit: ketiganya 99–100/100, satu warna, tanpa stroke, tanpa teks di simbol.
- C v2: terbaca sebagai m dari 16 sampai 256 px; diputar 180° jadi w (tidak bermasalah). Ujung bawang hampir hilang di 16 px dan bobotnya lebih ringan dari logo pembanding di shelf test → perlu potongan kecil dan kaki sedikit lebih tebal.
- B v2: paling kuat di 16 px, tapi siluet kubah/pintu umum di kategori.
- A v5: siluet bersih, tapi risiko dibaca sebagai mahkota atau ikon "rapat".
- Lockup memakai Fraunces sebagai `<text>` dengan font tertanam: belum di-outline, hanya untuk eksplorasi.
- Belum dilakukan: cek merek dagang dan reverse image search.
