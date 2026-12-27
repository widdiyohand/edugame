// Kontrol: geser jari (kiri/kanan/atas), ketuk sepertiga layar, tombol pilihan, dan keyboard.
const AMBANG = 30;

export function pasangKontrol({ elemen, onGeser, onLompat, onLajur, tombol = [] }) {
  let sx = null, sy = 0, sudahGeser = false;

  const turun = (e) => {
    if (e.target.closest && e.target.closest("button")) return;
    sx = e.clientX; sy = e.clientY; sudahGeser = false;
  };
  const gerak = (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > AMBANG && Math.abs(dx) > Math.abs(dy)) {
      onGeser(dx > 0 ? 1 : -1);
      sx = e.clientX; sy = e.clientY; sudahGeser = true;
    } else if (dy < -AMBANG && Math.abs(dy) > Math.abs(dx)) {
      onLompat();
      sx = e.clientX; sy = e.clientY; sudahGeser = true;
    }
  };
  const naik = (e) => {
    if (sx === null) return;
    const ketuk = !sudahGeser && Math.abs(e.clientX - sx) < 12 && Math.abs(e.clientY - sy) < 12;
    sx = null;
    if (ketuk) {
      const w = elemen.clientWidth || window.innerWidth;
      const x = e.clientX - (elemen.getBoundingClientRect ? elemen.getBoundingClientRect().left : 0);
      if (x < w / 3) onGeser(-1);
      else if (x > (w * 2) / 3) onGeser(1);
    }
  };
  const batal = () => { sx = null; };
  const tuts = (e) => {
    const k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") onGeser(-1);
    else if (k === "ArrowRight" || k === "d" || k === "D") onGeser(1);
    else if (k === "ArrowUp" || k === "w" || k === "W" || k === " " || k === "Spacebar") {
      e.preventDefault();
      onLompat();
    }
  };
  const klikTombol = tombol.map((b, i) => {
    const f = () => onLajur(i);
    b.addEventListener("click", f);
    return [b, f];
  });

  elemen.addEventListener("pointerdown", turun);
  elemen.addEventListener("pointermove", gerak);
  elemen.addEventListener("pointerup", naik);
  elemen.addEventListener("pointercancel", batal);
  window.addEventListener("keydown", tuts);

  return function lepas() {
    elemen.removeEventListener("pointerdown", turun);
    elemen.removeEventListener("pointermove", gerak);
    elemen.removeEventListener("pointerup", naik);
    elemen.removeEventListener("pointercancel", batal);
    window.removeEventListener("keydown", tuts);
    for (const [b, f] of klikTombol) b.removeEventListener("click", f);
  };
}
