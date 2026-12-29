"""Form Buka sesi menyesuaikan jumlah soal dengan soal yang tampak di bab (bab buatan guru bisa kecil).

Jalankan dengan database lokal yang bersih dan `npx wrangler dev --port 8787` menyala.
"""
import asyncio, sys, os
from playwright.async_api import async_playwright, expect
sys.path.insert(0, os.path.dirname(__file__))
from umum import peramban, konteks, DASAR

SIAPKAN = """async () => {
  const j = async (m, p, b) => { const r = await fetch(p, { method: m, headers: { "content-type": "application/json" }, body: b && JSON.stringify(b) }); if (!r.ok) throw new Error(p + " " + r.status); return r.json(); };
  await j("POST", "/api/guru/rombel", { nama: "X A", kelas: "X" });
  const bab = (await j("GET", "/api/guru/bab?kelas=X")).bab;
  const bab4 = bab.find((b) => b.nomor === 4).id;
  const soal = (await j("GET", `/api/guru/bab/${bab4}/soal`)).soal;
  for (const s of soal.slice(6)) await j("POST", `/api/guru/soal/${s.id}/sembunyi`, { tersembunyi: true });
  const baru = await j("POST", "/api/guru/bab", { kelas: "X", judul: "Teks Eksplanasi" });
  for (const [i, t] of ["satu", "dua", "tiga"].entries()) await j("POST", `/api/guru/bab/${baru.id}/soal`, { teks: "Soal " + t, benar: "a" + i, salah: ["b" + i, "c" + i] });
}"""

async def main():
    async with async_playwright() as p:
        b = await peramban(p)
        k, galat = await konteks(b, ponsel=True)
        pg = await k.new_page()
        await pg.goto(DASAR + "/guru/")
        await pg.fill("#kode-penyiapan", "uji-123")
        await pg.fill("#password", "rahasia123")
        await pg.fill("#password2", "rahasia123")
        await pg.click("button:has-text('Siapkan')")
        await pg.wait_for_selector("text=Buka sesi")
        await pg.evaluate(SIAPKAN)
        await pg.reload()
        await pg.wait_for_selector("#pilih-bab")

        bab4 = pg.locator("#pilih-bab option", has_text="Negosiasi")
        await expect(bab4).to_contain_text("(6 soal)")
        kecil = pg.locator("#pilih-bab option", has_text="Teks Eksplanasi")
        await expect(kecil).to_contain_text("(3 soal, butuh 5)")
        await expect(kecil).to_be_disabled()
        await expect(pg.locator("#jumlah-soal")).to_have_attribute("max", "6")
        await expect(pg.locator("#jumlah-soal")).to_have_value("6")
        await expect(pg.locator("label[for='jumlah-soal']")).to_have_text("Jumlah soal (5–6)")
        await pg.screenshot(path="dist/shots/jumlah-soal.png")
        await pg.click("button:has-text('Buka sesi')")
        await pg.wait_for_selector("#kode-sesi")
        await expect(pg.locator("text=6 soal")).to_have_count(1)
        await b.close()
        print("GALAT", galat)
        if galat:
            sys.exit(1)
        print("JUMLAH SOAL OK")

asyncio.run(main())
