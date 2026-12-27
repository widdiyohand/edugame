// Penyiapan, masuk, dan keluar untuk guru (satu akun).
import { fail, ip, now } from "./http.js";
import { hashRahasia, cocokRahasia, tokenAcak, ITERASI_GURU } from "./crypto.js";
import { cekBatas, catatGagal } from "./batas.js";

const NAMA_KUKI = "lk_guru";
const UMUR = 30 * 24 * 60 * 60; // detik
const JENDELA_LOGIN = 10 * 60 * 1000;

function bacaKuki(c) {
  const h = c.req.header("cookie") || "";
  const m = h.match(/(?:^|;\s*)lk_guru=([0-9a-f]{64})/);
  return m ? m[1] : null;
}

async function tokenSah(c) {
  const t = bacaKuki(c);
  if (!t) return null;
  const r = await c.env.DB.prepare("SELECT token FROM guru_login WHERE token = ? AND kedaluwarsa > ?").bind(t, now()).first();
  return r ? t : null;
}

async function berikanKuki(c) {
  const token = tokenAcak();
  await c.env.DB.prepare("INSERT INTO guru_login (token, kedaluwarsa) VALUES (?, ?)").bind(token, now() + UMUR * 1000).run();
  c.header("set-cookie", `${NAMA_KUKI}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${UMUR}`);
}

export async function wajibGuru(c, next) {
  if (!(await tokenSah(c))) return fail(c, 401, "Silakan masuk sebagai guru");
  return next();
}

export function pasangGuruAuth(app) {
  app.get("/api/guru/status", async (c) => {
    const ada = await c.env.DB.prepare("SELECT id FROM guru WHERE id = 1").first();
    return c.json({ sudahSetup: Boolean(ada), masuk: Boolean(ada) && Boolean(await tokenSah(c)) });
  });

  app.post("/api/guru/setup", async (c) => {
    const { kodePenyiapan, password } = await c.req.json();
    if (!c.env.SETUP_CODE || kodePenyiapan !== c.env.SETUP_CODE) return fail(c, 403, "Kode penyiapan salah");
    if (typeof password !== "string" || password.length < 8) return fail(c, 400, "Password minimal 8 karakter");
    const { hash, salt } = await hashRahasia(password, ITERASI_GURU);
    const r = await c.env.DB.prepare("INSERT OR IGNORE INTO guru (id, hash, salt, dibuat_at) VALUES (1, ?, ?, ?)").bind(hash, salt, now()).run();
    if (!r.meta.changes) return fail(c, 409, "Halaman guru sudah disiapkan");
    await berikanKuki(c);
    return c.json({ ok: true });
  });

  app.post("/api/guru/login", async (c) => {
    const kunci = "login:" + ip(c);
    if (!(await cekBatas(c.env.DB, kunci, 10))) return fail(c, 429, "Terlalu banyak percobaan, coba lagi 10 menit lagi");
    const { password } = await c.req.json();
    const g = await c.env.DB.prepare("SELECT hash, salt FROM guru WHERE id = 1").first();
    if (!g || typeof password !== "string" || !(await cocokRahasia(password, g.hash, g.salt, ITERASI_GURU))) {
      await catatGagal(c.env.DB, kunci, JENDELA_LOGIN);
      return fail(c, 401, "Password salah");
    }
    await berikanKuki(c);
    return c.json({ ok: true });
  });

  app.post("/api/guru/logout", async (c) => {
    const t = bacaKuki(c);
    if (t) await c.env.DB.prepare("DELETE FROM guru_login WHERE token = ?").bind(t).run();
    c.header("set-cookie", `${NAMA_KUKI}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`);
    return c.json({ ok: true });
  });

  // Semua rute /api/guru/* yang didaftarkan sesudah ini wajib masuk.
  app.use("/api/guru/*", wajibGuru);
}
