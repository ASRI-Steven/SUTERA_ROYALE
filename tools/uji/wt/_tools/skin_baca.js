// Keterbacaan & zona bidik Skin v2 M3b (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat 27 Nov 2026.
// Butuh vwaktu.js, fpskin.js, gerbang.js, fxprobe.js (__P).   cdp run skin_baca.js <id> <selPahlawan>
// → { fin: { 5|15|30|60: { px, kotak: tinggi gumpal terbesar (px), pahlawan: tinggi siluet sel pahlawan (px, % layar), bintik:
//     jumlah gumpal < 6 px } } (finisher beruntun 5, frame 0,9 dtk), sisa24: kartu dunia hidup 2,4 dtk setelah kill,
//     ads: { vmBersih, duniaBersih: piksel kartu dalam radius 5 % tinggi layar dari pusat, saat tembak ADS & kill ADS } }
const G = window.__G, V = window.__V, H = window.__H, GT = window.__GT, P = window.__P;
const [id, hero] = ARGS;
const out = { id, fin: {} };
const Hh = G.renderer.domElement.height;
for (const d of [5, 15, 30, 60]) {
  await GT.finisher(id, 5, d, 0.9);
  const all = P.world({}), big = P.pick(all.blobs) || all.blobs[0];
  const r = { px: all.px, kotak: big ? big.h : 0, bintik: all.blobs.filter((b) => b.h < 6).length };
  if (hero) { const h = P.world({ only: (c) => c.cell === hero }), hb = h.blobs.slice().sort((a, b) => b.h - a.h)[0]; r.pahlawan = hb ? hb.h : 0; r.pahlawanPersen = +(100 * r.pahlawan / Hh).toFixed(1); }
  out.fin[d] = r;
}
await GT.finisher(id, 5, 6, 2.45); out.sisa24 = G.sfx.world.stats().alive;
await GT.tembak(id, true);
const v1 = P.vm({ srgb: true }), w1 = P.world({});
await V.step(262, 50); H.hold();
const w = G.player.weapon(), f = GT._foe(); GT._place(f, -30); G.kill(f, G.me, w, 'body'); // korban di belakang: finisher (sengaja di bidikan bila korban di depan) tidak ikut
let vmMax = 0, wMax = 0;
for (let i = 0; i < 40; i++) { await V.step(1); H.hold(); if (i % 5 === 4) { vmMax = Math.max(vmMax, P.vm({ srgb: true }).clear); wMax = Math.max(wMax, P.world({}).clear); } }
out.ads = { tembakVm: v1.clear, tembakDunia: w1.clear, killVmMaks: vmMax, killDuniaMaks: wMax };
G.player.st.ads = false;
return out;
