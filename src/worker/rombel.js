// Rombel dan siswa (semua rute wajib login guru).
import { fail, now } from "./http.js";
import { uraiDaftarNama } from "./tempel-nama.js";
import { tutupSesiBasi } from "./kode.js";

const KELAS = ["X", "XI", "XII"];

export function pasangRombel(app) {
  app.get("/api/guru/rombel", async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT r.id, r.nama, r.kelas, (SELECT count(*) FROM siswa s WHERE s.rombel_id = r.id) AS jumlahSiswa,
         (SELECT count(*) FROM sesi x WHERE x.rombel_id = r.id) AS jumlahSesi,
         EXISTS (SELECT 1 FROM sesi x WHERE x.rombel_id = r.id AND x.status != 'selesai') AS sesiAktif
       FROM rombel r ORDER BY CASE r.kelas WHEN 'X' THEN 1 WHEN 'XI' THEN 2 ELSE 3 END, r.nama`,
    ).all();
    return c.json({ rombel: results.map((r) => ({ ...r, sesiAktif: Boolean(r.sesiAktif) })) });
  });

  app.post("/api/guru/rombel", async (c) => {
    const b = await c.req.json();
    const nama = rapikanNama(b.nama);
    if (!nama) return fail(c, 400, "Nama rombel wajib diisi");
    if (!KELAS.includes(b.kelas)) return fail(c, 400, "Kelas harus X, XI, atau XII");
    const r = await c.env.DB.prepare("INSERT OR IGNORE INTO rombel (nama, kelas, dibuat_at) VALUES (?, ?, ?)").bind(nama, b.kelas, now()).run();
    if (!r.meta.changes) return fail(c, 409, "Rombel sudah ada");
    return c.json({ id: r.meta.last_row_id }, 201);
  });

  app.patch("/api/guru/rombel/:id", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const lama = await db.prepare("SELECT id, nama, kelas FROM rombel WHERE id = ?").bind(id).first();
    if (!lama) return fail(c, 404, "Rombel tidak ditemukan");
    const b = await c.req.json().catch(() => ({}));
    const nama = b.nama === undefined ? lama.nama : rapikanNama(b.nama);
    if (!nama) return fail(c, 400, "Nama rombel wajib diisi");
    const kelas = b.kelas === undefined ? lama.kelas : b.kelas;
    if (!KELAS.includes(kelas)) return fail(c, 400, "Kelas harus X, XI, atau XII");
    if (kelas !== lama.kelas && (await punyaSesiTerbuka(db, id))) {
      return fail(c, 409, "Kelas tidak bisa diubah selama rombel ini punya sesi yang belum ditutup");
    }
    if (await db.prepare("SELECT 1 FROM rombel WHERE nama = ? AND id != ?").bind(nama, id).first()) return fail(c, 409, "Rombel sudah ada");
    await db.prepare("UPDATE rombel SET nama = ?, kelas = ? WHERE id = ?").bind(nama, kelas, id).run();
    return c.json({ ok: true });
  });

  app.delete("/api/guru/rombel/:id", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const r = await db.prepare("SELECT nama, (SELECT count(*) FROM sesi WHERE rombel_id = rombel.id) AS jumlahSesi FROM rombel WHERE id = ?").bind(id).first();
    if (!r) return fail(c, 404, "Rombel tidak ditemukan");
    if (await punyaSesiTerbuka(db, id)) return fail(c, 409, "Rombel ini punya sesi yang belum ditutup. Tutup sesinya dulu.");
    const b = await c.req.json().catch(() => ({}));
    if (r.jumlahSesi > 0 && rapikanNama(b?.konfirmasi).toLowerCase() !== r.nama.toLowerCase()) {
      return fail(c, 400, "Ketik nama rombel untuk menghapus");
    }
    // sesi → rombel tidak bertingkat; hapus sesinya dulu, sisanya ikut terhapus lewat foreign key.
    await db.batch([
      db.prepare("DELETE FROM sesi WHERE rombel_id = ?").bind(id),
      db.prepare("DELETE FROM rombel WHERE id = ?").bind(id),
    ]);
    return c.json({ ok: true });
  });

  app.get("/api/guru/rombel/:id/siswa", async (c) => {
    const { results } = await c.env.DB.prepare(
      "SELECT id, nama, pin_hash IS NOT NULL AS punyaPin, coalesce(kunci_sampai, 0) > ? AS terkunci FROM siswa WHERE rombel_id = ? ORDER BY nama COLLATE NOCASE",
    ).bind(now(), Number(c.req.param("id"))).all();
    return c.json({ siswa: results.map((s) => ({ id: s.id, nama: s.nama, punyaPin: Boolean(s.punyaPin), terkunci: Boolean(s.terkunci) })) });
  });

  app.post("/api/guru/rombel/:id/siswa", async (c) => {
    const id = Number(c.req.param("id"));
    if (!(await c.env.DB.prepare("SELECT id FROM rombel WHERE id = ?").bind(id).first())) return fail(c, 404, "Rombel tidak ditemukan");
    const nama = uraiDaftarNama((await c.req.json()).teks);
    let ditambah = 0;
    if (nama.length) {
      const hasil = await c.env.DB.batch(nama.map((n) => c.env.DB.prepare("INSERT OR IGNORE INTO siswa (rombel_id, nama) VALUES (?, ?)").bind(id, n)));
      ditambah = hasil.reduce((t, r) => t + (r.meta.changes || 0), 0);
    }
    return c.json({ ditambah, dilewati: nama.length - ditambah });
  });

  app.patch("/api/guru/siswa/:id", async (c) => {
    const nama = uraiDaftarNama((await c.req.json()).nama)[0];
    if (!nama) return fail(c, 400, "Nama wajib diisi");
    try {
      await c.env.DB.prepare("UPDATE siswa SET nama = ? WHERE id = ?").bind(nama, Number(c.req.param("id"))).run();
    } catch (e) {
      if (/UNIQUE/i.test(String(e))) return fail(c, 409, "Nama sudah ada di rombel ini");
      throw e;
    }
    return c.json({ ok: true });
  });

  app.delete("/api/guru/siswa/:id", async (c) => {
    await c.env.DB.prepare("DELETE FROM siswa WHERE id = ?").bind(Number(c.req.param("id"))).run();
    return c.json({ ok: true });
  });

  app.post("/api/guru/siswa/:id/reset-pin", async (c) => {
    const id = Number(c.req.param("id"));
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE siswa SET pin_hash = NULL, pin_salt = NULL, gagal_pin = 0, kunci_sampai = NULL WHERE id = ?").bind(id),
      c.env.DB.prepare("DELETE FROM siswa_token WHERE siswa_id = ?").bind(id),
    ]);
    return c.json({ ok: true });
  });
}

function rapikanNama(v) {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

async function punyaSesiTerbuka(db, rombelId) {
  await tutupSesiBasi(db);
  return Boolean(await db.prepare("SELECT 1 FROM sesi WHERE rombel_id = ? AND status != 'selesai'").bind(rombelId).first());
}
