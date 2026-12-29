# Bank Soal, Bab, dan Kelola Rombel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teachers can add, edit, hide, and delete questions and chapters, and edit or delete rombel, from the teacher page.

**Architecture:** New worker module `src/worker/bank-soal.js` for chapter and question routes, new routes in `src/worker/rombel.js`, and one shared validation module used by the seed script, the worker, and the page. The UI gets a third tab, **Soal**, in its own file `public/js/guru-soal.js`. The rombel edit and delete controls go in the existing **Siswa** tab. No schema migration: `soal.tersembunyi`, `bab`, and the FK cascades already exist.

**Tech Stack:** Cloudflare Worker + D1, in-repo router, vanilla ES modules, vitest (`@cloudflare/vitest-plugin` for worker tests, node for unit tests), Playwright (python) e2e against `wrangler dev`.

**Spec:** `docs/superpowers/specs/2026-12-28-bank-soal-rombel-design.md` (extends `docs/superpowers/specs/2026-12-27-lari-kata-design.md`)

## Global Constraints

- Question: text required, max 160 characters. Correct answer and 2 distractors are each required, max 16 characters, and must all differ ignoring case. Explanation is optional, max 300 characters.
- A question that is part of a session that is not closed yet (status `lobi` or `main`) cannot be edited, hidden, or deleted. Run `tutupSesiBasi(db)` before every such check.
- A question that has ever appeared in a session (`sesi_soal` row) cannot be deleted. Hide it instead.
- Chapter: title required, max 60 characters. A new chapter's number is the class's highest number + 1, and its suasana is `pasar`. Numbers are unique per class. Only a chapter with zero questions (hidden ones included) and zero sessions can be deleted.
- Rombel: a rename is allowed any time and names stay unique. Changing the class, or deleting the rombel, is refused while it has a session that is not closed. Deleting a rombel that has any session requires `konfirmasi` equal to the rombel name (trimmed, case-insensitive). Deleting removes the rombel and its students, sessions, participants, and answers.
- Error messages are plain Indonesian, in the same style as the existing ones. All routes sit under `/api/guru/*` (login required).
- Every public file must stay ≤ 60 KB (Pages and Workers asset upload).

## Review Focus

1. A session that was never closed and is older than 12 h must not lock its questions forever. The check runs `tutupSesiBasi` first (test in Task 3).
2. Saving a question without changing its text must not trip the "same question already in this chapter" check against itself (test in Task 3).
3. The delete confirmation matches the rombel name regardless of extra spaces or letter case (test in Task 2).
4. Hiding questions until a chapter has fewer than 5 visible must make that chapter unselectable in **Buka sesi**, because `jumlahSoal` counts visible questions only (test in Task 3).
5. Deleting a rombel also deletes its students' login tokens. A phone still holding one gets 401, not 500 (test in Task 2).

---

### Task 1: Shared question validation

**Files:**
- Create: `public/js/shared/soal.js`
- Modify: `scripts/lib/seed.mjs` (re-export from the shared module, remove its local copy)
- Test: `tests/unit/soal.test.js`

**Interfaces:**
- Produces: `export const MAKS_JAWABAN = 16, MAKS_SOAL = 160, MAKS_PENJELASAN = 300;` and `export function validasiSoal(s: {teks, benar, salah: [string, string], penjelasan?}): string[]`, which keeps the existing messages and adds `"penjelasan maks 300 karakter"`. `scripts/lib/seed.mjs` still exports `validasiSoal`, `MAKS_JAWABAN`, and `MAKS_SOAL`.

- [ ] **Step 1: Add failing tests** to `tests/unit/soal.test.js`, importing from `../../public/js/shared/soal.js`:
  - `validasiSoal({teks:"a", benar:"x", salah:["y","z"], penjelasan:"p".repeat(301)})` contains `"penjelasan maks 300 karakter"`.
  - The same call with 300 characters returns `[]`.
  - `validasiSoal({teks:"a", benar:"Pronomina", salah:["pronomina","z"]})` contains `"pilihan harus berbeda"`.
  - `validasiSoal({teks:"a", benar:"   ", salah:["y","z"]})` contains `"pilihan tidak boleh kosong"`.
- [ ] **Step 2:** `npx vitest run -c vitest.unit.config.js tests/unit/soal.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3:** Create the module and re-export it from `seed.mjs`.
- [ ] **Step 4:** `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `soal: validasi bersama untuk halaman, server, dan seed`.

### Task 2: Rombel edit and delete API

**Files:**
- Modify: `src/worker/rombel.js`
- Test: `tests/worker/rombel.test.js`

**Interfaces:**
- Consumes: `tutupSesiBasi(db)` from `src/worker/kode.js`; `kelasUji`, `api`, `masukSiswa`, and `env` from `tests/worker/helpers.js`.
- Produces:
  - `GET /api/guru/rombel` rows also carry `jumlahSesi: number` and `sesiAktif: boolean`.
  - `PATCH /api/guru/rombel/:id {nama?, kelas?}` returns `200 {ok:true}`. Errors:
    - `404 "Rombel tidak ditemukan"`.
    - `400 "Nama rombel wajib diisi"` or `400 "Kelas harus X, XI, atau XII"`.
    - `409 "Rombel sudah ada"`.
    - `409 "Kelas tidak bisa diubah selama rombel ini punya sesi yang belum ditutup"`.
  - `DELETE /api/guru/rombel/:id {konfirmasi?}` returns `200 {ok:true}`. Errors:
    - `404` as above.
    - `409 "Rombel ini punya sesi yang belum ditutup. Tutup sesinya dulu."`.
    - `400 "Ketik nama rombel untuk menghapus"`.

- [ ] **Step 1: Failing tests** (fresh DB per test via the existing setup). Mark the session closed with a direct `UPDATE sesi SET status='selesai'` where a test needs that.
  - Renaming X A to `"X A Baru"` works. Renaming it to `"X B"` gives 409.
  - Changing the class to XI while the session is in `lobi` gives 409. After the session is closed it gives 200.
  - DELETE while the session is open gives 409.
  - After the session is closed, DELETE without `konfirmasi` gives 400. With `konfirmasi:"  x a "` it gives 200. Afterwards counts of `siswa` for xa, `sesi` for xa, and `peserta`/`jawaban` of that session are all 0, while X B and Ani are still there (Review Focus 3).
  - A rombel with no sessions (X B) deletes without `konfirmasi`.
  - Budi logs in (`masukSiswa`) and his session is closed. After DELETE of X A, `GET /api/sesi/:id/status` with his token gives 401 (Review Focus 5).
  - `GET /api/guru/rombel` reports `jumlahSesi: 1, sesiAktif: true` for X A while the session is open.
- [ ] **Step 2:** `npx vitest run tests/worker/rombel.test.js`. Expected: new tests FAIL (404 from catch-all).
- [ ] **Step 3: Implement.**
  - Delete in one `db.batch`: `DELETE FROM sesi WHERE rombel_id = ?`, then `DELETE FROM rombel WHERE id = ?`. The FK cascades remove `sesi_soal`, `peserta`, `jawaban`, `siswa`, and `siswa_token`.
  - Run `tutupSesiBasi` before the active-session checks.
- [ ] **Step 4:** `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `rombel: ubah nama/kelas dan hapus beserta riwayat`.

### Task 3: Chapter and question API

**Files:**
- Create: `src/worker/bank-soal.js` (exports `pasangBankSoal(app)`)
- Modify: `src/worker/index.js` (mount after `pasangSesiGuru`), `src/worker/sesi-guru.js` (`GET /api/guru/bab` rows also carry `jumlahSemua` and `jumlahSesi`)
- Test: `tests/worker/bank-soal.test.js`

**Interfaces:**
- Consumes: `validasiSoal` from `public/js/shared/soal.js`, `tutupSesiBasi`, `fail`, `now`.
- Produces:
  - `POST /api/guru/bab {kelas, judul}` returns `201 {id, nomor}`. Errors: `400 "Judul bab wajib diisi"`, `400 "Judul bab maks 60 karakter"`, `400` for a bad class.
  - `PATCH /api/guru/bab/:id {judul?, nomor?}` returns `200`. Errors: `409 "Nomor bab sudah dipakai"`, `404 "Bab tidak ditemukan"`.
  - `DELETE /api/guru/bab/:id` returns `200`. Errors: `409 "Bab masih punya soal"`, `409 "Bab sudah pernah dipakai di sesi"`.
  - `GET /api/guru/bab/:id/soal` returns `{soal:[{id, teks, benar, salah:[s1,s2], penjelasan, tersembunyi:boolean, dipakai:number, terkunci:boolean}]}` ordered by id.
  - `POST /api/guru/bab/:id/soal {teks, benar, salah, penjelasan}` returns `201 {id}`.
  - `PATCH /api/guru/soal/:id` (same body; full replace) returns `200`.
  - `POST /api/guru/soal/:id/sembunyi {tersembunyi:boolean}` returns `200`.
  - `DELETE /api/guru/soal/:id` returns `200`.
  - Question errors:
    - `400 "Periksa soal: " + galat.join(", ")`.
    - `409 "Soal yang sama sudah ada di bab ini"`.
    - `409 "Soal ini sedang dipakai di sesi yang belum ditutup. Tunggu sesinya ditutup."`.
    - `409 "Soal ini sudah pernah keluar di sesi. Sembunyikan saja."`.
    - `404 "Soal tidak ditemukan"`.
  - Every text field is trimmed before validation and storage.

- [ ] **Step 1: Failing tests**, using `kelasUji()` for an open session on Bab IV:
  - Adding a chapter to X gives nomor 7. Renaming it works. Changing its number to 4 gives 409. Deleting it while empty gives 200.
  - Deleting Bab IV gives 409 `"Bab masih punya soal"`.
  - Adding a question to a new chapter returns 201, and it appears in `GET …/soal` with `dipakai:0, terkunci:false`.
  - Adding the same text again gives 409. A 17-character answer gives 400 containing `"jawaban maks 16 karakter"`.
  - PATCH with the identical text and a new explanation gives 200 (Review Focus 2).
  - A question from the open session (`SELECT soal_id FROM sesi_soal WHERE sesi_id=?`):
    - PATCH, sembunyi, and DELETE each give 409 `terkunci`.
    - After `UPDATE sesi SET dibuka_at = dibuka_at - 13*3600*1000`, PATCH gives 200 (Review Focus 1).
  - That question after the session is closed: DELETE gives 409 `"…Sembunyikan saja."`, and sembunyi `{tersembunyi:true}` gives 200.
  - With all but 4 Bab IV questions hidden, `GET /api/guru/bab?kelas=X` shows Bab IV `jumlahSoal: 4` and `jumlahSemua: 33` (Review Focus 4). `POST /api/guru/sesi` with 5 questions gives 400 `"Soal di bab ini belum cukup"`.
- [ ] **Step 2:** `npx vitest run tests/worker/bank-soal.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - "terkunci" means `EXISTS (SELECT 1 FROM sesi_soal ss JOIN sesi s ON s.id = ss.sesi_id WHERE ss.soal_id = q.id AND s.status != 'selesai')`, checked after `tutupSesiBasi`.
  - The duplicate check excludes the question's own id: `SELECT id FROM soal WHERE bab_id = ? AND teks = ? AND id != ?`.
- [ ] **Step 4:** `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `bank soal: API bab dan soal`.

### Task 4: Rombel edit and delete UI

**Files:**
- Modify: `public/guru/index.html` (input for the typed-name confirm), `public/js/guru.js` (Siswa tab: an **Ubah** form and a **Hapus** button under the selected rombel's heading), `public/css/guru.css`
- Test: `tests/e2e/rombel_kelola.py`

**Interfaces:**
- Consumes: Task 2 routes; existing `el`, `api`, `galat`, `konfirmasi`.
- Produces:
  - Element ids `#ubah-rombel` (button), `#nama-rombel-ubah` (input), `#kelas-rombel-ubah` (select), `#simpan-rombel` (button), and `#hapus-rombel` (button).
  - For a rombel with sessions, the confirmation dialog shows an input `#konfirmasi-nama`. The dialog text is `"Hapus <nama>? <n> sesi beserta poin dan riwayatnya ikut terhapus. Ketik nama rombel untuk melanjutkan."`.
  - A rombel without sessions uses `konfirmasi("Hapus <nama> beserta <n> siswa?", "Hapus")`.

- [ ] **Step 1: Failing e2e test.**
  - Setup, add two rombels, select the first, rename it via `#ubah-rombel` → `#nama-rombel-ubah` → `#simpan-rombel`, and expect the card text to update.
  - Open and close a session for it through the Sesi tab. Back in Siswa, `#hapus-rombel` shows `#konfirmasi-nama`.
  - Typing a wrong name keeps the rombel. Typing the right one removes the card.
  - Delete the second rombel (no sessions) with the plain dialog.
  - Zero page errors.
- [ ] **Step 2:** Reset the local DB, then run `python3 tests/e2e/rombel_kelola.py`. Expected: FAIL (`#ubah-rombel` missing).
- [ ] **Step 3: Implement.**
  - The typed-name dialog reuses `#dialog`: add an input before the buttons and hide it for plain confirms.
  - Edit `public/guru/index.html` for that input.
- [ ] **Step 4:** Rerun it, plus `tests/e2e/alur.py` and `tests/e2e/guru_shots.py`. Expected: all OK, and read the screenshots.
- [ ] **Step 5:** Commit: `guru: ubah dan hapus rombel`.

### Task 5: Soal tab UI

**Files:**
- Create: `public/js/guru-soal.js` (exports `tabSoalIsi(wadah, alat)`, where `alat = {el, api, galat, konfirmasi}`)
- Modify: `public/js/guru.js` (third tab button **Soal**, `tab === "soal"`), `public/css/guru.css`
- Test: `tests/e2e/bank_soal.py`

**Interfaces:**
- Consumes: Task 3 routes, Task 1 `validasiSoal`/`MAKS_*` for live checks in the form.
- Produces, in order:
  - Class select `#soal-kelas` (X/XI/XII) and chapter list buttons `.bab-item`. Each shows `Bab <romawi> · <judul>` and `<jumlahSoal> soal tampak`.
  - `#tambah-bab` with `#judul-bab-baru`, and, for the selected chapter, `#ubah-judul-bab` and `#hapus-bab` (shown only when `jumlahSemua === 0 && jumlahSesi === 0`).
  - The question list `.soal-item`. Each shows the text, the correct answer, `dipakai` (`"keluar 3×"`), a "disembunyikan" badge, and buttons **Ubah**, **Sembunyikan**/**Tampilkan**, and **Hapus** (Hapus only when `dipakai === 0`; all three disabled with the title `"Sedang dipakai di sesi"` when `terkunci`).
  - The question form `#form-soal`, with fields `#soal-teks`, `#soal-benar`, `#soal-salah1`, `#soal-salah2`, and `#soal-penjelasan`, live counters `n/16` beside each answer, the validation messages from `validasiSoal`, and the buttons `#simpan-soal` and `#batal-soal`.
  - `#tambah-soal` opens the empty form.

- [ ] **Step 1: Failing e2e test.**
  - Setup, open the Soal tab, and pick class X. Bab IV shows `33 soal tampak`.
  - Add `Bab VII` titled `"Teks Eksplanasi"`. It appears with 0.
  - Add a question there, then edit it. The list shows the new text.
  - Typing a 17-character answer shows `17/16` and the save is refused with the message.
  - Hide it, and the badge appears. Show it again, then delete it.
  - Delete the chapter.
  - In Bab IV, the first question's **Hapus** button is absent only if `dipakai > 0` (fresh DB, so it's present).
  - Zero page errors. Take a mobile screenshot of the form.
- [ ] **Step 2:** Reset the local DB, then run `python3 tests/e2e/bank_soal.py`. Expected: FAIL (no Soal tab).
- [ ] **Step 3:** Implement. `guru.js` imports `tabSoalIsi` from `./guru-soal.js`.
- [ ] **Step 4:** Rerun it, plus `alur.py`, `guru_shots.py`, `lihat_password.py`, `rombel_kelola.py`, and `npm test`. Expected: all OK. Read the screenshots at desktop and mobile size.
- [ ] **Step 5:** Commit: `guru: tab Soal untuk bab dan soal`.

### Task 6: Deploy and handover

**Files:**
- Modify: `docs/deploy.md` (none expected beyond notes)

- [ ] **Step 1:** `node scripts/deploy-prep.mjs`. Upload the changed assets with `node scripts/deploy-pages.mjs aset-hanya <paths>` (one execute call, split if the snippet is over ~15 KB), then run `node scripts/deploy-pages.mjs deploy`. The worker code changed, so the deploy snippet carries the new worker.
- [ ] **Step 2:** Verify in the cloud browser:
  - `/api/guru/bab?kelas=X` returns 401 (logged out), and `/guru/` loads.
  - The Soal tab can't be reached logged out. Confirm `/js/guru-soal.js` serves 200.
- [ ] **Step 3:** Commit and push to `origin main`.
