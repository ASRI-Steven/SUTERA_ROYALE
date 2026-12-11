// beli_kostum.js — Kostum M3b-1 §1.7 no. 4: beli + pakai skin karakter lewat UI Toko (klik DOM), lalu buka Koleksi.
// Koin diisi lebih dulu lewat cuplikan konsol (localStorage profil, lalu muat ulang) — bukan flag di kode game.
// ARGS: [id]. Mengembalikan profil.equipped, kepemilikan, jumlah segitiga badan anggota 0, kartu di Koleksi.
const [id = 'char_ondel'] = ARGS;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (s) => document.querySelector(s);
const G = window.__G, lob = G.scene.getObjectByName('lobby');
q('[data-go="toko"]').click(); await wait(600);
const tab = q('[data-tab="char"]'); if (tab && tab.getAttribute('aria-selected') !== 'true') { tab.click(); await wait(500); }
const card = q(`[data-thumb="${id}"]`); if (!card) return 'kartu tidak ada';
(card.closest('button') || card).click(); await wait(800);
const buy = q(`[data-buy="${id}"]`); if (buy) { buy.click(); await wait(500); const ok = q('[data-act="dobuy"]'); if (ok) ok.click(); await wait(800); }
const eq = q(`[data-equip="${id}"]`); if (eq) { eq.click(); await wait(800); }
const prof = JSON.parse(localStorage.getItem('royale.profile.v1') || '{}');
let tris = 0;
for (let k = 0; k < 50 && tris < 9000; k++) { await wait(150); const S = G.lobby && G.lobby.focus; const r = lob.children.filter((o) => o.children.some((c) => c.isSkinnedMesh)).map((o) => ({ o, d: S ? Math.hypot(o.position.x - S.x, o.position.z - S.z) : 0 })).sort((a, b) => a.d - b.d)[0]; const b = r && r.o.children.find((c) => c.isSkinnedMesh && c.geometry.index); tris = b ? b.geometry.index.count / 3 : 0; }
q('[data-go="koleksi"]') && q('[data-go="koleksi"]').click(); await wait(800);
const inKol = !!q(`[data-thumb="${id}"]`);
return { equipped: prof.equipped, owns: (prof.owned || prof.skins || []).includes ? (prof.owned || prof.skins || []).includes(id) : null, coins: prof.coins, bodyTris: tris, inKoleksi: inKol };
