// Pembatasan percobaan (login guru, tebakan kode sesi) pada tabel `batas`.
import { now } from "./http.js";

/** true kalau masih boleh mencoba. */
export async function cekBatas(db, kunci, maks) {
  const r = await db.prepare("SELECT jumlah, reset_at FROM batas WHERE kunci = ?").bind(kunci).first();
  if (!r || r.reset_at < now()) return true;
  return r.jumlah < maks;
}

export async function catatGagal(db, kunci, jendelaMs) {
  const t = now();
  await db
    .prepare(
      `INSERT INTO batas (kunci, jumlah, reset_at) VALUES (?1, 1, ?2)
       ON CONFLICT(kunci) DO UPDATE SET
         jumlah = CASE WHEN batas.reset_at < ?3 THEN 1 ELSE batas.jumlah + 1 END,
         reset_at = CASE WHEN batas.reset_at < ?3 THEN ?2 ELSE batas.reset_at END`,
    )
    .bind(kunci, t + jendelaMs, t)
    .run();
}
