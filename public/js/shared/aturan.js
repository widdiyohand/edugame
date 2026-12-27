// Aturan permainan yang dipakai server dan HP siswa.
export const LAJUR = [-2, 0, 2];
export const NYAWA_AWAL = 3;
export const POIN_BENAR = 100;
export const BONUS_KOMBO = 20;
export const POIN_KOIN = 10;
export const MAKS_KOIN_PER_SOAL = 5; // satu baris koin; maks 50 poin, separuh jawaban benar
export const MAKS_JAWABAN = 16;
export const MAKS_SOAL = 160;
export const JARAK_MUNCUL = 90; // gerbang muncul sejauh ini; waktu baca = JARAK_MUNCUL / kecepatan
export const JEDA_GERBANG = 1.3; // detik setelah jawaban selesai sebelum gerbang berikutnya muncul
export const ZONA_BEBAS_PETI = 13; // tidak ada peti/koin sedekat ini dari gerbang

export const TINGKAT = {
  pemula: { awal: 6, maks: 7.5, naik: 0.15 },
  menengah: { awal: 8.5, maks: 11, naik: 0.25 },
  mahir: { awal: 11, maks: 15, naik: 0.4 },
};

export function poinJawaban(benar, komboSebelum) {
  return benar ? POIN_BENAR + BONUS_KOMBO * Math.max(0, komboSebelum | 0) : 0;
}

export function batasiKoin(n) {
  const x = Math.floor(Number(n));
  if (!Number.isFinite(x) || x < 0) return 0;
  return Math.min(MAKS_KOIN_PER_SOAL, x);
}

export function kecepatan(tingkat, terjawab) {
  const t = TINGKAT[tingkat] || TINGKAT.pemula;
  return Math.min(t.maks, t.awal + t.naik * Math.max(0, terjawab | 0));
}
