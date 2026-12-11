// P10 (prakata laga.js lewat PERABOT_PRE): window.__LAGA_PRE = satu ganjal di tiap pintu rumah #783 — lemari di pintu
// utara, rak di pintu selatan. Diletakkan alat uji dengan keadaan akhir yang sama dengan plugTry (pose D + n·(T + d/2 +
// 0,03), sumbu w sejajar pintu, f.plug, S.plugs, S.plugN, S.moved, f.hp, moveFurn + nav.forget + interiors.refresh).
// Pemain diam di Pos Ronda (laga.js), jadi menggeser sungguhan selagi diserang tidak dicoba di sini (lihat P4/P6).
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
return 'ok';
