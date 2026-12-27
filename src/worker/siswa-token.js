// Identitas siswa dari header Authorization: Bearer <token>.
export async function siswaDariToken(c) {
  const m = (c.req.header("authorization") || "").match(/^Bearer\s+([0-9a-f]{64})$/i);
  if (!m) return null;
  return c.env.DB.prepare(
    "SELECT s.id, s.nama, s.rombel_id FROM siswa_token t JOIN siswa s ON s.id = t.siswa_id WHERE t.token = ?",
  ).bind(m[1].toLowerCase()).first();
}

export function acak(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
