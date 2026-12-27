import { it, expect } from "vitest";
import { api, kelasUji, masukSiswa, urutanPeserta, env } from "./helpers.js";

const cek = (kode, headers) => api("POST", "/api/sesi/cek", { kode }, headers);
const kodeSalah = (k) => (k === "9999" ? "0000" : "9999");

it("kode salah → 404", async () => {
  const { kode } = await kelasUji();
  const r = await cek(kodeSalah(kode));
  expect(r.status).toBe(404);
  expect((await r.json()).error).toBe("Kode tidak ditemukan atau sesi sudah ditutup");
});

it("satu kelas di balik satu IP Wi-Fi sekolah: 60 kode salah belum memblokir", async () => {
  const { kode } = await kelasUji();
  for (let i = 0; i < 60; i++) await cek(kodeSalah(kode), { "CF-Connecting-IP": "9.9.9.9" });
  expect((await cek(kode, { "CF-Connecting-IP": "9.9.9.9" })).status).toBe(200);
});

it("300 kode salah dari satu IP → 429, IP lain tetap bisa", async () => {
  const { kode } = await kelasUji();
  for (let i = 0; i < 300; i++) await cek(kodeSalah(kode), { "CF-Connecting-IP": "9.9.9.9" });
  expect((await cek(kode, { "CF-Connecting-IP": "9.9.9.9" })).status).toBe(429);
  expect((await cek(kode, { "CF-Connecting-IP": "8.8.8.8" })).status).toBe(200);
});

it("kode benar → hanya nama dari rombel sesi itu", async () => {
  const { kode, sesiId } = await kelasUji();
  const b = await (await cek(kode)).json();
  expect(b).toMatchObject({ sesiId, status: "lobi", tingkat: "pemula", jumlahSoal: 5, rombel: { nama: "X A", kelas: "X" }, bab: { nomor: 4, judul: "Negosiasi" }, kamu: null });
  expect(b.siswa.map((s) => s.nama)).toEqual(["Budi", "Siti"]);
  expect(b.siswa[0].punyaPin).toBe(false);
});

it("kode sesi yang sudah ditutup → 404", async () => {
  const { h, kode, sesiId } = await kelasUji();
  await api("POST", `/api/guru/sesi/${sesiId}/tutup`, null, h);
  const r = await cek(kode);
  expect(r.status).toBe(404);
  expect((await r.json()).error).toBe("Kode tidak ditemukan atau sesi sudah ditutup");
});

it("token siswa rombel itu → kamu terisi; token rombel lain → null", async () => {
  const { h, kode, sesiId, budi, xb, bab4, ani } = await kelasUji();
  const tb = await masukSiswa(sesiId, budi);
  expect((await (await cek(kode, tb)).json()).kamu).toEqual({ id: budi, nama: "Budi" });
  const sesiB = await (await api("POST", "/api/guru/sesi", { rombelId: xb, babId: bab4, tingkat: "pemula", jumlahSoal: 5 }, h)).json();
  const ta = await masukSiswa(sesiB.id, ani);
  expect((await (await cek(kode, ta)).json()).kamu).toBe(null);
});

it("PIN: format salah 400, pertama kali disimpan, salah 401 + sisa, 5× salah → terkunci 423", async () => {
  const { sesiId, budi } = await kelasUji();
  const masuk = (pin) => api("POST", "/api/siswa/masuk", { sesiId, siswaId: budi, pin });
  expect((await masuk("12a4")).status).toBe(400);
  const pertama = await masuk("1234");
  expect(pertama.status).toBe(200);
  expect((await pertama.json()).siswa).toEqual({ id: budi, nama: "Budi" });
  const s1 = await masuk("9999");
  expect(s1.status).toBe(401);
  expect(await s1.json()).toEqual({ error: "PIN salah", sisaCoba: 4 });
  for (let i = 0; i < 3; i++) expect((await masuk("9999")).status).toBe(401);
  const kunci = await masuk("9999");
  expect(kunci.status).toBe(423);
  const kb = await kunci.json();
  expect(kb.kunciSampai).toBeGreaterThan(Date.now());
  expect(kb.error).toMatch(/^Akun terkunci sampai \d{2}\.\d{2}\. Minta guru reset PIN\.$/);
  expect((await masuk("1234")).status).toBe(423);
});

it("siswa rombel lain tidak bisa masuk ke sesi ini → 403", async () => {
  const { sesiId, ani } = await kelasUji();
  expect((await api("POST", "/api/siswa/masuk", { sesiId, siswaId: ani, pin: "1234" })).status).toBe(403);
});

it("gabung dua kali → peserta sama; urutan = permutasi soal sesi", async () => {
  const { sesiId, budi } = await kelasUji();
  const t = await masukSiswa(sesiId, budi);
  const a = await (await api("POST", `/api/sesi/${sesiId}/gabung`, null, t)).json();
  const b = await (await api("POST", `/api/sesi/${sesiId}/gabung`, null, t)).json();
  expect(a.pesertaId).toBe(b.pesertaId);
  expect(a.status).toBe("lobi");
  const soal = (await env.DB.prepare("SELECT soal_id FROM sesi_soal WHERE sesi_id=?").bind(sesiId).all()).results.map((r) => r.soal_id).sort();
  expect([...(await urutanPeserta(sesiId, budi))].sort()).toEqual(soal);
});

it("gabung tanpa token → 401; ke sesi yang ditutup → 404", async () => {
  const { h, sesiId, budi } = await kelasUji();
  expect((await api("POST", `/api/sesi/${sesiId}/gabung`)).status).toBe(401);
  const t = await masukSiswa(sesiId, budi);
  await api("POST", `/api/guru/sesi/${sesiId}/tutup`, null, h);
  expect((await api("POST", `/api/sesi/${sesiId}/gabung`, null, t)).status).toBe(404);
});

it("status menunjukkan lobi lalu main", async () => {
  const { h, sesiId, budi } = await kelasUji();
  const t = await masukSiswa(sesiId, budi);
  await api("POST", `/api/sesi/${sesiId}/gabung`, null, t);
  expect(await (await api("GET", `/api/sesi/${sesiId}/status`, null, t)).json()).toEqual({ status: "lobi", tingkat: "pemula", jumlahSoal: 5, posisi: 0, nyawa: 3, selesai: false, total: 0 });
  await api("POST", `/api/guru/sesi/${sesiId}/mulai`, null, h);
  expect((await (await api("GET", `/api/sesi/${sesiId}/status`, null, t)).json()).status).toBe("main");
});
