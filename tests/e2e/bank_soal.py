"""Tab Soal: bab dan soal (tambah, ubah, sembunyikan, hapus) serta kunci saat sesi berjalan.

Jalankan dengan database lokal yang bersih dan `npx wrangler dev --port 8787` menyala.
"""
import asyncio, sys, os
from playwright.async_api import async_playwright, expect
sys.path.insert(0, os.path.dirname(__file__))
from umum import peramban, konteks, DASAR

async def tab(pg, nama):
    await pg.click(f".tab button:has-text('{nama}')")

async def isi_soal(pg, teks, benar, s1, s2, penjelasan=""):
    await pg.fill("#soal-teks", teks)
    await pg.fill("#soal-benar", benar)
    await pg.fill("#soal-salah1", s1)
    await pg.fill("#soal-salah2", s2)
    await pg.fill("#soal-penjelasan", penjelasan)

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

        await tab(pg, "Soal")
        await expect(pg.locator("#soal-kelas")).to_have_value("X")
        bab4 = pg.locator(".bab-item", has_text="Negosiasi")
        await expect(bab4).to_contain_text("Bab IV")
        await expect(bab4).to_contain_text("33 soal tampak")

        # Bab baru
        await pg.fill("#judul-bab-baru", "Teks Eksplanasi")
        await pg.click("#tambah-bab")
        baru = pg.locator(".bab-item", has_text="Teks Eksplanasi")
        await expect(baru).to_contain_text("Bab VII")
        await expect(baru).to_contain_text("0 soal tampak")
        await expect(baru).to_have_attribute("aria-pressed", "true")
        await pg.click("#ubah-judul-bab")
        await pg.fill("#judul-bab-ubah", "Teks Eksplanasi Kompleks")
        await pg.click("#simpan-bab")
        await expect(pg.locator(".bab-item", has_text="Teks Eksplanasi Kompleks")).to_have_count(1)

        # Tambah soal
        await pg.click("#tambah-soal")
        await isi_soal(pg, "Teks eksplanasi menjelaskan …", "proses", "tokoh", "rima", "Eksplanasi menerangkan proses terjadinya sesuatu.")
        await pg.screenshot(path="dist/shots/soal-form-ponsel.png")
        await pg.click("#simpan-soal")
        await expect(pg.locator(".soal-item")).to_have_count(1)
        await expect(pg.locator(".soal-item")).to_contain_text("Teks eksplanasi menjelaskan …")
        await expect(baru.or_(pg.locator(".bab-item", has_text="Kompleks"))).to_contain_text("1 soal tampak")

        # Ubah soal
        await pg.click(".soal-item button:has-text('Ubah')")
        await expect(pg.locator("#soal-benar")).to_have_value("proses")
        await pg.fill("#soal-teks", "Tujuan teks eksplanasi adalah menjelaskan …")
        await pg.click("#simpan-soal")
        await expect(pg.locator(".soal-item")).to_contain_text("Tujuan teks eksplanasi")

        # Jawaban terlalu panjang ditolak di halaman
        await pg.click(".soal-item button:has-text('Ubah')")
        await pg.fill("#soal-benar", "a" * 17)
        await expect(pg.locator("#hitung-soal-benar")).to_have_text("17/16")
        await pg.click("#simpan-soal")
        await expect(pg.locator("#galat-soal")).to_contain_text("jawaban maks 16 karakter")
        await expect(pg.locator("#form-soal")).to_be_visible()
        await pg.click("#batal-soal")
        await expect(pg.locator("#form-soal")).to_have_count(0)
        await expect(pg.locator(".soal-item")).to_contain_text("proses")

        # Sembunyikan, tampilkan, hapus
        await pg.click(".soal-item button:has-text('Sembunyikan')")
        await expect(pg.locator(".soal-item")).to_contain_text("Disembunyikan")
        await expect(pg.locator(".bab-item", has_text="Kompleks")).to_contain_text("0 soal tampak")
        await pg.click(".soal-item button:has-text('Tampilkan')")
        await expect(pg.locator(".soal-item")).not_to_contain_text("Disembunyikan")
        await expect(pg.locator("#hapus-bab")).to_have_count(0)
        await pg.click(".soal-item button:has-text('Hapus')")
        await pg.click("#dialog-ya")
        await expect(pg.locator(".soal-item")).to_have_count(0)

        # Hapus bab kosong
        await pg.click("#hapus-bab")
        await pg.click("#dialog-ya")
        await expect(pg.locator(".bab-item", has_text="Kompleks")).to_have_count(0)

        # Bab IV: 33 soal, belum pernah dipakai → ada tombol Hapus
        await bab4.click()
        await expect(pg.locator(".soal-item")).to_have_count(33)
        await expect(pg.locator(".soal-item").first.locator("button:has-text('Hapus')")).to_have_count(1)
        await expect(pg.locator("#hapus-bab")).to_have_count(0)

        # Sesi terbuka mengunci soal yang terpilih
        await tab(pg, "Siswa")
        await pg.fill("#nama-rombel", "X A")
        await pg.click("button:has-text('Tambah rombel')")
        await tab(pg, "Sesi")
        await pg.fill("#jumlah-soal", "5")
        await pg.click("button:has-text('Buka sesi')")
        await pg.wait_for_selector("#kode-sesi")
        await tab(pg, "Soal")
        await bab4.click()
        terkunci = pg.locator(".soal-item.terkunci")
        await expect(terkunci).to_have_count(5)
        await expect(terkunci.first.locator("button:has-text('Ubah')")).to_be_disabled()
        await expect(terkunci.first).to_contain_text("Sedang dipakai di sesi")
        await expect(terkunci.first).to_contain_text("keluar 1×")
        await expect(terkunci.first.locator("button:has-text('Hapus')")).to_have_count(0)
        await pg.screenshot(path="dist/shots/soal-daftar-ponsel.png")
        await terkunci.first.screenshot(path="dist/shots/soal-terkunci.png")
        await pg.locator(".soal-item:not(.terkunci)").first.screenshot(path="dist/shots/soal-biasa.png")

        # Tampilan lebar
        await pg.set_viewport_size({"width": 1280, "height": 900})
        await pg.locator(".soal-item:not(.terkunci) button:has-text('Ubah')").first.click()
        await pg.screenshot(path="dist/shots/soal-form-lebar.png")
        await pg.click("#batal-soal")
        await b.close()
        print("GALAT", galat)
        if galat:
            sys.exit(1)
        print("BANK SOAL OK")

asyncio.run(main())
