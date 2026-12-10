// Zona banjir — lapisan peta, kepingan HUD, dan pesan (rancangan zona-banjir §2.8). Hanya DOM/kanvas (tanpa three).
// mapview.js dan hud.js tidak diubah: lapisan banjir digambar ulang ke kanvas peta yang sama (mapImg.cv) di atas salinan
// aslinya, sehingga peta kecil dan peta besar ikut otomatis; kepingan HUD = elemen sendiri di panel kanan atas.
//   const ui = createFloodUI({ flood, hud, mapImg, D, cuacaText });
//   ui.update(dt, x, y, feetDepth)   // tiap frame (x, y = posisi yang diikuti kamera, data; feetDepth = air di kaki, m)

const M = 0.1;
const CSS = `
.h-flood { display: grid; grid-template-columns: auto 1fr auto; align-items: center; column-gap: .55em; padding: .42em .7em .45em; border-radius: .7em;
  background: linear-gradient(180deg, rgba(66, 52, 30, .9), rgba(34, 28, 20, .9)); border: 1px solid rgba(201, 164, 101, .75); color: #fff; contain: layout style; }
.h-flood .hf-ic { width: 1.5em; height: 1.5em; color: #e9c98f; }
.h-flood .hf-tx { display: grid; line-height: 1.15; min-width: 0; }
.h-flood .hf-l { font-weight: 800; font-size: .92em; letter-spacing: .02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.h-flood .hf-s { font-size: .66em; font-weight: 600; opacity: .78; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.h-flood .hf-up { width: 1.05em; height: 1.05em; color: #ffcf7a; opacity: 0; transition: opacity .3s; }
.h-flood.rise .hf-up { opacity: 1; animation: hf-bob 1.2s ease-in-out infinite; }
.h-flood .hf-feet { grid-column: 1 / -1; margin-top: .28em; padding: .12em .5em; border-radius: .4em; background: rgba(120, 190, 220, .22); color: #d8f1ff; font-size: .7em; font-weight: 800; letter-spacing: .04em; text-align: center; }
.h-flood .hf-feet[hidden] { display: none; }
.h-flood.deep { border-color: rgba(255, 160, 120, .9); }
@keyframes hf-bob { 0%, 100% { transform: translateY(.08em); } 50% { transform: translateY(-.12em); } }
.h-flood-ban { justify-self: stretch; display: grid; gap: .1em; padding: .34em .65em .38em; border-radius: .55em; border-left: 3px solid #ffcf7a;
  background: rgba(34, 28, 20, .86); color: rgba(255, 255, 255, .9); font-size: .74em; line-height: 1.25; pointer-events: none; animation: hf-in .35s ease both; }
.h-flood-ban[hidden] { display: none; }
.h-flood-ban b { color: #ffd894; font-weight: 800; letter-spacing: .02em; }
.h-flood-ban.out { animation: hf-out .45s ease both; }
@keyframes hf-in { from { opacity: 0; transform: translateY(-.35em); } to { opacity: 1; transform: none; } }
@keyframes hf-out { from { opacity: 1; } to { opacity: 0; } }
`;
const IC_WAVE = '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8c-2.6 3.3-4.6 5.9-4.6 8.2a4.6 4.6 0 0 0 9.2 0c0-2.3-2-4.9-4.6-8.2z" fill="currentColor" fill-opacity=".28"/><path d="M2.5 18.2c1.6 1.3 3.2 1.3 4.8 0s3.2-1.3 4.8 0 3.2 1.3 4.8 0 3.2-1.3 4.6 0"/><path d="M2.5 21.6c1.6 1.3 3.2 1.3 4.8 0s3.2-1.3 4.8 0 3.2 1.3 4.8 0 3.2-1.3 4.6 0" opacity=".6"/></svg>';
const IC_UP = '<svg class="hf-up" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
const fmt = (v) => v.toFixed(1).replace('.', ',');

// warna lapisan peta per kelas kedalaman [r, g, b, a(0–255)]: 0,15–0,5 muda · 0,5–1,2 sedang · ≥ 1,2 tua
const CLS = [[0, 0, 0, 0], [122, 156, 170, 105], [88, 112, 118, 160], [58, 72, 74, 205]];
const DOT = [86, 64, 40, 230]; // garis pantai 60 dtk lagi (titik-titik cokelat)

export function createFloodUI({ flood, hud, mapImg, D, cuacaText = '' }) {
  const sim = flood.sim, peil = flood.peil;
  // ---------- kepingan HUD ----------
  if (!document.getElementById('h-flood-css')) {
    const st = document.createElement('style');
    st.id = 'h-flood-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const host = document.querySelector('#hud .h-tr') || document.getElementById('hud');
  const chip = document.createElement('div');
  chip.className = 'h-flood';
  chip.innerHTML = IC_WAVE + '<div class="hf-tx"><span class="hf-l">Banjir +0,0 m</span><span class="hf-s"></span></div>' + IC_UP + '<div class="hf-feet" hidden></div>';
  host.appendChild(chip);
  // spanduk kecil di bawah kepingan (pengganti pesan besar di tengah layar untuk "air naik")
  const ban = document.createElement('div');
  ban.className = 'h-flood-ban';
  ban.hidden = true;
  ban.innerHTML = '<b></b><span></span>';
  chip.after(ban);
  let banT = 0;
  const elL = chip.querySelector('.hf-l'), elS = chip.querySelector('.hf-s'), elFeet = chip.querySelector('.hf-feet');
  elS.textContent = cuacaText;
  let shownL = null, rise = null, feetTxt = null;

  // ---------- lapisan peta ----------
  const cv = mapImg.cv, g = cv.getContext('2d');
  const orig = document.createElement('canvas');
  orig.width = cv.width; orig.height = cv.height;
  orig.getContext('2d').drawImage(cv, 0, 0);
  // kisi setengah sel (8 m): E di simpul, tengah rusuk, dan tengah sel = bilinear peil persis di titik itu
  const nx = peil.nx, ny = peil.ny, sx = 2 * (nx - 1) + 1, sy = 2 * (ny - 1) + 1, half = peil.cell / 2;
  const Es = new Float32Array(sx * sy);
  const fillEs = () => {
    const E = peil.E;
    for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) {
      const i0 = i >> 1, j0 = j >> 1, i1 = Math.min(nx - 1, i0 + (i & 1)), j1 = Math.min(ny - 1, j0 + (j & 1));
      Es[j * sx + i] = (E[j0 * nx + i0] + E[j0 * nx + i1] + E[j1 * nx + i0] + E[j1 * nx + i1]) / 4;
    }
  };
  fillEs();
  // titik peil terendah (air: E = 0) untuk membaca muka air rencana lewat depthSoon
  const eMin = [0, 0, Infinity];
  for (let k = 0; k < peil.E.length; k++) if (peil.E[k] < eMin[2]) { eMin[2] = peil.E[k]; eMin[0] = peil.x0 + (k % nx) * peil.cell; eMin[1] = peil.y0 + Math.floor(k / nx) * peil.cell; }
  // citra kecil: baris 0 = utara (kanvas), kisi peil baris 0 = selatan
  const small = document.createElement('canvas');
  small.width = sx; small.height = sy;
  const sg = small.getContext('2d'), img = sg.createImageData(sx, sy), px32 = new Uint32Array(img.data.buffer);
  const u32 = (c) => ((c[3] << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; // RGBA → kata 32-bit little-endian
  const C1 = u32(CLS[1]), C2 = u32(CLS[2]), C3 = u32(CLS[3]), CD = u32(DOT);
  // potong ke batas kawasan
  const clip = new Path2D();
  { const b = D.boundary; for (let i = 0; i + 1 < b.length; i += 2) { const x = mapImg.px(b[i] * M), y = mapImg.py(b[i + 1] * M); if (i) clip.lineTo(x, y); else clip.moveTo(x, y); } clip.closePath(); }
  // letak citra kecil di kanvas peta: pusat piksel (i, j) = titik kisi setengah sel
  const dx = mapImg.px(peil.x0 - half / 2), dy = mapImg.py(peil.y0 + (sy - 1) * half + half / 2), dw = sx * half * mapImg.s, dh = sy * half * mapImg.s;
  let mapL = -1, mapT = 0, msDraw = 0;
  const wetE = (L) => L - 0.15; // basah ⇔ E < L − 0,15 (kedalaman > 0,15)
  function drawMap() {
    const t0 = performance.now();
    const L = sim.L, Ls = sim.depthSoon(eMin[0], eMin[1], 60) + eMin[2]; // muka air 60 dtk lagi
    const w0 = wetE(L), w1 = L - 0.5, w2 = L - 1.2, ws = wetE(Ls);
    for (let j = 0; j < sy; j++) {
      const row = (sy - 1 - j) * sx;
      for (let i = 0; i < sx; i++) {
        const k = j * sx + i, e = Es[k];
        let c = e < w2 ? C3 : e < w1 ? C2 : e < w0 ? C1 : 0;
        // garis pantai 60 dtk lagi: tepi luar wilayah yang kering sekarang tetapi basah 60 dtk lagi, putus-putus
        if (!c && e < ws && ((i + j) & 3) < 2 && ((i > 0 && Es[k - 1] >= ws) || (i < sx - 1 && Es[k + 1] >= ws) || (j > 0 && Es[k - sx] >= ws) || (j < sy - 1 && Es[k + sx] >= ws))) c = CD;
        px32[row + i] = c;
      }
    }
    sg.putImageData(img, 0, 0);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'copy';
    g.drawImage(orig, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clip(clip);
    g.imageSmoothingEnabled = false;
    g.drawImage(small, dx, dy, dw, dh);
    g.restore();
    mapL = L;
    msDraw = performance.now() - t0;
  }

  // ---------- pesan ----------
  let t = 0, startMsg = false, nextMark = 1, warnAt = -1e9, prevL = 0, riseT = 0;
  function banner(big, small = '', sec = 6) {
    ban.firstChild.textContent = big; ban.lastChild.textContent = small; ban.lastChild.hidden = !small;
    ban.hidden = false; ban.classList.remove('out'); ban.style.animation = 'none'; void ban.offsetWidth; ban.style.animation = '';
    banT = t + sec;
  }
  const ui = {
    chip, ban, banner, orig, get msDraw() { return msDraw; },
    redraw: drawMap,
    refreshPeil() { fillEs(); drawMap(); }, // peil berubah setempat (Titik Luapan, game/events.js)
    update(dt, x, y, feet) {
      t += dt;
      const L = sim.L;
      // peta: tiap muka air berubah ≥ 0,1 m, atau tiap 3 dtk selama air naik (garis pantai 60 dtk lagi ikut bergeser)
      if (mapL < 0 || Math.abs(L - mapL) >= 0.1 || (t - mapT >= 3 && L !== mapL)) { mapT = t; drawMap(); }
      // kepingan: muka air (0,1 m), panah naik bila naik dalam 3 dtk terakhir
      const shown = Math.round(L * 10) / 10;
      if (shown !== shownL) { shownL = shown; elL.textContent = 'Banjir +' + fmt(shown) + ' m'; }
      if (L > prevL + 1e-6) riseT = t;
      prevL = L;
      const r = t - riseT < 3;
      if (r !== rise) { rise = r; chip.classList.toggle('rise', r); }
      const ft = feet > 0.15 ? (feet < 0.5 ? 'Air selutut' : feet < 0.9 ? 'Air sepinggang' : feet < 1.2 ? 'Air sedada' : 'Berenang') : '';
      if (ft !== feetTxt) { feetTxt = ft; elFeet.textContent = ft; elFeet.hidden = !ft; chip.classList.toggle('deep', feet >= 0.9); }
      // pesan besar: awal laga (setelah sapaan laga) dan tiap muka air melewati 1 / 2 / 3 m
      if (!startMsg && t > 7) { startMsg = true; banner('Hujan turun · air kanal mulai naik', 'Tanah rendah dekat kanal & danau tergenang lebih dulu'); } // spanduk kecil (sama dengan "Air naik"), bukan pesan besar di tengah layar
      if (L >= nextMark && nextMark <= 3) { // spanduk kecil di bawah kepingan banjir (bukan pesan besar di tengah layar)
        banner('Air naik · banjir +' + nextMark + ' m', nextMark === 1 ? 'Kendaraan mogok di genangan dalam' : nextMark === 2 ? 'Lantai 2 dan atap tetap kering' : 'Hanya tanah tinggi yang kering');
        nextMark++;
      }
      if (banT && t >= banT) { banT = 0; ban.classList.add('out'); setTimeout(() => { if (!banT) ban.hidden = true; }, 480); }
      // peringatan pribadi: 30 dtk lagi air di sini ≥ 0,5 m (sekarang belum)
      if (x === x && t - warnAt > 25 && flood.D(x, y) < 0.5 && flood.soon(x, y, 30) >= 0.5) { warnAt = t; hud.flash('Air naik ke sini · menjauh dari kanal'); }
    },
    dispose() { chip.remove(); ban.remove(); const g2 = cv.getContext('2d'); g2.drawImage(orig, 0, 0); },
  };
  return ui;
}
