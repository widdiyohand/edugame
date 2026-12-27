import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assetHash, buildManifest } from "../../scripts/lib/manifest.mjs";

it("hash sesuai aturan Cloudflare", () => {
  const want = createHash("sha256").update("aGFsbw==" + "html").digest("hex").slice(0, 32);
  expect(assetHash(Buffer.from("halo"), "html")).toBe(want);
});

it("manifest berawalan / dan punya tipe konten", () => {
  const d = mkdtempSync(join(tmpdir(), "m"));
  mkdirSync(join(d, "guru"));
  writeFileSync(join(d, "guru", "index.html"), "<p>x</p>");
  const { manifest, files } = buildManifest(d);
  const e = manifest["/guru/index.html"];
  expect(e.size).toBe(8);
  expect(files[e.hash].contentType).toBe("text/html; charset=utf-8");
  expect(files[e.hash].base64).toBe(Buffer.from("<p>x</p>").toString("base64"));
});

it("file > 60 KB ditolak", () => {
  const d = mkdtempSync(join(tmpdir(), "m"));
  writeFileSync(join(d, "besar.js"), "x".repeat(61441));
  expect(() => buildManifest(d)).toThrow("melebihi 60 KB");
});
