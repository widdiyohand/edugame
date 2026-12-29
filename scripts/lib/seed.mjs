// Validasi dan pembuat SQL seed. Murni (tanpa modul Node) supaya bisa dipakai di tes worker.
export { MAKS_JAWABAN, MAKS_SOAL, MAKS_PENJELASAN, validasiSoal } from "../../public/js/shared/soal.js";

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
