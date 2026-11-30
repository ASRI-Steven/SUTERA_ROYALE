// "Alam Sutera live" untuk game: cuaca (BMKG) + kejadian tersamar dari keluhan terbuka (rancangan zona-banjir §3.6).
// Modul murni (tanpa three, tanpa DOM). Hanya memanggil GET api/game/live (BFF) dan berkas cadangan — TIDAK PERNAH
// /api/complaints atau /api/stream (keduanya membawa teks keluhan).
//
//   const live = createLive({ meta: D.meta });  // mulai ambil (tidak ditunggu), lalu tiap 60 dtk
//   live.state                                   // selalu sah, sejak detik pertama (konstanta cadangan)
//   await live.ready                             // selesai ambil pertama (tidak pernah gagal)
//
// Urutan sumber per bagian (cuaca, kejadian): BFF → data/alsut-live-cadangan.json → konstanta di bawah.
// Bagian yang di BFF ber-sumber "tidak-ada" diisi dari cadangan. startMatch memakai live.state apa adanya.

export const LIVE_URL = 'api/game/live';
export const CADANGAN_URL = 'data/alsut-live-cadangan.json';
export const TIMEOUT_MS = 2500;
export const EVERY_MS = 60000;
export const KAT = ['air', 'lampu', 'listrik', 'jalan', 'sampah', 'pohon', 'keamanan', 'lain'];
const TAHAP = new Set(['BARU', 'RESPON', 'WO']);
const MAX_ITEMS = 200;

// Konstanta terakhir bila berkas cadangan pun tak terbaca: hujan sedang, 6 kejadian fiktif (subset berkas cadangan).
const KONSTAN = {
  cuaca: { sumber: 'cadangan', intensitas: 2, desc: 'Hujan Sedang', tp: 0, berlaku: '', diambil: '', stale: false },
  items: [
    ['4b2abdf0', 'listrik', -6.234268, 106.659411],
    ['36b3e4af', 'lampu', -6.264378, 106.656825],
    ['a860ee7c', 'keamanan', -6.249089, 106.650779],
    ['b28ebd6b', 'pohon', -6.220107, 106.666231],
    ['e86a3b0a', 'air', -6.24758, 106.664141],
    ['ffc7d817', 'sampah', -6.238056, 106.646908],
  ],
};

// fetch JSON dengan batas waktu keras (AbortController + perlombaan, kalau fetch mengabaikan sinyal).
async function getJSON(url, ms) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const timeout = new Promise((_, rej) => { timer = setTimeout(() => { try { ac?.abort(); } catch { /* abaikan */ } rej(new Error('batas waktu ' + url)); }, ms); });
  try {
    const run = (async () => {
      const r = await fetch(url, { cache: 'no-store', signal: ac?.signal });
      if (!r.ok) throw new Error(url + ' → ' + r.status);
      return await r.json();
    })();
    run.catch(() => {}); // kalah lomba: jangan jadi penolakan tak tertangani
    return await Promise.race([run, timeout]);
  } finally { clearTimeout(timer); }
}

const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const txt = (v) => (typeof v === 'string' ? v : '');

function cleanCuaca(c, sumber) {
  if (!c || typeof c !== 'object') return null;
  return {
    sumber, intensitas: Math.max(0, Math.min(3, Math.round(num(c.intensitas)))), desc: txt(c.desc).slice(0, 40),
    tp: Math.max(0, num(c.tp)), berlaku: txt(c.berlaku), diambil: txt(c.diambil), stale: c.stale === true,
  };
}

function cleanKejadian(k, sumber, meta) {
  if (!k || typeof k !== 'object' || !Array.isArray(k.items)) return null;
  const [lat0, lon0] = meta?.center || [0, 0], kx = meta?.kx || 0, ky = meta?.ky || 0;
  const items = [];
  for (const e of k.items) {
    if (items.length >= MAX_ITEMS) break;
    if (!e || typeof e !== 'object' || !Number.isFinite(e.lat) || !Number.isFinite(e.lng)) continue;
    items.push({
      k: txt(e.k).slice(0, 16), kat: KAT.includes(e.kat) ? e.kat : 'lain', lat: e.lat, lng: e.lng,
      x: (e.lng - lon0) * kx, y: (e.lat - lat0) * ky, // meter game (pola alsut3d.js placeComplaint)
      tahap: TAHAP.has(e.tahap) ? e.tahap : 'BARU', umur: Math.max(0, Math.min(3, Math.round(num(e.umur, 3)))), telat: e.telat === true,
    });
  }
  return { sumber, total: Math.max(items.length, Math.round(num(k.total))), items };
}

function konstan(meta) {
  return {
    cuaca: { ...KONSTAN.cuaca },
    kejadian: cleanKejadian({ total: KONSTAN.items.length, items: KONSTAN.items.map(([k, kat, lat, lng]) => ({ k, kat, lat, lng, tahap: 'BARU', umur: 1, telat: false })) }, 'cadangan', meta),
  };
}

export function createLive({ meta, every = EVERY_MS, timeoutMs = TIMEOUT_MS } = {}) {
  const base = konstan(meta);
  const live = {
    state: { v: 1, at: '', cuaca: base.cuaca, kejadian: base.kejadian, diperbarui: 0 },
    ready: null, refresh, stop, on,
  };
  let cadangan = null, inflight = null, timer = null;
  const subs = new Set();

  async function loadCadangan() {
    if (cadangan) return cadangan;
    try {
      const j = await getJSON(CADANGAN_URL, timeoutMs);
      const c = { cuaca: cleanCuaca(j?.cuaca, 'cadangan'), kejadian: cleanKejadian(j?.kejadian, 'cadangan', meta) };
      if (c.cuaca && c.kejadian) cadangan = c;
      return c.cuaca && c.kejadian ? c : base;
    } catch { return base; }
  }

  async function once() {
    // Berkas cadangan diambil sejajar dengan BFF (sekali saja) supaya satu refresh ≤ batas waktu, bukan 2 × batas.
    const cad = cadangan ? null : loadCadangan();
    let j = null;
    try { j = await getJSON(LIVE_URL, timeoutMs); } catch { j = null; }
    let cuaca = j?.cuaca?.sumber === 'bmkg' ? cleanCuaca(j.cuaca, 'bmkg') : null;
    let kejadian = j?.kejadian?.sumber === 'townshipdb' ? cleanKejadian(j.kejadian, 'townshipdb', meta) : null;
    if (!cuaca || !kejadian) {
      const c = cadangan || (cad ? await cad : await loadCadangan());
      cuaca = cuaca || c.cuaca;
      kejadian = kejadian || c.kejadian;
    }
    live.state = { v: 1, at: txt(j?.at), cuaca, kejadian, diperbarui: Date.now() };
    for (const f of subs) { try { f(live.state); } catch (e) { console.warn('live: pendengar gagal', e); } }
    return live.state;
  }

  function refresh() {
    if (!inflight) inflight = once().finally(() => { inflight = null; });
    return inflight;
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function on(f) { subs.add(f); return () => subs.delete(f); }

  live.ready = refresh().then(() => live.state, () => live.state);
  if (every > 0) timer = setInterval(() => { refresh().catch(() => {}); }, every);
  return live;
}
