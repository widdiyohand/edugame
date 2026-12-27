import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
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

/** Diisi di Task 4. */
export async function buatGuruMasuk() {
  throw new Error("belum ada");
}
