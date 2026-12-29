// Aturan isi soal, dipakai bersama oleh halaman guru, server, dan skrip seed.
export const MAKS_JAWABAN = 16; // supaya muat di papan gerbang
export const MAKS_SOAL = 160;
export const MAKS_PENJELASAN = 300;

/** @returns {string[]} daftar galat; kosong berarti soal sah. */
export function validasiSoal(s) {
  const galat = [];
  if (!s || typeof s.teks !== "string" || !s.teks.trim()) galat.push("teks soal wajib");
  else if (s.teks.length > MAKS_SOAL) galat.push("soal maks 160 karakter");
  if (!Array.isArray(s?.salah) || s.salah.length !== 2) galat.push("harus ada 2 pengecoh");
  const pilihan = [s?.benar, ...(Array.isArray(s?.salah) ? s.salah : [])];
  if (pilihan.some((p) => typeof p !== "string" || !p.trim())) galat.push("pilihan tidak boleh kosong");
  else {
    if (pilihan.some((p) => p.length > MAKS_JAWABAN)) galat.push("jawaban maks 16 karakter");
    if (new Set(pilihan.map((p) => p.trim().toLowerCase())).size !== pilihan.length) galat.push("pilihan harus berbeda");
  }
  if (s && s.penjelasan != null && (typeof s.penjelasan !== "string" || s.penjelasan.length > MAKS_PENJELASAN)) galat.push("penjelasan maks 300 karakter");
  return galat;
}
