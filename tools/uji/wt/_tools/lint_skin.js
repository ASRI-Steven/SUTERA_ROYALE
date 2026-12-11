// Lint data katalog skin (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat Skin v2 M3b (27 Nov 2026), uji 15.
//   cdp run lint_skin.js       (halaman game termuat; window.__G.sfx ada)
// Modul diimpor dengan import(); yang tidak diekspor (PALETTES, larik `pal` fxlib, KFAM, FINISH) dibaca dari sumber (regex).
// THEMES dijangkau lewat sfx.themeName({ id }). "Sel utama" tembak/finisher = sel dengan luas kartu terbesar (Σ tinggi² ×
// rasio) di antara kartu yang diemisi theme.fire(…, n = 2) / theme.finisher(…, tier 0), tanpa cap tanah (preset mode 4).
// → { pelanggaran: [...], info: {...} }   0 pelanggaran = lulus
const G = window.__G, sfx = G.sfx;
const S = await import('/game/skins.js'), FX = await import('/game/skinfx.js'), AU = await import('/game/audio.js'), SH = await import('/game/shapefx.js');
const THREE = await import('three');
const src = async (f) => (await fetch(f, { cache: 'no-store' })).text();
const [fxlibSrc, shapesSrc, audioSrc] = await Promise.all([src('/game/fxlib.js'), src('/game/fxshapes.js'), src('/game/audio.js')]);
const bad = [], info = {};
const fail = (m) => bad.push(m);
// ---- sumber: PALETTES, larik pal, KFAM, FINISH ----
const palBlock = shapesSrc.slice(shapesSrc.indexOf('const PALETTES = {'), shapesSrc.indexOf('\n};', shapesSrc.indexOf('const PALETTES = {')));
const PALS = [...palBlock.matchAll(/^\s+([A-Za-z0-9_]+): \[\[/gm)].map((m) => m[1]);
const palList = (fxlibSrc.match(/for \(const n of \[([^\]]+)\]\) pal\[n\] = atlas\.palRow\(n\)/) || [, ''])[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1));
const KFAM = Object.fromEntries([...(audioSrc.match(/const KFAM = \{([^}]+)\}/) || [, ''])[1].matchAll(/([a-z]+): '([a-z]+)'/g)].map((m) => [m[1], m[2]]));
const finBlock = audioSrc.slice(audioSrc.indexOf('const FINISH = {'), audioSrc.indexOf('\n};', audioSrc.indexOf('const FINISH = {')));
const FINISH = [...finBlock.matchAll(/^  ([a-z]+)\(t, g, p, n\)/gm)].map((m) => m[1]).concat(['merak']); // merak ditangani langsung di finisher()
info.palet = PALS.length; info.paletTerdaftar = palList.length;
// ---- 1. id & nama unik ----
const all = [...S.CHAR_SKINS, ...S.GUN_SKINS];
const dupe = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
for (const d of dupe(all.map((s) => s.id))) fail('id kembar: ' + d);
for (const d of dupe(S.GUN_SKINS.map((s) => s.name))) fail('nama skin senjata kembar: ' + d);
for (const d of dupe(S.CHAR_SKINS.map((s) => s.name))) fail('nama skin karakter kembar: ' + d);
info.namaSamaAntarJenis = S.GUN_SKINS.filter((g) => S.CHAR_SKINS.some((c) => c.name === g.name)).map((g) => g.name); // pasangan set lama (sengaja)
// ---- 2. GUN_FX unik & sesuai tabel pesanan R25 ----
const ORDER = { kayon: 22, terumbu: 23, phinisi: 24, cendrawasih: 25, maung: 26, angklung: 27, ijen: 28, piring: 29, jepara: 30, perak: 31, layang: 32, rempah: 33, komodo: 34, rotan: 35, sasirangan: 36, lurik: 37 };
for (const d of dupe(Object.values(FX.GUN_FX))) fail('nilai GUN_FX kembar: ' + d);
for (const [k, v] of Object.entries(FX.GUN_FX)) if (v >= 22 && ORDER[k] !== v) fail(`GUN_FX.${k} = ${v} tidak sesuai tabel R25 (${ORDER[k]})`);
info.gunFxBaru = Object.entries(FX.GUN_FX).filter(([, v]) => v >= 22).map(([k, v]) => k + ' ' + v);
// ---- 3. harga & koleksi ----
for (const s of all) {
  const want = s.kind === 'weapon' ? (s.fx ? S.PRICE[s.rarity] : 0) : (s.outfit ? S.PRICE[s.rarity] : 0);
  if (s.price !== want) fail(`harga ${s.id} ${s.price} ≠ ${want}`);
  if (!S.RARITY[s.rarity]) fail('kelangkaan tak dikenal: ' + s.id);
  if (!S.COLLECTIONS.some((c) => c.id === s.col)) fail('koleksi tak ada: ' + s.id + ' → ' + s.col);
}
// ---- 4–7. fx, palet, suara, tema ----
const NEED = ['fire', 'fireWorld', 'impact', 'cue', 'equip', 'inspect', 'killGun', 'finisher'];
const themes = {};
for (const s of S.GUN_SKINS) {
  const th = s.th || {}, fx = th.fx;
  if (th.voice) { if (!AU.VOICES[th.voice]) fail(`voice ${s.id}: ${th.voice} tidak ada di VOICES`); if (!KFAM[th.voice]) fail(`voice ${s.id}: ${th.voice} tidak ada di KFAM`); }
  if (!fx) continue;
  const T = sfx.themeName(fx);
  if (!T) { fail(`tema ${s.id}: fx.id ${fx.id} tidak ada`); continue; }
  if (fx.lite) {
    if (!sfx.atlas.names.includes(fx.shape)) fail(`lite ${s.id}: sel ${fx.shape} tidak ada di CELLS`);
    if (!PALS.includes(fx.pal)) fail(`lite ${s.id}: palet ${fx.pal} tidak ada di PALETTES`);
    if (!palList.includes(fx.pal)) fail(`lite ${s.id}: palet ${fx.pal} tidak terdaftar di larik pal fxlib`);
    continue;
  }
  themes[fx.id] = { T, id: s.id };
  for (const f of NEED) if (typeof T[f] !== 'function') fail(`tema ${fx.id}: fungsi ${f} tidak ada`);
  if (typeof T.knock !== 'function' && !(Array.isArray(T.kn) && T.kn.length >= 3)) fail(`tema ${fx.id}: knock (fungsi atau kn) tidak ada`);
  for (const c of T.cells || []) if (!sfx.atlas.names.includes(c)) fail(`tema ${fx.id}: sel ${c} tidak ada di CELLS`);
  if (!FINISH.includes(fx.id)) fail(`tema ${fx.id}: bunyi FINISH.${fx.id} tidak ada (audio.finisher dipanggil dengan th.fx.id)`);
}
for (const p of PALS) if (!palList.includes(p)) fail(`palet ${p} tidak terdaftar di larik pal fxlib.js`);
for (const p of palList) if (!PALS.includes(p)) fail(`larik pal fxlib menyebut palet ${p} yang tidak ada`);
// ---- 8. pasangan (sel tembak utama, sel finisher utama) tidak kembar ----
const PV = Object.values(SH.PRESETS), mode = (pi) => (PV[Math.round(pi)] || [0])[0];
const main = (rec) => { const a = {}; for (const e of rec) { if (mode(e[12]) === 4) continue; const n = sfx.atlas.names[e[18]] || '?'; a[n] = (a[n] || 0) + e[10] * e[10] * e[11]; } return Object.entries(a).sort((x, y) => y[1] - x[1])[0]; };
const V3 = () => new THREE.Vector3();
const R = { gun: new THREE.Matrix4(), muzzle: new THREE.Vector3(0, 0.088, -0.63), port: new THREE.Vector3(0.03, 0.09, -0.02), mag: new THREE.Vector3(0, 0.02, -0.08), top: new THREE.Vector3(0, 0.14, -0.05), mag0: V3(), c: new THREE.Vector3(0, 0, 1), kind: 'ar', ads: 0, scoped: false, a: new THREE.Vector3(0, 1, 0), b: new THREE.Vector3(1, 0, 0), ok: true, sp: 1, sz: 1, fw: 1, f0: 8, f1: 98, show: false, auto: false };
const W = sfx.world, emit0 = W.emit, pairs = {};
try {
  for (const [fid, { T }] of Object.entries(themes)) {
    const rf = [], rw = [];
    const L = { emit: (...a) => { rf.push(a); return 0; }, rand: () => Math.random(), sizeK: 1 };
    W.emit = (...a) => { rw.push(a); return 0; };
    T.fire(L, R, 2);
    const fireMain = main(rf.concat(rw)); rw.length = 0;
    const cam = G.camera.position, p = new THREE.Vector3(cam.x, 0, cam.z - 6), F = { cx: p.x, cz: p.z - 0.5, sx: 1, sz: 0, bx: 0, bz: -1, lod: 0 };
    T.finisher(p, F, 0);
    const finMain = main(rw);
    pairs[fid] = [fireMain ? fireMain[0] : '-', finMain ? finMain[0] : '-'];
  }
} finally { W.emit = emit0; }
const seen = {};
for (const [fid, pr] of Object.entries(pairs)) { const k = pr.join(' + '); if (seen[k]) fail(`pasangan (tembak, finisher) kembar: ${fid} = ${seen[k]} (${k})`); seen[k] = fid; }
info.pasangan = pairs;
// ---- 9. bundel ----
for (const d of dupe(S.BUNDLES.map((b) => b.id))) fail('id bundel kembar: ' + d);
for (const b of S.BUNDLES) if (!S.skinById(b.gun)) fail(`bundel ${b.id}: gun ${b.gun} tidak ada`);
info.bundel = { terdaftar: S.BUNDLES.length, tampil: S.bundles().length, menungguKostum: S.BUNDLES.filter((b) => !S.bundles().includes(b)).map((b) => b.id + '←' + b.char) };
return { pelanggaran: bad, jumlah: bad.length, info };
