// Uji identitas opsi A (anggaran-bots-draw §4.4): setelah tiap bots.draw, untuk tiap Terjangkit (hidup atau mayat) yang
// dipose frame itu, salin matrixWorld 19 simpul b.rig.chain, panggil b.rig.updateWorld() sekali lagi, bandingkan per elemen.
// Lulus = 0 elemen berbeda. cdp run identitas.js [frame=600]  (setelah ukur.js mulai ronda + pemanasan; laga tetap jalan)
const P = window.__P, G = window.__G, B = G.bots;
const N = +(ARGS[0] || 600);
const inner = B.draw;
let checked = 0, bots = 0, corpses = 0, diff = 0, maxAbs = 0, frames = 0, chainLen = new Set();
const buf = new Float64Array(19 * 16 * 2);
B.draw = function (dt, now, cam, camera) {
  inner.call(this, dt, now, cam, camera);
  frames++;
  for (const b of B.bots) {
    if (!b.z || b.drawn !== true || b.ai.poseT !== 0) continue;
    const L = b.rig.chain;
    chainLen.add(L.length);
    let o = 0;
    for (const n of L) { const e = n.matrixWorld.elements; for (let j = 0; j < 16; j++) buf[o++] = e[j]; }
    b.rig.updateWorld();
    o = 0;
    for (const n of L) { const e = n.matrixWorld.elements; for (let j = 0; j < 16; j++, o++) { checked++; if (e[j] !== buf[o]) { diff++; maxAbs = Math.max(maxAbs, Math.abs(e[j] - buf[o])); } } }
    bots++; if (!b.alive) corpses++;
  }
};
try { await P.step(N); } finally { B.draw = inner; }
return { frames, posedZ: bots, posedCorpses: corpses, elements: checked, diff, maxAbs, chainLen: [...chainLen], live: G.M.st.live, errs: P.errs() };
