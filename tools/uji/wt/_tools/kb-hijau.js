// kb-hijau.js — Kostum bundel §7/§8: uji kulit hijau BADAN PENUH di panggung kb-pose.js (panggil kb-pose.js <skin> <varian> siaga dulu).
// Kulit tertutup (slot 0) diwarnai hijau murni, kulit yang diizinkan (izin, aturan sama dengan kulit_hijau.js) tetap warna kulit;
// 8 azimut × pose {siaga, bidik, lari0, lari4, jongkok, payung}, jarak 2,4 m, 480×640 (fov 50 supaya badan utuh), latar abu polos.
// Hitung piksel hijau per sudut + gugus terbesar (8-tetangga). Ambang §8: ≤ 12 px per sudut dan tanpa gugus ≥ 6 px.
// ARGS: izin (koma: kepala,wajah,dahi,telinga,leher,lengan,pergelangan,kaki) [pose,…] [simpan=1 → window.__KBH gambar sudut terburuk]
const [izinS = 'wajah', posesS = 'siaga,bidik,lari0,lari4,jongkok,payung', keepS = '0'] = ARGS;
const THREE = await import('three');
const G = window.__G, P = window.__KP, PI = Math.PI;
if (!P || !P.ch) return 'panggil kb-pose.js dulu';
const ch = P.ch, R = ch.rig, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const BN = P3.bones, bi = (n) => BN.indexOf(n);
const izin = new Set(izinS.split(',').filter(Boolean));
// ---------- slot: kulit terbuka → slot 2 (salinan kulit_hijau.js) ----------
const g = body.geometry, pa = g.attributes.position, sl = g.attributes.aSlot, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pa.count;
const dom = new Int32Array(n), hw = new Float32Array(n), aw = new Float32Array(n), ARMB = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map(bi));
for (let i = 0; i < n; i++) { let b = -1, w = 0, h = 0, a = 0; for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), x = sw.getComponent(i, k); if (j === bi('head')) h += x; if (ARMB.has(j)) a += x; if (x > w) { w = x; b = j; } } dom[i] = b; hw[i] = h; aw[i] = a; }
const zc = 0.0, yc = 1.85 - 0.112, arm = ARMB, leg = new Set(['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].map(bi)), hand = new Set(['handL', 'handR'].map(bi));
const ns = new Float32Array(n); let nOpen = 0, nSkin = 0;
for (let i = 0; i < n; i++) {
  let s = sl.getX(i);
  if (s === 0) {
    nSkin++;
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), c = Math.cos(Math.atan2(x, z - zc)), head = hw[i] >= 0.5;
    const ok = (izin.has('kepala') && head) || (izin.has('wajah') && head && c >= 0.3 && y <= yc + 0.058) || (izin.has('dahi') && head && c >= 0.3 && y <= yc + 0.10) || (izin.has('pergelangan') && hand.has(dom[i])) || (izin.has('telinga') && head && Math.abs(c) < 0.45 && y <= yc + 0.02)
      || (izin.has('leher') && !head && y > 1.42 && y < 1.7 && !arm.has(dom[i])) || (izin.has('lengan') && (arm.has(dom[i]) || aw[i] >= 0.25)) || (izin.has('kaki') && leg.has(dom[i]));
    if (ok) { s = 2; nOpen++; }
  }
  ns[i] = s;
}
const orig = g.getAttribute('aSlot');
g.setAttribute('aSlot', new THREE.BufferAttribute(ns, 1));
const k0 = 68 * 4, D = store.data, sk = [D[k0], D[k0 + 1], D[k0 + 2]], kN = 1 / 0.5;
const paint = () => { D[k0] = 0; D[k0 + 1] = kN; D[k0 + 2] = 0; D[k0 + 8] = sk[0]; D[k0 + 9] = sk[1]; D[k0 + 10] = sk[2]; store.boneTexture.needsUpdate = true; };
// ---------- pose (salinan reset kb-pose.js) ----------
const A0 = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: 'ar' }, U = { armed: false, gunKind: null };
const air = (t, chute) => ({ airT: chute ? 9 + t : 4 + t, chuteT: chute ? 3 + t : -1, airFwd: 0, airSide: 0, airDive: 0, airTurn: 0, airSpd: chute ? 12 : 52, lookYaw: 0, lookPitch: -0.2, airSeed: 0.5, landT: -1 });
const KP = { siaga: () => ({ ...A0 }), bidik: () => ({ ...A0, aim: true }), jongkok: () => ({ ...A0, crouch: true }), payung: (t) => ({ ...A0, ...U, chute: true, chuteDrive: 0, ...air(t, true) }), diam: () => ({ ...A0, ...U }), lobiSmg: () => ({ ...A0, gunKind: 'smg' }), lobiShotgun: () => ({ ...A0, gunKind: 'shotgun' }) }; // pose lobi (lobby.js SLOTS: ar, smg, tanpa senjata, shotgun)
for (let k = 0; k < 8; k++) KP['lari' + k] = () => ({ ...A0, speed: 6.6 });
const frames = (m) => new Promise((r) => { let k = 0; const f = () => (++k >= m ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
async function setPose(pn) {
  const s0 = KP[pn](0);
  for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, !!s0.armed && k === 'gun_' + s0.gunKind);
  P.stop = true;
  for (const k in R.m) if (typeof R.m[k] === 'number') R.m[k] = k === 'punchSide' ? 1 : 0;
  R.phase = 0; R.t = 0; R.cphase = 0; R.A = null; P.t = 0; P.frozen = false;
  P.freeze = pn.startsWith('lari') ? (+pn.slice(4) * PI) / 4 : null; P.fn = KP[pn];
  ch.root.position.set(P.spot.x, 0, P.spot.z); ch.root.rotation.set(0, P.yaw0, 0);
  for (let i = 0; i < 30; i++) R.pose(P.fn(0), 0.1);
  ch.root.updateMatrixWorld(true);
  if (ch.springs) for (const c of ch.springs.chains) c.live = false;
  P.stop = false; await frames(110);
  if (P.freeze != null) { let k = 0; while (!P.frozen && k++ < 120) await frames(1); }
  P.stop = true; // beku selama 8 sudut (pegas tidak melangkah: rig.pose tidak dipanggil)
}
// ---------- tangkap ----------
const W = 480, H = 640, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType }), A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), C = new Uint8Array(W * H * 4);
const Rn = G.renderer, cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 50);
const own = new Set(); ch.root.traverse((o) => own.add(o));
const hid = []; G.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !own.has(o) && o.visible) { o.visible = false; hid.push(o); } });
const shadowOff = []; for (const o of ch.root.children) if (o.layers && o.layers.mask === 8 && o.visible) { o.visible = false; shadowOff.push(o); }
const bg = G.scene.background; G.scene.background = new THREE.Color(0x808080);
const res = []; let worst = null;
try {
  for (const pn of posesS.split(',')) {
    await setPose(pn);
    const hp = new THREE.Vector3().setFromMatrixPosition(R.b.hips.matrixWorld), ty = pn === 'payung' ? hp.y + 0.3 : 0.95;
    for (let a = 0; a < 8; a++) {
      const az = a * 45, yaw = P.yaw0 + (az * PI) / 180;
      ch.root.rotation.y = yaw; ch.root.updateMatrixWorld(true);
      const dx = Math.sin(P.yaw0), dz = Math.cos(P.yaw0);
      cam.position.set(P.spot.x + dx * 2.4, ty + 0.15, P.spot.z + dz * 2.4); cam.lookAt(P.spot.x, ty, P.spot.z); cam.updateMatrixWorld(true);
      paint(); store.update(); paint();
      Rn.setRenderTarget(rt); Rn.render(G.scene, cam); Rn.readRenderTargetPixels(rt, 0, 0, W, H, A);
      ch.root.visible = false; Rn.render(G.scene, cam); Rn.readRenderTargetPixels(rt, 0, 0, W, H, B); ch.root.visible = true;
      // 7 Des (revisi G1 kostum bundel): render ketiga dengan slot 0 berwarna kulit asli — piksel yang SUDAH hijau tanpa cat (rompi/sarung hijau) bukan kulit
      D[k0] = sk[0]; D[k0 + 1] = sk[1]; D[k0 + 2] = sk[2]; store.boneTexture.needsUpdate = true; Rn.render(G.scene, cam); Rn.readRenderTargetPixels(rt, 0, 0, W, H, C); paint();
      Rn.setRenderTarget(null);
      const gm = new Uint8Array(W * H); let green = 0, charPx = 0;
      for (let p = 0; p < W * H; p++) {
        const q = p * 4, diff = Math.abs(A[q] - B[q]) + Math.abs(A[q + 1] - B[q + 1]) + Math.abs(A[q + 2] - B[q + 2]);
        if (diff < 24) continue; charPx++;
        if (Math.abs(B[q] - B[0]) + Math.abs(B[q + 1] - B[1]) + Math.abs(B[q + 2] - B[2]) > 12) continue;
        const r = A[q], gg = A[q + 1], b = A[q + 2];
        if (gg > 18 && gg > 2.2 * Math.max(r, b, 4) && !(C[q + 1] > 18 && C[q + 1] > 2.2 * Math.max(C[q], C[q + 2], 4))) { green++; gm[p] = 1; }
      }
      let big = 0, at = null; // gugus terbesar (8-tetangga)
      if (green) { const seen = new Uint8Array(W * H), st = []; for (let p = 0; p < W * H; p++) { if (!gm[p] || seen[p]) continue; let c = 0, sx = 0, sy = 0; st.push(p); seen[p] = 1;
        while (st.length) { const u = st.pop(); c++; const x = u % W, y = (u / W) | 0; sx += x; sy += y; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const v = yy * W + xx; if (gm[v] && !seen[v]) { seen[v] = 1; st.push(v); } } }
        if (c > big) { big = c; at = [Math.round(sx / c), H - Math.round(sy / c)]; } } }
      const r0 = { pose: pn, az, hijau: green, gugus: big, pusat: at, karakterPx: charPx };
      res.push(r0);
      if (keepS === '1' && green && (!worst || green > worst.hijau)) {
        worst = r0; for (let p = 0; p < W * H; p++) if (gm[p]) { A[p * 4] = 255; A[p * 4 + 1] = 0; A[p * 4 + 2] = 255; }
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
        for (let yy = 0; yy < H; yy++) im.data.set(A.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4); x.putImageData(im, 0, 0); window.__KBH = c.toDataURL('image/jpeg', 0.85);
      }
    }
  }
} finally {
  rt.dispose(); for (const o of hid) o.visible = true; for (const o of shadowOff) o.visible = true; G.scene.background = bg;
  D[k0] = sk[0]; D[k0 + 1] = sk[1]; D[k0 + 2] = sk[2]; store.boneTexture.needsUpdate = true; g.setAttribute('aSlot', orig);
  ch.root.rotation.y = P.yaw0; P.stop = false;
}
const maxPx = Math.max(...res.map((r) => r.hijau)), maxG = Math.max(...res.map((r) => r.gugus));
return { izin: [...izin].join(','), kulitVerts: nSkin, terbukaVerts: nOpen, sudut: res.length, total: res.reduce((t, r) => t + r.hijau, 0), maksPx: maxPx, maksGugus: maxG,
  vonis: maxPx <= 12 && maxG < 6 ? 'LULUS' : 'GAGAL', buruk: res.filter((r) => r.hijau).sort((a, b) => b.hijau - a.hijau).slice(0, 8) };
