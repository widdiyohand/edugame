// Papan peringkat satu sesi.
import { POIN_KOIN } from "../../public/js/shared/aturan.js";

export async function hitungPapan(db, sesiId) {
  const { results } = await db
    .prepare(
      `SELECT s.nama, p.poin_soal + p.koin * ?1 AS total, p.benar, p.posisi, p.nyawa, p.selesai
       FROM peserta p JOIN siswa s ON s.id = p.siswa_id
       WHERE p.sesi_id = ?2
       ORDER BY total DESC, p.posisi DESC, p.gabung_at ASC`,
    )
    .bind(POIN_KOIN, sesiId)
    .all();
  let peringkat = 0;
  let totalLalu = null;
  return results.map((r, i) => {
    if (r.total !== totalLalu) { peringkat = i + 1; totalLalu = r.total; }
    return { peringkat, nama: r.nama, total: r.total, benar: r.benar, posisi: r.posisi, nyawa: r.nyawa, selesai: Boolean(r.selesai) };
  });
}
