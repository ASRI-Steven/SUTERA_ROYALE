// Potret lembar gerbang ronda-perabot (dipanggil berfase oleh shell; potret di sela dengan cdp shot).
//   pegang: p1 = siapkan + pegang lemari (FP, prompt) · p2 = kamera samping sebelum ditarik · p3 = sesudah ditarik 1,2 m
//   ganjal: g1 = lemari diganjalkan ke pintu utara sungguhan (seperti P4), pemain di dalam membidik ganjal (FP, prompt)
//           g2 = kamera dalam ruang tamu · g3 = pemain di luar pintu (FP, prompt) · g4 = ketuk F di luar (toast)
const P = window.__P, G = window.__G, H = G.homes.get(783);
const S = () => G.M.st, F = (k) => H.furn.find((o) => o.kind === k), N = P.door(0);
const ph = ARGS[0];
const killZ = () => { for (const o of P.zs()) G.kill(o, null, null, 'body'); };
const ext = (f, dx, dy) => { const c = Math.cos(f.rot), s = Math.sin(f.rot); return Math.abs(dx * c + dy * s) * f.w / 2 + Math.abs(-dx * s + dy * c) * f.d / 2; };
const behind = (f, dx, dy, d = 0.9) => { const e = ext(f, dx, dy), x = f.x - dx * (e + d), y = f.y - dy * (e + d); P.at(x, y, P.yawTo(x, y, f.x, f.y), -0.2); };
async function grab(f, dx, dy) { behind(f, dx, dy); await P.step(2); P.key('KeyF', true); await P.until(() => S().grab && S().grab.st === 'pegang', 40); return !!(S().grab && S().grab.st === 'pegang'); }
async function drive(code, n, until = () => false) { const tok0 = S().sfx.tok; P.key(code, true); let k = 0; for (; k < n; k++) { await P.step(1); if (until() || S().sfx.tok > tok0) break; } P.key(code, false); await P.step(1); return k; }
const release = async () => { P.key('KeyF', false); await P.step(4); };
const f = F('wardrobe');
// spanduk mode memakai setTimeout jam nyata (waktu virtual berjalan lebih cepat): disembunyikan untuk potret
if (!document.getElementById('__pban')) { const el = document.createElement('style'); el.id = '__pban'; el.textContent = '.m-banner { visibility: hidden !important; }'; document.head.appendChild(el); }
if (ph === 'p1') {
  await P.ronda(); P.parkMates(); P.god = true; P.user = killZ;
  await P.sec(3); // spanduk kentongan hilang
  const ok = await grab(f, -Math.cos(f.rot), -Math.sin(f.rot)); // dari selatan lemari (muka sempit), menghadap utara
  await P.step(6);
  return { ok, prompt: G.M.prompt(), pose: [f.x, f.y] };
}
if (ph === 'p2') { P.cam = { x: -165.3, y: 801.2, h: 2.75, tx: -167.5, ty: 798.2, th: 0.2 }; await P.step(3); return { f: [f.x, f.y] }; } // sudut timur laut kamar tidur, memandang ke barat daya
if (ph === 'p3') { P.key('KeyS', true); await P.sec(2); P.key('KeyS', false); await P.step(3); return { f: [+f.x.toFixed(2), +f.y.toFixed(2)], prompt: G.M.prompt(), pushM: +S().pushM.toFixed(2) }; }
if (ph === 'g1') {
  await P.ronda(); P.parkMates(); P.god = true; P.user = killZ;
  const c = Math.cos(f.rot), s = Math.sin(f.rot), vx = -s, vy = c, ex = vx > 0 ? [vx, vy] : [-vx, -vy];
  await grab(f, -ex[0], -ex[1]); await drive('KeyS', Math.round(0.75 / 0.6 * 30)); await release();
  await grab(f, -c, -s); await drive('KeyW', 30 * 30, () => !!f.plug); await P.step(10); await release();
  const ix = N.x + N.nx * 1.9 + N.ux * 0.5, iy = N.y + N.ny * 1.9 + N.uy * 0.5;
  P.at(ix, iy, P.yawTo(ix, iy, f.x, f.y), -0.12); await P.step(30);
  return { plug: f.plug === N, prompt: G.M.prompt() };
}
if (ph === 'g2') { P.cam = { x: N.x + N.nx * 4.2 - N.ux * 1.6, y: N.y + N.ny * 4.2 - N.uy * 1.6, h: 2.3, tx: N.x + N.nx * 0.4, ty: N.y + N.ny * 0.4, th: 1.0 }; await P.step(3); return 'ok'; }
if (ph === 'g3') {
  P.cam = null;
  const ox = N.x - N.nx * 1.4, oy = N.y - N.ny * 1.4;
  P.at(ox, oy, P.yawTo(ox, oy, N.x, N.y), -0.08); await P.step(30);
  return { prompt: G.M.prompt() };
}
if (ph === 'g4') { await P.tap('KeyF', 2); await P.step(4); return { open: N.open, toast: (document.querySelector('.h-toast') || {}).textContent || null }; }
