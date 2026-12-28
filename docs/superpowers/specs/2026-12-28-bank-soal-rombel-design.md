# Bank soal, bab, dan kelola rombel (rancangan singkat)

Tanggal: 28 Desember 2026. Disetujui guru ("sudah pas, lanjut kerjakan").
Melanjutkan `2026-12-27-lari-kata-design.md`. Bagian bank soal di sana dijadwalkan Tahap 2; guru memintanya sekarang.

Penanda: **[guru]** diputuskan guru, **[usul, disetujui]** usul Claude yang disetujui, **[keputusan Claude]** detail teknis yang diserahkan ke Claude.

## Tujuan dan alasan

- Guru ingin soal-soalnya relevan dengan kurikulum yang ia pakai saat ini, dan bisa menyesuaikannya sendiri sebelum sesi pertama di bulan Januari. **[guru]**
- Guru ingin merapikan rombel: menambah (sudah ada), mengubah, dan menghapus. **[guru]**

## Yang dibuat

- Tab baru **Soal** di halaman guru: pilih kelas → pilih bab → daftar soal. Tiap soal punya tombol Ubah, Sembunyikan/Tampilkan, dan Hapus, ditambah tombol Tambah soal. **[usul, disetujui]**
- Kelola **bab**: ganti judul, tambah bab, hapus bab yang kosong. Guru belum menjawab apakah daftar bab-nya beda dengan kurikulum, jadi bagian ini ikut dibuat. **[keputusan Claude]**
- Kartu **rombel** mendapat tombol Ubah (nama, kelas X/XI/XII) dan Hapus. **[usul, disetujui]**

## Bukan untuk putaran ini

- Banyak akun guru. Dikerjakan sesudah ini; pertanyaan "tiap guru pegang rombel sendiri atau semua lihat semua" masih menunggu jawaban guru.
- Tempel banyak soal sekaligus dari Excel (ditawarkan, belum diminta).
- Rekap soal paling banyak salah, klasemen semester, dan memilih soal sendiri saat membuka sesi (tetap Tahap 2).

## Yang tidak boleh terjadi

- Riwayat poin rusak atau hilang tanpa sengaja.
- Kunci jawaban berubah di tengah sesi yang sedang berjalan.
- Rombel yang sudah punya riwayat terhapus karena sekali klik.

## Aturan

### Soal
- Isian: pertanyaan (wajib, maks 160 karakter), jawaban benar, 2 pengecoh (masing-masing wajib, maks 16 karakter supaya muat di gerbang, tidak boleh ada yang sama tanpa membedakan huruf besar-kecil), penjelasan (opsional, maks 300 karakter). Aturannya sama dengan pemeriksa seed yang sudah ada, dan aturan itu dipakai bersama oleh halaman, server, dan skrip seed. **[usul, disetujui; batas penjelasan keputusan Claude]**
- Pertanyaan yang sama persis tidak boleh ada dua kali di satu bab.
- Mengubah soal berlaku mulai sesi berikutnya. Poin dari sesi lama tidak dihitung ulang. **[usul, disetujui]**
- Soal yang sedang dipakai di sesi yang belum ditutup (lobi atau main) tidak bisa diubah, disembunyikan, atau dihapus. Pesannya menyuruh menunggu sesi ditutup. **[keputusan Claude, dari "kunci jawaban tidak berubah di tengah sesi"]**
- Sembunyikan: soal tidak ikut sesi baru, dan riwayatnya tetap utuh. Bisa ditampilkan lagi. **[usul, disetujui]**
- Hapus: hanya untuk soal yang belum pernah keluar di sesi. Kalau sudah pernah, server menolak dan menyarankan Sembunyikan. **[usul, disetujui]**
- Daftar soal menampilkan berapa kali tiap soal sudah keluar di sesi. **[keputusan Claude]**
- Bab baru baru bisa dipilih saat membuka sesi kalau punya minimal 5 soal yang tampak (aturan yang sudah ada).

### Bab
- Tambah: judul wajib (maks 60 karakter). Nomornya otomatis nomor terbesar + 1 di kelas itu, dan suasananya pasar. **[keputusan Claude]**
- Ubah: judul dan nomor. Nomor unik per kelas. **[keputusan Claude]**
- Hapus: hanya bab tanpa soal (termasuk yang disembunyikan) dan tanpa sesi. **[keputusan Claude]**

### Rombel
- Ubah nama: boleh kapan saja. Nama tetap unik. **[usul, disetujui]**
- Ubah kelas: hanya memengaruhi sesi baru, dan ditolak selama rombel itu punya sesi yang belum ditutup. **[keputusan Claude]**
- Hapus: ditolak selama ada sesi yang belum ditutup. Rombel yang belum pernah main cukup dikonfirmasi biasa. Rombel yang sudah pernah main menampilkan jumlah sesinya, peringatan bahwa poin dan riwayatnya ikut terhapus, dan guru harus mengetik nama rombel. Server ikut memeriksa nama itu. Yang terhapus: rombel, siswanya, sesi-sesinya, beserta peserta dan jawaban. **[usul, disetujui]**

## Cara yang dipertimbangkan

1. **Tab Soal di halaman guru, dengan API baru untuk soal, bab, dan rombel (dipilih).** Sama dengan cara halaman guru bekerja sekarang, bisa dipakai di HP dan laptop, dan guru bisa menyesuaikan sendiri kapan saja.
2. **Guru mengedit di dokumen, lalu Claude memasukkannya.** Murah dibuat, tapi tiap perubahan bergantung pada Claude. Ini bertentangan dengan alasan guru ingin menyesuaikan sendiri.
3. **Tempel tabel soal dari Excel sebagai satu-satunya cara.** Cepat untuk banyak soal, tapi merepotkan untuk mengubah satu soal. Bisa ditambahkan nanti di atas cara 1.

## Diserahkan ke builder

- Kode halaman soal dipisah ke berkas sendiri supaya halaman guru tetap mudah dibaca.
- Pesan galat ditulis dalam bahasa Indonesia sederhana, sama gayanya dengan pesan yang sudah ada.
- Deploy ke `lari-katagame.pages.dev`, termasuk migrasi D1 kalau dibutuhkan.
