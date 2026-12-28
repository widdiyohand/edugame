// Bank soal: bab dan soal per kelas (semua rute wajib login guru).
import { fail, now } from "./http.js";
import { tutupSesiBasi } from "./kode.js";
import { validasiSoal } from "../../public/js/shared/soal.js";

const KELAS = ["X", "XI", "XII"];
const MAKS_JUDUL = 60;
const PESAN_TERKUNCI = "Soal ini sedang dipakai di sesi yang belum ditutup. Tunggu sesinya ditutup.";

export function pasangBankSoal(app) {
  app.post("/api/guru/bab", async (c) => {
    const db = c.env.DB;
    const b = await bacaJson(c);
    if (!KELAS.includes(b.kelas)) return fail(c, 400, "Kelas harus X, XI, atau XII");
    const judul = rapikan(b.judul);
    const salah = cekJudul(judul);
    if (salah) return fail(c, 400, salah);
    const { m } = await db.prepare("SELECT coalesce(max(nomor), 0) AS m FROM bab WHERE kelas = ?").bind(b.kelas).first();
    const r = await db.prepare("INSERT INTO bab (kelas, nomor, judul, suasana) VALUES (?, ?, ?, 'pasar')").bind(b.kelas, m + 1, judul).run();
    return c.json({ id: r.meta.last_row_id, nomor: m + 1 }, 201);
  });

  app.patch("/api/guru/bab/:id", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const lama = await db.prepare("SELECT kelas, nomor, judul FROM bab WHERE id = ?").bind(id).first();
    if (!lama) return fail(c, 404, "Bab tidak ditemukan");
    const b = await bacaJson(c);
    const judul = b.judul === undefined ? lama.judul : rapikan(b.judul);
    const salah = cekJudul(judul);
    if (salah) return fail(c, 400, salah);
    const nomor = b.nomor === undefined ? lama.nomor : b.nomor;
    if (!Number.isInteger(nomor) || nomor < 1 || nomor > 99) return fail(c, 400, "Nomor bab harus 1 sampai 99");
    if (await db.prepare("SELECT 1 FROM bab WHERE kelas = ? AND nomor = ? AND id != ?").bind(lama.kelas, nomor, id).first()) {
      return fail(c, 409, "Nomor bab sudah dipakai");
    }
    await db.prepare("UPDATE bab SET judul = ?, nomor = ? WHERE id = ?").bind(judul, nomor, id).run();
    return c.json({ ok: true });
  });

  app.delete("/api/guru/bab/:id", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const b = await db.prepare(
      "SELECT (SELECT count(*) FROM soal WHERE bab_id = bab.id) AS soal, (SELECT count(*) FROM sesi WHERE bab_id = bab.id) AS sesi FROM bab WHERE id = ?",
    ).bind(id).first();
    if (!b) return fail(c, 404, "Bab tidak ditemukan");
    if (b.soal > 0) return fail(c, 409, "Bab masih punya soal");
    if (b.sesi > 0) return fail(c, 409, "Bab sudah pernah dipakai di sesi");
    await db.prepare("DELETE FROM bab WHERE id = ?").bind(id).run();
    return c.json({ ok: true });
  });

  app.get("/api/guru/bab/:id/soal", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    if (!(await db.prepare("SELECT 1 FROM bab WHERE id = ?").bind(id).first())) return fail(c, 404, "Bab tidak ditemukan");
    await tutupSesiBasi(db);
    const { results } = await daftarSoalBab(db, id);
    return c.json({
      soal: results.map((q) => ({
        id: q.id, teks: q.teks, benar: q.benar, salah: [q.salah1, q.salah2], penjelasan: q.penjelasan,
        tersembunyi: Boolean(q.tersembunyi), dipakai: q.dipakai, terkunci: Boolean(q.terkunci),
      })),
    });
  });

  app.post("/api/guru/bab/:id/soal", async (c) => {
    const db = c.env.DB;
    const babId = Number(c.req.param("id"));
    if (!(await db.prepare("SELECT 1 FROM bab WHERE id = ?").bind(babId).first())) return fail(c, 404, "Bab tidak ditemukan");
    const s = rapikanSoal(await bacaJson(c));
    const galat = validasiSoal(s);
    if (galat.length) return fail(c, 400, "Periksa soal: " + galat.join(", "));
    if (await db.prepare("SELECT 1 FROM soal WHERE bab_id = ? AND teks = ?").bind(babId, s.teks).first()) {
      return fail(c, 409, "Soal yang sama sudah ada di bab ini");
    }
    const r = await db.prepare(
      "INSERT INTO soal (bab_id, teks, benar, salah1, salah2, penjelasan, dibuat_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(babId, s.teks, s.benar, s.salah[0], s.salah[1], s.penjelasan, now()).run();
    return c.json({ id: r.meta.last_row_id }, 201);
  });

  app.patch("/api/guru/soal/:id", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    const lama = await db.prepare("SELECT bab_id FROM soal WHERE id = ?").bind(id).first();
    if (!lama) return fail(c, 404, "Soal tidak ditemukan");
    if (await terkunci(db, id)) return fail(c, 409, PESAN_TERKUNCI);
    const s = rapikanSoal(await bacaJson(c));
    const galat = validasiSoal(s);
    if (galat.length) return fail(c, 400, "Periksa soal: " + galat.join(", "));
    if (await db.prepare("SELECT 1 FROM soal WHERE bab_id = ? AND teks = ? AND id != ?").bind(lama.bab_id, s.teks, id).first()) {
      return fail(c, 409, "Soal yang sama sudah ada di bab ini");
    }
    await db.prepare("UPDATE soal SET teks = ?, benar = ?, salah1 = ?, salah2 = ?, penjelasan = ? WHERE id = ?")
      .bind(s.teks, s.benar, s.salah[0], s.salah[1], s.penjelasan, id).run();
    return c.json({ ok: true });
  });

  app.post("/api/guru/soal/:id/sembunyi", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    if (!(await db.prepare("SELECT 1 FROM soal WHERE id = ?").bind(id).first())) return fail(c, 404, "Soal tidak ditemukan");
    if (await terkunci(db, id)) return fail(c, 409, PESAN_TERKUNCI);
    const { tersembunyi } = await bacaJson(c);
    if (typeof tersembunyi !== "boolean") return fail(c, 400, "Pilih sembunyikan atau tampilkan");
    await db.prepare("UPDATE soal SET tersembunyi = ? WHERE id = ?").bind(tersembunyi ? 1 : 0, id).run();
    return c.json({ ok: true });
  });

  app.delete("/api/guru/soal/:id", async (c) => {
    const db = c.env.DB;
    const id = Number(c.req.param("id"));
    if (!(await db.prepare("SELECT 1 FROM soal WHERE id = ?").bind(id).first())) return fail(c, 404, "Soal tidak ditemukan");
    if (await terkunci(db, id)) return fail(c, 409, PESAN_TERKUNCI);
    if (await db.prepare("SELECT 1 FROM sesi_soal WHERE soal_id = ?").bind(id).first()) {
      return fail(c, 409, "Soal ini sudah pernah keluar di sesi. Sembunyikan saja.");
    }
    await db.prepare("DELETE FROM soal WHERE id = ?").bind(id).run();
    return c.json({ ok: true });
  });
}

async function bacaJson(c) {
  const b = await c.req.json().catch(() => null);
  return b && typeof b === "object" ? b : {};
}

function rapikan(v) {
  return typeof v === "string" ? v.trim() : v;
}

function cekJudul(judul) {
  if (typeof judul !== "string" || !judul) return "Judul bab wajib diisi";
  if (judul.length > MAKS_JUDUL) return "Judul bab maks 60 karakter";
  return null;
}

function rapikanSoal(b) {
  const penjelasan = rapikan(b.penjelasan);
  return {
    teks: rapikan(b.teks),
    benar: rapikan(b.benar),
    salah: Array.isArray(b.salah) ? b.salah.map(rapikan) : b.salah,
    penjelasan: penjelasan === "" || penjelasan == null ? null : penjelasan,
  };
}

async function terkunci(db, soalId) {
  await tutupSesiBasi(db);
  return Boolean(await db.prepare(
    "SELECT 1 FROM sesi_soal ss JOIN sesi s ON s.id = ss.sesi_id WHERE ss.soal_id = ? AND s.status != 'selesai'",
  ).bind(soalId).first());
}

/** Soal satu bab beserta berapa kali keluar di sesi dan apakah sedang terkunci. */
export function daftarSoalBab(db, babId) {
  return db.prepare(
    // Satu kali agregasi sesi_soal (tanpa subkueri per soal): sesi_soal tidak berindeks pada soal_id,
    // dan baris yang dibaca dihitung ke kuota D1 harian.
    `SELECT q.id, q.teks, q.benar, q.salah1, q.salah2, q.penjelasan, q.tersembunyi,
       coalesce(d.n, 0) AS dipakai, coalesce(d.kunci, 0) AS terkunci
     FROM soal q
     LEFT JOIN (SELECT ss.soal_id, count(*) AS n, max(s.status != 'selesai') AS kunci
                FROM sesi_soal ss JOIN sesi s ON s.id = ss.sesi_id
                WHERE ss.soal_id IN (SELECT id FROM soal WHERE bab_id = ?1)
                GROUP BY ss.soal_id) d ON d.soal_id = q.id
     WHERE q.bab_id = ?1 ORDER BY q.id`,
  ).bind(babId).all();
}
