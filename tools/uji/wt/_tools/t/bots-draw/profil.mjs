// Profil CPU (CDP Profiler, sampel 100 µs) selama jendela ukur ukur.js — pecahan biaya bots.draw (§4.3 opsional).
//   node profil.mjs <out.cpuprofile> [interval=100]
// Prasyarat: halaman sudah dimuat (muat.sh) dan `ukur.js mulai` sudah dijalankan (fase warm). Skrip ini memajukan sampai
// fase 'meas', menyalakan Profiler, memajukan sampai 'selesai', mematikan Profiler, menyimpan profil, lalu meringkas.
import fs from 'node:fs';
const API = +(process.env.CDP_API || 9376);
const D = '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools/t/bots-draw';
const out = process.argv[2], iv = +(process.argv[3] || 100);
const call = async (p, body, ms = 600000) => (await fetch(`http://127.0.0.1:${API}${p}`, { method: 'POST', body: JSON.stringify(body || {}), signal: AbortSignal.timeout(ms) })).json();
const run = async (file, args) => {
  const src = fs.readFileSync(file, 'utf8');
  const r = await call('/eval', { expr: `(async (ARGS) => {\n${src}\n})(${JSON.stringify(args)})`, timeout: 590000 });
  if (r.error) throw new Error(r.error);
  return r.value;
};
let st;
for (;;) { st = await run(`${D}/ukur.js`, ['maju', '120']); if (st.phase !== 'warm') break; }
await call('/cdp', { method: 'Profiler.enable' });
await call('/cdp', { method: 'Profiler.setSamplingInterval', params: { interval: iv } });
await call('/cdp', { method: 'Profiler.start' });
for (;;) { st = await run(`${D}/ukur.js`, ['maju', '1200']); if (st.phase === 'selesai') break; }
const r = await call('/cdp', { method: 'Profiler.stop' });
fs.writeFileSync(out, JSON.stringify(r.profile));
// ringkas: waktu (ms per frame ukur) di dalam draw (bots.js) per fungsi, inklusif
const prof = r.profile, byId = new Map(), parent = new Map();
for (const n of prof.nodes) { byId.set(n.id, n); for (const c of n.children || []) parent.set(c, n.id); }
const name = (n) => { const f = n.callFrame; return `${f.functionName || '(anon)'}@${(f.url || '').split('/').slice(-2).join('/')}:${f.lineNumber + 1}`; };
const incl = new Map(), self = new Map(), uwFrom = new Map();
let inDraw = 0, total = 0;
for (let i = 0; i < prof.samples.length; i++) {
  const dt = (prof.timeDeltas[i + 1] ?? prof.timeDeltas[i]) / 1000; // ms (selang ke sampel berikutnya)
  total += dt;
  let id = prof.samples[i];
  const chain = [];
  while (id != null) { const n = byId.get(id); chain.push(n); id = parent.get(id); }
  const di = chain.findIndex((n) => n.callFrame.functionName === 'draw' && /bots\.js(\?|$)/.test(n.callFrame.url));
  if (di < 0) continue;
  inDraw += dt;
  const seen = new Set();
  for (let j = 0; j < di; j++) { const k = name(chain[j]); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); } }
  const leaf = name(chain[0]); self.set(leaf, (self.get(leaf) || 0) + dt);
  // updateWorld: dipanggil dari mana (pose di rig.js atau draw di bots.js)
  const ui = chain.findIndex((n) => n.callFrame.functionName === 'updateWorld');
  if (ui >= 0 && ui < di) { const from = name(chain[ui + 1]); uwFrom.set(from, (uwFrom.get(from) || 0) + dt); }
}
const frames = 7200;
const top = (m, k = 25) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([n, v]) => [n, +(v / frames).toFixed(4)]);
console.log(JSON.stringify({ intervalUs: iv, samples: prof.samples.length, wallMs: +total.toFixed(0), drawMsPerFrame: +(inDraw / frames).toFixed(4), incl: top(incl), self: top(self, 15), updateWorldFrom: top(uwFrom, 5) }, null, 1));
