// Peil (tinggi tanah semu, meter) untuk zona banjir — pembaca web/data/alsut-peil.json (tools/build_peil.mjs).
// Modul murni (tanpa three, tanpa DOM): dipakai bersama oleh mesh air, fisika, bot, peta kecil, dan uji node, supaya
// semuanya membaca kisi yang sama. Koordinat data: x timur, y utara (m).
//
//   const P = loadPeil(json);   P.at(x, y) → E (bilinear; di luar kisi = nilai tepi)
//   P.dip(x, y, r, dz)          menurunkan peil setempat (Titik Luapan) pada kisi milik objek ini; → { i0, j0, i1, j1 } atau null

function decodeU16(b64) {
  const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const n = bin.length >> 1, out = new Uint16Array(n);
  for (let k = 0; k < n; k++) out[k] = bin.charCodeAt(2 * k) | (bin.charCodeAt(2 * k + 1) << 8); // little-endian
  return out;
}

export function loadPeil(json) {
  if (!json || json.v !== 1 || json.q !== 'u16cm') throw new Error('peil: format tidak dikenal');
  const { cell, x0, y0, nx, ny } = json;
  const q = decodeU16(json.data);
  if (q.length !== nx * ny) throw new Error('peil: ukuran data ' + q.length + ' ≠ ' + nx + '×' + ny);
  const E = new Float32Array(nx * ny);
  for (let k = 0; k < E.length; k++) E[k] = q[k] / 100;
  const at = (x, y) => {
    let fx = (x - x0) / cell, fy = (y - y0) / cell;
    fx = fx < 0 ? 0 : fx > nx - 1 ? nx - 1 : fx;
    fy = fy < 0 ? 0 : fy > ny - 1 ? ny - 1 : fy;
    const i = Math.min(nx - 2, fx | 0), j = Math.min(ny - 2, fy | 0), u = fx - i, v = fy - j, k = j * nx + i;
    const a = E[k], b = E[k + 1], c = E[k + nx], d = E[k + nx + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // turunkan peil sedalam dz di pusat, meluruh halus sampai 0 di jari-jari r: dz·(1 − (d/r)²)²; E tidak pernah < 0
  const dip = (x, y, r, dz) => {
    if (!(r > 0) || !(dz > 0)) return null;
    const i0 = Math.max(0, Math.floor((x - r - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((x + r - x0) / cell));
    const j0 = Math.max(0, Math.floor((y - r - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((y + r - y0) / cell));
    if (i0 > i1 || j0 > j1) return null;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(x0 + i * cell - x, y0 + j * cell - y) / r;
      if (d >= 1) continue;
      const w = (1 - d * d) * (1 - d * d), k = j * nx + i;
      E[k] = Math.max(0, E[k] - dz * w);
    }
    return { i0, j0, i1, j1 };
  };
  return { cell, x0, y0, nx, ny, max: json.max, sumber: json.sumber || '', E, at, dip };
}
