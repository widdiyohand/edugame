// Suasana pasar tradisional: jalan berpaving, kios beratap terpal belang, papan nama, bendera merah putih.
import { kanvas, tekstur, kotakBulat, HURUF } from "./kanvas.js";

const JARAK_KIOS = 8.5;
const JUMLAH_KIOS = 12;
const JARAK_BENDERA = 21;
const JUMLAH_BENDERA = 5;
const PAPAN = ["SAYUR", "BUAH", "IKAN", "KAIN", "SEMBAKO", "BUMBU", "KUE", "JAMU"];

export const LANGIT = 0xffd9a0;

export function buatDunia(THREE, scene) {
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  scene.background = new THREE.Color(LANGIT);
  scene.fog = new THREE.Fog(LANGIT, 28, 96);
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x8a6a4a, 0.95));
  const matahari = new THREE.DirectionalLight(0xffffff, 0.65);
  matahari.position.set(4, 10, 6);
  scene.add(matahari);

  // Jalan
  const [gc, gx] = kanvas(128, 128);
  gx.fillStyle = "#7f7a76";
  gx.fillRect(0, 0, 128, 128);
  const paving = ["#9a948e", "#8c867f", "#a49e97"];
  for (let r = 0; r < 4; r++)
    for (let k = -1; k < 5; k++) {
      gx.fillStyle = paving[(r + k + 3) % 3];
      gx.fillRect(k * 32 + (r % 2) * 16 + 1, r * 32 + 1, 30, 30);
    }
  gx.fillStyle = "#f5efe3";
  [0.361, 0.639].forEach((u) => gx.fillRect(u * 128 - 2, 10, 4, 50));
  const texJalan = tekstur(THREE, gc);
  texJalan.wrapS = texJalan.wrapT = THREE.RepeatWrapping;
  texJalan.repeat.set(1, 40);
  const jalan = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 240), new THREE.MeshLambertMaterial({ map: texJalan }));
  jalan.rotation.x = -Math.PI / 2;
  jalan.position.z = -100;
  scene.add(jalan);
  const trotoar = lam(0xb98b5e);
  [-1, 1].forEach((s) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 240), trotoar);
    m.rotation.x = -Math.PI / 2;
    m.position.set(s * 10.6, -0.01, -100);
    scene.add(m);
  });

  // Kios
  function texBelang(warna) {
    const [c, x] = kanvas(128, 16);
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 ? "#ffffff" : warna;
      x.fillRect(i * 16, 0, 16, 16);
    }
    return tekstur(THREE, c);
  }
  const matAtap = ["#ff7a1a", "#1d4ed8", "#e23b3b", "#0f9fa3"].map((w) => new THREE.MeshLambertMaterial({ map: texBelang(w) }));
  const [bc, bx] = kanvas(64, 64);
  bx.fillStyle = "#8a5a2b";
  bx.fillRect(0, 0, 64, 64);
  const buah = ["#ff4d3d", "#ffb21a", "#7bc043", "#ffd23f", "#a0522d"];
  for (let i = 0; i < 26; i++) {
    bx.fillStyle = buah[i % 5];
    bx.beginPath();
    bx.arc(((i * 23) % 60) + 3, ((i * 37) % 60) + 3, 6, 0, 7);
    bx.fill();
  }
  const matDagangan = new THREE.MeshLambertMaterial({ map: tekstur(THREE, bc) });
  const matKayu = lam(0x9b6a3c);
  const matTiang = lam(0x6b4a2b);
  const matDinding = [0xf6c28b, 0x9ec5ff, 0xffd6e0, 0xfff1a8, 0xd9c2ff].map(lam);
  const matPapan = PAPAN.map((kata) => {
    const [c, x] = kanvas(256, 72);
    x.fillStyle = "#3b2412";
    kotakBulat(x, 0, 0, 256, 72, 14);
    x.fill();
    x.fillStyle = "#ffd23f";
    x.font = `800 46px ${HURUF}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(kata, 128, 40);
    return new THREE.MeshBasicMaterial({ map: tekstur(THREE, c) });
  });
  const gMeja = new THREE.BoxGeometry(1.6, 1, 3);
  const gDagangan = new THREE.BoxGeometry(1.3, 0.35, 2.6);
  const gDinding = new THREE.BoxGeometry(0.2, 3, 3.2);
  const gAtap = new THREE.BoxGeometry(2.4, 0.1, 3.4);
  const gTiang = new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6);
  const gPapan = new THREE.PlaneGeometry(2.2, 0.62);
  const kios = [];
  [-1, 1].forEach((sisi) => {
    for (let i = 0; i < JUMLAH_KIOS; i++) {
      const g = new THREE.Group();
      const k = i + (sisi > 0 ? 2 : 0);
      const tambah = (geo, mat, x, y, z) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        g.add(m);
        return m;
      };
      tambah(gMeja, matKayu, 0, 0.5, 0);
      tambah(gDagangan, matDagangan, 0, 1.17, 0);
      tambah(gDinding, matDinding[k % matDinding.length], sisi * 1.2, 1.5, 0);
      tambah(gAtap, matAtap[k % matAtap.length], -sisi * 0.1, 2.95, 0).rotation.z = sisi * 0.22;
      tambah(gTiang, matTiang, -sisi * 1.05, 1.4, 1.5);
      tambah(gTiang, matTiang, -sisi * 1.05, 1.4, -1.5);
      tambah(gPapan, matPapan[(k * 3) % matPapan.length], -sisi * 0.9, 3.55, 0).rotation.y = -sisi * Math.PI / 4;
      g.position.set(sisi * 5, 0, 4 - i * JARAK_KIOS - (sisi > 0 ? JARAK_KIOS / 2 : 0));
      scene.add(g);
      kios.push(g);
    }
  });

  // Bendera merah putih melintang
  function bendera() {
    const pos = [];
    const warna = [];
    const pilihan = [[0.86, 0.12, 0.12], [1, 1, 1]];
    let k = 0;
    for (let x = -4.6; x < 4.6; x += 0.55) {
      const x1 = x + 0.5;
      const y0 = 4.7 - 0.7 * (1 - (x / 4.6) ** 2);
      const y1 = 4.7 - 0.7 * (1 - (x1 / 4.6) ** 2);
      pos.push(x, y0, 0, x1, y1, 0, (x + x1) / 2, (y0 + y1) / 2 - 0.5, 0);
      const c = pilihan[k++ % 2];
      for (let j = 0; j < 3; j++) warna.push(c[0], c[1], c[2]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(warna, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }
  const benderaList = [];
  for (let i = 0; i < JUMLAH_BENDERA; i++) {
    const b = bendera();
    b.position.z = -6 - i * JARAK_BENDERA;
    scene.add(b);
    benderaList.push(b);
  }

  return {
    perbarui(dz) {
      texJalan.offset.y += dz / 6;
      for (const g of kios) {
        g.position.z += dz;
        if (g.position.z > 14) g.position.z -= JARAK_KIOS * JUMLAH_KIOS;
      }
      for (const b of benderaList) {
        b.position.z += dz;
        if (b.position.z > 14) b.position.z -= JARAK_BENDERA * JUMLAH_BENDERA;
      }
    },
  };
}
