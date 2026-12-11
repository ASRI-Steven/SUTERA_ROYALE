// kb-pose.js — Kostum bundel §7: panggung lobi seperti foto2.js dengan kamus pose bernama (diam, siaga, bidik, bidikA/bidikB ±0,6,
// lari0–7, jongkok, tiarap, terjun, payung, mobil, motor, tumbang, renang, mati). Karakter dipose terus tiap frame (pegas hidup);
// lariK: lari di tempat lalu dibekukan pada fase K·π/4. Kamera: azimut karakter + jarak + tinggi sasaran (relatif pinggul untuk pose
// rebah/udara). ARGS: skin varian pose az(deg) dist ty(sasaran, m; 'pinggul' = tinggi pinggul) camYoff senjata(kind|'') rompi ransel
// Mengembalikan { pose, hips:[x,y,z], costume }. Alat saja; kode game tidak diubah.
const [skin = 'char_garuda', variant = 'm1', pname = 'siaga', azS = '-35', distS = '3.2', tyS = 'pinggul', cyS = '0.25', kind = 'ar', vestS = '0', packS = '0'] = ARGS;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js'), THREE = await import('three');
const G = window.__G, lob = G.scene.getObjectByName('lobby'), PI = Math.PI;
const A0 = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: kind || 'ar' };
const U = { armed: false, gunKind: null };
const air = (t, chute) => ({ airT: chute ? 9 + t : 4 + t, chuteT: chute ? 3 + t : -1, airFwd: 0, airSide: 0, airDive: 0, airTurn: 0, airSpd: chute ? 12 : 52, lookYaw: 0, lookPitch: -0.2, airSeed: 0.5, landT: -1 });
const KP = {
  diam: () => ({ ...A0, ...U }), siaga: () => ({ ...A0 }), bidik: () => ({ ...A0, aim: true }),
  bidikA: () => ({ ...A0, aim: true, pitch: 0.6 }), bidikB: () => ({ ...A0, aim: true, pitch: -0.6 }),
  jongkok: () => ({ ...A0, crouch: true }), tiarap: () => ({ ...A0, prone: true }),
  terjun: (t) => ({ ...A0, ...U, freefall: true, ...air(t, false) }), payung: (t) => ({ ...A0, ...U, chute: true, chuteDrive: 0, ...air(t, true) }),
  mobil: () => ({ ...A0, ...U, sit: 'car', steer: 0.3 }), motor: () => ({ ...A0, ...U, sit: 'bike', steer: 0.3 }),
  tumbang: () => ({ ...A0, ...U, prone: true }), renang: () => ({ ...A0, ...U, swim: true, speed: 2.2 }), mati: () => ({ ...A0, ...U, dead: true }),
};
for (let k = 0; k < 8; k++) KP['lari' + k] = () => ({ ...A0, speed: 6.6 });
if (!KP[pname]) return { err: 'pose tidak dikenal', poses: Object.keys(KP) };
if (!window.__KP) {
  const st = document.createElement('style'); st.textContent = '#menu,#hud,.h-fps,#lobby,.lb-top,.lb-nav,#end,[class^=h-]{display:none!important}'; document.head.appendChild(st);
  const P = (window.__KP = { ch: null, key: '', cam: null, t: 0, freeze: null });
  const m0 = lob.children.find((o) => o.children.some((c) => c.isSkinnedMesh)); P.spot = m0.position.clone(); P.yaw0 = m0.rotation.y;
  const cam = G.camera, la = cam.lookAt.bind(cam);
  cam.lookAt = function (...a) { const c = P.cam; if (c) { cam.position.copy(c.p); la(c.t.x, c.t.y, c.t.z); } else la(...a); };
  const loop = () => {
    if (P.ch && P.fn && !P.stop) {
      const R = P.ch.rig; P.t += 1 / 60;
      if (P.freeze != null && P.t > 1.4) { R.pose(P.fn(P.t), 1 / 60); if (Math.cos(R.phase - P.freeze) > 0.995 || P.frozen) { P.frozen = true; R.phase = P.freeze; R.pose(P.fn(P.t), 0); } }
      else R.pose(P.fn(P.t), 1 / 60);
      P.ch.root.updateMatrixWorld(true);
    }
    requestAnimationFrame(loop);
  }; loop();
}
const P = window.__KP;
if (window.__F2 && window.__F2.ch) window.__F2.ch.root.visible = false;
for (const o of lob.children) if (o !== (P.ch && P.ch.root) && o.children.some((c) => c.isSkinnedMesh)) o.visible = false;
const key = [skin, variant, vestS, packS].join('|');
if (P.key !== key) {
  if (P.ch) { P.ch.cosTok = (P.ch.cosTok || 0) + 1; lob.remove(P.ch.root); }
  const BASE = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
  const so = SK.charOutfit(skin), look = { variant, hair: 0 };
  const ch = rig.buildCharacter({ ...BASE, ...(so ? so.outfit : {}) }, {}, look);
  ch.setGear('hair', true); ch.setGear('pack', packS === '1'); ch.setGear('vest', +vestS); ch.setGear('helmet', 0);
  ch.root.position.copy(P.spot); lob.add(ch.root);
  if (so) await SK.equipCostume(ch, skin, look); else { const a = await rig.loadCostume(skin, variant); if (a) ch.setCostume(a); } // tanpa baris katalog: muat langsung
  P.ch = ch; P.key = key;
}
const ch = P.ch, R = ch.rig, s0 = KP[pname](0);
for (const k in ch.parts) if (k.startsWith('gun_')) ch.setGear(k, !!s0.armed && k === 'gun_' + (kind || 'ar'));
// ulang dari keadaan bersih (pose sebelumnya tidak terbawa): m.* nol, fase 0, pose udara dibuang, pegas mulai dari diam
P.stop = true;
for (const k in R.m) if (typeof R.m[k] === 'number') R.m[k] = k === 'punchSide' ? 1 : 0;
R.phase = 0; R.t = 0; R.cphase = 0; R.A = null; P.t = 0; P.frozen = false;
P.freeze = pname.startsWith('lari') ? (+pname.slice(4) * PI) / 4 : null;
P.fn = KP[pname];
ch.root.position.set(P.spot.x, s0.sit ? 0.45 : 0, P.spot.z);
ch.root.rotation.set(0, P.yaw0 + (+azS * PI) / 180, 0);
for (let i = 0; i < 30; i++) R.pose(P.fn(0), 0.1);
ch.root.updateMatrixWorld(true);
if (ch.springs) for (const c of ch.springs.chains) c.live = false;
P.stop = false;
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
await frames(110); // ±1,8 dtk: pegas tenang / lari stabil lalu beku pada fase
if (P.freeze != null) { let k = 0; while (!P.frozen && k++ < 120) await frames(1); }
const hp = new THREE.Vector3().setFromMatrixPosition(R.b.hips.matrixWorld);
const d = +distS, ty = tyS === 'pinggul' ? hp.y : +tyS, dx = Math.sin(P.yaw0), dz = Math.cos(P.yaw0);
P.cam = { p: new THREE.Vector3(hp.x + dx * d, ty + +cyS, hp.z + dz * d), t: new THREE.Vector3(hp.x, ty, hp.z) };
await frames(4);
return { pose: pname, hips: hp.toArray().map((v) => +v.toFixed(3)), costume: ch.costume ? ch.costume.id : null, frozen: P.frozen || null };
