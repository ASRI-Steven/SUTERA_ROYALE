// Atlas bentuk & palet untuk efek skin berbentuk (game/shapefx.js). Semua digambar di peramban (Canvas 2D), tanpa unduhan.
// Tekstur RGBA8 (halaman 1 2048×1024 berpengepak rak + halaman 2 2048×512 bertabel tetap `CELLS2`): R = jarak bertanda ke siluet (0,5 = tepi, > 0,5 di dalam) · G = detail (garis barb/urat: menggelapkan) ·
// B = koordinat ramp palet 0..1 · A = topeng emisi. Bentuk yang sama diwarnai ulang lewat baris palet (tPal: baris 2k =
// albedo, 2k+1 = emisi). Sel dibangun satu per satu (build / buildSome) supaya lobi tidak tersendat; penggambar yang gagal →
// cakram polos + satu peringatan.
// createFxAtlas() → { tex, tex2, pal, palRows, cell(nama) → indeks, rect(indeks, out4), pal(nama) → baris, buildSome(ms), buildAll(), ready }
// Halaman 2 (Skin v2 M4, rancangan 2026-11-30 §2): u0 sel halaman 2 dikirim ke shader sebagai u0 + 2 (shapefx.js memilih tAtlas2).
import * as THREE from 'three';

const AW = 2048, AH = 1024, A2W = 2048, A2H = 512, SPREAD = 12, PAL_W = 64;
// bangun bertahap: BAND = px per langkah edt/tulis (±0,3 ms); sel ≥ BIG px hanya dimulai di awal irisan buildSome
const BAND = 32768, BIG = 256 * 256;
// nama: [lebar, tinggi] sel. Kartu berdiri: pangkal di bawah sel, ujung di atas.
const CELLS = {
  bulu_merak: [256, 512], bulu_kecil: [128, 256], mata_merak: [256, 256], serat: [64, 256], cincin: [256, 256], garis: [64, 256], kilau4: [128, 128], pilar: [64, 256],
  // M2 (10 tema lain)
  bulu_elang: [128, 256], lidah_api: [128, 256], cabang: [128, 256], serpih_es: [128, 256], kristal: [128, 256], sulur: [128, 256], kilat: [128, 256],
  benang: [64, 256], pamor: [64, 256], retak: [256, 256], segi6: [256, 256], embun: [256, 256], kisi: [256, 256], bingkai: [256, 256], cincin2: [256, 256],
  tetes: [128, 128], asap: [128, 128], serpih: [128, 128], chevron: [128, 128], pelat: [128, 128], salju: [128, 128], glif: [128, 128], bintang8: [128, 128],
  ketupat: [128, 128], kelopak: [128, 128], mendak: [128, 128], segitiga: [128, 128], prisma: [128, 128], kerang: [128, 128], gelembung: [128, 128], butir: [128, 128],
  awan: [256, 256], ombak: [256, 128], // awan: gumpal kumulus persegi (M2s; dulu 256×128 berdasar lebar → gugus pipih)
  // M3a: Kayon (daun kerawang, gunungan = siluet pahlawan) · Maung (cakar tiga sabetan, jumbai bulu)
  tatah: [128, 256], gunungan: [256, 512], cakar: [256, 256], jumbai: [64, 256],
  // M3b: Komodo (gugus 3 sisik manik, dampak lite) · Angklung (daun bambu, batang bambu berbuku) · Terumbu (ikan, manta =
  // siluet pahlawan; KEPALA DI ATAS sel: kartu mode 7 `helix`/`orbit` membuat ujung atas memimpin gerak)
  sisik: [128, 128], daun_bambu: [128, 256], batang_bambu: [64, 256], ikan: [128, 256], manta: [256, 256],
};
// halaman 2: nama: [x, y, lebar, tinggi] ditulis tangan (tanpa pengepak) supaya sel lama tidak bergeser saat sel baru ditambah.
// x 1024–2048 dicadangkan untuk M5. Nama tidak boleh kembar dengan CELLS.
const CELLS2 = {
  phinisi: [0, 0, 384, 384], tali: [0, 384, 128, 128], layar: [896, 0, 128, 256], // M4 Phinisi (siluet pahlawan, tali, satu layar)
  anyam: [256, 384, 128, 128], // M4 Rotan (dampak lite)
  bulu_surai: [384, 0, 256, 512], cendrawasih: [640, 0, 256, 256], // M4 Cendrawasih (surai melengkung ke KANAN sel; burung = siluet pahlawan, KEPALA DI ATAS)
  piring: [640, 256, 256, 256], // M4 Tari Piring (piring porselen tampak depan: pita kobalt bersulur, medali, bibir emas)
  api_biru: [896, 256, 128, 256], belerang: [128, 384, 128, 128], // M4 Api Biru (tiga lidah tipis; gugus kristal belerang, pangkal di tengah-bawah)
  celup: [1664, 0, 128, 128], // M5 Sasirangan (dampak lite v2: percik celup bertepi gerigi, tiga pita zigzag)
  gebyok: [1024, 0, 256, 256], ukir: [1280, 256, 128, 256], serutan: [1536, 256, 128, 128], // M5 Jepara (gerbang berlubang pintu = siluet pahlawan; daun ukir berulir; serutan kayu)
  renda: [1024, 256, 256, 256], filigri: [1408, 256, 128, 256], // M5 Perak (bunga renda enam lobus berlubang = siluet pahlawan; sulur kawat S berbutir)
  layang: [1280, 0, 256, 256], ekor: [1536, 0, 64, 256], // M5 Layang (layangan KEPALA DI ATAS = siluet pahlawan; pita ekor, sambungan di ATAS)
  lawang: [1536, 384, 128, 128], // M5 Rempah (dampak lite v2: bunga lawang delapan kelopak perahu berbiji, bukan sinar bintang8)
};
// palet: [ramp albedo, ramp emisi] (hex, merata 0..1)
const PALETTES = {
  // inti mata nila → biru → toska → emas → perunggu zaitun → hijau barb gelap → hijau barb terang
  merak: [['#050b2e', '#123c9c', '#0d8f86', '#b98a24', '#7c8a2a', '#1f4d1c', '#2a7a3c', '#176a58', '#3c8a34'], ['#0a1c66', '#2a6bff', '#19c9a8', '#a87c20', '#2a3408', '#04200c', '#083a1c', '#0a4a40', '#083a1c']],
  emas: [['#fff4c8', '#ffd56a', '#e2a93b', '#a8721c'], ['#fff1c0', '#ffc64a', '#d08a1a', '#5a3000']],
  // M2. Koordinat ramp 0 = paling terang/inti, 1 = paling gelap/pangkal (kecuali spektrum: pelangi).
  garuda: [['#fff6d0', '#ffd56a', '#e2a93b', '#b3761c', '#7a1616'], ['#fff1c0', '#ffc64a', '#b8741a', '#4a2400', '#3a0606']],
  magma: [['#fff3b0', '#ffb030', '#ff4a08', '#8a1404', '#1a0d0a', '#0a0808'], ['#fff0a0', '#ffa020', '#ff3a00', '#6a0c00', '#120300', '#000000']],
  abu: [['#8a847c', '#5e5852', '#3a3632', '#26221f'], ['#1a0a04', '#0a0402', '#000000', '#000000']],
  plasma: [['#f2feff', '#8feaff', '#1fb8ff', '#0a5a9a', '#e8ecf0'], ['#b8f4ff', '#28c0ff', '#0c84e8', '#063a70', '#182028']],
  es: [['#ffffff', '#d8f4ff', '#8fd8ff', '#4aa8e0', '#2a6aa8'], ['#e8f8ff', '#9fe0ff', '#3a9ae0', '#124a80', '#061830']],
  neon: [['#f6e4ff', '#d07cff', '#a23dff', '#5a14b0', '#22e6ff'], ['#d8a0ff', '#9a38ff', '#6a14e8', '#3a0890', '#18b8e0']],
  songket: [['#fff1c0', '#f2c25a', '#d8962a', '#9a1830', '#5a0c1c'], ['#fff1c0', '#f2a83a', '#a86a10', '#3a0610', '#200408']],
  keris: [['#eafff8', '#7fe8d0', '#2fd3b0', '#157a68', '#d6a446', '#20242a'], ['#d8fff4', '#4fe0c0', '#13b894', '#0a4a40', '#8a6420', '#000000']],
  petir: [['#ffffff', '#e0dcff', '#9d90ff', '#5a48e0', '#4a4a6e', '#2c2c44'], ['#ffffff', '#d8d0ff', '#8f80ff', '#4030c0', '#0c0c1c', '#000000']],
  holoC: [['#58e4ff', '#20c4f8', '#18a8e0'], ['#40d8ff', '#18b4f0', '#1090d0']],
  holoM: [['#ff6ad8', '#f040c0', '#d030a0'], ['#ff5ad0', '#e030b0', '#b82090']],
  holoY: [['#ffe040', '#f8c820', '#e0a818'], ['#ffd840', '#f0b818', '#c89010']],
  spektrum: [['#ff5a7a', '#ffb040', '#f8f060', '#50e890', '#40c8ff', '#8a70ff', '#ff6ad2'], ['#ff4a6a', '#ffa030', '#f0e850', '#40e080', '#30b8ff', '#7a60ff', '#ff5ac8']],
  mutiara: [['#ffffff', '#fde8f0', '#f7c6d8', '#bff0ec', '#d9b0e8', '#e8a890'], ['#fff8fc', '#f8d0e0', '#c890a8', '#70b0a8', '#806090', '#604030']],
  laut: [['#ffffff', '#d8fbf6', '#7fe0d8', '#2aa8c0', '#106a98', '#0a3a66'], ['#f0fffc', '#8ff0e6', '#2fc0c8', '#0a6a90', '#04304a', '#02182a']], // ombak Mutiara Laut: buih → toska → biru laut
  // M2s: dampak bertema 7 skin langka (warna skinnya: game/skins.js th.color/color2)
  senja: [['#fff4d8', '#ffc070', '#ff8c1a', '#c04a8a', '#7b3fe0'], ['#fff0c0', '#ffb050', '#ff7a20', '#b03a90', '#5a2ac0']],
  naga: [['#ffe8b0', '#f0b84a', '#e0322a', '#8a1410', '#3a0808'], ['#ffe0a0', '#f0a030', '#e02a1a', '#6a0c08', '#200404']],
  mendung: [['#ffffff', '#d6ebff', '#8ab8f0', '#4f86e0', '#1d3f8a'], ['#f0f8ff', '#b8d8ff', '#6a9ef0', '#3a6ad0', '#142e70']],
  kawung: [['#fbf0d0', '#ead7a8', '#d39a4a', '#8a5a2a', '#3a2412'], ['#fff0c8', '#f0c878', '#d0903a', '#6a4018', '#201008']],
  wayang: [['#fff0b8', '#d9a640', '#a3261b', '#1f8a7a', '#2a1a10'], ['#ffe8a0', '#e0a030', '#b02a1a', '#20a090', '#100804']],
  ondel: [['#fff6d0', '#f2c230', '#e8323a', '#9a1418', '#3a0a0c'], ['#fff0b0', '#f2b020', '#e82a30', '#7a1014', '#200406']],
  marmer: [['#ffffff', '#f4f1ec', '#e9b44a', '#b07a20', '#7d7a76'], ['#fff8e8', '#fff0d0', '#f0b840', '#a06a18', '#303030']],
  // M3a. kayon: emas sungging → ambar → kulit hitam; emisi = cahaya blencong ambar. maung: putih → krem → jingga → hitam loreng
  kayon: [['#fff0c0', '#e0a83a', '#b8741e', '#3a2414', '#0d0a08'], ['#fff2c8', '#ffc45a', '#ff9a2a', '#7a3a0a', '#1a0a02']],
  maung: [['#fff8ec', '#f4d6a6', '#ec8a2a', '#c45a12', '#141008'], ['#fff6e6', '#ffd08a', '#ff8a2a', '#b8460a', '#100400']],
  // M3b. komodo: krem → zaitun → abu gelap; emisi rendah (cap dampak lite aditif: emisi nol = tak terlihat, jadi redup, tidak menyala)
  komodo: [['#efe8c8', '#c9c49a', '#9a9c74', '#6a6c52', '#383a2c'], ['#8c8668', '#6c6a52', '#4a4a38', '#26261c', '#0e0e0a']],
  // angklung: kuning bambu terang → kuning-hijau → hijau daun → hijau tua → cokelat rotan; emisi = kuning hangat (busur bunyi)
  angklung: [['#f6eaa8', '#dcc456', '#a8b44a', '#6a922e', '#3a6420', '#7a5228'], ['#fff4c0', '#ffd860', '#d8e070', '#6a9a30', '#20400c', '#3a2410']],
  // terumbu: buih → aqua → toska → kuning keemasan (ikan) → koral → biru laut → nila (punggung manta)
  terumbu: [['#f4fffb', '#8ff3e8', '#19c9c0', '#ffc85a', '#ff8a6a', '#1c5f78', '#0a2a3a'], ['#e8fffa', '#7ff0e6', '#19c9c0', '#ffb84a', '#ff7a5a', '#0e5a6a', '#041820']],
  // M4. rotan: krem → madu → cokelat rotan; emisi sedang (cap dampak lite aditif terbaca, lebih terang dari komodo)
  rotan: [['#fff0c8', '#e6c88a', '#c89a52', '#8a5a2a', '#4a2c14'], ['#ffe8b0', '#e0b060', '#a87830', '#4a2a10', '#1a0c04']],
  // phinisi: kanvas krem → tali rami → jati → jati gelap → kuningan (koordinat 1,0)
  phinisi: [['#fff8e6', '#ecdcb4', '#c9a268', '#8a5a2c', '#3e2412', '#d8a83a'], ['#fff4d8', '#e8d0a0', '#a87838', '#4a2a10', '#1a0c04', '#b8842a']],
  // cendrawasih: putih (ujung surai) → krem → kuning emas → jingga (pangkal surai) → marun (badan) → zamrud (kerongkongan)
  // ijen: putih-sian (pangkal lidah) → sian → biru → biru tua → nila (ujung). belerang: krem → kuning → kuning tua → cokelat
  ijen: [['#f2feff', '#9fe8ff', '#2a7bff', '#1a3fd0', '#0c1466'], ['#e8fbff', '#7fd8ff', '#1a5cff', '#1030b0', '#060a40']],
  belerang: [['#fffbe0', '#f6e04a', '#e0b81e', '#a8801a', '#5a4a1e'], ['#fff4b0', '#e8c830', '#a88410', '#4a3808', '#1a1404']],
  // piring: putih glasir → putih kebiruan → biru pucat → kobalt → kobalt tua → emas (bibir, B 1,0)
  piring: [['#ffffff', '#eef2fb', '#9fb4ee', '#1f3fb0', '#0c1c66', '#d8a83a'], ['#f4f6ff', '#c8d4f4', '#4a6ad8', '#142a80', '#060e33', '#c8922a']],
  cendrawasih: [['#ffffff', '#fff3c0', '#ffd24a', '#f29a1e', '#7a1c2a', '#0f8a5a'], ['#fffbe8', '#ffe890', '#ffb830', '#a85a0a', '#2a0608', '#0ac880']],
  // M5 (rancangan 2026-12-01 §3.2). sasirangan: putih kain → kuning → magenta → ungu → hijau → nila (blok datar: B tepat k/5)
  // jepara: serutan pucat → madu → jati → jati tua → gelap → celah ukir. lilin: kilap lilin (cincin & kilau Jepara, palet aksen)
  jepara: [['#f3dcae', '#d2a25c', '#a06a30', '#6e4120', '#3d2311', '#1c0f07'], ['#ffe2a8', '#d89a44', '#8a5420', '#3a1e0a', '#160a03', '#000000']],
  lilin: [['#fff6d8', '#ffd98a', '#e8a63c', '#a8661a'], ['#fff0c0', '#ffc85a', '#d0841a', '#5a2c00']],
  sasirangan: [['#fff4e0', '#ffd23a', '#e8328a', '#8a1c8a', '#1f8a5a', '#12305a'], ['#fff0c8', '#ffc420', '#e02a80', '#7a1480', '#189a5a', '#0a2048']],
  // perak: kawat terang → abu → hitam oksidasi. kilap: kilau dingin Perak (palet aksen)
  perak: [['#ffffff', '#dfe6ee', '#a9b4c2', '#5e6875', '#23272e', '#0b0d10'], ['#f4f9ff', '#c4d4e8', '#7e90a8', '#2c3644', '#0a0d12', '#000000']],
  kilap: [['#ffffff', '#e6f1ff', '#a8c8f0', '#5a7fb8'], ['#ffffff', '#d8eaff', '#8fb8f0', '#2c4c88']],
  // layang: putih, kuning, merah, biru, nila, bambu (blok datar: B tepat k/5). pita: ekor & kilas Layang (palet aksen)
  layang: [['#ffffff', '#ffd23a', '#e8372c', '#1f5fd0', '#152a66', '#c8a25a'], ['#fff8e0', '#ffc420', '#e02a20', '#1848b0', '#0a1438', '#8a6a2a']],
  pita: [['#fff3b0', '#ffc83a', '#ff7a1e', '#e0322a'], ['#fff0a0', '#ffb820', '#ff6a10', '#c02018']],
  rempah: [['#ffe9a8', '#f2b33a', '#d9682a', '#a3261b', '#5a2c14', '#24120a'], ['#ffe090', '#f0a020', '#d0501a', '#8a180e', '#2a1206', '#0a0402']], // kunyit → jingga → fuli → pala → cengkeh
};

// ---------- jarak Euclid kuadrat (Felzenszwalb & Huttenlocher), per baris lalu per kolom ----------
function edt1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s;
    do { const p = v[k]; s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + f[p]; }
}
// edt dipecah: E = edtInit(mask, w, h, inside) → E.g = Float32Array jarak (px) ke piksel terdekat yang (inside ? di luar : di
// dalam) siluet, setelah edtCols(E, 0, w) lalu edtRows(E, 0, h). Rentang kolom/baris boleh dicicil (bangun bertahap); hasil sama.
function edtInit(mask, w, h, inside) {
  const g = new Float32Array(w * h), n = Math.max(w, h);
  for (let i = 0; i < w * h; i++) g[i] = (mask[i] ? inside : !inside) ? 1e20 : 0;
  return { g, w, h, f: new Float32Array(n), d: new Float32Array(n), v: new Int32Array(n), z: new Float32Array(n + 1) };
}
function edtCols({ g, w, h, f, d, v, z }, x0, x1) {
  for (let x = x0; x < x1; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
}
function edtRows({ g, w, f, d, v, z }, y0, y1) {
  for (let y = y0; y < y1; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); }
}
function maskOf(S, n) { const mask = new Uint8Array(n); for (let p = 0; p < n; p++) mask[p] = S[p * 4 + 3] >= 128 ? 1 : 0; return mask; }
// tulis baris y0..y1 sel ke data atlas: R = jarak bertanda (dengan koreksi sub-piksel dari cakupan anti-alias), G/B/A dari kanvas
function put({ D, RW, x, y, w, S, G, B, A, mask, din, dout }, y0, y1) {
  for (let yy = y0; yy < y1; yy++) for (let xx = 0; xx < w; xx++) {
    const p = yy * w + xx, o = ((y + yy) * RW + x + xx) * 4;
    const cov = S[p * 4 + 3] / 255, sd = (mask[p] ? din[p] - 0.5 : -(dout[p] - 0.5)) + (cov - 0.5) * (din[p] <= 1 && dout[p] <= 1 ? 1 : 0);
    D[o] = Math.max(0, Math.min(255, Math.round((0.5 + sd / (2 * SPREAD)) * 255)));
    D[o + 1] = G[p * 4]; D[o + 2] = B[p * 4]; D[o + 3] = A[p * 4];
  }
}

// ---------- penggambar ----------
// tiap penggambar menerima K = { s, g, b, a } (konteks 2D: siluet, detail, ramp, emisi), lebar w, tinggi h (px sel).
// Kanvas s: putih = di dalam siluet. g: mulai putih (tanpa penggelapan). b: abu = koordinat ramp. a: mulai hitam (tanpa emisi).
const gray = (v) => { const c = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${c},${c},${c})`; };
let SEED = 1;
const rnd = () => { SEED = (SEED * 1664525 + 1013904223) >>> 0; return SEED / 4294967296; };
const fillAll = (ctx, v, w, h) => { ctx.fillStyle = gray(v); ctx.fillRect(0, 0, w, h); };
const vgrad = (ctx, w, h, stops) => { const g = ctx.createLinearGradient(0, 0, 0, h); for (const [t, v] of stops) g.addColorStop(t, gray(v)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }; // atas → bawah
const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
const cut = (ctx, fn, lw) => { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = '#000'; ctx.fillStyle = '#000'; ctx.lineWidth = lw; fn(); ctx.restore(); };
// mata bulu merak di (cx, cy), setengah-sumbu (rx, ry): cincin perunggu → emas → toska → biru → inti nila berbentuk ginjal
function peacockEye(K, cx, cy, rx, ry, emis = 1) {
  const ring = (ctx, kx, ky, dy, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx, cy + dy * ry, rx * kx, ry * ky, 0, 0, Math.PI * 2); ctx.fill(); };
  for (const [kx, ky, dy, b, e] of [[1, 1, 0, 0.6, 0.0], [0.86, 0.88, 0.02, 0.44, 0.35], [0.7, 0.72, 0.05, 0.3, 0.9], [0.52, 0.5, 0.1, 0.16, 1.0]]) {
    ring(K.b, kx, ky, dy, gray(b)); ring(K.a, kx, ky, dy, gray(e * emis));
  }
  // inti nila: ginjal (elips dengan lekuk di bawah)
  for (const ctx of [K.b, K.a]) {
    ctx.fillStyle = ctx === K.b ? gray(0.02) : gray(0.55 * emis);
    ctx.beginPath(); ctx.ellipse(cx, cy + 0.12 * ry, rx * 0.34, ry * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ctx === K.b ? gray(0.16) : gray(1.0 * emis);
    ctx.beginPath(); ctx.ellipse(cx, cy + 0.42 * ry, rx * 0.2, ry * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  }
  // garis halus memancar di cincin (detail)
  K.g.strokeStyle = gray(0.55); K.g.lineWidth = Math.max(1, rx * 0.02);
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; K.g.beginPath(); K.g.moveTo(cx + Math.cos(a) * rx * 0.55, cy + Math.sin(a) * ry * 0.55); K.g.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); K.g.stroke(); }
}
// barb: goresan melengkung dari tangkai (x0, y0) ke luar-atas; digambar di siluet + ramp (hijau) + detail
function barb(K, x0, y0, dx, dy, lw, bcol, curl = 0.35) {
  const x1 = x0 + dx, y1 = y0 + dy, mx = x0 + dx * 0.55, my = y0 + dy * (0.5 - curl);
  for (const [ctx, col, k] of [[K.s, '#fff', 1], [K.b, gray(bcol), 1.9], [K.g, gray(0.62 + 0.3 * rnd()), 0.55]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
  }
}
const DRAW = {
  // bulu merak panjang: tangkai tipis berbarb jarang di bawah, bendera berbarb rapat mengelilingi mata di atas
  bulu_merak(K, w, h) {
    SEED = 7;
    const cx = w / 2, m = SPREAD + 2, top = m, bot = h - m, H = bot - top;
    const ey = top + H * 0.2, erx = w * 0.225, ery = H * 0.128, lim = w / 2 - m - 2; // pusat & ukuran mata
    K.b.fillStyle = gray(0.78); K.b.fillRect(0, 0, w, h);
    // barb: dari tangkai, makin ke atas makin panjang & rapat; di sekitar mata memancar keluar
    const N = 74;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), y0 = bot - H * (0.1 + 0.83 * Math.pow(u, 0.86)), near = Math.max(0, 1 - Math.abs(y0 - ey) / (H * 0.3));
      const len = Math.min(lim, w * (0.1 + 0.19 * Math.pow(u, 0.7) + 0.13 * near) * (0.86 + 0.28 * rnd()));
      for (const sgn of [-1, 1]) {
        if (u < 0.3 && rnd() < 0.42) continue; // bagian bawah: barb jarang (renggang seperti bulu ekor asli)
        barb(K, cx, y0, sgn * len, -Math.min(len * (0.6 + 0.75 * u), y0 - top), 1.7 + 1.5 * u, 0.66 + 0.34 * rnd());
      }
    }
    // pucuk: beberapa barb memancar ke atas
    for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + (i - 6) * 0.19, L = Math.min(ey - ery * 0.5 - top, H * (0.12 + 0.04 * rnd())) ; barb(K, cx, ey - ery * 0.5, Math.cos(a) * L * 1.1, Math.sin(a) * L, 2.8, 0.68 + 0.3 * rnd(), 0.1); }
    // tangkai
    for (const [ctx, col, lw] of [[K.s, '#fff', 4.2], [K.b, gray(0.62), 3], [K.g, gray(0.85), 2]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, bot); ctx.lineTo(cx, ey); ctx.stroke(); }
    // mata (padat di siluet)
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.ellipse(cx, ey, erx * 1.04, ery * 1.04, 0, 0, Math.PI * 2); K.s.fill();
    peacockEye(K, cx, ey, erx, ery);
  },
  // bulu kecil: bendera daun utuh bertakik + mata kecil di ujung
  bulu_kecil(K, w, h) {
    SEED = 11;
    const cx = w / 2, m = SPREAD + 2, top = m, bot = h - m, H = bot - top, hw = w * 0.3;
    const vane = (ctx) => { ctx.beginPath(); ctx.moveTo(cx, bot - H * 0.2); ctx.bezierCurveTo(cx - hw * 1.25, bot - H * 0.45, cx - hw * 1.1, top + H * 0.12, cx, top); ctx.bezierCurveTo(cx + hw * 1.1, top + H * 0.12, cx + hw * 1.25, bot - H * 0.45, cx, bot - H * 0.2); ctx.closePath(); };
    K.b.fillStyle = gray(0.8); K.b.fillRect(0, 0, w, h);
    K.s.fillStyle = '#fff'; vane(K.s); K.s.fill();
    // takik: irisan tipis membuang sebagian bendera
    K.s.globalCompositeOperation = 'destination-out'; K.s.strokeStyle = '#000'; K.s.lineWidth = 2.6;
    for (const [u, sgn] of [[0.38, -1], [0.55, 1], [0.7, -1]]) { const y = bot - H * u; K.s.beginPath(); K.s.moveTo(cx + sgn * hw * 1.3, y - H * 0.1); K.s.lineTo(cx + sgn * hw * 0.25, y); K.s.stroke(); }
    K.s.globalCompositeOperation = 'source-over';
    K.g.strokeStyle = gray(0.6); K.g.lineWidth = 1.4;
    for (let i = 0; i < 34; i++) { const y = bot - H * (0.2 + 0.74 * i / 33); for (const sgn of [-1, 1]) { K.g.beginPath(); K.g.moveTo(cx, y); K.g.lineTo(cx + sgn * hw * 1.3, y - H * 0.11); K.g.stroke(); } }
    K.b.strokeStyle = gray(0.95); K.b.lineWidth = 5; for (let i = 0; i < 9; i++) { const y = bot - H * (0.24 + 0.07 * i); K.b.beginPath(); K.b.moveTo(cx - hw * 1.3, y - H * 0.1); K.b.lineTo(cx, y); K.b.lineTo(cx + hw * 1.3, y - H * 0.1); K.b.stroke(); }
    for (const [ctx, col, lw] of [[K.s, '#fff', 3.4], [K.b, gray(0.62), 2.4]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, bot); ctx.lineTo(cx, top + H * 0.2); ctx.stroke(); }
    peacockEye(K, cx, top + H * 0.26, hw * 0.62, H * 0.13, 0.8);
  },
  // mata merak lepas (cap / kilas): mata + rumbai pendek memancar
  mata_merak(K, w, h) {
    SEED = 23;
    const cx = w / 2, cy = h / 2, r = w / 2 - SPREAD - 2;
    K.b.fillStyle = gray(0.8); K.b.fillRect(0, 0, w, h);
    for (let i = 0; i < 56; i++) { const a = i / 56 * Math.PI * 2 + rnd() * 0.05, r0 = r * 0.5, L = r * (0.34 + 0.16 * rnd()); barb(K, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, Math.cos(a) * L, Math.sin(a) * L, 3.2, 0.74 + 0.24 * rnd(), 0.0); }
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.arc(cx, cy, r * 0.62, 0, Math.PI * 2); K.s.fill();
    K.a.strokeStyle = gray(0.35); K.a.lineWidth = r * 0.3; K.a.beginPath(); K.a.arc(cx, cy, r * 0.76, 0, Math.PI * 2); K.a.stroke();
    peacockEye(K, cx, cy, r * 0.6, r * 0.6);
  },
  // serat: tiga helai barb tipis melengkung (jejak pelacak)
  serat(K, w, h) {
    SEED = 31;
    const m = SPREAD + 2;
    K.b.fillStyle = gray(0.86); K.b.fillRect(0, 0, w, h); K.a.fillStyle = gray(0.5); K.a.fillRect(0, 0, w, h);
    for (const [x, c] of [[w * 0.36, -5], [w * 0.5, 4], [w * 0.64, -3]]) { K.s.strokeStyle = '#fff'; K.s.lineWidth = 2.6; K.s.lineCap = 'round'; K.s.beginPath(); K.s.moveTo(w / 2, h - m); K.s.quadraticCurveTo(x + c, h * 0.5, x, m + rnd() * h * 0.12); K.s.stroke(); }
  },
  cincin(K, w, h) {
    const r = w / 2 - SPREAD - 6;
    K.s.strokeStyle = '#fff'; K.s.lineWidth = r * 0.16; K.s.beginPath(); K.s.arc(w / 2, h / 2, r * 0.9, 0, Math.PI * 2); K.s.stroke();
    K.b.fillStyle = gray(0.3); K.b.fillRect(0, 0, w, h); K.a.fillStyle = '#fff'; K.a.fillRect(0, 0, w, h);
  },
  // garis: goresan meruncing di kedua ujung
  garis(K, w, h) {
    const m = SPREAD + 2, cx = w / 2;
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.moveTo(cx, h - m); K.s.quadraticCurveTo(cx - w * 0.16, h * 0.5, cx, m); K.s.quadraticCurveTo(cx + w * 0.16, h * 0.5, cx, h - m); K.s.fill();
    K.b.fillStyle = gray(0.15); K.b.fillRect(0, 0, w, h); K.a.fillStyle = '#fff'; K.a.fillRect(0, 0, w, h);
  },
  // kilau bersudut empat
  kilau4(K, w, h) {
    const cx = w / 2, cy = h / 2, r = w / 2 - SPREAD - 2, q = r * 0.16;
    K.s.fillStyle = '#fff'; K.s.beginPath();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; K.s.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); K.s.lineTo(cx + Math.cos(a + Math.PI / 4) * q, cy + Math.sin(a + Math.PI / 4) * q); }
    K.s.closePath(); K.s.fill();
    const gr = K.b.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, gray(0)); gr.addColorStop(1, gray(0.7)); K.b.fillStyle = gr; K.b.fillRect(0, 0, w, h);
    K.a.fillStyle = '#fff'; K.a.fillRect(0, 0, w, h);
  },
  // pilar cahaya lembut (tiang): pita tegak, inti terang
  pilar(K, w, h) {
    const m = SPREAD + 2;
    K.s.fillStyle = '#fff'; K.s.fillRect(w * 0.3, m, w * 0.4, h - 2 * m);
    const gr = K.a.createLinearGradient(0, 0, w, 0); gr.addColorStop(0.3, gray(0)); gr.addColorStop(0.5, gray(1)); gr.addColorStop(0.7, gray(0)); K.a.fillStyle = gr; K.a.fillRect(0, 0, w, h);
    const gv = K.a.createLinearGradient(0, 0, 0, h); gv.addColorStop(0, 'rgba(0,0,0,1)'); gv.addColorStop(0.35, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(0,0,0,0)'); K.a.fillStyle = gv; K.a.fillRect(0, 0, w, h);
    K.b.fillStyle = gray(0.3); K.b.fillRect(0, 0, w, h);
  },
  // ================= M2 =================
  // bulu elang emas: bendera runcing bertakik, tangkai terang, pangkal merah tua
  bulu_elang(K, w, h) {
    const cx = w / 2, m = SPREAD + 2, top = m, bot = h - m, H = bot - top, hw = w / 2 - m - 3;
    vgrad(K.b, w, h, [[0, 0.02], [0.5, 0.42], [0.82, 0.72], [1, 1]]);
    vgrad(K.a, w, h, [[0, 0.75], [0.5, 0.3], [1, 0.1]]);
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.moveTo(cx + 2, top);
    K.s.bezierCurveTo(cx + hw * 0.75, top + H * 0.16, cx + hw * 1.05, top + H * 0.5, cx + hw * 0.5, bot - H * 0.2); K.s.lineTo(cx, bot - H * 0.13);
    K.s.lineTo(cx - hw * 0.42, bot - H * 0.22); K.s.bezierCurveTo(cx - hw * 0.95, top + H * 0.5, cx - hw * 0.6, top + H * 0.14, cx + 2, top); K.s.fill();
    cut(K.s, () => { for (const [u, sg] of [[0.34, 1], [0.5, -1], [0.62, 1], [0.76, -1]]) { const y = bot - H * u; K.s.beginPath(); K.s.moveTo(cx + sg * hw * 1.2, y - H * 0.12); K.s.lineTo(cx + sg * hw * 0.2, y); K.s.stroke(); } }, 3.2);
    K.g.strokeStyle = gray(0.55); K.g.lineWidth = 1.5;
    for (let i = 0; i < 30; i++) { const y = bot - H * (0.14 + 0.82 * i / 29); for (const sg of [-1, 1]) { K.g.beginPath(); K.g.moveTo(cx, y); K.g.lineTo(cx + sg * hw * 1.2, y - H * 0.13); K.g.stroke(); } }
    for (const [ctx, col, lw] of [[K.s, '#fff', 4], [K.b, gray(0.05), 3], [K.a, gray(1), 3], [K.g, '#fff', 3]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, bot); ctx.quadraticCurveTo(cx - 1, top + H * 0.5, cx + 2, top + H * 0.06); ctx.stroke(); }
  },
  // lidah api: tetes meliuk berujung runcing + lidah kecil di samping; inti kuning-putih, tepi merah
  lidah_api(K, w, h) {
    const cx = w / 2, m = SPREAD + 2, top = m, bot = h - m, H = bot - top, hw = w / 2 - m - 2;
    const tongue = (ctx, k) => { const x = (v) => cx + v * hw * k, y = (u) => bot - H * 0.05 - H * 0.95 * u * (0.25 + 0.75 * k);
      ctx.beginPath(); ctx.moveTo(x(-0.7), y(0.1)); ctx.bezierCurveTo(x(-1.05), y(0.42), x(-0.05), y(0.6), x(0.38), y(1)); ctx.bezierCurveTo(x(0.2), y(0.7), x(1.1), y(0.48), x(0.7), y(0.1)); ctx.quadraticCurveTo(x(0), y(-0.04), x(-0.7), y(0.1)); ctx.fill(); };
    fillAll(K.b, 0.52, w, h); fillAll(K.a, 1, w, h);
    K.s.fillStyle = '#fff'; tongue(K.s, 1);
    K.s.beginPath(); K.s.moveTo(cx - hw * 0.72, bot - H * 0.28); K.s.quadraticCurveTo(cx - hw * 1.15, bot - H * 0.55, cx - hw * 0.62, bot - H * 0.74); K.s.quadraticCurveTo(cx - hw * 0.6, bot - H * 0.5, cx - hw * 0.2, bot - H * 0.3); K.s.fill();
    K.b.fillStyle = gray(0.36); tongue(K.b, 0.8); K.b.fillStyle = gray(0.2); tongue(K.b, 0.58); K.b.fillStyle = gray(0.03); tongue(K.b, 0.34);
  },
  // tetes lava: kepala bulat di bawah (depan), ekor runcing di atas
  tetes(K, w, h) {
    const cx = w / 2, m = SPREAD + 2, r = w * 0.2, cy = h - m - r - 2;
    fillAll(K.b, 0.34, w, h); fillAll(K.a, 1, w, h);
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.moveTo(cx, m); K.s.bezierCurveTo(cx + r * 0.3, cy - r * 1.6, cx + r * 1.25, cy - r * 0.6, cx + r, cy); K.s.arc(cx, cy, r, 0, Math.PI); K.s.bezierCurveTo(cx - r * 1.25, cy - r * 0.6, cx - r * 0.3, cy - r * 1.6, cx, m); K.s.fill();
    const g = K.b.createRadialGradient(cx - r * 0.2, cy, 0, cx, cy, r * 1.3); g.addColorStop(0, gray(0.02)); g.addColorStop(1, gray(0.36)); K.b.fillStyle = g; K.b.fillRect(0, 0, w, h);
  },
  // retak: retakan bercabang memancar dari pusat (cap tanah / dampak)
  retak(K, w, h) {
    SEED = 41;
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 4;
    const g = K.b.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, gray(0.05)); g.addColorStop(0.5, gray(0.3)); g.addColorStop(1, gray(0.46)); K.b.fillStyle = g; K.b.fillRect(0, 0, w, h);
    const ga = K.a.createRadialGradient(cx, cy, 0, cx, cy, R); ga.addColorStop(0, gray(1)); ga.addColorStop(1, gray(0.55)); K.a.fillStyle = ga; K.a.fillRect(0, 0, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineCap = 'round'; K.s.lineJoin = 'round';
    const crack = (x, y, a, len, lw, d) => {
      let px = x, py = y;
      for (let i = 0; i < 4; i++) {
        const na = a + (rnd() - 0.5) * 0.9, l = len * (0.2 + 0.1 * rnd()), nx = px + Math.cos(na) * l, ny = py + Math.sin(na) * l;
        if (Math.hypot(nx - cx, ny - cy) > R) break;
        K.s.lineWidth = Math.max(2.4, lw * (1 - i * 0.2)); K.s.beginPath(); K.s.moveTo(px, py); K.s.lineTo(nx, ny); K.s.stroke();
        if (d > 0 && rnd() < 0.6) crack(nx, ny, na + (rnd() < 0.5 ? 1 : -1) * (0.5 + 0.5 * rnd()), len * 0.55, lw * 0.62, d - 1);
        px = nx; py = ny;
      }
    };
    for (let i = 0; i < 7; i++) crack(cx, cy, i / 7 * Math.PI * 2 + rnd() * 0.5, R * 1.25, 11, 2);
    K.s.fillStyle = '#fff'; K.s.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = R * (0.1 + 0.07 * rnd()); K.s.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } K.s.fill();
  },
  // asap: gumpalan bulat-bulat (potong, tanpa emisi)
  asap(K, w, h) {
    SEED = 43;
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 2;
    vgrad(K.b, w, h, [[0, 0.1], [1, 0.95]]);
    K.s.fillStyle = '#fff';
    for (const [x, y, r] of [[0, 0.1, 0.52], [-0.42, 0.2, 0.36], [0.44, 0.16, 0.38], [-0.2, -0.3, 0.4], [0.24, -0.34, 0.36], [0, 0.42, 0.34]]) { K.s.beginPath(); K.s.arc(cx + x * R, cy + y * R, r * R, 0, Math.PI * 2); K.s.fill(); }
    for (let i = 0; i < 26; i++) { K.g.fillStyle = gray(0.62 + 0.3 * rnd()); K.g.beginPath(); K.g.arc(cx + (rnd() - 0.5) * R * 1.7, cy + (rnd() - 0.5) * R * 1.7, R * (0.08 + 0.12 * rnd()), 0, Math.PI * 2); K.g.fill(); }
  },
  // serpih obsidian: pecahan bersudut dengan satu tepi membara
  serpih(K, w, h) {
    const m = SPREAD + 3, P = [[0.5, 0], [0.92, 0.3], [0.78, 0.86], [0.36, 1], [0.06, 0.52]].map(([x, y]) => [m + x * (w - 2 * m), m + y * (h - 2 * m)]);
    fillAll(K.b, 0.9, w, h);
    K.s.fillStyle = '#fff'; poly(K.s, P); K.s.fill();
    K.b.strokeStyle = gray(0.3); K.b.lineWidth = 9; K.b.beginPath(); K.b.moveTo(P[3][0], P[3][1]); K.b.lineTo(P[4][0], P[4][1]); K.b.lineTo(P[0][0], P[0][1]); K.b.stroke();
    K.a.strokeStyle = gray(1); K.a.lineWidth = 9; K.a.beginPath(); K.a.moveTo(P[3][0], P[3][1]); K.a.lineTo(P[4][0], P[4][1]); K.a.lineTo(P[0][0], P[0][1]); K.a.stroke();
    K.g.strokeStyle = gray(0.5); K.g.lineWidth = 2; for (const i of [1, 2, 3]) { K.g.beginPath(); K.g.moveTo(w * 0.45, h * 0.48); K.g.lineTo(P[i][0], P[i][1]); K.g.stroke(); }
  },
  // segi enam: bingkai heks tebal + heks dalam tipis + tanda di sudut
  segi6(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 8;
    fillAll(K.b, 0.28, w, h); fillAll(K.a, 1, w, h);
    const hex = (r, lw) => { K.s.lineWidth = lw; K.s.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; K.s.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } K.s.closePath(); K.s.stroke(); };
    K.s.strokeStyle = '#fff'; K.s.lineJoin = 'miter'; hex(R * 0.92, R * 0.13); hex(R * 0.62, R * 0.05);
    K.s.lineWidth = R * 0.07; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; K.s.beginPath(); K.s.moveTo(cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62); K.s.lineTo(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.78); K.s.stroke(); }
    K.b.strokeStyle = gray(0.05); K.b.lineWidth = R * 0.06; K.b.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; K.b.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); } K.b.closePath(); K.b.stroke();
  },
  // chevron ganda mengarah ke atas
  chevron(K, w, h) {
    const cx = w / 2, m = SPREAD + 6, hw = w / 2 - m;
    fillAll(K.b, 0.25, w, h); fillAll(K.a, 1, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = 12; K.s.lineJoin = 'miter'; K.s.lineCap = 'butt';
    for (const y of [h * 0.52, h * 0.82]) { K.s.beginPath(); K.s.moveTo(cx - hw, y); K.s.lineTo(cx, y - h * 0.3); K.s.lineTo(cx + hw, y); K.s.stroke(); }
  },
  // pelat holo: bingkai bersudut potong + baris data + blok
  pelat(K, w, h) {
    const m = SPREAD + 4, x0 = m, y0 = m + 8, x1 = w - m, y1 = h - m - 8, c = 16;
    fillAll(K.b, 0.4, w, h); fillAll(K.a, 0.85, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = 5; K.s.lineJoin = 'miter';
    poly(K.s, [[x0, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1], [x0 + c, y1], [x0, y1 - c]]); K.s.stroke();
    K.s.fillStyle = '#fff'; K.s.fillRect(x0 + 12, y0 + 12, 26, 14);
    for (const [y, l] of [[0.5, 0.7], [0.64, 0.45], [0.78, 0.6]]) K.s.fillRect(x0 + 12, y0 + (y1 - y0) * y, (x1 - x0 - 24) * l, 5);
    K.b.fillStyle = gray(0.08); K.b.fillRect(x0 + 10, y0 + 10, 30, 18);
  },
  // cabang: busur listrik bergerigi dengan dua-tiga anak cabang
  cabang(K, w, h) {
    SEED = 53;
    const m = SPREAD + 3;
    fillAll(K.b, 0.12, w, h); fillAll(K.a, 1, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineCap = 'round'; K.s.lineJoin = 'round';
    const bolt = (x, y, a, n, seg, lw, d) => { for (let i = 0; i < n; i++) { const na = a + (rnd() - 0.5) * 1.1, nx = Math.max(m, Math.min(w - m, x + Math.cos(na) * seg)), ny = Math.max(m, y + Math.sin(na) * seg); K.s.lineWidth = Math.max(2.6, lw * (1 - 0.5 * i / n)); K.s.beginPath(); K.s.moveTo(x, y); K.s.lineTo(nx, ny); K.s.stroke(); if (d && (i === 1 || i === 3 || i === 5)) bolt(nx, ny, a + (i === 3 ? -0.9 : 0.9), 3, seg * 0.75, lw * 0.55, 0); x = nx; y = ny; } };
    bolt(w / 2, h - m, -Math.PI / 2, 8, (h - 2 * m) / 8.6, 7, 1);
  },
  // serpih es: pecahan memanjang runcing, satu sisi lebih gelap
  serpih_es(K, w, h) {
    const cx = w / 2, m = SPREAD + 2, top = m, bot = h - m, H = bot - top, hw = w * 0.24;
    const P = [[cx + 3, top], [cx + hw, top + H * 0.36], [cx + hw * 0.5, bot - H * 0.08], [cx - 4, bot], [cx - hw * 0.8, bot - H * 0.3], [cx - hw * 0.6, top + H * 0.3]];
    vgrad(K.b, w, h, [[0, 0.02], [1, 0.5]]); fillAll(K.a, 0.3, w, h);
    K.s.fillStyle = '#fff'; poly(K.s, P); K.s.fill();
    K.b.fillStyle = gray(0.62); poly(K.b, [P[0], P[1], P[2], P[3], [cx + 2, top + H * 0.5]]); K.b.fill();
    K.a.strokeStyle = gray(1); K.a.lineWidth = 4; K.a.beginPath(); K.a.moveTo(P[0][0], P[0][1]); K.a.lineTo(cx + 2, top + H * 0.5); K.a.lineTo(P[3][0], P[3][1]); K.a.stroke();
  },
  // butir salju: enam lengan bercabang
  salju(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 3;
    fillAll(K.b, 0.12, w, h); fillAll(K.a, 0.7, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
      K.s.lineWidth = 6; K.s.beginPath(); K.s.moveTo(cx, cy); K.s.lineTo(cx + c * R, cy + s * R); K.s.stroke();
      K.s.lineWidth = 4.5; for (const [u, l] of [[0.45, 0.3], [0.72, 0.22]]) for (const sg of [-1, 1]) { const b = a + sg * 1.0; K.s.beginPath(); K.s.moveTo(cx + c * R * u, cy + s * R * u); K.s.lineTo(cx + c * R * u + Math.cos(b) * R * l, cy + s * R * u + Math.sin(b) * R * l); K.s.stroke(); }
    }
    K.s.fillStyle = '#fff'; K.s.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; K.s.lineTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2); } K.s.fill();
  },
  // gugus kristal: tiga prisma segi enam berujung runcing, sisi kiri terang / kanan gelap
  kristal(K, w, h) {
    const m = SPREAD + 2, bot = h - m;
    fillAll(K.b, 0.3, w, h); fillAll(K.a, 0.25, w, h);
    const prism = (bx, hw, len, tilt) => {
      const c = Math.cos(tilt), s = Math.sin(tilt), T = (x, y) => [bx + x * c + y * s, bot - 2 + x * s - y * c];
      const P = [T(-hw, 0), T(-hw, len * 0.76), T(0, len), T(hw, len * 0.76), T(hw, 0)];
      K.s.fillStyle = '#fff'; poly(K.s, P); K.s.fill();
      K.b.fillStyle = gray(0.1); poly(K.b, [T(-hw, 0), T(-hw, len * 0.76), T(0, len), T(-hw * 0.15, len * 0.7), T(-hw * 0.15, 0)]); K.b.fill();
      K.b.fillStyle = gray(0.68); poly(K.b, [T(hw * 0.3, 0), T(hw * 0.3, len * 0.72), T(0, len), T(hw, len * 0.76), T(hw, 0)]); K.b.fill();
      K.a.fillStyle = gray(0.9); poly(K.a, [T(-hw, 0), T(-hw, len * 0.76), T(0, len), T(-hw * 0.55, len * 0.74), T(-hw * 0.55, 0)]); K.a.fill();
      K.g.strokeStyle = gray(0.45); K.g.lineWidth = 2; for (const x of [-hw * 0.15, hw * 0.3]) { K.g.beginPath(); K.g.moveTo(...T(x, 0)); K.g.lineTo(...T(x, len * 0.71)); K.g.lineTo(...T(0, len)); K.g.stroke(); }
    };
    prism(w * 0.3, 13, (h - 2 * m) * 0.6, -0.26); prism(w * 0.72, 12, (h - 2 * m) * 0.5, 0.3); prism(w * 0.5, 18, (h - 2 * m) * 0.98, 0.02);
  },
  // embun beku: bunga es berdendrit (enam cabang pakis)
  embun(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 3;
    const g = K.b.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, gray(0.02)); g.addColorStop(1, gray(0.5)); K.b.fillStyle = g; K.b.fillRect(0, 0, w, h); fillAll(K.a, 0.8, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineCap = 'round';
    const frond = (x, y, a, len, lw, d) => { const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len; K.s.lineWidth = lw; K.s.beginPath(); K.s.moveTo(x, y); K.s.lineTo(nx, ny); K.s.stroke();
      if (d > 0) for (const u of [0.3, 0.52, 0.74]) for (const sg of [-1, 1]) frond(x + (nx - x) * u, y + (ny - y) * u, a + sg * 1.05, len * (0.46 - 0.3 * u), Math.max(2.6, lw * 0.62), d - 1); };
    for (let i = 0; i < 6; i++) frond(cx, cy, i * Math.PI / 3 + 0.26, R, 6.5, 2);
  },
  // glif data: bingkai sudut + blok piksel (aksara rekaan, bukan huruf nyata)
  glif(K, w, h) {
    SEED = 61;
    const m = SPREAD + 5, s = (w - 2 * m) / 5;
    fillAll(K.b, 0.3, w, h); fillAll(K.a, 1, w, h);
    K.s.fillStyle = '#fff';
    const on = [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [4, 1], [1, 2], [2, 2], [3, 2], [0, 3], [2, 3], [4, 3], [0, 4], [1, 4], [3, 4], [4, 4]];
    for (const [x, y] of on) K.s.fillRect(m + x * s + 2, m + y * s + 2, s - 4, s - 4);
    K.b.fillStyle = gray(0.98); K.b.fillRect(m + 2 * s, m + 2 * s, s, s);
  },
  // kisi segi enam: tujuh sel sarang lebah
  kisi(K, w, h) {
    const cx = w / 2, cy = h / 2, r = (w / 2 - SPREAD - 5) / 2.75;
    fillAll(K.b, 0.3, w, h); fillAll(K.a, 1, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = 6; K.s.lineJoin = 'round';
    const hex = (x, y) => { K.s.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; K.s.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } K.s.closePath(); K.s.stroke(); };
    hex(cx, cy); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; hex(cx + Math.cos(a) * r * 1.732, cy + Math.sin(a) * r * 1.732); }
    K.s.fillStyle = '#fff'; K.s.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; K.s.lineTo(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5); } K.s.fill();
    K.b.fillStyle = gray(0.98); K.b.beginPath(); K.b.arc(cx, cy, r * 0.6, 0, Math.PI * 2); K.b.fill();
  },
  // benang: dua helai emas saling melilit + simpul
  benang(K, w, h) {
    const m = SPREAD + 2, cx = w / 2, A = w / 2 - m - 4;
    fillAll(K.b, 0.22, w, h); fillAll(K.a, 0.9, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = 4.5; K.s.lineCap = 'round';
    for (const ph of [0, Math.PI]) { K.s.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, y = h - m - u * (h - 2 * m), x = cx + Math.sin(u * Math.PI * 5 + ph) * A * (0.5 + 0.5 * Math.sin(u * Math.PI)); i ? K.s.lineTo(x, y) : K.s.moveTo(x, y); } K.s.stroke(); }
    K.s.fillStyle = '#fff'; for (let k = 1; k < 5; k++) { const y = h - m - (k / 5) * (h - 2 * m); K.s.beginPath(); K.s.arc(cx, y, 5, 0, Math.PI * 2); K.s.fill(); }
    K.b.fillStyle = gray(0.02); for (let k = 1; k < 5; k++) { const y = h - m - (k / 5) * (h - 2 * m); K.b.beginPath(); K.b.arc(cx, y, 6, 0, Math.PI * 2); K.b.fill(); }
  },
  // bintang delapan songket: dua bujur sangkar bertumpuk, isi marun, inti emas
  bintang8(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 2;
    const star = (ctx, r, q) => { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? r * q : r; ctx.lineTo(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr); } ctx.closePath(); ctx.fill(); };
    fillAll(K.b, 0.3, w, h); fillAll(K.a, 0.9, w, h);
    K.s.fillStyle = '#fff'; star(K.s, R, 0.62);
    K.b.fillStyle = gray(0.8); star(K.b, R * 0.7, 0.62); K.a.fillStyle = gray(0.25); star(K.a, R * 0.7, 0.62);
    K.b.fillStyle = gray(0.05); star(K.b, R * 0.34, 0.5); K.a.fillStyle = gray(1); star(K.a, R * 0.34, 0.5);
  },
  // ketupat tenun: belah ketupat emas, isi marun, ketupat kecil di tengah, empat titik sudut
  ketupat(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 2;
    const dia = (ctx, rx, ry) => { poly(ctx, [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]]); ctx.fill(); };
    fillAll(K.b, 0.28, w, h); fillAll(K.a, 0.85, w, h);
    K.s.fillStyle = '#fff'; dia(K.s, R * 0.74, R);
    K.b.fillStyle = gray(0.82); dia(K.b, R * 0.52, R * 0.72); K.a.fillStyle = gray(0.2); dia(K.a, R * 0.52, R * 0.72);
    K.b.fillStyle = gray(0.05); dia(K.b, R * 0.22, R * 0.32); K.a.fillStyle = gray(1); dia(K.a, R * 0.22, R * 0.32);
    K.g.strokeStyle = gray(0.55); K.g.lineWidth = 2; for (let i = -6; i <= 6; i++) { K.g.beginPath(); K.g.moveTo(cx + i * 9 - R, cy - R); K.g.lineTo(cx + i * 9 + R, cy + R); K.g.stroke(); }
  },
  // kelopak: kelopak runcing (pangkal sempit, ujung lancip) marun bertepi emas + urat tengah
  kelopak(K, w, h) {
    const cx = w / 2, m = SPREAD + 2, top = m, bot = h - m, H = bot - top, hw = w * 0.24;
    const path = (ctx) => { ctx.beginPath(); ctx.moveTo(cx, bot); ctx.bezierCurveTo(cx - hw * 0.5, bot - H * 0.08, cx - hw * 1.25, bot - H * 0.62, cx, top); ctx.bezierCurveTo(cx + hw * 1.25, bot - H * 0.62, cx + hw * 0.5, bot - H * 0.08, cx, bot); ctx.closePath(); };
    fillAll(K.b, 0.74, w, h); fillAll(K.a, 0.35, w, h);
    K.s.fillStyle = '#fff'; path(K.s); K.s.fill();
    for (const [ctx, v] of [[K.b, 0.22], [K.a, 0.95]]) { ctx.strokeStyle = gray(v); ctx.lineWidth = 9; path(ctx); ctx.stroke(); } // tepi emas menyala
    K.b.strokeStyle = gray(0.3); K.b.lineWidth = 3; K.b.beginPath(); K.b.moveTo(cx, bot - 4); K.b.quadraticCurveTo(cx + 3, bot - H * 0.5, cx, top + H * 0.12); K.b.stroke();
    K.g.strokeStyle = gray(0.55); K.g.lineWidth = 2; for (const k of [-1, 1]) { K.g.beginPath(); K.g.moveTo(cx, bot - H * 0.2); K.g.quadraticCurveTo(cx + k * hw * 0.5, bot - H * 0.45, cx + k * hw * 0.55, top + H * 0.3); K.g.stroke(); }
  },
  // pamor: empat garis berliku sejajar (lapisan logam tempa)
  pamor(K, w, h) {
    const m = SPREAD + 2;
    fillAll(K.b, 0.3, w, h); fillAll(K.a, 1, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineCap = 'round';
    for (let k = 0; k < 4; k++) { K.s.lineWidth = k % 2 ? 2.8 : 4; K.s.beginPath(); for (let i = 0; i <= 50; i++) { const u = i / 50, y = h - m - u * (h - 2 * m), x = m + 6 + k * (w - 2 * m - 12) / 3 + Math.sin(u * 15 + k * 0.7) * 3.2 * Math.sin(u * Math.PI) + Math.sin(u * 5.5 + k) * 3; i ? K.s.lineTo(x, y) : K.s.moveTo(x, y); } K.s.stroke(); }
  },
  // sulur asap tuah: garis S meruncing yang berakhir bergelung
  sulur(K, w, h) {
    const m = SPREAD + 4, cx = w / 2;
    vgrad(K.b, w, h, [[0, 0.05], [1, 0.5]]); vgrad(K.a, w, h, [[0, 1], [1, 0.5]]);
    K.s.fillStyle = '#fff';
    const N = 150, gx = cx + 6, gy = m + 34, gr = 26; // gelung di atas
    for (let i = 0; i <= N; i++) {
      const u = i / N; let x, y;
      if (u < 0.62) { const k = u / 0.62; y = h - m - 6 - k * (h - m - 6 - (gy + 4)); x = cx + Math.sin(k * Math.PI * 1.6) * (w / 2 - m - 16) * (1 - 0.35 * k) + (gx + gr - cx) * k * k; }
      else { const k = (u - 0.62) / 0.38, a = -0.1 - k * Math.PI * 2.6, r = gr * (1 - 0.74 * k); x = gx + Math.cos(a) * r; y = gy - Math.sin(a) * r * -1; }
      K.s.beginPath(); K.s.arc(x, y, 8.5 * (1 - 0.72 * u) + 1.4, 0, Math.PI * 2); K.s.fill();
    }
  },
  // mendak: cincin logam bermanik
  mendak(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 4;
    fillAll(K.b, 0.8, w, h); fillAll(K.a, 0.5, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = R * 0.2; K.s.beginPath(); K.s.arc(cx, cy, R * 0.72, 0, Math.PI * 2); K.s.stroke();
    K.s.lineWidth = 3; K.s.beginPath(); K.s.arc(cx, cy, R * 0.46, 0, Math.PI * 2); K.s.stroke();
    K.s.fillStyle = '#fff'; K.b.fillStyle = gray(0.3); K.a.fillStyle = gray(1);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; for (const ctx of [K.s, K.b, K.a]) { ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92, ctx === K.s ? 6.5 : 7.5, 0, Math.PI * 2); ctx.fill(); } }
  },
  // kilat: sambaran bergerigi tebal yang meruncing ke bawah (pangkal sel) — digambar dari awan (atas) ke tanah (bawah)
  kilat(K, w, h) {
    const m = SPREAD + 2, X = (u) => m + u * (w - 2 * m), Y = (v) => m + v * (h - 2 * m);
    fillAll(K.b, 0.1, w, h); fillAll(K.a, 1, w, h);
    K.s.fillStyle = '#fff';
    poly(K.s, [[X(0.52), Y(0)], [X(0.86), Y(0)], [X(0.56), Y(0.3)], [X(0.8), Y(0.3)], [X(0.42), Y(0.62)], [X(0.62), Y(0.62)], [X(0.3), Y(1)], [X(0.36), Y(0.7)], [X(0.16), Y(0.7)], [X(0.44), Y(0.4)], [X(0.2), Y(0.4)]]); K.s.fill();
    K.b.strokeStyle = gray(0.0); K.b.lineWidth = 6; K.b.lineJoin = 'round'; K.b.beginPath(); K.b.moveTo(X(0.68), Y(0)); K.b.lineTo(X(0.42), Y(0.35)); K.b.lineTo(X(0.6), Y(0.35)); K.b.lineTo(X(0.3), Y(0.66)); K.b.lineTo(X(0.48), Y(0.66)); K.b.lineTo(X(0.3), Y(1)); K.b.stroke();
  },
  // awan badai: satu gumpal kumulus (kubah bertumpuk berdasar rata, bawah gelap, dasar berpendar); sel persegi. Gugus awan
  // = 3–5 gumpal bertumpuk (game/fxlib.js CLOUD)
  awan(K, w, h) {
    SEED = 71;
    const m = SPREAD + 2, S = w - 2 * m, X = (u) => m + u * S, Y = (v) => m + v * S;
    vgrad(K.b, w, h, [[0, 0.62], [0.5, 0.8], [1, 1]]); vgrad(K.a, w, h, [[0, 0], [0.68, 0], [1, 0.4]]);
    K.s.fillStyle = '#fff';
    for (const [x, y, r] of [[0.2, 0.78, 0.17], [0.4, 0.72, 0.22], [0.62, 0.72, 0.21], [0.82, 0.79, 0.15], [0.33, 0.52, 0.19], [0.58, 0.45, 0.24], [0.45, 0.28, 0.18], [0.73, 0.56, 0.15]]) { K.s.beginPath(); K.s.arc(X(x), Y(y), r * S, 0, Math.PI * 2); K.s.fill(); }
    K.s.fillRect(X(0.12), Y(0.8), S * 0.76, S * 0.16);
    for (let i = 0; i < 30; i++) { K.g.fillStyle = gray(0.6 + 0.35 * rnd()); K.g.beginPath(); K.g.arc(X(0.1 + 0.8 * rnd()), Y(0.15 + 0.75 * rnd()), 8 + 12 * rnd(), 0, Math.PI * 2); K.g.fill(); }
  },
  // segitiga foil: bingkai segitiga + segitiga kecil di dalam (ramp pelangi menyilang)
  segitiga(K, w, h) {
    const cx = w / 2, m = SPREAD + 3, R = w / 2 - m, cy = h / 2 + R * 0.14;
    const tri = (ctx, r) => { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.closePath(); };
    const g = K.b.createLinearGradient(m, h - m, w - m, m); g.addColorStop(0, gray(0)); g.addColorStop(1, gray(1)); K.b.fillStyle = g; K.b.fillRect(0, 0, w, h); fillAll(K.a, 0.85, w, h);
    K.s.fillStyle = '#fff'; tri(K.s, R); K.s.fill();
    cut(K.s, () => { tri(K.s, R * 0.62); K.s.fill(); }, 1);
    tri(K.s, R * 0.3); K.s.fill();
  },
  // bingkai: persegi tipis dengan siku sudut tebal + garis pindai
  bingkai(K, w, h) {
    const m = SPREAD + 6, x0 = m + 20, x1 = w - m - 20, y0 = m, y1 = h - m, c = 34;
    fillAll(K.b, 0.3, w, h); fillAll(K.a, 1, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = 4; K.s.strokeRect(x0, y0, x1 - x0, y1 - y0);
    K.s.lineWidth = 12; K.s.lineCap = 'butt'; K.s.lineJoin = 'miter';
    for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) { K.s.beginPath(); K.s.moveTo(x + sx * c, y); K.s.lineTo(x, y); K.s.lineTo(x, y + sy * c); K.s.stroke(); }
    K.s.fillStyle = '#fff'; for (const v of [0.3, 0.5, 0.7]) K.s.fillRect(x0 + 16, y0 + (y1 - y0) * v - 2.5, (x1 - x0 - 32) * (v === 0.5 ? 1 : 0.6), 5);
    K.b.fillStyle = gray(0.02); for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) K.b.fillRect(x - c, y - c, 2 * c, 2 * c);
  },
  // prisma: segitiga kaca + berkas masuk dari kiri + kipas spektrum ke kanan
  prisma(K, w, h) {
    const m = SPREAD + 3, cx = w * 0.42, cy = h * 0.56, R = w * 0.25;
    fillAll(K.b, 0.62, w, h); fillAll(K.a, 0.9, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = 6; K.s.lineJoin = 'round';
    K.s.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; K.s.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } K.s.closePath(); K.s.stroke();
    K.s.lineWidth = 4; K.s.beginPath(); K.s.moveTo(m, cy + 8); K.s.lineTo(cx - R * 0.45, cy - 2); K.s.stroke();
    K.s.lineCap = 'butt';
    for (let i = 0; i < 5; i++) { const a = -0.42 + i * 0.21, x0 = cx + R * 0.5, y0 = cy - 4 + i * 2, x1 = w - m, y1 = y0 + Math.tan(a) * (x1 - x0); K.s.lineWidth = 5.5; K.s.beginPath(); K.s.moveTo(x0, y0); K.s.lineTo(x1, y1); K.s.stroke();
      K.b.strokeStyle = gray(i / 4 * 0.9); K.b.lineWidth = 9; K.b.beginPath(); K.b.moveTo(x0, y0); K.b.lineTo(x1, y1); K.b.stroke(); }
  },
  // kerang kipas: tepi atas bergelombang, rusuk memancar dari engsel
  kerang(K, w, h) {
    const cx = w / 2, m = SPREAD + 3, by = h - m - 10, R = h - 2 * m - 14;
    const g = K.b.createRadialGradient(cx, by, 0, cx, by, R); g.addColorStop(0, gray(0.48)); g.addColorStop(0.6, gray(0.36)); g.addColorStop(1, gray(0.08)); K.b.fillStyle = g; K.b.fillRect(0, 0, w, h); fillAll(K.a, 0.3, w, h);
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.moveTo(cx, by + 4);
    const N = 7, a0 = Math.PI * 1.1, a1 = Math.PI * 1.9;
    for (let i = 0; i < N; i++) { const a = a0 + (a1 - a0) * i / N, b = a0 + (a1 - a0) * (i + 1) / N, mid = (a + b) / 2, k = 1 - 0.16 * Math.pow(Math.abs((i + 0.5) / N * 2 - 1), 2);
      if (!i) K.s.lineTo(cx + Math.cos(a) * R * k * 0.9, by + Math.sin(a) * R * k * 0.9);
      K.s.quadraticCurveTo(cx + Math.cos(mid) * R * k * 1.12, by + Math.sin(mid) * R * k * 1.12, cx + Math.cos(b) * R * k * 0.9, by + Math.sin(b) * R * k * 0.9); }
    K.s.closePath(); K.s.fill();
    K.s.fillRect(cx - 17, by - 3, 34, 12);
    K.g.strokeStyle = gray(0.4); K.g.lineWidth = 2.6; for (let i = 1; i < N; i++) { const a = a0 + (a1 - a0) * i / N; K.g.beginPath(); K.g.moveTo(cx, by); K.g.lineTo(cx + Math.cos(a) * R, by + Math.sin(a) * R); K.g.stroke(); }
  },
  // gelembung: cincin tipis + kilap sabit + titik
  gelembung(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 4;
    fillAll(K.b, 0.55, w, h); fillAll(K.a, 0.55, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = 5; K.s.beginPath(); K.s.arc(cx, cy, R, 0, Math.PI * 2); K.s.stroke();
    K.s.lineWidth = 7; K.s.lineCap = 'round'; K.s.beginPath(); K.s.arc(cx, cy, R * 0.66, Math.PI * 1.05, Math.PI * 1.5); K.s.stroke();
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.arc(cx + R * 0.36, cy + R * 0.38, 5, 0, Math.PI * 2); K.s.fill();
    K.b.fillStyle = gray(0.02); K.b.beginPath(); K.b.arc(cx, cy, R * 0.82, 0, Math.PI * 2); K.b.fill(); K.a.fillStyle = gray(1); K.a.beginPath(); K.a.arc(cx, cy, R * 0.82, 0, Math.PI * 2); K.a.fill();
  },
  // butir mutiara: bola berkilau
  butir(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 8;
    const g = K.b.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R); g.addColorStop(0, gray(0)); g.addColorStop(0.5, gray(0.3)); g.addColorStop(1, gray(0.72)); K.b.fillStyle = g; K.b.fillRect(0, 0, w, h);
    const ga = K.a.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R); ga.addColorStop(0, gray(1)); ga.addColorStop(1, gray(0.35)); K.a.fillStyle = ga; K.a.fillRect(0, 0, w, h);
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.arc(cx, cy, R, 0, Math.PI * 2); K.s.fill();
  },
  // riak ganda: dua cincin tipis sepusat + busur terputus
  cincin2(K, w, h) {
    const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 5;
    fillAll(K.b, 0.4, w, h); fillAll(K.a, 1, w, h);
    K.s.strokeStyle = '#fff'; K.s.lineWidth = R * 0.07; K.s.beginPath(); K.s.arc(cx, cy, R * 0.95, 0, Math.PI * 2); K.s.stroke();
    K.s.lineWidth = R * 0.05; K.s.beginPath(); K.s.arc(cx, cy, R * 0.68, 0, Math.PI * 2); K.s.stroke();
    K.s.lineWidth = R * 0.04; for (let i = 0; i < 4; i++) { K.s.beginPath(); K.s.arc(cx, cy, R * 0.42, i * Math.PI / 2 + 0.2, i * Math.PI / 2 + 1.2); K.s.stroke(); }
  },
  // ombak: badan gelombang naik lalu menggulung ke kanan, buih di puncak
  ombak(K, w, h) {
    const m = SPREAD + 3, x0 = m, x1 = w - m, by = h - m, H = h - 2 * m;
    vgrad(K.b, w, h, [[0, 0.02], [0.4, 0.3], [1, 0.62]]); vgrad(K.a, w, h, [[0, 0.9], [0.5, 0.3], [1, 0.1]]);
    K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.moveTo(x0, by);
    K.s.bezierCurveTo(x0 + 70, by - 4, x0 + 96, by - H * 0.5, x0 + 132, by - H * 0.92); // punggung naik
    K.s.bezierCurveTo(x0 + 168, by - H * 1.08, x0 + 214, by - H * 0.86, x0 + 208, by - H * 0.5); // puncak menggulung ke kanan-bawah
    K.s.bezierCurveTo(x0 + 204, by - H * 0.34, x0 + 180, by - H * 0.34, x0 + 178, by - H * 0.48); // ujung gulungan
    K.s.bezierCurveTo(x0 + 180, by - H * 0.66, x0 + 158, by - H * 0.72, x0 + 150, by - H * 0.5); // rongga
    K.s.bezierCurveTo(x0 + 144, by - H * 0.24, x0 + 180, by - 4, x1, by); K.s.closePath(); K.s.fill();
    for (const [x, y, r] of [[214, 0.3, 5], [226, 0.52, 4], [200, 0.16, 4]]) { K.s.beginPath(); K.s.arc(x0 + x, by - H * (1 - y), r, 0, Math.PI * 2); K.s.fill(); }
    K.g.strokeStyle = gray(0.55); K.g.lineWidth = 2.5; for (const k of [0.2, 0.36, 0.52]) { K.g.beginPath(); K.g.moveTo(x0 + 20 + k * 60, by - 3); K.g.quadraticCurveTo(x0 + 90 + k * 40, by - H * 0.4, x0 + 120 + k * 60, by - H * (0.9 - k * 0.5)); K.g.stroke(); }
  },
};


// ---------- M3a: Kayon & Maung ----------
// daun kerawang (Kayon): daun runcing bertangkai, tepi & urat emas, berlubang tatahan (tetes miring ke urat + titik di urat);
// emisi = cahaya blencong ambar dari balik lubang. Tanpa wajah/hewan.
DRAW.tatah = function (K, w, h) {
  const cx = w / 2, m = SPREAD + 3, top = m, bot = h - m - 16, H = bot - top, hw = w / 2 - m - 2;
  const leaf = (ctx) => { ctx.beginPath(); ctx.moveTo(cx, top);
    ctx.bezierCurveTo(cx + hw * 0.55, top + H * 0.18, cx + hw * 1.08, top + H * 0.52, cx + hw * 0.62, top + H * 0.86);
    ctx.quadraticCurveTo(cx + hw * 0.3, bot, cx, bot); ctx.quadraticCurveTo(cx - hw * 0.3, bot, cx - hw * 0.62, top + H * 0.86);
    ctx.bezierCurveTo(cx - hw * 1.08, top + H * 0.52, cx - hw * 0.55, top + H * 0.18, cx, top); ctx.closePath(); };
  K.s.fillStyle = '#fff'; leaf(K.s); K.s.fill(); K.s.fillRect(cx - 3, bot - 4, 6, h - m - bot + 2); // tangkai
  fillAll(K.b, 0.86, w, h);
  K.b.strokeStyle = gray(0.12); K.b.lineJoin = 'round'; K.b.lineWidth = 9; leaf(K.b); K.b.stroke();
  K.b.lineWidth = 4; K.b.beginPath(); K.b.moveTo(cx, h - m); K.b.lineTo(cx, top + H * 0.12); K.b.stroke();
  K.b.lineWidth = 2.5; for (const v of [0.3, 0.48, 0.66]) for (const sg of [-1, 1]) { K.b.beginPath(); K.b.moveTo(cx, top + H * (v + 0.08)); K.b.quadraticCurveTo(cx + sg * hw * 0.35, top + H * v, cx + sg * hw * 0.62, top + H * (v - 0.07)); K.b.stroke(); }
  const holes = [];
  for (const [v, sg] of [[0.24, 1], [0.32, -1], [0.42, 1], [0.5, -1], [0.6, 1], [0.68, -1], [0.78, 1]]) holes.push([cx + sg * hw * (0.4 - 0.12 * Math.abs(v - 0.5)), top + H * v, 6, sg]);
  cut(K.s, () => { for (const [x, y, r, sg] of holes) { K.s.beginPath(); K.s.ellipse(x, y, r * 0.72, r * 1.3, -sg * 0.55, 0, Math.PI * 2); K.s.fill(); }
    for (const v of [0.38, 0.56, 0.74]) { K.s.beginPath(); K.s.arc(cx, top + H * v, 3, 0, Math.PI * 2); K.s.fill(); } }, 1);
  for (const [x, y, r] of holes) { const g = K.a.createRadialGradient(x, y, 0, x, y, r * 2.8); g.addColorStop(0, gray(1)); g.addColorStop(1, gray(0)); K.a.fillStyle = g; K.a.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
  K.a.strokeStyle = gray(0.3); K.a.lineWidth = 6; leaf(K.a); K.a.stroke();
};
// gunungan abstrak (Kayon, siluet pahlawan): daun kerawang raksasa meruncing, pohon hayat = batang + sulur melingkar berdaun,
// lubang tatahan berderet di tepi dalam & di sela sulur, alas penancap dua undak. TANPA gapura, hewan, atau wajah (§4.5).
DRAW.gunungan = function (K, w, h) {
  SEED = 91;
  const cx = w / 2, m = SPREAD + 3, top = m + 2, baseY = h - m - 44, H = baseY - top, W = w / 2 - m - 4;
  const hwOf = (v) => (v < 0.62 ? W * Math.pow(Math.sin(Math.PI / 2 * v / 0.62), 1.25) : W * (1 - 0.32 * Math.pow((v - 0.62) / 0.38, 2)));
  const outline = (ctx, inset = 0) => { ctx.beginPath(); const N = 72; for (let i = 0; i <= N; i++) { const v = i / N; ctx.lineTo(cx + Math.max(0, hwOf(v) - inset), top + v * H); } for (let i = N; i >= 0; i--) { const v = i / N; ctx.lineTo(cx - Math.max(0, hwOf(v) - inset), top + v * H); } ctx.closePath(); };
  K.s.fillStyle = '#fff'; outline(K.s); K.s.fill();
  K.s.fillRect(cx - W * 0.6, baseY - 4, W * 1.2, 20); K.s.fillRect(cx - W * 0.38, baseY + 14, W * 0.76, h - m - baseY - 14);
  // ramp: kulit hitam, tepi emas ganda, alas perunggu
  fillAll(K.b, 0.88, w, h);
  K.b.strokeStyle = gray(0.12); K.b.lineJoin = 'round'; K.b.lineWidth = 11; outline(K.b); K.b.stroke();
  K.b.strokeStyle = gray(0.2); K.b.lineWidth = 3; outline(K.b, 17); K.b.stroke();
  K.b.fillStyle = gray(0.3); K.b.fillRect(cx - W * 0.6, baseY - 4, W * 1.2, 20); K.b.fillRect(cx - W * 0.38, baseY + 14, W * 0.76, h - m - baseY - 14);
  // pohon hayat: batang + 5 tingkat sulur kiri-kanan berujung pilin, berdaun kecil
  const gold = (lw, v = 0.14) => { K.b.strokeStyle = gray(v); K.b.lineWidth = lw; K.b.lineCap = 'round'; K.a.strokeStyle = gray(0.28); K.a.lineWidth = lw + 2; K.a.lineCap = 'round'; };
  gold(9); for (const ctx of [K.b, K.a]) { ctx.beginPath(); ctx.moveTo(cx, baseY); ctx.bezierCurveTo(cx - 6, top + H * 0.7, cx + 6, top + H * 0.45, cx, top + H * 0.2); ctx.stroke(); }
  const tips = [];
  // pucuk batang: satu kuncup daun runcing (bukan sepasang pilin: dua lingkar berdampingan di puncak terbaca seperti mata)
  for (const [ctx, v] of [[K.b, 0.14], [K.a, 0.5]]) { ctx.fillStyle = gray(v); ctx.beginPath(); ctx.moveTo(cx, top + H * 0.09); ctx.quadraticCurveTo(cx + 13, top + H * 0.17, cx, top + H * 0.23); ctx.quadraticCurveTo(cx - 13, top + H * 0.17, cx, top + H * 0.09); ctx.fill(); }
  for (const [v, reach, lift] of [[0.8, 0.78, 0.1], [0.66, 0.8, 0.1], [0.52, 0.74, 0.09], [0.38, 0.6, 0.08]]) for (const sg of [-1, 1]) {
    const y0 = top + H * v, hw = hwOf(v - lift) * reach, x1 = cx + sg * hw, y1 = y0 - H * lift, r = 7 + 9 * reach;
    gold(4);
    for (const ctx of [K.b, K.a]) { ctx.beginPath(); ctx.moveTo(cx, y0); ctx.bezierCurveTo(cx + sg * hw * 0.4, y0 + 6, cx + sg * hw * 0.75, y1 + 10, x1, y1); ctx.arc(x1 - sg * r, y1, r, sg > 0 ? 0 : Math.PI, sg > 0 ? -Math.PI * 1.3 : Math.PI * 2.3, sg > 0); ctx.stroke(); }
    tips.push([x1 - sg * r, y1, r]);
    // daun kecil di sepanjang sulur
    K.b.fillStyle = gray(0.2);
    for (const t of [0.35, 0.65]) { const lx = cx + sg * hw * t, ly = y0 + (y1 - y0) * t - 6; K.b.beginPath(); K.b.ellipse(lx, ly, 5, 10, sg * 0.9, 0, Math.PI * 2); K.b.fill(); }
  }
  // lubang tatahan: deret di tepi dalam, di tengah pilin sulur, dan kisi berselang di sela sulur (acak tetap)
  const holes = [];
  for (let i = 0; i < 26; i++) { const v = 0.08 + 0.86 * i / 25, hw = hwOf(v) - 27; if (hw > 6) for (const sg of [-1, 1]) holes.push([cx + sg * hw, top + v * H, 3.6]); }
  for (const [x, y, r] of tips) holes.push([x, y, Math.max(3.5, r * 0.45)]);
  for (let y = top + H * 0.14; y < baseY - 14; y += 15) for (let x = cx - W, j = 0; x < cx + W; x += 14, j++) {
    const xx = x + ((Math.round((y - top) / 15)) % 2) * 7, v = (y - top) / H;
    if (Math.abs(xx - cx) < 12 || Math.abs(xx - cx) > hwOf(v) - 36 || rnd() < 0.42) continue;
    holes.push([xx, y, 2.4 + 1.2 * rnd()]);
  }
  cut(K.s, () => { for (const [x, y, r] of holes) { K.s.beginPath(); K.s.ellipse(x, y, r * 0.8, r * 1.2, 0, 0, Math.PI * 2); K.s.fill(); } }, 1);
  for (const [x, y, r] of holes) { const g = K.a.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, gray(1)); g.addColorStop(1, gray(0)); K.a.fillStyle = g; K.a.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
};
// cakar (Maung): tiga sabetan sejajar, tegak di sel (kartu lesat mengikuti arah sabetan), meruncing di kedua ujung; inti
// putih-panas → jingga di tepi (aditif)
DRAW.cakar = function (K, w, h) {
  const m = SPREAD + 3, top = m, bot = h - m, H = bot - top;
  fillAll(K.b, 0.56, w, h); fillAll(K.a, 1, w, h);
  const stroke = (ctx, x0, y0, y1, half, bend) => { ctx.beginPath(); const N = 24;
    for (let i = 0; i <= N; i++) { const t = i / N, y = y0 + (y1 - y0) * t, x = x0 + bend * Math.sin(Math.PI * t) - half * Math.pow(Math.sin(Math.PI * t), 0.7); ctx.lineTo(x, y); }
    for (let i = N; i >= 0; i--) { const t = i / N, y = y0 + (y1 - y0) * t, x = x0 + bend * Math.sin(Math.PI * t) + half * Math.pow(Math.sin(Math.PI * t), 0.7); ctx.lineTo(x, y); } ctx.closePath(); };
  for (const [ox, off] of [[-0.26, 0.07], [0, 0], [0.26, 0.07]]) {
    const x0 = w / 2 + ox * w, y0 = top + H * off, y1 = bot - H * off * 0.6;
    K.s.fillStyle = '#fff'; stroke(K.s, x0, y0, y1, 15, 12); K.s.fill();
    K.b.fillStyle = gray(0.2); stroke(K.b, x0, y0, y1, 6, 12); K.b.fill(); // inti jingga muda (putih murni hilang di langit terang)
  }
};
// jumbai bulu (Maung): berkas 7 helai halus meruncing dari pangkal (bawah sel); pangkal krem → jingga → ujung hitam
DRAW.jumbai = function (K, w, h) {
  const cx = w / 2, m = SPREAD + 2, bot = h - m, H = bot - m;
  vgrad(K.b, w, h, [[0, 0.93], [0.3, 0.72], [0.6, 0.5], [1, 0.25]]);
  K.s.strokeStyle = '#fff'; K.s.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const u = i / 6 - 0.5, x0 = cx + u * 8, tipX = cx + u * (w - 2 * m) * 0.85, lw0 = 6 - Math.abs(u) * 3.5, len = 0.8 + 0.2 * (1 - Math.abs(u) * 2);
    let px = x0, py = bot;
    for (let s = 1; s <= 12; s++) { const t = s / 12, x = x0 + (tipX - x0) * t + Math.sin(t * 3.2 + i * 1.7) * 2.2, y = bot - H * len * t; K.s.lineWidth = Math.max(1.3, lw0 * (1 - t * 0.85)); K.s.beginPath(); K.s.moveTo(px, py); K.s.lineTo(x, y); K.s.stroke(); px = x; py = y; }
  }
};
// ---------- M3b ----------
// gugus tiga sisik manik (Komodo, dampak lite): kubah tumpul bersegi membulat, satu di atas dua di bawah; pusat krem-zaitun
// → tepi abu gelap, pori & tepi kubah di kanal detail; emisi rendah di tengah (cap aditif tetap terbaca, tidak menyala)
DRAW.sisik = function (K, w, h) {
  SEED = 53;
  const blob = (ctx, x, y, r, rot) => { // segi tujuh membulat (osteoderm), jari-jari sedikit berbeda tiap sudut
    const P = []; for (let i = 0; i < 7; i++) { const a = rot + i / 7 * Math.PI * 2, k = 1 - 0.08 * Math.cos(i * 2.3 + rot); P.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]); }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s0 = mid(P[6], P[0]);
    ctx.beginPath(); ctx.moveTo(s0[0], s0[1]);
    for (let i = 0; i < 7; i++) { const m = mid(P[i], P[(i + 1) % 7]); ctx.quadraticCurveTo(P[i][0], P[i][1], m[0], m[1]); }
    ctx.closePath();
  };
  fillAll(K.b, 0.9, w, h);
  [[w / 2, 40, 22], [w / 2 - 25, 86, 22], [w / 2 + 25, 86, 21]].forEach(([x, y, r], j) => {
    const rot = 0.4 + j * 1.1;
    K.s.fillStyle = '#fff'; blob(K.s, x, y, r, rot); K.s.fill();
    const g = K.b.createRadialGradient(x - r * 0.25, y - r * 0.3, 0, x, y, r); g.addColorStop(0, gray(0.06)); g.addColorStop(0.55, gray(0.4)); g.addColorStop(1, gray(0.8));
    K.b.fillStyle = g; blob(K.b, x, y, r, rot); K.b.fill();
    const ga = K.a.createRadialGradient(x, y, 0, x, y, r); ga.addColorStop(0, gray(0.6)); ga.addColorStop(1, gray(0.15));
    K.a.fillStyle = ga; blob(K.a, x, y, r, rot); K.a.fill();
    K.g.strokeStyle = gray(0.5); K.g.lineWidth = 2.5; blob(K.g, x, y, r * 0.9, rot); K.g.stroke(); // tepi kubah
    K.g.fillStyle = gray(0.6); for (let i = 0; i < 6; i++) { const a = rnd() * Math.PI * 2, d = r * (0.15 + 0.5 * rnd()); K.g.beginPath(); K.g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + rnd(), 0, Math.PI * 2); K.g.fill(); } // pori
  });
};
// daun bambu (Angklung): helai lanset memanjang, terlebar di sepertiga bawah, meruncing panjang ke atas; tangkai pendek di
// bawah; tulang daun kuning-hijau, urat sejajar (kanal detail)
DRAW.daun_bambu = function (K, w, h) {
  const cx = w / 2, m = SPREAD + 3, top = m, bot = h - m, H = bot - top, hw = w / 2 - m - 6;
  const leaf = (ctx) => { ctx.beginPath(); ctx.moveTo(cx, bot - H * 0.06);
    ctx.bezierCurveTo(cx - hw * 1.1, bot - H * 0.2, cx - hw * 0.9, top + H * 0.45, cx - 2, top); ctx.lineTo(cx + 2, top);
    ctx.bezierCurveTo(cx + hw * 0.9, top + H * 0.45, cx + hw * 1.1, bot - H * 0.2, cx, bot - H * 0.06); ctx.closePath(); };
  K.s.fillStyle = '#fff'; leaf(K.s); K.s.fill(); K.s.fillRect(cx - 2, bot - H * 0.08, 4, H * 0.08);
  fillAll(K.b, 0.62, w, h);
  K.b.strokeStyle = gray(0.8); K.b.lineWidth = 7; leaf(K.b); K.b.stroke();
  K.b.strokeStyle = gray(0.38); K.b.lineWidth = 3.5; K.b.beginPath(); K.b.moveTo(cx, h - m); K.b.lineTo(cx, top + H * 0.06); K.b.stroke();
  K.g.strokeStyle = gray(0.72); K.g.lineWidth = 1.2;
  for (const f of [-0.6, -0.32, 0.32, 0.6]) { K.g.beginPath(); K.g.moveTo(cx + f * hw * 0.5, bot - H * 0.1); K.g.quadraticCurveTo(cx + f * hw * 0.95, top + H * 0.5, cx + f * 4, top + H * 0.08); K.g.stroke(); }
  fillAll(K.a, 0.08, w, h);
};
// batang bambu (Angklung): tabung tegak empat ruas, pangkal di bawah, ujung atas dipotong miring seperti tabung angklung; bayangan
// silinder di ramp (kuning terang di tengah → hijau di tepi), buku = cincin gelap sedikit menonjol (emisi: pendar buku)
DRAW.batang_bambu = function (K, w, h) {
  const cx = w / 2, m = SPREAD + 2, top = m + 4, bot = h - m, hw = 11;
  K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.moveTo(cx - hw, bot); K.s.lineTo(cx - hw, top + 14); K.s.lineTo(cx + hw, top); K.s.lineTo(cx + hw, bot); K.s.closePath(); K.s.fill();
  const nodes = [0.22, 0.46, 0.7, 0.9].map((v) => bot - (bot - top) * v);
  for (const y of nodes) K.s.fillRect(cx - hw - 2, y - 2, hw * 2 + 4, 4);
  const g = K.b.createLinearGradient(cx - hw, 0, cx + hw, 0); g.addColorStop(0, gray(0.64)); g.addColorStop(0.4, gray(0.1)); g.addColorStop(0.6, gray(0.18)); g.addColorStop(1, gray(0.72));
  K.b.fillStyle = g; K.b.fillRect(0, 0, w, h);
  K.g.strokeStyle = gray(0.45); K.g.lineWidth = 3; for (const y of nodes) { K.g.beginPath(); K.g.moveTo(cx - hw - 2, y); K.g.lineTo(cx + hw + 2, y); K.g.stroke(); }
  K.g.strokeStyle = gray(0.86); K.g.lineWidth = 1; for (const x of [-6, -2, 3, 7]) { K.g.beginPath(); K.g.moveTo(cx + x, bot); K.g.lineTo(cx + x, top + 16); K.g.stroke(); }
  K.a.strokeStyle = gray(0.6); K.a.lineWidth = 4; for (const y of nodes) { K.a.beginPath(); K.a.moveTo(cx - hw, y); K.a.lineTo(cx + hw, y); K.a.stroke(); }
};
// ikan (Terumbu): ikan karang ramping tampak atas, KEPALA DI ATAS sel, ekor bercabang di bawah, sepasang sirip dada; kepala-badan
// kuning keemasan → ekor koral, sirip toska, mata nila; tulang punggung & sisik di kanal detail; emisi: badan sedang, ekor & sirip kuat
DRAW.ikan = function (K, w, h) {
  const cx = w / 2, m = SPREAD + 3, top = m + 2, bot = h - m, H = bot - top, bw = w * 0.2;
  const body = (ctx) => { ctx.beginPath(); ctx.moveTo(cx, top);
    ctx.bezierCurveTo(cx + bw * 1.15, top + H * 0.12, cx + bw * 1.0, top + H * 0.5, cx + bw * 0.18, top + H * 0.72); ctx.lineTo(cx - bw * 0.18, top + H * 0.72);
    ctx.bezierCurveTo(cx - bw * 1.0, top + H * 0.5, cx - bw * 1.15, top + H * 0.12, cx, top); ctx.closePath(); };
  const tail = (ctx) => { ctx.beginPath(); ctx.moveTo(cx - bw * 0.16, top + H * 0.7); ctx.quadraticCurveTo(cx - bw * 0.9, top + H * 0.88, cx - bw * 1.25, bot);
    ctx.quadraticCurveTo(cx - bw * 0.3, top + H * 0.9, cx, top + H * 0.86); ctx.quadraticCurveTo(cx + bw * 0.3, top + H * 0.9, cx + bw * 1.25, bot);
    ctx.quadraticCurveTo(cx + bw * 0.9, top + H * 0.88, cx + bw * 0.16, top + H * 0.7); ctx.closePath(); };
  const fins = (ctx) => { for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + sg * bw * 0.85, top + H * 0.24); ctx.quadraticCurveTo(cx + sg * bw * 1.9, top + H * 0.3, cx + sg * bw * 1.6, top + H * 0.42);
    ctx.quadraticCurveTo(cx + sg * bw * 1.2, top + H * 0.36, cx + sg * bw * 0.8, top + H * 0.36); ctx.closePath(); ctx.fill(); } };
  K.s.fillStyle = '#fff'; body(K.s); K.s.fill(); tail(K.s); K.s.fill(); fins(K.s);
  vgrad(K.b, w, h, [[0, 0.46], [0.6, 0.52], [0.75, 0.62], [1, 0.66]]);
  K.b.fillStyle = gray(0.33); fins(K.b);
  K.b.fillStyle = gray(0.98); for (const sg of [-1, 1]) { K.b.beginPath(); K.b.arc(cx + sg * bw * 0.55, top + H * 0.1, 3.2, 0, Math.PI * 2); K.b.fill(); }
  K.g.strokeStyle = gray(0.55); K.g.lineWidth = 3; K.g.beginPath(); K.g.moveTo(cx, top + H * 0.14); K.g.lineTo(cx, top + H * 0.7); K.g.stroke();
  K.g.strokeStyle = gray(0.75); K.g.lineWidth = 1.2; for (let i = 1; i < 6; i++) { const y = top + H * (0.15 + i * 0.09); K.g.beginPath(); K.g.moveTo(cx - bw * 0.8, y); K.g.quadraticCurveTo(cx, y - 7, cx + bw * 0.8, y); K.g.stroke(); }
  fillAll(K.a, 0.5, w, h); K.a.fillStyle = gray(0.95); tail(K.a); K.a.fill(); fins(K.a);
};
// manta (Terumbu, siluet pahlawan): pari manta tampak atas, KEPALA DI ATAS sel; sayap lebar menyapu ke belakang, sepasang sirip
// kepala, ekor cambuk tipis di bawah; punggung nila gelap dengan bercak bahu putih (chevron), tepi toska berpendar (siluet terbaca
// di depan langit maupun tanah)
DRAW.manta = function (K, w, h) {
  const cx = w / 2, m = SPREAD + 4;
  const shape = (ctx) => { ctx.beginPath(); ctx.moveTo(cx - 20, m + 30);
    ctx.quadraticCurveTo(cx - 26, m + 12, cx - 15, m + 6); ctx.quadraticCurveTo(cx - 9, m + 16, cx - 8, m + 26);   // sirip kepala kiri
    ctx.quadraticCurveTo(cx, m + 22, cx + 8, m + 26);                                                              // tepi mulut
    ctx.quadraticCurveTo(cx + 9, m + 16, cx + 15, m + 6); ctx.quadraticCurveTo(cx + 26, m + 12, cx + 20, m + 30);  // sirip kepala kanan
    ctx.bezierCurveTo(cx + 60, m + 40, cx + 100, m + 70, w - m, m + 108);                                          // tepi depan sayap kanan
    ctx.bezierCurveTo(w - m - 30, m + 112, cx + 50, m + 120, cx + 22, m + 160);                                    // tepi belakang sayap kanan
    ctx.quadraticCurveTo(cx + 10, m + 172, cx + 4, m + 176); ctx.lineTo(cx - 4, m + 176); ctx.quadraticCurveTo(cx - 10, m + 172, cx - 22, m + 160);
    ctx.bezierCurveTo(cx - 50, m + 120, m + 30, m + 112, m, m + 108); ctx.bezierCurveTo(cx - 100, m + 70, cx - 60, m + 40, cx - 20, m + 30); ctx.closePath(); };
  K.s.fillStyle = '#fff'; shape(K.s); K.s.fill();
  K.s.strokeStyle = '#fff'; K.s.lineWidth = 3; K.s.lineCap = 'round'; K.s.beginPath(); K.s.moveTo(cx, m + 174); K.s.quadraticCurveTo(cx + 3, m + 205, cx - 2, h - m); K.s.stroke(); // ekor cambuk
  fillAll(K.b, 0.95, w, h);
  K.b.strokeStyle = gray(0.33); K.b.lineWidth = 6; K.b.lineJoin = 'round'; shape(K.b); K.b.stroke();                  // tepi toska
  K.b.fillStyle = gray(0.03); for (const sg of [-1, 1]) { K.b.beginPath(); K.b.moveTo(cx + sg * 14, m + 44); K.b.quadraticCurveTo(cx + sg * 46, m + 52, cx + sg * 64, m + 84); K.b.quadraticCurveTo(cx + sg * 40, m + 66, cx + sg * 12, m + 60); K.b.closePath(); K.b.fill(); } // bercak bahu putih
  K.g.strokeStyle = gray(0.5); K.g.lineWidth = 2; K.g.beginPath(); K.g.moveTo(cx - 9, m + 30); K.g.quadraticCurveTo(cx, m + 27, cx + 9, m + 30); K.g.stroke();  // mulut
  for (let i = 0; i < 4; i++) for (const sg of [-1, 1]) { K.g.beginPath(); K.g.moveTo(cx + sg * (16 + i * 4), m + 100 + i * 6); K.g.lineTo(cx + sg * (22 + i * 4), m + 104 + i * 6); K.g.stroke(); } // celah insang
  K.g.strokeStyle = gray(0.7); K.g.lineWidth = 3; K.g.beginPath(); K.g.moveTo(cx, m + 40); K.g.lineTo(cx, m + 170); K.g.stroke();  // punggung
  fillAll(K.a, 0.1, w, h); K.a.strokeStyle = gray(0.85); K.a.lineWidth = 6; K.a.lineJoin = 'round'; shape(K.a); K.a.stroke();
  K.a.fillStyle = gray(0.35); for (const sg of [-1, 1]) { K.a.beginPath(); K.a.moveTo(cx + sg * 14, m + 44); K.a.quadraticCurveTo(cx + sg * 46, m + 52, cx + sg * 64, m + 84); K.a.quadraticCurveTo(cx + sg * 40, m + 66, cx + sg * 12, m + 60); K.a.closePath(); K.a.fill(); }
};

// ---------- M4 (atlas halaman 2) ----------
// anyam (Rotan, dampak lite): potongan anyaman 3×3 bilah silang miring 30°, ujung bilah mencuat tidak rata dan dipotong serong →
// siluet "bintang anyam", bukan kotak; celah antar-bilah tembus. B: bilah yang di atas pada silangan madu terang, bagian bawah
// cokelat; G: serat memanjang + bayang di tepi silangan; A ±0,45
DRAW.anyam = function (K, w, h) {
  SEED = 61;
  const cx = w / 2, cy = h / 2, rot = 0.52, bw = 15, gap = 22, half = 2 * gap;
  const ca = Math.cos(rot), sa = Math.sin(rot), P = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
  // bilah: sumbu 0 = mendatar (u), 1 = tegak (v); k = −1..1; ujung a..b (sepanjang sumbu), potong serong ±
  const L = []; for (let ax = 0; ax < 2; ax++) for (let k = -1; k <= 1; k++) L.push({ ax, k, a: -(half - 2 + rnd() * 9), b: half - 2 + rnd() * 9, sa: (rnd() - 0.5) * 10, sb: (rnd() - 0.5) * 10 });
  const strip = (ctx, s, a = s.a, b = s.b, cutA = s.sa, cutB = s.sb) => { const o = s.k * gap, hw = bw / 2;
    const q = s.ax ? [[o - hw, a + cutA], [o + hw, a - cutA], [o + hw, b + cutB], [o - hw, b - cutB]] : [[a + cutA, o - hw], [a - cutA, o + hw], [b + cutB, o + hw], [b - cutB, o - hw]];
    poly(ctx, q.map(([u, v]) => P(u, v))); ctx.fill(); };
  K.s.fillStyle = '#fff'; for (const s of L) strip(K.s, s);
  fillAll(K.b, 0.62, w, h); K.b.fillStyle = gray(0.5); for (const s of L) strip(K.b, s);
  fillAll(K.a, 0.4, w, h);
  // silangan: bilah yang di atas (anyaman 1/1 bergantian) digambar terang + bayang di kedua tepinya (kanal detail)
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const hTop = ((i + j) & 1) === 0, top = hTop ? L[j + 1] : L[4 + i], o = hTop ? i * gap : j * gap, m = 15; // silangan (u = i·gap, v = j·gap)
    K.b.fillStyle = gray(0.16); strip(K.b, top, o - m, o + m, 0, 0);
    K.a.fillStyle = gray(0.52); strip(K.a, top, o - m, o + m, 0, 0);
    K.g.fillStyle = gray(0.55); for (const e of [-1, 1]) strip(K.g, top, o + e * m - 1.5, o + e * m + 1.5, 0, 0);
  }
  K.g.strokeStyle = gray(0.78); K.g.lineWidth = 1; // serat memanjang
  for (const s of L) for (const f of [-0.25, 0.1, 0.3]) { const o = s.k * gap + f * bw; const [x0, y0] = s.ax ? P(o, s.a) : P(s.a, o), [x1, y1] = s.ax ? P(o, s.b) : P(s.b, o); K.g.beginPath(); K.g.moveTo(x0, y0); K.g.lineTo(x1, y1); K.g.stroke(); }
};
// phinisi (siluet pahlawan, 384²): kapal tampak samping, haluan di KANAN. Lambung sabit (±300 px) dengan buritan bertingkat di kiri
// & cucur (bowsprit) di kanan; dua tiang (depan lebih tinggi); tujuh layar: tiga layar depan segitiga ke cucur, dua layar utama
// trapesium (gaff) di belakang tiap tiang, dua layar pucuk segitiga di atasnya. Celah antar-layar ≥ 4 px. Poros kartu = tengah
// lunas (tengah tepi bawah sel). B: layar 0,1–0,2, tali 0,4, lambung 0,6–0,75, kuningan 1,0; A: layar 0,5, lambung 0,1; G: jahitan
// panel layar, papan lambung
DRAW.phinisi = function (K, w, h) {
  const m = SPREAD + 4, deck = 292, keel = h - m - 6, mx1 = 236, mx2 = 130, mw = 6; // tiang depan / belakang (x tengah)
  const hull = (ctx) => { ctx.beginPath(); ctx.moveTo(40, 268); ctx.lineTo(92, 270); ctx.lineTo(96, deck - 4); ctx.lineTo(300, deck - 2);
    ctx.quadraticCurveTo(336, deck - 6, 352, 270); ctx.lineTo(358, 274); ctx.bezierCurveTo(350, 312, 318, 340, 262, keel - 4);
    ctx.quadraticCurveTo(192, keel + 2, 120, keel - 6); ctx.bezierCurveTo(78, 336, 52, 310, 36, 282); ctx.closePath(); };
  const sails = [ // [titik…, b ramp]
    [[[250, 36], [372, 246], [332, 244]], 0.12], [[[248, 74], [326, 250], [294, 252]], 0.14], [[[246, 112], [288, 254], [260, 258]], 0.16], // layar depan
    [[[228, 128], [150, 98], [146, 262], [228, 262]], 0.1], [[[122, 150], [54, 126], [54, 264], [122, 264]], 0.12],                        // layar utama
    [[[228, 34], [228, 118], [160, 90]], 0.18], [[[122, 70], [122, 140], [64, 118]], 0.2],                                                // layar pucuk
  ];
  const sailPath = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
  // siluet
  K.s.fillStyle = '#fff'; hull(K.s); K.s.fill();
  for (const [pts] of sails) { sailPath(K.s, pts); K.s.fill(); }
  for (const [x, top] of [[mx1, 22], [mx2, 58]]) K.s.fillRect(x - mw / 2, top, mw, deck - top);
  K.s.strokeStyle = '#fff'; K.s.lineCap = 'round'; K.s.lineWidth = 6; K.s.beginPath(); K.s.moveTo(334, 282); K.s.lineTo(374, 246); K.s.stroke(); // cucur
  K.s.lineWidth = 4; K.s.beginPath(); K.s.moveTo(mx1, 26); K.s.lineTo(mx2, 62); K.s.stroke(); // tali antar-tiang
  for (const [x, y] of [[mx1, 22], [mx2, 58]]) { K.s.beginPath(); K.s.moveTo(x, y); K.s.lineTo(x - 26, y + 7); K.s.lineTo(x, y + 13); K.s.fill(); } // panji
  // ramp: dasar = jati; layar krem; tiang & cucur jati terang; panji kuningan; garis kuningan sepanjang geladak
  fillAll(K.b, 0.62, w, h);
  const hg = K.b.createLinearGradient(0, deck - 30, 0, keel); hg.addColorStop(0, gray(0.6)); hg.addColorStop(1, gray(0.76)); K.b.fillStyle = hg; hull(K.b); K.b.fill();
  for (const [pts, bv] of sails) { K.b.fillStyle = gray(bv); sailPath(K.b, pts); K.b.fill(); }
  K.b.fillStyle = gray(0.58); for (const [x, top] of [[mx1, 22], [mx2, 58]]) K.b.fillRect(x - mw / 2, top + 14, mw, deck - top - 14);
  K.b.strokeStyle = gray(0.42); K.b.lineWidth = 4; K.b.beginPath(); K.b.moveTo(mx1, 26); K.b.lineTo(mx2, 62); K.b.stroke();
  K.b.fillStyle = gray(1); for (const [x, y] of [[mx1, 22], [mx2, 58]]) { K.b.beginPath(); K.b.moveTo(x + 2, y); K.b.lineTo(x - 26, y + 7); K.b.lineTo(x + 2, y + 13); K.b.fill(); }
  K.b.strokeStyle = gray(1); K.b.lineWidth = 4; K.b.beginPath(); K.b.moveTo(96, deck + 4); K.b.lineTo(300, deck + 6); K.b.quadraticCurveTo(334, deck + 2, 352, 278); K.b.stroke(); // list kuningan
  K.b.fillStyle = gray(0.86); for (let i = 0; i < 4; i++) K.b.fillRect(50 + i * 11, 278, 6, 8); // jendela buritan
  // emisi: layar berpendar lembut, lambung hampir mati, list kuningan sedang
  fillAll(K.a, 0.1, w, h); for (const [pts] of sails) { K.a.fillStyle = gray(0.5); sailPath(K.a, pts); K.a.fill(); }
  K.a.strokeStyle = gray(0.45); K.a.lineWidth = 4; K.a.beginPath(); K.a.moveTo(96, deck + 4); K.a.lineTo(300, deck + 6); K.a.stroke();
  // detail: jahitan panel layar (garis sejajar kaki layar) + papan lambung
  K.g.strokeStyle = gray(0.66); K.g.lineWidth = 1.6;
  for (const [pts] of sails) { K.g.save(); sailPath(K.g, pts); K.g.clip(); const ys = pts.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let y = y0 + 14; y < y1 - 4; y += 14) { K.g.beginPath(); K.g.moveTo(0, y); K.g.lineTo(w, y + 3); K.g.stroke(); } K.g.restore(); }
  K.g.save(); hull(K.g); K.g.clip(); K.g.strokeStyle = gray(0.55); K.g.lineWidth = 2;
  for (let y = deck + 14; y < keel; y += 11) { K.g.beginPath(); K.g.moveTo(20, y - 12); K.g.quadraticCurveTo(192, y + 8, 370, y - 30); K.g.stroke(); } K.g.restore();
};
// layar (Phinisi): satu layar trapesium menggembung ke kanan, bom di bawah, tiang pendek dari pangkal tengah-bawah
DRAW.layar = function (K, w, h) {
  const m = SPREAD + 3, cx = w / 2, boom = h - m - 34, top = m + 4;
  const sail = (ctx) => { ctx.beginPath(); ctx.moveTo(cx - 30, top); ctx.lineTo(cx + 20, top + 6); ctx.bezierCurveTo(cx + 52, top + 70, cx + 54, boom - 70, cx + 44, boom - 6);
    ctx.lineTo(cx - 40, boom - 6); ctx.bezierCurveTo(cx - 30, boom - 80, cx - 36, top + 60, cx - 30, top); ctx.closePath(); };
  K.s.fillStyle = '#fff'; sail(K.s); K.s.fill(); K.s.fillRect(cx - 48, boom - 4, 98, 7); K.s.fillRect(cx - 3, boom, 6, h - m - boom);
  fillAll(K.b, 0.6, w, h); const g = K.b.createLinearGradient(cx - 40, 0, cx + 50, 0); g.addColorStop(0, gray(0.2)); g.addColorStop(0.6, gray(0.08)); g.addColorStop(1, gray(0.16));
  K.b.fillStyle = g; sail(K.b); K.b.fill();
  K.g.save(); sail(K.g); K.g.clip(); K.g.strokeStyle = gray(0.66); K.g.lineWidth = 1.6; for (let y = top + 18; y < boom - 8; y += 18) { K.g.beginPath(); K.g.moveTo(0, y); K.g.lineTo(w, y + 4); K.g.stroke(); } K.g.restore();
  fillAll(K.a, 0.1, w, h); K.a.fillStyle = gray(0.5); sail(K.a); K.a.fill();
};
// tali (Phinisi): gulungan tali 2,5 lilit berlubang tengah, satu ujung terurai ke kiri-bawah; pilinan di kanal detail
DRAW.tali = function (K, w, h) {
  const cx = w / 2, cy = h / 2 - 4, r0 = 12, r1 = 44, turns = 2.5, N = 120, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = -Math.PI / 2 + t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  const end = pts[N], tail = [[end[0] - 6, end[1] + 16], [end[0] - 2, end[1] + 34], [end[0] + 10, h - SPREAD - 6]];
  const path = (ctx) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.bezierCurveTo(...tail[0], ...tail[1], ...tail[2]); };
  for (const [ctx, col, lw] of [[K.s, '#fff', 9], [K.b, gray(0.4), 9], [K.a, gray(0.3), 9]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; path(ctx); ctx.stroke(); }
  fillAll(K.a, 0, w, h); K.a.strokeStyle = gray(0.3); K.a.lineWidth = 9; path(K.a); K.a.stroke();
  // ujung terurai: tiga helai tipis memencar
  const [ex, ey] = tail[2]; for (const [ctx, col] of [[K.s, '#fff'], [K.b, gray(0.36)]]) { ctx.strokeStyle = col; ctx.lineWidth = 4; for (const dx of [-12, 0, 13]) { ctx.beginPath(); ctx.moveTo(ex, ey - 8); ctx.quadraticCurveTo(ex + dx * 0.4, ey, ex + dx, ey + 4); ctx.stroke(); } }
  K.g.strokeStyle = gray(0.5); K.g.lineWidth = 1.6; // pilinan: garis miring pendek sepanjang tali
  for (let i = 2; i < N; i += 2) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i + 1], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, [x, y] = pts[i];
    K.g.beginPath(); K.g.moveTo(x - nx * 4 - dx / L * 2, y - ny * 4 - dy / L * 2); K.g.lineTo(x + nx * 4 + dx / L * 2, y + ny * 4 + dy / L * 2); K.g.stroke(); }
};

// bulu_surai (Cendrawasih, 256×512): surai sisi burung cendrawasih. Tangkai tipis dari tengah-bawah, naik lalu MELENGKUNG KE KANAN
// sel dan menjuntai; serat barb panjang terurai menjuntai ke bawah-luar, makin jarang ke ujung. Inti bendera tipis di sekitar
// tangkai memberi massa (siluet tetap terbaca dari jauh). Garis siluet ≥ 4 px. B: jingga di pangkal → kuning → putih di ujung;
// A: ujung lebih menyala. Kipas kiri dipancarkan dengan sumbu samping terbalik (fxlib.js surai) → gambar tercermin
DRAW.bulu_surai = function (K, w, h) {
  SEED = 71;
  const m = SPREAD + 4, P = [[92, h - m], [80, 140], [190, -150], [w - m - 12, 250]];
  const B = (t) => { const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map((j) => k[0] * P[0][j] + k[1] * P[1][j] + k[2] * P[2][j] + k[3] * P[3][j]); };
  const N = 90, S = []; for (let i = 0; i <= N; i++) S.push(B(i / N));
  const bOf = (t) => Math.max(0.05, 0.62 - 0.5 * t); // pangkal jingga → kuning → krem di ujung tangkai
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  fillAll(K.b, 0.5, w, h); fillAll(K.a, 0.3, w, h);
  const strand = (x0, y0, mx, my, ex, ey, b0, b1, lw) => {
    const gb = K.b.createLinearGradient(x0, y0, ex, ey); gb.addColorStop(0, gray(b0)); gb.addColorStop(1, gray(b1));
    const ga = K.a.createLinearGradient(x0, y0, ex, ey); ga.addColorStop(0, gray(0.35)); ga.addColorStop(1, gray(0.8));
    for (const [ctx, col, k] of [[K.s, '#fff', 1], [K.b, gb, 1.1], [K.a, ga, 1.1], [K.g, gray(0.68 + 0.25 * rnd()), 0.3]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke(); }
  };
  // pangkal tangkai: serat pendek jarang memancar ke atas-luar
  for (let i = 0; i < 16; i++) { const t = 0.06 + 0.3 * i / 15, [x0, y0] = B(t), sg = i & 1 ? 1 : -1, L = 26 + 30 * t + 10 * rnd();
    strand(x0, y0, x0 + sg * L * 0.6, y0 - L * 0.2, cl(x0 + sg * L, m, w - m), y0 - L * 0.55, bOf(t), bOf(t) - 0.15, 4.2); }
  // tirai serat menjuntai dari lengkung tangkai (ke bawah, sedikit melebar keluar); rapat di awal lengkung, jarang ke ujung
  const NB = 46;
  for (let i = 0; i < NB; i++) {
    const t = 0.36 + 0.64 * Math.pow(i / (NB - 1), 1.45), [x0, y0] = B(t), u = (t - 0.36) / 0.64;
    const L = (90 + 110 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15))) * (0.85 + 0.3 * rnd()), out = 0.12 + 0.3 * u;
    const ex = cl(x0 + L * out + (rnd() - 0.5) * 14, m, w - m), ey = cl(y0 + L, m, h - m), mx = x0 + L * out * 0.15 + (rnd() - 0.5) * 18, my = y0 + L * 0.55;
    strand(x0, y0, mx, my, ex, ey, bOf(t), 0.22, 4.2); // ujung serat kuning-krem (bukan putih polos)
  }
  // inti bendera di sekitar tangkai (meruncing ke kedua ujung) + tangkai
  for (const [ctx, colf, k] of [[K.s, () => '#fff', 1], [K.b, (t) => gray(bOf(t)), 1.15], [K.a, (t) => gray(0.4 + 0.35 * t), 1.15]]) {
    ctx.lineCap = 'round';
    for (let i = 0; i < N; i++) { const t = i / N, ww = (5 + 12 * Math.sin(Math.PI * Math.min(1, t * 1.2))) * k; ctx.strokeStyle = colf(t); ctx.lineWidth = Math.max(4, ww); ctx.beginPath(); ctx.moveTo(...S[i]); ctx.lineTo(...S[i + 1]); ctx.stroke(); }
  }
  K.g.strokeStyle = gray(0.55); K.g.lineWidth = 2; K.g.beginPath(); S.forEach(([x, y], i) => (i ? K.g.lineTo(x, y) : K.g.moveTo(x, y))); K.g.stroke(); // rakis
};
// cendrawasih (siluet pahlawan, 256²): burung tampak atas, KEPALA DI ATAS sel (kartu mode 7 `helix`: ujung atas memimpin gerak).
// Kepala kuning bermahkota + paruh, kerongkongan zamrud, badan kecil marun, sayap setengah terbuka (berjari bulu), surai sisi emas
// mengalir ke bawah sel memutih di ujung, dua kawat ekor berujung ikal. Hanya burung hidup dan bulunya (tanpa hiasan kepala adat).
DRAW.cendrawasih = function (K, w, h) {
  SEED = 73;
  const cx = w / 2, m = SPREAD + 4, hy = m + 30, by = m + 92;
  const wing = (ctx, sg) => { ctx.beginPath(); ctx.moveTo(cx + sg * 14, by - 30); ctx.bezierCurveTo(cx + sg * 50, by - 52, cx + sg * 92, by - 50, w / 2 + sg * (w / 2 - m - 2), by - 30);
    let px = w / 2 + sg * (w / 2 - m - 2), py = by - 30; for (let i = 0; i < 4; i++) { const u = (i + 1) / 4, x = cx + sg * ((w / 2 - m - 2) * (1 - u) + 30 * u), y = by - 30 + 44 * u; ctx.quadraticCurveTo((px + x) / 2 + sg * 10, (py + y) / 2 + 8, x, y); px = x; py = y; } // jari bulu primer membulat
    ctx.quadraticCurveTo(cx + sg * 22, by + 14, cx + sg * 10, by - 6); ctx.closePath(); };
  const body = (ctx) => { ctx.beginPath(); ctx.ellipse(cx, by, 21, 40, 0, 0, Math.PI * 2); ctx.fill(); };
  const plumes = [];
  for (let i = 0; i < 15; i++) { const u = i / 14 - 0.5, x1 = cx + u * 170 + (rnd() - 0.5) * 10, y1 = h - m - 6 - Math.abs(u) * 40 - rnd() * 10; plumes.push([cx + u * 22, by + 26, cx + u * 60, by + 70, x1, y1]); }
  const plume = (ctx, [x0, y0, mx, my, x1, y1]) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); };
  const wires = (ctx) => { for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + sg * 4, by + 30); ctx.bezierCurveTo(cx + sg * 10, by + 80, cx + sg * 40, by + 100, cx + sg * 50, h - m - 26); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + sg * 58, h - m - 22, 8, Math.PI, Math.PI * 2.7 * (sg > 0 ? 1 : 1)); ctx.stroke(); } };
  // siluet
  K.s.fillStyle = '#fff'; K.s.strokeStyle = '#fff'; K.s.lineCap = 'round';
  for (const sg of [-1, 1]) { wing(K.s, sg); K.s.fill(); }
  K.s.lineWidth = 7; for (const p of plumes) plume(K.s, p);
  K.s.lineWidth = 4; wires(K.s);
  body(K.s); K.s.beginPath(); K.s.arc(cx, hy, 15, 0, Math.PI * 2); K.s.fill();
  K.s.beginPath(); K.s.moveTo(cx - 5, hy - 12); K.s.lineTo(cx, hy - 27); K.s.lineTo(cx + 5, hy - 12); K.s.fill(); // paruh
  // ramp
  fillAll(K.b, 0.8, w, h);
  K.b.fillStyle = gray(0.76); for (const sg of [-1, 1]) { wing(K.b, sg); K.b.fill(); }
  K.b.lineCap = 'round'; plumes.forEach((p, i) => { const g = K.b.createLinearGradient(p[0], p[1], p[4], p[5]); g.addColorStop(0, gray(0.5)); g.addColorStop(0.5, gray(0.36)); g.addColorStop(1, gray(0.04)); K.b.strokeStyle = g; K.b.lineWidth = 7.5; plume(K.b, p); });
  K.b.strokeStyle = gray(0.82); K.b.lineWidth = 4.5; wires(K.b);
  K.b.fillStyle = gray(0.8); body(K.b);
  K.b.fillStyle = gray(0.42); K.b.beginPath(); K.b.arc(cx, hy, 15, 0, Math.PI * 2); K.b.fill();                       // kepala kuning
  K.b.fillStyle = gray(1); K.b.beginPath(); K.b.ellipse(cx, hy + 20, 13, 10, 0, 0, Math.PI * 2); K.b.fill();              // kerongkongan zamrud
  K.b.fillStyle = gray(0.3); K.b.beginPath(); K.b.moveTo(cx - 5, hy - 12); K.b.lineTo(cx, hy - 27); K.b.lineTo(cx + 5, hy - 12); K.b.fill();
  // emisi: surai & kerongkongan menyala, badan redup
  fillAll(K.a, 0.12, w, h); K.a.strokeStyle = gray(0.55); K.a.lineWidth = 7.5; K.a.lineCap = 'round'; for (const p of plumes) plume(K.a, p);
  K.a.fillStyle = gray(0.85); K.a.beginPath(); K.a.ellipse(cx, hy + 20, 13, 10, 0, 0, Math.PI * 2); K.a.fill();
  // detail: jari bulu sayap
  K.g.strokeStyle = gray(0.6); K.g.lineWidth = 1.6;
  for (const sg of [-1, 1]) for (let i = 0; i < 6; i++) { const u = i / 5; K.g.beginPath(); K.g.moveTo(cx + sg * 16, by - 22 + u * 18); K.g.lineTo(cx + sg * (90 - 50 * u), by - 40 + u * 50); K.g.stroke(); }
};

// api_biru (Api Biru, 128×256): tiga lidah api tipis dari satu pangkal di tengah-bawah, tengah tertinggi, ujung runcing meliuk
// (bukan lidah_api Magma yang gemuk berkobar). B: putih-sian di pangkal → biru → nila di ujung; A kuat (lidah aditif)
DRAW.api_biru = function (K, w, h) {
  const cx = w / 2, m = SPREAD + 3, bot = h - m, top = m;
  const tongue = (ctx, ox, tipx, tipy, hw, k = 1) => { const bx = cx + ox, by = bot - 4;
    ctx.beginPath(); ctx.moveTo(bx - hw * k, by);
    ctx.bezierCurveTo(bx - hw * 1.3 * k, by - (by - tipy) * 0.35, tipx - hw * 0.9 * k, tipy + (by - tipy) * 0.45, tipx, tipy);
    ctx.bezierCurveTo(tipx + hw * 0.35 * k, tipy + (by - tipy) * 0.4, bx + hw * 1.2 * k, by - (by - tipy) * 0.3, bx + hw * k, by);
    ctx.quadraticCurveTo(bx, by + 5, bx - hw * k, by); ctx.fill(); };
  const T = [[-12, cx - 36, top + 92, 10], [12, cx + 34, top + 70, 10], [0, cx + 6, top, 15]]; // kiri, kanan, tengah (tertinggi)
  K.s.fillStyle = '#fff'; for (const t of T) tongue(K.s, ...t);
  vgrad(K.b, w, h, [[0, 0.92], [0.35, 0.66], [0.7, 0.4], [0.9, 0.12], [1, 0.02]]);
  K.b.fillStyle = gray(0.06); for (const t of T) tongue(K.b, t[0], t[1], t[2] + (bot - t[2]) * 0.55, t[3] * 0.45); // inti terang di pangkal
  vgrad(K.a, w, h, [[0, 0.7], [0.5, 0.9], [1, 1]]);
  K.g.strokeStyle = gray(0.72); K.g.lineWidth = 2; for (const [ox, tx, ty] of T) { K.g.beginPath(); K.g.moveTo(cx + ox, bot - 8); K.g.quadraticCurveTo(cx + ox - 4, (bot + ty) / 2, tx, ty + 14); K.g.stroke(); }
};
// belerang (Api Biru, 128²): gugus 5 prisma belerang pendek bersudut memancar dari satu titik di tengah-bawah (pangkal kartu
// `grow`); tiap prisma dua sisi (terang/gelap) + ujung piramida pendek. B: sisi terang krem-kuning, sisi gelap kuning tua; A rendah
DRAW.belerang = function (K, w, h) {
  const m = SPREAD + 3, ox = w / 2, oy = h - m - 2;
  fillAll(K.b, 0.4, w, h); fillAll(K.a, 0.28, w, h);
  const prism = (ang, len, hw) => {
    const c = Math.cos(ang), s = Math.sin(ang), T = (x, y) => [ox + x * c + y * s, oy + x * s - y * c];
    const P = [T(-hw, 0), T(-hw, len * 0.78), T(-hw * 0.2, len), T(hw, len * 0.8), T(hw, 0)];
    K.s.fillStyle = '#fff'; poly(K.s, P); K.s.fill();
    K.b.fillStyle = gray(0.12); poly(K.b, [T(-hw, 0), T(-hw, len * 0.78), T(-hw * 0.2, len), T(-hw * 0.1, len * 0.74), T(-hw * 0.1, 0)]); K.b.fill();
    K.b.fillStyle = gray(0.5); poly(K.b, [T(-hw * 0.1, 0), T(-hw * 0.1, len * 0.74), T(-hw * 0.2, len), T(hw, len * 0.8), T(hw, 0)]); K.b.fill();
    K.b.fillStyle = gray(0.02); poly(K.b, [T(-hw, len * 0.78), T(-hw * 0.2, len), T(-hw * 0.1, len * 0.74)]); K.b.fill();
    K.a.fillStyle = gray(0.5); poly(K.a, [T(-hw, len * 0.6), T(-hw, len * 0.78), T(-hw * 0.2, len), T(-hw * 0.1, len * 0.74), T(-hw * 0.1, len * 0.6)]); K.a.fill();
    K.g.strokeStyle = gray(0.4); K.g.lineWidth = 2; K.g.beginPath(); K.g.moveTo(...T(-hw * 0.1, 0)); K.g.lineTo(...T(-hw * 0.1, len * 0.74)); K.g.lineTo(...T(-hw * 0.2, len)); K.g.stroke();
  };
  const H = oy - m;
  prism(-0.95, H * 0.5, 9); prism(0.9, H * 0.56, 9); prism(-0.42, H * 0.82, 11); prism(0.38, H * 0.74, 10); prism(0.02, H * 0.98, 13);
};

// piring (Tari Piring, 256²): piring porselen tampak depan — bibir emas (B 1,0), pita kobalt lebar (≥ 25 % jari-jari) bersulur putih
// simetri 8, cekungan glasir putih (B ~0,08) dengan medali kobalt 8 kelopak di tengah. Terbaca sebagai piring dari jauh (cincin
// biru di tepi + titik biru di tengah), bukan mangkuk/koin emas
DRAW.piring = function (K, w, h) {
  const cx = w / 2, cy = h / 2, R = w / 2 - SPREAD - 3, rb = R * 0.92, r1 = R * 0.62, TAU = Math.PI * 2;
  const disc = (ctx, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); };
  disc(K.s, R, '#fff');
  disc(K.b, R, gray(1.0)); disc(K.b, rb, gray(0.72)); disc(K.b, r1, gray(0.08));         // bibir emas, pita kobalt, cekungan glasir
  disc(K.a, R, gray(0.75)); disc(K.a, rb, gray(0.3)); disc(K.a, r1, gray(0.18));
  // sulur putih di pita: 8 lengkung S simetri + titik
  K.b.strokeStyle = gray(0.12); K.b.lineCap = 'round'; K.b.lineWidth = 4.5; K.b.fillStyle = gray(0.12);
  const rm = (rb + r1) / 2, rw = (rb - r1) / 2;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, a2 = a + TAU / 16;
    const P = (r, t) => [cx + Math.cos(t) * r, cy + Math.sin(t) * r];
    K.b.beginPath(); K.b.moveTo(...P(rm - rw * 0.55, a - 0.18)); K.b.bezierCurveTo(...P(rm + rw * 0.9, a - 0.08), ...P(rm - rw * 0.9, a + 0.12), ...P(rm + rw * 0.55, a + 0.22)); K.b.stroke();
    K.b.beginPath(); K.b.arc(...P(rm, a2), 5.5, 0, TAU); K.b.fill();
  }
  // medali tengah: 8 kelopak kobalt + pusat emas
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; K.b.fillStyle = gray(0.7); K.b.beginPath(); K.b.ellipse(cx + Math.cos(a) * R * 0.16, cy + Math.sin(a) * R * 0.16, R * 0.13, R * 0.055, a, 0, TAU); K.b.fill(); }
  disc(K.b, R * 0.07, gray(1.0)); disc(K.a, R * 0.07, gray(0.7));
  // G: sorot glasir (lengkung terang kiri-atas) + garis tepi pita
  K.g.strokeStyle = gray(0.5); K.g.lineWidth = 2; for (const r of [rb, r1]) { K.g.beginPath(); K.g.arc(cx, cy, r, 0, TAU); K.g.stroke(); }
  K.g.strokeStyle = gray(0.8); K.g.lineWidth = 6; K.g.beginPath(); K.g.arc(cx, cy, r1 * 0.8, Math.PI * 1.1, Math.PI * 1.45); K.g.stroke();
};

// ---------- M5 ----------
// celup (Sasirangan, 128², dampak lite v2): percik zat warna tampak depan — gumpal tak beraturan bertepi gerigi lancip TAK sama
// besar (8 gigi, dalam ≥ 10 px) + dua cipratan lepas; di dalamnya tiga pita zigzag melintang (gigi acak rancangan sendiri, lebar
// ≥ 13 px): B 0,2 kuning, 0,4 magenta, 0,8 hijau di atas dasar nila B 1,0. G: jelujur putus-putus di tepi pita. A 0,5 merata
DRAW.celup = function (K, w, h) {
  SEED = 137;
  const cx = w / 2, cy = h / 2, TAU = Math.PI * 2, N = 8, P = [], drops = [];
  for (let i = 0; i < N; i++) {
    const a0 = i / N * TAU + (rnd() - 0.5) * 0.25, a1 = a0 + TAU / N * (0.42 + 0.16 * rnd()), rv = 31 + 3 * rnd(), rt = 43 + 7 * rnd();
    P.push([cx + Math.cos(a0) * rv, cy + Math.sin(a0) * rv], [cx + Math.cos(a1) * rt, cy + Math.sin(a1) * rt]);
    if (i === 2 || i === 6) drops.push([cx + Math.cos(a0) * 45, cy + Math.sin(a0) * 45, 4 + 1.5 * rnd()]);
  }
  K.s.fillStyle = '#fff'; poly(K.s, P); K.s.fill();
  for (const [x, y, r] of drops) { K.s.beginPath(); K.s.arc(x, y, r, 0, TAU); K.s.fill(); }
  fillAll(K.b, 1.0, w, h); fillAll(K.a, 0.5, w, h);
  // pita zigzag: tepi atas & bawah berupa gigi acak (lebar gigi 9–17 px, tinggi 4–7 px), lebar pita 13–16 px
  const zig = (y0) => { const pts = []; let x = -4, up = rnd() < 0.5; while (x < w + 8) { pts.push([x, y0 + (up ? -1 : 1) * (2 + 3.5 * rnd())]); x += 9 + 8 * rnd(); up = !up; } return pts; };
  for (const [yc, bv] of [[38, 0.2], [64, 0.4], [90, 0.8]]) {
    const top = zig(yc - 7), wd = 13 + 3 * rnd(), bot = top.map(([x, y]) => [x, y + wd]);
    K.b.fillStyle = gray(bv); poly(K.b, [...top, ...bot.reverse()]); K.b.fill(); bot.reverse();
    K.g.strokeStyle = gray(0.45); K.g.lineWidth = 2; K.g.setLineDash([4, 4]);
    for (const L of [top, bot]) { K.g.beginPath(); L.forEach(([x, y], i) => { const yy = y + (L === top ? -3 : 3); i ? K.g.lineTo(x, yy) : K.g.moveTo(x, yy); }); K.g.stroke(); }
    K.g.setLineDash([]);
  }
};

// gebyok (Jepara, 256², siluet pahlawan): gerbang kayu tampak depan — dua tiang (34 px) berpangkal di bawah sel, ambang atas
// tebal, mahkota tiga daun ukir di atas ambang (tengah tertinggi), LUBANG PINTU tembus di tengah (50 % lebar, 51 % tinggi sel,
// terbuka ke bawah). Tiang & ambang berlubang kerawang tetes (≥ 12 px). B: tiang 0,5, relief puncak 0,2, celah 0,9–1,0, tepi
// luar 0,25 (garis luar terang di depan tanah/tembok cokelat). A 0,25 hanya di puncak relief. G: serat tegak + tepi relief.
// Ukiran sulur-daun rancangan sendiri; tanpa tokoh, kaligrafi, atau motif keraton tertentu
DRAW.gebyok = function (K, w, h) {
  SEED = 151;
  const m = SPREAD + 3, bot = h - m, x0 = 30, x1 = w - 30, pw = 34, lt = 86, lb = 110, cx = w / 2, TAU = Math.PI * 2;
  // daun mahkota: tetes runcing ke atas, ujung sedikit menggulung keluar (sg), pangkal di ambang
  const leaf = (ctx, bx, hw, top, sg) => { ctx.beginPath(); ctx.moveTo(bx - hw, lt + 2);
    ctx.bezierCurveTo(bx - hw * 1.15, lt - (lt - top) * 0.55, bx - hw * 0.2 + sg * 6, top + 10, bx + sg * hw * 0.35, top);
    ctx.bezierCurveTo(bx + hw * 0.35 + sg * 4, top + 14, bx + hw * 1.15, lt - (lt - top) * 0.5, bx + hw, lt + 2); ctx.closePath(); };
  const L3 = [[cx, 38, m, 0], [cx - 62, 30, 38, -1], [cx + 62, 30, 38, 1]];
  const body = (ctx) => { ctx.fillRect(x0, lt, x1 - x0, lb - lt); ctx.fillRect(x0, lb - 2, pw, bot - lb + 2); ctx.fillRect(x1 - pw, lb - 2, pw, bot - lb + 2);
    ctx.fillRect(x0 - 5, bot - 14, pw + 10, 14); ctx.fillRect(x1 - pw - 5, bot - 14, pw + 10, 14); ctx.fillRect(x0 - 6, lt - 6, x1 - x0 + 12, 10); // umpak & lis ambang
    for (const [bx, hw, top, sg] of L3) { leaf(ctx, bx, hw, top, sg); ctx.fill(); } };
  K.s.fillStyle = '#fff'; body(K.s);
  // ramp: tepi luar terang, badan jati, relief madu, celah gelap
  fillAll(K.b, 0.25, w, h); K.b.fillStyle = gray(0.5);
  K.b.fillRect(x0 + 4, lt + 4, x1 - x0 - 8, lb - lt - 8); K.b.fillRect(x0 + 4, lb - 4, pw - 8, bot - lb); K.b.fillRect(x1 - pw + 4, lb - 4, pw - 8, bot - lb);
  for (const [bx, hw, top, sg] of L3) { K.b.fillStyle = gray(0.42); leaf(K.b, bx, hw * 0.8, top + 9, sg); K.b.fill(); }
  // relief sulur: tiang = batang meliuk naik + daun kecil; ambang = gelombang mendatar; daun mahkota = tulang + dua urat
  const vine = (pts, lw) => { for (const [ctx, v, k] of [[K.b, 0.95, 1.7], [K.b, 0.2, 1], [K.a, 0.25, 0.8]]) { ctx.strokeStyle = gray(v); ctx.lineWidth = lw * k; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } };
  for (const px of [x0 + pw / 2, x1 - pw / 2]) {
    const P = []; for (let y = bot - 18; y > lb; y -= 4) P.push([px + 8 * Math.sin((y - lb) / 15), y]); vine(P, 4);
    for (let y = bot - 30; y > lb + 10; y -= 30) { const sg = Math.sin((y - lb) / 15) > 0 ? -1 : 1, lx = px + 8 * Math.sin((y - lb) / 15) + sg * 6;
      for (const [ctx, v] of [[K.b, 0.2], [K.a, 0.25]]) { ctx.fillStyle = gray(v); ctx.beginPath(); ctx.ellipse(lx, y - 4, 3.5, 7, sg * 0.6, 0, TAU); ctx.fill(); } }
  }
  { const P = []; for (let x = x0 + 8; x < x1 - 8; x += 4) P.push([x, (lt + lb) / 2 + 6 * Math.sin((x - x0) / 11)]); vine(P, 4); }
  for (const [bx, hw, top, sg] of L3) { const P = []; for (let k = 0; k <= 12; k++) { const u = k / 12; P.push([bx + sg * hw * 0.3 * u * u, lt - (lt - top - 12) * u]); } vine(P, 3.5);
    for (const sd of [-1, 1]) vine([[bx, lt - (lt - top) * 0.3], [bx + sd * hw * 0.45, lt - (lt - top) * 0.5], [bx + sd * hw * 0.55, lt - (lt - top) * 0.62]], 2.5); }
  // G: serat tegak di tiang, mendatar di ambang + garis tepi relief
  K.g.strokeStyle = gray(0.7); K.g.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) { const x = (i < 13 ? x0 : x1 - pw) + 3 + (i % 13) * 2.4 + rnd(); K.g.beginPath(); K.g.moveTo(x, lb); K.g.lineTo(x + rnd() * 2 - 1, bot); K.g.stroke(); }
  for (let i = 0; i < 6; i++) { const y = lt + 3 + i * 4; K.g.beginPath(); K.g.moveTo(x0, y); K.g.lineTo(x1, y + rnd() * 2 - 1); K.g.stroke(); }
  K.g.strokeStyle = gray(0.45); K.g.lineWidth = 2; K.g.strokeRect(x0 + 4, lt + 4, x1 - x0 - 8, lb - lt - 8);
  // kerawang: lubang tetes tembus di tiang (berselang dengan daun relief) & di ambang; lubang di tiap daun mahkota
  const holes = [];
  for (const px of [x0 + pw / 2, x1 - pw / 2]) for (let y = lb + 22; y < bot - 26; y += 30) holes.push([px - 4 * Math.sin((y - lb) / 15), y, 6.5, 0]);
  for (let x = x0 + 46; x < x1 - 40; x += 33) holes.push([x, (lt + lb) / 2 + 0.5, 6, 1.5708]);
  for (const [bx, hw, top] of L3) holes.push([bx, lt - (lt - top) * 0.42, hw > 30 ? 7 : 6, 0]);
  const drop = (ctx, x, y, r, rot) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath(); ctx.moveTo(0, -r * 1.6); ctx.bezierCurveTo(r * 0.9, -r * 0.5, r, r * 0.9, 0, r); ctx.bezierCurveTo(-r, r * 0.9, -r * 0.9, -r * 0.5, 0, -r * 1.6); ctx.fill(); ctx.restore(); };
  cut(K.s, () => { for (const [x, y, r, rot] of holes) drop(K.s, x, y, r, rot); }, 1);
  K.b.fillStyle = gray(0.92); for (const [x, y, r, rot] of holes) drop(K.b, x, y, r + 2.5, rot); // bibir lubang gelap
};
// ukir (Jepara, 128×256): satu daun ukir melengkung, pangkal di bawah-tengah, ujung menggulung jadi ULIR satu putaran ke kanan
// sel; tulang daun timbul (B 0,15 + A), tepi beralur gelap, dua anak daun di sisi cekung. Batang ≥ 14 px
DRAW.ukir = function (K, w, h) {
  const m = SPREAD + 3, TAU = Math.PI * 2, P = [], W = [];
  const B = (t, a, b, c, d) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
  const pA = [w / 2, h - m], pB = [26, 168], pC = [30, 74], pD = [70, 58];
  for (let i = 0; i <= 40; i++) { const t = i / 40; P.push([B(t, pA[0], pB[0], pC[0], pD[0]), B(t, pA[1], pB[1], pC[1], pD[1])]); W.push(7 + 9 * Math.sin(Math.PI * Math.min(1, t * 1.15))); }
  // ulir: satu putaran searah jarum jam mengelilingi pusat (80, 82), jari-jari menyusut 24 → 8
  const C = [82, 82], a0 = Math.atan2(pD[1] - C[1], pD[0] - C[0]), r0 = Math.hypot(pD[0] - C[0], pD[1] - C[1]);
  for (let i = 1; i <= 36; i++) { const t = i / 36, a = a0 + t * TAU, r = r0 * (1 - 0.65 * t); P.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]); W.push(8 - 3 * t); }
  const L = [], R = [];
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    L.push([P[i][0] + nx * W[i], P[i][1] + ny * W[i]]); R.push([P[i][0] - nx * W[i], P[i][1] - ny * W[i]]); }
  const shape = (ctx) => { poly(ctx, [...L, ...R.slice().reverse()]); };
  K.s.fillStyle = '#fff'; shape(K.s); K.s.fill(); K.s.beginPath(); K.s.arc(...P[P.length - 1], 5, 0, TAU); K.s.fill();
  // anak daun di sisi cekung (kanan batang)
  const kid = (ctx, i, len, ang) => { const [x, y] = P[i]; ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.45, len, -len * 0.1); ctx.quadraticCurveTo(len * 0.45, len * 0.25, 0, 0); ctx.fill(); ctx.restore(); };
  for (const [i, len, ang] of [[12, 30, -0.5], [22, 26, -0.15]]) kid(K.s, i, len, ang);
  fillAll(K.b, 0.42, w, h);
  K.b.fillStyle = gray(0.3); for (const [i, len, ang] of [[12, 30, -0.5], [22, 26, -0.15]]) kid(K.b, i, len * 0.8, ang);
  K.b.strokeStyle = gray(0.9); K.b.lineWidth = 3.5; K.b.lineJoin = 'round'; shape(K.b); K.b.stroke(); // tepi beralur
  for (const [ctx, v, lw] of [[K.b, 0.15, 3.5], [K.a, 0.25, 3], [K.g, 0.6, 1.2]]) { ctx.strokeStyle = gray(v); ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); P.slice(2, -4).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
  K.g.strokeStyle = gray(0.55); K.g.lineWidth = 1.5; for (let i = 6; i < 38; i += 4) { const [x, y] = P[i], [lx, ly] = L[i]; K.g.beginPath(); K.g.moveTo(x, y); K.g.lineTo(lx * 0.8 + x * 0.2, ly * 0.8 + y * 0.2 - 4); K.g.stroke(); }
};
// serutan (Jepara, 128²): pita kayu tipis menggulung 1,75 putaran (lebar pita 11 px), ujung luar terurai jadi tiga helai.
// B pucat 0,05–0,2 + bayang sisi dalam gulungan B 0,7 (cap dampak: warna gelap wajib, §1.3); G serat
DRAW.serutan = function (K, w, h) {
  const cx = w / 2, cy = h / 2, TAU = Math.PI * 2, N = 70, P = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = 0.4 + t * 1.75 * TAU; P.push([cx + Math.cos(a) * (9 + 33 * t), cy + Math.sin(a) * (9 + 33 * t), t]); }
  const run = (ctx, lw, off = 0, from = 0, to = N) => { ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = from; i <= to; i++) { const [x, y] = P[i], dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; const X = x + dx / l * off, Y = y + dy / l * off; i > from ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); };
  K.s.strokeStyle = '#fff'; run(K.s, 11, 0, 0, N - 6);
  const [ex, ey] = P[N - 6]; // ujung terurai: tiga helai meruncing
  for (const k of [-1, 0, 1]) { const a = Math.atan2(ey - cy, ex - cx) + 1.4 + k * 0.28, L = 12 + 4 * (1 - Math.abs(k)); K.s.lineWidth = 3; K.s.beginPath(); K.s.moveTo(ex + k * 3, ey + k * 3); K.s.lineTo(ex + Math.cos(a) * L + k * 3, ey + Math.sin(a) * L + k * 3); K.s.stroke(); }
  const g = K.b.createRadialGradient(cx, cy, 0, cx, cy, 46); g.addColorStop(0, gray(0.2)); g.addColorStop(1, gray(0.05)); K.b.fillStyle = g; K.b.fillRect(0, 0, w, h);
  K.b.strokeStyle = gray(0.7); run(K.b, 3.5, -4.5, 0, N - 6); // sisi dalam gulungan
  K.g.strokeStyle = gray(0.62); for (const off of [-1.5, 2.5]) { K.g.setLineDash([7, 5]); run(K.g, 1, off, 0, N - 6); } K.g.setLineDash([]);
};
// renda (Perak, 256², siluet pahlawan): bunga renda enam lobus tampak depan. Tiap lobus = bingkai kawat (≥ 10 px) dengan lubang
// TEMBUS berbentuk tetes (lebar 59 px) berisi satu sulur S berujung gulung; pusat cakram hitam oksidasi bertabur butir. Lubang ±30 %
// kotak siluet supaya dari jauh terbaca renda, bukan cakram. B: kawat 0,0–0,2, pusat 0,85; A 0,6 di kawat; G pilinan kawat
DRAW.renda = function (K, w, h) {
  const cx = w / 2, cy = h / 2, TAU = Math.PI * 2, RC = 75, A6 = [0, 1, 2, 3, 4, 5].map((i) => -Math.PI / 2 + i * TAU / 6);
  const drop = (ctx, a, r, tip) => { const ux = Math.cos(a), uy = Math.sin(a), th = Math.acos(r / (RC - tip)); // tetes: lingkaran r di RC + ujung lancip di tip
    ctx.beginPath(); ctx.moveTo(cx + ux * tip, cy + uy * tip); ctx.arc(cx + ux * RC, cy + uy * RC, r, a + Math.PI + th, a + 3 * Math.PI - th); ctx.closePath(); };
  const sul = (a) => { const ux = Math.cos(a), uy = Math.sin(a), P = []; // sulur S dari ujung lubang ke luar, berakhir gulungan kecil
    for (let i = 0; i <= 16; i++) { const u = i / 16, r = 36 + 44 * u, o = 9 * Math.sin(u * TAU); P.push([cx + ux * r - uy * o, cy + uy * r + ux * o]); }
    const [ex, ey] = P[16]; for (let i = 1; i <= 10; i++) { const t = i / 10, b = a + Math.PI / 2 + t * 1.6 * Math.PI, r = 8 * (1 - 0.5 * t); P.push([ex - ux * 8 + Math.cos(b) * r, ey - uy * 8 + Math.sin(b) * r]); }
    return P; };
  const line = (ctx, P) => { ctx.beginPath(); P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  K.s.fillStyle = '#fff'; for (const a of A6) { drop(K.s, a, 39, 18); K.s.fill(); }
  K.s.beginPath(); K.s.arc(cx, cy, 34, 0, TAU); K.s.fill();
  cut(K.s, () => { for (const a of A6) { drop(K.s, a, 29.5, 36); K.s.fill(); } }, 1);
  K.s.strokeStyle = '#fff'; K.s.lineWidth = 6; K.s.lineCap = K.s.lineJoin = 'round'; for (const a of A6) line(K.s, sul(a));
  fillAll(K.b, 0.06, w, h); fillAll(K.a, 0.6, w, h);
  K.b.strokeStyle = gray(0.22); K.b.lineWidth = 3; for (const a of A6) { drop(K.b, a, 32, 34); K.b.stroke(); drop(K.b, a, 37.5, 20); K.b.stroke(); } // tepi kawat sedikit gelap
  for (const [ctx, v] of [[K.b, 0.85], [K.a, 0.1]]) { ctx.fillStyle = gray(v); ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU); ctx.fill(); }
  const dots = [[0, 0, 8]]; for (let i = 0; i < 8; i++) dots.push([Math.cos(i * TAU / 8) * 21, Math.sin(i * TAU / 8) * 21, 4.5]);
  for (const [ctx, v] of [[K.b, 0.02], [K.a, 0.8]]) { ctx.fillStyle = gray(v); for (const [x, y, r] of dots) { ctx.beginPath(); ctx.arc(cx + x, cy + y, r, 0, TAU); ctx.fill(); } }
  K.g.strokeStyle = gray(0.6); K.g.lineWidth = 2; K.g.setLineDash([3, 4]); for (const a of A6) { drop(K.g, a, 34.5, 27); K.g.stroke(); line(K.g, sul(a)); } K.g.setLineDash([]);
};
// filigri (Perak, 128×256): sulur kawat S dari pangkal bawah-tengah — batang meliuk naik lalu menggulung 1,5 putaran searah jarum
// jam (atas), satu cabang menggulung 1,5 putaran berlawanan (bawah); tiga butir granulasi di tiap ujung. Kawat 9 / 8 px
DRAW.filigri = function (K, w, h) {
  const m = SPREAD + 3, TAU = Math.PI * 2, S1 = [], S2 = [[47, 204]], E = [];
  const bz = (t, a, b, c, d) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
  for (let i = 0; i <= 20; i++) { const t = i / 20; S1.push([bz(t, 64, 40, 20, 32), bz(t, h - m, 200, 120, 72)]); }
  for (let i = 1; i <= 40; i++) { const t = i / 40, a = Math.PI + t * 1.5 * TAU, r = 40 * (1 - 0.74 * t); S1.push([72 + Math.cos(a) * r, 72 + Math.sin(a) * r]); }
  for (let i = 0; i <= 30; i++) { const t = i / 30, a = Math.PI - t * 1.5 * TAU, r = 24 * (1 - 0.7 * t); S2.push([86 + Math.cos(a) * r, 196 + Math.sin(a) * r]); }
  for (const P of [S1, S2]) { const [x, y] = P[P.length - 1]; E.push([x, y, 5], [x + 9, y - 3, 4.2], [x + 3, y + 9, 4.2]); }
  const line = (ctx, P, lw) => { ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  const dots = (ctx) => { for (const [x, y, r] of E) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } };
  K.s.strokeStyle = K.s.fillStyle = '#fff'; line(K.s, S1, 9); line(K.s, S2, 8); dots(K.s);
  fillAll(K.b, 0.2, w, h); fillAll(K.a, 0.5, w, h);
  K.b.strokeStyle = K.b.fillStyle = gray(0.02); line(K.b, S1, 4); line(K.b, S2, 3.5); dots(K.b);
  K.g.strokeStyle = gray(0.62); K.g.setLineDash([3, 3]); line(K.g, S1, 9); line(K.g, S2, 8); K.g.setLineDash([]);
};

// layang (Layang, 256², siluet pahlawan): layangan tampak depan BEREKOR, KEPALA DI ATAS (mode 7 `helix`: ujung atas memimpin).
// Layangan mengisi 60 % atas sel (skala KS = 0,6 terhadap gambar asal 256²), ekor pita pendek dipanggang di 40 % bawah (cadangan
// §9 rancangan M5: ekor satu kartu dengan layangan → tidak bisa lepas, berapa pun laju sudutnya). Wajik melebar di bahu dengan
// dua sirip kecil di ujung bahu dan ekor walet (takik V; puncak takik = pangkal pita). Tiga panel warna datar berbatas CHEVRON
// (bukan pita lurus → bukan bendera): atas merah B 0,4, tengah kuning 0,2, bawah biru 0,6; tepi putih B 0 (7 px sesudah skala);
// rangka bambu silang B 1,0 bertepi G. Pita ekor merah (B 0,4) bergelombang lebar 14 px dengan dua simpul kupu-kupu kuning
// (B 0,2) — palet layang saja, bukan palet pita. A 0,2. Bentuk rancangan sendiri, tanpa wajah/tulisan.
// Sel `ekor` tetap dipakai untuk isi ulang, pentalan, selongsong, dan periksa senjata.
DRAW.layang = function (K, w, h) {
  const m = SPREAD + 3, KS = 0.6, T = [128, m], Lb = [22, 100], Rb = [234, 100], N = [128, 205], BL = [104, h - m], BR = [152, h - m];
  const kite = (ctx) => { ctx.beginPath(); ctx.moveTo(...T); ctx.quadraticCurveTo(178, 40, ...Rb); ctx.lineTo(...BR); ctx.lineTo(...N); ctx.lineTo(...BL); ctx.lineTo(...Lb); ctx.quadraticCurveTo(78, 40, ...T); ctx.closePath(); };
  const fins = [[[30, 92], [15, 74], [24, 108]], [[226, 92], [241, 74], [232, 108]]];
  fillAll(K.a, 0.2, w, h); fillAll(K.b, 0.6, w, h);
  // gambar asal diperkecil ke 60 % atas sel; puncak tetap di y = m. Lebar garis dibagi KS supaya tebalnya di sel tidak ikut mengecil
  const TY = m * (1 - KS), TX = 128 * (1 - KS);
  for (const ctx of [K.s, K.b, K.g]) { ctx.save(); ctx.translate(TX, TY); ctx.scale(KS, KS); }
  K.s.fillStyle = '#fff'; kite(K.s); K.s.fill(); for (const f of fins) { poly(K.s, f); K.s.fill(); }
  K.b.save(); kite(K.b); K.b.clip();
  K.b.fillStyle = gray(0.2); poly(K.b, [[0, 0], [256, 0], [256, 150], [128, 178], [0, 150]]); K.b.fill();
  K.b.fillStyle = gray(0.4); poly(K.b, [[0, 0], [256, 0], [256, 96], [128, 124], [0, 96]]); K.b.fill();
  K.b.restore();
  K.b.strokeStyle = gray(0); K.b.lineWidth = 14 / KS; K.b.lineJoin = 'round'; kite(K.b); K.b.stroke(); for (const f of fins) { K.b.fillStyle = gray(0); poly(K.b, f); K.b.fill(); }
  K.g.strokeStyle = gray(0.55); K.g.lineWidth = 2 / KS; K.g.setLineDash([5, 4]); for (const y of [124, 178]) { K.g.beginPath(); K.g.moveTo(24, y - 28); K.g.lineTo(128, y); K.g.lineTo(232, y - 28); K.g.stroke(); } K.g.setLineDash([]);
  const bam = (pts) => { for (const [ctx, v, lw] of [[K.g, 0.5, 9], [K.b, 1, 6]]) { ctx.strokeStyle = gray(v); ctx.lineWidth = lw / KS; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } };
  bam([[128, m + 6], [128, N[1] - 4]]); bam([[28, 100], [80, 92], [128, 90], [176, 92], [228, 100]]);
  for (const ctx of [K.s, K.b, K.g]) ctx.restore();
  // ekor pita: dari puncak takik (sedikit masuk ke badan layangan supaya menyatu) sampai dasar sel
  const y0 = TY + N[1] * KS - 6, y1 = h - m, X = (y) => 128 + 9 * Math.sin((y - y0) / 15), P = [];
  for (let y = y0; y <= y1; y += 3) P.push([X(y), y]);
  const Lp = P.map(([x, y], i) => [x - 7 + i * 0.03, y]), Rp = P.map(([x, y], i) => [x + 7 - i * 0.03, y]), band = [...Lp, ...Rp.slice().reverse()];
  const bows = [y0 + (y1 - y0) * 0.42, y0 + (y1 - y0) * 0.8].map((y) => [X(y), y]);
  const bow = (ctx) => { for (const [x, y] of bows) { for (const sg of [-1, 1]) { poly(ctx, [[x, y], [x + sg * 16, y - 8], [x + sg * 16, y + 8]]); ctx.fill(); } ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); } };
  K.s.fillStyle = '#fff'; poly(K.s, band); K.s.fill(); bow(K.s);
  K.b.fillStyle = gray(0.4); poly(K.b, band); K.b.fill(); K.b.fillStyle = gray(0.2); bow(K.b);
  K.g.strokeStyle = gray(0.7); K.g.lineWidth = 1.5; K.g.beginPath(); P.forEach(([x, y], i) => (i ? K.g.lineTo(x, y) : K.g.moveTo(x, y))); K.g.stroke();
};
// ekor (Layang, 64×256): pita ekor, sambungan di ATAS (y 15 = v 0,94, x 16: menutup lengkung `bend` mode 7 sehingga ujung atas
// tampak tepat di bawah takik layangan); pita bergelombang lebar 16 → 14 px dengan tiga simpul kupu-kupu berjarak sama; B 0 → 1 ke bawah
DRAW.ekor = function (K, w, h) {
  const m = SPREAD + 3, P = [], X = (y) => 32 + 8 * Math.sin((y - m) / 28) - 16 * Math.max(0, 1 - (y - m) / 60) ** 2;
  for (let y = m; y <= h - m; y += 4) P.push([X(y), y]);
  const L = P.map(([x, y], i) => [x - 8 + i * 0.03, y]), R = P.map(([x, y], i) => [x + 8 - i * 0.03, y]);
  K.s.fillStyle = '#fff'; poly(K.s, [...L, ...R.reverse()]); K.s.fill();
  const bows = [80, 145, 210].map((y) => [X(y), y]);
  for (const [x, y] of bows) { for (const sg of [-1, 1]) poly(K.s, [[x, y], [x + sg * 17, y - 9], [x + sg * 17, y + 9]]), K.s.fill(); K.s.beginPath(); K.s.arc(x, y, 5, 0, Math.PI * 2); K.s.fill(); }
  vgrad(K.b, w, h, [[0, 0], [1, 1]]); fillAll(K.a, 0.3, w, h);
  K.g.fillStyle = gray(0.5); for (const [x, y] of bows) { K.g.beginPath(); K.g.arc(x, y, 4.5, 0, Math.PI * 2); K.g.fill(); }
  K.g.strokeStyle = gray(0.7); K.g.lineWidth = 1.5; K.g.beginPath(); P.forEach(([x, y], i) => (i ? K.g.lineTo(x, y) : K.g.moveTo(x, y))); K.g.stroke();
};

// lawang (Rempah, 128²): bunga lawang tampak atas — delapan kelopak PERAHU gemuk (lebar 0,6 panjang, ujung tumpul membulat; bukan sinar
// lancip bintang8), dua kelopak (indeks 2 & 5) lebih pendek; tiap kelopak terbelah celah memanjang dengan satu biji bulat (B 0,2, A 0,35).
// B kelopak 0,6–0,8 berselang, tepi 1,0; pusat bintang kecil gelap. G: urat kerut melintang tiap kelopak
DRAW.lawang = function (K, w, h) {
  const cx = w / 2, cy = h / 2, TAU = Math.PI * 2;
  const boat = (ctx, a, r0, L, W) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + L * 0.15, -W, r0 + L * 0.85, -W, r0 + L, -W * 0.15); ctx.quadraticCurveTo(r0 + L + W * 0.35, 0, r0 + L, W * 0.15);
    ctx.bezierCurveTo(r0 + L * 0.85, W, r0 + L * 0.15, W, r0, 0); ctx.closePath(); ctx.restore(); };
  const P = []; for (let i = 0; i < 8; i++) { const L = i === 2 || i === 5 ? 33 : 41; P.push([i / 8 * TAU + 0.2, L]); }
  K.s.fillStyle = '#fff'; K.s.beginPath(); K.s.arc(cx, cy, 13, 0, TAU); K.s.fill();
  for (const [a, L] of P) { boat(K.s, a, 6, L, L * 0.3); K.s.fill(); }
  fillAll(K.b, 1.0, w, h); fillAll(K.a, 0, w, h);
  P.forEach(([a, L], i) => { K.b.fillStyle = gray(i & 1 ? 0.8 : 0.6); boat(K.b, a, 9, L - 4, L * 0.3 - 3); K.b.fill(); });
  for (const [a, L] of P) { const c = Math.cos(a), s2 = Math.sin(a), rr = 9 + L * 0.55;
    K.b.strokeStyle = gray(1); K.b.lineWidth = 2.2; K.b.beginPath(); K.b.moveTo(cx + c * 12, cy + s2 * 12); K.b.lineTo(cx + c * (6 + L - 3), cy + s2 * (6 + L - 3)); K.b.stroke();
    K.b.fillStyle = gray(0.2); K.b.beginPath(); K.b.arc(cx + c * rr, cy + s2 * rr, 4.6, 0, TAU); K.b.fill();
    K.a.fillStyle = gray(0.35); K.a.beginPath(); K.a.arc(cx + c * rr, cy + s2 * rr, 4.6, 0, TAU); K.a.fill();
    K.g.strokeStyle = gray(0.5); K.g.lineWidth = 1.2; for (const t of [0.3, 0.75, 0.9]) { const r = 6 + L * t, nx = -s2 * L * 0.12, ny = c * L * 0.12; K.g.beginPath(); K.g.moveTo(cx + c * r - nx, cy + s2 * r - ny); K.g.lineTo(cx + c * r + nx, cy + s2 * r + ny); K.g.stroke(); } }
  K.b.fillStyle = gray(0.95); K.b.beginPath(); K.b.arc(cx, cy, 8, 0, TAU); K.b.fill();
};

export function createFxAtlas() {
  const data = new Uint8Array(AW * AH * 4), data2 = new Uint8Array(A2W * A2H * 4);
  const tex = new THREE.DataTexture(data, AW, AH, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true;
  const tex2 = new THREE.DataTexture(data2, A2W, A2H, THREE.RGBAFormat, THREE.UnsignedByteType); // halaman 2: tekstur terpisah (unggah 4 MiB per sel, bukan 12)
  tex2.magFilter = tex2.minFilter = THREE.LinearFilter; tex2.generateMipmaps = false; tex2.flipY = false; tex2.needsUpdate = true;
  // tata letak rak (kiri → kanan, baris baru bila penuh)
  // sel tinggi dulu; rak pertama (512) diisi sel 256 dua tingkat supaya muat 2048×1024
  const names = Object.keys(CELLS).sort((a, b) => CELLS[b][1] - CELLS[a][1]), rects = [], idx = {};
  { let x = 0, y = 0, rowH = 0, sub = null; // sub = { x, y } tingkat kedua di bawah sel 256 pada rak 512
    for (const n of names) {
      const [w, h] = CELLS[n];
      if (x + w > AW) { x = 0; y += rowH; rowH = 0; }
      idx[n] = rects.length; rects.push({ n, x, y, w, h, done: false }); x += w; rowH = Math.max(rowH, h);
    }
    // rak 512: pindahkan sel 256 dari rak-rak berikut ke tingkat kedua (y + 256) selama muat
    const r0 = rects.filter((c) => c.y === 0), h0 = Math.max(...r0.map((c) => c.h));
    if (h0 === 512) {
      let sx = r0.filter((c) => c.h === 512).reduce((a, c) => a + c.w, 0); const moved = [];
      for (const c of rects) if (c.y === 512 && c.h === 256 && sx + c.w <= AW) { c.x = sx; c.y = 256; sx += c.w; moved.push(c); }
      if (moved.length) { // rapatkan ulang sisanya
        let x2 = 0, y2 = 512, rh = 0;
        for (const c of rects) { if (c.y < 512 || moved.includes(c)) continue; if (x2 + c.w > AW) { x2 = 0; y2 += rh; rh = 0; } c.x = x2; c.y = y2; x2 += c.w; rh = Math.max(rh, c.h); }
      }
    }
    for (const c of rects) if (c.y + c.h > AH || c.x + c.w > AW) console.warn('Atlas efek penuh:', c.n);
  }
  // halaman 2: tabel tetap; indeks sel halaman 1 tidak berubah. Penjaga: satu peringatan per pelanggaran
  for (const n of Object.keys(CELLS2)) {
    const [x, y, w, h] = CELLS2[n];
    if (idx[n] !== undefined) { console.warn('Atlas efek: nama sel kembar di halaman 2:', n); continue; }
    if (x < 0 || y < 0 || x + w > A2W || y + h > A2H) console.warn('Atlas efek: sel halaman 2 keluar batas:', n);
    for (const c of rects) if (c.pg && x < c.x + c.w && c.x < x + w && y < c.y + c.h && c.y < y + h) console.warn('Atlas efek: sel halaman 2 bertumpuk:', n, c.n);
    idx[n] = rects.length; rects.push({ n, x, y, w, h, pg: 1, done: false }); names.push(n);
  }
  // palet
  const pn = Object.keys(PALETTES), PH = pn.length * 2, pd = new Uint8Array(PAL_W * PH * 4), prow = {}, col = new THREE.Color();
  pn.forEach((n, k) => {
    prow[n] = k;
    PALETTES[n].forEach((ramp, r) => {
      for (let x = 0; x < PAL_W; x++) {
        const f = x / (PAL_W - 1) * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(f)), t = f - i, o = ((k * 2 + r) * PAL_W + x) * 4;
        const a = col.set(ramp[i]).clone(), b = col.set(ramp[i + 1]);
        a.lerp(b, t).convertLinearToSRGB(); // campur di ruang linear, simpan sRGB
        pd[o] = Math.round(a.r * 255); pd[o + 1] = Math.round(a.g * 255); pd[o + 2] = Math.round(a.b * 255); pd[o + 3] = 255;
      }
    });
  });
  const pal = new THREE.DataTexture(pd, PAL_W, PH, THREE.RGBAFormat, THREE.UnsignedByteType);
  pal.colorSpace = THREE.SRGBColorSpace; pal.magFilter = pal.minFilter = THREE.LinearFilter; pal.generateMipmaps = false; pal.flipY = false; pal.needsUpdate = true;

  let cvs = null;
  function ctxs(w, h) { // empat kanvas kerja (dipakai ulang)
    if (!cvs) cvs = [0, 1, 2, 3].map(() => document.createElement('canvas'));
    const K = {};
    ['s', 'g', 'b', 'a'].forEach((k, i) => { const c = cvs[i]; c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = k === 'g' ? '#fff' : '#000'; if (k !== 's') x.fillRect(0, 0, w, h); K[k] = x; });
    return K;
  }
  let warned = false;
  // bangun satu sel sebagai rangkaian langkah (generator): langkah 1 = gambar + baca keempat kanvas (atomik: kanvas kerja dipakai
  // bersama), lalu edt dan tulis per pita ±BAND px. build() menjalankan semua langkah sekaligus; buildSome() mencicilnya antar-frame.
  // Urutan dan aritmetika sama dengan bangun utuh, jadi piksel identik.
  function* job(c) {
    const { x, y, w, h } = c, K = ctxs(w, h);
    try { DRAW[c.n](K, w, h); }
    catch (e) {
      if (!warned) { warned = true; console.warn('Bentuk efek gagal digambar:', c.n, e.message); }
      for (const k of ['s', 'b', 'a']) { K[k].fillStyle = k === 's' ? '#fff' : '#000'; if (k !== 's') K[k].fillRect(0, 0, w, h); else K[k].clearRect(0, 0, w, h); }
      K.s.beginPath(); K.s.arc(w / 2, h / 2, Math.min(w, h) / 2 - SPREAD - 2, 0, Math.PI * 2); K.s.fill();
    }
    const S = K.s.getImageData(0, 0, w, h).data, G = K.g.getImageData(0, 0, w, h).data, B = K.b.getImageData(0, 0, w, h).data, A = K.a.getImageData(0, 0, w, h).data;
    const mask = maskOf(S, w * h); // simpul panas di luar generator
    const P = { D: c.pg ? data2 : data, RW: c.pg ? A2W : AW, x, y, w, S, G, B, A, mask, din: null, dout: null };
    yield;
    const cs = Math.max(1, Math.floor(BAND / h)), rs = Math.max(1, Math.floor(BAND / w)), E = [];
    for (const inside of [true, false]) {
      const e = edtInit(mask, w, h, inside); E.push(e.g);
      for (let x0 = 0; x0 < w; x0 += cs) { edtCols(e, x0, Math.min(w, x0 + cs)); yield; }
      for (let y0 = 0; y0 < h; y0 += rs) { edtRows(e, y0, Math.min(h, y0 + rs)); yield; }
    }
    [P.din, P.dout] = E;
    for (let y0 = 0; y0 < h; y0 += rs) { put(P, y0, Math.min(h, y0 + rs)); if (y0 + rs < h) yield; }
    if (c.pg) tex2.needsUpdate = true; else tex.needsUpdate = true;
  }
  // satu langkah sel c (mulai bila belum) → true bila sel selesai. Galat tak tertangkap: sel ditandai selesai (tidak diulang)
  function step(c) {
    if (!c.job) c.job = job(c);
    let r;
    try { r = c.job.next(); } catch (e) { c.job = null; c.done = true; throw e; }
    if (r.done) { c.job = null; c.done = true; }
    return c.done;
  }
  function build(i) { const c = rects[i]; if (c && !c.done) while (!step(c)); }
  const api = {
    tex, tex2, pal, palRows: PH, names,
    cell: (n) => (idx[n] === undefined ? 0 : idx[n]),
    // kotak sel di tekstur: (u0, v pangkal, du, dv) — v pangkal = tepi bawah sel, dv negatif (baris 0 data = atas kanvas).
    // Halaman 2: u0 + 2 (penanda halaman untuk shader), v & dv dibagi tinggi halaman 2
    rect(i, out, o = 0) { const c = rects[i] || rects[0], H = c.pg ? A2H : AH; out[o] = c.x / AW + (c.pg ? 2 : 0); out[o + 1] = (c.y + c.h) / H; out[o + 2] = c.w / AW; out[o + 3] = -c.h / H; return out; },
    palRow: (n) => (prow[n] === undefined ? 0 : prow[n]),
    get ready() { return rects.every((c) => c.done); },
    // cicil langkah sel yang belum jadi sampai ≥ ms (minimal satu langkah); → true bila semua selesai. Sel besar (≥ BIG px) hanya
    // dimulai di awal irisan, karena langkah gambarnya tidak bisa dipecah (sampai ±6 ms); sementara itu sel lain yang dicicil
    buildSome(ms = 6) {
      const t0 = performance.now(); let did = false;
      for (let i = 0; i < rects.length; i++) {
        const c = rects[i];
        if (c.done || (did && !c.job && c.w * c.h >= BIG)) continue;
        do { did = true; if (step(c)) break; } while (performance.now() - t0 < ms);
        if (performance.now() - t0 >= ms) break;
      }
      return api.ready;
    },
    buildAll() { for (let i = 0; i < rects.length; i++) build(i); return true; },
    need(list) { for (const n of list) if (idx[n] !== undefined) build(idx[n]); }, // sel sebuah tema, sekarang juga
  };
  return api;
}
