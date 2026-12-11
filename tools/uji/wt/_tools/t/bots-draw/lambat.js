// Uji kebocoran waktu nyata (laporan bots-draw): bungkus bots.draw dengan tunggu-sibuk ARGS[0] ms per panggilan tanpa
// mengubah pose. Bila sidik posisi berubah hanya karena frame lebih lambat, lintasan bergantung waktu nyata (bukan pose).
const B = window.__G.bots, ms = +(ARGS[0] || 0.15), f = B.draw;
B.draw = function (...a) { const t = performance.__real ? performance.__real() : Date.now(); const r = f.apply(this, a); const e = Date.now() + ms; while (Date.now() < e); return r; };
return 'ok';
