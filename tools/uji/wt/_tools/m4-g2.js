// m4-g2.js — alat uji Senjata M4a (agen senjata-m4): adegan lembar G2 di pertandingan (setup.js dulu). Berkas game tidak diubah.
//   cdp run m4-g2.js char <kind> <jarak m> [lod2 0|1] [az derajat]   karakter rig memegang senjata, kamera bebas pada jarak itu
//   cdp run m4-g2.js loot <kind,kind,…> [jarak m]                     senjata tergeletak (loot.add) berjajar di depan kamera
//   cdp run m4-g2.js clear                                            hapus karakter uji, kamera kembali ke pemain
// Titik uji: trotoar lurus data (270,3; 1668,0). lod2=1: geometri senjata di tangan ditukar ke gunGeometry(kind, 2)
// (pratinjau pemilihan LOD kerumunan; rig.js belum memilih LOD).
const [mode = 'char', a1 = 'pdw', a2 = '10', a3 = '0', a4 = '35'] = ARGS;
const G = window.__G, T = window.__T;
const THREE = await import('three');
const rig = await import('/map/rig.js');
const W = await import('/game/weapons.js');
const P = window.__M4 || (window.__M4 = { chars: [] });
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const X0 = 270.3, Y0 = 1668.0;
if (!P.style) { P.style = document.createElement('style'); document.head.appendChild(P.style); }
P.style.textContent = '#hud, .h-fps, [class^=h-] { display: none !important; }';
if (mode === 'clear') {
  for (const c of P.chars) c.root.parent && c.root.parent.remove(c.root);
  P.chars = []; T.cam = null; P.style.textContent = '';
  for (const it of P.loot || []) G.loot.remove(it);
  P.loot = [];
  return 'clear';
}
if (G.phase === 'menu') await T.drop(X0, Y0, 0, -0.02, 0);
const me = G.me;
me.pos.set(X0, 0, -Y0);
if (mode === 'char') {
  const kind = a1, dist = +a2, lod2 = a3 === '1', az = +a4 * Math.PI / 180;
  for (const c of P.chars) c.root.parent && c.root.parent.remove(c.root);
  P.chars = [];
  const OUT = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
  const ch = rig.buildCharacter(OUT, {}, { variant: 'm1', hair: 0 });
  ch.setGear('hair', true); ch.setGear('gun_' + kind, true);
  const cx = X0, cy = Y0 - 12; // karakter 12 m ke selatan pemain, menghadap utara (ke arah kamera di az 0)
  ch.root.position.set(cx, 0, -cy); ch.root.rotation.y = Math.PI;
  G.scene.add(ch.root);
  const pose = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: kind };
  for (let i = 0; i < 40; i++) ch.rig.pose(pose, 0.05);
  ch.root.updateMatrixWorld(true);
  let swapped = 0;
  if (lod2) { // senjata yang tampil di tulang 'gun' → LOD2
    const g2 = W.gunGeometry(kind, 2).rotateY(Math.PI);
    ch.rig.b.gun.traverse((o) => { if (o.isMesh && o.visible && o.geometry.attributes.color) { o.geometry = g2; swapped++; } });
  }
  P.chars.push(ch);
  // kamera: dari arah az (0 = utara karakter, + = ke timur), tinggi mata 1,6 m, membidik dada/senjata (1,2 m)
  const tx = cx, ty = cy, px = tx + Math.sin(az) * dist, py = ty + Math.cos(az) * dist;
  T.camAt(px, py, 1.6, tx, ty, 1.2);
  G.camera.fov = 75; G.camera.updateProjectionMatrix();
  await frames(30);
  return { kind, dist, lod2, swapped, cam: [px.toFixed(1), py.toFixed(1)] };
}
if (mode === 'loot') {
  const kinds = a1.split(','), dist = +(ARGS[2] || 2.4);
  for (const it of P.loot || []) G.loot.remove(it);
  P.loot = [];
  kinds.forEach((k, i) => { const it = G.loot.add('w_' + k, X0 + (i - (kinds.length - 1) / 2) * 1.1, Y0 - dist - 1.5); if (it) P.loot.push(it); });
  T.camAt(X0, Y0 - 1.5 + 0.4, 1.35, X0, Y0 - dist - 1.5, 0.05);
  await frames(40);
  return { added: P.loot.length };
}
return 'mode?';
