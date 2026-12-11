// P10b: seperti pre10.js (ganjal lemari di pintu utara, rak di pintu selatan; alat uji, keadaan akhir = plugTry), tetapi
// pemain berdiri di ruang tamu #783 menghadap pintu utara (window.__LAGA_AT dibaca laga.js) sehingga Terjangkit harus
// mendobrak pintu + ganjal untuk masuk. Tanpa kebal; gugur → kembali di Pos Ronda saat gelombang bersih.
window.__LAGA_PRE = async () => {
  const P = window.__P, G = window.__G, H = G.homes.get(783), col = G.col, nav = G.bots.kit.nav, S = G.M.st;
  const F = (k) => H.furn.find((o) => o.kind === k), HP = { wardrobe: 150, shelf: 70 };
  const out = {};
  for (const [kind, D] of [['wardrobe', P.door(0)], ['shelf', P.door(1)]]) {
    const f = F(kind), k = D.T + f.d / 2 + 0.03;
    if (!f.p0) f.p0 = [f.x, f.y, f.rot];
    f.x = D.x + D.nx * k; f.y = D.y + D.ny * k; f.rot = Math.atan2(-D.nx, D.ny);
    const bb = col.moveFurn(f); nav.forget(bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1);
    f.plug = D; S.plugs.set(D, f); S.plugN++; f.hp = HP[kind]; S.moved.add(f);
    out[kind] = [+f.x.toFixed(2), +f.y.toFixed(2)];
  }
  G.env.interiors.refresh(783);
  await P.step(3);
  out.path = !!nav.path(-168, 816, -168, 806, 9000, 0);
  return out;
};
window.__LAGA_AT = [-166.4, 807.9, -168.2, 811.4];
return 'ok';
