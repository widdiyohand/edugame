// Mengurai daftar nama yang ditempel dari Excel, Word, atau ketikan biasa.
const MAKS = 60;
const JUDUL_NAMA = /^nama(\s|$)/i; // "Nama", "NAMA", "Nama Siswa", "Nama Peserta Didik"
const BUKAN_NAMA = /^[\d\s.,)(#/-]+$/; // nomor urut, NIS, sel berisi angka saja
const jumlahHuruf = (s) => (s.match(/\p{L}/gu) || []).length;
const rapikan = (s) => s.replace(/^\d+\s*[.)]\s*/, "").replace(/\s+/g, " ").trim();

function pilihSel(sel, kolom) {
  if (kolom >= 0 && sel[kolom] && !BUKAN_NAMA.test(sel[kolom])) return sel[kolom];
  // Tanpa judul: ambil sel yang paling banyak hurufnya (melewati nomor, NIS, L/P, JK).
  let terbaik = "";
  for (const s of sel) if (s && !BUKAN_NAMA.test(s) && jumlahHuruf(s) > jumlahHuruf(terbaik)) terbaik = s;
  return terbaik;
}

export function uraiDaftarNama(teks) {
  if (typeof teks !== "string") return [];
  const hasil = [];
  const sudah = new Set();
  let kolom = -1;
  for (const baris of teks.split(/\r?\n/)) {
    const sel = baris.split("\t").map((s) => s.trim());
    const judul = sel.findIndex((s) => JUDUL_NAMA.test(s));
    if (judul >= 0) {
      kolom = sel.length > 1 ? judul : -1; // baris judul: ingat kolom nama, lalu lewati
      continue;
    }
    const nama = rapikan(pilihSel(sel, kolom));
    if (!nama || nama.length > MAKS || BUKAN_NAMA.test(nama)) continue;
    const kunci = nama.toLowerCase();
    if (sudah.has(kunci)) continue;
    sudah.add(kunci);
    hasil.push(nama);
  }
  return hasil;
}
