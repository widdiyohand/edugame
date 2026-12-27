// Bermain: paket soal, kirim jawaban, ringkasan.
import { fail, now } from "./http.js";
import { siswaDariToken, acak } from "./siswa-token.js";
import { pesertaDari, totalPeserta } from "./sesi-siswa.js";
import { poinJawaban, batasiKoin } from "../../public/js/shared/aturan.js";

async function konteksMain(c) {
  const saya = await siswaDariToken(c);
  if (!saya) return { galat: fail(c, 401, "Silakan masuk lagi") };
  const db = c.env.DB;
  const sesi = await db.prepare("SELECT * FROM sesi WHERE id = ?").bind(Number(c.req.param("id"))).first();
  const p = sesi && (await pesertaDari(db, sesi.id, saya.id));
  if (!p) return { galat: fail(c, 404, "Kamu belum bergabung di sesi ini") };
  return { db, sesi, p };
}

export async function ringkasan(db, p, jumlahSoal) {
  const { results } = await db
    .prepare(
      `SELECT q.teks, j.pilihan, q.benar, q.penjelasan FROM jawaban j JOIN soal q ON q.id = j.soal_id
       WHERE j.peserta_id = ? AND j.benar = 0 ORDER BY j.dijawab_at`,
    )
    .bind(p.id)
    .all();
  const dijawab = await db.prepare("SELECT count(*) n FROM jawaban WHERE peserta_id = ?").bind(p.id).first();
  return {
    total: totalPeserta(p),
    benar: p.benar,
    dijawab: dijawab.n,
    jumlahSoal,
    koin: p.koin,
    salah: results.map((r) => ({ teks: r.teks, pilihanmu: r.pilihan, jawabanBenar: r.benar, penjelasan: r.penjelasan || "" })),
  };
}

async function balasanDari(db, p, sesi, j, soal) {
  const selesai = Boolean(p.selesai);
  const hasil = {
    soalId: j.soal_id,
    benar: Boolean(j.benar),
    jawabanBenar: soal.benar,
    penjelasan: soal.penjelasan || "",
    poin: j.poin,
    kombo: j.kombo,
    nyawa: p.nyawa,
    total: totalPeserta(p),
    posisi: p.posisi,
    selesai,
  };
  if (selesai) hasil.ringkasan = await ringkasan(db, p, sesi.jumlah_soal);
  return hasil;
}

async function tutupKalauSemuaSelesai(db, sesi) {
  const r = await db
    .prepare(
      `SELECT (SELECT count(*) FROM siswa WHERE rombel_id = ?1) AS siswa,
              (SELECT count(*) FROM peserta WHERE sesi_id = ?2 AND selesai = 1) AS selesai`,
    )
    .bind(sesi.rombel_id, sesi.id)
    .first();
  if (r.siswa > 0 && r.selesai >= r.siswa) {
    await db.prepare("UPDATE sesi SET status = 'selesai', ditutup_at = ? WHERE id = ? AND status != 'selesai'").bind(now(), sesi.id).run();
  }
}

export function pasangMain(app) {
  app.get("/api/sesi/:id/paket", async (c) => {
    const k = await konteksMain(c);
    if (k.galat) return k.galat;
    const { db, sesi, p } = k;
    if (sesi.status === "lobi") return fail(c, 409, "Tunggu guru menekan Mulai");
    const urutan = JSON.parse(p.urutan);
    const sisa = sesi.status === "selesai" || p.selesai ? [] : urutan.slice(p.posisi);
    const soal = [];
    for (let i = 0; i < sisa.length; i++) {
      const q = await db.prepare("SELECT id, teks, benar, salah1, salah2 FROM soal WHERE id = ?").bind(sisa[i]).first();
      soal.push({ soalId: q.id, nomor: p.posisi + i + 1, teks: q.teks, pilihan: acak([q.benar, q.salah1, q.salah2]) });
    }
    return c.json({ status: sesi.status, tingkat: sesi.tingkat, jumlahSoal: sesi.jumlah_soal, posisi: p.posisi, nyawa: p.nyawa, kombo: p.kombo, total: totalPeserta(p), soal });
  });

  app.post("/api/sesi/:id/jawab", async (c) => {
    const k = await konteksMain(c);
    if (k.galat) return k.galat;
    const { db, sesi } = k;
    let p = k.p;
    const { soalId, pilihan, koin } = await c.req.json();
    const idSoal = Number(soalId);

    const lama = await db.prepare("SELECT * FROM jawaban WHERE peserta_id = ? AND soal_id = ?").bind(p.id, idSoal).first();
    if (lama) {
      const soal = await db.prepare("SELECT benar, penjelasan FROM soal WHERE id = ?").bind(idSoal).first();
      return c.json(await balasanDari(db, p, sesi, lama, soal));
    }
    if (p.selesai) return fail(c, 409, "Putaranmu sudah selesai", { ringkasan: await ringkasan(db, p, sesi.jumlah_soal) });
    if (sesi.status === "selesai") return fail(c, 409, "Sesi sudah ditutup guru", { ringkasan: await ringkasan(db, p, sesi.jumlah_soal) });
    if (sesi.status === "lobi") return fail(c, 409, "Tunggu guru menekan Mulai");
    const urutan = JSON.parse(p.urutan);
    if (idSoal !== urutan[p.posisi]) return fail(c, 409, "Soal tidak sesuai urutan");

    const soal = await db.prepare("SELECT benar, penjelasan FROM soal WHERE id = ?").bind(idSoal).first();
    const benar = pilihan === soal.benar;
    const poin = poinJawaban(benar, p.kombo);
    const kombo = benar ? p.kombo + 1 : 0;
    const nyawa = benar ? p.nyawa : p.nyawa - 1;
    const posisi = p.posisi + 1;
    const koinIni = batasiKoin(koin);
    const selesai = nyawa <= 0 || posisi >= urutan.length ? 1 : 0;
    const t = now();
    try {
      await db.batch([
        db.prepare("INSERT INTO jawaban (peserta_id, soal_id, pilihan, benar, poin, koin, kombo, nyawa, dijawab_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(p.id, idSoal, String(pilihan ?? ""), benar ? 1 : 0, poin, koinIni, kombo, nyawa, t),
        db.prepare("UPDATE peserta SET kombo = ?, nyawa = ?, poin_soal = poin_soal + ?, koin = koin + ?, benar = benar + ?, posisi = ?, selesai = ? WHERE id = ? AND posisi = ?")
          .bind(kombo, nyawa, poin, koinIni, benar ? 1 : 0, posisi, selesai, p.id, p.posisi),
      ]);
    } catch (e) {
      if (!/UNIQUE|PRIMARY/i.test(String(e))) throw e;
      // Kiriman ganda bersamaan: kembalikan jawaban yang sudah tersimpan.
    }
    p = await pesertaDari(db, sesi.id, p.siswa_id);
    const j = await db.prepare("SELECT * FROM jawaban WHERE peserta_id = ? AND soal_id = ?").bind(p.id, idSoal).first();
    if (p.selesai) await tutupKalauSemuaSelesai(db, sesi);
    return c.json(await balasanDari(db, p, sesi, j, soal));
  });

  app.get("/api/sesi/:id/ringkasan", async (c) => {
    const k = await konteksMain(c);
    if (k.galat) return k.galat;
    return c.json(await ringkasan(k.db, k.p, k.sesi.jumlah_soal));
  });
}
