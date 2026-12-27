// Merangkai logika, dunia 3D, HUD, dan kontrol menjadi satu putaran lari.
import { LogikaLari } from "./logika.js";
import { buatDunia } from "./dunia.js";
import { buatPemain } from "./pemain.js";
import { buatGerbang, HIJAU, MERAH } from "./gerbang.js";
import { buatTampilan } from "./tampilan.js";
import { pasangKontrol } from "./kontrol.js";
import { buatHud } from "./hud.js";
import { kanvas, tekstur } from "./kanvas.js";
import { LAJUR, POIN_KOIN, MAKS_KOIN_PER_SOAL } from "../shared/aturan.js";

const BATAS_TUNGGU = 1500; // ms; lewat dari ini jawaban dianggap tertunda
const JEDA_AKHIR = 1700;

/** Tunggu huruf Baloo 2 (maks 2,5 detik) supaya tulisan di tekstur tidak memakai huruf cadangan. */
export function siapkanHuruf() {
  if (!document.fonts) return Promise.resolve();
  return Promise.race([document.fonts.load('800 40px "Baloo 2"').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
}

function getarHp(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* tidak didukung */ }
}

export function mulaiPermainan({ wadah, THREE, tingkat, jumlahSoal, soal, nomorAwal = 1, nyawaAwal = 3, totalAwal = 0, kirimJawaban, onSelesai }) {
  const logika = new LogikaLari({ jumlahSoal: soal.length, tingkat });
  logika.gerbangSelesai = Math.max(0, nomorAwal - 1); // kecepatan lanjut dari soal yang sudah dijawab
  const tampilan = buatTampilan(THREE, wadah);
  const dunia = buatDunia(THREE, tampilan.scene);
  const pemain = buatPemain(THREE, tampilan.scene);
  const hud = buatHud(wadah);
  hud.aturNyawa(nyawaAwal);
  hud.aturTotal(totalAwal);
  hud.aturProgres(nomorAwal - 1, jumlahSoal);
  hud.aturLajur(logika.lajur);

  // Koin dan peti
  const gKoin = new THREE.CylinderGeometry(0.34, 0.34, 0.1, 18);
  gKoin.rotateX(Math.PI / 2);
  const matKoin = new THREE.MeshLambertMaterial({ color: 0xffc83d, emissive: 0x6a4200 });
  const [pc, px] = kanvas(64, 64);
  px.fillStyle = "#a8743f";
  px.fillRect(0, 0, 64, 64);
  px.fillStyle = "#7a4f26";
  for (let i = 0; i < 4; i++) px.fillRect(0, i * 16 + 14, 64, 3);
  px.fillRect(0, 0, 5, 64);
  px.fillRect(59, 0, 5, 64);
  const matPeti = new THREE.MeshLambertMaterial({ map: tekstur(THREE, pc) });
  const gPeti = new THREE.BoxGeometry(1.3, 1.1, 1.1);

  const benda = new Map(); // id entitas → mesh
  const gerbang = new Map(); // indeks → { gerbang, entitasId }
  let koinSejakGerbang = 0;
  let nyawa = nyawaAwal;
  let total = totalAwal;
  let berakhir = false;
  let berhenti = false;
  let sudahSelesai = false;

  const lepasKontrol = pasangKontrol({
    elemen: wadah,
    tombol: hud.tombol,
    onGeser: (a) => { logika.geser(a); hud.aturLajur(logika.lajur); },
    onLajur: (i) => { logika.keLajur(i); hud.aturLajur(logika.lajur); },
    onLompat: () => logika.lompat(),
  });

  function panggilSelesai() {
    if (sudahSelesai) return;
    sudahSelesai = true;
    onSelesai && onSelesai({ nyawa, total });
  }

  function akhiriSetelah(ms) {
    if (berakhir) return;
    berakhir = true;
    setTimeout(() => {
      logika.akhiri();
      setTimeout(panggilSelesai, 600);
    }, ms);
  }

  function terapkan(h, info) {
    nyawa = h.nyawa;
    total = h.total;
    hud.aturNyawa(nyawa);
    hud.aturTotal(total);
    hud.aturProgres(h.posisi, jumlahSoal);
    if (info) {
      const g = gerbang.get(info.indeks);
      const s = soal[info.indeks];
      if (g) {
        g.gerbang.warnai(s.pilihan.indexOf(h.jawabanBenar), HIJAU);
        if (!h.benar) g.gerbang.warnai(info.lajur, MERAH);
      }
      if (h.benar) {
        hud.pesan("benar", "Benar! +" + h.poin, h.kombo > 1 ? "Kombo x" + h.kombo : "");
        tampilan.letupan(LAJUR[info.lajur]);
      } else {
        hud.pesan("salah", "Kurang tepat", "Jawabannya: " + h.jawabanBenar);
        tampilan.getar(0.4);
        getarHp(150);
      }
    }
    if (h.selesai) akhiriSetelah(JEDA_AKHIR);
  }

  function tanganiGerbang({ indeks, lajur }) {
    const s = soal[indeks];
    const koin = koinSejakGerbang;
    koinSejakGerbang = 0;
    hud.sembunyikanSoal();
    let beres = false;
    const tertunda = () => {
      if (beres) return;
      beres = true;
      hud.pesan("netral", "Jawaban tersimpan", "menunggu sinyal…");
      logika.selesaikanGerbang();
      if (indeks === soal.length - 1) akhiriSetelah(JEDA_AKHIR);
    };
    const timer = setTimeout(tertunda, BATAS_TUNGGU);
    Promise.resolve()
      .then(() => kirimJawaban(s.soalId, s.pilihan[lajur], koin))
      .then((h) => {
        if (berhenti) return;
        if (!h) { clearTimeout(timer); tertunda(); return; }
        const telat = beres;
        beres = true;
        clearTimeout(timer);
        terapkan(h, telat ? null : { indeks, lajur });
        if (!telat) {
          logika.selesaikanGerbang();
          if (indeks === soal.length - 1) akhiriSetelah(JEDA_AKHIR);
        }
      })
      .catch(() => { clearTimeout(timer); tertunda(); });
  }

  function sinkronBenda() {
    const ada = new Set();
    for (const e of logika.entitas) {
      ada.add(e.id);
      if (e.jenis === "gerbang") {
        const g = gerbang.get(e.indeks);
        if (g) {
          g.gerbang.grup.position.z = e.z;
          g.gerbang.grup.visible = e.z <= 2.5;
        }
        continue;
      }
      let m = benda.get(e.id);
      if (!m) {
        m = e.jenis === "koin" ? new THREE.Mesh(gKoin, matKoin) : new THREE.Mesh(gPeti, matPeti);
        m.position.set(LAJUR[e.lajur], e.jenis === "koin" ? 1 : 0.55, e.z);
        if (e.jenis === "peti") m.rotation.y = (Math.random() - 0.5) * 0.4;
        tampilan.scene.add(m);
        benda.set(e.id, m);
      }
      m.position.z = e.z;
      if (e.jenis === "koin") m.rotation.y += 0.07;
    }
    for (const [id, m] of benda) if (!ada.has(id)) { tampilan.scene.remove(m); benda.delete(id); }
  }

  let lalu = performance.now();
  let raf = 0;
  function putaran(t) {
    if (berhenti) return;
    raf = requestAnimationFrame(putaran);
    const dt = Math.min(0.05, (t - lalu) / 1000);
    lalu = t;
    for (const e of logika.perbarui(dt)) {
      if (e.jenis === "gerbangMuncul") {
        const s = soal[e.indeks];
        const g = buatGerbang(THREE, s.pilihan);
        g.grup.position.z = -999;
        tampilan.scene.add(g.grup);
        gerbang.set(e.indeks, { gerbang: g });
        hud.tampilSoal(s.nomor, jumlahSoal, s.teks, s.pilihan);
      } else if (e.jenis === "gerbangTiba") {
        tanganiGerbang(e);
      } else if (e.jenis === "koin") {
        const m = benda.get(e.id);
        if (m) m.visible = false;
        koinSejakGerbang++;
        // Skor di layar ikut batas server, supaya tidak melonjak lalu turun lagi saat hasil datang.
        if (koinSejakGerbang <= MAKS_KOIN_PER_SOAL) hud.aturTotal((total += POIN_KOIN));
      } else if (e.jenis === "tabrakPeti") {
        hud.pesan("salah", "Aduh!", "Kesandung peti, larimu melambat");
        tampilan.getar(0.3);
        getarHp(80);
      }
    }
    // Gerbang yang sudah lewat jauh dibuang
    for (const [indeks, g] of gerbang) {
      if (g.gerbang.grup.position.z > 16) {
        tampilan.scene.remove(g.gerbang.grup);
        g.gerbang.buang();
        gerbang.delete(indeks);
      }
    }
    sinkronBenda();
    dunia.perbarui(logika.kecepatan * dt);
    pemain.perbarui(dt, { lajur: logika.lajur, tinggi: logika.tinggi, kecepatan: logika.kecepatan });
    tampilan.perbarui(dt, pemain.x);
  }
  raf = requestAnimationFrame(putaran);

  return {
    /** Hasil jawaban yang datang terlambat (dari antrean). */
    terapkanHasil(h) {
      if (!berhenti && h) terapkan(h, null);
    },
    /** Hentikan dan bersihkan semuanya. */
    hentikan() {
      if (berhenti) return;
      berhenti = true;
      cancelAnimationFrame(raf);
      lepasKontrol();
      hud.hapus();
      for (const g of gerbang.values()) g.gerbang.buang();
      tampilan.hentikan();
    },
  };
}
