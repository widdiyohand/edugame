// Gerbang jawaban: tiga papan di atas tiga lajur.
import { LAJUR } from "../shared/aturan.js";
import { kanvas, tekstur, kotakBulat, HURUF } from "./kanvas.js";

export const HIJAU = 0x86efac;
export const MERAH = 0xff8a8a;

let geo = null;

function siapkanGeo(THREE) {
  if (geo) return geo;
  geo = {
    tiang: new THREE.CylinderGeometry(0.12, 0.12, 3.7, 8),
    balok: new THREE.BoxGeometry(6.5, 0.36, 0.3),
    panel: new THREE.PlaneGeometry(1.82, 1.0),
    matTiang: new THREE.MeshLambertMaterial({ color: 0x6b4a2b }),
    matBalok: new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }),
  };
  return geo;
}

function texPanel(THREE, teks) {
  const [c, x] = kanvas(512, 280);
  x.fillStyle = "#1d4ed8";
  kotakBulat(x, 0, 0, 512, 280, 40);
  x.fill();
  x.fillStyle = "#ffffff";
  kotakBulat(x, 14, 14, 484, 252, 30);
  x.fill();
  let ukuran = 112;
  x.font = `800 ${ukuran}px ${HURUF}`;
  while (x.measureText(teks).width > 440 && ukuran > 40) {
    ukuran -= 4;
    x.font = `800 ${ukuran}px ${HURUF}`;
  }
  x.fillStyle = "#1b1736";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(teks, 256, 150);
  return tekstur(THREE, c);
}

export function buatGerbang(THREE, pilihan) {
  const g = siapkanGeo(THREE);
  const grup = new THREE.Group();
  [-3, -1, 1, 3].forEach((x) => {
    const m = new THREE.Mesh(g.tiang, g.matTiang);
    m.position.set(x, 1.85, 0);
    grup.add(m);
  });
  const balok = new THREE.Mesh(g.balok, g.matBalok);
  balok.position.y = 3.55;
  grup.add(balok);
  const panel = pilihan.map((teks, i) => {
    const m = new THREE.Mesh(g.panel, new THREE.MeshBasicMaterial({ map: texPanel(THREE, teks), transparent: true }));
    m.position.set(LAJUR[i], 2.88, 0.05);
    grup.add(m);
    return m;
  });
  return {
    grup,
    warnai(i, warna) {
      if (panel[i]) panel[i].material.color.setHex(warna);
    },
    buang() {
      for (const p of panel) {
        p.material.map.dispose();
        p.material.dispose();
      }
    },
  };
}
