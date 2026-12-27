// Sisi siswa: cek kode, masuk dengan PIN, gabung, status.
import { fail, ip, now } from "./http.js";
import { cekBatas, catatGagal } from "./batas.js";
import { hashRahasia, cocokRahasia, tokenAcak, ITERASI_PIN } from "./crypto.js";
import { UMUR_SESI } from "./kode.js";
import { siswaDariToken, acak } from "./siswa-token.js";
import { NYAWA_AWAL, POIN_KOIN } from "../../public/js/shared/aturan.js";

const MAKS_KODE = 300; // satu kelas bisa berbagi satu IP Wi-Fi sekolah
const JENDELA = 10 * 60 * 1000;
const MAKS_PIN = 5;
const LAMA_KUNCI = 5 * 60 * 1000;

const jamWIB = (ms) =>
  new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date(ms)).replace(":", ".");

/** Sesi yang masih terbuka (bukan selesai, belum basi). */
export async function sesiTerbuka(db, id) {
  return db
    .prepare(
      `SELECT s.*, b.nomor AS bNomor, b.judul AS bJudul, r.nama AS rNama, r.kelas AS rKelas
       FROM sesi s JOIN bab b ON b.id = s.bab_id JOIN rombel r ON r.id = s.rombel_id
       WHERE s.id = ? AND s.status != 'selesai' AND s.dibuka_at >= ?`,
    )
    .bind(id, now() - UMUR_SESI)
    .first();
}

export async function pesertaDari(db, sesiId, siswaId) {
  return db.prepare("SELECT * FROM peserta WHERE sesi_id = ? AND siswa_id = ?").bind(sesiId, siswaId).first();
}

export const totalPeserta = (p) => p.poin_soal + p.koin * POIN_KOIN;

export function pasangSesiSiswa(app) {
  app.post("/api/sesi/cek", async (c) => {
    const db = c.env.DB;
    const kunci = "kode:" + ip(c);
    if (!(await cekBatas(db, kunci, MAKS_KODE))) return fail(c, 429, "Terlalu banyak percobaan kode, tunggu sebentar");
    const { kode } = await c.req.json();
    const s = /^\d{4}$/.test(String(kode ?? ""))
      ? await db.prepare("SELECT id FROM sesi WHERE kode = ? AND status != 'selesai' AND dibuka_at >= ?").bind(String(kode), now() - UMUR_SESI).first()
      : null;
    if (!s) {
      await catatGagal(db, kunci, JENDELA);
      return fail(c, 404, "Kode tidak ditemukan atau sesi sudah ditutup");
    }
    const sesi = await sesiTerbuka(db, s.id);
    const { results } = await db.prepare("SELECT id, nama, pin_hash IS NOT NULL AS punyaPin FROM siswa WHERE rombel_id = ? ORDER BY nama COLLATE NOCASE").bind(sesi.rombel_id).all();
    const saya = await siswaDariToken(c);
    return c.json({
      sesiId: sesi.id,
      status: sesi.status,
      tingkat: sesi.tingkat,
      jumlahSoal: sesi.jumlah_soal,
      rombel: { nama: sesi.rNama, kelas: sesi.rKelas },
      bab: { nomor: sesi.bNomor, judul: sesi.bJudul },
      siswa: results.map((r) => ({ id: r.id, nama: r.nama, punyaPin: Boolean(r.punyaPin) })),
      kamu: saya && saya.rombel_id === sesi.rombel_id ? { id: saya.id, nama: saya.nama } : null,
    });
  });

  app.post("/api/siswa/masuk", async (c) => {
    const db = c.env.DB;
    const { sesiId, siswaId, pin } = await c.req.json();
    if (!/^\d{4}$/.test(String(pin ?? ""))) return fail(c, 400, "PIN harus 4 angka");
    const sesi = await sesiTerbuka(db, Number(sesiId));
    if (!sesi) return fail(c, 404, "Sesi sudah ditutup");
    const s = await db.prepare("SELECT * FROM siswa WHERE id = ?").bind(Number(siswaId)).first();
    if (!s || s.rombel_id !== sesi.rombel_id) return fail(c, 403, "Nama ini bukan dari rombel sesi ini");
    const t = now();
    if (s.kunci_sampai && s.kunci_sampai > t) {
      return fail(c, 423, `Akun terkunci sampai ${jamWIB(s.kunci_sampai)}. Minta guru reset PIN.`, { kunciSampai: s.kunci_sampai });
    }
    if (!s.pin_hash) {
      const { hash, salt } = await hashRahasia(String(pin), ITERASI_PIN);
      await db.prepare("UPDATE siswa SET pin_hash = ?, pin_salt = ?, gagal_pin = 0, kunci_sampai = NULL WHERE id = ? AND pin_hash IS NULL").bind(hash, salt, s.id).run();
    } else if (!(await cocokRahasia(String(pin), s.pin_hash, s.pin_salt, ITERASI_PIN))) {
      const gagal = s.gagal_pin + 1;
      if (gagal >= MAKS_PIN) {
        const sampai = t + LAMA_KUNCI;
        await db.prepare("UPDATE siswa SET gagal_pin = 0, kunci_sampai = ? WHERE id = ?").bind(sampai, s.id).run();
        return fail(c, 423, `Akun terkunci sampai ${jamWIB(sampai)}. Minta guru reset PIN.`, { kunciSampai: sampai });
      }
      await db.prepare("UPDATE siswa SET gagal_pin = ? WHERE id = ?").bind(gagal, s.id).run();
      return fail(c, 401, "PIN salah", { sisaCoba: MAKS_PIN - gagal });
    }
    const token = tokenAcak();
    await db.batch([
      db.prepare("UPDATE siswa SET gagal_pin = 0, kunci_sampai = NULL WHERE id = ?").bind(s.id),
      db.prepare("INSERT INTO siswa_token (token, siswa_id, dibuat_at) VALUES (?, ?, ?)").bind(token, s.id, t),
    ]);
    return c.json({ token, siswa: { id: s.id, nama: s.nama } });
  });

  app.post("/api/sesi/:id/gabung", async (c) => {
    const db = c.env.DB;
    const saya = await siswaDariToken(c);
    if (!saya) return fail(c, 401, "Silakan masuk lagi");
    const sesi = await sesiTerbuka(db, Number(c.req.param("id")));
    if (!sesi) return fail(c, 404, "Sesi sudah ditutup");
    if (sesi.rombel_id !== saya.rombel_id) return fail(c, 403, "Kamu bukan anggota rombel sesi ini");
    let p = await pesertaDari(db, sesi.id, saya.id);
    if (!p) {
      const { results } = await db.prepare("SELECT soal_id FROM sesi_soal WHERE sesi_id = ?").bind(sesi.id).all();
      const urutan = acak(results.map((r) => r.soal_id));
      await db
        .prepare("INSERT OR IGNORE INTO peserta (sesi_id, siswa_id, urutan, nyawa, gabung_at) VALUES (?, ?, ?, ?, ?)")
        .bind(sesi.id, saya.id, JSON.stringify(urutan), NYAWA_AWAL, now())
        .run();
      p = await pesertaDari(db, sesi.id, saya.id);
    }
    return c.json({ pesertaId: p.id, status: sesi.status });
  });

  app.get("/api/sesi/:id/status", async (c) => {
    const db = c.env.DB;
    const saya = await siswaDariToken(c);
    if (!saya) return fail(c, 401, "Silakan masuk lagi");
    const sesi = await db.prepare("SELECT * FROM sesi WHERE id = ?").bind(Number(c.req.param("id"))).first();
    const p = sesi && (await pesertaDari(db, sesi.id, saya.id));
    if (!p) return fail(c, 404, "Kamu belum bergabung di sesi ini");
    return c.json({ status: sesi.status, tingkat: sesi.tingkat, jumlahSoal: sesi.jumlah_soal, posisi: p.posisi, nyawa: p.nyawa, selesai: Boolean(p.selesai), total: totalPeserta(p) });
  });
}
