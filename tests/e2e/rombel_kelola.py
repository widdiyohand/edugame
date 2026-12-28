"""Tab Siswa: ubah nama/kelas rombel, dan hapus rombel (dengan ketik nama bila sudah pernah main).

Jalankan dengan database lokal yang bersih dan `npx wrangler dev --port 8787` menyala.
"""
import asyncio, sys, os
from playwright.async_api import async_playwright, expect
sys.path.insert(0, os.path.dirname(__file__))
from umum import peramban, konteks, DASAR

async def tab(pg, nama):
    await pg.click(f".tab button:has-text('{nama}')")

async def pilih(pg, nama):
    """Pilih kartu rombel lalu tunggu detailnya tampil (hindari mengisi detail rombel sebelumnya)."""
    await pg.click(f"button.rombel:has-text('{nama}')")
    await expect(pg.locator("section.panel h2", has_text=nama + " · Kelas")).to_have_count(1)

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

        await tab(pg, "Siswa")
        for nama in ["X A", "X B"]:
            await pg.fill("#nama-rombel", nama)
            await pg.click("button:has-text('Tambah rombel')")
            await expect(pg.locator("button.rombel", has_text=nama)).to_have_count(1)
        await pilih(pg, "X A")
        await pg.fill("#tempel-nama", "Budi\nSiti")
        await pg.click("button:has-text('Tambahkan')")
        await expect(pg.locator("#tabel-siswa tbody tr")).to_have_count(2)

        # Ubah nama rombel
        await pg.click("#ubah-rombel")
        await pg.fill("#nama-rombel-ubah", "X A Baru")
        await pg.click("#simpan-rombel")
        await expect(pg.locator("button.rombel", has_text="X A Baru")).to_have_count(1)
        await expect(pg.locator("h2", has_text="X A Baru · Kelas X")).to_have_count(1)

        # Buka sesi untuk X A Baru
        await tab(pg, "Sesi")
        await pg.select_option("#pilih-rombel", label="X A Baru (2 siswa)")
        await pg.click("button:has-text('Buka sesi')")
        await pg.wait_for_selector("#kode-sesi")

        # Selama sesi terbuka: kelas tidak bisa diubah, hapus ditolak dengan pesan
        await tab(pg, "Siswa")
        await pilih(pg, "X A Baru")
        await pg.click("#ubah-rombel")
        await expect(pg.locator("#kelas-rombel-ubah")).to_be_disabled()
        await pg.click("#batal-rombel")
        await pg.click("#hapus-rombel")
        await expect(pg.locator("#banner")).to_contain_text("Tutup sesinya dulu")
        await expect(pg.locator("#dialog")).to_be_hidden()
        await pg.click("#banner button")

        # Tutup sesinya
        await tab(pg, "Sesi")
        await pg.click("#tutup-sesi")
        await pg.click("#dialog-ya")
        await pg.wait_for_selector("text=Sesi ditutup")

        # Hapus rombel yang sudah pernah main: wajib ketik nama
        await tab(pg, "Siswa")
        await pilih(pg, "X A Baru")
        await pg.click("#hapus-rombel")
        await expect(pg.locator("#konfirmasi-nama")).to_be_visible()
        await expect(pg.locator("#dialog-teks")).to_contain_text("1 sesi")
        await pg.fill("#konfirmasi-nama", "X A")
        await expect(pg.locator("#dialog-ya")).to_be_disabled()
        await pg.screenshot(path="dist/shots/rombel-hapus.png")
        await pg.click("#dialog-batal")
        await expect(pg.locator("button.rombel", has_text="X A Baru")).to_have_count(1)
        await pg.click("#hapus-rombel")
        await expect(pg.locator("#konfirmasi-nama")).to_have_value("")
        await pg.fill("#konfirmasi-nama", "  x a baru ")
        await pg.click("#dialog-ya")
        await expect(pg.locator("button.rombel", has_text="X A Baru")).to_have_count(0)

        # Rombel tanpa sesi: konfirmasi biasa
        await pilih(pg, "X B")
        await pg.click("#hapus-rombel")
        await expect(pg.locator("#konfirmasi-nama")).to_be_hidden()
        await expect(pg.locator("#dialog-teks")).to_have_text("Hapus X B beserta 0 siswa?")
        await pg.click("#dialog-ya")
        await expect(pg.locator("button.rombel")).to_have_count(0)
        await expect(pg.locator("text=Belum ada rombel")).to_have_count(1)
        await b.close()
        print("GALAT", galat)
        if galat:
            sys.exit(1)
        print("ROMBEL KELOLA OK")

asyncio.run(main())
