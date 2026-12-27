import { it, expect, beforeEach } from "vitest";
import { env, siapkanDb } from "./helpers.js";

beforeEach(() => siapkanDb());

it("bab IV kelas X punya ≥30 soal", async () => {
  const r = await env.DB.prepare("SELECT count(*) n FROM soal JOIN bab ON bab.id=soal.bab_id WHERE bab.kelas='X' AND bab.nomor=4").first();
  expect(r.n).toBeGreaterThanOrEqual(30);
});

it("seed bisa dijalankan dua kali tanpa dobel", async () => {
  await siapkanDb();
  expect((await env.DB.prepare("SELECT count(*) n FROM bab").first()).n).toBe(6);
  const n1 = (await env.DB.prepare("SELECT count(*) n FROM soal").first()).n;
  await siapkanDb();
  expect((await env.DB.prepare("SELECT count(*) n FROM soal").first()).n).toBe(n1);
});

it("baris baru di soal tersimpan utuh", async () => {
  const r = await env.DB.prepare("SELECT teks FROM soal WHERE teks LIKE '%Rp40.000%'").first();
  expect(r.teks).toContain("\nKalimat ini");
});

it("dua sesi aktif tidak boleh berkode sama", async () => {
  await env.DB.exec("INSERT INTO rombel (id,nama,kelas,dibuat_at) VALUES (1,'X A','X',0)");
  const ins = "INSERT INTO sesi (kode,rombel_id,bab_id,tingkat,jumlah_soal,status,dibuka_at) VALUES ('1234',1,1,'pemula',10,'lobi',0)";
  await env.DB.exec(ins);
  await expect(env.DB.exec(ins)).rejects.toThrow();
});
