// Lab pegangan tangan orang ketiga (agen kostum). ARGS: [palmX, palmY, palmZ] titik telapak di ruang tulang handL (opsional)
// Mengukur jarak pusat telapak kiri → titik <jenis>_guard (dunia) untuk 11 senjata × 5 pose, varian m1 (+f1).
const THREE = await import('three');
const rig = await import('/map/rig.js');
const P = ARGS.length >= 3 ? ARGS.slice(0, 3).map(Number) : [-0.025, -0.082, 0.015];
const J = await fetch('/game/assets/weapons/weapons.json').then((r) => r.json());
const kinds = J.weapons.map((w) => w.kind);
const POSES = { siaga: {}, bidik: { aim: true }, jongkok: { crouch: true }, tiarap: { prone: true }, duduk: { sit: 'car' } };
const out = {}, palm = new THREE.Vector3(), gw = new THREE.Vector3(), palmR = new THREE.Vector3(), gr = new THREE.Vector3();
const variants = ARGS[3] ? ARGS[3].split(',') : ['m1'];
let worst = 0;
for (const variant of variants) {
  const ch = rig.buildCharacter({ shirt: '#503EBA', pants: '#2b2940', skin: '#c68c66' }, {}, { variant, hair: 0 });
  for (const kind of kinds) {
    const w = J.weapons.find((x) => x.kind === kind), g = w.guard;
    const row = {};
    for (const [pn, extra] of Object.entries(POSES)) {
      const s = { speed: 0, armed: true, aim: false, pitch: 0, moveYaw: 0, gunKind: kind, ...extra };
      for (let i = 0; i < 80; i++) ch.rig.pose(s, 0.05);
      ch.root.updateMatrixWorld(true);
      palm.set(P[0], P[1], P[2]).applyMatrix4(ch.rig.b.handL.matrixWorld);
      gw.set(-g[0], g[1], -g[2]).applyMatrix4(ch.rig.b.gun.matrixWorld);
      palmR.set(-P[0], P[1], P[2]).applyMatrix4(ch.rig.b.handR.matrixWorld);
      gr.set(-0.026, 0.004, -0.01).applyMatrix4(ch.rig.b.gun.matrixWorld);
      const d = +(palm.distanceTo(gw) * 100).toFixed(1);
      row[pn] = d; row[pn + 'R'] = +(palmR.distanceTo(gr) * 100).toFixed(1);
      worst = Math.max(worst, d);
    }
    out[variant + ':' + kind] = row;
  }
}
return { P, worst, out };
