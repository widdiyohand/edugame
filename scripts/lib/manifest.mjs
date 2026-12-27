// Manifest aset statis untuk unggahan langsung ke Cloudflare Workers.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, extname, sep } from "node:path";

export const BATAS_BYTE = 61440; // 60 KB per file: tiap kelompok unggahan lewat satu panggilan MCP

const TIPE = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json",
  png: "image/png",
  svg: "image/svg+xml",
};

/** Aturan Cloudflare: sha256(base64(isi) + ekstensi tanpa titik), 32 karakter hex pertama. */
export function assetHash(bytes, ext) {
  return createHash("sha256").update(bytes.toString("base64") + ext).digest("hex").slice(0, 32);
}

function semuaFile(dir) {
  const hasil = [];
  for (const nama of readdirSync(dir)) {
    if (nama.startsWith(".")) continue;
    const jalur = join(dir, nama);
    if (statSync(jalur).isDirectory()) hasil.push(...semuaFile(jalur));
    else hasil.push(jalur);
  }
  return hasil;
}

export function buildManifest(dir) {
  const manifest = {};
  const files = {};
  for (const jalur of semuaFile(dir).sort()) {
    const bytes = readFileSync(jalur);
    const rel = "/" + relative(dir, jalur).split(sep).join("/");
    if (bytes.length > BATAS_BYTE) throw new Error(`${rel} melebihi 60 KB`);
    const ext = extname(jalur).slice(1).toLowerCase();
    const hash = assetHash(bytes, ext);
    manifest[rel] = { hash, size: bytes.length };
    files[hash] = { path: rel, contentType: TIPE[ext] || "application/octet-stream", base64: bytes.toString("base64") };
  }
  return { manifest, files };
}
