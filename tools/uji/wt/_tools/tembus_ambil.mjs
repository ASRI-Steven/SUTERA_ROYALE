// Ambil hasil tembus.js (window.__TB) per potong 400 KB lewat cdpd → berkas JSON.  CDP_API=93xx node tembus_ambil.mjs <keluar.json>
import fs from 'node:fs';
const API = +(process.env.CDP_API || 9400), out = process.argv[2];
const ev = async (expr) => { const r = await fetch(`http://127.0.0.1:${API}/eval`, { method: 'POST', body: JSON.stringify({ expr, timeout: 60000 }) }).then((x) => x.json()); if (r.error) throw new Error(r.error); return r.value; };
const n = await ev('window.__TB ? window.__TB.length : -1');
if (n < 0) { console.error('window.__TB kosong'); process.exit(1); }
let s = '';
for (let i = 0; i < n; i += 400000) s += await ev(`window.__TB.slice(${i}, ${i + 400000})`);
fs.writeFileSync(out, s);
console.log(JSON.stringify({ file: out, bytes: s.length }));
