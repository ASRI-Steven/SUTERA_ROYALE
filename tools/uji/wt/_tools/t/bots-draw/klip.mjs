// Klip visual opsi B (anggaran-bots-draw §4.7): potret beruntun tiap frame waktu virtual (lib.js), kamera bebas P.cam.
//   node klip.mjs <dirKeluar> <nFrame> <x> <y> <w> <h>   (potongan layar; PNG klip-000.png …)
// Prasyarat: halaman sudah di frame awal klip, P.cam terpasang, HUD disembunyikan (P.hud(true)).
import fs from 'node:fs';
const API = +(process.env.CDP_API || 9376);
const [dir, n, x, y, w, h] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const call = async (p, body) => (await fetch(`http://127.0.0.1:${API}${p}`, { method: 'POST', body: JSON.stringify(body || {}), signal: AbortSignal.timeout(60000) })).json();
const info = [];
for (let i = 0; i < +n; i++) {
  const r = await call('/eval', { expr: `(async () => { await __P.step(1); const B = __G.bots, c = __G.camera.position; let n = 0, p = 0; for (const b of B.bots) { if (!b.z || !b.alive || b.drawn !== true) continue; const d = Math.hypot(b.pos.x - c.x, b.pos.y - c.y, b.pos.z - c.z); if (d >= 25 && d < 60) { n++; if (b.ai.poseT === 0) p++; } } return [__P.frames, n, p]; })()` });
  info.push(r.value);
  await call('/shot', { file: `${dir}/klip-${String(i).padStart(3, '0')}.png`, format: 'png', clip: { x: +x, y: +y, width: +w, height: +h } });
}
fs.writeFileSync(`${dir}/info.json`, JSON.stringify(info));
console.log(JSON.stringify({ n: info.length, first: info[0], last: info[info.length - 1] }));
