# Deploy Lari Kata ke Cloudflare

**Alamat utama: https://lari-katagame.pages.dev** (Cloudflare Pages, proyek `lari-katagame`). Alamat lama `lari-kata.pratama-groutingpagesdev.workers.dev` (Worker `lari-kata`) memakai database D1 yang sama dan tetap jalan sebagai cadangan.

## Pages (alamat utama)

Pages menjalankan `dist/deploy/worker.js` sebagai `_worker.js`; `_routes.json` membatasi worker ke `/api/*`, jadi berkas statis tidak memakai kuota permintaan worker. D1 `DB` dan secret `SETUP_CODE` ada di konfigurasi proyek Pages.

1. `node scripts/deploy-prep.mjs` (dan `node scripts/seed-sql.mjs` + langkah D1 di bawah kalau ada migrasi baru).
2. Proyek sudah dibuat (`node scripts/deploy-pages.mjs proyek --d1 <id> --setup-code <kode>`, hanya sekali).
3. Unggah aset: `node scripts/deploy-pages.mjs aset <i> <n>` untuk i = 0..n-1, satu panggilan `execute` per bagian. Pakai n = 4 supaya tiap bagian kecil (±12 KB); aset yang sudah ada dilewati.
4. `node scripts/deploy-pages.mjs deploy`: manifest, `_worker.js`, dan `_routes.json` dalam satu panggilan.
5. Cek `https://lari-katagame.pages.dev/api/guru/status`, `/guru/`, `/`, `/tes/`.

## Worker workers.dev (cadangan)

This workspace has no Cloudflare API token, so deploys go through the `mcp__Cloudflare__execute` tool (the teacher's connected account). The repo's scripts print the code to paste into each `execute` call. Run every step in order.

## Steps

1. **Prepare:** `node scripts/deploy-prep.mjs`. This bundles the worker into `dist/deploy/worker.js`, writes `dist/deploy/manifest.json` + `files.json`, and writes `dist/seed.sql` once seeds exist.
2. **D1 database:** in `execute`, `GET /accounts/${accountId}/d1/database` with `query: { name: "lari-kata" }`. If the result is empty, `POST /accounts/${accountId}/d1/database` with `{ name: "lari-kata" }`. Save the `uuid` to `dist/deploy/d1-id.txt`.
3. **Migrations and seed:** `node scripts/deploy-snippet.mjs d1 $(cat dist/deploy/d1-id.txt)`. Paste the output into `execute`. It applies migrations not yet listed in `_migrasi`, then runs the seed **once** (marker `seed-awal` in `_migrasi`; a database that already has chapters is treated as seeded). After that the question bank belongs to the teacher's Soal tab, so the seed never runs again and never brings back deleted or edited questions.
4. **Upload session:** `node scripts/deploy-snippet.mjs session`. Paste the output into `execute`, then save the result (`{ jwt, buckets }`) to `dist/deploy/session.json`.
5. **Upload files:** for each bucket index `i` (0, 1, …), run `node scripts/deploy-snippet.mjs bucket <i>` and paste the output into its own `execute` call. The last bucket returns `jwt`, which is the completion JWT. If `buckets` is empty, the JWT from step 4 is already the completion JWT.
6. **Worker script:** `node scripts/deploy-snippet.mjs script --d1 <uuid> --jwt <completionJwt>`. **First deploy only:** add `--setup-code <code>`, made with `node -e "console.log(require('crypto').randomInt(100000,999999))"` and saved to `dist/deploy/setup-code.txt`. The teacher receives this code. Later deploys omit it, so the existing secret is kept through `keep_bindings`.
7. **workers.dev:** `POST /accounts/${accountId}/workers/scripts/lari-kata/subdomain` with `{ enabled: true, previews_enabled: false }`.
8. **Address:** `GET /accounts/${accountId}/workers/subdomain`. If there is no subdomain, `PUT` the same path with `{ subdomain: "larikata" }` (add 4 digits if taken) and tell the teacher. The address is `https://lari-kata.<subdomain>.workers.dev`.
9. **Verify** in the cloud browser (the shell cannot reach workers.dev): `/api/ping` shows `{"ok":true,...}` and `/tes/` shows the Server row "✔ bisa".

Snippets send large content as gzip+base64 and unpack it in the sandbox with `DecompressionStream`, then check the sha256 before uploading, so a copy mistake fails before anything is sent. Asset buckets carry the raw text and rebuild the base64 in the sandbox (base64 barely compresses). Each snippet can be dry-run locally by `eval`-ing it with a fake `cloudflare.request`.

## Checklist after a deploy

- `/api/guru/status` returns JSON (worker + D1 connected).
- `/guru/` shows "Siapkan halaman guru" (first time) or the login form.
- `/` shows "Masukkan kode dari guru".
- `/demo/` reaches "Tingkat pemula…" with "Mulai lari" enabled. The cloud browser has no WebGL, so there it shows the "HP ini tidak bisa menampilkan 3D" message instead; that is expected. Play the demo on a real phone.
- `/tes/` on the school Wi-Fi and on mobile data: every row "✔ bisa" (Baloo 2 may be blocked; that is fine).
- Asset-only change: run steps 1, 4, 5, 6 (the worker PUT is still needed to attach the new asset JWT).

## Local development

- `cp .dev.vars.example .dev.vars`
- `npx wrangler d1 migrations apply lari-kata --local`
- `node scripts/seed-sql.mjs && npx wrangler d1 execute lari-kata --local --file dist/seed.sql`
- `npm run dev`, then open http://localhost:8787
