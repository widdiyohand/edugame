// Menyiapkan bahan deploy: bundel worker, manifest aset, dan seed SQL.
// Pakai: node scripts/deploy-prep.mjs
import { build } from "esbuild";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { buildManifest } from "./lib/manifest.mjs";

mkdirSync("dist/deploy", { recursive: true });

await build({
  entryPoints: ["src/worker/index.js"],
  bundle: true,
  format: "esm",
  platform: "neutral",
  mainFields: ["module", "main"],
  conditions: ["workerd", "worker", "import"],
  minify: true, // hanya artefak deploy; supaya muat di satu panggilan MCP
  outfile: "dist/deploy/worker.js",
});

const { manifest, files } = buildManifest("public");
writeFileSync("dist/deploy/manifest.json", JSON.stringify(manifest, null, 2));
writeFileSync("dist/deploy/files.json", JSON.stringify(files));

if (existsSync("scripts/seed-sql.mjs")) execFileSync("node", ["scripts/seed-sql.mjs"], { stdio: "inherit" });

console.log(`Siap: ${Object.keys(manifest).length} aset, worker di dist/deploy/worker.js`);
