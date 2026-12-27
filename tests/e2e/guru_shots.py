import asyncio, sys, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
from umum import peramban, konteks, DASAR

async def main():
    async with async_playwright() as p:
        b = await peramban(p)
        k, galat = await konteks(b, ponsel=False)
        pg = await k.new_page()
        await pg.goto(DASAR + "/guru/")
        await pg.fill("#kode-penyiapan", "uji-123")
        await pg.fill("#password", "rahasia123")
        await pg.fill("#password2", "rahasia123")
        await pg.screenshot(path="dist/shots/guru-1-setup.png")
        await pg.click("button[type=submit]")
        await pg.wait_for_selector("text=Buka sesi")
        await pg.screenshot(path="dist/shots/guru-2-sesi-kosong.png")
        await pg.click("button[role=tab]:has-text('Siswa')")
        await pg.fill("#nama-rombel", "X TKJ 1")
        await pg.click("button:has-text('Tambah rombel')")
        await pg.wait_for_selector("#tempel-nama")
        await pg.fill("#tempel-nama", "No\tNama\n1\tBudi Santoso\n2\tSiti Aminah\n3\tAni")
        await pg.click("button:has-text('Tambahkan')")
        await pg.wait_for_selector("#tabel-siswa")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path="dist/shots/guru-3-siswa.png", full_page=True)
        await pg.click("button[role=tab]:has-text('Sesi')")
        await pg.wait_for_selector("#pilih-bab")
        await pg.screenshot(path="dist/shots/guru-4-form.png", full_page=True)
        await pg.click("button:has-text('Buka sesi')")
        await pg.wait_for_selector("#kode-sesi")
        await pg.screenshot(path="dist/shots/guru-5-panel.png")
        print("KODE", await pg.text_content("#kode-sesi"))
        await b.close()
        print("GALAT", galat)
        sys.exit(1 if galat else 0)

asyncio.run(main())
