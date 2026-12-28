// Halaman guru: penyiapan/masuk, tab Sesi, tab Siswa, tab Soal.
import { tabSoalIsi } from "./guru-soal.js";

const app = document.getElementById("app");
const banner = document.getElementById("banner");
const tombolKeluar = document.getElementById("keluar");
const ROMAWI = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const TINGKAT = [
  ["pemula", "Pemula", "Lari pelan, waktu baca panjang"],
  ["menengah", "Menengah", "Lebih cepat"],
  ["mahir", "Mahir", "Secepat versi coba"],
];
let tab = "sesi";
let pollTimer = 0;
let catatanSesi = "";

function el(tag, attr = {}, ...anak) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "teks") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...anak.filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}

async function api(method, path, body) {
  let r;
  try {
    r = await fetch(path, { method, credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (e) {
    throw { status: 0, error: "Tidak ada sinyal. Periksa internet lalu coba lagi." };
  }
  let isi = {};
  try { isi = await r.json(); } catch (e) { /* kosong */ }
  if (r.status === 401 && !path.startsWith("/api/guru/login") && !path.startsWith("/api/guru/setup")) {
    mulai();
    throw { status: 401, error: isi.error || "Silakan masuk sebagai guru" };
  }
  if (!r.ok) throw { status: r.status, ...isi };
  return isi;
}

function galat(e) {
  banner.querySelector("span").textContent = (e && e.error) || "Terjadi kesalahan. Coba lagi.";
  banner.hidden = false;
}
banner.querySelector("button").addEventListener("click", () => { banner.hidden = true; });

/**
 * Dialog konfirmasi. Dengan `cocok`, guru harus mengetik teks itu dulu (huruf besar-kecil dan spasi
 * tidak dihitung); hasilnya teks yang diketik. Tanpa `cocok`, hasilnya true. Batal → false.
 */
function konfirmasi(teks, label = "Ya", cocok = null) {
  const d = document.getElementById("dialog");
  document.getElementById("dialog-teks").textContent = teks;
  const ya = document.getElementById("dialog-ya");
  const batal = document.getElementById("dialog-batal");
  const ketik = document.getElementById("konfirmasi-nama");
  const sama = () => rapikanNama(ketik.value).toLowerCase() === rapikanNama(cocok).toLowerCase();
  ya.textContent = label;
  ketik.value = "";
  ketik.hidden = cocok === null;
  ya.disabled = cocok !== null;
  ketik.oninput = () => { ya.disabled = !sama(); };
  ketik.onkeydown = (ev) => { if (ev.key === "Enter" && !ya.disabled) ya.click(); };
  d.hidden = false;
  (cocok === null ? ya : ketik).focus();
  return new Promise((selesai) => {
    const tutup = (hasil) => {
      d.hidden = true;
      ya.onclick = batal.onclick = ketik.oninput = ketik.onkeydown = null;
      ya.disabled = false;
      selesai(hasil);
    };
    ya.onclick = () => tutup(cocok === null ? true : ketik.value);
    batal.onclick = () => tutup(false);
  });
}

function rapikanNama(v) {
  return String(v ?? "").replace(/\s+/g, " ").trim();
}

function tampil(...isi) {
  clearTimeout(pollTimer);
  app.replaceChildren(...isi.filter(Boolean));
}

// ---------- Penyiapan dan masuk ----------
// Kotak password dengan tombol Lihat/Sembunyikan di dalamnya.
function denganLihat(kotak) {
  const tombol = el("button", { type: "button", class: "lihat-pw", "aria-controls": kotak.id, "aria-pressed": "false", teks: "Lihat" });
  tombol.addEventListener("click", () => {
    const tampak = kotak.type === "password";
    kotak.type = tampak ? "text" : "password";
    tombol.textContent = tampak ? "Sembunyikan" : "Lihat";
    tombol.setAttribute("aria-pressed", String(tampak));
    kotak.focus();
  });
  return el("div", { class: "kotak-pw" }, kotak, tombol);
}

function layarSetup() {
  const kode = el("input", { class: "isian", id: "kode-penyiapan", autocomplete: "off" });
  const pw = el("input", { class: "isian", type: "password", id: "password", autocomplete: "new-password" });
  const pw2 = el("input", { class: "isian", type: "password", id: "password2", autocomplete: "new-password" });
  const pesan = el("p", { class: "galat" });
  const form = el("form", { class: "form" },
    el("label", { for: "kode-penyiapan", teks: "Kode penyiapan" }), kode,
    el("label", { for: "password", teks: "Password (minimal 8 karakter)" }), denganLihat(pw),
    el("label", { for: "password2", teks: "Ulangi password" }), denganLihat(pw2),
    pesan,
    el("button", { class: "tombol", type: "submit", teks: "Siapkan" }));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (pw.value !== pw2.value) { pesan.textContent = "Password yang diulang tidak sama."; return; }
    try {
      await api("POST", "/api/guru/setup", { kodePenyiapan: kode.value.trim(), password: pw.value });
      mulai();
    } catch (e) { pesan.textContent = e.error || "Gagal menyiapkan."; }
  });
  tampil(el("div", { class: "kartu" }, el("h1", { teks: "Siapkan halaman guru" }), el("p", { class: "sub", teks: "Masukkan kode penyiapan dari Claude, lalu buat password untuk halaman guru." }), form));
}

function layarMasuk() {
  const pw = el("input", { class: "isian", type: "password", id: "password", autocomplete: "current-password" });
  const pesan = el("p", { class: "galat" });
  const form = el("form", { class: "form" }, el("label", { for: "password", teks: "Password" }), denganLihat(pw), pesan, el("button", { class: "tombol", type: "submit", teks: "Masuk" }));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try {
      await api("POST", "/api/guru/login", { password: pw.value });
      mulai();
    } catch (e) { pesan.textContent = e.error || "Gagal masuk."; }
  });
  tampil(el("div", { class: "kartu" }, el("h1", { teks: "Masuk guru" }), form));
}

// ---------- Utama ----------
function layarUtama() {
  tombolKeluar.hidden = false;
  const tabSesi = el("button", { type: "button", role: "tab", "aria-selected": String(tab === "sesi"), teks: "Sesi", onclick: () => { tab = "sesi"; layarUtama(); } });
  const tabSiswa = el("button", { type: "button", role: "tab", "aria-selected": String(tab === "siswa"), teks: "Siswa", onclick: () => { tab = "siswa"; layarUtama(); } });
  const tabSoal = el("button", { type: "button", role: "tab", "aria-selected": String(tab === "soal"), teks: "Soal", onclick: () => { tab = "soal"; layarUtama(); } });
  const isi = el("div");
  tampil(el("div", { class: "tab", role: "tablist" }, tabSesi, tabSiswa, tabSoal), isi);
  if (tab === "sesi") tabSesiIsi(isi);
  else if (tab === "siswa") tabSiswaIsi(isi);
  else tabSoalIsi(isi, { el, api, galat, konfirmasi });
}

// ---------- Tab Siswa ----------
let rombelTerpilih = null;

async function tabSiswaIsi(wadah) {
  let rombel;
  try { rombel = (await api("GET", "/api/guru/rombel")).rombel; } catch (e) { return galat(e); }
  if (rombelTerpilih && !rombel.some((r) => r.id === rombelTerpilih)) rombelTerpilih = null;
  const nama = el("input", { class: "isian", id: "nama-rombel", placeholder: "misalnya X TKJ 1" });
  const kelas = el("select", { class: "isian", id: "kelas-rombel", "aria-label": "Kelas" }, ...["X", "XI", "XII"].map((k) => el("option", { value: k, teks: "Kelas " + k })));
  const formRombel = el("form", { class: "baris" }, nama, kelas, el("button", { class: "tombol", type: "submit", teks: "Tambah rombel" }));
  formRombel.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try {
      const r = await api("POST", "/api/guru/rombel", { nama: nama.value, kelas: kelas.value });
      rombelTerpilih = r.id;
      tabSiswaIsi(wadah);
    } catch (e) { galat(e); }
  });
  const kartu = rombel.map((r) =>
    el("button", { type: "button", class: "rombel", "aria-pressed": String(r.id === rombelTerpilih), onclick: () => { rombelTerpilih = r.id; tabSiswaIsi(wadah); } },
      el("b", { teks: r.nama }), el("span", { teks: `Kelas ${r.kelas} · ${r.jumlahSiswa} siswa` })));
  const detail = el("div");
  wadah.replaceChildren(
    el("section", { class: "panel" }, el("h2", { teks: "Rombel" }), rombel.length ? el("div", { class: "kisi" }, ...kartu) : el("p", { class: "sub", teks: "Belum ada rombel. Tambahkan di bawah." }),
      el("h3", { teks: "Tambah rombel" }), formRombel),
    detail,
  );
  if (rombelTerpilih) await detailRombel(detail, rombel.find((r) => r.id === rombelTerpilih), wadah);
}

async function detailRombel(wadah, rombel, wadahTab) {
  let siswa;
  try { siswa = (await api("GET", `/api/guru/rombel/${rombel.id}/siswa`)).siswa; } catch (e) { return galat(e); }
  const teks = el("textarea", { class: "isian", id: "tempel-nama", placeholder: "Budi Santoso\nSiti Aminah\n…" });
  const hasil = el("p", { class: "catatan-ok", hidden: true });
  const formTempel = el("form", { class: "form" },
    el("label", { for: "tempel-nama", teks: "Tempel daftar nama dari Excel (satu nama per baris)" }), teks,
    el("div", { class: "baris" }, el("button", { class: "tombol", type: "submit", teks: "Tambahkan" })), hasil);
  formTempel.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try {
      const r = await api("POST", `/api/guru/rombel/${rombel.id}/siswa`, { teks: teks.value });
      await tabSiswaIsi(wadahTab);
      const ok = document.querySelector(".catatan-ok");
      if (ok) { ok.textContent = `${r.ditambah} nama ditambahkan, ${r.dilewati} dilewati (sudah ada).`; ok.hidden = false; }
    } catch (e) { galat(e); }
  });
  const lencana = (s) => (s.terkunci ? el("span", { class: "lencana kunci", teks: "Terkunci" }) : s.punyaPin ? el("span", { class: "lencana ok", teks: "Sudah" }) : el("span", { class: "lencana", teks: "Belum dibuat" }));
  const baris = siswa.map((s) => {
    const tdNama = el("td", { class: "nama-siswa", teks: s.nama });
    const ubah = el("button", { type: "button", teks: "Ubah", onclick: () => {
      const inp = el("input", { class: "isian", value: s.nama, "aria-label": "Nama baru" });
      const simpan = el("button", { type: "button", class: "tombol kecil", teks: "Simpan", onclick: async () => {
        try { await api("PATCH", `/api/guru/siswa/${s.id}`, { nama: inp.value }); detailRombel(wadah, rombel, wadahTab); } catch (e) { galat(e); }
      } });
      tdNama.replaceChildren(el("div", { class: "baris" }, inp, simpan));
      inp.focus();
    } });
    const reset = el("button", { type: "button", teks: "Reset PIN", onclick: async () => {
      if (!(await konfirmasi(`PIN ${s.nama} akan dihapus. Siswa membuat PIN baru saat masuk berikutnya.`, "Reset PIN"))) return;
      try { await api("POST", `/api/guru/siswa/${s.id}/reset-pin`); detailRombel(wadah, rombel, wadahTab); } catch (e) { galat(e); }
    } });
    const hapus = el("button", { type: "button", class: "hapus", teks: "Hapus", onclick: async () => {
      if (!(await konfirmasi(`Hapus ${s.nama} dari ${rombel.nama}?`, "Hapus"))) return;
      try { await api("DELETE", `/api/guru/siswa/${s.id}`); tabSiswaIsi(wadahTab); } catch (e) { galat(e); }
    } });
    return el("tr", {}, tdNama, el("td", {}, lencana(s)), el("td", { class: "aksi" }, ubah, reset, hapus));
  });
  wadah.replaceChildren(el("section", { class: "panel" },
    kepalaRombel(rombel, wadahTab),
    formTempel,
    siswa.length
      ? el("table", { id: "tabel-siswa" }, el("thead", {}, el("tr", {}, el("th", { teks: "Nama" }), el("th", { teks: "PIN" }), el("th", { teks: "" }))), el("tbody", {}, ...baris))
      : el("p", { class: "sub", teks: "Belum ada siswa. Tempel daftar nama di atas." })));
}

// Judul rombel terpilih dengan tombol Ubah dan Hapus rombel.
function kepalaRombel(rombel, wadahTab) {
  const kepala = el("div", { class: "kepala-rombel" });
  const biasa = () => kepala.replaceChildren(
    el("h2", { teks: `${rombel.nama} · Kelas ${rombel.kelas}` }),
    el("div", { class: "baris" },
      el("button", { type: "button", class: "tombol kedua kecil", id: "ubah-rombel", teks: "Ubah", onclick: () => kepala.replaceChildren(formUbahRombel(rombel, wadahTab, biasa)) }),
      el("button", { type: "button", class: "tombol bahaya kecil", id: "hapus-rombel", teks: "Hapus rombel", onclick: () => hapusRombel(rombel, wadahTab) })));
  biasa();
  return kepala;
}

function formUbahRombel(rombel, wadahTab, batal) {
  const nama = el("input", { class: "isian", id: "nama-rombel-ubah", value: rombel.nama, "aria-label": "Nama rombel" });
  const kelas = el("select", { class: "isian", id: "kelas-rombel-ubah", "aria-label": "Kelas", disabled: rombel.sesiAktif },
    ...["X", "XI", "XII"].map((k) => el("option", { value: k, teks: "Kelas " + k, selected: k === rombel.kelas })));
  const form = el("form", { class: "form" },
    el("div", { class: "baris" }, nama, kelas),
    rombel.sesiAktif && el("p", { class: "sub", teks: "Kelas tidak bisa diubah selama rombel ini punya sesi yang belum ditutup." }),
    el("div", { class: "baris" },
      el("button", { class: "tombol kecil", type: "submit", id: "simpan-rombel", teks: "Simpan" }),
      el("button", { class: "tombol kedua kecil", type: "button", id: "batal-rombel", teks: "Batal", onclick: batal })));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const isi = { nama: nama.value };
    if (kelas.value !== rombel.kelas) isi.kelas = kelas.value;
    try { await api("PATCH", `/api/guru/rombel/${rombel.id}`, isi); tabSiswaIsi(wadahTab); } catch (e) { galat(e); }
  });
  setTimeout(() => nama.focus());
  return form;
}

async function hapusRombel(rombel, wadahTab) {
  if (rombel.sesiAktif) return galat({ error: "Rombel ini punya sesi yang belum ditutup. Tutup sesinya dulu." });
  const jawab = rombel.jumlahSesi > 0
    ? await konfirmasi(`Hapus ${rombel.nama}? ${rombel.jumlahSiswa} siswa dan ${rombel.jumlahSesi} sesi beserta poin dan riwayatnya ikut terhapus. Ketik nama rombel untuk melanjutkan.`, "Hapus", rombel.nama)
    : await konfirmasi(`Hapus ${rombel.nama} beserta ${rombel.jumlahSiswa} siswa?`, "Hapus");
  if (jawab === false) return;
  try {
    await api("DELETE", `/api/guru/rombel/${rombel.id}`, typeof jawab === "string" ? { konfirmasi: jawab } : {});
    rombelTerpilih = null;
    tabSiswaIsi(wadahTab);
  } catch (e) { galat(e); }
}

// ---------- Tab Sesi ----------
let kelasForm = "X";

async function tabSesiIsi(wadah) {
  let aktif;
  try { aktif = (await api("GET", "/api/guru/sesi/aktif")).sesi; } catch (e) { return galat(e); }
  if (aktif.length) return panelSesi(wadah, aktif[0].id);
  formSesi(wadah);
}

async function formSesi(wadah) {
  let rombel, bab;
  try {
    [rombel, bab] = await Promise.all([api("GET", "/api/guru/rombel"), api("GET", `/api/guru/bab?kelas=${kelasForm}`)]);
  } catch (e) { return galat(e); }
  rombel = rombel.rombel.filter((r) => r.kelas === kelasForm);
  bab = bab.bab;
  const segmen = el("div", { class: "segmen", role: "group", "aria-label": "Kelas" },
    ...["X", "XI", "XII"].map((k) => el("button", { type: "button", "aria-pressed": String(k === kelasForm), teks: k, onclick: () => { kelasForm = k; formSesi(wadah); } })));
  const kepala = [catatanSesi && el("p", { class: "catatan-ok", teks: catatanSesi }), el("h2", { teks: "Buka sesi" }), el("div", { class: "baris" }, el("label", { teks: "Kelas" }), segmen)];
  catatanSesi = "";
  const babSiap = bab.filter((b) => b.jumlahSoal >= 5);
  if (!rombel.length) {
    wadah.replaceChildren(el("section", { class: "panel" }, ...kepala, el("p", { class: "sub", teks: "Belum ada rombel untuk kelas ini. Tambahkan dulu di tab Siswa." })));
    return;
  }
  if (!babSiap.length) {
    wadah.replaceChildren(el("section", { class: "panel" }, ...kepala, el("p", { class: "sub", teks: "Belum ada bab dengan minimal 5 soal untuk kelas ini. Tambahkan soal di tab Soal." })));
    return;
  }
  const pilihRombel = el("select", { class: "isian", id: "pilih-rombel" }, ...rombel.map((r) => el("option", { value: r.id, teks: `${r.nama} (${r.jumlahSiswa} siswa)` })));
  const pilihBab = el("select", { class: "isian", id: "pilih-bab" },
    ...bab.map((b) => el("option", { value: b.id, disabled: b.jumlahSoal < 5, teks: `Bab ${ROMAWI[b.nomor] || b.nomor} · ${b.judul} ` + (b.jumlahSoal === 0 ? "(belum ada soal)" : b.jumlahSoal < 5 ? `(${b.jumlahSoal} soal, butuh 5)` : `(${b.jumlahSoal} soal)`) })));
  pilihBab.value = String(babSiap[0].id);
  const tingkat = el("div", { class: "pilihan-tingkat" },
    ...TINGKAT.map(([v, nama, ket], i) => el("label", {}, el("input", { type: "radio", name: "tingkat", value: v, checked: i === 0 }), el("span", {}, nama, el("small", { teks: ket })))));
  const jumlah = el("input", { class: "isian", type: "number", id: "jumlah-soal", min: "5", max: "20", value: "10" });
  const labelJumlah = el("label", { for: "jumlah-soal", teks: "Jumlah soal (5–20)" });
  // Bab buatan guru bisa punya kurang dari 20 soal tampak: batasi isian sesuai babnya.
  const sesuaikanJumlah = () => {
    const b = bab.find((x) => String(x.id) === pilihBab.value);
    const maks = Math.max(5, Math.min(20, b ? b.jumlahSoal : 20));
    jumlah.max = String(maks);
    if (!(Number(jumlah.value) <= maks)) jumlah.value = String(maks);
    labelJumlah.textContent = maks === 5 ? "Jumlah soal (5)" : `Jumlah soal (5–${maks})`;
  };
  pilihBab.addEventListener("change", sesuaikanJumlah);
  sesuaikanJumlah();
  const form = el("form", { class: "form" },
    el("label", { for: "pilih-rombel", teks: "Rombel" }), pilihRombel,
    el("label", { for: "pilih-bab", teks: "Bab" }), pilihBab,
    el("label", { teks: "Tingkat kecepatan" }), tingkat,
    labelJumlah, jumlah,
    el("div", { class: "baris" }, el("button", { class: "tombol", type: "submit", teks: "Buka sesi" })));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try {
      const r = await api("POST", "/api/guru/sesi", {
        rombelId: Number(pilihRombel.value),
        babId: Number(pilihBab.value),
        tingkat: form.querySelector("input[name=tingkat]:checked").value,
        jumlahSoal: Number(jumlah.value),
      });
      panelSesi(wadah, r.id);
    } catch (e) { galat(e); }
  });
  wadah.replaceChildren(el("section", { class: "panel" }, ...kepala, form));
}

async function panelSesi(wadah, id) {
  clearTimeout(pollTimer);
  let d;
  try { d = await api("GET", `/api/guru/sesi/${id}`); } catch (e) { galat(e); return; }
  if (d.status === "selesai") { catatanSesi = "Sesi ditutup. Poin tersimpan."; return formSesi(wadah); }
  const tombolMulai = d.status === "lobi" && el("button", { class: "tombol", type: "button", id: "mulai-sesi", teks: "Mulai", onclick: async () => {
    try { await api("POST", `/api/guru/sesi/${id}/mulai`); panelSesi(wadah, id); } catch (e) { galat(e); }
  } });
  const tombolTutup = el("button", { class: "tombol bahaya", type: "button", id: "tutup-sesi", teks: "Tutup sesi", onclick: async () => {
    if (!(await konfirmasi("Tutup sesi ini? Siswa yang masih lari akan berhenti, poinnya tetap tersimpan.", "Tutup sesi"))) return;
    try { await api("POST", `/api/guru/sesi/${id}/tutup`); catatanSesi = "Sesi ditutup. Poin tersimpan."; formSesi(wadah); } catch (e) { galat(e); }
  } });
  const status = d.status === "lobi" ? "Menunggu siswa bergabung" : "Sedang main";
  wadah.replaceChildren(el("section", { class: "panel" },
    el("p", { class: "sub", teks: `${d.rombel.nama} · Bab ${ROMAWI[d.bab.nomor] || d.bab.nomor} ${d.bab.judul} · ${(TINGKAT.find((t) => t[0] === d.tingkat) || [0, d.tingkat])[1]} · ${d.jumlahSoal} soal` }),
    el("div", { class: "kode-besar", id: "kode-sesi", teks: d.kode }),
    el("p", { teks: `Siswa buka ${location.origin} lalu masukkan kode ini.` }),
    el("h3", { teks: `${status} · Bergabung: ${d.peserta.length} dari ${d.jumlahSiswaRombel}` }),
    el("div", { id: "peserta" }, ...d.peserta.map((p) => el("span", { class: "chip", teks: p.selesai ? `${p.nama} · selesai` : d.status === "main" ? `${p.nama} · soal ${p.posisi}` : p.nama }))),
    el("div", { class: "baris" }, tombolMulai, el("a", { class: "tombol kedua", href: `/layar/?sesi=${id}`, target: "_blank", rel: "noopener", teks: "Buka layar proyektor" }), tombolTutup)));
  pollTimer = setTimeout(() => { if (tab === "sesi" && document.getElementById("kode-sesi")) panelSesi(wadah, id); }, 2000);
}

// ---------- Mulai ----------
tombolKeluar.addEventListener("click", async () => {
  try { await api("POST", "/api/guru/logout"); } catch (e) { /* abaikan */ }
  tombolKeluar.hidden = true;
  mulai();
});

async function mulai() {
  let s;
  try {
    s = await (await fetch("/api/guru/status", { credentials: "same-origin", cache: "no-store" })).json();
  } catch (e) {
    tampil(el("p", { class: "galat", teks: "Tidak ada sinyal. Muat ulang halaman ini." }));
    return;
  }
  tombolKeluar.hidden = !s.masuk;
  if (!s.sudahSetup) layarSetup();
  else if (!s.masuk) layarMasuk();
  else layarUtama();
}

mulai();
