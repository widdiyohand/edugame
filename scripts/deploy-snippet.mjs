// Mencetak kode untuk alat mcp__Cloudflare__execute (satu panggilan per perintah).
// Pakai:
//   node scripts/deploy-snippet.mjs session
//   node scripts/deploy-snippet.mjs bucket <i>            (butuh dist/deploy/session.json = {jwt, buckets})
//   node scripts/deploy-snippet.mjs script --d1 <id> --jwt <completionJwt> [--setup-code <kode>]
//   node scripts/deploy-snippet.mjs d1 <dbId>
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

const NAMA = "lari-kata";
const TANGGAL = "2026-12-01";
const KONFIG_ASET = { html_handling: "auto-trailing-slash", not_found_handling: "none", run_worker_first: ["/api/*"] };

const [cmd, ...args] = process.argv.slice(2);
const opsi = (nama) => {
  const i = args.indexOf("--" + nama);
  return i >= 0 ? args[i + 1] : undefined;
};
const baca = (p) => readFileSync(p, "utf8");
const J = (v) => JSON.stringify(v);
// Isi besar dikirim sebagai gzip+base64 supaya teks yang ditempel ke execute jauh lebih pendek.
const gz = (teks) => gzipSync(Buffer.from(teks, "utf8"), { level: 9 }).toString("base64");
const BUKA = `const buka = async (b) => new Response(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();`;

if (cmd === "session") {
  const manifest = JSON.parse(baca("dist/deploy/manifest.json"));
  console.log(`async () => {
  const r = await cloudflare.request({ method: "POST", path: \`/accounts/\${accountId}/workers/scripts/${NAMA}/assets-upload-session\`, body: { manifest: ${J(manifest)} } });
  return r.result;
}`);
} else if (cmd === "bucket") {
  const i = Number(args[0]);
  const sesi = JSON.parse(baca("dist/deploy/session.json"));
  const files = JSON.parse(baca("dist/deploy/files.json"));
  const ext = (p) => (p.match(/\.([^./]+)$/) || ["", ""])[1].toLowerCase();
    // Kirim teks mentahnya (gzip jauh lebih kecil daripada base64); base64 dibuat ulang di sandbox lalu dicek hash-nya.
  const isi = Object.fromEntries(sesi.buckets[i].map((h) => [h, { t: files[h].contentType, e: ext(files[h].path), r: Buffer.from(files[h].base64, "base64").toString("utf8") }]));
  console.log(`async () => {
  ${BUKA}
  const jwt = ${J(sesi.jwt)};
  const isi = JSON.parse(await buka(${J(gz(J(isi)))}));
  const form = new FormData();
  const keB64 = (teks) => {
    const u = new TextEncoder().encode(teks);
    let s = "";
    for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode(...u.subarray(k, k + 8192));
    return btoa(s);
  };
  for (const [hash, f] of Object.entries(isi)) {
    f.b = keB64(f.r);
    // Cek salinan: hash harus cocok dengan isi, supaya salah ketik ketahuan sebelum diunggah.
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(f.b + f.e));
    const hex = [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
    if (hex !== hash) throw new Error("isi tidak cocok dengan hash " + hash);
    form.append(hash, new Blob([f.b], { type: f.t }), hash);
  }
  const r = await cloudflare.request({ method: "POST", path: \`/accounts/\${accountId}/workers/assets/upload\`, query: { base64: true }, headers: { Authorization: \`Bearer \${jwt}\` }, body: form });
  return { bucket: ${i}, jwt: r.result && r.result.jwt ? r.result.jwt : null };
}`);
} else if (cmd === "semua") {
  // Semua bucket dalam satu panggilan execute (untuk deploy kecil). Bucket tetap dikirim satu per satu, berurutan.
  const sesi = JSON.parse(baca("dist/deploy/session.json"));
  const files = JSON.parse(baca("dist/deploy/files.json"));
  const ext = (p) => (p.match(/\.([^./]+)$/) || ["", ""])[1].toLowerCase();
  const isi = sesi.buckets.map((b) => Object.fromEntries(b.map((h) => [h, { t: files[h].contentType, e: ext(files[h].path), r: Buffer.from(files[h].base64, "base64").toString("utf8") }])));
  console.log(`async () => {
  ${BUKA}
  const jwt = ${J(sesi.jwt)};
  const semua = JSON.parse(await buka(${J(gz(J(isi)))}));
  const keB64 = (teks) => {
    const u = new TextEncoder().encode(teks);
    let s = "";
    for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode(...u.subarray(k, k + 8192));
    return btoa(s);
  };
  let akhir = null;
  for (const isi of semua) {
    const form = new FormData();
    for (const [hash, f] of Object.entries(isi)) {
      f.b = keB64(f.r);
      const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(f.b + f.e));
      const hex = [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
      if (hex !== hash) throw new Error("isi tidak cocok dengan hash " + hash);
      form.append(hash, new Blob([f.b], { type: f.t }), hash);
    }
    const r = await cloudflare.request({ method: "POST", path: \`/accounts/\${accountId}/workers/assets/upload\`, query: { base64: true }, headers: { Authorization: \`Bearer \${jwt}\` }, body: form });
    if (r.result && r.result.jwt) akhir = r.result.jwt;
  }
  return { bucket: semua.length, jwt: akhir };
}`);
} else if (cmd === "script") {
  const d1 = opsi("d1"), jwt = opsi("jwt"), kode = opsi("setup-code");
  if (!d1 || !jwt) throw new Error("perlu --d1 dan --jwt");
  const bindings = [{ type: "assets", name: "ASSETS" }, { type: "d1", name: "DB", id: d1 }];
  const metadata = { main_module: "worker.js", compatibility_date: TANGGAL, bindings, assets: { jwt, config: KONFIG_ASET } };
  if (kode) bindings.push({ type: "secret_text", name: "SETUP_CODE", text: kode });
  else metadata.keep_bindings = ["secret_text"];
  const isiWorker = baca("dist/deploy/worker.js");
  const sidik = createHash("sha256").update(isiWorker).digest("hex");
  console.log(`async () => {
  ${BUKA}
  const metadata = ${J(metadata)};
  const kode = await buka(${J(gz(isiWorker))});
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(kode));
  const hex = [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (hex !== ${J(sidik)}) throw new Error("kode worker tidak cocok dengan sidik");
  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("worker.js", new Blob([kode], { type: "application/javascript+module" }), "worker.js");
  const r = await cloudflare.request({ method: "PUT", path: \`/accounts/\${accountId}/workers/scripts/${NAMA}\`, body: form });
  return { id: r.result.id, etag: r.result.etag, modified_on: r.result.modified_on };
}`);
} else if (cmd === "d1") {
  const db = args[0];
  if (!db) throw new Error("perlu id database");
  const migrasi = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort().map((f) => [f, baca("migrations/" + f)]);
  const seed = existsSync("dist/seed.sql") ? baca("dist/seed.sql") : null;
  console.log(`async () => {
  const q = (sql, params) => cloudflare.request({ method: "POST", path: \`/accounts/\${accountId}/d1/database/${db}/query\`, body: params ? { sql, params } : { sql } });
  await q("CREATE TABLE IF NOT EXISTS _migrasi (nama TEXT PRIMARY KEY)");
  const sudah = new Set(((await q("SELECT nama FROM _migrasi")).result[0].results || []).map((r) => r.nama));
  ${BUKA}
  const migrasi = JSON.parse(await buka(${J(gz(J(migrasi)))}));
  const dijalankan = [];
  for (const [nama, sql] of migrasi) {
    if (sudah.has(nama)) continue;
    await q(sql);
    await q("INSERT INTO _migrasi (nama) VALUES (?)", [nama]);
    dijalankan.push(nama);
  }
  // Seed awal hanya sekali: setelah itu bank soal milik guru (bisa diubah/dihapus di tab Soal).
  // Database yang sudah berisi bab sebelum penanda ini ada dianggap sudah di-seed.
  let seedJalan = false;
  if (!sudah.has("seed-awal")) {
    const adaBab = (await q("SELECT count(*) AS n FROM bab")).result[0].results[0].n > 0;
    const seed = ${seed ? `await buka(${J(gz(seed))})` : "null"};
    if (seed && !adaBab) { await q(seed); seedJalan = true; }
    if (seed || adaBab) await q("INSERT INTO _migrasi (nama) VALUES (?)", ["seed-awal"]);
  }
  return { dijalankan, seed: seedJalan };
}`);
} else {
  console.error("perintah: session | bucket <i> | script --d1 <id> --jwt <jwt> [--setup-code <kode>] | d1 <dbId>");
  process.exit(1);
}
