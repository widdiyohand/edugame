-- Nama siswa unik per rombel tanpa membedakan huruf besar-kecil ("Budi" = "BUDI").
CREATE UNIQUE INDEX siswa_nama_nocase ON siswa(rombel_id, nama COLLATE NOCASE);
