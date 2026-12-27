import { LogikaLari } from "../../public/js/game/logika.js";
import { kecepatan, ZONA_BEBAS_PETI } from "../../public/js/shared/aturan.js";

const DT = 1 / 60;
const tetap = (v) => () => v; // 0.1 → selalu barisan koin di lajur kiri, tidak pernah peti
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function jalankan(l, detik, tiap) {
  const semua = [];
  for (let t = 0; t < detik; t += DT) {
    const ev = l.perbarui(DT);
    for (const e of ev) { semua.push({ ...e, t }); if (tiap) tiap(e, t); }
  }
  return semua;
}

it("pemula: ≥12 detik dari gerbang muncul sampai tiba", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1) });
  const ev = jalankan(l, 25);
  const muncul = ev.find((e) => e.jenis === "gerbangMuncul");
  const tiba = ev.find((e) => e.jenis === "gerbangTiba");
  expect(tiba.t - muncul.t).toBeGreaterThanOrEqual(12);
});

it("mahir: ≤8.5 detik", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "mahir", acak: tetap(0.1) });
  const ev = jalankan(l, 15);
  const muncul = ev.find((e) => e.jenis === "gerbangMuncul");
  const tiba = ev.find((e) => e.jenis === "gerbangTiba");
  expect(tiba.t - muncul.t).toBeLessThanOrEqual(8.5);
});

it("gerbangTiba membawa lajur tujuan", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1) });
  let tiba;
  for (let t = 0; t < 25 && !tiba; t += DT) {
    const g = l.entitas.find((e) => e.jenis === "gerbang");
    if (g && g.z > -l.kecepatan * 0.1 && l.lajur !== 2) l.keLajur(2);
    tiba = l.perbarui(DT).find((e) => e.jenis === "gerbangTiba");
  }
  expect(tiba).toMatchObject({ indeks: 0, lajur: 2 });
});

it("gerbang berikutnya menunggu selesaikanGerbang, lalu muncul 1.3–1.4 detik kemudian", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1) });
  jalankan(l, 20);
  const tanpa = jalankan(l, 30).filter((e) => e.jenis === "gerbangMuncul");
  expect(tanpa).toHaveLength(0);
  l.selesaikanGerbang();
  const ev = jalankan(l, 3);
  const m = ev.find((e) => e.jenis === "gerbangMuncul");
  expect(m.indeks).toBe(1);
  expect(m.t).toBeGreaterThanOrEqual(1.3 - DT);
  expect(m.t).toBeLessThanOrEqual(1.4);
});

it("berhenti setelah jumlahSoal gerbang", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "mahir", acak: tetap(0.1) });
  const ev = jalankan(l, 120, (e) => { if (e.jenis === "gerbangTiba") l.selesaikanGerbang(); });
  expect(ev.filter((e) => e.jenis === "gerbangMuncul")).toHaveLength(3);
});

it("tidak ada koin atau peti yang tiba dalam 13 satuan dari gerbang", () => {
  for (const tingkat of ["pemula", "mahir"]) {
    const l = new LogikaLari({ jumlahSoal: 10, tingkat, acak: mulberry32(7) });
    const posLama = new Map();
    const tibaItem = [];
    const tibaGerbang = [];
    for (let t = 0; t < 400 && !l.selesai; t += DT) {
      const ev = l.perbarui(DT);
      for (const e of ev) if (e.jenis === "gerbangTiba") { tibaGerbang.push(l.jarak); l.selesaikanGerbang(); }
      for (const e of l.entitas) {
        const lama = posLama.get(e.id);
        if (e.jenis !== "gerbang" && lama !== undefined && lama < 0 && e.z >= 0) tibaItem.push(l.jarak);
        posLama.set(e.id, e.z);
      }
      if (tibaGerbang.length === 10 && !l.entitas.some((e) => e.jenis === "gerbang" && e.z < 0)) l.akhiri();
    }
    expect(tibaGerbang).toHaveLength(10);
    expect(tibaItem.length).toBeGreaterThan(10);
    for (const a of tibaItem) for (const g of tibaGerbang) expect(Math.abs(a - g)).toBeGreaterThanOrEqual(ZONA_BEBAS_PETI - 0.5);
  }
});

it("tidak pernah ada peti di ketiga lajur sekaligus", () => {
  let maks = 0;
  const l2 = new LogikaLari({ jumlahSoal: 10, tingkat: "mahir", acak: mulberry32(3) });
  for (let t = 0; t < 120; t += DT) {
    for (const e of l2.perbarui(DT)) if (e.jenis === "gerbangTiba") l2.selesaikanGerbang();
    const perZ = new Map();
    for (const e of l2.entitas) if (e.jenis === "peti") perZ.set(e.z.toFixed(3), (perZ.get(e.z.toFixed(3)) || new Set()).add(e.lajur));
    for (const s of perZ.values()) maks = Math.max(maks, s.size);
  }
  expect(maks).toBeGreaterThan(0);
  expect(maks).toBeLessThanOrEqual(2);
});

it("lompat melewati peti; tanpa lompat → tabrak, melambat, lalu pulih dalam 1 detik", () => {
  const dasar = kecepatan("pemula", 0);
  const a = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1), gerbangPertama: 99 });
  a.tambahEntitas("peti", 1, -3);
  let ev = [];
  for (let t = 0; t < 1.5; t += DT) {
    const p = a.entitas.find((e) => e.jenis === "peti");
    if (p && p.z >= -dasar * 0.3 && a.tinggi === 0 && !ev.length) { a.lompat(); ev.push("lompat"); }
    ev.push(...a.perbarui(DT).map((e) => e.jenis));
  }
  expect(ev).not.toContain("tabrakPeti");

  const b = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1), gerbangPertama: 99 });
  b.tambahEntitas("peti", 1, -3);
  let tTabrak = null;
  for (let t = 0; t < 3 && tTabrak === null; t += DT) if (b.perbarui(DT).some((e) => e.jenis === "tabrakPeti")) tTabrak = t;
  expect(tTabrak).not.toBeNull();
  expect(b.kecepatan).toBeLessThanOrEqual(dasar * 0.5);
  jalankan(b, 1);
  expect(b.kecepatan).toBeCloseTo(dasar, 5);
});

it("lompat saat masih di udara diabaikan", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1), gerbangPertama: 99 });
  l.lompat();
  jalankan(l, 0.3);
  expect(l.tinggi).toBeGreaterThan(0);
  l.lompat();
  jalankan(l, 0.65 - 0.3 + 2 * DT);
  expect(l.tinggi).toBe(0);
});

it("koin di lajur pemain terambil sekali", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1), gerbangPertama: 99 });
  const id = l.tambahEntitas("koin", 1, -2);
  const ev = jalankan(l, 2).filter((e) => e.jenis === "koin");
  expect(ev).toHaveLength(1);
  expect(ev[0].id).toBe(id);
});

it("geser dibatasi 0..2 dan akhiri menghentikan peristiwa gerbang", () => {
  const l = new LogikaLari({ jumlahSoal: 3, tingkat: "pemula", acak: tetap(0.1) });
  l.geser(-1); l.geser(-1);
  expect(l.lajur).toBe(0);
  l.geser(1); l.geser(1); l.geser(1);
  expect(l.lajur).toBe(2);
  l.akhiri();
  const ev = jalankan(l, 20);
  expect(ev.filter((e) => e.jenis !== "hapus")).toEqual([]);
  expect(l.kecepatan).toBeLessThan(0.01);
});
