// Memuat Three.js dari beberapa CDN secara berurutan.
export const THREE_URLS = [
  "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.module.min.js",
  "https://unpkg.com/three@0.160.0/build/three.module.min.js",
];

function denganBatasWaktu(janji, ms) {
  let t;
  const habis = new Promise((_, tolak) => { t = setTimeout(() => tolak(new Error("waktu habis")), ms); });
  return Promise.race([janji, habis]).finally(() => clearTimeout(t));
}

export async function loadThree({ urls = THREE_URLS, importer = (u) => import(u), timeoutMs = 8000 } = {}) {
  for (const url of urls) {
    try {
      const THREE = await denganBatasWaktu(Promise.resolve().then(() => importer(url)), timeoutMs);
      return { THREE, url };
    } catch (e) {
      // coba CDN berikutnya
    }
  }
  throw new Error("Gagal memuat 3D");
}

// Pesan untuk HP yang tidak bisa menampilkan 3D.
export const PESAN_TANPA_3D = "HP ini tidak bisa menampilkan 3D (WebGL mati). Coba buka di Chrome versi terbaru, atau main pakai HP teman.";

// Cek apakah peramban bisa membuat konteks WebGL, sebelum dunia 3D dibuat.
export function adaWebGL(dok = document) {
  try {
    const c = dok.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) {
    return false;
  }
}
