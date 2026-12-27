import { it, expect, beforeEach } from "vitest";
import { exports } from "cloudflare:workers";
import { siapkanDb } from "./helpers.js";

const kirim = (method, path, body, headers = {}) =>
  exports.default.fetch("https://x" + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
const kukiDari = (r) => (r.headers.get("set-cookie") || "").split(";")[0];

beforeEach(() => siapkanDb());

it("sebelum disiapkan: belum setup, belum masuk", async () => {
  const r = await kirim("GET", "/api/guru/status");
  expect(await r.json()).toEqual({ sudahSetup: false, masuk: false });
});

it("kode penyiapan salah → 403", async () => {
  const r = await kirim("POST", "/api/guru/setup", { kodePenyiapan: "salah", password: "rahasia123" });
  expect(r.status).toBe(403);
  expect((await r.json()).error).toBe("Kode penyiapan salah");
});

it("password kurang dari 8 → 400", async () => {
  const r = await kirim("POST", "/api/guru/setup", { kodePenyiapan: "uji-123", password: "1234567" });
  expect(r.status).toBe(400);
});

it("setup benar → 200 dan kuki HttpOnly", async () => {
  const r = await kirim("POST", "/api/guru/setup", { kodePenyiapan: "uji-123", password: "rahasia123" });
  expect(r.status).toBe(200);
  const sc = r.headers.get("set-cookie");
  expect(sc).toContain("lk_guru=");
  expect(sc).toContain("HttpOnly");
  const s = await kirim("GET", "/api/guru/status", null, { cookie: kukiDari(r) });
  expect(await s.json()).toEqual({ sudahSetup: true, masuk: true });
});

it("setup kedua → 409", async () => {
  await kirim("POST", "/api/guru/setup", { kodePenyiapan: "uji-123", password: "rahasia123" });
  const r = await kirim("POST", "/api/guru/setup", { kodePenyiapan: "uji-123", password: "lainlagi99" });
  expect(r.status).toBe(409);
});

it("login salah → 401, login benar → kuki", async () => {
  await kirim("POST", "/api/guru/setup", { kodePenyiapan: "uji-123", password: "rahasia123" });
  expect((await kirim("POST", "/api/guru/login", { password: "salah" })).status).toBe(401);
  const r = await kirim("POST", "/api/guru/login", { password: "rahasia123" });
  expect(r.status).toBe(200);
  expect(kukiDari(r)).toMatch(/^lk_guru=[0-9a-f]{64}$/);
});

it("rute guru butuh kuki, dan keluar mematikan kuki", async () => {
  const s = await kirim("POST", "/api/guru/setup", { kodePenyiapan: "uji-123", password: "rahasia123" });
  const kuki = kukiDari(s);
  expect((await kirim("GET", "/api/guru/rombel")).status).toBe(401);
  expect((await kirim("GET", "/api/guru/rombel", null, { cookie: kuki })).status).not.toBe(401);
  await kirim("POST", "/api/guru/logout", null, { cookie: kuki });
  expect((await kirim("GET", "/api/guru/rombel", null, { cookie: kuki })).status).toBe(401);
});

it("10 kali salah dari satu IP → yang ke-11 ditolak 429, IP lain tetap bisa", async () => {
  await kirim("POST", "/api/guru/setup", { kodePenyiapan: "uji-123", password: "rahasia123" });
  for (let i = 0; i < 10; i++) await kirim("POST", "/api/guru/login", { password: "salah" }, { "CF-Connecting-IP": "1.1.1.1" });
  const r = await kirim("POST", "/api/guru/login", { password: "rahasia123" }, { "CF-Connecting-IP": "1.1.1.1" });
  expect(r.status).toBe(429);
  const r2 = await kirim("POST", "/api/guru/login", { password: "rahasia123" }, { "CF-Connecting-IP": "2.2.2.2" });
  expect(r2.status).toBe(200);
});
