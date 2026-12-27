// Alur siswa: kode → nama → PIN → lobi → lari → hasil.
import { buatApi, akhirPutaran } from "./api.js";
import { loadThree, adaWebGL, PESAN_TANPA_3D } from "./three-loader.js";
import { mulaiPermainan, siapkanHuruf } from "./game/permainan.js";

const api = buatApi();
const app = document.getElementById("app");
const wadah = document.getElementById("wadah");
const NAMA_TINGKAT = { pemula: "Pemula", menengah: "Menengah", mahir: "Mahir" };
let pollTimer = 0;
let permainan = null;

function el(tag, attr = {}, ...anak) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (k === "class") e.className = v;
    else if (k === "teks") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  e.append(...anak.filter(Boolean));
  return e;
}

function layar(...isi) {
  clearTimeout(pollTimer);
  wadah.hidden = true;
  app.hidden = false;
  app.replaceChildren(el("div", { class: "kartu tumpuk" }, ...isi));
  const fokus = app.querySelector("input");
  if (fokus) fokus.focus();
}

const judul = () => el("h1", { teks: "Lari Kata" });
const galatEl = () => el("p", { class: "galat", role: "alert" });
const pesanGalat = (e, cadangan) => (e && e.error ? e.error : e && e.status ? cadangan : "Tidak ada sinyal. Periksa internet lalu coba lagi.");
const infoSesi = (s) => el("p", { class: "info", teks: `${s.rombel.nama} · Bab ${s.bab.nomor} ${s.bab.judul} · ${NAMA_TINGKAT[s.tingkat] || s.tingkat}` });

// 1. Kode sesi
function layarKode(pesan) {
  const input = el("input", { class: "isian kode", inputmode: "numeric", maxlength: "4", autocomplete: "off", "aria-label": "Kode sesi", placeholder: "0000" });
  const galat = galatEl();
  if (pesan) galat.textContent = pesan;
  const tombol = el("button", { class: "tombol lebar", type: "submit", teks: "Masuk" });
  const form = el("form", { class: "tumpuk" }, input, galat, tombol);
  input.addEventListener("input", () => { input.value = input.value.replace(/\D/g, "").slice(0, 4); });
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (input.value.length !== 4) { galat.textContent = "Kode terdiri dari 4 angka."; return; }
    tombol.disabled = true;
    try {
      const s = await api.cek(input.value);
      if (s.kamu) layarKamu(s);
      else layarNama(s);
    } catch (e) {
      galat.textContent = pesanGalat(e, "Kode tidak bisa dicek. Coba lagi.");
      tombol.disabled = false;
    }
  });
  layar(judul(), el("p", { class: "sub", teks: "Masukkan kode dari guru" }), form);
}

// 2a. HP ini sudah ingat siswanya
function layarKamu(s) {
  layar(
    judul(),
    infoSesi(s),
    el("h2", { teks: `Masuk sebagai ${s.kamu.nama}?` }),
    el("button", { class: "tombol lebar", teks: "Ya, itu aku", onclick: () => gabungLalu(s, s.kamu) }),
    el("button", { class: "tombol kedua lebar", teks: "Bukan, ganti akun", onclick: () => { api.hapusToken(); layarNama({ ...s, kamu: null }); } }),
  );
}

// 2b. Pilih nama
function layarNama(s) {
  const cari = el("input", { class: "isian", placeholder: "Cari namamu", "aria-label": "Cari namamu", autocomplete: "off" });
  const daftar = el("div", { class: "daftar-nama" });
  const isi = () => {
    const q = cari.value.trim().toLowerCase();
    daftar.replaceChildren(
      ...s.siswa.filter((x) => x.nama.toLowerCase().includes(q)).map((x) => el("button", { type: "button", teks: x.nama, onclick: () => layarPin(s, x) })),
    );
    if (!daftar.children.length) daftar.append(el("p", { class: "catatan", teks: "Nama tidak ada. Bilang ke guru." }));
  };
  cari.addEventListener("input", isi);
  isi();
  layar(judul(), infoSesi(s), el("h2", { teks: "Pilih namamu" }), cari, daftar, el("button", { class: "tombol kedua lebar", teks: "Ganti kode", onclick: () => layarKode() }));
}

// 3. PIN
function layarPin(s, siswa) {
  const baru = !siswa.punyaPin;
  const pin = el("input", { class: "isian kode", type: "password", inputmode: "numeric", maxlength: "4", autocomplete: "off", "aria-label": baru ? "Buat PIN 4 angka" : "Masukkan PIN" });
  const ulang = baru ? el("input", { class: "isian kode", type: "password", inputmode: "numeric", maxlength: "4", autocomplete: "off", "aria-label": "Ulangi PIN" }) : null;
  for (const i of [pin, ulang].filter(Boolean)) i.addEventListener("input", () => { i.value = i.value.replace(/\D/g, "").slice(0, 4); });
  const galat = galatEl();
  const tombol = el("button", { class: "tombol lebar", type: "submit", teks: "Masuk" });
  const form = el(
    "form",
    { class: "tumpuk" },
    el("label", { teks: baru ? "Buat PIN 4 angka (ingat baik-baik)" : "Masukkan PIN" }),
    pin,
    baru && el("label", { teks: "Ulangi PIN" }),
    ulang,
    galat,
    tombol,
  );
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!/^\d{4}$/.test(pin.value)) { galat.textContent = "PIN harus 4 angka."; return; }
    if (baru && pin.value !== ulang.value) { galat.textContent = "PIN yang diulang tidak sama."; return; }
    tombol.disabled = true;
    try {
      const r = await api.masuk(s.sesiId, siswa.id, pin.value);
      api.setToken(r.token);
      gabungLalu(s, r.siswa);
    } catch (e) {
      galat.textContent = e && e.status === 401 ? `PIN salah. Sisa ${e.sisaCoba} kali coba.` : pesanGalat(e, "Gagal masuk. Coba lagi.");
      tombol.disabled = false;
      pin.value = "";
    }
  });
  layar(judul(), el("h2", { teks: siswa.nama }), form, el("button", { class: "tombol kedua lebar", teks: "Bukan namaku", onclick: () => layarNama(s) }));
}

// 4. Gabung lalu lobi
async function gabungLalu(s, siswa) {
  try {
    await api.gabung(s.sesiId);
  } catch (e) {
    if (e && e.status === 401) { api.hapusToken(); layarNama({ ...s, kamu: null }); return; }
    layarKode(pesanGalat(e, "Gagal bergabung. Coba lagi."));
    return;
  }
  layarLobi(s, siswa);
}

function layarLobi(s, siswa) {
  const status = el("p", { class: "sub denyut", teks: "Tunggu guru menekan Mulai." });
  const peringatan = adaWebGL() ? [] : [el("p", { class: "galat", teks: PESAN_TANPA_3D })];
  layar(judul(), el("h2", { teks: `Halo, ${siswa.nama}!` }), infoSesi(s), ...peringatan, status);
  const cek = async () => {
    try {
      const st = await api.status(s.sesiId);
      if (st.selesai || st.status === "selesai") return tampilkanHasil(s, null);
      if (st.status === "main") return mainkan(s, siswa);
      status.textContent = "Tunggu guru menekan Mulai.";
    } catch (e) {
      status.textContent = "Sinyal putus, mencoba lagi…";
    }
    pollTimer = setTimeout(cek, 2000);
  };
  cek();
}

// 5. Lari
function layarTanpa3D() {
  wadah.replaceChildren();
  wadah.hidden = true;
  app.hidden = false;
  layar(judul(), el("p", { class: "galat", teks: PESAN_TANPA_3D }), el("button", { class: "tombol lebar", teks: "Muat ulang", onclick: () => location.reload() }));
}

async function mainkan(s, siswa) {
  if (!adaWebGL()) return layarTanpa3D();
  layar(judul(), el("p", { class: "sub denyut", teks: "Menyiapkan pasar…" }));
  let THREE, paket;
  try {
    [{ THREE }, paket] = await Promise.all([loadThree(), api.paket(s.sesiId), siapkanHuruf()]);
  } catch (e) {
    const gagal3D = e instanceof Error && /3D/.test(e.message);
    layar(
      judul(),
      el("p", { class: "galat", teks: gagal3D ? "Gagal memuat 3D. Periksa sinyal lalu muat ulang." : pesanGalat(e, "Gagal mengambil soal.") }),
      el("button", { class: "tombol lebar", teks: "Muat ulang", onclick: () => location.reload() }),
    );
    return;
  }
  if (!paket.soal.length) return tampilkanHasil(s, null);
  app.hidden = true;
  wadah.hidden = false;
  let berhenti = false;
  let cekTutup = 0;
  const akhiri = (ringkasan, catatan) => {
    if (berhenti) return;
    berhenti = true;
    clearInterval(cekTutup);
    permainan && permainan.hentikan();
    permainan = null;
    tampilkanHasil(s, ringkasan, catatan);
  };
  api.onHasilTertunda((h) => { if (permainan && h && h.soalId) permainan.terapkanHasil(h); });
  try {
    permainan = mulaiPermainan({
      wadah,
      THREE,
      tingkat: paket.tingkat,
      jumlahSoal: paket.jumlahSoal,
      soal: paket.soal,
      nomorAwal: paket.posisi + 1,
      nyawaAwal: paket.nyawa,
      totalAwal: paket.total,
      kirimJawaban: async (soalId, pilihan, koin) => {
        const h = await api.jawab(s.sesiId, soalId, pilihan, koin);
        if (h && h.status === 409) {
          akhiri(h.ringkasan || null, h.error === "Sesi sudah ditutup guru" ? "Sesi sudah ditutup guru." : h.error);
          return undefined;
        }
        return h;
      },
      onSelesai: () => akhiri(null),
    });
  } catch (e) {
    berhenti = true;
    return layarTanpa3D();
  }
  // Kalau guru menutup sesi di tengah lari, pindah ke ringkasan tanpa menunggu gerbang berikutnya.
  cekTutup = setInterval(async () => {
    try {
      const st = await api.status(s.sesiId);
      if (st.status === "selesai" && !st.selesai) akhiri(null, "Sesi sudah ditutup guru.");
    } catch (e) { /* sinyal putus: coba lagi nanti */ }
  }, 4000);
}

// 6. Hasil
async function tampilkanHasil(s, ringkasan, catatan) {
  if (!ringkasan) {
    layar(judul(), el("p", { class: "sub denyut", teks: "Mengirim jawaban terakhir…" }));
    for (;;) {
      try {
        await api.kirimAntrean();
        ringkasan = await api.ringkasan(s.sesiId);
        break;
      } catch (e) {
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }
  const r = ringkasan;
  const daftar = r.salah.length
    ? [el("h2", { teks: "Yang perlu diulang" }), ...r.salah.map((w) =>
        el("div", { class: "ulang" },
          el("p", { class: "q", teks: w.teks }),
          el("p", { class: "tidak", teks: "Jawabanmu: " + w.pilihanmu }),
          el("p", { class: "ya", teks: "Jawaban benar: " + w.jawabanBenar }),
          w.penjelasan && el("p", { class: "e", teks: w.penjelasan })))]
    : [el("h2", { teks: "Semua benar. Mantap!" })];
  layar(
    el("h1", { teks: "Selesai!" }),
    catatan && el("p", { class: "info", teks: catatan }),
    el("p", { class: "sub", teks: `Benar ${r.benar} dari ${r.dijawab} soal.` }),
    el("div", { class: "statistik" },
      el("div", {}, el("b", { teks: String(r.total) }), el("span", { teks: "Skor" })),
      el("div", {}, el("b", { teks: `${r.benar}/${r.dijawab}` }), el("span", { teks: "Benar" })),
      el("div", {}, el("b", { teks: String(r.koin) }), el("span", { teks: "Koin" }))),
    el("p", { class: "info", teks: "Lihat peringkat di layar depan." }),
    ...daftar,
    el("button", { class: "tombol kedua lebar", teks: "Ganti akun", onclick: () => { api.hapusToken(); layarKode(); } }),
  );
}

layarKode();
