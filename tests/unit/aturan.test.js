import * as A from "../../public/js/shared/aturan.js";

it("poin", () => {
  expect(A.poinJawaban(true, 0)).toBe(100);
  expect(A.poinJawaban(true, 3)).toBe(160);
  expect(A.poinJawaban(false, 5)).toBe(0);
});
it("koin dibatasi", () => {
  expect(A.batasiKoin(-2)).toBe(0);
  expect(A.batasiKoin(7.9)).toBe(7);
  expect(A.batasiKoin(99)).toBe(15);
  expect(A.batasiKoin("x")).toBe(0);
});
it("kecepatan", () => {
  expect(A.kecepatan("pemula", 0)).toBe(6);
  expect(A.kecepatan("pemula", 100)).toBe(7.5);
  expect(A.kecepatan("mahir", 0)).toBe(11);
});
it("waktu baca pemula ≈ 2× mahir", () => {
  expect(A.JARAK_MUNCUL / A.kecepatan("pemula", 0)).toBeGreaterThanOrEqual(12);
  expect(A.JARAK_MUNCUL / A.kecepatan("mahir", 0)).toBeLessThanOrEqual(8.5);
});
it("tingkat tak dikenal memakai pemula", () => expect(A.kecepatan("aneh", 0)).toBe(6));
