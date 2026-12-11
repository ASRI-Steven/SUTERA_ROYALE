// lengan_emulasi.js — ALAT UJI (bukan kode game): meniru penyempitan lengan baju kostum di geometri LOD yang sudah dimuat (cache
// loadCostume halaman ini) supaya tembus.js berikutnya di halaman yang sama memakai bentuk itu — untuk memilih parameter pipeline
// sebelum membangun ulang. ARGS: skin, k (faktor jarak radial), rmin atas (m), rmin bawah (m), varian (koma), ymax (bahu, bawaan 1,42)
// Lengan diam: sumbu x = ±0,2, z = 0 (characters3 PIVOT). Verteks dengan bobot lengan atas/bawah (bukan tangan) > 0,5.
const [skin = 'char_ondel', kS = '0.75', ruS = '0.058', rlS = '0.05', vars = 'm1,f1,m2,f2', ymS = '1.42'] = ARGS;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const P3 = await fetch('/game/assets/characters/people3.json').then((r) => r.json());
const AR = ['armL', 'foreL', 'armR', 'foreR'].map((b) => P3.bones.indexOf(b));
const k = +kS, ru = +ruS, rl = +rlS, ym = +ymS, out = {};
for (const variant of vars.split(',')) {
  const ch = rig.buildCharacter({}, {}, { variant, hair: 0 });
  await SK.equipCostume(ch, skin, { variant, hair: 0 });
  const cos = ch.costume; if (!cos) { out[variant] = 'kostum tidak termuat'; continue; }
  let moved = 0;
  for (const L of cos.lods) {
    const g = L.isBufferGeometry ? L : L.geometry || L; if (!g.attributes) continue;
    if (g.userData.lenganEmu) continue; // sekali per geometri
    const pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    for (let i = 0; i < pa.count; i++) {
      let wa = 0, side = 0;
      for (let c = 0; c < 4; c++) { const j = si.getComponent(i, c), w = sw.getComponent(i, c); const q = AR.indexOf(j); if (q >= 0) { wa += w; side = q < 2 ? 1 : -1; } }
      const y = pa.getY(i); if (wa <= 0.5 || y >= ym) continue;
      const dx = pa.getX(i) - 0.2 * side, dz = pa.getZ(i), r = Math.hypot(dx, dz), rmin = y > 1.21 ? ru : rl;
      if (r <= rmin) continue;
      let f = Math.max(rmin, r * k) / r; f = f + (1 - f) * Math.min(1, Math.max(0, (y - (ym - 0.06)) / 0.06));
      pa.setX(i, 0.2 * side + dx * f); pa.setZ(i, dz * f); moved++;
    }
    pa.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); delete g.userData.pocket; g.userData.lenganEmu = true;
  }
  out[variant] = moved;
}
return out;
