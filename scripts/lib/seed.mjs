// Validasi dan pembuat SQL seed. Murni (tanpa modul Node) supaya bisa dipakai di tes worker.
export const MAKS_JAWABAN = 16;
export const MAKS_SOAL = 160;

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
  return galat;
}

/** Literal SQL satu baris: ' digandakan, baris baru jadi || char(10) ||. */
export function lit(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  return String(v)
    .split("\n")
    .map((bag) => "'" + bag.replace(/'/g, "''") + "'")
    .join(" || char(10) || ");
}

/**
 * @param babList [{kelas, nomor, judul, suasana}]
 * @param soalPerBab { "X-4": [{teks, benar, salah:[a,b], penjelasan}] }
 */
export function seedStatements(babList, soalPerBab) {
  const st = [];
  for (const b of babList) {
    st.push(`INSERT OR IGNORE INTO bab (kelas, nomor, judul, suasana) VALUES (${lit(b.kelas)}, ${lit(b.nomor)}, ${lit(b.judul)}, ${lit(b.suasana || "pasar")})`);
  }
  for (const [kunci, daftar] of Object.entries(soalPerBab)) {
    const [kelas, nomor] = kunci.split("-");
    const idBab = `(SELECT id FROM bab WHERE kelas=${lit(kelas)} AND nomor=${Number(nomor)})`;
    for (const s of daftar) {
      st.push(
        `INSERT OR IGNORE INTO soal (bab_id, teks, benar, salah1, salah2, penjelasan, dibuat_at) VALUES (${idBab}, ${lit(s.teks)}, ${lit(s.benar)}, ${lit(s.salah[0])}, ${lit(s.salah[1])}, ${lit(s.penjelasan || null)}, 0)`,
      );
    }
  }
  return st;
}
