// blokir_kostum.js — Kostum M3b-1 §1.7 no. 4 "aset diblokir": fetch ke game/assets/costumes/<id>/ digagalkan SEMENTARA di halaman
// (pembungkus fetch milik alat, dikembalikan di akhir; kode game tidak diubah), lalu dua karakter memakai kostum itu.
// Harapan: tetap tampilan lama (palet), tepat satu console.warn. ARGS: [id kostum, varian]. Baca `cdp logs` sesudahnya.
const [id = 'char_ondel', variant = 'm1'] = ARGS;
const rig = await import('/map/rig.js'), SK = await import('/game/skins.js');
const f0 = window.fetch;
window.fetch = (u, ...r) => (String(u).includes('/costumes/' + id + '/') ? Promise.reject(new TypeError('diblokir alat uji')) : f0(u, ...r));
const out = [];
try {
  for (let k = 0; k < 2; k++) {
    const so = SK.charOutfit(id), look = { variant, hair: 0 };
    const ch = rig.buildCharacter({ ...(so ? so.outfit : {}) }, {}, look);
    const ok = await SK.equipCostume(ch, id, look);
    out.push({ ok: !!ok, costume: ch.costume ? ch.costume.id : null });
  }
} finally { window.fetch = f0; }
return out;
