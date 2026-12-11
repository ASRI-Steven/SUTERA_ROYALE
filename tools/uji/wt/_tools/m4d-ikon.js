// m4d-ikon.js — alat uji Senjata M4d (27 Nov): tampilkan 11 ikon barang senjata (itemIcon 'w_<jenis>') + semua siluet HUD
// (11 senjata + 2 granat = 13) di lapisan uji di atas menu, hitung yang jadi; lalu `cdp shot`. Halaman di menu (setup.js tidak perlu).
// Salinan b6_ikon.js eksekutor M4c (scratch) + siluet granat. Berkas game tidak diubah.
const I = await import('/game/icons.js'), W = await import('/game/weapons.js');
await I.warmIcons();
let el = document.getElementById('__ik'); if (el) el.remove();
el = document.createElement('div'); el.id = '__ik';
el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#2a2d33;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:10px;font:12px sans-serif;color:#ddd';
let n = 0, s = 0;
const kosong = [];
for (const k of [...Object.keys(W.WEAPONS), ...Object.keys(W.NADES)]) {
  const weapon = !!W.WEAPONS[k], u = weapon ? I.itemIcon('w_' + k) : null, si = I.silhouette(k);
  const c = document.createElement('div'); c.style.cssText = 'background:#1c1e22;padding:4px;text-align:center';
  const nm = (W.WEAPONS[k] || W.NADES[k]).name || k;
  c.innerHTML = `<div>${nm} (${k})</div>` + (weapon ? (u ? `<img src="${u}" style="height:72px;max-width:100%">` : '<div style="height:72px;color:#f66">TANPA IKON</div>') : '<div style="height:72px"></div>') +
    (si ? `<img src="${si.url}" style="height:26px;max-width:100%;background:#555;display:block;margin:4px auto 0">` : '<div style="color:#f66">TANPA SILUET</div>');
  el.appendChild(c);
  if (weapon) { if (u) n++; else kosong.push(k); }
  if (si) s++;
}
document.body.appendChild(el);
await new Promise((r) => setTimeout(r, 400));
return { ikon: n, ikonDari: Object.keys(W.WEAPONS).length, tanpaIkon: kosong, siluet: s, logs: (window.__LOGS || []).length };
