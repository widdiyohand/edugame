"""Perangkat tanpa WebGL: demo, halaman tes, dan alur siswa harus memberi pesan, bukan layar kosong.

Jalankan dengan database lokal yang bersih dan `npx wrangler dev --port 8787` menyala.
"""
import asyncio, sys, os
from playwright.async_api import async_playwright, expect
sys.path.insert(0, os.path.dirname(__file__))
from umum import konteks, DASAR

PESAN = "HP ini tidak bisa menampilkan 3D"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--disable-3d-apis"])
        kg, galat_guru = await konteks(b, ponsel=False)
        ks, galat_siswa = await konteks(b, ponsel=True)

        # Halaman tes jaringan menandai WebGL mati
        tes = await ks.new_page()
        await tes.goto(DASAR + "/tes/")
        await expect(tes.locator("#ringkasan")).to_contain_text(PESAN, timeout=20000)
        await tes.screenshot(path="dist/shots/tanpa-gl-1-tes.png")

        # Demo: tombol tetap mati dan pesannya jelas
        demo = await ks.new_page()
        await demo.goto(DASAR + "/demo/")
        await expect(demo.locator("#info")).to_contain_text(PESAN, timeout=20000)
        assert await demo.locator("#mulai").is_disabled()
        await demo.screenshot(path="dist/shots/tanpa-gl-2-demo.png")

        # Guru menyiapkan kelas dan sesi
        guru = await kg.new_page()
        await guru.goto(DASAR + "/guru/")
        await guru.fill("#kode-penyiapan", "uji-123")
        await guru.fill("#password", "rahasia123")
        await guru.fill("#password2", "rahasia123")
        await guru.click("button[type=submit]")
        await guru.click("button[role=tab]:has-text('Siswa')")
        await guru.fill("#nama-rombel", "X TKJ 1")
        await guru.click("button:has-text('Tambah rombel')")
        await guru.wait_for_selector("#tempel-nama")
        await guru.fill("#tempel-nama", "Budi Santoso\nSiti")
        await guru.click("button:has-text('Tambahkan')")
        await guru.wait_for_selector("#tabel-siswa")
        await guru.click("button[role=tab]:has-text('Sesi')")
        await guru.wait_for_selector("#pilih-bab")
        await guru.fill("#jumlah-soal", "5")
        await guru.click("button:has-text('Buka sesi')")
        await guru.wait_for_selector("#kode-sesi")
        kode = (await guru.text_content("#kode-sesi")).strip()

        # Siswa masuk: peringatan sudah tampil di lobi
        siswa = await ks.new_page()
        await siswa.goto(DASAR + "/")
        await siswa.fill("input[aria-label='Kode sesi']", kode)
        await siswa.click("button:has-text('Masuk')")
        await siswa.click("button:has-text('Budi Santoso')")
        await siswa.fill("input[aria-label='Buat PIN 4 angka']", "1234")
        await siswa.fill("input[aria-label='Ulangi PIN']", "1234")
        await siswa.click("button[type=submit]")
        await siswa.wait_for_selector("text=Halo, Budi Santoso!")
        await expect(siswa.locator("#app")).to_contain_text(PESAN)

        # Guru menekan Mulai: HP siswa menampilkan pesan, bukan layar kosong
        await guru.click("#mulai-sesi")
        await expect(siswa.locator("#app")).to_contain_text(PESAN, timeout=15000)
        await expect(siswa.locator("button:has-text('Muat ulang')")).to_be_visible()
        assert await siswa.locator("#app").is_visible()
        await siswa.screenshot(path="dist/shots/tanpa-gl-3-siswa.png")

        await b.close()
        galat = galat_guru + galat_siswa
        print("GALAT", galat)
        if galat:
            sys.exit(1)
        print("TANPA WEBGL OK")

asyncio.run(main())
