import { Router } from "../../src/worker/router.js";

const req = (method, url, body, headers = {}) =>
  new Request("https://x" + url, { method, headers: { "content-type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined });

it("mencocokkan metode, jalur, dan parameter", async () => {
  const app = new Router();
  app.get("/api/rombel/:id/siswa", (c) => c.json({ id: c.req.param("id") }));
  const r = await app.fetch(req("GET", "/api/rombel/7/siswa"), {});
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ id: "7" });
});

it("metode lain tidak cocok → handler berikutnya", async () => {
  const app = new Router();
  app.post("/a", (c) => c.json({ x: 1 }));
  app.all("*", (c) => c.json({ jatuh: true }, 404));
  const r = await app.fetch(req("GET", "/a"), {});
  expect(r.status).toBe(404);
});

it("middleware awalan bisa menghentikan atau meneruskan", async () => {
  const app = new Router();
  app.use("/api/guru/*", async (c, next) => (c.req.header("x-ok") ? (c.set("guru", 1), next()) : c.json({ error: "no" }, 401)));
  app.get("/api/guru/rombel", (c) => c.json({ guru: c.get("guru") }));
  expect((await app.fetch(req("GET", "/api/guru/rombel"), {})).status).toBe(401);
  const r = await app.fetch(req("GET", "/api/guru/rombel", null, { "x-ok": "1" }), {});
  expect(await r.json()).toEqual({ guru: 1 });
});

it("body json, query, header balasan, dan env", async () => {
  const app = new Router();
  app.post("/b", async (c) => {
    const b = await c.req.json();
    c.header("set-cookie", "a=1");
    return c.json({ n: b.n, q: c.req.query("kelas"), e: c.env.E }, 201);
  });
  const r = await app.fetch(req("POST", "/b?kelas=X", { n: 2 }), { E: "v" });
  expect(r.status).toBe(201);
  expect(r.headers.get("set-cookie")).toBe("a=1");
  expect(await r.json()).toEqual({ n: 2, q: "X", e: "v" });
});

it("json rusak → c.req.json() mengembalikan objek kosong", async () => {
  const app = new Router();
  app.post("/c", async (c) => c.json(await c.req.json()));
  const r = await app.fetch(new Request("https://x/c", { method: "POST", body: "{rusak" }), {});
  expect(await r.json()).toEqual({});
});

it("galat di handler masuk ke onError", async () => {
  const app = new Router();
  app.get("/d", () => { throw new Error("x"); });
  app.onError((e, c) => c.json({ error: "server" }, 500));
  const r = await app.fetch(req("GET", "/d"), {});
  expect(r.status).toBe(500);
});
