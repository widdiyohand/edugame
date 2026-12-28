// Sesi dari sisi guru: daftar bab, buka/mulai/tutup, detail, papan.
import { fail, now } from "./http.js";
import { buatKodeUnik, tutupSesiBasi } from "./kode.js";
import { hitungPapan } from "./papan.js";
import { TINGKAT, POIN_KOIN } from "../../public/js/shared/aturan.js";

async function ambilSesi(db, id) {
  return db
    .prepare(
      `SELECT s.id, s.kode, s.status, s.tingkat, s.jumlah_soal AS jumlahSoal,
              r.id AS rId, r.nama AS rNama, r.kelas AS rKelas, b.id AS bId, b.nomor AS bNomor, b.judul AS bJudul
       FROM sesi s JOIN rombel r ON r.id = s.rombel_id JOIN bab b ON b.id = s.bab_id WHERE s.id = ?`,
    )
    .bind(id)
    .first();
}

const bentuk = (s) => ({
  id: s.id, kode: s.kode, status: s.status, tingkat: s.tingkat,
  rombel: { id: s.rId, nama: s.rNama, kelas: s.rKelas },
  bab: { id: s.bId, nomor: s.bNomor, judul: s.bJudul },
});

export function pasangSesiGuru(app) {
  app.get("/api/guru/bab", async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT b.id, b.nomor, b.judul, (SELECT count(*) FROM soal q WHERE q.bab_id = b.id AND q.tersembunyi = 0) AS jumlahSoal,
         (SELECT count(*) FROM soal q WHERE q.bab_id = b.id) AS jumlahSemua,
         (SELECT count(*) FROM sesi s WHERE s.bab_id = b.id) AS jumlahSesi
       FROM bab b WHERE b.kelas = ? ORDER BY b.nomor`,
    ).bind(c.req.query("kelas") || "").all();
    return c.json({ bab: results });
  });

  app.post("/api/guru/sesi", async (c) => {
    const { rombelId, babId, tingkat, jumlahSoal } = await c.req.json();
    const n = Number(jumlahSoal);
    if (!Number.isInteger(n) || n < 5 || n > 20) return fail(c, 400, "Jumlah soal harus 5 sampai 20");
    if (!TINGKAT[tingkat]) return fail(c, 400, "Tingkat tidak dikenal");
    const db = c.env.DB;
    const rombel = await db.prepare("SELECT id, kelas FROM rombel WHERE id = ?").bind(Number(rombelId)).first();
    const bab = await db.prepare("SELECT id, kelas FROM bab WHERE id = ?").bind(Number(babId)).first();
    if (!rombel || !bab) return fail(c, 404, "Rombel atau bab tidak ditemukan");
    if (rombel.kelas !== bab.kelas) return fail(c, 400, "Bab tidak sesuai dengan kelas rombel");
    const { results: soal } = await db.prepare("SELECT id FROM soal WHERE bab_id = ? AND tersembunyi = 0 ORDER BY random() LIMIT ?").bind(bab.id, n).all();
    if (soal.length < n) {
      const ada = soal.length;
      return fail(c, 400, `Bab ini baru punya ${ada} soal yang tampak. ` + (ada < 5 ? "Sesi butuh minimal 5." : `Pilih paling banyak ${ada}.`));
    }
    const kode = await buatKodeUnik(db);
    const r = await db
      .prepare("INSERT INTO sesi (kode, rombel_id, bab_id, tingkat, jumlah_soal, status, dibuka_at) VALUES (?, ?, ?, ?, ?, 'lobi', ?)")
      .bind(kode, rombel.id, bab.id, tingkat, n, now())
      .run();
    const id = r.meta.last_row_id;
    await db.batch(soal.map((q) => db.prepare("INSERT INTO sesi_soal (sesi_id, soal_id) VALUES (?, ?)").bind(id, q.id)));
    return c.json({ id, kode }, 201);
  });

  app.get("/api/guru/sesi/aktif", async (c) => {
    await tutupSesiBasi(c.env.DB);
    const { results } = await c.env.DB.prepare("SELECT id FROM sesi WHERE status != 'selesai' ORDER BY dibuka_at DESC").all();
    const sesi = [];
    for (const r of results) sesi.push(bentuk(await ambilSesi(c.env.DB, r.id)));
    return c.json({ sesi });
  });

  app.get("/api/guru/sesi/:id", async (c) => {
    const s = await ambilSesi(c.env.DB, Number(c.req.param("id")));
    if (!s) return fail(c, 404, "Sesi tidak ditemukan");
    const { results } = await c.env.DB.prepare(
      `SELECT si.nama, p.posisi, p.nyawa, p.selesai, p.poin_soal + p.koin * ? AS total
       FROM peserta p JOIN siswa si ON si.id = p.siswa_id WHERE p.sesi_id = ? ORDER BY p.gabung_at`,
    ).bind(POIN_KOIN, s.id).all();
    const jml = await c.env.DB.prepare("SELECT count(*) n FROM siswa WHERE rombel_id = ?").bind(s.rId).first();
    return c.json({
      ...bentuk(s),
      jumlahSoal: s.jumlahSoal,
      jumlahSiswaRombel: jml.n,
      peserta: results.map((p) => ({ nama: p.nama, posisi: p.posisi, nyawa: p.nyawa, selesai: Boolean(p.selesai), total: p.total })),
    });
  });

  app.post("/api/guru/sesi/:id/mulai", async (c) => {
    const r = await c.env.DB.prepare("UPDATE sesi SET status = 'main', dimulai_at = ? WHERE id = ? AND status = 'lobi'").bind(now(), Number(c.req.param("id"))).run();
    if (!r.meta.changes) return fail(c, 409, "Sesi tidak dalam lobi");
    return c.json({ ok: true });
  });

  app.post("/api/guru/sesi/:id/tutup", async (c) => {
    await c.env.DB.prepare("UPDATE sesi SET status = 'selesai', ditutup_at = coalesce(ditutup_at, ?) WHERE id = ?").bind(now(), Number(c.req.param("id"))).run();
    return c.json({ ok: true });
  });

  app.get("/api/guru/sesi/:id/papan", async (c) => {
    const s = await ambilSesi(c.env.DB, Number(c.req.param("id")));
    if (!s) return fail(c, 404, "Sesi tidak ditemukan");
    const b = bentuk(s);
    return c.json({ kode: s.kode, status: s.status, jumlahSoal: s.jumlahSoal, rombel: b.rombel, bab: b.bab, papan: await hitungPapan(c.env.DB, s.id) });
  });
}
