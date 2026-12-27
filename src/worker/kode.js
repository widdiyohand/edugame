// Kode sesi 4 angka yang unik di antara sesi yang belum selesai.
import { now } from "./http.js";

export const UMUR_SESI = 12 * 3600 * 1000;

export async function tutupSesiBasi(db) {
  const t = now();
  await db.prepare("UPDATE sesi SET status = 'selesai', ditutup_at = ? WHERE status != 'selesai' AND dibuka_at < ?").bind(t, t - UMUR_SESI).run();
}

export async function buatKodeUnik(db, acak = Math.random) {
  await tutupSesiBasi(db);
  for (let i = 0; i < 50; i++) {
    const kode = String(Math.floor(acak() * 10000) % 10000).padStart(4, "0");
    const ada = await db.prepare("SELECT id FROM sesi WHERE kode = ? AND status != 'selesai'").bind(kode).first();
    if (!ada) return kode;
  }
  throw new Error("Tidak menemukan kode sesi yang kosong");
}
