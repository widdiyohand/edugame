// Tab Soal di halaman guru: bab dan soal per kelas.
import { validasiSoal, MAKS_JAWABAN, MAKS_SOAL, MAKS_PENJELASAN } from "./shared/soal.js";

const KELAS = ["X", "XI", "XII"];
let kelasSoal = "X";
let babTerpilih = null;

/** Angka romawi untuk nomor bab (1–99). */
export function romawi(n) {
  const puluhan = ["", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC"];
  const satuan = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
  return n >= 1 && n <= 99 ? puluhan[Math.floor(n / 10)] + satuan[n % 10] : String(n);
}

/**
 * Isi tab Soal.
 * @param {HTMLElement} wadah
 * @param {{el: Function, api: Function, galat: Function, konfirmasi: Function}} alat
 */
export async function tabSoalIsi(wadah, alat) {
  const { el, api, galat } = alat;
  let bab;
  try { bab = (await api("GET", `/api/guru/bab?kelas=${kelasSoal}`)).bab; } catch (e) { return galat(e); }
  if (babTerpilih && !bab.some((b) => b.id === babTerpilih)) babTerpilih = null;
  const muatUlang = () => tabSoalIsi(wadah, alat);

  const pilihKelas = el("select", { class: "isian", id: "soal-kelas", "aria-label": "Kelas" },
    ...KELAS.map((k) => el("option", { value: k, teks: "Kelas " + k, selected: k === kelasSoal })));
  pilihKelas.addEventListener("change", () => { kelasSoal = pilihKelas.value; babTerpilih = null; muatUlang(); });

  const daftar = bab.map((b) => el("button", {
    type: "button", class: "bab-item", "aria-pressed": String(b.id === babTerpilih),
    onclick: () => { babTerpilih = b.id; muatUlang(); },
  },
  el("b", { teks: `Bab ${romawi(b.nomor)} · ${b.judul}` }),
  el("span", { teks: `${b.jumlahSoal} soal tampak` + (b.jumlahSemua > b.jumlahSoal ? ` · ${b.jumlahSemua - b.jumlahSoal} disembunyikan` : "") })));

  const judulBaru = el("input", { class: "isian", id: "judul-bab-baru", placeholder: "misalnya Teks Eksplanasi", "aria-label": "Judul bab baru" });
  const formBab = el("form", { class: "baris" }, judulBaru, el("button", { class: "tombol", type: "submit", id: "tambah-bab", teks: "Tambah bab" }));
  formBab.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try {
      const r = await api("POST", "/api/guru/bab", { kelas: kelasSoal, judul: judulBaru.value });
      babTerpilih = r.id;
      muatUlang();
    } catch (e) { galat(e); }
  });

  const detail = el("div");
  wadah.replaceChildren(
    el("section", { class: "panel" },
      el("h2", { teks: "Bank soal" }),
      el("div", { class: "baris" }, el("label", { for: "soal-kelas", teks: "Kelas" }), pilihKelas),
      bab.length ? el("div", { class: "kisi daftar-bab" }, ...daftar) : el("p", { class: "sub", teks: `Belum ada bab untuk kelas ${kelasSoal}. Tambahkan di bawah.` }),
      el("h3", { teks: "Tambah bab" }), formBab),
    detail,
  );
  const terpilih = bab.find((b) => b.id === babTerpilih);
  if (terpilih) await detailBab(detail, terpilih, alat, muatUlang);
}

async function detailBab(wadah, bab, alat, muatUlang) {
  const { el, api, galat, konfirmasi } = alat;
  let soal;
  try { soal = (await api("GET", `/api/guru/bab/${bab.id}/soal`)).soal; } catch (e) { return galat(e); }

  const kepala = el("div", { class: "kepala-rombel" });
  const kepalaBiasa = () => kepala.replaceChildren(
    el("h2", { teks: `Bab ${romawi(bab.nomor)} · ${bab.judul}` }),
    el("div", { class: "baris" },
      el("button", { type: "button", class: "tombol kedua kecil", id: "ubah-judul-bab", teks: "Ubah bab", onclick: () => kepala.replaceChildren(formUbahBab()) }),
      bab.jumlahSemua === 0 && bab.jumlahSesi === 0 && el("button", { type: "button", class: "tombol bahaya kecil", id: "hapus-bab", teks: "Hapus bab", onclick: async () => {
        if (!(await konfirmasi(`Hapus Bab ${romawi(bab.nomor)} · ${bab.judul}?`, "Hapus"))) return;
        try { await api("DELETE", `/api/guru/bab/${bab.id}`); muatUlang(); } catch (e) { galat(e); }
      } })));
  const formUbahBab = () => {
    const judul = el("input", { class: "isian", id: "judul-bab-ubah", value: bab.judul, "aria-label": "Judul bab" });
    const nomor = el("input", { class: "isian nomor", id: "nomor-bab-ubah", type: "number", min: "1", max: "99", value: String(bab.nomor), "aria-label": "Nomor bab" });
    const f = el("form", { class: "form" },
      el("div", { class: "baris" }, el("label", { for: "nomor-bab-ubah", teks: "Bab ke-" }), nomor, judul),
      el("div", { class: "baris" },
        el("button", { class: "tombol kecil", type: "submit", id: "simpan-bab", teks: "Simpan" }),
        el("button", { class: "tombol kedua kecil", type: "button", teks: "Batal", onclick: kepalaBiasa })));
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      try { await api("PATCH", `/api/guru/bab/${bab.id}`, { judul: judul.value, nomor: Number(nomor.value) }); muatUlang(); } catch (e) { galat(e); }
    });
    setTimeout(() => judul.focus());
    return f;
  };
  kepalaBiasa();

  const tempatForm = el("div");
  const tombolTambah = el("button", { type: "button", class: "tombol", id: "tambah-soal", teks: "Tambah soal", onclick: () => {
    tempatForm.replaceChildren(formSoal(null, alat, { batal: () => tempatForm.replaceChildren(), simpan: muatUlang, babId: bab.id }));
  } });

  const butir = soal.map((s) => {
    const kartu = el("article", { class: "soal-item" + (s.tersembunyi ? " tersembunyi" : "") + (s.terkunci ? " terkunci" : "") });
    const kunci = s.terkunci ? { disabled: true, title: "Sedang dipakai di sesi" } : {};
    const isiKartu = () => kartu.replaceChildren(
      el("p", { class: "teks-soal", teks: s.teks }),
      el("p", { class: "pilihan-soal" },
        el("span", { class: "benar", teks: "✔ " + s.benar }),
        ...s.salah.map((x) => el("span", { class: "salah", teks: "✘ " + x }))),
      s.penjelasan && el("p", { class: "penjelasan-soal", teks: s.penjelasan }),
      el("p", { class: "meta-soal" },
        el("span", { teks: s.dipakai ? `keluar ${s.dipakai}×` : "belum pernah keluar" }),
        s.tersembunyi && el("span", { class: "lencana", teks: "Disembunyikan" }),
        s.terkunci && el("span", { class: "lencana kunci", teks: "Sedang dipakai di sesi" })),
      el("div", { class: "baris aksi-soal" },
        el("button", { type: "button", ...kunci, teks: "Ubah", onclick: () => {
          kartu.replaceChildren(formSoal(s, alat, { batal: isiKartu, simpan: muatUlang }));
        } }),
        el("button", { type: "button", ...kunci, teks: s.tersembunyi ? "Tampilkan" : "Sembunyikan", onclick: async () => {
          try { await api("POST", `/api/guru/soal/${s.id}/sembunyi`, { tersembunyi: !s.tersembunyi }); muatUlang(); } catch (e) { galat(e); }
        } }),
        s.dipakai === 0 && el("button", { type: "button", class: "hapus", ...kunci, teks: "Hapus", onclick: async () => {
          if (!(await konfirmasi(`Hapus soal ini?\n"${s.teks}"`, "Hapus"))) return;
          try { await api("DELETE", `/api/guru/soal/${s.id}`); muatUlang(); } catch (e) { galat(e); }
        } })));
    isiKartu();
    return kartu;
  });

  wadah.replaceChildren(el("section", { class: "panel" },
    kepala,
    el("p", { class: "sub", teks: bab.jumlahSoal < 5
      ? `Sesi butuh minimal 5 soal yang tampak. Sekarang ${bab.jumlahSoal}.`
      : "Perubahan soal berlaku untuk sesi berikutnya. Poin yang sudah didapat siswa tidak dihitung ulang." }),
    el("div", { class: "baris" }, tombolTambah),
    tempatForm,
    soal.length ? el("div", { class: "daftar-soal" }, ...butir) : el("p", { class: "sub", teks: "Belum ada soal di bab ini." })));
}

/** Form tambah/ubah soal. `lama` = null untuk soal baru. */
function formSoal(lama, alat, { batal, simpan, babId }) {
  const { el, api } = alat;
  const kotak = (id, label, maks, nilai, panjang = false) => {
    const input = panjang
      ? el("textarea", { class: "isian", id, rows: "3" })
      : el("input", { class: "isian", id, autocomplete: "off" });
    input.value = nilai ?? "";
    const hitung = el("span", { class: "hitung", id: "hitung-" + id });
    const segarkan = () => {
      hitung.textContent = `${input.value.trim().length}/${maks}`;
      hitung.classList.toggle("lewat", input.value.trim().length > maks);
    };
    input.addEventListener("input", segarkan);
    segarkan();
    return { input, bagian: el("div", { class: "kolom-soal" }, el("div", { class: "label-hitung" }, el("label", { for: id, teks: label }), hitung), input) };
  };
  const teks = kotak("soal-teks", "Pertanyaan", MAKS_SOAL, lama?.teks, true);
  const benar = kotak("soal-benar", "Jawaban benar", MAKS_JAWABAN, lama?.benar);
  const salah1 = kotak("soal-salah1", "Pengecoh 1", MAKS_JAWABAN, lama?.salah[0]);
  const salah2 = kotak("soal-salah2", "Pengecoh 2", MAKS_JAWABAN, lama?.salah[1]);
  const penjelasan = kotak("soal-penjelasan", "Penjelasan setelah menjawab (boleh kosong)", MAKS_PENJELASAN, lama?.penjelasan, true);
  const pesan = el("p", { class: "galat-soal", id: "galat-soal", role: "alert", hidden: true });
  const form = el("form", { class: "form form-soal", id: "form-soal" },
    el("h3", { teks: lama ? "Ubah soal" : "Soal baru" }),
    teks.bagian,
    el("div", { class: "kisi-jawaban" }, benar.bagian, salah1.bagian, salah2.bagian),
    penjelasan.bagian,
    lama?.dipakai > 0 && el("p", { class: "sub", teks: `Soal ini sudah keluar ${lama.dipakai}×. Perubahan berlaku untuk sesi berikutnya; poin lama tidak dihitung ulang.` }),
    pesan,
    el("div", { class: "baris" },
      el("button", { class: "tombol", type: "submit", id: "simpan-soal", teks: "Simpan soal" }),
      el("button", { class: "tombol kedua", type: "button", id: "batal-soal", teks: "Batal", onclick: batal })));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const isi = {
      teks: teks.input.value.trim(),
      benar: benar.input.value.trim(),
      salah: [salah1.input.value.trim(), salah2.input.value.trim()],
      penjelasan: penjelasan.input.value.trim(),
    };
    const salah = validasiSoal(isi);
    if (salah.length) {
      pesan.textContent = "Periksa soal: " + salah.join(", ");
      pesan.hidden = false;
      return;
    }
    pesan.hidden = true;
    try {
      if (lama) await api("PATCH", `/api/guru/soal/${lama.id}`, isi);
      else await api("POST", `/api/guru/bab/${babId}/soal`, isi);
      simpan();
    } catch (e) {
      pesan.textContent = (e && e.error) || "Soal belum tersimpan. Coba lagi.";
      pesan.hidden = false;
    }
  });
  setTimeout(() => { teks.input.focus(); form.scrollIntoView({ block: "nearest" }); });
  return form;
}
