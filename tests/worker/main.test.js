import { it, expect } from "vitest";
import { MAKS_KOIN_PER_SOAL, POIN_KOIN } from "../../public/js/shared/aturan.js";
import { api, kelasUji, masukSiswa, urutanPeserta, jawabanSoal, env } from "./helpers.js";

async function mulai(opsi) {
  const k = await kelasUji(opsi);
  const t = await masukSiswa(k.sesiId, k.budi);
  await api("POST", `/api/sesi/${k.sesiId}/gabung`, null, t);
  await api("POST", `/api/guru/sesi/${k.sesiId}/mulai`, null, k.h);
  const urutan = await urutanPeserta(k.sesiId, k.budi);
  return { ...k, t, urutan };
}
const jawab = (sesiId, t, soalId, pilihan, koin = 0) => api("POST", `/api/sesi/${sesiId}/jawab`, { soalId, pilihan, koin }, t);
const benarnya = async (id) => (await jawabanSoal(id)).benar;
const salahnya = async (id) => (await jawabanSoal(id)).salah1;
const adaKunci = (o, k) => JSON.stringify(o, (key, v) => { if (key === k) throw new Error("ada " + k); return v; });

it("paket saat lobi → 409", async () => {
  const k = await kelasUji();
  const t = await masukSiswa(k.sesiId, k.budi);
  await api("POST", `/api/sesi/${k.sesiId}/gabung`, null, t);
  const r = await api("GET", `/api/sesi/${k.sesiId}/paket`, null, t);
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Tunggu guru menekan Mulai");
});

it("paket: 5 soal, 3 pilihan berbeda berisi jawaban benar, tanpa bocoran kunci", async () => {
  const { sesiId, t, urutan } = await mulai();
  const p = await (await api("GET", `/api/sesi/${sesiId}/paket`, null, t)).json();
  expect(p).toMatchObject({ status: "main", tingkat: "pemula", jumlahSoal: 5, posisi: 0, nyawa: 3, kombo: 0, total: 0 });
  expect(p.soal.map((s) => s.soalId)).toEqual(urutan);
  for (const s of p.soal) {
    expect(new Set(s.pilihan).size).toBe(3);
    expect(s.pilihan).toContain(await benarnya(s.soalId));
  }
  expect(() => adaKunci(p, "benar")).not.toThrow();
  expect(() => adaKunci(p, "jawabanBenar")).not.toThrow();
  expect(p.soal[0].nomor).toBe(1);
});

it("jawab yang dikirim ulang tidak menggandakan poin", async () => {
  const { sesiId, t, urutan } = await mulai();
  const r1 = await (await jawab(sesiId, t, urutan[0], await benarnya(urutan[0]), 40)).json();
  expect(r1).toMatchObject({ soalId: urutan[0], benar: true, poin: 100, kombo: 1, nyawa: 3, total: 100 + MAKS_KOIN_PER_SOAL * POIN_KOIN, posisi: 1, selesai: false });
  expect(r1.jawabanBenar).toBe(await benarnya(urutan[0]));
  const r2 = await (await jawab(sesiId, t, urutan[0], await benarnya(urutan[0]), 40)).json();
  expect(r2).toEqual(r1);
  const n = await env.DB.prepare("SELECT count(*) n FROM jawaban").first();
  expect(n.n).toBe(1);
});

it("kombo menaikkan poin, jawaban salah mengurangi nyawa dan memutus kombo", async () => {
  const { sesiId, t, urutan } = await mulai();
  await jawab(sesiId, t, urutan[0], await benarnya(urutan[0]));
  const r = await (await jawab(sesiId, t, urutan[1], await benarnya(urutan[1]))).json();
  expect(r).toMatchObject({ poin: 120, kombo: 2, total: 220 });
  const s = await (await jawab(sesiId, t, urutan[2], await salahnya(urutan[2]))).json();
  expect(s).toMatchObject({ benar: false, poin: 0, kombo: 0, nyawa: 2, total: 220 });
});

it("soal tidak sesuai urutan → 409", async () => {
  const { sesiId, t, urutan } = await mulai();
  const r = await jawab(sesiId, t, urutan[1], "apa saja");
  expect(r.status).toBe(409);
  expect((await r.json()).error).toBe("Soal tidak sesuai urutan");
});

it("nyawa habis → selesai dengan ringkasan; jawab lagi → 409", async () => {
  const { sesiId, t, urutan } = await mulai();
  let r;
  for (let i = 0; i < 3; i++) r = await (await jawab(sesiId, t, urutan[i], await salahnya(urutan[i]))).json();
  expect(r.selesai).toBe(true);
  expect(r.ringkasan).toMatchObject({ total: 0, benar: 0, dijawab: 3, jumlahSoal: 5, koin: 0 });
  expect(r.ringkasan.salah).toHaveLength(3);
  expect(r.ringkasan.salah[0]).toMatchObject({ pilihanmu: await salahnya(urutan[0]), jawabanBenar: await benarnya(urutan[0]) });
  const lagi = await jawab(sesiId, t, urutan[3], await benarnya(urutan[3]));
  expect(lagi.status).toBe(409);
  expect((await lagi.json()).error).toBe("Putaranmu sudah selesai");
});

it("sesi ditutup di tengah lari: poin tetap, jawaban berikutnya 409 dengan ringkasan", async () => {
  const { h, sesiId, t, urutan } = await mulai();
  const r1 = await (await jawab(sesiId, t, urutan[0], await benarnya(urutan[0]), 2)).json();
  await api("POST", `/api/guru/sesi/${sesiId}/tutup`, null, h);
  const r2 = await jawab(sesiId, t, urutan[1], await benarnya(urutan[1]));
  expect(r2.status).toBe(409);
  const b = await r2.json();
  expect(b.error).toBe("Sesi sudah ditutup guru");
  expect(b.ringkasan.total).toBe(r1.total);
  const papan = await (await api("GET", `/api/guru/sesi/${sesiId}/papan`, null, h)).json();
  expect(papan.papan[0]).toMatchObject({ nama: "Budi", total: r1.total, posisi: 1 });
});

it("lanjut setelah muat ulang: paket mulai dari soal berikutnya dengan nyawa dari server", async () => {
  const { sesiId, t, urutan } = await mulai();
  await jawab(sesiId, t, urutan[0], await salahnya(urutan[0]));
  await jawab(sesiId, t, urutan[1], await benarnya(urutan[1]));
  const p = await (await api("GET", `/api/sesi/${sesiId}/paket`, null, t)).json();
  expect(p).toMatchObject({ posisi: 2, nyawa: 2, total: 100 });
  expect(p.soal).toHaveLength(3);
  expect(p.soal[0]).toMatchObject({ soalId: urutan[2], nomor: 3 });
});

it("setiap jawaban tercatat untuk rekap", async () => {
  const { sesiId, t, urutan } = await mulai();
  await jawab(sesiId, t, urutan[0], await benarnya(urutan[0]));
  await jawab(sesiId, t, urutan[1], await salahnya(urutan[1]));
  const rows = (await env.DB.prepare("SELECT soal_id, benar FROM jawaban ORDER BY dijawab_at").all()).results;
  expect(rows).toEqual([{ soal_id: urutan[0], benar: 1 }, { soal_id: urutan[1], benar: 0 }]);
});

it("ringkasan bisa diambil kapan saja", async () => {
  const { sesiId, t, urutan } = await mulai();
  await jawab(sesiId, t, urutan[0], await salahnya(urutan[0]));
  const r = await (await api("GET", `/api/sesi/${sesiId}/ringkasan`, null, t)).json();
  expect(r).toMatchObject({ total: 0, benar: 0, dijawab: 1, jumlahSoal: 5 });
  expect(r.salah).toHaveLength(1);
});

it("sesi selesai otomatis saat semua siswa rombel selesai", async () => {
  const k = await mulai();
  const ts = await masukSiswa(k.sesiId, k.siti);
  await api("POST", `/api/sesi/${k.sesiId}/gabung`, null, ts);
  const us = await urutanPeserta(k.sesiId, k.siti);
  for (let i = 0; i < 3; i++) await jawab(k.sesiId, k.t, k.urutan[i], await salahnya(k.urutan[i]));
  expect((await env.DB.prepare("SELECT status FROM sesi WHERE id=?").bind(k.sesiId).first()).status).toBe("main");
  for (let i = 0; i < 3; i++) await jawab(k.sesiId, ts, us[i], await salahnya(us[i]));
  expect((await env.DB.prepare("SELECT status FROM sesi WHERE id=?").bind(k.sesiId).first()).status).toBe("selesai");
});
