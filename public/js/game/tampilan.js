// Renderer, kamera, guncangan, dan letupan partikel.

export function buatTampilan(THREE, wadah) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.domElement.className = "lk-kanvas";
  wadah.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(60, 1, 0.1, 160);
  kamera.position.set(0, 5.3, 8.6);

  function ukurUlang() {
    const w = wadah.clientWidth || window.innerWidth;
    const h = wadah.clientHeight || window.innerHeight;
    const a = w / h;
    renderer.setSize(w, h);
    kamera.aspect = a;
    kamera.fov = a < 1 ? Math.min(78, 56 + (1 - a) * 34) : 55;
    kamera.updateProjectionMatrix();
  }
  ukurUlang();
  window.addEventListener("resize", ukurUlang);

  // Letupan partikel saat jawaban benar
  const gPartikel = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const matPartikel = [0xffd23f, 0xff7a1a, 0x1d4ed8, 0xe23b3b, 0x22c55e].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const partikel = [];
  let getaran = 0;

  // Turunkan resolusi kalau HP kewalahan (diukur 3 detik pertama).
  let ukurFps = { waktu: 0, bingkai: 0, selesai: false };

  return {
    scene,
    kamera,
    renderer,
    getar(kuat) { getaran = Math.max(getaran, kuat); },
    letupan(x) {
      for (let i = 0; i < 18; i++) {
        const m = new THREE.Mesh(gPartikel, matPartikel[i % matPartikel.length]);
        m.position.set(x, 2.4, -0.6);
        m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.3) * 3);
        m.userData.umur = 1;
        scene.add(m);
        partikel.push(m);
      }
    },
    perbarui(dt, xPemain) {
      for (let i = partikel.length - 1; i >= 0; i--) {
        const m = partikel[i];
        const u = m.userData;
        u.v.y -= 12 * dt;
        m.position.addScaledVector(u.v, dt);
        u.umur -= dt * 1.2;
        m.scale.setScalar(Math.max(0.01, u.umur));
        if (u.umur <= 0) {
          scene.remove(m);
          partikel.splice(i, 1);
        }
      }
      kamera.position.x += (xPemain * 0.45 - kamera.position.x) * Math.min(1, dt * 6);
      let ox = 0, oy = 0;
      if (getaran > 0) {
        getaran = Math.max(0, getaran - dt);
        ox = (Math.random() - 0.5) * getaran;
        oy = (Math.random() - 0.5) * getaran;
      }
      kamera.position.y = 5.3 + oy;
      kamera.lookAt(kamera.position.x * 0.6 + ox, 1.2, -12);
      if (!ukurFps.selesai) {
        ukurFps.waktu += dt;
        ukurFps.bingkai++;
        if (ukurFps.waktu >= 3) {
          ukurFps.selesai = true;
          if (ukurFps.bingkai / ukurFps.waktu < 28) {
            renderer.setPixelRatio(1);
            ukurUlang();
          }
        }
      }
      renderer.render(scene, kamera);
    },
    hentikan() {
      window.removeEventListener("resize", ukurUlang);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
