// salinan logika pengepak fxshapes.js createFxAtlas (rak) untuk verifikasi hitungan §4
const AW = 2048, AH = 1024;
const BASE = {
  bulu_merak: [256, 512], bulu_kecil: [128, 256], mata_merak: [256, 256], serat: [64, 256], cincin: [256, 256], garis: [64, 256], kilau4: [128, 128], pilar: [64, 256],
  bulu_elang: [128, 256], lidah_api: [128, 256], cabang: [128, 256], serpih_es: [128, 256], kristal: [128, 256], sulur: [128, 256], kilat: [128, 256],
  benang: [64, 256], pamor: [64, 256], retak: [256, 256], segi6: [256, 256], embun: [256, 256], kisi: [256, 256], bingkai: [256, 256], cincin2: [256, 256],
  tetes: [128, 128], asap: [128, 128], serpih: [128, 128], chevron: [128, 128], pelat: [128, 128], salju: [128, 128], glif: [128, 128], bintang8: [128, 128],
  ketupat: [128, 128], kelopak: [128, 128], mendak: [128, 128], segitiga: [128, 128], prisma: [128, 128], kerang: [128, 128], gelembung: [128, 128], butir: [128, 128],
  awan: [256, 256], ombak: [256, 128],
  tatah: [128, 256], gunungan: [256, 512], cakar: [256, 256], jumbai: [64, 256],
};
function pack(CELLS) {
  const names = Object.keys(CELLS).sort((a, b) => CELLS[b][1] - CELLS[a][1]), rects = [];
  let x = 0, y = 0, rowH = 0;
  for (const n of names) { const [w, h] = CELLS[n]; if (x + w > AW) { x = 0; y += rowH; rowH = 0; } rects.push({ n, x, y, w, h }); x += w; rowH = Math.max(rowH, h); }
  const r0 = rects.filter((c) => c.y === 0), h0 = Math.max(...r0.map((c) => c.h));
  if (h0 === 512) {
    let sx = r0.filter((c) => c.h === 512).reduce((a, c) => a + c.w, 0); const moved = [];
    for (const c of rects) if (c.y === 512 && c.h === 256 && sx + c.w <= AW) { c.x = sx; c.y = 256; sx += c.w; moved.push(c); }
    if (moved.length) { let x2 = 0, y2 = 512, rh = 0; for (const c of rects) { if (c.y < 512 || moved.includes(c)) continue; if (x2 + c.w > AW) { x2 = 0; y2 += rh; rh = 0; } c.x = x2; c.y = y2; x2 += c.w; rh = Math.max(rh, c.h); } }
  }
  const over = rects.filter((c) => c.y + c.h > AH || c.x + c.w > AW).map((c) => c.n);
  const used = rects.reduce((a, c) => a + c.w * c.h, 0);
  // rak: kelompok per y
  const rows = {}; for (const c of rects) { (rows[c.y] = rows[c.y] || []).push(c); }
  return { rects, over, used, pct: (100 * used / (AW * AH)).toFixed(2), rows };
}
const steps = [
  ['dasar', {}],
  ['+lurik (tanpa sel)', {}],
  ['+komodo', { sisik: [128, 128] }],
  ['+angklung', { sisik: [128, 128], daun_bambu: [128, 256], batang_bambu: [64, 256] }],
  ['+terumbu', { sisik: [128, 128], daun_bambu: [128, 256], batang_bambu: [64, 256], ikan: [128, 256], manta: [256, 256] }],
  ['+busur (cadangan)', { sisik: [128, 128], daun_bambu: [128, 256], batang_bambu: [64, 256], ikan: [128, 256], manta: [256, 256], busur: [256, 128] }],
];
for (const [k, add] of steps) {
  const r = pack({ ...BASE, ...add });
  console.log(`== ${k}: terpakai ${r.used} px = ${r.pct} %; meluap: ${r.over.length ? r.over.join(',') : '-'}`);
  for (const y of Object.keys(r.rows).map(Number).sort((a, b) => a - b)) {
    const L = r.rows[y].sort((a, b) => a.x - b.x), end = Math.max(...L.map((c) => c.x + c.w)), hh = Math.max(...L.map((c) => c.h));
    console.log(`  y ${y} (tinggi maks ${hh}): ${L.length} sel, akhir x ${end}: ${L.map((c) => c.n + '@' + c.x + (c.h !== hh ? '[' + c.w + 'x' + c.h + ']' : '')).join(' ')}`);
  }
}
