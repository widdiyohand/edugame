import { ITERASI_GURU, ITERASI_PIN, hashRahasia, cocokRahasia } from "../../src/worker/crypto.js";

// Paket gratis Workers memberi 10 ms CPU per permintaan. 100.000 iterasi PBKDF2 makan ±44 ms di CPU uji,
// sehingga "Siapkan" dan login guru bisa gagal dengan Error 1102. 20.000 iterasi ±9 ms.
it("iterasi PBKDF2 muat di batas CPU paket gratis", () => {
  expect(ITERASI_GURU).toBeLessThanOrEqual(25000);
  expect(ITERASI_PIN).toBeLessThanOrEqual(25000);
});

it("hash guru tetap bisa dicocokkan dan menolak password salah", async () => {
  const { hash, salt } = await hashRahasia("rahasia123", ITERASI_GURU);
  expect(await cocokRahasia("rahasia123", hash, salt, ITERASI_GURU)).toBe(true);
  expect(await cocokRahasia("rahasia124", hash, salt, ITERASI_GURU)).toBe(false);
});
