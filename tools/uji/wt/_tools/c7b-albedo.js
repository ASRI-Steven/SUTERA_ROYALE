// c7b-albedo.js — statistik albedo (keluaran shader = diffuseColor sesudah skin) per skin; alat lokal.
// ARGS[0] = JSON { kind, skins: [...], pairs: [[lo, hi], …] } → per skin: topeng lum (C7) & topeng max (lo, hi) rata-rata piksel senjata,
// median lum & max per bahan
const S = JSON.parse(ARGS[0]), B = window.__C7B, H = window.__H, G = window.__G;
const out = [];
for (const skin of S.skins) {
  await H.theme(skin); await H.gun(S.kind || 'ar'); G.player.st.ads = !!S.ads; await H.watch(S.ads ? 60 : 12);
  B.varian('alb');
  const r0 = B.ukur();
  const pr = {};
  for (const [lo, hi] of S.pairs) { const r = B.ukur({ lo, hi, reuseId: true }); pr[lo + '-' + hi] = r.topengMax; }
  const bahan = {}; for (const k in r0.bahan) bahan[k] = [r0.bahan[k].n, r0.bahan[k].med, r0.bahan[k].maxMed];
  out.push({ skin, topengLum: r0.topengLum, topengMax: pr, bahan });
}
B.varian('now');
return JSON.stringify(out);
