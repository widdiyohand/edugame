// Klien API untuk siswa, dengan antrean jawaban saat sinyal putus.
const KUNCI_TOKEN = "lk_token";
const AWALAN_ANTREAN = "lk_antrean_";

function aman(fn, cadangan) {
  try { return fn(); } catch (e) { return cadangan; }
}

export function buatApi({ fetchImpl = (...a) => fetch(...a), simpan = globalThis.localStorage, intervalMs = 3000 } = {}) {
  const antrean = new Map(); // sesiId → [{sesiId, soalId, pilihan, koin}]
  const pendengar = [];
  let sedangKirim = false;

  // Muat antrean yang tersisa dari kunjungan sebelumnya.
  aman(() => {
    for (let i = 0; i < simpan.length; i++) {
      const k = simpan.key(i);
      if (k && k.startsWith(AWALAN_ANTREAN)) {
        const isi = JSON.parse(simpan.getItem(k) || "[]");
        if (Array.isArray(isi) && isi.length) antrean.set(Number(k.slice(AWALAN_ANTREAN.length)), isi);
      }
    }
  });

  const simpanAntrean = (sesiId) =>
    aman(() => {
      const isi = antrean.get(sesiId) || [];
      if (isi.length) simpan.setItem(AWALAN_ANTREAN + sesiId, JSON.stringify(isi));
      else simpan.removeItem(AWALAN_ANTREAN + sesiId);
    });

  const token = () => aman(() => simpan.getItem(KUNCI_TOKEN), null) || null;

  async function panggil(method, path, body) {
    const headers = { "content-type": "application/json" };
    const t = token();
    if (t) headers.authorization = "Bearer " + t;
    const r = await fetchImpl(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
    let isi = {};
    try { isi = await r.json(); } catch (e) { /* bukan JSON */ }
    return { status: r.status, ok: r.ok, isi };
  }

  async function biasa(method, path, body) {
    const r = await panggil(method, path, body);
    if (!r.ok) throw { status: r.status, ...r.isi };
    return r.isi;
  }

  function masukkan(item) {
    const daftar = antrean.get(item.sesiId) || [];
    if (!daftar.some((x) => x.soalId === item.soalId)) daftar.push(item);
    antrean.set(item.sesiId, daftar);
    simpanAntrean(item.sesiId);
  }

  // Semua jawaban lewat satu antrean berurutan, dengan paling banyak satu permintaan di jalan.
  // Jawaban ditulis ke antrean SEBELUM dikirim, jadi jawaban berikutnya tidak bisa menyalip.
  const menunggu = new Set(); // kunci "sesi:soal" yang hasilnya ditunggu langsung oleh jawab()
  const hasilLangsung = new Map();
  let janjiKirim = null;
  const kunci = (sesiId, soalId) => sesiId + ":" + soalId;

  async function kuras() {
    for (const [sesiId, daftar] of antrean) {
      while (daftar.length) {
        const it = daftar[0];
        let r;
        try {
          r = await panggil("POST", `/api/sesi/${it.sesiId}/jawab`, { soalId: it.soalId, pilihan: it.pilihan, koin: it.koin });
        } catch (e) {
          return false; // masih tanpa sinyal
        }
        if (r.status >= 500) return false;
        daftar.shift();
        simpanAntrean(sesiId);
        const k = kunci(it.sesiId, it.soalId);
        if (menunggu.has(k)) hasilLangsung.set(k, r);
        else if (r.ok) for (const f of pendengar) f(r.isi);
      }
    }
    return true;
  }

  function kirimAntrean() {
    if (!janjiKirim) janjiKirim = kuras().finally(() => { janjiKirim = null; });
    return janjiKirim;
  }

  if (intervalMs > 0) {
    setInterval(kirimAntrean, intervalMs);
    if (typeof window !== "undefined") window.addEventListener("online", kirimAntrean);
  }

  return {
    token,
    setToken: (t) => aman(() => simpan.setItem(KUNCI_TOKEN, t)),
    hapusToken: () => aman(() => simpan.removeItem(KUNCI_TOKEN)),
    cek: (kode) => biasa("POST", "/api/sesi/cek", { kode }),
    masuk: (sesiId, siswaId, pin) => biasa("POST", "/api/siswa/masuk", { sesiId, siswaId, pin }),
    gabung: (sesiId) => biasa("POST", `/api/sesi/${sesiId}/gabung`),
    status: (sesiId) => biasa("GET", `/api/sesi/${sesiId}/status`),
    paket: (sesiId) => biasa("GET", `/api/sesi/${sesiId}/paket`),
    ringkasan: (sesiId) => biasa("GET", `/api/sesi/${sesiId}/ringkasan`),
    async jawab(sesiId, soalId, pilihan, koin) {
      const k = kunci(sesiId, soalId);
      masukkan({ sesiId, soalId, pilihan, koin });
      menunggu.add(k);
      try {
        // Dua putaran: kalau kita ikut pengiriman yang sudah hampir selesai, ulang sekali untuk jawaban ini.
        for (let i = 0; i < 2; i++) {
          const lancar = await kirimAntrean();
          if (hasilLangsung.has(k)) {
            const r = hasilLangsung.get(k);
            hasilLangsung.delete(k);
            if (r.status === 409) return { status: 409, ...r.isi };
            if (!r.ok) throw { status: r.status, ...r.isi };
            return r.isi;
          }
          if (!lancar) return null; // tertunda; hasilnya datang lewat onHasilTertunda
        }
        return null;
      } finally {
        menunggu.delete(k);
      }
    },
    onHasilTertunda: (f) => pendengar.push(f),
    kirimAntrean,
    adaAntrean: () => [...antrean.values()].some((d) => d.length > 0),
  };
}

// Balasan jawab yang mengakhiri putaran: hanya 409 yang membawa ringkasan (sesi ditutup / putaran selesai).
export function akhirPutaran(h) {
  return Boolean(h && h.status === 409 && h.ringkasan);
}
