// kb-muat.js — Kostum bundel §7/§8 waktu muat (satu putaran; kb-muat.sh memanggilnya 5× di halaman segar). Halaman baru dimuat
// (server no-store = tanpa cache), profil sudah memiliki <id> tetapi memakai char_default. Mencatat: permintaan costumes/ di lobi
// awal; Toko → Karakter → klik kartu <id> (pratinjau = muat kostum) → waktu sampai anggota 0 berkostum <id>; lalu klik "Pakai" →
// waktu sampai terpasang lagi; byte unduhan costumes/<id>/ (Resource Timing encodedBodySize + transferSize); tugas panjang (longtask)
// selama jendela muat. Hanya klik DOM. ARGS: [id]
const [id = 'char_garuda'] = ARGS;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (s) => document.querySelector(s);
const G = window.__G;
const lt = []; const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) lt.push([e.startTime, e.duration]); }); po.observe({ type: 'longtask' });
const awal = performance.getEntriesByType('resource').filter((e) => e.name.includes('/costumes/')).map((e) => e.name.split('/costumes/')[1]);
const lob = G.scene.getObjectByName('lobby');
const CJ = await fetch(`/game/assets/costumes/${id}/costume.json`).then((r) => r.json()), TR = new Set(Object.values(CJ.variants).map((v) => v.tris[0]));
const bodyTris = () => { const S = G.lobby && G.lobby.focus; const r = lob.children.filter((o) => o.visible && o.children.some((c) => c.isSkinnedMesh)).map((o) => ({ o, d: S ? Math.hypot(o.position.x - S.x, o.position.z - S.z) : 0 })).sort((a, b) => a.d - b.d)[0]; const b = r && r.o.children.find((c) => c.isSkinnedMesh && c.geometry && c.geometry.index); return b ? b.geometry.index.count / 3 : 0; };
const mem0 = () => 1; // anggota 0 = akar berkulit terdekat ke titik fokus lobi (seperti ganti_cepat.js); terpasang = jumlah segitiga = LOD0 costume.json
q('[data-go="toko"]').click(); await wait(700);
const tab = q('[data-tab="char"]'); if (tab && tab.getAttribute('aria-selected') !== 'true') { tab.click(); await wait(600); }
const card = q(`[data-thumb="${id}"]`); if (!card) return { err: 'kartu tidak ada' };
const on = () => TR.has(bodyTris());
await wait(300);
const t0 = performance.now(); (card.closest('button') || card).click();
let t1 = null; for (let k = 0; k < 1000 && t1 == null; k++) { await new Promise((r) => requestAnimationFrame(r)); if (on()) t1 = performance.now(); }
await wait(500);
const eq = q(`[data-equip="${id}"]`); let t2 = null, t3 = null;
if (eq) { t2 = performance.now(); eq.click(); for (let k = 0; k < 600 && t3 == null; k++) { await new Promise((r) => requestAnimationFrame(r)); if (on()) t3 = performance.now(); } }
await wait(300); po.disconnect();
const res = performance.getEntriesByType('resource').filter((e) => e.name.includes('/costumes/' + id + '/'));
const win = lt.filter(([s]) => s >= t0 - 5 && s <= (t1 || t0) + 600);
return { id, kartuMs: t1 == null ? null : Math.round(t1 - t0), pakaiMs: t3 == null ? null : Math.round(t3 - t2), awal,
  unduhan: res.map((e) => [e.name.split('/costumes/')[1], e.encodedBodySize, e.transferSize]), bytes: res.reduce((t, e) => t + e.encodedBodySize, 0), transfer: res.reduce((t, e) => t + e.transferSize, 0),
  tugasPanjang: { n: win.length, maksMs: win.length ? Math.round(Math.max(...win.map((w) => w[1]))) : 0, jumlahMs: Math.round(win.reduce((t, w) => t + w[1], 0)) }, logs: (window.__LOGS || []).length };
