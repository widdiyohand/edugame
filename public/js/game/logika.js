// Logika lari murni: tanpa Three.js, supaya bisa diuji di Node.
// Pemain diam di z = 0; semua benda bergerak dari z = -JARAK_MUNCUL ke arah +z.
import { LAJUR, JARAK_MUNCUL, JEDA_GERBANG, ZONA_BEBAS_PETI, kecepatan as kecepatanDasar } from "../shared/aturan.js";

const LAMA_LOMPAT = 0.65; // detik
const PUNCAK_LOMPAT = 1.6;
const TINGGI_AMAN = 0.9; // di atas ini peti terlewati
const PENGALI_TABRAK = 0.45;
const PULIH_PER_DETIK = 0.7;
const JARAK_KENA = 0.7;
const JARAK_HAPUS = 12;
const KOIN_PER_BARIS = 5;
const JEDA_KOIN = 1.8;
const PANJANG_BARIS = (KOIN_PER_BARIS - 1) * JEDA_KOIN;

export class LogikaLari {
  constructor({ jumlahSoal, tingkat, acak = Math.random, gerbangPertama = 1.8 }) {
    this.jumlahSoal = jumlahSoal;
    this.tingkat = tingkat;
    this.acak = acak;
    this.lajur = 1;
    this.tinggi = 0;
    this.gerbangSelesai = 0;
    this.entitas = [];
    this.selesai = false;
    this.jarak = 0; // jarak yang sudah ditempuh
    this.kecepatan = kecepatanDasar(tingkat, 0);
    this._t = 0;
    this._idBerikut = 1;
    this._gerbangDibuat = 0;
    this._gerbangMenunggu = null; // gerbang yang jawabannya belum selesai
    this._jadwalGerbang = gerbangPertama; // waktu muncul gerbang berikutnya (null = menunggu jawaban)
    this._jarakGerbangTerakhir = -Infinity; // jarak saat gerbang terakhir muncul
    this._cdBenda = 1 + this.acak() * 0.7;
    this._lompatT = -1;
    this._pengali = 1;
    this._redam = 1;
  }

  geser(arah) { this.keLajur(this.lajur + (arah < 0 ? -1 : 1)); }
  keLajur(i) { if (!this.selesai) this.lajur = Math.max(0, Math.min(LAJUR.length - 1, i | 0)); }
  lompat() { if (!this.selesai && this._lompatT < 0) this._lompatT = 0; }

  selesaikanGerbang() {
    if (!this._gerbangMenunggu) return;
    this._gerbangMenunggu = null;
    this.gerbangSelesai++;
    this._jadwalGerbang = this._gerbangDibuat < this.jumlahSoal ? this._t + JEDA_GERBANG : null;
  }

  akhiri() { this.selesai = true; }

  tambahEntitas(jenis, lajur, z, ekstra = {}) {
    const e = { id: this._idBerikut++, jenis, lajur, z, kena: false, ...ekstra };
    this.entitas.push(e);
    return e.id;
  }

  /** Boleh memunculkan benda sepanjang `panjang` sekarang tanpa mendekati gerbang mana pun? */
  _bolehBenda(panjang) {
    const butuh = panjang + ZONA_BEBAS_PETI;
    if (this.jarak - this._jarakGerbangTerakhir < ZONA_BEBAS_PETI) return false;
    const vMin = kecepatanDasar(this.tingkat, this.gerbangSelesai) * PENGALI_TABRAK;
    if (this._gerbangMenunggu) {
      // Gerbang berikutnya paling cepat muncul setelah gerbang ini tiba + jeda.
      return -this._gerbangMenunggu.z + vMin * JEDA_GERBANG >= butuh;
    }
    if (this._jadwalGerbang !== null) return vMin * (this._jadwalGerbang - this._t) >= butuh;
    return true; // tidak ada gerbang lagi
  }

  _munculkanBenda() {
    if (this.acak() < 0.6) {
      const lajur = Math.floor(this.acak() * 3) % 3;
      if (!this._bolehBenda(PANJANG_BARIS)) return;
      for (let i = 0; i < KOIN_PER_BARIS; i++) this.tambahEntitas("koin", lajur, -JARAK_MUNCUL - i * JEDA_KOIN);
    } else {
      const dua = this.acak() < 0.35;
      const pertama = Math.floor(this.acak() * 3) % 3;
      if (!this._bolehBenda(0)) return;
      const lajur = dua ? [pertama, (pertama + 1 + (this.acak() < 0.5 ? 0 : 1)) % 3] : [pertama];
      for (const l of lajur) this.tambahEntitas("peti", l, -JARAK_MUNCUL);
    }
  }

  perbarui(dt) {
    const ev = [];
    this._t += dt;

    // kecepatan
    this._pengali = Math.min(1, this._pengali + PULIH_PER_DETIK * dt);
    if (this.selesai) this._redam *= Math.max(0, 1 - 2.5 * dt);
    this.kecepatan = kecepatanDasar(this.tingkat, this.gerbangSelesai) * this._pengali * this._redam;
    const dz = this.kecepatan * dt;
    this.jarak += dz;

    // lompat
    if (this._lompatT >= 0) {
      this._lompatT += dt;
      const p = this._lompatT / LAMA_LOMPAT;
      if (p >= 1) { this._lompatT = -1; this.tinggi = 0; }
      else this.tinggi = 4 * PUNCAK_LOMPAT * p * (1 - p);
    }

    if (!this.selesai) {
      // gerbang
      if (!this._gerbangMenunggu && this._jadwalGerbang !== null && this._t >= this._jadwalGerbang && this._gerbangDibuat < this.jumlahSoal) {
        const indeks = this._gerbangDibuat++;
        const id = this.tambahEntitas("gerbang", 1, -JARAK_MUNCUL, { indeks, tiba: false });
        this._gerbangMenunggu = this.entitas.find((e) => e.id === id);
        this._jadwalGerbang = null;
        this._jarakGerbangTerakhir = this.jarak;
        ev.push({ jenis: "gerbangMuncul", indeks });
      }
      // benda
      this._cdBenda -= dt;
      if (this._cdBenda <= 0) {
        this._cdBenda = 1 + this.acak() * 0.7;
        this._munculkanBenda();
      }
    }

    // gerak, tabrakan, hapus
    const sisa = [];
    for (const e of this.entitas) {
      e.z += dz;
      if (!this.selesai) {
        if (e.jenis === "gerbang" && !e.tiba && e.z >= -0.2) {
          e.tiba = true;
          ev.push({ jenis: "gerbangTiba", indeks: e.indeks, lajur: this.lajur });
        } else if (!e.kena && e.jenis !== "gerbang" && Math.abs(e.z) < JARAK_KENA && e.lajur === this.lajur) {
          if (e.jenis === "koin") { e.kena = true; ev.push({ jenis: "koin", id: e.id }); }
          else if (this.tinggi < TINGGI_AMAN) { e.kena = true; this._pengali = PENGALI_TABRAK; ev.push({ jenis: "tabrakPeti", id: e.id }); }
        }
      }
      if (e.z > JARAK_HAPUS) ev.push({ jenis: "hapus", id: e.id });
      else sisa.push(e);
    }
    this.entitas = sisa;
    // Kecepatan terkini, sudah memperhitungkan tabrakan di bingkai ini.
    this.kecepatan = kecepatanDasar(this.tingkat, this.gerbangSelesai) * this._pengali * this._redam;
    return ev;
  }
}
