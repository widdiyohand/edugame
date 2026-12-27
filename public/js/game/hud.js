// Tampilan di atas layar: nyawa, soal ke-, skor, kartu soal, tombol pilihan, dan pesan.
const HATI = "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";
const LABEL_LAJUR = ["kiri", "tengah", "kanan"];

function el(tag, kelas, induk) {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (induk) induk.append(e);
  return e;
}

export function buatHud(wadah) {
  const akar = el("div", "lk-hud", wadah);
  const atas = el("div", "lk-atas", akar);
  const bar = el("div", "lk-bar", atas);
  const nyawa = el("div", "lk-pil lk-nyawa", bar);
  nyawa.setAttribute("aria-label", "Nyawa");
  const progres = el("div", "lk-pil", bar);
  const skor = el("div", "lk-pil", bar);
  const kartu = el("div", "lk-kartu", atas);
  kartu.setAttribute("aria-live", "polite");
  const nomor = el("div", "lk-nomor", kartu);
  const teks = el("div", "lk-teks", kartu);

  const bawah = el("div", "lk-bawah", akar);
  const petunjuk = el("div", "lk-petunjuk", bawah);
  petunjuk.textContent = "Geser kiri/kanan untuk pindah jalur, geser ke atas untuk lompat";
  const petunjukLaptop = el("div", "lk-petunjuk lk-laptop", bawah);
  petunjukLaptop.textContent = "Laptop: ← → pindah jalur, ↑ atau spasi untuk lompat";
  const deret = el("div", "lk-pilihan", bawah);
  const tombol = LABEL_LAJUR.map((lab) => {
    const b = el("button", "", deret);
    b.type = "button";
    el("small", "", b).textContent = lab;
    el("span", "", b);
    return b;
  });
  const pesan = el("div", "lk-pesan", akar);
  let timerPesan = 0;

  const svgHati = (isi) => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", HATI);
    p.setAttribute("fill", isi ? "#ff4d6d" : "rgba(255,255,255,.28)");
    s.append(p);
    return s;
  };

  return {
    tombol,
    aturNyawa(n) { nyawa.replaceChildren(...[0, 1, 2].map((i) => svgHati(i < n))); },
    aturTotal(n) { skor.textContent = "Skor " + n; },
    aturProgres(n, total) { progres.textContent = `Soal ${Math.min(n, total)}/${total}`; },
    tampilSoal(no, total, isi, pilihan) {
      nomor.textContent = `Soal ${no} dari ${total}`;
      progres.textContent = `Soal ${no}/${total}`;
      teks.textContent = isi;
      pilihan.forEach((p, i) => { tombol[i].querySelector("span").textContent = p; });
      kartu.classList.add("on");
      deret.classList.add("on");
    },
    sembunyikanSoal() {
      kartu.classList.remove("on");
      deret.classList.remove("on");
      petunjuk.classList.add("pudar");
      petunjukLaptop.classList.add("pudar");
    },
    aturLajur(i) { tombol.forEach((b, j) => b.classList.toggle("aku", j === i)); },
    pesan(jenis, besar, kecil) {
      pesan.replaceChildren();
      pesan.append(document.createTextNode(besar));
      if (kecil) el("small", "", pesan).textContent = kecil;
      pesan.className = "lk-pesan on " + (jenis === "benar" ? "benar" : jenis === "salah" ? "salah" : "netral");
      clearTimeout(timerPesan);
      timerPesan = setTimeout(() => pesan.classList.remove("on"), 1400);
    },
    hapus() {
      clearTimeout(timerPesan);
      akar.remove();
    },
  };
}
