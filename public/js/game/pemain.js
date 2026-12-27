// Siswa berseragam putih abu-abu dengan tas biru.
import { LAJUR } from "../shared/aturan.js";

export function buatPemain(THREE, scene) {
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const kulit = lam(0xc98b5a), kemeja = lam(0xffffff), celana = lam(0x59606e), rambut = lam(0x1b1410), sepatu = lam(0x222222), tas = lam(0x1d4ed8);
  const P = new THREE.Group();
  scene.add(P);
  const bagian = (geo, mat, x, y, z, induk = P) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    induk.add(m);
    return m;
  };
  bagian(new THREE.BoxGeometry(0.72, 0.8, 0.42), kemeja, 0, 1.3, 0);
  bagian(new THREE.BoxGeometry(0.58, 0.62, 0.26), tas, 0, 1.32, 0.33);
  bagian(new THREE.SphereGeometry(0.29, 14, 10), kulit, 0, 1.98, 0);
  bagian(new THREE.SphereGeometry(0.31, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), rambut, 0, 2.0, 0.02).scale.y = 0.9;
  function anggota(w, h, mat, x, y, ujung) {
    const poros = new THREE.Group();
    poros.position.set(x, y, 0);
    P.add(poros);
    bagian(new THREE.BoxGeometry(w, h, w + 0.02), mat, 0, -h / 2, 0, poros);
    if (ujung) bagian(new THREE.BoxGeometry(w + 0.04, 0.14, w + 0.16), ujung, 0, -h - 0.02, -0.04, poros);
    return poros;
  }
  const kakiKiri = anggota(0.25, 0.82, celana, -0.17, 0.9, sepatu);
  const kakiKanan = anggota(0.25, 0.82, celana, 0.17, 0.9, sepatu);
  const tanganKiri = anggota(0.17, 0.66, kemeja, -0.46, 1.66, kulit);
  const tanganKanan = anggota(0.17, 0.66, kemeja, 0.46, 1.66, kulit);
  let fase = 0;

  return {
    grup: P,
    get x() { return P.position.x; },
    perbarui(dt, { lajur, tinggi, kecepatan }) {
      const tx = LAJUR[lajur];
      P.position.x += (tx - P.position.x) * Math.min(1, dt * 14);
      P.rotation.z = (P.position.x - tx) * 0.12;
      fase += dt * (0.6 + kecepatan * 0.09) * 6;
      const kuat = Math.min(1, kecepatan / 6);
      if (tinggi > 0) {
        // pose lompat: kaki ditekuk, tangan ke atas
        kakiKiri.rotation.x = -0.9; kakiKanan.rotation.x = -0.6;
        tanganKiri.rotation.x = -2.4; tanganKanan.rotation.x = -2.4;
        P.position.y = tinggi;
      } else {
        const ayun = Math.sin(fase) * kuat * 0.9;
        kakiKiri.rotation.x = ayun; kakiKanan.rotation.x = -ayun;
        tanganKiri.rotation.x = -ayun * 0.8; tanganKanan.rotation.x = ayun * 0.8;
        P.position.y = Math.abs(Math.cos(fase)) * 0.12 * kuat;
      }
    },
  };
}
