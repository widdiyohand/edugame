import asyncio, sys
from playwright.async_api import async_playwright
sys.path.insert(0, __import__("os").path.dirname(__file__))
from umum import peramban, konteks, DASAR

async def main():
    async with async_playwright() as p:
        b = await peramban(p)
        k, galat = await konteks(b)
        pg = await k.new_page()
        await pg.goto(DASAR + "/demo/")
        await pg.wait_for_function("!document.getElementById('mulai').disabled", timeout=30000)
        await pg.click("#mulai")
        await pg.wait_for_selector(".lk-kartu.on", timeout=30000)
        await pg.wait_for_timeout(800)
        await pg.screenshot(path="dist/shots/demo-1.png")
        await pg.wait_for_selector(".lk-pesan.on", timeout=90000)
        await pg.screenshot(path="dist/shots/demo-2.png")
        await pg.keyboard.press("ArrowUp")
        await pg.wait_for_timeout(250)
        await pg.screenshot(path="dist/shots/demo-3.png")
        await b.close()
        print("GALAT", galat)
        if galat:
            sys.exit(1)
        print("DEMO OK")

asyncio.run(main())
