// kulit_hijau.js — Kostum M3b-2 §6/§3.2: uji KULIT TEMBUS. Warna kulit palet (slot 0) → hijau murni; verteks kulit di daerah yang
// MEMANG terbuka (per kostum, dari posisi pose diam LOD0) dialihkan ke slot 2 berwarna kulit biasa, sehingga hijau yang tersisa =
// kulit di luar daerah terbuka (leher/tengkuk/tepi tutup kepala yang tembus). Tangan (slot 1) tidak diubah.
// Panggung = foto2.js (window.__F2; panggil foto2.js <id> <varian> 0 1.05 1.6 0 0 ar siaga dulu). Render ke target 480×640
// sendiri (dengan & tanpa karakter → topeng), hitung piksel hijau di topeng karakter. Hanya alat; kode game tidak diubah.
// 27 Nov: 'lengan' = tulang dominan lengan/tangan ATAU bobot lengan ≥ 0,25 (ketiak di bukaan lengan pendek, gurun f1 8–14 px berselang).
// Keluaran: kotak & pusat = piksel, y dihitung dari ATAS gambar.
// ARGS: mode ('ukur' | 'lihat' | 'pulih' = kembalikan slot & palet setelah 'lihat'), id, varian, izin (daftar: wajah,dahi,telinga,pergelangan,kepala,leher,lengan,kaki | 'bawaan'), [k = indeks sudut untuk 'lihat']
// 12 sudut = {depan 0°, ¾ kiri −35°, samping kiri −90°, samping kanan 90°, ¾ belakang 150°, tengkuk 180°} × {siaga, bidik}.
const [mode = 'ukur', id = 'char_gurun', variant = 'm1', izinS = 'bawaan', kS = '0'] = ARGS;
const THREE = await import('three');
const G = window.__G, F = window.__F2;
if (!F || !F.ch) return 'panggil foto2.js dulu';
if (!F.ch.costume || F.ch.costume.id !== id) return 'kostum di panggung bukan ' + id;
const BAWAAN = { char_gurun: 'wajah,lengan', char_samudra: 'wajah', char_kabut: 'wajah', char_ondel: '', char_merahputih: 'kepala,leher',
  char_rimba: 'kepala,leher,lengan', char_tenun: 'kepala,leher,lengan,kaki', char_malam: 'wajah', char_batik: 'kepala,leher,kaki', char_garuda: 'wajah' };
const izin = new Set((izinS === 'bawaan' ? (BAWAAN[id] ?? 'wajah') : izinS).split(',').filter(Boolean));
F.ch.root.visible = true; // gerak.js menyembunyikan karakter panggung lain (termasuk __F2)
if (window.__GK && window.__GK.ch) window.__GK.ch.root.visible = false;
const ch = F.ch, body = ch.root.children.find((o) => o.isSkinnedMesh && o.material && o.material.map), store = body.skeleton;
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const BN = P3.bones, bi = (n) => BN.indexOf(n);
// ---------- slot: kulit terbuka → slot 2 (sekali per geometri) ----------
const g = body.geometry;
if (mode === 'pulih') { if (F.hijau && F.hijau.orig) { F.hijau.geo.setAttribute('aSlot', F.hijau.orig); const D0 = store.data; D0[272] = F.hijau.skin[0]; D0[273] = F.hijau.skin[1]; D0[274] = F.hijau.skin[2]; store.boneTexture.needsUpdate = true; } F.hijau = null; return 'pulih'; }
if (!F.hijau || F.hijau.geo !== g || F.hijau.izin !== [...izin].join(',')) {
  const pa = g.attributes.position, sl = g.attributes.aSlot, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pa.count;
  const dom = new Int32Array(n), hw = new Float32Array(n), aw = new Float32Array(n), ARMB = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map(bi));
  for (let i = 0; i < n; i++) { let b = -1, w = 0, h = 0, a = 0; for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), x = sw.getComponent(i, k); if (j === bi('head')) h += x; if (ARMB.has(j)) a += x; if (x > w) { w = x; b = j; } } dom[i] = b; hw[i] = h; aw[i] = a; }
  // kepala: semua varian diskalakan ke puncak 1,85 (characters3 TOP_Y) → yc = 1,85 − 0,112 (head_metrics); pusat z mahkota ≈ 0
  const zc = 0.0, yc = 1.85 - 0.112;
  const arm = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map(bi)); // + tangan: tepi sarung tangan (kulit pergelangan)
  const leg = new Set(['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].map(bi));
  const hand = new Set(['handL', 'handR'].map(bi));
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
  g.setAttribute('aSlot', new THREE.BufferAttribute(ns, 1)); // hanya pembungkus instans karakter ini (atribut aset tetap)
  F.hijau = { geo: g, orig, izin: [...izin].join(','), nOpen, nSkin, zc, yc };
}
// palet: slot 0 hijau murni, slot 2 = warna kulit biasa (dari slot 0 lama)
const k0 = 68 * 4, D = store.data;
if (!F.hijau.skin) F.hijau.skin = [D[k0], D[k0 + 1], D[k0 + 2]];
const sk = F.hijau.skin, kN = 1 / 0.5;
D[k0] = 0; D[k0 + 1] = 1.0 * kN; D[k0 + 2] = 0; D[k0 + 8] = sk[0]; D[k0 + 9] = sk[1]; D[k0 + 10] = sk[2];
store.boneTexture.needsUpdate = true;
// ---------- sudut ----------
const VIEWS = [];
for (const pose of ['siaga', 'bidik']) for (const [nm, az] of [['depan', 0], ['34kiri', -35], ['kiri', -90], ['kanan', 90], ['34bel', 150], ['tengkuk', 180]]) VIEWS.push({ nm: nm + '_' + pose, az, pose });
const setView = (v) => {
  F.pose = { speed: 0, armed: true, aim: v.pose === 'bidik', pitch: 0, moveYaw: 0, gunKind: 'ar' };
  ch.root.rotation.y = F.yaw0 + (v.az * Math.PI) / 180;
  const d = 1.05, dx = Math.sin(F.yaw0), dz = Math.cos(F.yaw0);
  F.cam = { p: new THREE.Vector3(F.spot.x + dx * d, 1.58 + 0.05, F.spot.z + dz * d), t: new THREE.Vector3(F.spot.x, 1.55, F.spot.z) };
  for (let i = 0; i < 40; i++) ch.rig.pose(F.pose, 1 / 30);
  ch.root.updateMatrixWorld(true);
  D[k0] = 0; D[k0 + 1] = kN; D[k0 + 2] = 0; D[k0 + 8] = sk[0]; D[k0 + 9] = sk[1]; D[k0 + 10] = sk[2]; store.boneTexture.needsUpdate = true;
};
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
if (mode === 'lihat') { setView(VIEWS[+kS % VIEWS.length]); await frames(8); return { view: VIEWS[+kS % VIEWS.length].nm, izin: F.hijau.izin }; }
const W = 480, H = 640, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType }), A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4), C = new Uint8Array(W * H * 4);
const R = G.renderer, cam = G.camera, asp = cam.aspect;
const res = [];
// latar: sembunyikan semua mesh selain karakter (semak/pohon lobi hijau & bergoyang angin → topeng palsu); dikembalikan di akhir
const own = new Set(); ch.root.traverse((o) => own.add(o));
const hid = []; G.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !own.has(o) && o.visible) { o.visible = false; hid.push(o); } });
const bg = G.scene.background; G.scene.background = new THREE.Color(0x808080);
for (const v of VIEWS) {
  setView(v); await frames(3);
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.position.copy(F.cam.p); cam.lookAt(F.cam.t.x, F.cam.t.y, F.cam.t.z); cam.updateMatrixWorld(true);
  R.setRenderTarget(rt); R.render(G.scene, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, A);
  ch.root.visible = false; R.render(G.scene, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, B); ch.root.visible = true;
  // 7 Des (revisi G1 kostum bundel): render ketiga dengan slot 0 berwarna kulit asli — piksel yang SUDAH hijau tanpa cat (rompi/sarung hijau) bukan kulit
  D[k0] = sk[0]; D[k0 + 1] = sk[1]; D[k0 + 2] = sk[2]; store.boneTexture.needsUpdate = true; R.render(G.scene, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, C);
  D[k0] = 0; D[k0 + 1] = 1.0 * kN; D[k0 + 2] = 0; store.boneTexture.needsUpdate = true;
  R.setRenderTarget(null); cam.aspect = asp; cam.updateProjectionMatrix();
  let green = 0, charPx = 0, sx = 0, sy = 0, gx0 = 1e9, gx1 = -1, gy0 = 1e9, gy1 = -1;
  for (let p = 0; p < W * H; p++) {
    const q = p * 4, diff = Math.abs(A[q] - B[q]) + Math.abs(A[q + 1] - B[q + 1]) + Math.abs(A[q + 2] - B[q + 2]);
    if (diff < 24) continue;
    charPx++;
    if (Math.abs(B[q] - B[0]) + Math.abs(B[q + 1] - B[1]) + Math.abs(B[q + 2] - B[2]) > 12) continue; // 27 Nov: latar tanpa karakter bukan warna latar polos = benda adegan (garis cakrawala putus-putus 1–2 px yang lolos penyembunyian) → bukan kulit
    const r = A[q], gg = A[q + 1], b = A[q + 2];
    if (gg > 18 && gg > 2.2 * Math.max(r, b, 4) && !(C[q + 1] > 18 && C[q + 1] > 2.2 * Math.max(C[q], C[q + 2], 4))) { green++; const xx = p % W, yy = (p / W) | 0; sx += xx; sy += yy; gx0 = Math.min(gx0, xx); gx1 = Math.max(gx1, xx); gy0 = Math.min(gy0, H - yy); gy1 = Math.max(gy1, H - yy); if (window.__KHDBG === v.nm) { A[q] = 255; A[q + 1] = 0; A[q + 2] = 255; } }
  }
  if (window.__KHDBG === v.nm) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H); for (let yy = 0; yy < H; yy++) im.data.set(A.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4); x.putImageData(im, 0, 0); window.__KHIMG = c.toDataURL('image/jpeg', 0.8); }
  res.push({ v: v.nm, kotak: green ? [gx0, gy0, gx1, gy1] : null, hijau: green, pusat: green ? [Math.round(sx / green), H - Math.round(sy / green)] : null, karakterPx: charPx });
}
rt.dispose();
for (const o of hid) o.visible = true; G.scene.background = bg;
// kembalikan palet asli (slot 0 = kulit) & slot asli (dipakai lagi oleh foto berikutnya)
D[k0] = sk[0]; D[k0 + 1] = sk[1]; D[k0 + 2] = sk[2]; store.boneTexture.needsUpdate = true;
const info = { izin: F.hijau.izin, nSkin: F.hijau.nSkin, nOpen: F.hijau.nOpen };
g.setAttribute('aSlot', F.hijau.orig); F.hijau = null;
return { id, variant, izin: info.izin, kulitVerts: info.nSkin, terbukaVerts: info.nOpen, total: res.reduce((t, r) => t + r.hijau, 0), sudut: res };
