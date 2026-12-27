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

describe("adaWebGL", () => {
  const dok = (getContext) => ({ createElement: () => ({ getContext }) });
  it("true kalau webgl2 atau webgl tersedia", async () => {
    const { adaWebGL } = await import("../../public/js/three-loader.js");
    expect(adaWebGL(dok((t) => (t === "webgl" ? {} : null)))).toBe(true);
  });
  it("false kalau tidak ada konteks", async () => {
    const { adaWebGL } = await import("../../public/js/three-loader.js");
    expect(adaWebGL(dok(() => null))).toBe(false);
  });
  it("false kalau getContext melempar galat", async () => {
    const { adaWebGL } = await import("../../public/js/three-loader.js");
    expect(adaWebGL(dok(() => { throw new Error("mati"); }))).toBe(false);
  });
});
