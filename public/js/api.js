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

  async function kirimAntrean() {
    if (sedangKirim) return;
    sedangKirim = true;
    try {
      for (const [sesiId, daftar] of antrean) {
        while (daftar.length) {
          const it = daftar[0];
          let r;
          try {
            r = await panggil("POST", `/api/sesi/${it.sesiId}/jawab`, { soalId: it.soalId, pilihan: it.pilihan, koin: it.koin });
          } catch (e) {
            return; // masih tanpa sinyal
          }
          if (r.status >= 500) return;
          daftar.shift();
          simpanAntrean(sesiId);
          if (r.ok) for (const f of pendengar) f(r.isi);
        }
      }
    } finally {
      sedangKirim = false;
    }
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
      const item = { sesiId, soalId, pilihan, koin };
      let r;
      try {
        r = await panggil("POST", `/api/sesi/${sesiId}/jawab`, { soalId, pilihan, koin });
      } catch (e) {
        masukkan(item);
        return null;
      }
      if (r.status >= 500) { masukkan(item); return null; }
      if (r.status === 409) return { status: 409, ...r.isi };
      if (!r.ok) throw { status: r.status, ...r.isi };
      return r.isi;
    },
    onHasilTertunda: (f) => pendengar.push(f),
    kirimAntrean,
    adaAntrean: () => [...antrean.values()].some((d) => d.length > 0),
  };
}
