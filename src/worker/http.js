// Pembantu kecil untuk respons JSON.

/** Kirim galat JSON berbahasa Indonesia: { error, ...extra }. */
export function fail(c, status, pesan, extra = {}) {
  return c.json({ error: pesan, ...extra }, status);
}

/** Alamat IP peminta (dipakai untuk pembatasan percobaan). */
export function ip(c) {
  return c.req.header("CF-Connecting-IP") || "lokal";
}

export function now() {
  return Date.now();
}
