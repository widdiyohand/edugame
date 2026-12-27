"""Uji ujung ke ujung: guru menyiapkan kelas, siswa main, layar peringkat, guru menutup sesi.

Jalankan dengan database lokal yang bersih dan `npx wrangler dev --port 8787` menyala.
"""
import asyncio, sys, os
from playwright.async_api import async_playwright, expect
sys.path.insert(0, os.path.dirname(__file__))
from umum import peramban, konteks, DASAR

NAMA_ANEH = "<b>O'Neil</b> & co"

async def foto(pg, nama):
    await pg.screenshot(path=f"dist/shots/e2e-{nama}.png")

async def main():
    async with async_playwright() as p:
        b = await peramban(p)
        kg, galat_guru = await konteks(b, ponsel=False)
        ks, galat_siswa = await konteks(b, ponsel=True)
        guru = await kg.new_page()
        siswa = await ks.new_page()

        # 1. Guru menyiapkan halaman, rombel, dan daftar nama
        await guru.goto(DASAR + "/guru/")
        await guru.fill("#kode-penyiapan", "uji-123")
        await guru.fill("#password", "rahasia123")
        await guru.fill("#password2", "rahasia123")
        await guru.click("button[type=submit]")
        await guru.click("button[role=tab]:has-text('Siswa')")
        await guru.fill("#nama-rombel", "X TKJ 1")
        await guru.click("button:has-text('Tambah rombel')")
        await guru.wait_for_selector("#tempel-nama")
        await guru.fill("#tempel-nama", "No\tNama\n1\tBudi Santoso\n2\t" + NAMA_ANEH + "\n3\tSiti")
        await guru.click("button:has-text('Tambahkan')")
        await guru.wait_for_selector("#tabel-siswa")
        await foto(guru, "1-siswa")

        # 2. Nama dengan karakter khusus tampil apa adanya
        sel = guru.locator("td.nama-siswa")
        await expect(sel).to_have_count(3)
        teks = await sel.all_text_contents()
        assert NAMA_ANEH in teks, teks
        sel_aneh = guru.locator("td.nama-siswa", has_text="O'Neil")
        assert await sel_aneh.locator("b").count() == 0, "nama menyisipkan HTML"

        # 3. Guru membuka sesi
        await guru.click("button[role=tab]:has-text('Sesi')")
        await guru.wait_for_selector("#pilih-bab")
        await guru.fill("#jumlah-soal", "5")
        await guru.click("button:has-text('Buka sesi')")
        await guru.wait_for_selector("#kode-sesi")
        kode = (await guru.text_content("#kode-sesi")).strip()
        href = await guru.get_attribute("a:has-text('Buka layar proyektor')", "href")
        await foto(guru, "2-panel")

        # 4. Siswa masuk
        await siswa.goto(DASAR + "/")
        await siswa.fill("input[aria-label='Kode sesi']", kode)
        await siswa.click("button:has-text('Masuk')")
        await siswa.click("button:has-text('Budi Santoso')")
        await siswa.fill("input[aria-label='Buat PIN 4 angka']", "1234")
        await siswa.fill("input[aria-label='Ulangi PIN']", "1234")
        await siswa.click("button[type=submit]")
        await siswa.wait_for_selector("text=Halo, Budi Santoso!")
        await foto(siswa, "3-lobi")

        # 5. Guru menekan Mulai, siswa lari sampai gerbang pertama
        await guru.click("#mulai-sesi")
        await siswa.wait_for_selector(".lk-kartu.on", timeout=60000)
        await foto(siswa, "4-soal")
        await siswa.wait_for_selector(".lk-pesan.on:has-text('Benar'), .lk-pesan.on:has-text('Kurang tepat')", timeout=180000)
        await foto(siswa, "5-gerbang")

        # 6. Layar proyektor menunjukkan Budi di soal 1/5
        layar = await kg.new_page()
        await layar.set_viewport_size({"width": 1280, "height": 720})
        await layar.goto(DASAR + href)
        baris = layar.locator(".baris-papan:not(.kepala)", has_text="Budi Santoso")
        await expect(baris).to_have_count(1, timeout=10000)
        await expect(baris.locator(".soal")).to_have_text("1/5", timeout=10000)
        poin = int(await baris.locator(".poin").text_content())
        assert poin >= 0
        await foto(layar, "6-layar")

        # 7. Guru menutup sesi; HP siswa pindah ke ringkasan
        await guru.bring_to_front()
        await guru.click("#tutup-sesi")
        await guru.click("#dialog-ya")
        await guru.wait_for_selector("text=Sesi ditutup. Poin tersimpan.")
        await siswa.wait_for_selector("text=Sesi sudah ditutup guru.", timeout=15000)
        await siswa.wait_for_selector("text=Selesai!")
        await foto(siswa, "7-hasil")

        await b.close()
        galat = galat_guru + galat_siswa
        print("GALAT", galat)
        if galat:
            sys.exit(1)
        print("ALUR OK")

asyncio.run(main())
