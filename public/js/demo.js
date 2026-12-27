// Mode demo: soal contoh dinilai di HP sendiri, tidak ada yang disimpan.
import { loadThree, adaWebGL, PESAN_TANPA_3D } from "./three-loader.js";
import { mulaiPermainan, siapkanHuruf } from "./game/permainan.js";
import { poinJawaban } from "./shared/aturan.js";

const CONTOH = [
  ["\"Bagaimana kalau Rp40.000 saja, Bu?\"\nKalimat ini termasuk kalimat…", "interogatif", "deklaratif", "perintah"],
  ["\"Ayo, Pak, dibeli sekarang, mumpung masih segar!\"\nKalimat ini termasuk kalimat…", "persuasif", "deklaratif", "interogatif"],
  ["\"Harga cabai hari ini Rp60.000 sekilo.\"\nKalimat ini termasuk kalimat…", "deklaratif", "persuasif", "interogatif"],
  ["Bagian negosiasi yang berisi salam atau sapaan pembuka disebut…", "orientasi", "penawaran", "penutup"],
  ["Pembeli: \"Saya mau pesan 100 kaus untuk acara sekolah.\"\nIni bagian struktur…", "pengajuan", "persetujuan", "penutup"],
  ["\"Kalau Rp35.000 bagaimana? Saya ambil dua.\"\nIni bagian struktur…", "penawaran", "orientasi", "penutup"],
  ["\"Baik, saya ambil dengan harga itu.\"\nIni bagian struktur…", "persetujuan", "pengajuan", "orientasi"],
  ["\"Terima kasih, Bu. Lain kali saya belanja di sini lagi.\"\nIni bagian struktur…", "penutup", "penawaran", "pengajuan"],
  ["\"Kami bisa memberi potongan 10%.\"\nKata \"kami\" termasuk…", "pronomina", "konjungsi", "preposisi"],
  ["Hasil akhir yang ingin dicapai dalam negosiasi disebut…", "kesepakatan", "perdebatan", "pengajuan"],
];

const acak = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const $ = (id) => document.getElementById(id);
const tingkat = ["pemula", "menengah", "mahir"].includes(new URLSearchParams(location.search).get("tingkat")) ? new URLSearchParams(location.search).get("tingkat") : "pemula";

let THREE = null;

function main() {
  const soal = CONTOH.map(([teks, benar, s1, s2], i) => ({ soalId: i + 1, nomor: i + 1, teks, pilihan: acak([benar, s1, s2]), _benar: benar }));
  let nyawa = 3, kombo = 0, total = 0, posisi = 0;
  $("layar").hidden = true;
  let game;
  try {
    game = mulaiPermainan({
      wadah: $("wadah"), THREE, tingkat, jumlahSoal: soal.length, soal,
      kirimJawaban: (soalId, pilihan, koin) => new Promise((r) => setTimeout(() => {
        const s = soal[soalId - 1];
        const benar = pilihan === s._benar;
        const poin = poinJawaban(benar, kombo);
        kombo = benar ? kombo + 1 : 0;
        if (!benar) nyawa--;
        posisi++;
        total += poin + Math.min(15, koin) * 10;
        r({ soalId, benar, jawabanBenar: s._benar, penjelasan: "", poin, kombo, nyawa, total, posisi, selesai: nyawa <= 0 || posisi >= soal.length });
      }, 150)),
      onSelesai: ({ total: t }) => {
        game.hentikan();
        $("info").textContent = `Demo selesai. Skor: ${t}.`;
        $("mulai").textContent = "Main lagi";
        $("layar").hidden = false;
      },
    });
  } catch (e) {
    // Konteks 3D gagal dibuat: kembalikan kartu dengan pesan, jangan biarkan layar kosong.
    $("wadah").replaceChildren();
    $("info").textContent = PESAN_TANPA_3D;
    $("mulai").disabled = true;
    $("layar").hidden = false;
  }
}

$("mulai").addEventListener("click", main);
Promise.all([loadThree(), siapkanHuruf()])
  .then(([r]) => {
    THREE = r.THREE;
    if (!adaWebGL()) { $("info").textContent = PESAN_TANPA_3D; return; }
    $("info").textContent = `Tingkat ${tingkat}. Geser kiri/kanan, geser ke atas untuk lompat. Di laptop: panah dan spasi.`;
    $("mulai").disabled = false;
  })
  .catch(() => { $("info").textContent = "Gagal memuat 3D. Periksa sinyal lalu muat ulang."; });
