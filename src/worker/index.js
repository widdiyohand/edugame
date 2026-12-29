import { Router } from "./router.js";
import { fail, now } from "./http.js";
import { pasangGuruAuth } from "./guru-auth.js";
import { pasangRombel } from "./rombel.js";
import { pasangSesiGuru } from "./sesi-guru.js";
import { pasangBankSoal } from "./bank-soal.js";
import { pasangSesiSiswa } from "./sesi-siswa.js";
import { pasangMain } from "./main.js";

const app = new Router();

app.get("/api/ping", (c) => c.json({ ok: true, waktu: now() }));

pasangGuruAuth(app); // rute publik guru, lalu penjaga /api/guru/*
pasangRombel(app);
pasangSesiGuru(app);
pasangBankSoal(app);
pasangSesiSiswa(app);
pasangMain(app);

app.all("/api/*", (c) => fail(c, 404, "Alamat tidak ditemukan"));

// Selain /api, serahkan ke aset statis.
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

app.onError((err, c) => {
  console.error(err);
  return fail(c, 500, "Terjadi kesalahan di server. Coba lagi.");
});

export default { fetch: (req, env) => app.fetch(req, env) };
