# Lari Kata — Tahap 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the classroom-ready first stage of Lari Kata: a 3D lane-runner quiz that students play on their own phones in a session the teacher opens, with PIN login, a live projector leaderboard, class-list paste, and 30 starter questions for Kelas X Bab IV Negosiasi, deployed to the teacher's Cloudflare account.

**Architecture:** One Cloudflare Worker (Hono router) serves a JSON API under `/api/*` and static pages from `public/` (student `/`, teacher `/guru/`, projector `/layar/`, network test `/tes/`, visual demo `/demo/`). Data lives in D1. The game is plain ES modules: a pure, unit-tested lane logic (`logika.js`) drives a thin Three.js renderer. The server judges answers and computes points. Clients poll every 2 s. Deployment goes through the Cloudflare MCP `execute` tool, using snippets that the repo's scripts generate, because there is no API token in this workspace.

**Tech Stack:** Cloudflare Workers + static assets + D1, Hono ^4, Wrangler 4 (local dev only), Vitest 4 + `@cloudflare/vitest-pool-workers` 0.23 (worker tests), Vitest node environment (unit tests), esbuild (worker bundle for deploy), Three.js 0.160.0 ES module from CDN, Playwright (Python, preinstalled) + `/usr/bin/google-chrome` for end-to-end checks.

**Spec:** `docs/superpowers/specs/2026-12-27-lari-kata-design.md`. Stage 1 = spec §6 "Tahap 1". Read the spec before starting. Its §5 is the source of truth for behaviour.

## Global Constraints

- Every user-facing string is in Bahasa Indonesia, in the friendly register used in the spike (`/home/claude/lari-kata-spike/index.html`).
- Worker name `lari-kata`. D1 database name `lari-kata`, binding `DB`. Assets binding `ASSETS`. `compatibility_date` `"2026-12-01"`. Assets config: `html_handling: "auto-trailing-slash"`, `not_found_handling: "none"`, `run_worker_first: ["/api/*"]`.
- Cloudflare free plan only. No paid products, no Durable Objects, no KV in stage 1.
- Three.js `0.160.0` ES module, loaded in this order: `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js`, `https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.module.min.js`, `https://unpkg.com/three@0.160.0/build/three.module.min.js`.
- Font: Google Fonts "Baloo 2" (500/700/800) with `system-ui, sans-serif` fallback. Nothing else loads from outside the Worker.
- Every file in `public/` is ≤ 60 KB, because each deploy bucket travels inside one MCP call. The deploy prep script enforces this.
- Exactly 3 answer options per question. Correct answer and distractors ≤ 16 characters each, and the 3 options are distinct. Question text ≤ 160 characters (a line break counts as 1).
- Session code = 4 digits. Student PIN = 4 digits. 5 wrong PINs lock the student for 5 minutes.
- Points: a correct answer earns `100 + 20 × (streak before this answer)`, a wrong one earns 0. Each coin is worth 10 points. At most 15 coins count per question. Total = answer points + coins × 10.
- Hearts start at 3. A wrong answer costs 1 heart. At 0 hearts the run ends.
- Speed levels, in world units per second: `pemula` start 6, max 7.5, +0.15 per answered question; `menengah` 8.5, 11, +0.25; `mahir` 11, 15, +0.4. Gates spawn 90 units ahead, so reading time = 90 ÷ speed.
- Clients poll every 2000 ms (student lobby, teacher session panel, projector).
- Any text that comes from data (names, questions, answers, errors) is set with `textContent`, never `innerHTML`.
- Low-end Android first: `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`, no shadows, Lambert/Basic materials only.
- Commit after every task. Use the author `Claude <noreply@anthropic.com>`. Never commit `.dev.vars` or `dist/`.

## Review Focus

1. **The signal drops in the middle of a run.** The answer is queued and resent, the student is never charged twice, and points never double. Tests: Task 7 `jawab yang dikirim ulang tidak menggandakan poin`, Task 10 `antrean mengirim ulang setelah sinyal kembali`.
2. **The teacher pastes straight from Excel.** That paste can contain CRLF line ends, blank lines, a tab-separated "No / Nama" table, a header row, "1. Budi" numbering, stray spaces and duplicates. Only clean, unique names may come through. Test: Task 5 `uraiDaftarNama` cases.
3. **The teacher closes the session while students are still running.** Points earned so far stay on the board, and each phone switches to its summary instead of erroring. Tests: Task 7 `sesi ditutup di tengah lari`, Task 13 end-to-end.
4. **A phone dies or reloads mid-run.** The student logs back in and continues from the next unanswered question, with the hearts and points the server holds. Test: Task 7 `lanjut setelah muat ulang`.
5. **A student name contains `<`, `'` or `&`.** It shows up literally on every page and injects no markup. Test: Task 13 end-to-end name check.

---

## File Structure

```
package.json, wrangler.jsonc, vitest.config.js (workers pool), vitest.unit.config.js (node)
.gitignore, .dev.vars.example
migrations/0001_awal.sql                schema (Task 3)
seed/bab-kelas-x.json                   six Kelas X chapters (Task 3)
seed/soal-x-bab4.json                   30+ Bab IV questions (Task 3)
scripts/seed-sql.mjs                    seed JSON → dist/seed.sql (Task 3)
scripts/lib/seed.mjs                    seedStatements(), validasiSoal() (Task 3)
scripts/lib/manifest.mjs                assetHash(), buildManifest() (Task 2)
scripts/deploy-prep.mjs                 bundle worker + manifest + blobs (Task 2)
scripts/deploy-snippet.mjs              prints code for MCP execute calls (Task 2)
docs/deploy.md                          deploy runbook (Task 2)
src/worker/index.js                     Hono app, route mounting, assets fallthrough
src/worker/http.js                      fail(), ip(), now()
src/worker/crypto.js                    hashRahasia(), cocokRahasia(), tokenAcak()
src/worker/batas.js                     rate limiting on table `batas`
src/worker/guru-auth.js                 setup/login/logout/status + wajibGuru middleware
src/worker/tempel-nama.js               uraiDaftarNama()
src/worker/rombel.js                    rombel & siswa management routes
src/worker/kode.js                      buatKodeUnik(), tutupSesiBasi()
src/worker/papan.js                     hitungPapan()
src/worker/sesi-guru.js                 bab list, open/start/close session, detail, board
src/worker/sesi-siswa.js                cek, masuk, gabung, status
src/worker/main.js                      paket, jawab, ringkasan
public/js/shared/aturan.js              game constants, poinJawaban(), batasiKoin(), kecepatan()
public/js/three-loader.js               THREE_URLS, loadThree()
public/js/api.js                        student API client + offline answer queue
public/js/siswa.js                      student screens
public/js/guru.js, public/js/layar.js, public/js/tes.js, public/js/demo.js
public/js/game/logika.js                pure lane logic (no Three.js)
public/js/game/dunia.js                 market scene
public/js/game/pemain.js                student character
public/js/game/gerbang.js               gate meshes + answer panels
public/js/game/tampilan.js              entity→mesh sync, camera, particles, render loop
public/js/game/kontrol.js               swipe/tap/keys
public/js/game/hud.js                   hearts, score, question card, chips, toast
public/js/game/permainan.js             mulaiPermainan() orchestrator
public/index.html, public/guru/index.html, public/layar/index.html, public/tes/index.html, public/demo/index.html
public/css/app.css, public/css/permainan.css, public/css/guru.css, public/css/layar.css
tests/worker/*.test.js (workers pool), tests/worker/helpers.js
tests/unit/*.test.js (node)
tests/e2e/alur.py
```

Spike reference for look and feel (colours, Baloo 2, market stalls, signs, red-and-white bunting, uniformed student with blue backpack, panel textures, toasts): `/home/claude/lari-kata-spike/index.html`. Port the visuals from it. Do not copy its structure.

---

### Task 1: Scaffold, ping, three.js loader, network test page

**Files:**
- Create: `package.json`, `wrangler.jsonc`, `vitest.config.js`, `vitest.unit.config.js`, `.gitignore`, `.dev.vars.example`, `src/worker/index.js`, `src/worker/http.js`, `public/js/three-loader.js`, `public/tes/index.html`, `public/js/tes.js`, `public/css/app.css`
- Test: `tests/worker/ping.test.js`, `tests/unit/three-loader.test.js`

**Interfaces:**
- Produces: `export default app` (Hono) from `src/worker/index.js`, where unmatched non-API paths fall through to `c.env.ASSETS.fetch(c.req.raw)`. `GET /api/ping` → `{ ok: true, waktu: number }`.
- Produces (`http.js`): `fail(c, status: number, pesan: string, extra?: object) → Response` (JSON `{ error: pesan, ...extra }`), `ip(c) → string` (from `CF-Connecting-IP`, default `"lokal"`), `now() → number` (`Date.now()`).
- Produces (`three-loader.js`): `export const THREE_URLS: string[]` (the 3 URLs from Global Constraints, in order) and `export async function loadThree({ urls = THREE_URLS, importer = (u) => import(u), timeoutMs = 8000 } = {}) → Promise<{ THREE, url }>`. It tries each URL in turn, treats a timeout as a failure, and throws `Error("Gagal memuat 3D")` when all fail.
- npm scripts: `"test:worker": "vitest run --config vitest.config.js"`, `"test:unit": "vitest run --config vitest.unit.config.js"`, `"test": "npm run test:unit && npm run test:worker"`, `"dev": "wrangler dev --port 8787"`.

- [ ] **Step 1: Install.** Run `npm init -y`, then `npm i hono@^4`, then `npm i -D wrangler@4 vitest@^4.1 @cloudflare/vitest-pool-workers@^0.23 esbuild three@0.160.0`. `three` is for end-to-end routing only. Pages always load it from the CDN. Expected: install succeeds and `npx wrangler --version` prints `4.x`.
- [ ] **Step 2: Config.** `wrangler.jsonc` holds the name, `main: "src/worker/index.js"`, the compatibility date, `assets: { directory: "./public", binding: "ASSETS", html_handling: "auto-trailing-slash", not_found_handling: "none", run_worker_first: ["/api/*"] }`, and `d1_databases: [{ binding: "DB", database_name: "lari-kata", database_id: "lokal", migrations_dir: "migrations" }]`. `vitest.config.js` uses `cloudflareTest`/`defineWorkersConfig` from the pool (follow the 0.23 README) with `wrangler: { configPath: "./wrangler.jsonc" }`, miniflare `bindings: { SETUP_CODE: "uji-123", TEST_MIGRATIONS: await readD1Migrations("migrations") }`, and `include: ["tests/worker/**/*.test.js"]`. `vitest.unit.config.js` uses `environment: "node"` and `include: ["tests/unit/**/*.test.js"]`. `.gitignore` covers `node_modules/`, `dist/`, `.dev.vars`, `.wrangler/`. `.dev.vars.example` holds `SETUP_CODE=uji-123`. Create an empty `migrations/` folder with a `.gitkeep`.
- [ ] **Step 3: Write failing tests.**

```js
// tests/worker/ping.test.js
import { SELF } from "cloudflare:test";
it("ping menjawab ok", async () => {
  const r = await SELF.fetch("https://x/api/ping");
  expect(r.status).toBe(200);
  const b = await r.json();
  expect(b.ok).toBe(true);
  expect(typeof b.waktu).toBe("number");
});
it("jalur api yang tidak ada → 404 JSON", async () => {
  const r = await SELF.fetch("https://x/api/tidak-ada");
  expect(r.status).toBe(404);
  expect((await r.json()).error).toBeTruthy();
});
```
```js
// tests/unit/three-loader.test.js
import { loadThree, THREE_URLS } from "../../public/js/three-loader.js";
it("urutan CDN sesuai", () => expect(THREE_URLS[0]).toContain("jsdelivr"));
it("pindah ke CDN berikutnya kalau gagal", async () => {
  const importer = (u) => (u === "b" ? Promise.resolve({ ok: 1 }) : Promise.reject(new Error("x")));
  const r = await loadThree({ urls: ["a", "b"], importer });
  expect(r.url).toBe("b");
});
it("timeout dihitung gagal", async () => {
  const importer = (u) => (u === "a" ? new Promise(() => {}) : Promise.resolve({}));
  expect((await loadThree({ urls: ["a", "b"], importer, timeoutMs: 20 })).url).toBe("b");
});
it("semua gagal → error Indonesia", async () => {
  await expect(loadThree({ urls: ["a"], importer: () => Promise.reject(1) })).rejects.toThrow("Gagal memuat 3D");
});
```
- [ ] **Step 4: Run `npm test`.** Expected: FAIL, with modules not found.
- [ ] **Step 5: Implement** `index.js` (mount `/api/ping`, a JSON 404 for any other `/api/*`, assets fallthrough), `http.js`, and `three-loader.js`.
- [ ] **Step 6: Build the network test page** `public/tes/index.html` + `public/js/tes.js`. Title "Tes jaringan Lari Kata". The page shows four rows, each ending "✔ bisa" or "✘ diblokir", plus one summary line the teacher can screenshot:
  1. "Alamat ini bisa dibuka" (always ✔ once the page renders).
  2. "Server Lari Kata": result of `fetch("/api/ping")`.
  3. One row per CDN in `THREE_URLS`: `loadThree({ urls: [u] })`.
  4. "Huruf Baloo 2": `document.fonts.load('800 20px "Baloo 2"')` resolves with a non-empty FontFace list within 5 s.

  Add the line "Buka halaman ini lewat Wi-Fi sekolah dan lewat data seluler, lalu kirim tangkapan layarnya." Style it with `public/css/app.css`, which holds the shared tokens: `--org:#ff7a1a; --acc:#1d4ed8; --yel:#ffd23f`, Baloo 2, warm `#ffd9a0` background.
- [ ] **Step 7: Run `npm test`.** Expected: PASS (6 tests). Then run `npx wrangler dev --port 8787` in the background, `curl -s localhost:8787/api/ping` (expect `{"ok":true`) and `curl -s localhost:8787/tes/ | grep "Tes jaringan"`. Stop wrangler.
- [ ] **Step 8: Commit** `feat: kerangka worker, ping, pemuat three.js, halaman tes jaringan`.

### Task 2: Deploy tooling and first deploy

**Files:**
- Create: `scripts/lib/manifest.mjs`, `scripts/deploy-prep.mjs`, `scripts/deploy-snippet.mjs`, `docs/deploy.md`
- Test: `tests/unit/manifest.test.js`

**Interfaces:**
- Produces: `assetHash(bytes: Buffer, ext: string) → string`, equal to `sha256(bytes.toString("base64") + ext).hex.slice(0, 32)` where `ext` has no leading dot (Cloudflare Direct Upload rule).
- Produces: `buildManifest(dir: string) → { manifest: Record<"/path", { hash, size }>, files: Record<hash, { path, contentType, base64 }> }`. It throws `Error("<path> melebihi 60 KB")` for any file over 61440 bytes. The content type comes from the extension: html `text/html; charset=utf-8`, js `text/javascript; charset=utf-8`, css `text/css; charset=utf-8`, json `application/json`, png `image/png`, svg `image/svg+xml`, otherwise `application/octet-stream`.
- `deploy-prep.mjs` writes `dist/deploy/worker.js` (esbuild: bundle `src/worker/index.js`, `format: "esm"`, `platform: "neutral"`, `mainFields: ["module","main"]`, minify off) and `dist/deploy/manifest.json` + `dist/deploy/files.json`, and runs `scripts/seed-sql.mjs` once that script exists (Task 3).
- `deploy-snippet.mjs <cmd>` prints one async arrow function for `mcp__Cloudflare__execute` to stdout:
  - `session`: POST `/accounts/${accountId}/workers/scripts/lari-kata/assets-upload-session` with `{ manifest }`. Returns `{ jwt, buckets }`.
  - `bucket <i> --jwt <uploadJwt> --buckets <path-to-saved-session.json>`: POST `/accounts/${accountId}/workers/assets/upload` with `query: { base64: true }`, header `Authorization: Bearer <jwt>`, a FormData whose fields are named by hash with value `new Blob([base64], { type: contentType })`. Returns the envelope, whose `result.jwt` on the final bucket is the completion JWT.
  - `script --d1 <id> --jwt <completionJwt> [--setup-code <code>]`: multipart PUT `/accounts/${accountId}/workers/scripts/lari-kata`. Metadata: `{ main_module: "worker.js", compatibility_date: "2026-12-01", bindings: [{ type: "assets", name: "ASSETS" }, { type: "d1", name: "DB", id }, (setup code given) { type: "secret_text", name: "SETUP_CODE", text }], assets: { jwt, config: { html_handling: "auto-trailing-slash", not_found_handling: "none", run_worker_first: ["/api/*"] } } }`. Without `--setup-code` it adds `keep_bindings: ["secret_text"]`.
  - `d1 <dbId>`: ensures table `_migrasi(nama TEXT PRIMARY KEY)`, runs every `migrations/*.sql` not yet listed (in name order) via POST `/accounts/${accountId}/d1/database/${dbId}/query` with `{ sql }`, records each one, then runs `dist/seed.sql`, which is idempotent.

- [ ] **Step 1: Write the failing test.**

```js
// tests/unit/manifest.test.js
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path"; import { tmpdir } from "node:os";
import { assetHash, buildManifest } from "../../scripts/lib/manifest.mjs";
it("hash sesuai aturan Cloudflare", () => {
  const want = createHash("sha256").update("aGFsbw==" + "html").digest("hex").slice(0, 32);
  expect(assetHash(Buffer.from("halo"), "html")).toBe(want);
});
it("manifest berawalan / dan punya tipe konten", () => {
  const d = mkdtempSync(join(tmpdir(), "m")); mkdirSync(join(d, "guru"));
  writeFileSync(join(d, "guru", "index.html"), "<p>x</p>");
  const { manifest, files } = buildManifest(d);
  const e = manifest["/guru/index.html"];
  expect(e.size).toBe(8);
  expect(files[e.hash].contentType).toBe("text/html; charset=utf-8");
});
it("file > 60 KB ditolak", () => {
  const d = mkdtempSync(join(tmpdir(), "m")); writeFileSync(join(d, "besar.js"), "x".repeat(61441));
  expect(() => buildManifest(d)).toThrow("melebihi 60 KB");
});
```
- [ ] **Step 2: Run `npm run test:unit`.** Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `manifest.mjs`, `deploy-prep.mjs` and `deploy-snippet.mjs` as specified.
- [ ] **Step 4: Run `npm run test:unit`.** Expected: PASS.
- [ ] **Step 5: Write `docs/deploy.md`,** the exact runbook an agent follows:
  1. `node scripts/deploy-prep.mjs`.
  2. Find or create the D1 database: `GET /accounts/{id}/d1/database?name=lari-kata`, otherwise `POST /accounts/{id}/d1/database {"name":"lari-kata"}`. Record its uuid in `dist/deploy/d1-id.txt`.
  3. Run the `d1` snippet.
  4. Run the `session` snippet and save the result to `dist/deploy/session.json`.
  5. Run one `bucket` snippet per bucket, in its own `execute` call. If `buckets` is empty, the upload JWT is the completion JWT.
  6. Run the `script` snippet. On the first deploy only, pass `--setup-code` with a fresh value made by `node -e "console.log(require('crypto').randomInt(100000,999999))"`. Save it to `dist/deploy/setup-code.txt` (gitignored). The teacher receives it.
  7. `POST /accounts/{id}/workers/scripts/lari-kata/subdomain {"enabled":true,"previews_enabled":false}`.
  8. `GET /accounts/{id}/workers/subdomain`. If none exists, `PUT` subdomain `larikata` (or `larikata-<4 digits>` if taken), then tell the teacher. The URL is `https://lari-kata.<subdomain>.workers.dev`.
  9. Verify with the cloud browser (the sandbox cannot reach workers.dev): open `/api/ping` and `/tes/`.
- [ ] **Step 6: First deploy.** Follow the runbook with the stage-so-far code (ping + test page; no migrations yet, so the `d1` step only creates `_migrasi`). Expected: `/api/ping` shows `{"ok":true,...}` in the cloud browser, and `/tes/` renders with the Server row "✔ bisa".
- [ ] **Step 7: Send the teacher the `/tes/` link** (SendUserMessage, Indonesian). Ask for screenshots on mobile data now and on school Wi-Fi on the first school day. Do not wait for the reply. Continue with Task 3. If a reply later shows all CDNs blocked but the server reachable, stop and raise the spec's fallback (serve Three.js from the Worker) before Task 13.
- [ ] **Step 8: Commit** `feat: alat deploy lewat Cloudflare MCP + deploy pertama`.

### Task 3: Schema, seed tooling, 30 Bab IV questions

**Files:**
- Create: `migrations/0001_awal.sql`, `seed/bab-kelas-x.json`, `seed/soal-x-bab4.json`, `scripts/lib/seed.mjs`, `scripts/seed-sql.mjs`, `tests/worker/helpers.js`
- Test: `tests/unit/soal.test.js`, `tests/worker/skema.test.js`

**Interfaces:**
- Schema (`0001_awal.sql`). Column names are fixed. Later tasks query them.

```sql
CREATE TABLE guru (id INTEGER PRIMARY KEY CHECK (id = 1), hash TEXT NOT NULL, salt TEXT NOT NULL, dibuat_at INTEGER NOT NULL);
CREATE TABLE guru_login (token TEXT PRIMARY KEY, kedaluwarsa INTEGER NOT NULL);
CREATE TABLE batas (kunci TEXT PRIMARY KEY, jumlah INTEGER NOT NULL, reset_at INTEGER NOT NULL);
CREATE TABLE rombel (id INTEGER PRIMARY KEY, nama TEXT NOT NULL UNIQUE, kelas TEXT NOT NULL CHECK (kelas IN ('X','XI','XII')), dibuat_at INTEGER NOT NULL);
CREATE TABLE siswa (id INTEGER PRIMARY KEY, rombel_id INTEGER NOT NULL REFERENCES rombel(id) ON DELETE CASCADE, nama TEXT NOT NULL, pin_hash TEXT, pin_salt TEXT, gagal_pin INTEGER NOT NULL DEFAULT 0, kunci_sampai INTEGER, UNIQUE (rombel_id, nama));
CREATE TABLE siswa_token (token TEXT PRIMARY KEY, siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE, dibuat_at INTEGER NOT NULL);
CREATE TABLE bab (id INTEGER PRIMARY KEY, kelas TEXT NOT NULL, nomor INTEGER NOT NULL, judul TEXT NOT NULL, suasana TEXT NOT NULL DEFAULT 'pasar', UNIQUE (kelas, nomor));
CREATE TABLE soal (id INTEGER PRIMARY KEY, bab_id INTEGER NOT NULL REFERENCES bab(id), teks TEXT NOT NULL, benar TEXT NOT NULL, salah1 TEXT NOT NULL, salah2 TEXT NOT NULL, penjelasan TEXT, tersembunyi INTEGER NOT NULL DEFAULT 0, dibuat_at INTEGER NOT NULL, UNIQUE (bab_id, teks));
CREATE TABLE sesi (id INTEGER PRIMARY KEY, kode TEXT NOT NULL, rombel_id INTEGER NOT NULL REFERENCES rombel(id), bab_id INTEGER NOT NULL REFERENCES bab(id), tingkat TEXT NOT NULL CHECK (tingkat IN ('pemula','menengah','mahir')), jumlah_soal INTEGER NOT NULL, status TEXT NOT NULL CHECK (status IN ('lobi','main','selesai')), dibuka_at INTEGER NOT NULL, dimulai_at INTEGER, ditutup_at INTEGER);
CREATE UNIQUE INDEX sesi_kode_aktif ON sesi(kode) WHERE status != 'selesai';
CREATE TABLE sesi_soal (sesi_id INTEGER NOT NULL REFERENCES sesi(id) ON DELETE CASCADE, soal_id INTEGER NOT NULL REFERENCES soal(id), PRIMARY KEY (sesi_id, soal_id));
CREATE TABLE peserta (id INTEGER PRIMARY KEY, sesi_id INTEGER NOT NULL REFERENCES sesi(id) ON DELETE CASCADE, siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE, urutan TEXT NOT NULL, nyawa INTEGER NOT NULL DEFAULT 3, kombo INTEGER NOT NULL DEFAULT 0, poin_soal INTEGER NOT NULL DEFAULT 0, koin INTEGER NOT NULL DEFAULT 0, benar INTEGER NOT NULL DEFAULT 0, posisi INTEGER NOT NULL DEFAULT 0, selesai INTEGER NOT NULL DEFAULT 0, gabung_at INTEGER NOT NULL, UNIQUE (sesi_id, siswa_id));
CREATE TABLE jawaban (peserta_id INTEGER NOT NULL REFERENCES peserta(id) ON DELETE CASCADE, soal_id INTEGER NOT NULL REFERENCES soal(id), pilihan TEXT NOT NULL, benar INTEGER NOT NULL, poin INTEGER NOT NULL, koin INTEGER NOT NULL, kombo INTEGER NOT NULL, nyawa INTEGER NOT NULL, dijawab_at INTEGER NOT NULL, PRIMARY KEY (peserta_id, soal_id));
```
  `peserta.urutan` is a JSON array of soal ids. `jawaban` stores enough to replay the exact reply for a duplicate send. It also feeds the stage-2 recap.
- Seed formats: `bab-kelas-x.json` = `[{ "kelas":"X", "nomor":1..6, "judul":"Laporan Hasil Observasi"|"Anekdot"|"Hikayat"|"Negosiasi"|"Biografi"|"Puisi", "suasana":"pasar" }]`. `soal-x-bab4.json` = `[{ "teks", "benar", "salah": [a, b], "penjelasan" }]`.
- Produces (`scripts/lib/seed.mjs`): `validasiSoal(s) → string[]` (empty when valid, per the Global Constraints limits) and `seedStatements(babList, { "X-4": soalList }) → string[]`. Each statement is a SQL string using `INSERT OR IGNORE`, with values escaped by doubling `'`, and `dibuat_at` set to a fixed `0` so it is deterministic. Soal rows look up their bab via `(SELECT id FROM bab WHERE kelas='X' AND nomor=4)`.
- Produces (`tests/worker/helpers.js`): `siapkanDb(env) → Promise<void>` (applies `env.TEST_MIGRATIONS` with `applyD1Migrations`, then runs `seedStatements` from the real seed files) and `buatGuruMasuk() → Promise<string>` (cookie header). Task 4 adds `buatGuruMasuk`. Leave a stub that throws "belum ada" until then.

- [ ] **Step 1: Write the questions** in `seed/soal-x-bab4.json`: at least 30, all in correct, standard Indonesian, drawn from the Bab IV material (spec §5.1). Coverage: sentence types (deklaratif/interogatif/imperatif/persuasif, ≥ 8), structure (orientasi/pengajuan/penawaran/persetujuan/penutup, ≥ 10), pronomina and other kebahasaan (≥ 5), elements of negotiation (partisipan, perbedaan kepentingan, tujuan, kesepakatan, ≥ 5). Start from the 10 spike questions. Every `penjelasan` is one sentence that says why the answer is right.
- [ ] **Step 2: Write failing tests.**

```js
// tests/unit/soal.test.js
import soal from "../../seed/soal-x-bab4.json" with { type: "json" };
import { validasiSoal, seedStatements } from "../../scripts/lib/seed.mjs";
it("minimal 30 soal", () => expect(soal.length).toBeGreaterThanOrEqual(30));
it("semua soal valid", () => soal.forEach((s) => expect(validasiSoal(s), s.teks).toEqual([])));
it("validasi menangkap jawaban kembar dan terlalu panjang", () => {
  expect(validasiSoal({ teks: "a", benar: "x", salah: ["x", "y"] })).toContain("pilihan harus berbeda");
  expect(validasiSoal({ teks: "a", benar: "x".repeat(17), salah: ["y", "z"] })).toContain("jawaban maks 16 karakter");
});
it("kutip satu di-escape", () => {
  const [sql] = seedStatements([], { "X-4": [{ teks: "Bu'e?", benar: "a", salah: ["b", "c"], penjelasan: "" }] });
  expect(sql).toContain("Bu''e?");
});
```
```js
// tests/worker/skema.test.js
import { env } from "cloudflare:test"; import { siapkanDb } from "./helpers.js";
beforeEach(() => siapkanDb(env));
it("bab IV kelas X punya ≥30 soal", async () => {
  const r = await env.DB.prepare("SELECT count(*) n FROM soal JOIN bab ON bab.id=soal.bab_id WHERE bab.kelas='X' AND bab.nomor=4").first();
  expect(r.n).toBeGreaterThanOrEqual(30);
});
it("seed bisa dijalankan dua kali tanpa dobel", async () => {
  await siapkanDb(env);
  expect((await env.DB.prepare("SELECT count(*) n FROM bab").first()).n).toBe(6);
});
it("dua sesi aktif tidak boleh berkode sama", async () => {
  await env.DB.exec("INSERT INTO rombel (id,nama,kelas,dibuat_at) VALUES (1,'X A','X',0)");
  const ins = "INSERT INTO sesi (kode,rombel_id,bab_id,tingkat,jumlah_soal,status,dibuka_at) VALUES ('1234',1,1,'pemula',10,'lobi',0)";
  await env.DB.exec(ins);
  await expect(env.DB.exec(ins)).rejects.toThrow();
});
```
- [ ] **Step 3: Run `npm test`.** Expected: FAIL.
- [ ] **Step 4: Implement** the migration, the seed files, `seed.mjs`, `seed-sql.mjs` (writes `dist/seed.sql`), and `siapkanDb`. `siapkanDb` must reset state between tests: the workers pool isolates storage per test by default, so keep that on.
- [ ] **Step 5: Run `npm test`.** Expected: PASS.
- [ ] **Step 6: Make the teacher's review copy.** `node scripts/seed-sql.mjs --tinjau` writes `dist/soal-bab4-untuk-diperiksa.md`: a numbered list with question, ✔ answer, ✘ distractors and explanation. Deliver it to the teacher as a document for review (a Docs artifact if the session lists that type, otherwise the markdown file via SendUserFile), with one line asking them to mark anything to fix. Apply their corrections to the JSON whenever they arrive, before Task 13's production deploy.
- [ ] **Step 7: Commit** `feat: skema D1, seed bab kelas X, 30 soal Bab IV`.

### Task 4: Teacher authentication

**Files:**
- Create: `src/worker/crypto.js`, `src/worker/batas.js`, `src/worker/guru-auth.js`
- Modify: `src/worker/index.js` (mount routes), `tests/worker/helpers.js` (`buatGuruMasuk`)
- Test: `tests/worker/guru-auth.test.js`

**Interfaces:**
- `crypto.js`: `hashRahasia(rahasia: string, iterasi: number, saltHex?: string) → Promise<{ hash: string, salt: string }>` (PBKDF2-SHA256, 32-byte key, 16-byte random salt, hex), `cocokRahasia(rahasia, hash, salt, iterasi) → Promise<boolean>`, `tokenAcak() → string` (32 random bytes, hex). Constants: `ITERASI_GURU = 100000`, `ITERASI_PIN = 20000`.
- `batas.js`: `cekBatas(db, kunci: string, maks: number) → Promise<boolean>` (false once `jumlah ≥ maks` within the window) and `catatGagal(db, kunci: string, jendelaMs: number) → Promise<void>` (upsert, resetting when `reset_at < now`).
- Routes: `GET /api/guru/status → { sudahSetup, masuk }`. `POST /api/guru/setup { kodePenyiapan, password }`: 403 "Kode penyiapan salah" when it differs from `env.SETUP_CODE`, 409 "Halaman guru sudah disiapkan", 400 "Password minimal 8 karakter", 200 `{ ok: true }` + cookie. `POST /api/guru/login { password }`: 401 "Password salah", 429 "Terlalu banyak percobaan, coba lagi 10 menit lagi" after 10 failures per IP per 10 min (key `login:<ip>`), 200 + cookie. `POST /api/guru/logout` deletes the token row and expires the cookie.
- Cookie: `lk_guru=<token>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`. The token row expires after 30 days.
- `wajibGuru`: middleware on `/api/guru/*` except status/setup/login. It answers 401 "Silakan masuk sebagai guru" when the cookie is missing, unknown or expired.

- [ ] **Step 1: Write failing tests,** one `it` each:
  - Before setup, status is `{ sudahSetup: false, masuk: false }`.
  - Setup with `kodePenyiapan: "salah"` → 403.
  - Password `"1234567"` → 400.
  - Valid setup → 200, and `set-cookie` contains `HttpOnly` and `lk_guru=`.
  - A second setup → 409.
  - Wrong login → 401. Right login → 200 + cookie.
  - `GET /api/guru/rombel` without a cookie → 401, with the cookie → not 401 (use a stub route until Task 5).
  - After logout the same cookie → 401.
  - 10 wrong logins from `CF-Connecting-IP: 1.1.1.1`, then the 11th → 429 even with the right password. The 11th from `2.2.2.2` → 200.
- [ ] **Step 2: Run `npm run test:worker`.** Expected: FAIL.
- [ ] **Step 3: Implement** the three modules, mount them, and fill `buatGuruMasuk()` (setup with `uji-123` and password `rahasia123`, return the `Cookie` header value).
- [ ] **Step 4: Run `npm run test:worker`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: login guru dengan kode penyiapan`.

### Task 5: Class groups and students

**Files:**
- Create: `src/worker/tempel-nama.js`, `src/worker/rombel.js`
- Modify: `src/worker/index.js`
- Test: `tests/unit/tempel-nama.test.js`, `tests/worker/rombel.test.js`

**Interfaces:**
- `uraiDaftarNama(teks: string) → string[]`:
  - Split lines on `\r?\n`, then each line on `\t`.
  - Per line, take the last cell that is not empty after trimming and is not only digits/punctuation.
  - Strip leading numbering `^\d+[.)]\s+`, collapse inner whitespace, and drop cells equal (case-insensitive) to `nama`, `nama siswa` or `nama lengkap`.
  - Skip names longer than 60 characters.
  - Deduplicate case-insensitively, keeping the first.
- Routes (all `wajibGuru`):
  - `GET /api/guru/rombel → { rombel: [{ id, nama, kelas, jumlahSiswa }] }`, sorted by kelas, then nama.
  - `POST /api/guru/rombel { nama, kelas }` → 201 `{ id }`, 409 "Rombel sudah ada", 400 "Kelas harus X, XI, atau XII", 400 "Nama rombel wajib diisi".
  - `GET /api/guru/rombel/:id/siswa → { siswa: [{ id, nama, punyaPin, terkunci }] }`, sorted by nama.
  - `POST /api/guru/rombel/:id/siswa { teks } → { ditambah, dilewati }`, where `dilewati` = parsed names already in the rombel.
  - `PATCH /api/guru/siswa/:id { nama }` → `{ ok }` or 409 "Nama sudah ada di rombel ini".
  - `DELETE /api/guru/siswa/:id` → `{ ok }`.
  - `POST /api/guru/siswa/:id/reset-pin` → `{ ok }`. It nulls `pin_hash`/`pin_salt`, zeroes `gagal_pin`, nulls `kunci_sampai`, and deletes that student's `siswa_token` rows.

- [ ] **Step 1: Write failing unit tests.**

```js
import { uraiDaftarNama as u } from "../../src/worker/tempel-nama.js";
it("CRLF, baris kosong, spasi, duplikat", () => expect(u("Budi\r\n\r\n  Siti   Aminah \nbudi")).toEqual(["Budi", "Siti Aminah"]));
it("tabel No/Nama dari Excel", () => expect(u("No\tNama\n1\tBudi\n2\tSiti")).toEqual(["Budi", "Siti"]));
it("penomoran 1. dan 2)", () => expect(u("1. Budi\n2) Siti")).toEqual(["Budi", "Siti"]));
it("karakter khusus dipertahankan", () => expect(u("<b>O'Neil</b> & co")).toEqual(["<b>O'Neil</b> & co"]));
it("nama > 60 karakter dilewati", () => expect(u("x".repeat(61))).toEqual([]));
```
- [ ] **Step 2: Write failing worker tests:**
  - Create `X TKJ 1` / `X` → 201, then the same again → 409.
  - Kelas `XIII` → 400.
  - Paste `"Budi\nSiti"` → `{ ditambah: 2, dilewati: 0 }`, then paste `"Siti\nAni"` → `{ ditambah: 1, dilewati: 1 }`.
  - The list shows `punyaPin: false, terkunci: false`.
  - Renaming Ani to Budi → 409.
  - Delete removes the student.
  - Reset PIN: set `pin_hash`, `gagal_pin=5`, `kunci_sampai` and a token row directly in the DB, call reset, and assert all are cleared and the token row is gone.
- [ ] **Step 3: Run `npm test`.** Expected: FAIL.
- [ ] **Step 4: Implement** both modules and mount the routes.
- [ ] **Step 5: Run `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: rombel, tempel daftar nama, reset PIN`.

### Task 6: Sessions (teacher side) and leaderboard

**Files:**
- Create: `public/js/shared/aturan.js`, `src/worker/kode.js`, `src/worker/papan.js`, `src/worker/sesi-guru.js`
- Modify: `src/worker/index.js`
- Test: `tests/unit/aturan.test.js`, `tests/worker/sesi-guru.test.js`

**Interfaces:**
- `aturan.js` exports:
  - `LAJUR = [-2, 0, 2]`, `NYAWA_AWAL = 3`, `POIN_BENAR = 100`, `BONUS_KOMBO = 20`, `POIN_KOIN = 10`, `MAKS_KOIN_PER_SOAL = 15`, `MAKS_JAWABAN = 16`, `MAKS_SOAL = 160`, `JARAK_MUNCUL = 90`, `JEDA_GERBANG = 1.3`, `ZONA_BEBAS_PETI = 13`.
  - `TINGKAT = { pemula: { awal: 6, maks: 7.5, naik: 0.15 }, menengah: { awal: 8.5, maks: 11, naik: 0.25 }, mahir: { awal: 11, maks: 15, naik: 0.4 } }`.
  - `poinJawaban(benar: boolean, komboSebelum: number) → number`.
  - `batasiKoin(n: unknown) → number` (integer in 0..15; non-numbers become 0).
  - `kecepatan(tingkat: string, terjawab: number) → number`.
- `tutupSesiBasi(db) → Promise<void>`: sets `status='selesai', ditutup_at=now` on non-finished sessions with `dibuka_at < now − 12 h`.
- `buatKodeUnik(db, acak = Math.random) → Promise<string>`: calls `tutupSesiBasi`, then picks a zero-padded 4-digit code not used by any non-finished session, giving up after 50 tries with an error.
- `hitungPapan(db, sesiId) → Promise<Array<{ peringkat, nama, total, benar, posisi, nyawa, selesai }>>`: `total = poin_soal + koin × POIN_KOIN`, sorted by total desc, posisi desc, gabung_at asc. Rank is competition style: equal totals share a rank, and the next rank skips (1, 1, 3).
- Routes (all `wajibGuru`):
  - `GET /api/guru/bab?kelas=X → { bab: [{ id, nomor, judul, jumlahSoal }] }`, where `jumlahSoal` counts visible soal only, ordered by nomor.
  - `POST /api/guru/sesi { rombelId, babId, tingkat, jumlahSoal }` → 201 `{ id, kode }`. It inserts `jumlahSoal` random visible soal into `sesi_soal`. Errors: 400 "Jumlah soal harus 5 sampai 20", 400 "Soal di bab ini belum cukup", 400 "Bab tidak sesuai dengan kelas rombel", 400 "Tingkat tidak dikenal".
  - `GET /api/guru/sesi/aktif → { sesi: [{ id, kode, status, tingkat, rombel: { id, nama, kelas }, bab: { id, nomor, judul } }] }` (calls `tutupSesiBasi` first).
  - `GET /api/guru/sesi/:id → { id, kode, status, tingkat, jumlahSoal, rombel, bab, jumlahSiswaRombel, peserta: [{ nama, posisi, nyawa, selesai, total }] }`.
  - `POST /api/guru/sesi/:id/mulai` → `{ ok }`, or 409 "Sesi tidak dalam lobi". Sets `status='main', dimulai_at`.
  - `POST /api/guru/sesi/:id/tutup` → `{ ok }`. Sets `status='selesai', ditutup_at`. Calling it again is still 200.
  - `GET /api/guru/sesi/:id/papan → { kode, status, jumlahSoal, rombel, bab, papan }`.

- [ ] **Step 0: Write the failing unit tests for `aturan.js`, then implement it.**

```js
import * as A from "../../public/js/shared/aturan.js";
it("poin", () => { expect(A.poinJawaban(true, 0)).toBe(100); expect(A.poinJawaban(true, 3)).toBe(160); expect(A.poinJawaban(false, 5)).toBe(0); });
it("koin dibatasi", () => { expect(A.batasiKoin(-2)).toBe(0); expect(A.batasiKoin(7.9)).toBe(7); expect(A.batasiKoin(99)).toBe(15); expect(A.batasiKoin("x")).toBe(0); });
it("kecepatan", () => { expect(A.kecepatan("pemula", 0)).toBe(6); expect(A.kecepatan("pemula", 100)).toBe(7.5); expect(A.kecepatan("mahir", 0)).toBe(11); });
it("waktu baca pemula ≈ 2× mahir", () => {
  expect(A.JARAK_MUNCUL / A.kecepatan("pemula", 0)).toBeGreaterThanOrEqual(12);
  expect(A.JARAK_MUNCUL / A.kecepatan("mahir", 0)).toBeLessThanOrEqual(8.5);
});
```
  Run `npm run test:unit` and expect FAIL. Implement it, run again, and expect PASS.

- [ ] **Step 1: Write failing tests,** using `siapkanDb` + `buatGuruMasuk` + a rombel `X A` (kelas X) and one `XI A` (kelas XI):
  - The bab list for X has 6 rows, Bab 4 with `jumlahSoal ≥ 30` and Bab 1 with 0.
  - `jumlahSoal` 4 → 400 and 21 → 400.
  - Bab X/4 for rombel `XI A` → 400.
  - A valid open → `kode` matches `/^\d{4}$/`, and `sesi_soal` has 10 distinct ids.
  - With every soal but 10 hidden (`UPDATE soal SET tersembunyi=1 WHERE id NOT IN (...)`), an open with 10 uses exactly those.
  - `buatKodeUnik` with `acak` stubbed to return the same value twice, then a different one, while the first code is taken → returns the second code.
  - A session with `dibuka_at = now − 13 h` is `selesai` after any new open.
  - `mulai` twice → the second is 409.
  - `tutup` → status `selesai`.
  - `hitungPapan` with three hand-inserted peserta (totals 300, 300, 120, the 120 one with more coins) → ranks `[1, 1, 3]`, and coins count ×10.
- [ ] **Step 2: Run `npm run test:worker`.** Expected: FAIL.
- [ ] **Step 3: Implement** the three modules and mount the routes.
- [ ] **Step 4: Run `npm run test:worker`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: buka/mulai/tutup sesi dan papan peringkat`.

### Task 7: Student API: code, PIN, join, questions, answers

**Files:**
- Create: `src/worker/sesi-siswa.js`, `src/worker/main.js`
- Modify: `src/worker/index.js`
- Test: `tests/worker/sesi-siswa.test.js`, `tests/worker/main.test.js`

**Interfaces:**
- Consumes: `aturan.js` (Task 6), `hitungPapan` (Task 6), `cekBatas`/`catatGagal`/`hashRahasia`/`cocokRahasia`/`tokenAcak` (Task 4).
- Student auth: header `Authorization: Bearer <token>`. A token resolves to a student via `siswa_token`. Missing or unknown → 401 "Silakan masuk lagi".
- Routes:
  - `POST /api/sesi/cek { kode }` (bearer optional) → `{ sesiId, status, tingkat, jumlahSoal, rombel: { nama, kelas }, bab: { nomor, judul }, siswa: [{ id, nama, punyaPin }], kamu: { id, nama } | null }`. `kamu` is set only when the token's student belongs to the session's rombel. Unknown or finished code → 404 "Kode tidak ditemukan atau sesi sudah ditutup", and the failure counts toward key `kode:<ip>`. Once 60 failures within 10 min → 429 "Terlalu banyak percobaan kode, tunggu sebentar".
  - `POST /api/siswa/masuk { sesiId, siswaId, pin }` → `{ token, siswa: { id, nama } }`. PIN not `/^\d{4}$/` → 400 "PIN harus 4 angka". Student not in the session's rombel → 403. Session finished → 404. Locked → 423 `{ error: "Akun terkunci sampai HH.MM. Minta guru reset PIN.", kunciSampai }`. Wrong → 401 `{ error: "PIN salah", sisaCoba }`. The 5th wrong attempt sets `kunci_sampai = now + 5 min` and answers 423. If the student has no PIN yet, the given PIN becomes their PIN (ITERASI_PIN). Success resets `gagal_pin` and issues a new token.
  - `POST /api/sesi/:id/gabung` (bearer) → `{ pesertaId, status }`. Creates the peserta with `urutan` = a shuffled copy of the session's soal ids, or returns the existing row. Not in rombel → 403. Finished → 404.
  - `GET /api/sesi/:id/status` (bearer) → `{ status, tingkat, jumlahSoal, posisi, nyawa, selesai, total }`. 404 if not joined.
  - `GET /api/sesi/:id/paket` (bearer) → `{ status, tingkat, jumlahSoal, posisi, nyawa, kombo, total, soal: [{ soalId, nomor, teks, pilihan: [string, string, string] }] }` for `urutan[posisi..]`, with `pilihan` shuffled per call and no answer field. During lobi → 409 "Tunggu guru menekan Mulai". If `selesai` (peserta or session) → `soal: []`.
  - `POST /api/sesi/:id/jawab { soalId, pilihan, koin }` (bearer) → `HasilJawaban = { soalId, benar, jawabanBenar, penjelasan, poin, kombo, nyawa, total, posisi, selesai, ringkasan? }`.
    - If `soalId` is already in `jawaban` for this peserta → return the stored reply rebuilt from that row, with no state change (idempotent resend).
    - Else if the peserta is `selesai` → 409 `{ error: "Putaranmu sudah selesai", ringkasan }`.
    - Else, if the session is finished → 409 `{ error: "Sesi sudah ditutup guru", ringkasan }`, and if it is in lobi → 409.
    - Else if `soalId !== urutan[posisi]` → 409 "Soal tidak sesuai urutan".
    - Otherwise judge (`pilihan === soal.benar`), apply `poinJawaban` and `batasiKoin`, update `peserta` (kombo, nyawa, poin_soal, koin, benar, posisi; `selesai=1` when nyawa hits 0 or posisi reaches jumlah) and insert into `jawaban`, as one D1 `batch`. If the batch fails because the `jawaban` primary key already exists (a concurrent resend), re-read and return the stored reply. `ringkasan` is present when `selesai`.
    - After a peserta becomes `selesai`: if every student in the rombel has a peserta row with `selesai=1`, set the session `status='selesai', ditutup_at=now` (spec §5.5: the session ends when all students are done).
  - `GET /api/sesi/:id/ringkasan` (bearer) → `Ringkasan = { total, benar, dijawab, jumlahSoal, koin, salah: [{ teks, pilihanmu, jawabanBenar, penjelasan }] }`.

- [ ] **Step 2: Write failing worker tests.** Fixture: rombels `X A` (Budi, Siti) and `X B` (Ani), a session for `X A` on Bab 4, 5 soal, pemula. Add a test helper `jawabBenar(sesiId, soalId)` that reads `soal.benar` from the DB.
  - `cek`:
    - Wrong code → 404.
    - 60 wrong codes from `CF-Connecting-IP: 9.9.9.9`, then a correct one → 429. The same correct code from `8.8.8.8` → 200.
    - The correct code lists Budi and Siti and not Ani.
    - A finished session's code → 404.
    - With Budi's token, `kamu.nama === "Budi"`. With Ani's token, `kamu === null`.
  - `masuk`:
    - `"12a4"` → 400.
    - The first `"1234"` → token.
    - Then `"9999"` → 401 with `sisaCoba: 4`.
    - 4 more wrong → the last is 423 with `kunciSampai > Date.now()`.
    - `"1234"` while locked → 423.
    - Ani into the `X A` session → 403.
  - `gabung`: twice gives the same `pesertaId`, and `urutan` is a permutation of the session's soal ids.
  - `paket`: in lobi → 409. After `mulai` → 5 soal, each `pilihan` has 3 distinct strings including the correct one, and `JSON.stringify(body)` contains neither `"jawabanBenar"` nor `"benar"`.
  - `jawab yang dikirim ulang tidak menggandakan poin`: answer soal 1 correctly with `koin: 40` → `poin: 100, kombo: 1, total: 100 + 15*10`. Send the identical request again → deep-equal body and the same `total`.
  - Wrong answer → `nyawa: 2, kombo: 0, poin: 0`.
  - Out of order (the soal at `urutan[posisi+1]`) → 409.
  - `nyawa habis`: 3 wrong → `selesai: true`, `ringkasan.salah.length === 3`. A further answer → 409.
  - `sesi ditutup di tengah lari`: answer 1, teacher `tutup`, answer the next → 409 with `ringkasan.total` equal to the earlier total, and the papan still shows that total.
  - `lanjut setelah muat ulang`: answer 2 (1 wrong), then `paket` → `posisi: 2, nyawa: 2, soal.length: 3`, and `soal[0].soalId === urutan[2]`.
  - Every answer creates a `jawaban` row.
  - `sesi selesai otomatis`: a rombel with 2 students, both finish (all answered or 0 hearts) → session status `selesai`. With only 1 of 2 finished → still `main`.
- [ ] **Step 3: Run `npm test`.** Expected: FAIL.
- [ ] **Step 4: Implement** `sesi-siswa.js` and `main.js`, and mount the routes. Use `c.env.DB.batch([...])` for the answer write.
- [ ] **Step 5: Run `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: API siswa: kode, PIN, gabung, paket soal, jawab`.

### Task 8: Pure lane logic

**Files:**
- Create: `public/js/game/logika.js`
- Test: `tests/unit/logika.test.js`

**Interfaces:**
- Consumes: `aturan.js` (`LAJUR` length 3, `JARAK_MUNCUL`, `JEDA_GERBANG`, `ZONA_BEBAS_PETI`, `kecepatan`).
- Produces:

```js
export class LogikaLari {
  constructor({ jumlahSoal, tingkat, acak = Math.random, gerbangPertama = 1.8 })
  lajur          // 0|1|2, target lane
  tinggi         // jump height ≥ 0
  kecepatan      // current world speed incl. slow-down multiplier
  gerbangSelesai // gates resolved so far
  entitas        // [{ id, jenis: "gerbang"|"koin"|"peti", lajur, z, kena, indeks? }]
  selesai        // true after akhiri()
  geser(arah)            // -1 | 1, clamped
  keLajur(i)
  lompat()               // ignored while tinggi > 0
  perbarui(dt) → Peristiwa[]
  selesaikanGerbang()    // answer resolved (server reply or 1.5 s pending timeout)
  akhiri()
  tambahEntitas(jenis, lajur, z) → id   // used by tests and demo
}
// Peristiwa: {jenis:"gerbangMuncul",indeks} | {jenis:"gerbangTiba",indeks,lajur} | {jenis:"koin",id} | {jenis:"tabrakPeti",id} | {jenis:"hapus",id}
```
- Rules:
  - The player sits at z = 0. Entities spawn at z = −`JARAK_MUNCUL`, move +`kecepatan·dt` and emit `hapus` past z > 12.
  - Gate 0 spawns at t = `gerbangPertama`. Gate n+1 spawns `JEDA_GERBANG` s after `selesaikanGerbang()`. No gate spawns once `jumlahSoal` gates exist.
  - `gerbangTiba` fires once, when a gate reaches z ≥ −0.2, carrying the current `lajur`.
  - Item stream: every 1.0–1.7 s, either a coin row (60%: 5 coins spaced 1.8 in one lane) or crates (1 lane, or 2 with 35%; never 3).
  - An item is skipped if its arrival point (spawn distance travelled + `JARAK_MUNCUL`) falls within `ZONA_BEBAS_PETI` of the current gate's arrival or the predicted next gate's arrival (crates and coin rows both; a coin row spans 7.2).
  - Collisions use the lane index with |z| < 0.7. Coins are collected at any height.
  - Crates hit when `tinggi < 0.9`. A hit sets a speed multiplier of 0.45, which recovers by +0.7/s to 1.
  - Jump: 0.65 s parabola, peak 1.6.
  - `kecepatan = kecepatan(tingkat, gerbangSelesai) × multiplier`. After `akhiri()` speed decays to 0 and no events fire except `hapus`.

- [ ] **Step 1: Write failing tests.** Use a seeded `mulberry32` RNG helper and `dt = 1/60` loops.
  - `pemula: ≥12 s from gerbangMuncul to gerbangTiba` for gate 0.
  - `mahir: ≤8.5 s`.
  - `gerbangTiba carries target lane`: `keLajur(2)` 0.1 s before arrival → the event has `lajur: 2`.
  - `next gate waits for selesaikanGerbang`: no second `gerbangMuncul` within 30 s without the call. After the call it appears between 1.3 and 1.4 s.
  - `stops after jumlahSoal`: with 3 soal and immediate resolves, exactly 3 `gerbangMuncul` in 120 s.
  - `no crate or coin within 13 units of a gate`: run 10 gates with seed 7 and record each item's and gate's arrival distance. Every |item − gate| ≥ 13.
  - `never three crates at once`: no z-slice holds crates in all 3 lanes.
  - `jump clears a crate`: `tambahEntitas("peti", 1, -3)`, then `lompat()` when the crate is 0.3 s away → no `tabrakPeti`. Without the jump → `tabrakPeti`, `kecepatan ≤ 0.5 × base` right after, and back to base within 1 s.
  - `lompat ignored while airborne`: a second `lompat()` mid-air does not extend airtime beyond 0.65 s.
  - `koin`: a coin in the player's lane emits `koin` once.
- [ ] **Step 2: Run `npm run test:unit`.** Expected: FAIL.
- [ ] **Step 3: Implement** `logika.js`.
- [ ] **Step 4: Run `npm run test:unit`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: logika lari murni (gerbang, koin, peti, lompat)`.

### Task 9: 3D renderer, HUD, controls, demo page

**Files:**
- Create: `public/js/game/dunia.js`, `pemain.js`, `gerbang.js`, `tampilan.js`, `kontrol.js`, `hud.js`, `permainan.js`, `public/css/permainan.css`, `public/demo/index.html`, `public/js/demo.js`

**Interfaces:**
- Consumes: `LogikaLari` (Task 8), `loadThree` (Task 1), `aturan.js`, and the `HasilJawaban` shape (Task 7).
- Produces:

```js
// permainan.js
export function mulaiPermainan({
  wadah,            // HTMLElement to mount canvas + HUD into
  THREE, tingkat, jumlahSoal,
  soal,             // [{ soalId, nomor, teks, pilihan: [a,b,c] }] remaining, in order
  nomorAwal,        // number of first remaining soal (1-based)
  nyawaAwal, totalAwal,
  kirimJawaban,     // (soalId, pilihan, koin) => Promise<HasilJawaban | null>; null = queued offline
  onSelesai,        // () => void, called 1.7 s after a result with selesai:true, or after hentikan({ringkas:true})
}) → { hentikan(): void, terapkanHasil(hasil: HasilJawaban): void }
```
- Behaviour:
  - On `gerbangMuncul i`: show `soal[i]` in the question card and chips (labels kiri/tengah/kanan) and build the gate panels with `soal[i].pilihan` in lane order.
  - On `gerbangTiba`: call `kirimJawaban(soalId, pilihan[lajur], koinSinceLastGate)`.
  - On a result: tint the correct panel green; if wrong, tint the chosen one red and the right one green. Toast "Benar! +{poin}" (plus "Kombo x{kombo}" when > 1) or "Kurang tepat" / "Jawabannya: {jawabanBenar}". Update hearts and total, then call `logika.selesaikanGerbang()`.
  - If the result has not arrived after 1.5 s, or `null` came back: toast "Jawaban tersimpan, menunggu sinyal" and call `selesaikanGerbang()`. A late result goes through `terapkanHasil`, which updates hearts and total and ends the run if `selesai`.
  - On `tabrakPeti`: toast "Aduh!" / "Kesandung peti, larimu melambat", camera shake, `navigator.vibrate?.(80)` in try/catch.
  - Hide a gate when its z > 2.5.
- Controls (`kontrol.js`): horizontal swipe > 30 px moves a lane; upward swipe > 30 px (|dy| > |dx|) jumps; a tap in the left/right third moves a lane; chip click → `keLajur`. Keys: ArrowLeft/A, ArrowRight/D, ArrowUp/W/Space (preventDefault on Space).
- Visuals: port the spike's market (ground texture scrolling, stalls with striped awnings and signs SAYUR/BUAH/IKAN/KAIN/SEMBAKO/BUMBU/KUE/JAMU, red-and-white bunting, fog `#ffd9a0`), the student character, the panel style, the HUD and the toast. Add a jump pose (legs tucked). Camera FOV rule from the spike: `a<1 ? min(78, 56+(1−a)·34) : 55`. After 3 s, if average fps < 28, `setPixelRatio(1)`.
- `public/demo/` loads Three via `loadThree`. It runs `mulaiPermainan` with the 10 spike questions and a local `kirimJawaban` that judges against a demo-only answer key (latency 150 ms). Query `?tingkat=` picks the speed (default `pemula`). Label it "Mode demo, poin tidak disimpan".

- [ ] **Step 1: Implement** the seven modules and the demo page. Keep each file ≤ 60 KB.
- [ ] **Step 2: Run `npm test`.** Expected: PASS (no regressions; these modules are browser-only).
- [ ] **Step 3: Visual check.** Write `tests/e2e/demo_shots.py` (Playwright, chrome `--use-gl=swiftshader --enable-unsafe-swiftshader`, viewport 390×844, `is_mobile`, route the three URL to `node_modules/three/build/three.module.min.js`, abort Google Fonts). Open `http://localhost:8787/demo/` under `npx wrangler dev`. Capture `dist/shots/demo-1.png` once the question card is visible, `demo-2.png` right after the first toast, and `demo-3.png` 0.25 s after pressing ArrowUp. Expected: no `pageerror`. Then Read all three images and confirm: the card shows the question, the chips show 3 answers, the toast is visible, and the character is airborne in shot 3.
- [ ] **Step 4: Commit** `feat: tampilan 3D pasar, HUD, kontrol lompat, halaman demo`.

### Task 10: Student flow and API client with offline queue

**Files:**
- Create: `public/js/api.js`, `public/js/siswa.js`, `public/index.html`
- Modify: `public/css/app.css`
- Test: `tests/unit/antrean.test.js`

**Interfaces:**
- Consumes: the Task 7 routes and shapes, `mulaiPermainan` (Task 9), `loadThree` (Task 1).
- Produces:

```js
export function buatApi({ fetchImpl = fetch, simpan = globalThis.localStorage, intervalMs = 3000 } = {}) → {
  token(), setToken(t), hapusToken(),
  cek(kode), masuk(sesiId, siswaId, pin), gabung(sesiId), status(sesiId), paket(sesiId), ringkasan(sesiId),
  jawab(sesiId, soalId, pilihan, koin) → Promise<HasilJawaban | null | { status: 409, ...body }>,
  onHasilTertunda(cb: (hasil) => void),
  kirimAntrean() → Promise<void>,   // flush now (also runs every intervalMs and on "online")
}
```
- Every method other than `jawab` resolves to the parsed body on 2xx and throws `{ status, ...body }` otherwise.
- `jawab`: on a network error (thrown TypeError) or 5xx, store `{ sesiId, soalId, pilihan, koin }` in the queue (memory + storage key `lk_antrean_<sesiId>`, deduplicated by soalId) and return `null`. On 409, return `{ status: 409, ...body }` without queuing.
- `kirimAntrean` sends queued items in order, removes each on a 2xx or 409, and calls `onHasilTertunda` with every 2xx body. All storage access is wrapped in try/catch. The token lives in storage key `lk_token`.
- Screens (`siswa.js`, one container, one screen at a time):
  - **Kode**: "Masukkan kode dari guru", 4-digit input with `inputmode="numeric"`, [Masuk].
  - **Kamu?**: "Masuk sebagai {nama}?" [Ya, itu aku] [Bukan, ganti akun].
  - **Nama**: "Cari namamu" filter + name buttons.
  - **PIN**: if `punyaPin` is false, "Buat PIN 4 angka" + "Ulangi PIN" (must match client-side); otherwise "Masukkan PIN". Server errors shown verbatim.
  - **Lobi**: "Halo, {nama}! Tunggu guru menekan Mulai." + rombel · Bab {nomor} {judul} · tingkat. Polls `status` every 2000 ms.
  - **Main**: `loadThree`, then `paket`, then `mulaiPermainan` with `nomorAwal = paket.posisi + 1`, `nyawaAwal = paket.nyawa`, `totalAwal = paket.total`. `kirimJawaban` maps to `api.jawab`, and a 409 with `ringkasan` ends the game with the note "Sesi sudah ditutup guru." (or the server's `error` text). Late results go to `terapkanHasil`. If `paket.soal` is empty (run already finished), skip the game: call `ringkasan` and show Hasil.
  - **Hasil**: total, "Benar {benar} dari {dijawab}", koin, and the list "Yang perlu diulang" with question / "Jawabanmu: …" / "Jawaban benar: …" / explanation. Then "Lihat peringkat di layar depan." and [Ganti akun] (clears the token and returns to Kode).
  - A Three.js load failure shows "Gagal memuat 3D. Periksa sinyal lalu muat ulang." [Muat ulang].
  - Resume: reloading during a run goes Kode → Kamu? → gabung → status `main` → paket (remaining) → game, with server hearts and total.

- [ ] **Step 1: Write failing tests** with a fake fetch and an in-memory storage object:
  - `antrean menyimpan saat jaringan putus`: fetch throws TypeError → `jawab` resolves `null` and storage holds 1 item.
  - `antrean mengirim ulang setelah sinyal kembali`: then fetch returns 200 `{ total: 100 }` → after `kirimAntrean()` the callback got `{ total: 100 }` and the queue is empty.
  - `409 tidak masuk antrean`.
  - `antrean bertahan setelah muat ulang`: a second `buatApi` with the same storage flushes the item.
  - `soal yang sama tidak dobel di antrean`.
  - `token tersimpan`.
- [ ] **Step 2: Run `npm run test:unit`.** Expected: FAIL.
- [ ] **Step 3: Implement** `api.js`, `siswa.js` and `index.html` (title "Lari Kata", meta viewport, Baloo 2).
- [ ] **Step 4: Run `npm run test:unit`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: alur siswa dan antrean jawaban saat sinyal putus`.

### Task 11: Teacher page

**Files:**
- Create: `public/guru/index.html`, `public/js/guru.js`, `public/css/guru.css`

**Interfaces:**
- Consumes: the Task 4–6 routes (cookie auth, so `fetch` with `credentials: "same-origin"`).
- Screens and copy:
  - **Siapkan halaman guru** (when `sudahSetup` is false): Kode penyiapan, Password (min 8), Ulangi password.
  - **Masuk guru**: Password.
  - **Main**: tabs "Sesi" | "Siswa", plus [Keluar].
  - **Siswa tab**:
    - Rombel cards (nama, kelas, jumlah siswa) and the form "Tambah rombel" (Nama rombel, Kelas X/XI/XII).
    - Selecting a rombel shows the textarea "Tempel daftar nama dari Excel (satu nama per baris)" + [Tambahkan], then "{ditambah} nama ditambahkan, {dilewati} dilewati (sudah ada)".
    - Student table: Nama | PIN (Belum dibuat / Sudah / Terkunci) | [Ubah] [Reset PIN] [Hapus].
    - An in-page confirm dialog for Hapus ("Hapus {nama} dari {rombel}?") and Reset ("PIN {nama} akan dihapus. Siswa membuat PIN baru saat masuk berikutnya.").
  - **Sesi tab**:
    - If `GET /api/guru/sesi/aktif` returns a session → session panel. Otherwise the form "Buka sesi": Kelas (segmented X/XI/XII) → Rombel (filtered by kelas) → Bab (filtered; label "Bab IV · Negosiasi (30 soal)"; bab with < 5 soal disabled with "(belum ada soal)") → Tingkat (Pemula "lari pelan, waktu baca panjang" / Menengah / Mahir "secepat versi coba") → Jumlah soal (5–20, default 10) → [Buka sesi].
    - Empty state when no bab has ≥ 5 soal: "Belum ada bab dengan soal untuk kelas ini. Halaman bank soal hadir di tahap berikutnya."
    - Session panel: large kode, "Siswa buka {location.origin} lalu masukkan kode ini", "Bergabung: {n} dari {jumlahSiswaRombel}" with name chips, [Mulai] (lobi only), [Buka layar proyektor] (`<a href="/layar/?sesi={id}" target="_blank">`), [Tutup sesi] (confirm). Polls `GET /api/guru/sesi/:id` every 2000 ms. After tutup, return to the form with the note "Sesi ditutup. Poin tersimpan."
- Every data value goes through `textContent`. Errors from the API show in a dismissible banner.

- [ ] **Step 1: Implement** the page.
- [ ] **Step 2: Manual check** under `npx wrangler dev` (local D1: `npx wrangler d1 migrations apply lari-kata --local`, then `npx wrangler d1 execute lari-kata --local --file dist/seed.sql` after `node scripts/seed-sql.mjs`; `.dev.vars` copied from the example). A Playwright script `tests/e2e/guru_shots.py` captures setup → rombel + paste → open session at 1280×800 into `dist/shots/guru-*.png`. Read them. Expected: no `pageerror`, and every label from the spec above is visible.
- [ ] **Step 3: Commit** `feat: halaman guru (siswa dan sesi)`.

### Task 12: Projector page

**Files:**
- Create: `public/layar/index.html`, `public/js/layar.js`, `public/css/layar.css`

**Interfaces:**
- Consumes: `GET /api/guru/sesi/:id/papan` (cookie), with `?sesi=` read from `location.search`.
- Content:
  - Header: "Lari Kata · {rombel} · Bab {nomor} {judul}". While status ≠ `selesai`, a large "Kode {kode}" and "Buka {location.host}".
  - Table columns: Peringkat | Nama | Poin | Soal ({posisi}/{jumlahSoal}) | Status ("Selesai", or "Nyawa {n}").
  - Show all rows, split into 2 columns when there are more than 12. Rows ≥ 24 px. Ranks 1–3 highlighted in `--yel`. Light theme only.
  - Poll every 2000 ms. 401 → "Masuk sebagai guru dulu di /guru/ lalu buka layar ini lagi." Status `selesai` → title suffix "· Selesai" and polling stops.

- [ ] **Step 1: Implement** the page.
- [ ] **Step 2: Check** with a Playwright shot (1280×720) after inserting fixture peserta via the local API flow from Task 11's script. Expected: ranks, names and points render, and there is no `pageerror`.
- [ ] **Step 3: Commit** `feat: layar peringkat untuk proyektor`.

### Task 13: End-to-end run, production deploy, handover

**Files:**
- Create: `tests/e2e/alur.py`
- Modify: `docs/deploy.md` (append "Setelah deploy" checklist)

- [ ] **Step 1: Write `tests/e2e/alur.py`.** Playwright, chrome swiftshader, three routed locally, Google Fonts aborted, against `http://localhost:8787` with a fresh local D1 (delete `.wrangler/state`, apply migrations and seed). Flow:
  1. Teacher context (1280×800): setup with `uji-123` / `rahasia123`, add rombel `X TKJ 1` (X), paste `"No\tNama\n1\tBudi Santoso\n2\t<b>O'Neil</b> & co\n3\tSiti"`.
  2. Assert the student table shows exactly 3 names, and the cell for the second has `textContent === "<b>O'Neil</b> & co"` and contains no `b` element.
  3. Open a session: X / X TKJ 1 / Bab IV / Pemula / 5 soal. Read the kode.
  4. Student context (390×844, mobile): enter the kode, pick "Budi Santoso", PIN 1234 twice. Assert the lobby text "Halo, Budi Santoso!".
  5. Teacher clicks Mulai. Student: wait until the question card is visible, then wait for the first toast.
  6. Projector page (teacher context) shows the row "Budi Santoso" with Poin > 0, or = 0 if the first answer was wrong, and Soal "1/5".
  7. Teacher clicks Tutup sesi and confirms. Student: within 10 s the Hasil screen shows "Sesi sudah ditutup guru." and a total.
  8. Assert zero `pageerror` events in all contexts. Save screenshots of each step to `dist/shots/e2e-*.png`.
- [ ] **Step 2: Run** `npx wrangler dev` in the background, then `python3 tests/e2e/alur.py`. Expected: exits 0 and prints `ALUR OK`. Read the screenshots.
- [ ] **Step 3: Run `npm test`.** Expected: all unit and worker tests PASS.
- [ ] **Step 4: Production deploy** following `docs/deploy.md`. Make sure the teacher's question corrections from Task 3 Step 6 are in the seed first. If they have not replied, deploy anyway and say so. The production setup code is the one from Task 2 Step 6.
- [ ] **Step 5: Verify in the cloud browser:** `/api/ping` shows ok, `/guru/` shows "Siapkan halaman guru", `/` shows "Masukkan kode dari guru", `/demo/` runs. Do not perform the teacher setup yourself. The teacher does it.
- [ ] **Step 6: Hand over to the teacher** (Indonesian). Give the student link, `/guru/`, the setup code, and the first steps: set up the password, add rombel, paste names, try a session with a test student on their own phone at Pemula. Remind them to test `/tes/` on school Wi-Fi on day 1, and that stage 2 (question bank page, wrong-answer recap, semester standings) follows after the first session.
- [ ] **Step 7: Commit** `test: uji alur ujung ke ujung; docs: checklist setelah deploy`.
