import { it, expect } from "vitest";
import { api, buatGuruMasuk, env, kelasUji } from "./helpers.js";

const satu = (sql, ...p) => env.DB.prepare(sql).bind(...p).first();
const tutup = (sesiId) => env.DB.prepare("UPDATE sesi SET status='selesai', ditutup_at=? WHERE id=?").bind(Date.now(), sesiId).run();
const soalBaru = (o = {}) => ({ teks: "Kata ganti orang pertama adalah …", benar: "aku", salah: ["dia", "mereka"], penjelasan: "Aku = orang pertama.", ...o });
const daftarBab = async (h, kelas = "X") => (await (await api("GET", `/api/guru/bab?kelas=${kelas}`, null, h)).json()).bab;
const daftarSoal = async (h, babId) => (await (await api("GET", `/api/guru/bab/${babId}/soal`, null, h)).json()).soal;
const LOCK = "Soal ini sedang dipakai di sesi yang belum ditutup. Tunggu sesinya ditutup.";

it("tanpa login ditolak", async () => {
  expect((await api("POST", "/api/guru/bab", { kelas: "X", judul: "A" })).status).toBe(401);
  expect((await api("GET", "/api/guru/bab/1/soal")).status).toBe(401);
});

it("tambah bab: nomor = terbesar + 1, ubah judul, nomor kembar → 409, hapus bab kosong", async () => {
  const h = { cookie: await buatGuruMasuk() };
  const maks = (await satu("SELECT max(nomor) m FROM bab WHERE kelas='X'")).m;
  const r = await api("POST", "/api/guru/bab", { kelas: "X", judul: "  Teks Eksplanasi " }, h);
  expect(r.status).toBe(201);
  const { id, nomor } = await r.json();
  expect(nomor).toBe(maks + 1);
  expect(await satu("SELECT judul, suasana FROM bab WHERE id=?", id)).toEqual({ judul: "Teks Eksplanasi", suasana: "pasar" });
  expect((await daftarBab(h)).find((b) => b.id === id)).toMatchObject({ jumlahSoal: 0, jumlahSemua: 0, jumlahSesi: 0 });
  expect((await api("PATCH", `/api/guru/bab/${id}`, { judul: "Teks Eksplanasi Baru" }, h)).status).toBe(200);
  expect((await satu("SELECT judul FROM bab WHERE id=?", id)).judul).toBe("Teks Eksplanasi Baru");
  const k = await api("PATCH", `/api/guru/bab/${id}`, { nomor: 4 }, h);
  expect(k.status).toBe(409);
  expect((await k.json()).error).toBe("Nomor bab sudah dipakai");
  expect((await api("PATCH", `/api/guru/bab/${id}`, { nomor: maks + 5 }, h)).status).toBe(200);
  expect((await api("PATCH", "/api/guru/bab/9999", { judul: "Q" }, h)).status).toBe(404);
  expect((await api("DELETE", `/api/guru/bab/${id}`, null, h)).status).toBe(200);
  expect(await satu("SELECT id FROM bab WHERE id=?", id)).toBeNull();
});

it("judul bab wajib, maks 60; kelas harus X/XI/XII; nomor bulat positif", async () => {
  const h = { cookie: await buatGuruMasuk() };
  let r = await api("POST", "/api/guru/bab", { kelas: "X", judul: "   " }, h);
  expect(r.status).toBe(400);
  expect((await r.json()).error).toBe("Judul bab wajib diisi");
  r = await api("POST", "/api/guru/bab", { kelas: "X", judul: "j".repeat(61) }, h);
  expect((await r.json()).error).toBe("Judul bab maks 60 karakter");
  expect((await api("POST", "/api/guru/bab", { kelas: "XIII", judul: "A" }, h)).status).toBe(400);
  expect((await api("POST", "/api/guru/bab", { kelas: "X", judul: "j".repeat(60) }, h)).status).toBe(201);
  const bab4 = (await satu("SELECT id FROM bab WHERE kelas='X' AND nomor=4")).id;
  expect((await api("PATCH", `/api/guru/bab/${bab4}`, { nomor: 0 }, h)).status).toBe(400);
  expect((await api("PATCH", `/api/guru/bab/${bab4}`, { nomor: 2.5 }, h)).status).toBe(400);
});

it("bab dengan soal atau sesi tidak bisa dihapus", async () => {
  const k = await kelasUji();
  const r = await api("DELETE", `/api/guru/bab/${k.bab4}`, null, k.h);
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Bab masih punya soal");
  const { id } = await (await api("POST", "/api/guru/bab", { kelas: "X", judul: "Kosong" }, k.h)).json();
  await env.DB.prepare("INSERT INTO sesi (kode, rombel_id, bab_id, tingkat, jumlah_soal, status, dibuka_at) VALUES ('ZZZZ', ?, ?, 'pemula', 5, 'selesai', ?)").bind(k.xb, id, Date.now()).run();
  const s = await api("DELETE", `/api/guru/bab/${id}`, null, k.h);
  expect(s.status).toBe(409);
  expect((await s.json()).error).toBe("Bab sudah pernah dipakai di sesi");
});

it("tambah soal: tampil di daftar, teks kembar (setelah dirapikan) → 409, jawaban 17 huruf → 400", async () => {
  const h = { cookie: await buatGuruMasuk() };
  const { id: babId } = await (await api("POST", "/api/guru/bab", { kelas: "X", judul: "Pronomina" }, h)).json();
  const r = await api("POST", `/api/guru/bab/${babId}/soal`, soalBaru({ teks: "  Kata ganti orang pertama adalah …  ", benar: " aku " }), h);
  expect(r.status).toBe(201);
  const { id } = await r.json();
  expect(await daftarSoal(h, babId)).toEqual([
    { id, teks: "Kata ganti orang pertama adalah …", benar: "aku", salah: ["dia", "mereka"], penjelasan: "Aku = orang pertama.", tersembunyi: false, dipakai: 0, terkunci: false },
  ]);
  const kembar = await api("POST", `/api/guru/bab/${babId}/soal`, soalBaru(), h);
  expect(kembar.status).toBe(409);
  expect((await kembar.json()).error).toBe("Soal yang sama sudah ada di bab ini");
  const panjang = await api("POST", `/api/guru/bab/${babId}/soal`, soalBaru({ teks: "Lain", benar: "a".repeat(17) }), h);
  expect(panjang.status).toBe(400);
  expect((await panjang.json()).error).toContain("jawaban maks 16 karakter");
  const kurang = await api("POST", `/api/guru/bab/${babId}/soal`, { teks: "Lain", benar: "a", salah: ["b"] }, h);
  expect((await kurang.json()).error).toMatch(/^Periksa soal: /);
  expect((await api("POST", "/api/guru/bab/9999/soal", soalBaru(), h)).status).toBe(404);
  expect((await api("GET", "/api/guru/bab/9999/soal", null, h)).status).toBe(404);
});

it("ubah soal tanpa mengganti teks bukan kembar; ganti ke teks soal lain → 409", async () => {
  const h = { cookie: await buatGuruMasuk() };
  const { id: babId } = await (await api("POST", "/api/guru/bab", { kelas: "X", judul: "Pronomina" }, h)).json();
  const a = (await (await api("POST", `/api/guru/bab/${babId}/soal`, soalBaru(), h)).json()).id;
  await api("POST", `/api/guru/bab/${babId}/soal`, soalBaru({ teks: "Soal kedua" }), h);
  const r = await api("PATCH", `/api/guru/soal/${a}`, soalBaru({ penjelasan: "Penjelasan baru." }), h);
  expect(r.status).toBe(200);
  expect((await satu("SELECT penjelasan FROM soal WHERE id=?", a)).penjelasan).toBe("Penjelasan baru.");
  const k = await api("PATCH", `/api/guru/soal/${a}`, soalBaru({ teks: "Soal kedua" }), h);
  expect(k.status).toBe(409);
  expect((await api("PATCH", "/api/guru/soal/9999", soalBaru(), h)).status).toBe(404);
  expect((await api("PATCH", `/api/guru/soal/${a}`, soalBaru({ penjelasan: "p".repeat(301) }), h)).status).toBe(400);
});

it("soal di sesi yang belum ditutup terkunci; sesi basi (>12 jam) tidak mengunci", async () => {
  const k = await kelasUji();
  const { soal_id } = await satu("SELECT soal_id FROM sesi_soal WHERE sesi_id=? LIMIT 1", k.sesiId);
  const asli = await satu("SELECT teks, benar, salah1, salah2 FROM soal WHERE id=?", soal_id);
  const isi = { teks: asli.teks, benar: asli.benar, salah: [asli.salah1, asli.salah2], penjelasan: "Baru." };
  const baris = (await daftarSoal(k.h, k.bab4)).find((s) => s.id === soal_id);
  expect(baris).toMatchObject({ terkunci: true, dipakai: 1 });
  for (const [m, p, b] of [["PATCH", `/api/guru/soal/${soal_id}`, isi], ["POST", `/api/guru/soal/${soal_id}/sembunyi`, { tersembunyi: true }], ["DELETE", `/api/guru/soal/${soal_id}`, null]]) {
    const r = await api(m, p, b, k.h);
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe(LOCK);
  }
  await env.DB.prepare("UPDATE sesi SET dibuka_at = dibuka_at - 13*3600*1000 WHERE id=?").bind(k.sesiId).run();
  expect((await api("PATCH", `/api/guru/soal/${soal_id}`, isi, k.h)).status).toBe(200);
});

it("soal yang pernah keluar tidak bisa dihapus tapi bisa disembunyikan; soal belum terpakai bisa dihapus", async () => {
  const k = await kelasUji();
  await tutup(k.sesiId);
  const { soal_id } = await satu("SELECT soal_id FROM sesi_soal WHERE sesi_id=? LIMIT 1", k.sesiId);
  const r = await api("DELETE", `/api/guru/soal/${soal_id}`, null, k.h);
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Soal ini sudah pernah keluar di sesi. Sembunyikan saja.");
  expect((await api("POST", `/api/guru/soal/${soal_id}/sembunyi`, { tersembunyi: true }, k.h)).status).toBe(200);
  expect((await daftarSoal(k.h, k.bab4)).find((s) => s.id === soal_id)).toMatchObject({ tersembunyi: true, terkunci: false, dipakai: 1 });
  expect((await api("POST", `/api/guru/soal/${soal_id}/sembunyi`, { tersembunyi: false }, k.h)).status).toBe(200);
  expect((await satu("SELECT tersembunyi FROM soal WHERE id=?", soal_id)).tersembunyi).toBe(0);
  const bebas = await satu("SELECT id FROM soal WHERE bab_id=? AND id NOT IN (SELECT soal_id FROM sesi_soal) LIMIT 1", k.bab4);
  expect((await api("DELETE", `/api/guru/soal/${bebas.id}`, null, k.h)).status).toBe(200);
  expect(await satu("SELECT id FROM soal WHERE id=?", bebas.id)).toBeNull();
  expect((await api("DELETE", "/api/guru/soal/99999", null, k.h)).status).toBe(404);
});

it("menyembunyikan soal sampai tersisa 4 membuat bab tak bisa dipakai untuk sesi 5 soal", async () => {
  const k = await kelasUji();
  await tutup(k.sesiId);
  const semua = (await satu("SELECT count(*) n FROM soal WHERE bab_id=?", k.bab4)).n;
  const ids = (await env.DB.prepare("SELECT id FROM soal WHERE bab_id=? ORDER BY id").bind(k.bab4).all()).results.map((r) => r.id);
  for (const id of ids.slice(4)) expect((await api("POST", `/api/guru/soal/${id}/sembunyi`, { tersembunyi: true }, k.h)).status).toBe(200);
  expect((await daftarBab(k.h)).find((b) => b.id === k.bab4)).toMatchObject({ jumlahSoal: 4, jumlahSemua: semua, jumlahSesi: 1 });
  const r = await api("POST", "/api/guru/sesi", { rombelId: k.xb, babId: k.bab4, tingkat: "pemula", jumlahSoal: 5 }, k.h);
  expect(r.status).toBe(400);
  expect((await r.json()).error).toBe("Bab ini baru punya 4 soal yang tampak. Sesi butuh minimal 5.");
});

it("daftar soal tetap hemat baca baris walau sesi sudah banyak (kuota D1 gratis)", async () => {
  const { daftarSoalBab } = await import("../../src/worker/bank-soal.js");
  const k = await kelasUji();
  await tutup(k.sesiId);
  const ids = (await env.DB.prepare("SELECT id FROM soal WHERE bab_id=? ORDER BY id").bind(k.bab4).all()).results.map((r) => r.id);
  const t = Date.now();
  const perintah = [];
  for (let i = 0; i < 60; i++) {
    perintah.push(env.DB.prepare("INSERT INTO sesi (id, kode, rombel_id, bab_id, tingkat, jumlah_soal, status, dibuka_at) VALUES (?, 'K', ?, ?, 'pemula', 5, 'selesai', ?)").bind(1000 + i, k.xa, k.bab4, t));
    for (let j = 0; j < 5; j++) perintah.push(env.DB.prepare("INSERT INTO sesi_soal (sesi_id, soal_id) VALUES (?, ?)").bind(1000 + i, ids[(i * 5 + j) % ids.length]));
  }
  await env.DB.batch(perintah);
  const sebelum = (await daftarSoalBab(env.DB, k.bab4)).results;
  const r = await daftarSoalBab(env.DB, k.bab4);
  expect(r.results).toEqual(sebelum);
  expect(r.results.reduce((n, q) => n + q.dipakai, 0)).toBe(305);
  expect(r.meta.rows_read).toBeLessThan(2000);
  // Hasil tetap sama dengan yang dilihat halaman.
  const lewatApi = await daftarSoal(k.h, k.bab4);
  expect(lewatApi.map((q) => [q.id, q.dipakai, q.terkunci])).toEqual(r.results.map((q) => [q.id, q.dipakai, Boolean(q.terkunci)]));
});
