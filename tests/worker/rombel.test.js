import { it, expect } from "vitest";
import { api, buatGuruMasuk, env } from "./helpers.js";

async function siap() {
  const cookie = await buatGuruMasuk();
  const h = { cookie };
  const r = await api("POST", "/api/guru/rombel", { nama: "X TKJ 1", kelas: "X" }, h);
  return { h, id: (await r.json()).id, status: r.status };
}

it("tanpa kuki ditolak", async () => {
  expect((await api("GET", "/api/guru/rombel")).status).toBe(401);
});

it("buat rombel → 201, kembar → 409", async () => {
  const { h, status } = await siap();
  expect(status).toBe(201);
  expect((await api("POST", "/api/guru/rombel", { nama: "X TKJ 1", kelas: "X" }, h)).status).toBe(409);
});

it("kelas tidak dikenal → 400, nama kosong → 400", async () => {
  const { h } = await siap();
  const r = await api("POST", "/api/guru/rombel", { nama: "Z", kelas: "XIII" }, h);
  expect(r.status).toBe(400);
  expect((await r.json()).error).toBe("Kelas harus X, XI, atau XII");
  expect((await api("POST", "/api/guru/rombel", { nama: "  ", kelas: "X" }, h)).status).toBe(400);
});

it("daftar rombel menghitung siswa", async () => {
  const { h, id } = await siap();
  await api("POST", `/api/guru/rombel/${id}/siswa`, { teks: "Budi\nSiti" }, h);
  const b = await (await api("GET", "/api/guru/rombel", null, h)).json();
  expect(b.rombel).toEqual([{ id, nama: "X TKJ 1", kelas: "X", jumlahSiswa: 2, jumlahSesi: 0, sesiAktif: false }]);
});

it("tempel nama: tambah dan lewati yang sudah ada", async () => {
  const { h, id } = await siap();
  expect(await (await api("POST", `/api/guru/rombel/${id}/siswa`, { teks: "Budi\nSiti" }, h)).json()).toEqual({ ditambah: 2, dilewati: 0 });
  expect(await (await api("POST", `/api/guru/rombel/${id}/siswa`, { teks: "Siti\nAni" }, h)).json()).toEqual({ ditambah: 1, dilewati: 1 });
  const l = await (await api("GET", `/api/guru/rombel/${id}/siswa`, null, h)).json();
  expect(l.siswa.map((s) => s.nama)).toEqual(["Ani", "Budi", "Siti"]);
  expect(l.siswa[0]).toMatchObject({ punyaPin: false, terkunci: false });
});

it("ubah nama ke nama yang sudah ada → 409, hapus siswa", async () => {
  const { h, id } = await siap();
  await api("POST", `/api/guru/rombel/${id}/siswa`, { teks: "Budi\nAni" }, h);
  const l = (await (await api("GET", `/api/guru/rombel/${id}/siswa`, null, h)).json()).siswa;
  const ani = l.find((s) => s.nama === "Ani");
  expect((await api("PATCH", `/api/guru/siswa/${ani.id}`, { nama: "Budi" }, h)).status).toBe(409);
  expect((await api("PATCH", `/api/guru/siswa/${ani.id}`, { nama: "Ani Rahma" }, h)).status).toBe(200);
  expect((await api("DELETE", `/api/guru/siswa/${ani.id}`, null, h)).status).toBe(200);
  const l2 = (await (await api("GET", `/api/guru/rombel/${id}/siswa`, null, h)).json()).siswa;
  expect(l2.map((s) => s.nama)).toEqual(["Budi"]);
});

it("reset PIN menghapus PIN, kunci, dan token", async () => {
  const { h, id } = await siap();
  await api("POST", `/api/guru/rombel/${id}/siswa`, { teks: "Budi" }, h);
  const s = (await env.DB.prepare("SELECT id FROM siswa WHERE nama='Budi'").first()).id;
  await env.DB.prepare("UPDATE siswa SET pin_hash='h', pin_salt='s', gagal_pin=5, kunci_sampai=? WHERE id=?").bind(Date.now() + 60000, s).run();
  await env.DB.prepare("INSERT INTO siswa_token (token, siswa_id, dibuat_at) VALUES ('t1', ?, 0)").bind(s).run();
  const l = (await (await api("GET", `/api/guru/rombel/${id}/siswa`, null, h)).json()).siswa;
  expect(l[0]).toMatchObject({ punyaPin: true, terkunci: true });
  expect((await api("POST", `/api/guru/siswa/${s}/reset-pin`, null, h)).status).toBe(200);
  const row = await env.DB.prepare("SELECT pin_hash, pin_salt, gagal_pin, kunci_sampai FROM siswa WHERE id=?").bind(s).first();
  expect(row).toEqual({ pin_hash: null, pin_salt: null, gagal_pin: 0, kunci_sampai: null });
  expect((await env.DB.prepare("SELECT count(*) n FROM siswa_token WHERE siswa_id=?").bind(s).first()).n).toBe(0);
});

it("tempel ulang dengan huruf besar-kecil berbeda tidak menggandakan siswa", async () => {
  const { h, id } = await siap();
  await api("POST", `/api/guru/rombel/${id}/siswa`, { teks: "Budi Santoso" }, h);
  const r = await api("POST", `/api/guru/rombel/${id}/siswa`, { teks: "BUDI SANTOSO" }, h);
  expect(await r.json()).toEqual({ ditambah: 0, dilewati: 1 });
});

// --- ubah & hapus rombel (bank-soal-rombel Task 2) ---
import { kelasUji, masukSiswa } from "./helpers.js";

const tutup = (sesiId) => env.DB.prepare("UPDATE sesi SET status='selesai', ditutup_at=? WHERE id=?").bind(Date.now(), sesiId).run();
const hitung = async (sql, ...p) => (await env.DB.prepare(sql).bind(...p).first()).n;

it("ubah nama rombel; nama kembar → 409", async () => {
  const k = await kelasUji();
  expect((await api("PATCH", `/api/guru/rombel/${k.xa}`, { nama: "X A Baru" }, k.h)).status).toBe(200);
  expect((await env.DB.prepare("SELECT nama FROM rombel WHERE id=?").bind(k.xa).first()).nama).toBe("X A Baru");
  const r = await api("PATCH", `/api/guru/rombel/${k.xa}`, { nama: "X B" }, k.h);
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Rombel sudah ada");
  expect((await api("PATCH", "/api/guru/rombel/9999", { nama: "Q" }, k.h)).status).toBe(404);
  expect((await api("PATCH", `/api/guru/rombel/${k.xa}`, { nama: "  " }, k.h)).status).toBe(400);
});

it("ubah kelas ditolak selama sesi belum ditutup", async () => {
  const k = await kelasUji();
  const r = await api("PATCH", `/api/guru/rombel/${k.xa}`, { kelas: "XI" }, k.h);
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Kelas tidak bisa diubah selama rombel ini punya sesi yang belum ditutup");
  await tutup(k.sesiId);
  expect((await api("PATCH", `/api/guru/rombel/${k.xa}`, { kelas: "XI" }, k.h)).status).toBe(200);
  expect((await api("PATCH", `/api/guru/rombel/${k.xa}`, { kelas: "XIII" }, k.h)).status).toBe(400);
});

it("daftar rombel memuat jumlahSesi dan sesiAktif", async () => {
  const k = await kelasUji();
  const { rombel } = await (await api("GET", "/api/guru/rombel", null, k.h)).json();
  const xa = rombel.find((r) => r.id === k.xa);
  const xb = rombel.find((r) => r.id === k.xb);
  expect(xa).toMatchObject({ jumlahSesi: 1, sesiAktif: true });
  expect(xb).toMatchObject({ jumlahSesi: 0, sesiAktif: false });
});

it("hapus rombel: sesi terbuka → 409; punya sesi tanpa konfirmasi → 400; konfirmasi longgar → 200 dan riwayatnya hilang", async () => {
  const k = await kelasUji();
  const budi = await masukSiswa(k.sesiId, k.budi);
  let r = await api("DELETE", `/api/guru/rombel/${k.xa}`, {}, k.h);
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Rombel ini punya sesi yang belum ditutup. Tutup sesinya dulu.");
  await tutup(k.sesiId);
  r = await api("DELETE", `/api/guru/rombel/${k.xa}`, {}, k.h);
  expect(r.status).toBe(400);
  expect((await r.json()).error).toBe("Ketik nama rombel untuk menghapus");
  expect((await api("DELETE", `/api/guru/rombel/${k.xa}`, { konfirmasi: "X B" }, k.h)).status).toBe(400);
  expect((await api("DELETE", `/api/guru/rombel/${k.xa}`, { konfirmasi: "  x a " }, k.h)).status).toBe(200);
  expect(await hitung("SELECT count(*) n FROM rombel WHERE id=?", k.xa)).toBe(0);
  expect(await hitung("SELECT count(*) n FROM siswa WHERE rombel_id=?", k.xa)).toBe(0);
  expect(await hitung("SELECT count(*) n FROM sesi WHERE rombel_id=?", k.xa)).toBe(0);
  expect(await hitung("SELECT count(*) n FROM sesi_soal WHERE sesi_id=?", k.sesiId)).toBe(0);
  expect(await hitung("SELECT count(*) n FROM peserta WHERE sesi_id=?", k.sesiId)).toBe(0);
  expect(await hitung("SELECT count(*) n FROM siswa_token WHERE siswa_id=?", k.budi)).toBe(0);
  expect(await hitung("SELECT count(*) n FROM siswa WHERE id=?", k.ani)).toBe(1);
  expect(await hitung("SELECT count(*) n FROM rombel WHERE id=?", k.xb)).toBe(1);
  // HP Budi yang masih memegang token lama mendapat 401, bukan 500.
  expect((await api("GET", `/api/sesi/${k.sesiId}/status`, null, budi)).status).toBe(401);
});

it("rombel tanpa sesi dihapus tanpa konfirmasi; tak dikenal → 404", async () => {
  const k = await kelasUji();
  expect((await api("DELETE", `/api/guru/rombel/${k.xb}`, null, k.h)).status).toBe(200);
  expect(await hitung("SELECT count(*) n FROM siswa WHERE id=?", k.ani)).toBe(0);
  expect((await api("DELETE", "/api/guru/rombel/9999", null, k.h)).status).toBe(404);
});

it("sesi basi (>12 jam) tidak menghalangi ubah kelas", async () => {
  const k = await kelasUji();
  await env.DB.prepare("UPDATE sesi SET dibuka_at = dibuka_at - 13*3600*1000 WHERE id=?").bind(k.sesiId).run();
  expect((await api("PATCH", `/api/guru/rombel/${k.xa}`, { kelas: "XI" }, k.h)).status).toBe(200);
});
