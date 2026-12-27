# Lari Kata: Rancangan

Tanggal: 27 Desember 2026
Pemilik: guru Bahasa Indonesia SMK (selanjutnya "guru")
Versi coba yang sudah dimainkan guru: artifact "Lari Kata" (553a7372-83e1-4256-b3fc-90fccffe1256), file `/home/claude/lari-kata-spike/index.html`. Itu kode buangan. Yang diambil cuma pelajarannya, kodenya tidak dipakai lagi.

Penanda dalam dokumen ini:
- **[guru]**: diputuskan atau dikatakan guru.
- **[usul, disetujui]**: diusulkan Claude, lalu disetujui guru.
- **[keputusan Claude]**: diputuskan Claude karena guru menyerahkan urusan teknis. Guru bisa mengubahnya.

---

## 1. Maksud dan alasan

Saat jam pelajaran Bahasa Indonesia, siswa sering memakai HP untuk main game yang tidak ada hubungannya dengan pelajaran. Guru ingin HP itu dipakai untuk game yang isinya materi Bahasa Indonesia. Yang mendorong siswa mau main adalah **peringkat**: siswa berlomba mencapai peringkat atas. **[guru]**

Siswa memakai HP masing-masing. **[guru]**

Pemakaian pertama: kelas X, materi semester genap yang dimulai Januari 2027. Setelah itu berlanjut ke materi lain dan kelas XI, XII. **[guru]**

## 2. Tujuan, bukan tujuan, dan anti-tujuan

**Tujuan**
- Siswa memainkan game lari 3D di browser HP. Mereka menjawab soal Bahasa Indonesia dengan pindah ke jalur yang gerbangnya berisi jawaban benar. **[guru]**
- Guru membuka sesi di kelas. Satu rombel main bersamaan, dan papan peringkat sesi tampil langsung di proyektor. **[usul, disetujui]**
- Poin dari tiap sesi dijumlahkan menjadi klasemen semester per rombel. **[usul, disetujui]**
- Guru bisa menambah dan mengubah soal sendiri untuk tiap kelas (X, XI, XII). **[guru]**
- Guru melihat rekap soal yang paling banyak salah per rombel. **[guru, memilih fitur nomor 1]**

**Bukan tujuan versi pertama**
- Mengunduh poin ke Excel. Poin belum dipakai untuk nilai, cuma untuk motivasi. Bisa ditambah belakangan. **[guru memilih fitur 1, rekap soal paling banyak salah, dan fitur 2, guru bisa menambah dan mengubah soal sendiri. Fitur 3, unduh ke Excel, tidak dipilih.]**
- Aplikasi yang diinstal (APK/Play Store). **[usul, disetujui]**
- Mode latihan bebas di luar sesi. Poin hanya bisa didapat di sesi yang dibuka guru, supaya game tidak dimainkan di jam pelajaran lain dan peringkat tetap adil. **[keputusan Claude, berdasarkan pilihan guru: peringkat per sesi]**
- Banyak akun guru atau banyak sekolah. Versi pertama hanya punya satu akun guru. **[keputusan Claude]**
- Suasana rute selain pasar. Contoh dari guru, pabrik, datang di versi berikutnya. **[guru]**
- Domain sendiri (misalnya larikata.sch.id). **[keputusan Claude]**

**Anti-tujuan** (yang membuat game ini gagal walaupun secara teknis jalan)
- Siswa sibuk mengejar koin dan menghindari peti sampai soalnya terlewat. Soal harus tetap jadi sumber poin utama dan punya waktu baca yang cukup. Dari versi coba, guru merasa kecepatannya terlalu tinggi sampai ia kurang bisa memahami konteks soal. **[guru]**
- Game dimainkan di jam pelajaran lain. **[dari alasan guru]**
- Guru kerepotan. Daftar siswa cukup diisi sekali per semester, dan membuka sesi harus cepat. **[usul, disetujui]**
- Game patah-patah di HP murah sampai soal tidak terbaca.

## 3. Batasan

- Perangkat siswa: HP Android masing-masing dengan spesifikasi beragam, dimainkan lewat browser tanpa instalasi. Guru juga menguji di laptop. **[guru]**
- Siswa harus tersambung ke internet saat main, minimal ketika mengirim jawaban. **[disampaikan ke guru]**
- Siswa tidak punya akun apa pun. Mereka masuk dengan memilih nama dari daftar, lalu memakai PIN. **[usul, disetujui]**
- Platform: Cloudflare Workers dengan aset statis, ditambah database D1, di akun Cloudflare guru yang sudah tersambung ke sesi ini, paket gratis. **[guru memilih Cloudflare]**
  - Batas paket gratis: 100.000 request Worker per hari (request aset statis gratis dan tak terbatas), serta batas baris baca/tulis harian D1. Kalau batas D1 terlewati, query gagal sampai pukul 00.00 UTC (07.00 WIB). Satu sekolah harus jauh di bawah batas ini. Perkiraan per sesi 36 siswa: sekitar 2.000 request.
- Seluruh antarmuka memakai Bahasa Indonesia.
- Kurikulum: buku siswa Kemendikbud *Bahasa Indonesia SMA/MA/SMK/MAK Kelas X* (edisi revisi 2023), Bab I sampai VI. Bab IV adalah Negosiasi.

## 4. Pendekatan yang dipertimbangkan

### 4a. Bentuk permainan
Referensi yang dicari: Gimkit/Blooket, runner pilih jalur ala Subway Surfers, liga mingguan Duolingo, dan Prodigy English.
1. **Lari pilih jalur (dipilih guru).** Gerakan pindah jalur itu sendiri yang menjadi jawaban. Kontrolnya sudah dikenal siswa dan ringan di HP. Batasannya, jawaban harus pendek (1 sampai 3 kata).
2. Soal sebagai "bahan bakar" game (Gimkit/Blooket). Soal panjang bisa masuk, tapi siswa cenderung menjawab asal supaya cepat kembali main.
3. Liga mingguan (Duolingo). Ini tentang sistem peringkat, bukan gameplay.
4. Petualangan membangun dunia (Prodigy). Paling berat dibuat dan butuh soal paling banyak.

### 4b. Bentuk peringkat
1. **Per sesi, poinnya dijumlahkan menjadi klasemen semester per rombel (dipilih).** Adil karena semua main bersamaan, dan poin hanya didapat di jam guru.
2. Berjalan terus kapan saja. Ditolak karena siswa yang punya kuota dan waktu lebih banyak akan selalu unggul, dan game bisa dimainkan di jam pelajaran lain.

### 4c. Cara siswa masuk
1. **Guru menempel daftar nama per rombel. Siswa memilih namanya, lalu membuat PIN 4 angka (dipilih).** Klasemen rapi, dan siswa tidak bisa memakai nama temannya.
2. Siswa mengetik nama sendiri dengan kode sesi, seperti Kahoot. Ditolak karena nama yang typo atau berganti-ganti memecah poin klasemen.

### 4d. Platform
1. **Cloudflare Workers + D1 (dipilih).** Semua ada di satu tempat, paket gratisnya tidak dijeda walaupun lama tidak dipakai, dan akun guru sudah tersambung.
2. Supabase + Vercel. Ditolak karena proyek Supabase gratis dijeda otomatis setelah sekitar seminggu sepi aktivitas (misalnya saat libur). Supaya tidak dijeda, harus bayar paket Pro $25 per bulan.
3. Google Sheets sebagai database. Ditolak karena lambat dan kena kuota saat 36 siswa mengirim jawaban bersamaan.
- Yang dicoret sejak awal: menyimpan data di artifact Claude (siswa harus punya akun Claude) dan APK (instalasinya merepotkan).

## 5. Yang sudah diputuskan

### 5.1 Struktur isi
- **Kelas** (X, XI, XII) → **Bab** (= satu rute lari) → **Soal**. Bank soal terpisah per kelas. **[guru]**
- Pilihan kelas X, XI, XII ada sejak awal, dan dipakai guru saat membuka sesi dan di bank soal. Siswa tidak memilih kelas sendiri, karena kelasnya ikut sesi (lihat 5.4). Isi awal hanya Kelas X Bab IV Negosiasi. Kelas dan bab lain bisa diisi guru lewat bank soal dan langsung bisa dimainkan dengan suasana pasar. **[guru minta pilihan kelas; dipindah ke sisi guru supaya daftar nama tidak terbuka, usul disetujui]**
- Tiap bab punya **suasana**. Versi pertama hanya punya satu suasana: pasar tradisional (kios beratap terpal belang, papan nama SAYUR/BUAH/IKAN/dst., bendera merah putih melintang). Guru bilang suasana ini sudah pas. **[guru]**
- Isi awal: sekitar 30 soal Bab IV Negosiasi, disusun Claude dari materi buku (jenis kalimat deklaratif/interogatif/persuasif, struktur orientasi/pengajuan/penawaran/persetujuan/penutup, pronomina, dan unsur negosiasi). Guru memeriksanya sebelum dipakai. **[usul, disetujui]**

### 5.2 Bentuk soal
- Teks soal (boleh 2 baris, misalnya kutipan kalimat lalu pertanyaannya), **tepat 3 pilihan jawaban** (1 benar, 2 pengecoh) karena jalurnya ada 3, dan penjelasan singkat yang opsional. **[keputusan Claude, mengikuti versi coba]**
- Jawaban harus pendek supaya muat di gerbang. Editor soal memberi peringatan kalau jawaban terlalu panjang. **[keputusan Claude]**
- Urutan soal dan urutan pilihan diacak per siswa, supaya siswa tidak bisa menyontek posisi jawaban teman sebelahnya. **[keputusan Claude]**

### 5.3 Permainan (di HP siswa)
- Lari otomatis di 3 jalur. Soal muncul di kartu atas, gerbang dengan 3 papan jawaban datang dari depan, dan pilihan yang sama ditampilkan di 3 tombol bawah (kiri/tengah/kanan). **[guru, setelah melihat versi coba]**
- Kontrol:
  - HP: geser kiri/kanan untuk pindah jalur, ketuk tombol pilihan untuk langsung pindah ke jalur itu, geser ke atas untuk lompat.
  - Laptop: panah kiri/kanan (guru bilang sudah pas), panah atas atau spasi untuk lompat. **[guru minta tombol lompat; pemetaan tombol usul Claude]**
- **Peti** menghalangi jalur. Peti membuat permainan seru menurut guru, dan bisa dilompati. Menabrak peti membuat lari melambat sebentar dan kombo hilang, tapi nyawa tidak berkurang. Peti tidak pernah muncul dekat gerbang soal. **[guru + perilaku versi coba]**
- **Koin** berjajar di jalur sebagai poin tambahan kecil. **[versi coba]**
- **Nyawa** 3. Jawaban salah mengurangi 1 nyawa. Kalau nyawa habis, putaran berakhir. **[versi coba]**
- **Poin:** jawaban benar 100 + bonus kombo (20 × jumlah benar berturut-turut sebelumnya), koin 10. **[versi coba; angka boleh disetel builder]**
- Setelah melewati gerbang: papan yang benar menyala hijau, pilihan yang salah menyala merah, lalu muncul pesan "Benar! +poin" atau "Kurang tepat, jawabannya: …".
- Di akhir putaran: skor, jumlah benar, koin, dan daftar soal yang salah lengkap dengan jawaban benar dan penjelasannya. **[versi coba]**
- **Tingkat kecepatan** per sesi: Pemula, Menengah, Mahir. Waktu baca di Pemula kira-kira 2× versi coba (versi coba memberi sekitar 6 sampai 8 detik per soal), Mahir kira-kira sama dengan versi coba, dan Menengah di antaranya. Guru memilih tingkat saat membuka sesi, jadi satu kelas lomba di kecepatan yang sama. **[guru: lebih pelan dulu, cepat untuk level lanjut/siswa yang sudah mahir; tiga tingkat adalah usul Claude, disampaikan ke guru]**

### 5.4 Masuk sebagai siswa
- Membuka link → **memasukkan kode sesi 4 angka** dari guru → muncul daftar nama **hanya dari rombel sesi itu** → memilih nama → membuat PIN 4 angka (pertama kali) atau memasukkan PIN → masuk ke lobi sesi. **[usul, disetujui]**
- Daftar nama hanya bisa dilihat orang yang memegang kode sesi yang sedang terbuka, supaya nama lengkap siswa tidak terbuka untuk siapa saja yang punya link. **[usul, disetujui]**
- HP mengingat siswa. Di sesi berikutnya, setelah memasukkan kode, siswa langsung ditawari "Masuk sebagai Budi?", lengkap dengan tombol "Bukan kamu? Ganti akun". **[usul, disetujui]**
- Salah PIN berkali-kali menyebabkan akun terkunci sementara, supaya teman tidak bisa menebak PIN. **[keputusan Claude]**

### 5.5 Sesi
- Guru membuka sesi dengan memilih rombel, kelas dan bab, tingkat kecepatan, jumlah soal (bawaan 10), dan soalnya: acak dari bab itu (bawaan), dipilih sendiri, dan/atau ditulis baru saat itu juga. Soal yang baru ditulis otomatis masuk ke bank soal. **[usul, disetujui]**
- Satu sesi untuk satu rombel. **[keputusan Claude]**
- Alur: Buka → muncul kode, dan daftar siswa yang sudah bergabung tampil di layar guru → guru menekan **Mulai** → semua HP mulai berlari bersamaan → sesi selesai ketika semua siswa selesai atau guru menekan **Tutup**. **[keputusan Claude]**
- Satu HP bisa dipakai bergantian. Siswa A selesai, menekan "Ganti akun", lalu siswa B masuk dan bergabung selama sesi masih terbuka. Dengan begitu siswa yang tidak punya HP, tidak punya kuota, atau HP-nya terlalu lemah tetap bisa ikut. Versi pertama tidak punya penanda "izin" untuk siswa yang tidak main. **[keputusan Claude]**
- Satu kali main per siswa per sesi. Siswa yang terlambat masih bisa bergabung selama sesi terbuka. Kalau HP mati atau tersendat, siswa masuk lagi dan melanjutkan dari soal berikutnya dengan nyawa yang tersisa. Ketika sesi ditutup, poin yang sudah didapat tetap tersimpan. **[keputusan Claude]**
- **Layar proyektor:** halaman terpisah yang dibuka guru di laptop yang tersambung ke proyektor. Isinya papan peringkat sesi yang diperbarui terus (peringkat, nama, poin, sedang di soal ke berapa), dengan teks besar yang terbaca dari bangku belakang. **[usul, disetujui]**

### 5.6 Halaman guru (bisa dibuka di HP atau laptop)
Isi yang disetujui guru:
- Buka sesi dan dapat kode, papan peringkat sesi untuk proyektor, dan klasemen semester per rombel.
- **Rekap soal paling banyak salah** per rombel (dan per sesi): soal diurutkan dari persentase salah tertinggi, beserta jawaban salah yang paling sering dipilih.
- **Bank soal:** Kelas → Bab → daftar soal. Guru bisa menambah, mengubah, menyembunyikan, dan menghapus soal. Guru juga bisa menambah bab baru dengan memilih suasananya (versi pertama: pasar).
- **Daftar siswa:** membuat rombel (nama, misalnya "X TKJ 1", dan kelasnya), menempel daftar nama dari Excel (satu nama per baris), mengubah atau menghapus nama, dan mereset PIN.
- Halaman guru dilindungi login. **[keputusan Claude]**

### 5.7 Semester
- Klasemen semester dihitung otomatis menurut tanggal: Ganjil Juli sampai Desember, Genap Januari sampai Juni. Data semester lama tetap disimpan dan bisa dilihat. **[keputusan Claude]**

### 5.8 Teknis yang sudah diputuskan
- Satu Worker Cloudflare melayani aset statis (game, halaman siswa, halaman guru, layar proyektor) dan API JSON. Data disimpan di D1. **[keputusan Claude]**
- Pembaruan langsung (lobi, papan peringkat) memakai polling tiap 2 sampai 3 detik. Tidak memakai WebSocket atau Durable Objects. **[keputusan Claude]**
- 3D memakai Three.js versi tetap (0.160.0) yang dimuat dari tiga CDN secara berurutan: jsDelivr, lalu cdnjs, lalu unpkg. Halaman tes di Tahap 1 mengecek ketiganya di jaringan sekolah. Kalau semuanya diblokir sementara alamat workers.dev bisa dibuka, Three.js disajikan dari Worker sendiri sebagai rencana cadangan. **[keputusan Claude, diubah saat menyusun rencana kerja: pemasangan lewat koneksi Cloudflare di sesi ini tidak bisa mengunggah satu file sebesar Three.js (sekitar 600 KB) dengan andal]**
- Halaman penyiapan guru meminta **kode penyiapan** yang diberikan Claude ke guru waktu aplikasi dipasang. Tujuannya supaya orang lain yang menemukan link sebelum guru membuat password tidak bisa mengambil alih halaman guru. **[keputusan Claude]**
- Server yang menilai jawaban dan menghitung poin soal. HP hanya mengirim pilihan siswa. Koin dilaporkan HP, dengan batas maksimal yang masuk akal per soal. Pencegahan curang secukupnya, karena poin belum dipakai untuk nilai. **[keputusan Claude]**
- Jawaban dikirim per gerbang, supaya papan peringkat jalan terus dan rekap soal bisa dihitung. Kalau sinyal putus, jawaban diantrikan dan dikirim ulang. **[keputusan Claude]**
- Kinerja: ditargetkan lancar di HP Android kelas bawah (pixel ratio dibatasi, geometri sederhana, tanpa bayangan). **[keputusan Claude]**
- Dirancang untuk data seluler siswa: unduhan pertama kecil, jawaban diantrikan saat sinyal putus. **[keputusan Claude]**
- Langkah pertama pembangunan: halaman tes di alamat workers.dev dibuka guru di sekolah, lewat Wi-Fi sekolah dan lewat data seluler, untuk memastikan alamatnya tidak diblokir. Kalau ternyata diblokir, baru dibahas domain sendiri yang berbayar. **[keputusan Claude]**

## 6. Tahapan

Tanggal sesi pertama belum disebut. Diasumsikan minggu pertama Januari 2027, jadi pekerjaan dibagi dua tahap. **[usul, disetujui]**

- **Tahap 1 (harus siap sebelum sesi pertama):** tes alamat workers.dev di sekolah, game (dengan lompat dan tiga tingkat kecepatan, suasana pasar), login siswa dengan kode sesi + nama + PIN, buka sesi (lobi, Mulai, Tutup), layar peringkat proyektor, menempel daftar siswa per rombel, reset PIN, login guru, dan sekitar 30 soal awal Bab IV. Di tahap ini soal awal diperiksa guru lewat dokumen terpisah, lalu dimasukkan ke database oleh builder. Saat membuka sesi, soalnya diambil acak dari bab.
- **Tahap 2 (setelah sesi pertama):** halaman bank soal (tambah/ubah/sembunyikan/hapus soal, tambah bab, memilih soal sendiri dan menulis soal baru saat membuka sesi), rekap soal paling banyak salah, dan klasemen semester beserta arsip semester lama. Data yang dibutuhkan rekap dan klasemen (jawaban per soal, poin per sesi) sudah disimpan sejak Tahap 1.

## 7. Diserahkan ke builder
- Struktur kode, skema D1, dan bentuk API.
- Mekanisme login guru, asalkan aman (password di-hash, cookie httpOnly) dan guru bisa membuat password saat pertama kali menyiapkan aplikasi.
- Angka pasti kecepatan per tingkat, tinggi dan lama lompatan, kepadatan koin dan peti. Semuanya disetel saat pengujian dan dicoba guru.
- Tampilan rinci: karakter, kios, antarmuka. Pertahankan rasa versi coba: ceria, huruf Baloo 2, oranye/biru/kuning, dan seragam putih abu-abu dengan tas biru.
- Penulisan sekitar 30 soal Bab IV dengan bahasa yang baku dan benar, untuk diperiksa guru.
- Interval polling, batas percobaan PIN, dan batas koin per soal.
