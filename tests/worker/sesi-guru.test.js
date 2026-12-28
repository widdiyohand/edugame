import { it, expect } from "vitest";
import { api, buatGuruMasuk, env } from "./helpers.js";
import { buatKodeUnik } from "../../src/worker/kode.js";
import { hitungPapan } from "../../src/worker/papan.js";

async function siap() {
  const h = { cookie: await buatGuruMasuk() };
  const xa = (await (await api("POST", "/api/guru/rombel", { nama: "X A", kelas: "X" }, h)).json()).id;
  const xia = (await (await api("POST", "/api/guru/rombel", { nama: "XI A", kelas: "XI" }, h)).json()).id;
  const bab4 = (await env.DB.prepare("SELECT id FROM bab WHERE kelas='X' AND nomor=4").first()).id;
  return { h, xa, xia, bab4 };
}
const buka = (h, body) => api("POST", "/api/guru/sesi", body, h);

it("daftar bab kelas X: 6 bab, bab 4 punya ≥30 soal, bab 1 kosong", async () => {
  const { h } = await siap();
  const b = (await (await api("GET", "/api/guru/bab?kelas=X", null, h)).json()).bab;
  expect(b).toHaveLength(6);
  expect(b.find((x) => x.nomor === 4).jumlahSoal).toBeGreaterThanOrEqual(30);
  expect(b.find((x) => x.nomor === 1).jumlahSoal).toBe(0);
});

it("jumlah soal harus 5..20", async () => {
  const { h, xa, bab4 } = await siap();
  expect((await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 4 })).status).toBe(400);
  const r = await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 21 });
  expect(r.status).toBe(400);
  expect((await r.json()).error).toBe("Jumlah soal harus 5 sampai 20");
});

it("bab harus sesuai kelas rombel, tingkat harus dikenal", async () => {
  const { h, xia, xa, bab4 } = await siap();
  expect((await (await buka(h, { rombelId: xia, babId: bab4, tingkat: "pemula", jumlahSoal: 10 })).json()).error).toBe("Bab tidak sesuai dengan kelas rombel");
  expect((await buka(h, { rombelId: xa, babId: bab4, tingkat: "kilat", jumlahSoal: 10 })).status).toBe(400);
});

it("buka sesi → kode 4 angka dan 10 soal berbeda", async () => {
  const { h, xa, bab4 } = await siap();
  const r = await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 10 });
  expect(r.status).toBe(201);
  const { id, kode } = await r.json();
  expect(kode).toMatch(/^\d{4}$/);
  const n = await env.DB.prepare("SELECT count(DISTINCT soal_id) n FROM sesi_soal WHERE sesi_id=?").bind(id).first();
  expect(n.n).toBe(10);
});

it("soal tersembunyi tidak pernah dipilih; soal kurang → 400", async () => {
  const { h, xa, bab4 } = await siap();
  const ids = (await env.DB.prepare("SELECT id FROM soal WHERE bab_id=? ORDER BY id LIMIT 10").bind(bab4).all()).results.map((r) => r.id);
  await env.DB.prepare(`UPDATE soal SET tersembunyi=1 WHERE bab_id=? AND id NOT IN (${ids.join(",")})`).bind(bab4).run();
  const { id } = await (await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 10 })).json();
  const dipakai = (await env.DB.prepare("SELECT soal_id FROM sesi_soal WHERE sesi_id=? ORDER BY soal_id").bind(id).all()).results.map((r) => r.soal_id);
  expect(dipakai).toEqual(ids);
  const r = await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 11 });
  expect((await r.json()).error).toBe("Bab ini baru punya 10 soal yang tampak. Pilih paling banyak 10.");
});

it("buatKodeUnik mencoba lagi kalau kode sudah dipakai", async () => {
  const { xa, bab4 } = await siap();
  await env.DB.prepare("INSERT INTO sesi (kode,rombel_id,bab_id,tingkat,jumlah_soal,status,dibuka_at) VALUES ('0500',?,?,'pemula',10,'lobi',?)").bind(xa, bab4, Date.now()).run();
  const nilai = [0.05, 0.05, 0.1234];
  expect(await buatKodeUnik(env.DB, () => nilai.shift())).toBe("1234");
});

it("sesi basi (>12 jam) ditutup otomatis saat sesi baru dibuka", async () => {
  const { h, xa, bab4 } = await siap();
  await env.DB.prepare("INSERT INTO sesi (kode,rombel_id,bab_id,tingkat,jumlah_soal,status,dibuka_at) VALUES ('7777',?,?,'pemula',10,'main',?)").bind(xa, bab4, Date.now() - 13 * 3600e3).run();
  await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 10 });
  expect((await env.DB.prepare("SELECT status FROM sesi WHERE kode='7777'").first()).status).toBe("selesai");
});

it("mulai hanya dari lobi; tutup → selesai; sesi aktif terdaftar", async () => {
  const { h, xa, bab4 } = await siap();
  const { id, kode } = await (await buka(h, { rombelId: xa, babId: bab4, tingkat: "menengah", jumlahSoal: 5 })).json();
  const aktif = (await (await api("GET", "/api/guru/sesi/aktif", null, h)).json()).sesi;
  expect(aktif).toEqual([{ id, kode, status: "lobi", tingkat: "menengah", rombel: { id: xa, nama: "X A", kelas: "X" }, bab: { id: bab4, nomor: 4, judul: "Negosiasi" } }]);
  expect((await api("POST", `/api/guru/sesi/${id}/mulai`, null, h)).status).toBe(200);
  expect((await api("POST", `/api/guru/sesi/${id}/mulai`, null, h)).status).toBe(409);
  expect((await api("POST", `/api/guru/sesi/${id}/tutup`, null, h)).status).toBe(200);
  expect((await api("POST", `/api/guru/sesi/${id}/tutup`, null, h)).status).toBe(200);
  expect((await env.DB.prepare("SELECT status FROM sesi WHERE id=?").bind(id).first()).status).toBe("selesai");
  expect((await (await api("GET", "/api/guru/sesi/aktif", null, h)).json()).sesi).toEqual([]);
});

it("detail sesi berisi peserta dan jumlah siswa rombel", async () => {
  const { h, xa, bab4 } = await siap();
  await api("POST", `/api/guru/rombel/${xa}/siswa`, { teks: "Budi\nSiti" }, h);
  const { id } = await (await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 5 })).json();
  const budi = (await env.DB.prepare("SELECT id FROM siswa WHERE nama='Budi'").first()).id;
  await env.DB.prepare("INSERT INTO peserta (sesi_id, siswa_id, urutan, gabung_at, poin_soal, koin, posisi) VALUES (?, ?, '[]', ?, 200, 3, 2)").bind(id, budi, Date.now()).run();
  const d = await (await api("GET", `/api/guru/sesi/${id}`, null, h)).json();
  expect(d).toMatchObject({ id, status: "lobi", tingkat: "pemula", jumlahSoal: 5, jumlahSiswaRombel: 2, rombel: { nama: "X A" }, bab: { nomor: 4 } });
  expect(d.peserta).toEqual([{ nama: "Budi", posisi: 2, nyawa: 3, selesai: false, total: 230 }]);
});

it("papan: total = poin + koin×10, peringkat kompetisi (1,1,3)", async () => {
  const { h, xa, bab4 } = await siap();
  await api("POST", `/api/guru/rombel/${xa}/siswa`, { teks: "Ani\nBudi\nCici" }, h);
  const { id } = await (await buka(h, { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal: 5 })).json();
  const sid = async (n) => (await env.DB.prepare("SELECT id FROM siswa WHERE nama=?").bind(n).first()).id;
  const tambah = async (n, poin, koin, posisi, gabung) =>
    env.DB.prepare("INSERT INTO peserta (sesi_id, siswa_id, urutan, gabung_at, poin_soal, koin, posisi, benar) VALUES (?, ?, '[]', ?, ?, ?, ?, 1)").bind(id, await sid(n), gabung, poin, koin, posisi).run();
  await tambah("Ani", 300, 0, 3, 1);
  await tambah("Budi", 200, 10, 3, 2);
  await tambah("Cici", 0, 12, 4, 3);
  const p = await hitungPapan(env.DB, id);
  expect(p.map((x) => [x.peringkat, x.nama, x.total])).toEqual([[1, "Ani", 300], [1, "Budi", 300], [3, "Cici", 120]]);
  const lewatApi = await (await api("GET", `/api/guru/sesi/${id}/papan`, null, h)).json();
  expect(lewatApi).toMatchObject({ status: "lobi", jumlahSoal: 5, rombel: { nama: "X A" }, bab: { nomor: 4, judul: "Negosiasi" } });
  expect(lewatApi.papan).toHaveLength(3);
  expect(lewatApi.kode).toMatch(/^\d{4}$/);
});
