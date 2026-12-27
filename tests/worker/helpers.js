import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import bab from "../../seed/bab-kelas-x.json";
import soal from "../../seed/soal-x-bab4.json";
import { seedStatements } from "../../scripts/lib/seed.mjs";

export { env };

/** Terapkan migrasi lalu seed yang sama dengan produksi. */
export async function siapkanDb(e = env) {
  await applyD1Migrations(e.DB, e.TEST_MIGRATIONS);
  const st = seedStatements(bab, { "X-4": soal });
  await e.DB.batch(st.map((s) => e.DB.prepare(s)));
}

/** Siapkan akun guru dan kembalikan nilai header Cookie-nya. */
export async function buatGuruMasuk() {
  const r = await exports.default.fetch("https://x/api/guru/setup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kodePenyiapan: "uji-123", password: "rahasia123" }),
  });
  if (r.status !== 200) throw new Error("setup guru gagal: " + r.status);
  return (r.headers.get("set-cookie") || "").split(";")[0];
}

/** Panggil API dengan JSON. */
export function api(method, path, body, headers = {}) {
  return exports.default.fetch("https://x" + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined || body === null ? undefined : JSON.stringify(body),
  });
}

/** Kelas uji: rombel X A (Budi, Siti) dan X B (Ani), sesi X A Bab IV pemula 5 soal. */
export async function kelasUji({ jumlahSoal = 5 } = {}) {
  const h = { cookie: await buatGuruMasuk() };
  const xa = (await (await api("POST", "/api/guru/rombel", { nama: "X A", kelas: "X" }, h)).json()).id;
  const xb = (await (await api("POST", "/api/guru/rombel", { nama: "X B", kelas: "X" }, h)).json()).id;
  await api("POST", `/api/guru/rombel/${xa}/siswa`, { teks: "Budi\nSiti" }, h);
  await api("POST", `/api/guru/rombel/${xb}/siswa`, { teks: "Ani" }, h);
  const bab4 = (await env.DB.prepare("SELECT id FROM bab WHERE kelas='X' AND nomor=4").first()).id;
  const sesi = await (await api("POST", "/api/guru/sesi", { rombelId: xa, babId: bab4, tingkat: "pemula", jumlahSoal }, h)).json();
  const id = async (n) => (await env.DB.prepare("SELECT id FROM siswa WHERE nama=?").bind(n).first()).id;
  return { h, xa, xb, bab4, sesiId: sesi.id, kode: sesi.kode, budi: await id("Budi"), siti: await id("Siti"), ani: await id("Ani") };
}

export async function masukSiswa(sesiId, siswaId, pin = "1234") {
  const r = await api("POST", "/api/siswa/masuk", { sesiId, siswaId, pin });
  if (r.status !== 200) throw new Error("masuk gagal " + r.status);
  return { authorization: "Bearer " + (await r.json()).token };
}

export async function urutanPeserta(sesiId, siswaId) {
  const r = await env.DB.prepare("SELECT urutan FROM peserta WHERE sesi_id=? AND siswa_id=?").bind(sesiId, siswaId).first();
  return JSON.parse(r.urutan);
}

export async function jawabanSoal(soalId) {
  return env.DB.prepare("SELECT benar, salah1 FROM soal WHERE id=?").bind(soalId).first();
}
