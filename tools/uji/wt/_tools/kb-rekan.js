// kb-rekan.js — Kostum bundel §8 fungsi: tiga rekan regu (varian bawaan m2 / f1 / f2) memakai <id> lewat profil (cuplikan localStorage:
// owned + squad[i].skin + party, bukan kode game), lalu halaman dimuat ulang oleh pemanggil. Mode 'atur' menulis profil; mode 'cek'
// menunggu anggota 0–3 lobi lalu melaporkan id kostum + varian tiap anggota. ARGS: [atur | cek] [id]
const [mode = 'cek', id = 'char_garuda'] = ARGS;
const k = 'royale.profile.v1';
if (mode === 'atur') { const p = JSON.parse(localStorage.getItem(k) || '{}'); p.owned = [...new Set([...(p.owned || []), id])]; p.party = [true, true, true]; p.squad = (p.squad && p.squad.length === 3 ? p.squad : [{}, {}, {}]).map((m) => ({ ...m, skin: id })); p.equipped = { ...(p.equipped || {}), character: id }; localStorage.setItem(k, JSON.stringify(p)); return 'atur'; }
// anggota lobi = akar berkulit di grup 'lobby' (G.lobby tidak membuka daftar anggota); berkostum = jumlah segitiga badan = LOD0 varian
const G = window.__G, wait = (ms) => new Promise((r) => setTimeout(r, ms)), lob = G.scene.getObjectByName('lobby');
const CJ = await fetch(`/game/assets/costumes/${id}/costume.json`).then((r) => r.json()), byTris = new Map(Object.entries(CJ.variants).map(([v, x]) => [x.tris[0], v]));
let out = null;
for (let t = 0; t < 60; t++) { await wait(200); out = lob.children.filter((o) => o.visible && o.children.some((c) => c.isSkinnedMesh)).map((o) => { const b = o.children.find((c) => c.isSkinnedMesh && c.geometry && c.geometry.index); const n = b ? b.geometry.index.count / 3 : 0; return { tris: n, varian: byTris.get(n) || null }; }); if (out.length >= 4 && out.every((m) => m.varian)) break; }
const vs = out.map((m) => m.varian).filter(Boolean);
return { semua: out.length >= 4 && vs.length === out.length, anggota: out, varian: vs.sort(), logs: (window.__LOGS || []).length };
