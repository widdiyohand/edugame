// Mencetak kode untuk mcp__Cloudflare__execute: deploy Lari Kata ke Cloudflare Pages (lari-katagame.pages.dev).
// Jalankan `node scripts/deploy-prep.mjs` dulu (butuh dist/deploy/files.json dan worker.js).
// Pakai:
//   node scripts/deploy-pages.mjs proyek --d1 <id> --setup-code <kode>   (sekali, membuat proyek)
//   node scripts/deploy-pages.mjs aset <i> <n>                            (unggah bagian i dari n)
//   node scripts/deploy-pages.mjs aset-hanya </path> [</path> ...]       (unggah berkas tertentu saja)
//   node scripts/deploy-pages.mjs deploy                                  (manifest + _worker.js + _routes.json)
// Hash aset Pages = blake3(base64(isi) + ekstensi) 32 hex pertama, seperti wrangler.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { blake3 } = require("@noble/hashes/blake3");
const { bytesToHex } = require("@noble/hashes/utils");

const PROYEK = "lari-katagame";
const TANGGAL = "2026-12-01";
const RUTE = { version: 1, include: ["/api/*"], exclude: [] };
const J = (v) => JSON.stringify(v);
const gz = (t) => gzipSync(Buffer.from(t, "utf8"), { level: 9 }).toString("base64");
const BUKA = `const buka = async (b) => new Response(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();`;
const [cmd, ...args] = process.argv.slice(2);
const opsi = (n) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : undefined; };

const files = JSON.parse(readFileSync("dist/deploy/files.json", "utf8"));
const ext = (p) => (p.match(/\.([^./]+)$/) || ["", ""])[1].toLowerCase();
const aset = Object.values(files)
  .map((f) => ({
    path: f.path,
    t: f.contentType,
    hash: bytesToHex(blake3(new TextEncoder().encode(f.base64 + ext(f.path)))).slice(0, 32),
    sha: createHash("sha256").update(f.base64).digest("hex").slice(0, 16),
    r: Buffer.from(f.base64, "base64").toString("utf8"),
  }))
  .sort((a, b) => a.path.localeCompare(b.path));
const manifest = Object.fromEntries(aset.map((a) => [a.path, a.hash]));

if (cmd === "proyek") {
  const d1 = opsi("d1"), kode = opsi("setup-code");
  if (!d1 || !kode) throw new Error("perlu --d1 dan --setup-code");
  const konfig = { d1_databases: { DB: { id: d1 } }, env_vars: { SETUP_CODE: { type: "secret_text", value: kode } }, compatibility_date: TANGGAL, compatibility_flags: [] };
  console.log(`async () => {
  const r = await cloudflare.request({ method: "POST", path: \`/accounts/\${accountId}/pages/projects\`, body: { name: ${J(PROYEK)}, production_branch: "main", deployment_configs: { production: ${J(konfig)}, preview: ${J(konfig)} } } });
  return { nama: r.result.name, alamat: r.result.subdomain };
}`);
} else if (cmd === "aset" || cmd === "aset-hanya") {
  const i = Number(args[0]), n = Number(args[1]);
  const pilih = cmd === "aset" ? aset.filter((_, k) => k % n === i) : aset.filter((a) => args.includes(a.path));
  if (cmd === "aset-hanya" && pilih.length !== args.length) throw new Error("ada path yang tidak dikenal: " + args.join(" "));
  const bagian = pilih.map(({ hash, sha, t, r }) => ({ hash, sha, t, r }));
  console.log(`async () => {
  ${BUKA}
  const bagian = JSON.parse(await buka(${J(gz(J(bagian)))}));
  const keB64 = (teks) => {
    const u = new TextEncoder().encode(teks);
    let s = "";
    for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode(...u.subarray(k, k + 8192));
    return btoa(s);
  };
  for (const a of bagian) {
    a.b = keB64(a.r);
    // Cek salinan: sha256 base64 harus sama dengan yang dihitung saat skrip dibuat.
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(a.b));
    const hex = [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
    if (hex !== a.sha) throw new Error("isi tidak cocok untuk " + a.hash);
  }
  const jwt = (await cloudflare.request({ method: "GET", path: \`/accounts/\${accountId}/pages/projects/${PROYEK}/upload-token\` })).result.jwt;
  const auth = { Authorization: \`Bearer \${jwt}\` };
  const hilang = (await cloudflare.request({ method: "POST", path: "/pages/assets/check-missing", headers: auth, body: { hashes: bagian.map((a) => a.hash) } })).result;
  const kirim = bagian.filter((a) => hilang.includes(a.hash));
  if (kirim.length) await cloudflare.request({ method: "POST", path: "/pages/assets/upload", headers: auth, body: kirim.map((a) => ({ key: a.hash, value: a.b, metadata: { contentType: a.t }, base64: true })) });
  await cloudflare.request({ method: "POST", path: "/pages/assets/upsert-hashes", headers: auth, body: { hashes: bagian.map((a) => a.hash) } });
  return { bagian: ${J(cmd === "aset" ? i : args.join(" "))}, berkas: bagian.length, diunggah: kirim.length };
}`);
} else if (cmd === "deploy") {
  const isiWorker = readFileSync("dist/deploy/worker.js", "utf8");
  const sidik = createHash("sha256").update(isiWorker).digest("hex");
  console.log(`async () => {
  ${BUKA}
  const kode = await buka(${J(gz(isiWorker))});
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(kode));
  const hex = [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (hex !== ${J(sidik)}) throw new Error("kode worker tidak cocok dengan sidik");
  const form = new FormData();
  form.append("manifest", ${J(J(manifest))});
  form.append("branch", "main");
  form.append("_worker.js", new Blob([kode], { type: "application/javascript+module" }), "_worker.js");
  form.append("_routes.json", new Blob([${J(J(RUTE))}], { type: "application/json" }), "_routes.json");
  const r = await cloudflare.request({ method: "POST", path: \`/accounts/\${accountId}/pages/projects/${PROYEK}/deployments\`, body: form });
  return { id: r.result.id, url: r.result.url, tahap: r.result.latest_stage && r.result.latest_stage.status };
}`);
} else {
  console.error("perintah: proyek --d1 <id> --setup-code <kode> | aset <i> <n> | deploy");
  process.exit(1);
}
