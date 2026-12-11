// c7b-jalan.js — pelari batch alat uji C7b (alat lokal, BUKAN bagian repo). Butuh c7b-uji.js (__C7B).
// ARGS[0] = JSON { pos: { x, y, yaw, pitch } (opsional), tier (0 Ultra … 4 Hemat, opsional), opt: {…konfig}, items: [{ kind, skin, ads }] }
const S = JSON.parse(ARGS[0]), B = window.__C7B, H = window.__H;
if (!B) return 'pasang c7b-uji.js dulu';
if (S.pos) await H.prep(S.pos);
if (S.tier != null) await H.gfx(S.tier);
const out = [];
for (const it of S.items) out.push(await B.konfig({ ...(S.opt || {}), ...it }));
return JSON.stringify(out);
