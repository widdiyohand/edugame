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
