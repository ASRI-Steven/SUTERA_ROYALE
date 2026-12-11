// Pembantu potret lembar tinjauan Skin v2 M3b (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat 27 Nov 2026.
// Butuh vwaktu.js (__V), fpskin.js (__H), gerbang.js (__GT), setup.js (__T). Tiap metode menyiapkan SATU frame lalu waktu beku.
//   cdp run skin_lembar.js → window.__L
//   await __L.tpJarak(id, d)          orang ketiga, kamera bebas d m di sisi kanan pemain (sedikit ke depan), memandang senjata
//   await __L.dinding(d)              pemain berdiri sehingga dinding/benda di depan mata tepat d m (cari dengan col.ray) → jarak
//   await __L.dampak(id, d, detik, putar)  tembak ke dinding d m sampai satu dampak muncul, frame `detik` setelah itu (detik
//                                     naik = lanjut); putar = rad pandang digeser setelah tembakan (dampak < 4 m di luar zona bidik)
//   __L.sel(nama, pal, tinggi)        dataURL PNG sel atlas diwarnai palet (albedo + emisi), latar abu, tinggi px
//   __L.hud(on)                       sembunyikan/tampilkan HUD pertandingan
const G = window.__G, V = window.__V, H = window.__H, GT = window.__GT, Tt = window.__T;
const F = (s) => Math.round(s * 60);
const go = async (n) => { for (let i = 0; i < n; i++) { await V.step(1); if (H && G.phase === 'play') H.hold(); } };
const L = window.__L = {
  hud(on) {
    let st = document.getElementById('__l_hud');
    if (!on && !st) { st = document.createElement('style'); st.id = '__l_hud'; st.textContent = '#hud, .h-fps, [class^=h-], #menu { visibility: hidden !important; }'; document.head.appendChild(st); }
    if (on && st) st.remove();
  },
  async tpJarak(id, d) {
    const st = G.player.st; Tt.cam = null; await H.theme(id); st.tpp = true; await H.gun('ar'); await go(20);
    const f = G.camera.getWorldDirection(G.camera.position.clone()); f.y = 0; f.normalize();
    const r = { x: -f.z, z: f.x }, P = G.me.pos, gx = P.x + f.x * 0.3 + r.x * 0.15, gz = P.z + f.z * 0.3 + r.z * 0.15, gy = 1.3;
    const ux = r.x * 0.95 + f.x * 0.3, uz = r.z * 0.95 + f.z * 0.3, ul = Math.hypot(ux, uz); // sisi kanan, sedikit ke depan (profil senjata)
    Tt.camAt(gx + ux / ul * d, -(gz + uz / ul * d), gy + 0.25 + d * 0.04, gx, -gz, gy);
    await go(10); return 'ok';
  },
  sepi(r = 45) { // bot dalam r m dari pemain dipindah 300 m ke timur (supaya tidak lewat di depan kamera saat dipotret)
    let k = 0; const P = G.me.pos;
    for (const b of G.agents) if (!b.isPlayer && b.alive && Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < r) { b.pos.x += 300; k++; }
    return k;
  },
  async dinding(d) {
    const me = G.me, st = G.player.st, ox = H.x, oy = H.y;
    // arah pandang pemain (yaw) → data (x timur, y utara): maju = (sin yaw, cos yaw) di XZ three → data (sin, −cos)?
    const f = G.camera.getWorldDirection(G.camera.position.clone()); f.y = 0; f.normalize();
    const out = {}, eye = 1.5, hit = G.col.ray(me.pos.x, -me.pos.z, eye, f.x, -f.z, 0, 200, out);
    if (!(hit < 200)) return -1;
    const back = hit - d; H.x = ox + f.x * back; H.y = oy - f.z * back; H.hold(); await go(6);
    const h2 = G.col.ray(G.me.pos.x, -G.me.pos.z, eye, f.x, -f.z, 0, 200, out);
    return +h2.toFixed(2);
  },
  async dampak(id, d, sec, turn = 0) { // turn = putar pandang (rad) tepat setelah tembakan: dampak < 4 m di pusat layar
    const st = G.player.st;                // tersembunyi oleh zona bersih bidikan (shapefx.js uClear), jadi dipindah dari pusat
    if (this._dk !== id + '@' + d || sec <= this._dt) {
      Tt.cam = null; st.tpp = false; st.ads = false; if (this._yaw0 != null) { H.yaw = this._yaw0; } this._yaw0 = H.yaw;
      await H.theme(id); await H.gun('ar'); G.me.weapons[0].mag = 30;
      this._dist = await this.dinding(d); this.sepi(); G.sfx.world.clear(); G.sfx.vmLayer.clear(); await go(30);
      const e0 = G.sfx.stats().world.emitted;
      for (let k = 0; k < 8 && G.sfx.stats().world.emitted === e0; k++) { st.firing = true; st.trigger = true; await go(1); st.firing = false; st.trigger = false; if (G.sfx.stats().world.emitted === e0) await go(8); }
      if (turn) { H.yaw = this._yaw0 + turn; H.hold(); }
      this._dk = id + '@' + d; this._dt = 0;
    }
    await go(F(sec - this._dt)); this._dt = sec; return this._dist;
  },
  sel(name, palName, hpx = 256) {
    const at = G.sfx.atlas, r = [0, 0, 0, 0]; at.rect(at.cell(name), r);
    const AW = 2048, AH = 1024, w = Math.round(r[2] * AW), h = Math.round(-r[3] * AH), x0 = Math.round(r[0] * AW), y0 = Math.round(r[1] * AH) - h;
    const A = at.tex.image.data, P = at.pal.image.data, PW = at.pal.image.width, row = at.palRow(palName);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), im = g.createImageData(w, h), D = im.data;
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const srgb = (v) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)));
    const bg = lin(96);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = ((y0 + y) * AW + x0 + x) * 4, sd = A[o] / 255, det = A[o + 1] / 255, ramp = A[o + 2] / 255, em = A[o + 3] / 255;
      const a = Math.max(0, Math.min(1, (sd - 0.5) / 0.03 + 0.5));
      const px = Math.min(PW - 1, Math.round(ramp * (PW - 1))), oa = ((row * 2) * PW + px) * 4, oe = ((row * 2 + 1) * PW + px) * 4;
      const d = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) {
        const c = lin(P[oa + k]) * (0.4 + 0.6 * det) * 0.9 + lin(P[oe + k]) * em * 0.6;
        D[d + k] = srgb(bg * (1 - a) + c * a);
      }
      D[d + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const s = hpx / h, cv2 = document.createElement('canvas'); cv2.width = Math.max(1, Math.round(w * s)); cv2.height = hpx;
    const g2 = cv2.getContext('2d'); g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high'; g2.drawImage(cv, 0, 0, cv2.width, cv2.height);
    return cv2.toDataURL('image/png');
  },
};
return 'ok';
