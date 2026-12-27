import asyncio, sys, os, json
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
from umum import peramban, konteks, DASAR, AKAR

KUNCI = {s["teks"]: s["benar"] for s in json.load(open(os.path.join(AKAR, "seed/soal-x-bab4.json")))}
NAMA = ["Ani", "Budi", "Cici", "Dedi", "Eka", "Fajar", "Gita", "Hadi", "Indah", "Joko", "Kiki", "Lina", "Made", "Nur"]

async def main():
    async with async_playwright() as p:
        b = await peramban(p)
        k, galat = await konteks(b, ponsel=False)
        pg = await k.new_page()
        await pg.goto(DASAR + "/guru/")
        rq = pg.request
        await rq.post(DASAR + "/api/guru/setup", data={"kodePenyiapan": "uji-123", "password": "rahasia123"})
        rid = (await (await rq.post(DASAR + "/api/guru/rombel", data={"nama": "X TKJ 2", "kelas": "X"})).json())["id"]
        await rq.post(DASAR + f"/api/guru/rombel/{rid}/siswa", data={"teks": "\n".join(NAMA)})
        bab = [x for x in (await (await rq.get(DASAR + "/api/guru/bab?kelas=X")).json())["bab"] if x["nomor"] == 4][0]
        sesi = await (await rq.post(DASAR + "/api/guru/sesi", data={"rombelId": rid, "babId": bab["id"], "tingkat": "pemula", "jumlahSoal": 5})).json()
        cek = await (await rq.post(DASAR + "/api/sesi/cek", data={"kode": sesi["kode"]})).json()
        siswa = cek["siswa"]
        await rq.post(DASAR + f"/api/guru/sesi/{sesi['id']}/mulai")
        sr = await p.request.new_context()
        for i, s in enumerate(siswa):
            tok = (await (await sr.post(DASAR + "/api/siswa/masuk", data={"sesiId": sesi["id"], "siswaId": s["id"], "pin": "1234"})).json())["token"]
            h = {"authorization": "Bearer " + tok}
            await sr.post(DASAR + f"/api/sesi/{sesi['id']}/gabung", headers=h)
            paket = await (await sr.get(DASAR + f"/api/sesi/{sesi['id']}/paket", headers=h)).json()
            for j, q in enumerate(paket["soal"][: (i % 5) + 1]):
                pilihan = KUNCI[q["teks"]] if (i + j) % 3 else q["pilihan"][0]
                await sr.post(DASAR + f"/api/sesi/{sesi['id']}/jawab", headers=h, data={"soalId": q["soalId"], "pilihan": pilihan, "koin": i})
        await pg.set_viewport_size({"width": 1280, "height": 720})
        await pg.goto(DASAR + f"/layar/?sesi={sesi['id']}")
        await pg.wait_for_selector(".baris-papan:not(.kepala)")
        await pg.wait_for_timeout(500)
        await pg.screenshot(path="dist/shots/layar-1.png", full_page=True)
        baris = await pg.locator(".baris-papan:not(.kepala)").count()
        print("BARIS", baris)
        await b.close()
        print("GALAT", galat)
        sys.exit(1 if galat or baris != len(NAMA) else 0)

asyncio.run(main())
