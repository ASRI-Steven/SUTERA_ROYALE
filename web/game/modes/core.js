// Alat bersama mode arena (Tarung Bebas/Tim, kelak Sabotase Gardu & Ronda Malam): batas arena dari zona yang dibekukan,
// pemilih titik muncul, perlengkapan, jam laga, baris papan skor, hitung mundur pembuka.
// Format arena (modes/arena/<id>.js): { id, name, c: [x, y], r, dps, spawns: [[x, y, z?, yaw?], …], sides: { a, b }, hot, … }
// Koordinat data: x timur, y utara (m); pos 3D = (x, z, −y). yaw: arah hadap = (sin yaw, −cos yaw) dalam koordinat data.
import { PHASES } from '../zone.js';

export const yawTo = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y));
export const dist2 = (a, x, y) => Math.hypot(a.pos.x - x, -a.pos.z - y);

// Batas arena = zona yang dibekukan di satu lingkaran (dinding ungu, lingkaran minimap, vinyet & luka di luar, bot kembali
// ke dalam — semuanya dari kode zona/bot yang sudah ada). zone.update tidak dipanggil di mode arena (main.js).
export function setupArena(env, A) {
  const z = env.zone;
  let ph = 0, bd = Infinity;
  PHASES.forEach((p, i) => { const d = Math.abs(p.dps - A.dps); if (d < bd) { bd = d; ph = i; } });
  z.cur = { x: A.c[0], y: A.c[1], r: A.r };
  z.next = null; z.from = null;
  z.mode = 'final';
  z.phase = ph;
  z.t = 0;
  // luka di luar batas persis A.dps (PHASES hanya punya 3 atau 5 untuk 4): def zona ini ditimpa sebagai data (satu laga per muat)
  Object.defineProperty(z, 'def', { value: { ...PHASES[ph], dps: A.dps }, configurable: true, writable: true });
  z.wall.visible = true;
  // arena kecil: tirai setinggi 147 m beralfa 0,24 menutup langit dan mewarnai seluruh pandangan ke luar → tirai rendah
  // seperti pagar cahaya (pekat sampai 2,5 m di atas tanah, habis pada 9 m), alfa 0,26 supaya batasnya tetap
  // terbaca. Dasar dinding di y −50 (silinder −20…400, digeser −30): v = (50 + tinggi) / 420.
  const ub = z.wall.material.uniforms.uBand;
  if (ub) ub.value.set((50 + 2.5) / 420, (50 + 9) / 420, 0.26);
  z.place();
}

// Perlengkapan muncul (tombol 1–5 saat menunggu muncul). Semua: rompi lv.2, helm lv.1, 2 perban, cadangan 4 magasin.
export const KITS = [
  { key: 1, name: 'Serbu', w: ['ar', 'pistol'], frag: 1, note: 'Senapan Garuda · P9 · granat' },
  { key: 2, name: 'Gesit', w: ['smg', 'revolver'], smoke: 1, note: 'SMG Kilat · Kobra · asap' },
  { key: 3, name: 'Dobrak', w: ['shotgun', 'pistol'], frag: 1, note: 'Shotgun Badai · P9 · granat' },
  { key: 4, name: 'Jitu', w: ['dmr', 'pistol'], att: { scope: 4 }, note: 'DMR Elang 4× · P9' },
  { key: 5, name: 'Tekan', w: ['lmg', 'pistol'], note: 'SMR Gempa · P9' },
].map((k) => ({ mags: 4, vest: 2, helmet: 1, band: 2, ...k }));
const BOT_W = [3, 3, 2, 1.2, 1.5]; // bobot pilihan bot (arena rapat: senapan & SMG paling sering)
export function botKit() {
  let r = Math.random() * BOT_W.reduce((a, b) => a + b, 0);
  for (let i = 0; i < KITS.length; i++) { r -= BOT_W[i]; if (r <= 0) return KITS[i]; }
  return KITS[0];
}

// Pemilih titik muncul. Nilai titik = jarak ke musuh terdekat (jenuh 45 m) − 30 bila terlihat musuh ≤ 60 m (−45 bila
// musuh yang melihat ≤ 40 m) − 40 bila ada agen ≤ 4 m − 100 bila ≤ 22 m dari tempat tumbang terakhir − 60 bila musuh
// < 14 m + acak 0–6; yang terbaik digeser ke tempat bebas terdekat. (Rancangan: −30 terlihat dan −15 dekat tempat
// tumbang; diperberat karena D2/D3 menuntut ≤ 5 % terlihat ≤ 40 m dan ≥ 20 m dari tempat tumbang — dengan angka
// rancangan, uji 200 kali memberi 9 kali < 20 m dan 4,5 % terlihat.)
export function createSpawner(env, A) {
  const last = new Map();
  const eye = 1.5;
  return {
    died(a) { last.set(a, [a.pos.x, -a.pos.z]); },
    // list: daftar titik [x, y, z?, yaw?] (bawaan A.spawns); others: agen yang dihitung (bawaan semua agen aktif)
    pick(a, list = A.spawns, others = env.agents) {
      let best = list[0], bs = -Infinity;
      for (const p of list) {
        const px = p[0], py = p[1], pz = p[2] || 0;
        let dmin = 45, seen = 99, crowd = false; // seen: jarak musuh terdekat yang melihat titik ini
        for (const o of others) {
          if (o === a || !o.alive || o.state !== 'ground') continue;
          const d = Math.hypot(o.pos.x - px, -o.pos.z - py);
          if (d <= 4) crowd = true;
          if (o.team === a.team) continue;
          if (d < dmin) dmin = d;
          if (d <= 60 && d < seen && env.col.los(px, py, pz + eye, o.pos.x, -o.pos.z, o.pos.y + eye)) seen = d;
        }
        const L = last.get(a);
        const s = dmin - (seen <= 40 ? 45 : seen <= 60 ? 30 : 0) - (crowd ? 40 : 0) - (L && Math.hypot(L[0] - px, L[1] - py) <= 22 ? 100 : 0) - (dmin < 14 ? 60 : 0) + Math.random() * 6;
        if (s > bs) { bs = s; best = p; }
      }
      let f = env.col.findFree(best[0], best[1], 6, 0.5) || [best[0], best[1]];
      // titik sudah ditempati agen lain (mis. 6 petarung muncul bersamaan): geser ke sekitar yang bebas & terlihat dari titik itu
      const busy = (x, y) => others.some((o) => o !== a && o.alive && o.state === 'ground' && Math.hypot(o.pos.x - x, -o.pos.z - y) < 1.3);
      if (busy(f[0], f[1])) {
        const z = (best[2] || 0) + 1, x0 = f[0], y0 = f[1];
        search: for (let rr = 1.6; rr <= 5; rr += 1.1) for (let k = 0; k < 10; k++) {
          const t = (k / 10 + rr) * Math.PI * 2, x = x0 + Math.cos(t) * rr, y = y0 + Math.sin(t) * rr;
          if (!env.col.blocked(x, y, 0.5) && !busy(x, y) && env.col.los(x0, y0, z, x, y, z)) { f = [x, y]; break search; }
        }
      }
      return { x: f[0], y: f[1], z: best[2] || 0, yaw: best[3] ?? yawTo(f[0], f[1], A.c[0], A.c[1]) };
    },
  };
}

// jam laga (detik tersisa) dan teks m:ss
export const mmss = (s) => { const v = Math.max(0, Math.ceil(s)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };
export function createTimer(limit) {
  let t = 0;
  return { tick(dt) { t += dt; }, get left() { return Math.max(0, limit - t); }, get elapsed() { return t; }, get text() { return mmss(limit - t); } };
}

// baris papan skor: [{ a, name, k, d, s, team, you }] diurutkan menurut skor (bawaan kill), lalu kematian paling sedikit
export function papan(list, stats, score = (a) => a.kills) {
  return list.map((a) => ({ a, name: a.isPlayer ? 'Kamu' : a.name, k: a.kills, d: (stats.get(a) || { d: 0 }).d, s: score(a), team: a.team, you: !!a.isPlayer }))
    .sort((p, q) => q.s - p.s || p.d - q.d || (q.you ? 1 : 0) - (p.you ? 1 : 0));
}

// bidang ringkasan umum mode arena (main.js membuat yang sama sebagai base; ini untuk mode yang perlu menghitung ulang)
export function base(env, win) {
  const me = env.me;
  return { mode: null, win, diff: env.diff(), kills: me.kills, damage: Math.round(me.dmg), headshots: env.stat.headshots, weaponKills: { ...env.stat.weaponKills } };
}

// hitung mundur pembuka (semua mode arena): selama berjalan pemain & bot beku (lock 3, RULES.freeze), interior di sekitar
// titik muncul sempat dicicil dan shader terkompilasi. onSec(n) tiap detik (n = 4…1), onGo() saat selesai.
export function createIntro(secs, onSec, onGo) {
  let t = secs, shown = Math.ceil(secs) + 1, done = false;
  return {
    get on() { return !done; },
    get left() { return Math.max(0, t); },
    tick(dt) {
      if (done) return;
      t -= dt;
      const n = Math.ceil(t);
      if (n !== shown && n > 0) { shown = n; onSec(n); }
      if (t <= 0) { done = true; onGo(); }
    },
  };
}
