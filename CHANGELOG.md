# Changelog

Semua perubahan penting Muslims Daily dicatat di sini. Versi yang sedang terpasang terlihat di bagian bawah halaman **Lainnya** (mis. `v1.1.0 · a1b2c3d`), jadi tiap build bisa dicocokkan dengan commit-nya.

## Aturan versi

Pakai [Semantic Versioning](https://semver.org/lang/id/) `MAYOR.MINOR.PATCH`:

- **MAYOR** (**x**.0.0): perubahan besar yang mengubah cara pakai, atau membuat data lama (backup, catatan salat) perlu dipindahkan.
- **MINOR** (1.**x**.0): fitur baru atau perubahan yang terasa oleh pengguna, misalnya layar baru atau alur baru.
- **PATCH** (1.x.**y**): perbaikan bug, rapikan tampilan, ganti teks, atau optimasi.

Setiap commit yang mengubah aplikasi:

1. Tambah catatan di bagian versi teratas (kelompok **Baru**, **Diubah**, **Diperbaiki**).
   Catatan ini tampil apa adanya di halaman Changelog di aplikasi, jadi tulis singkat dengan bahasa sehari-hari: satu kalimat per poin, tanpa nama file atau istilah teknis. Detail teknis cukup di pesan commit.
   Tebalkan satu kata kunci per poin dengan `**...**` (nama fitur atau hal yang berubah), supaya mudah dipindai.
2. Naikkan `version` di `package.json` sesuai aturan di atas. Beberapa commit boleh masuk ke versi yang sama selama belum dirilis.
3. Setelah dirilis atau di-deploy, beri tag git: `git tag -a v1.1.0 -m v1.1.0`.

Commit yang hanya menyentuh dokumen, landing page, atau skrip tidak wajib menaikkan versi aplikasi, cukup dicatat bila penting.

## 2.8.0 (2026-12-09)

### Baru
- **Terjemahan Inggris** untuk Al-Qur'an, doa, dan dzikir: saat bahasa English dipilih, terjemahan ikut berganti, bukan cuma menunya.
- Al-Qur'an memakai terjemahan **Saheeh International**, lengkap dengan arti per kata dan arti nama surat dalam bahasa Inggris.
- Dzikir pagi petang dan setelah salat memakai **Hisnul Muslim edisi Inggris**.
- **Judul doa** dan nama kategori juga tampil dalam bahasa Inggris.

### Diubah
- Doa dan Wirdul Lathif yang belum punya terjemahan Inggris terbuka kini **diterjemahkan Muslims Daily** dari teks Arabnya, dan ini disebutkan di kredit.

## 2.7.1 (2026-12-08)

### Diubah
- Langkah **Simpan ke akun** di onboarding kini menampilkan contoh sinkron antara tablet dan HP.
- Pilihan **Google** dan email di onboarding kini dua ubin kecil berdampingan.
- **Nama panggilan** kini diisi langsung di sapaan langkah terakhir, dan terisi sendiri dari akun.
- Di halaman **Akun**, form email baru muncul setelah tombol email diketuk.
- Ubin **tema** di onboarding kini tanpa ikon, dan catatan lokasi tidak lagi tampil di onboarding.

## 2.7.0 (2026-12-08)

### Baru
- **Akun** opsional: masuk pakai email dan password, atau lewat Google.
- **Sinkron** antar-HP: catatan, doa favorit, ayat tersimpan, dan pengaturan ikut ke HP lain di akun yang sama.
- Catatan dari banyak perangkat **digabung**, aman walau sering gonta-ganti tablet, HP, dan laptop.
- Onboarding kini menanyakan **nama panggilan** dan menawarkan masuk akun, boleh dilewati.
- Langkah terakhir onboarding menyapa dengan **Hi, nama kamu**.
- Tombol **Mulai onboarding lagi** di Lainnya, di atas Tour.

### Diubah
- Halaman **Data** kini menunjukkan apakah datamu tersimpan di akun atau cuma di HP ini.
- Kalau sudah masuk akun, **file cadangan** dilipat dan pengingat cadangan tidak muncul lagi.

## 2.6.0 (2026-12-08)

### Baru
- Opsi **Hapus semua data** untuk mulai lagi dari awal, dengan pengingat simpan cadangan dulu.

### Diubah
- Cadangan, penyimpanan offline, dan hapus data kini satu halaman **Data** di Lainnya.
- Baris **Al-Qur'an** di penyimpanan offline kini menunjukkan persen tersimpan dan tombolnya lebih jelas.

## 2.5.2 (2026-12-04)

### Diperbaiki
- Geser halaman di **mode Mushaf** di iPhone kini mulus, tidak patah-patah atau tertahan di tengah.

## 2.5.1 (2026-12-04)

### Diperbaiki
- Membalik halaman di **mode Mushaf** kini lancar di HP, tidak tertahan sesaat di halaman lama.

## 2.5.0 (2026-12-04)

### Baru
- **Pilih tanggal** lewat kalender: ketuk tanggal di Beranda, atau judul pekan dan bulan di Laporan.
- Di kalender Catat salat, tiap hari diberi **tanda** berapa salat yang sudah tercatat.

### Diubah
- **Judul halaman** Laporan, Al-Qur'an, Doa, dan Lainnya kini punya ikon besar samar di kanan.
- **Overview** di Laporan selalu tampil, dan tombol **Atur** pindah ke kaki kartunya.

## 2.4.1 (2026-12-04)

### Diubah
- Saat cek update, tulisannya kini **Checking** dalam bahasa Inggris.

## 2.4.0 (2026-12-04)

### Baru
- **Mode Mushaf**: satu layar satu halaman mushaf Madinah, dibalik dengan geser ke kanan.
- Pilih **Scroll atau Mushaf** di Lainnya > Tampilan Al-Qur'an, lengkap dengan gambar contohnya.
- Ketuk ayat di mode Mushaf untuk **terjemahan**, Latin, per kata, mulai baca, bookmark, dan salin.
- **Layar penuh** lewat tombol di bilah atas, keluar lewat tombol di pojok halaman.
- **Pilih halaman** lewat judul atau nomor halaman, dari nomor, surat, juz, atau bookmark.
- **Onboarding** punya langkah baru untuk memilih Scroll atau Mushaf, lengkap dengan cuplikan Al-Fatihah.
- Sambutan onboarding: **tema dan bahasa** jadi dua kartu toggle, ketuk untuk ganti Device, Terang, Gelap.
- **Tour lengkap** menyesuaikan tampilan baca: di mode Mushaf, langkah Al-Qur'an menjelaskan halaman mushaf.

### Diubah
- Di mode Mushaf, **sesi baca** tampil di tab Al-Qur'an, dan halaman yang dibalik ikut tercatat.
- Label **Menuju** di kartu Beranda turun sedikit, tidak mepet lengkung bukit.
- Tombol **Cek update** di kartu Tentang kini berlatar putih.

## 2.3.5 (2026-12-04)

### Diubah
- **Notifikasi adzan** tidak lagi menyebut nama lokasi, cukup nama salat dan jamnya.

## 2.3.4 (2026-12-04)

### Diperbaiki
- **Cincin mingguan** di Laporan kembali tumbuh melingkar seperti dulu, tapi lebih mulus di HP.
- Saat cek update, ikonnya berganti jadi **bar melingkar** yang berputar.

## 2.3.3 (2026-12-04)

### Diperbaiki
- **Status bar** di iPhone kini polos sewarna latar, tidak bergaris lagi.

## 2.3.2 (2026-12-04)

### Diubah
- **Icon app** dirapikan: pintu lengkung sedikit lebih besar, bukit kini di dalam pintu, sudut bawah membulat.

## 2.3.1 (2026-12-04)

### Diubah
- Tombol **Cek update** kini ada di kartu Tentang (Lainnya) dan Penyimpanan offline, dengan animasi status.
- Tombol cek update di **Changelog** dihapus, cukup di Lainnya.
- Kata **Pembaruan** jadi Update dan **Pasang** jadi Install, sesuai bahasa yang biasa dipakai.

### Diperbaiki
- **Cincin mingguan** di Laporan tidak lagi patah-patah saat muncul di HP.

## 2.3.0 (2026-12-04)

### Baru
- **Notifikasi adzan** kini tetap datang walau aplikasi ditutup, termasuk di iPhone.

### Diubah
- **Penjelasan privasi** di halaman notifikasi dan lokasi kini menyebut apa saja yang dikirim ke server.

## 2.2.3 (2026-12-04)

### Diubah
- **Splash** dan animasi di semua halaman kini digerakkan GPU, jadi tetap mulus di iPhone dan Android.
- **Garis pintu** di splash kini tergambar dari bawah ke atas.
- **Unduhan untuk offline** dan pemuatan tab lain menunggu splash selesai, supaya animasinya tidak tersendat.
- **Pindah halaman** selalu menampilkan garis loading, tidak lagi membeku tanpa tanda.
- **Pilihan bahasa** memakai bendera Indonesia dan Inggris.
- **Sambutan onboarding** kini memperkenalkan Muslims Daily.

### Diperbaiki
- **Menggulir** di iPhone lebih ringan: nav bawah dan bilah atas tidak lagi memakai efek blur.
- **Tekan lama** pada kartu dan tombol tidak lagi memunculkan pratinjau link atau membuat link bisa diseret.
- **Efek tekan** pada tombol kini terlihat di iPhone, dan kartu tidak lagi bergetar saat mulai digulir.
- **Ayat hari ini dan Doa pilihan** hanya bisa digeser ke kiri dan kanan.
- **Matahari di Beranda** langsung muncul di posisinya, tidak lagi meluncur dari samping.
- **Langkah terakhir onboarding**: isi yang digulir tidak lagi menimpa tanda centang.

## 2.2.2 (2026-12-02)

### Diubah
- Tampilan pertama lebih cepat di jaringan lambat: **gaya halaman** ikut dalam halaman, tidak diunduh terpisah.

### Diperbaiki
- **Bayangan hero** di Beranda tidak lagi hilang sesaat setelah dibuka di iPhone.

## 2.2.1 (2026-12-02)

### Diubah
- App lebih **ringan saat dibuka**: penyimpanan offline dan halaman lain disiapkan setelah tampilan utama siap.

## 2.2.0 (2026-12-02)

### Baru
- Tombol **Cek pembaruan** di Penyimpanan offline dan Changelog, lalu pasang versi baru dengan sekali ketuk.
- Setelah app berganti versi, muncul **Diperbarui ke versi baru** sekali, dengan tautan ke yang baru.
- Saat **pembaruan diunduh** di latar, tombol Lainnya menampilkan cincin yang berputar.

### Diubah
- **Beranda** tampil lebih cepat saat dibuka: jadwal dan hitung mundur muncul dulu, bagian lain menyusul.
- **Bintang** di langit Beranda berhenti beranimasi saat siang (memang tidak terlihat), jadi lebih hemat baterai.
- Progres **Menyiapkan offline** kini berupa cincin di tombol Lainnya, jadi tidak lagi menutupi isi halaman.
- Kartu di **Lainnya** menjelaskan prosesnya dan memberi tahu saat app sudah bisa dipakai tanpa internet.

### Diperbaiki
- Tanda **Menyiapkan offline** tidak lagi muncul terus kalau tidak ada yang sedang disimpan.

## 2.1.0 (2026-12-02)

### Baru
- Saat pertama dibuka, pil **Menyiapkan offline** menunjukkan kapan app sudah aman dipakai tanpa internet.
- Tawaran **simpan semua surat Al-Qur'an** sekali saja, lengkap dengan ukurannya, setelah onboarding selesai.
- Halaman **Penyimpanan offline** di Lainnya: lihat yang tersimpan, simpan semua surat, atau hapus.

## 2.0.1 (2026-12-02)

### Diubah
- **Pemasangan pertama** jauh lebih ringan: unduhan untuk offline turun dari sekitar 6,6 MB ke 1,4 MB.
- **Beranda dan Laporan** lebih cepat terbuka karena kode tour, panduan install, dan sesi baca dimuat saat perlu.
- **Huruf** judul dan isi mulai diunduh lebih awal, jadi tampilan langsung rapi setelah splash.
- **Hitungan streak** di Beranda tidak lagi diulang tiap detik, jadi lebih hemat baterai.
- **Beranda** lebih ringan saat dibuka: tampilan tidak lagi dihitung ulang berkali-kali di tengah jalan.
- Nama lokasi **Jakarta** ditulis ringkas, tanpa awalan DKI.

### Diperbaiki
- Halaman doa yang dibuka lewat tautan langsung kini **tetap terbuka saat offline**.
- **Onboarding** langsung tampil saat app pertama dibuka, tidak lagi muncul belakangan setelah sempat pindah tab.
- **Pembaruan aplikasi** terpakai sendiri, tanpa perlu menutup aplikasi atau menghapus cache.

## 2.0.0 (2026-12-02)

### Baru
- Tracker bisa mencatat **salat sunnah, baca Al-Qur'an, puasa, dan sedekah**. Pilih sendiri yang mau dijaga.
- **Kartu catatan ibadah** di Beranda, tepat di bawah kartu salat.
- **Overview** di Tracker dengan chart mingguan dan kalender bulanan.
- Tiap ibadah punya **tab sendiri** di Tracker, termasuk tampilan per salat dengan streak masing-masing.
- Bacaan Al-Qur'an dicatat lewat **sesi baca**: tekan Mulai baca, lalu Selesai. Bacaan mushaf bisa diisi sendiri.
- Ayat bisa disimpan ke **bookmark** dan disalin lewat nomor ayat.
- Kartu **Lanjut baca** di Beranda membuka ayat berikutnya dan langsung memulai sesi.
- **Saran puasa harian** sesuai jenis puasa yang kamu pilih, misalnya Senin-Kamis atau Ayyamul bidh.
- Backup ikut menyimpan **catatan ibadah**. Backup lama tetap bisa dipulihkan.
- Tab Sedekah punya **grafik total per bulan** selama 6 bulan terakhir. Ketuk batangnya untuk membuka bulan itu.
- Onboarding punya langkah untuk **memilih ibadah** yang mau dijaga, jadi Beranda dan Laporan langsung siap.
- Onboarding ditutup dengan **langit perayaan**, ringkasan pilihanmu, dan pilihan tour singkat atau lengkap.

### Diubah
- Bagian "Konsistensi per salat" diganti **tampilan per salat** dengan streak.
- Kalau belum memilih ibadah, Beranda dan Tracker **tetap seperti sebelumnya**.
- Changelog kembali menampilkan **catatan lengkap** per kelompok.
- Kartu kategori dan kartu doa berhias **ikon besar** yang samar di sudut, jadi tidak terlalu kosong.
- **Judul doa** yang panjang terpotong di tempat yang lebih enak dibaca.
- Tiap kategori doa punya **keterangan singkat** di bawah judulnya.
- **Ikon kategori** Ilmu, Waktu Tertentu, Hamil & Persalinan, dan Shalat diganti supaya lebih pas.
- Kartu dan daftar doa menampilkan **ringkasan singkat** isi doanya, menggantikan jumlah bacaan.
- Doa bisa **disimpan ke koleksi** langsung dari daftar doa, tanpa membukanya dulu.
- **Nominal sedekah** ditulis lengkap, misalnya Rp88.500, dan kotak angkanya ditata ulang supaya muat di HP kecil.
- **Motif bintang** di latar, kartu, dan nomor ayat dibuat lebih lembut dengan sudut membulat.
- Penanda **sepertiga malam terakhir** di Beranda kini biru malam, dengan ikon bulan sabit dan bilah progresnya.
- Jakarta kini tampil sebagai **DKI Jakarta**, satu pilihan untuk seluruh provinsi.
- **Layar sambutan** onboarding lebih hidup, dengan salam berbahasa Arab dan pilihan bahasa yang lebih besar.
- Kartu lokasi menampilkan **lambang daerah** yang dipilih.
- **Splash baru**: pintu tergambar, fajar terbit di dalamnya, dan lentera emas turun dari atas.

### Diperbaiki
- **Animasi tumpukan lembar** di halaman Doa tidak lagi tersendat saat pindah halaman.
- **Jam salat** di kartu Beranda tidak lagi menempel ke garis pemisah di bawahnya.

## 1.5.0 (2026-11-30)

### Baru
- Lokasi bisa dipilih dari semua kabupaten dan kota di Indonesia, bisa dicari lewat nama atau provinsi.
- Kartu jadwal menampilkan lambang daerahmu, atau bendera negara kalau sedang di luar Indonesia.
- Panduan install menyesuaikan HP dan browser yang kamu pakai.

### Diubah
- Lokasi lama yang sudah tersimpan otomatis pindah ke kota yang sama di daftar baru.

## 1.4.1 (2026-11-30)

### Diubah
- Kartu jadwal salat di Lainnya ditata ulang supaya lebih mudah dibaca.

## 1.4.0 (2026-11-30)

### Baru
- Menu Changelog di Lainnya.
- Ukuran huruf Arab bisa diatur sekali untuk semua bacaan, termasuk kartu di Beranda.

### Diubah
- Huruf Arab bawaan sekarang Scheherazade New. Yang sudah memilih Amiri tetap memakai Amiri.
- Halaman Lainnya, pilihan Tema, dan pilihan Huruf Arab tampil lebih rapi.

## 1.3.0 (2026-11-30)

### Baru
- Huruf Arab bisa dipilih di Lainnya, lengkap dengan pratinjau.

### Diperbaiki
- Kartu di Beranda sekarang bisa digeser pakai mouse di laptop.

## 1.2.0 (2026-11-30)

### Baru
- Ayat hari ini di Beranda, bisa di-swipe bareng Doa pilihan.

### Diubah
- Teks Al-Qur'an lebih rapi dan jarak barisnya lebih lega.
- Pilihan tampilan bacaan tetap bisa dibuka saat menggulir surat.

### Diperbaiki
- Tanda waqaf dan harakat di Al-Qur'an tidak lagi saling tabrak atau melayang.

## 1.1.0 (2026-11-26)

### Baru
- Nomor versi tampil di bawah halaman Lainnya.

### Diubah
- Menu bawah lebih mulus, termasuk di iPhone.
- Onboarding dan splash tampil serasi dengan aplikasi.

### Diperbaiki
- Tour aplikasi tidak lagi lambat, dobel, atau salah sorot.
- Strip biru di pinggir onboarding dan splash hilang.

## 1.0.0 (2026-11-08)

### Baru
- Jadwal salat lengkap dengan koreksi jadwal dan imsak.
- Tracker salat dengan streak dan heatmap.
- Kumpulan doa dari NU Online dan Kemenag RI, dengan favorit.
- Dzikir setelah salat dan dzikir pagi petang dengan penghitung.
- Al-Qur'an dengan arti per kata dan progres baca.
- Kiblat dengan kompas.
- Notifikasi adzan, install ke home screen, dan tour aplikasi.
- Bisa dipakai offline, ada mode gelap, dua bahasa, serta backup dan restore.
