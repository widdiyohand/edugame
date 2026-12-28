import soal from "../../seed/soal-x-bab4.json" with { type: "json" };
import { validasiSoal, seedStatements } from "../../scripts/lib/seed.mjs";

it("minimal 30 soal", () => expect(soal.length).toBeGreaterThanOrEqual(30));

it("semua soal valid", () => soal.forEach((s) => expect(validasiSoal(s), s.teks).toEqual([])));

it("validasi menangkap jawaban kembar dan terlalu panjang", () => {
  expect(validasiSoal({ teks: "a", benar: "x", salah: ["x", "y"] })).toContain("pilihan harus berbeda");
  expect(validasiSoal({ teks: "a", benar: "x".repeat(17), salah: ["y", "z"] })).toContain("jawaban maks 16 karakter");
});

it("validasi menangkap soal terlalu panjang dan pengecoh kurang", () => {
  expect(validasiSoal({ teks: "x".repeat(161), benar: "a", salah: ["b", "c"] })).toContain("soal maks 160 karakter");
  expect(validasiSoal({ teks: "a", benar: "a", salah: ["b"] })).toContain("harus ada 2 pengecoh");
});

it("kutip satu di-escape", () => {
  const [sql] = seedStatements([], { "X-4": [{ teks: "Bu'e?", benar: "a", salah: ["b", "c"], penjelasan: "" }] });
  expect(sql).toContain("Bu''e?");
});

it("pernyataan seed selalu satu baris (baris baru jadi char(10))", () => {
  const st = seedStatements([], { "X-4": [{ teks: "a\nb", benar: "a", salah: ["b", "c"], penjelasan: "" }] });
  expect(st[0]).not.toContain("\n");
  expect(st[0]).toContain("char(10)");
});

describe("validasi bersama (public/js/shared/soal.js)", () => {
  it("penjelasan maks 300 karakter", async () => {
    const { validasiSoal } = await import("../../public/js/shared/soal.js");
    expect(validasiSoal({ teks: "a", benar: "x", salah: ["y", "z"], penjelasan: "p".repeat(301) })).toContain("penjelasan maks 300 karakter");
    expect(validasiSoal({ teks: "a", benar: "x", salah: ["y", "z"], penjelasan: "p".repeat(300) })).toEqual([]);
  });
  it("pilihan kembar tanpa membedakan huruf besar-kecil", async () => {
    const { validasiSoal } = await import("../../public/js/shared/soal.js");
    expect(validasiSoal({ teks: "a", benar: "Pronomina", salah: ["pronomina", "z"] })).toContain("pilihan harus berbeda");
  });
  it("pilihan berisi spasi saja dianggap kosong", async () => {
    const { validasiSoal } = await import("../../public/js/shared/soal.js");
    expect(validasiSoal({ teks: "a", benar: "   ", salah: ["y", "z"] })).toContain("pilihan tidak boleh kosong");
  });
});
