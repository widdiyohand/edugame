// Router mini bergaya Hono. Bundel worker harus kecil karena tiap deploy
// menempelkannya ke satu panggilan alat.

function pola(jalur) {
  if (jalur === "*") return { re: /^.*$/, kunci: [] };
  const kunci = [];
  const src = jalur
    .split("/")
    .map((bag) => {
      if (bag === "*") return ".*";
      if (bag.startsWith(":")) { kunci.push(bag.slice(1)); return "([^/]+)"; }
      return bag.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return { re: new RegExp("^" + src + "$"), kunci };
}

class Konteks {
  constructor(request, env, params) {
    this.env = env;
    this._vars = new Map();
    this._headers = new Headers();
    const url = new URL(request.url);
    let body;
    this.req = {
      raw: request,
      url: request.url,
      method: request.method,
      path: url.pathname,
      param: (k) => params[k],
      query: (k) => url.searchParams.get(k) ?? undefined,
      header: (k) => request.headers.get(k) ?? undefined,
      json: async () => {
        if (body === undefined) {
          try { body = await request.json(); } catch { body = {}; }
          if (body === null || typeof body !== "object") body = {};
        }
        return body;
      },
    };
  }
  set(k, v) { this._vars.set(k, v); }
  get(k) { return this._vars.get(k); }
  header(k, v) { this._headers.append(k, v); }
  json(data, status = 200) {
    const h = new Headers(this._headers);
    h.set("content-type", "application/json; charset=utf-8");
    h.set("cache-control", "no-store");
    return new Response(JSON.stringify(data), { status, headers: h });
  }
}

export class Router {
  constructor() {
    this.rute = [];
    this.penanganGalat = (e, c) => c.json({ error: "Terjadi kesalahan di server." }, 500);
  }
  tambah(metode, jalur, fn) {
    this.rute.push({ metode, ...pola(jalur), fn });
    return this;
  }
  get(j, f) { return this.tambah("GET", j, f); }
  post(j, f) { return this.tambah("POST", j, f); }
  patch(j, f) { return this.tambah("PATCH", j, f); }
  delete(j, f) { return this.tambah("DELETE", j, f); }
  all(j, f) { return this.tambah("*", j, f); }
  use(j, f) { return this.tambah("*", j, f); }
  onError(f) { this.penanganGalat = f; return this; }

  async fetch(request, env = {}) {
    const path = new URL(request.url).pathname;
    const cocok = [];
    for (const r of this.rute) {
      if (r.metode !== "*" && r.metode !== request.method) continue;
      const m = path.match(r.re);
      if (m) cocok.push({ fn: r.fn, params: Object.fromEntries(r.kunci.map((k, i) => [k, decodeURIComponent(m[i + 1])])) });
    }
    const c = new Konteks(request, env, {});
    const jalan = async (i) => {
      if (i >= cocok.length) return new Response("Tidak ditemukan", { status: 404 });
      const { fn, params } = cocok[i];
      c.req.param = (k) => params[k];
      return fn(c, () => jalan(i + 1));
    };
    try {
      return await jalan(0);
    } catch (e) {
      return this.penanganGalat(e, c);
    }
  }
}
