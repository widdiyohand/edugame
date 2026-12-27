// Mengurai daftar nama yang ditempel dari Excel, Word, atau ketikan biasa.
const JUDUL = new Set(["nama", "nama siswa", "nama lengkap"]);
const MAKS = 60;

export function uraiDaftarNama(teks) {
  if (typeof teks !== "string") return [];
  const hasil = [];
  const sudah = new Set();
  for (const baris of teks.split(/\r?\n/)) {
    // Ambil sel terakhir yang berisi huruf (melewati kolom nomor dan sel kosong).
    const sel = baris.split("\t").map((s) => s.trim()).filter((s) => s && !/^[\d\s.,)(#-]+$/.test(s));
    if (!sel.length) continue;
    const nama = sel[sel.length - 1].replace(/^\d+[.)]\s+/, "").replace(/\s+/g, " ").trim();
    if (!nama || nama.length > MAKS || JUDUL.has(nama.toLowerCase())) continue;
    const kunci = nama.toLowerCase();
    if (sudah.has(kunci)) continue;
    sudah.add(kunci);
    hasil.push(nama);
  }
  return hasil;
}
