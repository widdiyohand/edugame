// Langkah D1 deploy: seed awal hanya sekali, supaya suntingan guru di bank soal tidak tertimpa.
import { describe, it, expect, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

let snippet;
beforeAll(() => {
  if (!existsSync("dist/seed.sql")) execFileSync("node", ["scripts/seed-sql.mjs"]);
  snippet = execFileSync("node", ["scripts/deploy-snippet.mjs", "d1", "db-uji"], { encoding: "utf8" });
});

/** Jalankan snippet dengan cloudflare.request tiruan. `migrasi` = nama di _migrasi, `jumlahBab` = isi tabel bab. */
async function jalankan({ migrasi = [], jumlahBab = 0 } = {}) {
  const sql = [];
  const sudah = new Set(migrasi);
  const cloudflare = {
    async request({ body }) {
      sql.push(body.sql);
      if (/^SELECT nama FROM _migrasi/.test(body.sql)) return { result: [{ results: [...sudah].map((nama) => ({ nama })) }] };
      if (/FROM bab/.test(body.sql) && /count/i.test(body.sql)) return { result: [{ results: [{ n: jumlahBab }] }] };
      if (/^INSERT INTO _migrasi/.test(body.sql)) sudah.add(body.params ? body.params[0] : body.sql.match(/'([^']+)'/)[1]);
      return { result: [{ results: [] }] };
    },
  };
  const fn = new Function("cloudflare", "accountId", "return (" + snippet + ")")(cloudflare, "akun");
  const hasil = await fn();
  return { hasil, sql, sudah, seedJalan: sql.some((s) => s.includes("INSERT OR IGNORE INTO soal")) };
}

describe("snippet d1", () => {
  it("database baru: migrasi + seed, lalu ditandai seed-awal", async () => {
    const r = await jalankan();
    expect(r.seedJalan).toBe(true);
    expect(r.sudah.has("seed-awal")).toBe(true);
  });

  it("seed-awal sudah tercatat: seed tidak dijalankan lagi", async () => {
    const r = await jalankan({ migrasi: ["0001_awal.sql", "0002_nama_siswa_nocase.sql", "seed-awal"], jumlahBab: 6 });
    expect(r.seedJalan).toBe(false);
    expect(r.hasil.seed).toBe(false);
  });

  it("database lama yang sudah berisi bab (sebelum ada penanda): seed dilewati dan penanda ditulis", async () => {
    const r = await jalankan({ migrasi: ["0001_awal.sql", "0002_nama_siswa_nocase.sql"], jumlahBab: 6 });
    expect(r.seedJalan).toBe(false);
    expect(r.sudah.has("seed-awal")).toBe(true);
  });
});
