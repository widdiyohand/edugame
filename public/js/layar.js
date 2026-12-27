// Layar peringkat sesi untuk proyektor (butuh login guru).
const ROMAWI = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const id = Number(new URLSearchParams(location.search).get("sesi"));
const judul = document.getElementById("judul");
const kode = document.getElementById("kode");
const pesan = document.getElementById("pesan");
const papan = document.getElementById("papan");

function el(tag, kelas, teks) {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks !== undefined) e.textContent = teks;
  return e;
}

function baris(p, jumlahSoal) {
  const b = el("div", "baris-papan" + (p.peringkat <= 3 ? " juara" : ""));
  b.append(
    el("span", "no", String(p.peringkat)),
    el("span", "nama", p.nama),
    el("span", "poin", String(p.total)),
    el("span", "soal", `${p.posisi}/${jumlahSoal}`),
    el("span", "stat", p.selesai ? "Selesai" : `Nyawa ${p.nyawa}`),
  );
  return b;
}

function kepala() {
  const b = el("div", "baris-papan kepala");
  b.append(el("span", "no", "#"), el("span", "nama", "Nama"), el("span", "poin", "Poin"), el("span", "soal", "Soal"), el("span", "stat", "Status"));
  return b;
}

async function muat() {
  if (!id) { pesan.textContent = "Buka layar ini dari halaman guru."; return; }
  let r;
  try {
    r = await fetch(`/api/guru/sesi/${id}/papan`, { credentials: "same-origin", cache: "no-store" });
  } catch (e) {
    pesan.textContent = "Sinyal putus, mencoba lagi…";
    return setTimeout(muat, 2000);
  }
  if (r.status === 401) { pesan.textContent = "Masuk sebagai guru dulu di /guru/ lalu buka layar ini lagi."; return; }
  if (!r.ok) { pesan.textContent = "Sesi tidak ditemukan."; return; }
  const d = await r.json();
  const selesai = d.status === "selesai";
  judul.textContent = `Lari Kata · ${d.rombel.nama} · Bab ${ROMAWI[d.bab.nomor] || d.bab.nomor} ${d.bab.judul}` + (selesai ? " · Selesai" : "");
  kode.hidden = selesai;
  if (!selesai) {
    kode.replaceChildren(el("span", "", "Kode"), el("b", "", d.kode), el("span", "", "Buka " + location.host));
  }
  pesan.textContent = d.papan.length ? "" : "Belum ada siswa yang bergabung.";
  const dua = d.papan.length > 12;
  papan.className = "papan" + (dua ? " dua" : "");
  const semua = d.papan.map((p) => baris(p, d.jumlahSoal));
  if (dua) {
    // Urut ke bawah per kolom: 1..n/2 di kiri, sisanya di kanan.
    const separuh = Math.ceil(semua.length / 2);
    papan.style.gridTemplateRows = `repeat(${separuh + 1}, auto)`;
    papan.replaceChildren(kepala(), ...semua.slice(0, separuh), kepala(), ...semua.slice(separuh));
  } else {
    papan.style.gridTemplateRows = "";
    papan.replaceChildren(kepala(), ...semua);
  }
  if (!selesai) setTimeout(muat, 2000);
}

muat();
