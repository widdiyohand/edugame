// Menulis dist/seed.sql dari seed/*.json. Dengan --tinjau juga menulis dokumen periksa untuk guru.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { seedStatements, validasiSoal } from "./lib/seed.mjs";

const bab = JSON.parse(readFileSync("seed/bab-kelas-x.json", "utf8"));
const soalBab4 = JSON.parse(readFileSync("seed/soal-x-bab4.json", "utf8"));

const salah = soalBab4.map((s, i) => [i + 1, validasiSoal(s)]).filter(([, g]) => g.length);
if (salah.length) {
  console.error("Soal tidak valid:", JSON.stringify(salah));
  process.exit(1);
}

mkdirSync("dist", { recursive: true });
writeFileSync("dist/seed.sql", seedStatements(bab, { "X-4": soalBab4 }).join(";\n") + ";\n");
console.log(`dist/seed.sql: ${bab.length} bab, ${soalBab4.length} soal`);

if (process.argv.includes("--tinjau")) {
  const baris = ["# Soal Bab IV Negosiasi (Kelas X): untuk diperiksa", "", "Tandai soal yang perlu diperbaiki (nomor + perbaikannya). ✔ = jawaban benar, ✘ = pengecoh.", ""];
  soalBab4.forEach((s, i) => {
    baris.push(`${i + 1}. ${s.teks.replace(/\n/g, " / ")}`);
    baris.push(`   - ✔ ${s.benar}`);
    baris.push(`   - ✘ ${s.salah[0]}`);
    baris.push(`   - ✘ ${s.salah[1]}`);
    baris.push(`   - Penjelasan: ${s.penjelasan}`);
    baris.push("");
  });
  writeFileSync("dist/soal-bab4-untuk-diperiksa.md", baris.join("\n"));
  console.log("dist/soal-bab4-untuk-diperiksa.md ditulis");
}
