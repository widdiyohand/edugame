"""Pembantu Playwright bersama untuk uji ujung ke ujung."""
import os
from playwright.async_api import async_playwright

AKAR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
THREE = os.path.join(AKAR, "node_modules/three/build/three.module.min.js")
DASAR = os.environ.get("LK_URL", "http://localhost:8787")

async def peramban(p):
    return await p.chromium.launch(
        executable_path="/usr/bin/google-chrome",
        args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    )

async def konteks(b, ponsel=True):
    if ponsel:
        k = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    else:
        k = await b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    galat = []

    async def rute(r):
        u = r.request.url
        if "three.module.min.js" in u and "localhost" not in u:
            await r.fulfill(path=THREE, content_type="text/javascript")
        elif "fonts.g" in u:
            await r.abort()
        else:
            await r.continue_()

    await k.route("**/*", rute)
    k.on("page", lambda pg: pg.on("pageerror", lambda e: galat.append(str(e))))
    return k, galat
