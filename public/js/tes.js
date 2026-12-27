import { loadThree, THREE_URLS, adaWebGL, PESAN_TANPA_3D } from "./three-loader.js";

const daftar = document.getElementById("daftar");

function baris(label) {
  const li = document.createElement("li");
  const a = document.createElement("span");
  a.textContent = label;
  const b = document.createElement("span");
  b.className = "status tunggu";
  b.textContent = "… mengecek";
  li.append(a, b);
  daftar.append(li);
  return (ok) => {
    b.className = "status " + (ok ? "bisa" : "blokir");
    b.textContent = ok ? "✔ bisa" : "✘ diblokir";
    return ok;
  };
}

async function cekServer() {
  try {
    const r = await fetch("/api/ping", { cache: "no-store" });
    return r.ok && (await r.json()).ok === true;
  } catch {
    return false;
  }
}

async function cekHuruf() {
  if (!document.fonts) return false;
  try {
    const hasil = await Promise.race([
      document.fonts.load('800 20px "Baloo 2"'),
      new Promise((r) => setTimeout(() => r([]), 5000)),
    ]);
    return hasil.length > 0;
  } catch {
    return false;
  }
}

const namaCdn = (u) => new URL(u).host;

async function jalankan() {
  const tServer = baris("Server Lari Kata");
  const tCdn = THREE_URLS.map((u) => [u, baris("Mesin 3D dari " + namaCdn(u))]);
  const tHuruf = baris("Huruf Baloo 2");
  const tGl = baris("Tampilan 3D (WebGL) di perangkat ini");

  const server = tServer(await cekServer());
  const cdn = await Promise.all(tCdn.map(async ([u, set]) => set(await loadThree({ urls: [u] }).then(() => true, () => false))));
  const huruf = tHuruf(await cekHuruf());
  const gl = tGl(adaWebGL());

  const ringkas = document.getElementById("ringkasan");
  if (!gl) {
    ringkas.textContent = PESAN_TANPA_3D;
    ringkas.className = "blokir";
  } else if (server && cdn.some(Boolean)) {
    ringkas.textContent = "Siap dipakai main" + (huruf ? "." : " (huruf diganti huruf bawaan HP, tidak masalah).");
    ringkas.className = "bisa";
  } else if (!server) {
    ringkas.textContent = "Server tidak terjangkau dari jaringan ini.";
    ringkas.className = "blokir";
  } else {
    ringkas.textContent = "Mesin 3D diblokir di jaringan ini. Kirim tangkapan layar ini.";
    ringkas.className = "blokir";
  }
  document.getElementById("waktu").textContent = "Dicek: " + new Date().toLocaleString("id-ID");
}

jalankan();
