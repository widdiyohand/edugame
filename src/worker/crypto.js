// Hash rahasia (password guru, PIN siswa) dengan PBKDF2-SHA256 lewat WebCrypto.
export const ITERASI_GURU = 20000; // muat di 10 ms CPU paket gratis; login guru juga dibatasi 10x per 10 menit
export const ITERASI_PIN = 20000;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const dariHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));

export async function hashRahasia(rahasia, iterasi, saltHex) {
  const salt = saltHex ? dariHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const kunci = await crypto.subtle.importKey("raw", new TextEncoder().encode(rahasia), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iterasi }, kunci, 256);
  return { hash: hex(bits), salt: hex(salt) };
}

export async function cocokRahasia(rahasia, hash, salt, iterasi) {
  const h = (await hashRahasia(rahasia, iterasi, salt)).hash;
  if (h.length !== hash.length) return false;
  let beda = 0;
  for (let i = 0; i < h.length; i++) beda |= h.charCodeAt(i) ^ hash.charCodeAt(i);
  return beda === 0;
}

export function tokenAcak() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}
