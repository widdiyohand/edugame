// Pembantu tekstur kanvas (dipakai dunia dan gerbang).
export const HURUF = '"Baloo 2", system-ui, sans-serif';

export function kanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

export function tekstur(THREE, c) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  if ("colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function kotakBulat(x, X, Y, W, H, R) {
  x.beginPath();
  x.moveTo(X + R, Y);
  x.lineTo(X + W - R, Y);
  x.quadraticCurveTo(X + W, Y, X + W, Y + R);
  x.lineTo(X + W, Y + H - R);
  x.quadraticCurveTo(X + W, Y + H, X + W - R, Y + H);
  x.lineTo(X + R, Y + H);
  x.quadraticCurveTo(X, Y + H, X, Y + H - R);
  x.lineTo(X, Y + R);
  x.quadraticCurveTo(X, Y, X + R, Y);
  x.closePath();
}
