import { buatApi } from "../../public/js/api.js";

function penyimpanan() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    _m: m,
  };
}
const jsonRes = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const putus = () => Promise.reject(new TypeError("Failed to fetch"));
const isiAntrean = (s, sesi) => JSON.parse(s.getItem("lk_antrean_" + sesi) || "[]");

it("antrean menyimpan saat jaringan putus", async () => {
  const s = penyimpanan();
  const api = buatApi({ fetchImpl: putus, simpan: s, intervalMs: 0 });
  expect(await api.jawab(5, 11, "persuasif", 3)).toBe(null);
  expect(isiAntrean(s, 5)).toEqual([{ sesiId: 5, soalId: 11, pilihan: "persuasif", koin: 3 }]);
});

it("antrean mengirim ulang setelah sinyal kembali", async () => {
  const s = penyimpanan();
  let online = false;
  const dikirim = [];
  const api = buatApi({
    fetchImpl: (url, init) => (online ? (dikirim.push([url, JSON.parse(init.body)]), Promise.resolve(jsonRes(200, { total: 100 }))) : putus()),
    simpan: s,
    intervalMs: 0,
  });
  const hasil = [];
  api.onHasilTertunda((h) => hasil.push(h));
  await api.jawab(5, 11, "persuasif", 3);
  online = true;
  await api.kirimAntrean();
  expect(hasil).toEqual([{ total: 100 }]);
  expect(dikirim[0][0]).toBe("/api/sesi/5/jawab");
  expect(dikirim[0][1]).toEqual({ soalId: 11, pilihan: "persuasif", koin: 3 });
  expect(isiAntrean(s, 5)).toEqual([]);
});

it("galat server 5xx juga masuk antrean", async () => {
  const s = penyimpanan();
  const api = buatApi({ fetchImpl: () => Promise.resolve(jsonRes(503, {})), simpan: s, intervalMs: 0 });
  expect(await api.jawab(5, 11, "a", 0)).toBe(null);
  expect(isiAntrean(s, 5)).toHaveLength(1);
});

it("409 tidak masuk antrean", async () => {
  const s = penyimpanan();
  const api = buatApi({ fetchImpl: () => Promise.resolve(jsonRes(409, { error: "Sesi sudah ditutup guru", ringkasan: { total: 5 } })), simpan: s, intervalMs: 0 });
  expect(await api.jawab(5, 11, "a", 0)).toEqual({ status: 409, error: "Sesi sudah ditutup guru", ringkasan: { total: 5 } });
  expect(isiAntrean(s, 5)).toEqual([]);
});

it("antrean bertahan setelah muat ulang", async () => {
  const s = penyimpanan();
  await buatApi({ fetchImpl: putus, simpan: s, intervalMs: 0 }).jawab(7, 2, "x", 1);
  const api2 = buatApi({ fetchImpl: () => Promise.resolve(jsonRes(200, { ok: 1 })), simpan: s, intervalMs: 0 });
  const hasil = [];
  api2.onHasilTertunda((h) => hasil.push(h));
  await api2.kirimAntrean();
  expect(hasil).toEqual([{ ok: 1 }]);
  expect(isiAntrean(s, 7)).toEqual([]);
});

it("soal yang sama tidak dobel di antrean", async () => {
  const s = penyimpanan();
  const api = buatApi({ fetchImpl: putus, simpan: s, intervalMs: 0 });
  await api.jawab(5, 11, "a", 0);
  await api.jawab(5, 11, "a", 0);
  expect(isiAntrean(s, 5)).toHaveLength(1);
});

it("token tersimpan dan dikirim sebagai Bearer", async () => {
  const s = penyimpanan();
  let header = null;
  const api = buatApi({ fetchImpl: (u, init) => ((header = init.headers.authorization), Promise.resolve(jsonRes(200, {}))), simpan: s, intervalMs: 0 });
  api.setToken("abc");
  expect(buatApi({ fetchImpl: putus, simpan: s, intervalMs: 0 }).token()).toBe("abc");
  await api.status(3);
  expect(header).toBe("Bearer abc");
  api.hapusToken();
  expect(api.token()).toBe(null);
});

it("galat API selain jawab dilempar sebagai {status, ...body}", async () => {
  const api = buatApi({ fetchImpl: () => Promise.resolve(jsonRes(404, { error: "Kode tidak ditemukan atau sesi sudah ditutup" })), simpan: penyimpanan(), intervalMs: 0 });
  await expect(api.cek("1234")).rejects.toEqual({ status: 404, error: "Kode tidak ditemukan atau sesi sudah ditutup" });
});

it("penyimpanan yang melempar galat tidak merusak", async () => {
  const rusak = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); }, removeItem() { throw new Error("x"); }, key() { throw new Error("x"); }, get length() { throw new Error("x"); } };
  const api = buatApi({ fetchImpl: putus, simpan: rusak, intervalMs: 0 });
  expect(api.token()).toBe(null);
  expect(await api.jawab(1, 1, "a", 0)).toBe(null);
});

// Server tiruan yang menolak jawaban di luar urutan, seperti /api/sesi/:id/jawab.
function serverUrut(urutan) {
  let posisi = 0;
  const diterima = [];
  return {
    diterima,
    jawab(body) {
      if (body.soalId !== urutan[posisi]) return jsonRes(409, { error: "Soal tidak sesuai urutan" });
      posisi++;
      diterima.push(body.soalId);
      return jsonRes(200, { soalId: body.soalId, posisi });
    },
  };
}

it("jawaban baru antre di belakang jawaban lama yang tertunda (urutan terjaga)", async () => {
  const s = penyimpanan();
  const srv = serverUrut([1, 2]);
  let online = false;
  const api = buatApi({ fetchImpl: (u, init) => (online ? Promise.resolve(srv.jawab(JSON.parse(init.body))) : putus()), simpan: s, intervalMs: 0 });
  const tertunda = [];
  api.onHasilTertunda((h) => tertunda.push(h.soalId));
  expect(await api.jawab(5, 1, "a", 0)).toBe(null);
  online = true; // sinyal kembali sebelum flush berkala
  const h2 = await api.jawab(5, 2, "b", 0);
  expect(srv.diterima).toEqual([1, 2]);
  expect(h2).toEqual({ soalId: 2, posisi: 2 });
  expect(tertunda).toEqual([1]);
  expect(isiAntrean(s, 5)).toEqual([]);
});

it("permintaan yang menggantung tidak disalip jawaban berikutnya", async () => {
  const s = penyimpanan();
  const srv = serverUrut([1, 2]);
  let lepasPertama;
  let panggilan = 0;
  const api = buatApi({
    fetchImpl: (u, init) => {
      panggilan++;
      if (panggilan === 1) return new Promise((_, tolak) => { lepasPertama = () => tolak(new TypeError("Failed to fetch")); });
      return Promise.resolve(srv.jawab(JSON.parse(init.body)));
    },
    simpan: s,
    intervalMs: 0,
  });
  const j1 = api.jawab(5, 1, "a", 0);
  await Promise.resolve();
  const j2 = api.jawab(5, 2, "b", 0);
  await Promise.resolve();
  expect(srv.diterima).toEqual([]); // soal 2 tidak boleh terkirim selama soal 1 masih di jalan
  lepasPertama();
  expect(await j1).toBe(null);
  expect(await j2).toBe(null);
  expect(isiAntrean(s, 5).map((x) => x.soalId)).toEqual([1, 2]);
  await api.kirimAntrean();
  expect(srv.diterima).toEqual([1, 2]);
});

describe("akhirPutaran", () => {
  it("409 dengan ringkasan mengakhiri putaran", async () => {
    const { akhirPutaran } = await import("../../public/js/api.js");
    expect(akhirPutaran({ status: 409, error: "Sesi sudah ditutup guru", ringkasan: { total: 1 } })).toBe(true);
  });
  it("409 tanpa ringkasan (di luar urutan) tidak mengakhiri putaran", async () => {
    const { akhirPutaran } = await import("../../public/js/api.js");
    expect(akhirPutaran({ status: 409, error: "Soal tidak sesuai urutan" })).toBe(false);
    expect(akhirPutaran({ soalId: 1, benar: true })).toBe(false);
    expect(akhirPutaran(null)).toBe(false);
  });
});
