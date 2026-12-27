"""Kotak password guru punya tombol Lihat/Sembunyikan (form Siapkan dan form Masuk).

Jalankan dengan database lokal yang bersih dan `npx wrangler dev --port 8787` menyala.
"""
import asyncio, sys, os
from playwright.async_api import async_playwright, expect
sys.path.insert(0, os.path.dirname(__file__))
from umum import peramban, konteks, DASAR

async def cek_toggle(pg, id_kotak):
    kotak = pg.locator("#" + id_kotak)
    tombol = pg.locator(f"button[aria-controls='{id_kotak}']")
    await expect(kotak).to_have_attribute("type", "password")
    await expect(tombol).to_have_text("Lihat")
    await expect(tombol).to_have_attribute("aria-pressed", "false")
    await tombol.click()
    await expect(kotak).to_have_attribute("type", "text")
    await expect(tombol).to_have_text("Sembunyikan")
    await expect(tombol).to_have_attribute("aria-pressed", "true")
    await tombol.click()
    await expect(kotak).to_have_attribute("type", "password")
    await expect(tombol).to_have_text("Lihat")

async def main():
    async with async_playwright() as p:
        b = await peramban(p)
        k, galat = await konteks(b, ponsel=True)
        pg = await k.new_page()
        await pg.goto(DASAR + "/guru/")
        await pg.fill("#kode-penyiapan", "uji-123")
        await pg.fill("#password", "rahasia123")
        await pg.fill("#password2", "rahasia124")
        await cek_toggle(pg, "password")
        await cek_toggle(pg, "password2")
        # Tombol Lihat tidak boleh mengirim form
        await expect(pg.locator("text=Buka sesi")).to_have_count(0)
        await pg.locator("button[aria-controls='password2']").click()
        await pg.screenshot(path="dist/shots/lihat-password-1.png")
        await pg.fill("#password2", "rahasia123")
        await pg.click("button:has-text('Siapkan')")
        await pg.wait_for_selector("text=Buka sesi")
        await pg.click("#keluar")
        await pg.wait_for_selector("text=Masuk guru")
        await pg.fill("#password", "rahasia123")
        await cek_toggle(pg, "password")
        await pg.click("button:has-text('Masuk')")
        await pg.wait_for_selector("text=Buka sesi")
        await b.close()
        print("GALAT", galat)
        if galat:
            sys.exit(1)
        print("LIHAT PASSWORD OK")

asyncio.run(main())
