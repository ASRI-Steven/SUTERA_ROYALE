// Ronda Malam: pemain + 3 rekan menjaga Pos Ronda di rumah #783 Sutera Palma melawan 10 gelombang Terjangkit.
//   Terjangkit = bot cadangan yang didaur ulang (tanpa senjata, team 99, otak & pose milik mode): Pejalan, Pelari (mulai
//   gelombang 3), Gempal (mulai gelombang 5). Mereka mengejar manusia berdiri terdekat dan mendobrak pintu rumah yang
//   tertutup (pintu 60 HP; jebol = tidak bisa ditutup lagi). Tumbang/pulih aktif (bawaan BR); kalah bila keempatnya
//   tumbang atau gugur; menang setelah gelombang 10 bersih. Rekan yang gugur kembali di Pos Ronda saat gelombang bersih.
//   Poin Ronda: kill 10 (kepala 15), kill oleh rekan 5, pulihkan rekan 50, gelombang bersih 100 × n; belanja di Pos Ronda
//   (F, ≤ 2,5 m).
// Palang pintu (milestone 2): tahan F 2 dtk di pintu rumah yang tertutup & belum jebol (100 poin) → +120 HP di depan HP
//   pintu, dua bilah `palang` bersilang di muka luar daun (satu InstancedMesh). Satu palang per pintu per gelombang (hitungan
//   pulih saat gelombang bersih). Pukulan menghabiskan palang dulu (sisa pukulan terakhir diteruskan ke pintu); bilah
//   pertama jatuh di ≤ 60, kedua di 0 (tergeletak di depan pintu). Ketuk F (< 0,25 dtk) tetap membuka pintu seperti biasa;
//   pintu berpalang tidak bisa dibuka pemain maupun rekan bot (rekan diberi b.noDoor → RULES.door).
// Mesin keadaan: siap (4 dtk, beku) → [ kentongan (8) → gelombang n (muncul bertahap sampai kuota; selesai saat semua
//   lumpuh) → jeda (20) ] × 10 → selesai (3 dtk spanduk) → env.finish(win).
// Keadaan mode terbuka lewat M.st (dibaca HUD & alat uji; tidak ada bendera uji).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { setupArena, createIntro, mmss, yawTo } from './core.js';
import { createModeUi } from './ui.js';
import { cue } from './sfx.js';
import { houseDoor } from '../audio.js';
import { giveWeapon } from '../loot.js';
import { WEAPONS, AMMO_CAP } from '../weapons.js';
import A from './arena/palma.js';

const WAVES = 10, INTRO = 4, KENT = 8, JEDA = 20, END_T = 3;
const LIVE_MAX = 48; // Terjangkit hidup sekaligus (anggaran §9)
const quota = (n) => 8 + 6 * n; // 14 … 68
const liveCap = (n) => Math.min(16 + 4 * n, LIVE_MAX);
const runnerP = (n) => (n < 3 ? 0 : 0.15 + (n - 3) / 7 * 0.2); // Pelari 15 % (gel. 3) → 35 % (gel. 10)
const Z = { // jenis Terjangkit: HP, laju (m/dtk), pukulan, dobrak pintu, skala, condong badan
  jalan: { name: 'Pejalan', hp: 90, spd: 2.4, hit: 14, door: 12, scale: 1.0, lean: 0.28 },
  lari: { name: 'Pelari', hp: 55, spd: 5.6, hit: 9, door: 8, scale: 0.95, lean: 0.55 },
  gempal: { name: 'Gempal', hp: 420, spd: 2.0, hit: 30, door: 36, scale: 1.15, lean: 0.18 },
};
const FIST_DMG = 18; // main.js melee: dasar pukulan Tinju (kepala × 1,5, kaki × 0,85)
const DOOR_HP = 60, BASH_T = 0.9, BASH_R = 1.9;
const PTS = { kill: 10, head: 15, mate: 5, revive: 50, wave: 100 };
const BAR_HP = 120, BAR_T = 2, BAR_TAP = 0.25, BAR_COST = 100, BAR_MOVE = 0.6; // palang pintu
// dorong perabot (milestone 2b): jenis yang bisa digeser di lantai dasar rumah — nama, HP (didobrak Terjangkit), laju m/dtk
const FURN = {
  wardrobe: { name: 'Lemari', hp: 150, v: 0.6 },
  shelf: { name: 'Rak', hp: 70, v: 0.9 },
  fridge: { name: 'Kulkas', hp: 110, v: 0.6 },
  sofa: { name: 'Sofa', hp: 110, v: 0.7 },
  table: { name: 'Meja makan', hp: 70, v: 0.8 },
  desk: { name: 'Meja kerja', hp: 60, v: 0.9 },
};
const GRAB_T = 0.4, AIM_R = 1.35, GRIP = 0.4, LOOK_MAX = 75 * Math.PI / 180, SHOVE = 0.3, TOK_T = 0.5, SERET_T = 0.35;
const STAIR_R = 1.2, AGENT_R = 0.35, LEAF_M = 0.1, FURN_E = 0.01; // kaki tangga, badan agen, marjin busur daun, toleransi tempel
// Terjangkit vs perabot geser: luncur terdorong (maks, minimal agar tidak hancur, lama) dan deteksi menempel (jarak ke persegi,
// laju, lama, pelebar persegi untuk ruas ke sasaran). Laju 1,0 (cadangan rancangan §11; 0,6 terlalu ketat: Terjangkit yang
// melihat sasaran di balik perabot rendah meluncur di mukanya ±0,6 m/dtk sehingga hitungan menempel terus terulang)
const PUSH_D = 0.9, PUSH_MIN = 0.5, PUSH_T = 0.3, BLK_R = 0.55, BLK_V = 1.0, BLK_T = 1.2, BLK_W = 0.35;
const SPAWN_R = [38, 62], SEEN_R = 70, NEAR_MIN = 30, WATCH_T = 12, CORPSE_T = 6;
const SEP = 0.7; // pemisah gerombolan: pasangan lebih dekat dari ini saling dorong
const POST_R = 2.5;
// rekan bot: penembak sedikit lebih jitu dari antar-bot BR (Terjangkit tidak menembak, jadi aturan ini hanya untuk rekan)
const BOT_RULES = { botErr: 1.8, botReact: 0.15, roamSpd: 4.6 };
const KIT_ME = { w: ['smg', 'pistol'], mags: 4, band: 2 };
const KIT_MATE = { w: ['ar', 'pistol'], mags: 6, band: 2 };
const SHOP = [
  { key: 1, id: 'ammo', name: 'Isi peluru', price: 150, note: 'Semua senjata · 6 magasin' },
  { key: 2, id: 'kit', name: 'P3K', price: 200, note: 'Darah penuh · maks 3' },
  { key: 3, id: 'shotgun', name: 'Shotgun Badai', price: 500, w: 'shotgun' },
  { key: 4, id: 'ar', name: 'Senapan Garuda', price: 600, w: 'ar' },
  { key: 5, id: 'lmg', name: 'SMR Gempa', price: 1200, w: 'lmg' },
  { key: 6, id: 'vest', name: 'Rompi lv.2', price: 400, note: 'Baru, daya tahan penuh' },
  { key: 7, id: 'frag', name: 'Granat', price: 150, note: 'Maks 3' },
];
// palet Terjangkit (bukan tubuh baru): kulit pucat kehijauan, pakaian kusam gelap
const ZSKIN = ['#8a9578', '#7f8a6f', '#949b86', '#86907a'];
const ZSHIRT = ['#3b3a35', '#4a4237', '#2f3533', '#4b4a44', '#3a302b', '#40463d', '#353038'];
const ZPANTS = ['#2a2a2c', '#34302a', '#2d3130', '#3a3631'];
const pickA = (L) => L[Math.random() * L.length | 0];
const rnd = (a, b) => a + Math.random() * (b - a);

function create(env) {
  const { me, agents, bots, col, zone, player, camera } = env;
  const H = A.home, POST = A.posts.ronda;
  let ui = null, intro = null, shopOn = false, holdF = false, endT = 0, kentT = 0, kentK = 0, jedaT = 0, spawnT = 0;
  const S = { // keadaan (M.st)
    state: 'siap', wave: 0, cleared: 0, spawned: 0, killed: 0, live: 0, pts: 0, earned: 0, zKills: 0, win: false, elapsed: 0,
    doors: new Map(), hits: new Map(), broken: new Set(), relocated: 0, bashes: 0, sfx: { dobrak: 0, jebol: 0, kentongan: 0, geram: 0, cakar: 0, palu: 0, patah: 0, seret: 0, tok: 0, roboh: 0 },
    bars: new Map(), barUsed: new Set(), barN: 0, barHits: 0, hold: null, mateKills: 0, matePts: 0,
    moved: new Set(), plugs: new Map(), grab: null, pushM: 0, plugN: 0, plugHits: 0, furnBroken: 0, // dorong perabot
  };
  let squad = [], pool = [], revives0 = 0;
  const zs = []; // Terjangkit aktif (hidup + mayat yang belum kembali ke cadangan)

  // ---------- pembantu ----------
  const xy = (a) => [a.pos.x, -a.pos.z];
  const standing = (h) => h.alive && !h.down && h.state === 'ground';
  const camPan = (x, y) => { const c = camera.position, dx = x - c.x, dz = -y - c.z; return [Math.hypot(dx, dz), -Math.sin(Math.atan2(dx, dz) - player.st.yaw)]; };
  const sound = (name, x, y) => { const [d, p] = camPan(x, y); S.sfx[name] = (S.sfx[name] || 0) + 1; cue(name, d, p); };
  const doorMid = (D) => [D.x + D.nx * D.T / 2, D.y + D.ny * D.T / 2];
  function seenByHuman(x, y, z = 0) {
    for (const h of squad) {
      if (!h.alive || h.state !== 'ground') continue;
      const d = Math.hypot(h.pos.x - x, -h.pos.z - y);
      if (d <= SEEN_R && col.los(h.pos.x, -h.pos.z, h.pos.y + (h.down ? 0.5 : 1.5), x, y, z + 1.5)) return true;
    }
    return false;
  }
  function squadCenter() {
    let x = 0, y = 0, n = 0;
    for (const h of squad) if (standing(h)) { x += h.pos.x; y -= h.pos.z; n++; }
    return n ? [x / n, y / n] : H.c;
  }

  // ---------- titik muncul Terjangkit ----------
  // cincin 38–62 m dari titik tengah regu (calon dari A.ring + acak), ≥ 4 m di dalam batas, bebas & di luar gedung,
  // ≥ 30 m dari manusia, tidak terlihat manusia mana pun ≤ 70 m (mata 1,5 m), tidak menimpa Terjangkit lain
  const cand = [];
  function spawnPoint() {
    const c = squadCenter();
    cand.length = 0;
    for (const p of A.ring) cand.push(p);
    for (let k = 0; k < 10; k++) { const t = Math.random() * Math.PI * 2, r = rnd(SPAWN_R[0], SPAWN_R[1]); cand.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]); }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [cand[i], cand[j]] = [cand[j], cand[i]]; }
    for (const p of cand) {
      let x = p[0] + rnd(-2, 2), y = p[1] + rnd(-2, 2);
      if (Math.hypot(x - A.c[0], y - A.c[1]) > A.r - 4) continue;
      if (col.blocked(x, y, 0.45) || col.inBuilding(x, y) >= 0) continue;
      let ok = true;
      for (const h of squad) if (h.alive && h.state === 'ground' && Math.hypot(h.pos.x - x, -h.pos.z - y) < NEAR_MIN) { ok = false; break; }
      if (!ok) continue;
      for (const o of zs) if (o.alive && o.state === 'ground' && Math.hypot(o.pos.x - x, -o.pos.z - y) < 1.2) { ok = false; break; }
      if (!ok || seenByHuman(x, y)) continue;
      return [x, y];
    }
    return null;
  }

  // ---------- Terjangkit ----------
  function pickKind(n) {
    if (n >= 5 && S.spawned % 12 === 11) return 'gempal'; // 1 dari 12
    return Math.random() < runnerP(n) ? 'lari' : 'jalan';
  }
  function spawnZ(kind, p) {
    const b = pool.find((o) => o.state === 'plane');
    if (!b) return false;
    const k = Z[kind];
    env.spawn(b, { x: p[0], y: p[1], z: 0, yaw: yawTo(p[0], p[1], H.c[0], H.c[1]) }, { w: [] });
    b.z = kind; b.name = k.name; b.hp = k.hp; b.zSpd = k.spd * rnd(0.93, 1.07);
    b.noDoor = true; b.noPack = true; b.brain = otak; b.poseFx = pose; b.bash = null; b.bashF = null; b.blkT = 0; b.bashAt = 0; b.zGoal = null;
    b.zw = { d: Infinity, t: env.now() }; b.grT = env.now() + rnd(1, 6); b.zT = Math.random() * 6;
    b.rig.root.scale.setScalar(k.scale * (b.look ? b.look.scale : 1));
    if (!b.zDress) { b.zDress = true; const sh = pickA(ZSHIRT); env.dress(b, { skin: pickA(ZSKIN), shirt: sh, sleeve: sh, pants: pickA(ZPANTS), hair: '#2b2a26', shoes: '#22201d', trim: '#4a463c', inner: pickA(ZSHIRT) }); }
    b.ai.next = Math.random() * 0.2;
    if (!zs.includes(b)) zs.push(b);
    return true;
  }
  function relocate(b) {
    const p = spawnPoint();
    if (!p) return;
    b.pos.set(p[0], 0, -p[1]); b.vel.set(0, 0);
    const a = b.ai; a.nav = null; a.route = null; a.goal = null; a.target = null; a.losOk = false; a.mode = 'chase'; a.stuckT = 0; a.stuckN = 0; a.anW = 0;
    b.bash = null; b.bashF = null; b.blkT = 0; b.zGoal = null; b.zw.d = Infinity; b.zw.t = env.now();
    S.relocated++;
  }
  // otak Terjangkit (b.brain, ±0,3 dtk): sasaran = manusia berdiri terdekat (yang tumbang bila tidak ada lagi). Terlihat
  // dekat (< 14 m, selantai) → mode 'fight'/tac 'melee': steer berlari lurus lalu memukul (bots.js). Tidak terlihat → mode
  // 'chase' dengan jalur nav (diulang bila sasaran bergeser > 2,5 m). Pintu tertutup di jalur → b.bash (RULES.door): diam
  // menghadap pintu, pukul tiap ±0,9 dtk sampai jebol (lalu ganjalnya bila ada). Menempel ≥ 1,2 dtk di perabot geser yang
  // menghalangi jalan ke sasaran → b.bashF: pukul perabot itu. Pengawas: 12 dtk tanpa mendekat ≥ 2 m dan tak terlihat → pindah.
  function otak(b, now, K) {
    const a = b.ai, x = b.pos.x, y = -b.pos.z;
    let t = null, bd = Infinity, td = null, tdd = Infinity;
    for (const h of squad) {
      if (!h.alive || h.state !== 'ground') continue;
      const d = Math.hypot(h.pos.x - x, -h.pos.z - y) + Math.abs(h.pos.y - b.pos.y) * 3;
      if (!h.down) { if (d < bd) { bd = d; t = h; } } else if (d < tdd) { tdd = d; td = h; }
    }
    if (!t) { t = td; bd = tdd; }
    if (!t) { a.mode = 'chase'; a.target = null; a.losOk = false; a.nav = null; return; }
    const tx = t.pos.x, ty = -t.pos.z, d = Math.hypot(tx - x, ty - y);
    a.target = t;
    a.losOk = d < 14 && Math.abs(t.pos.y - b.pos.y) < 1.4 && col.los(x, y, b.pos.y + 1.5, tx, ty, t.pos.y + (t.down ? 0.45 : 1.2));
    // pengawas kemajuan
    const W = b.zw;
    if (bd < W.d - 2) { W.d = bd; W.t = now; }
    else if (now - W.t > WATCH_T && !b.bash && !b.bashF && !a.losOk && !seenByHuman(x, y, b.pos.y)) { relocate(b); return; }
    if (b.bash) {
      const D = b.bash, m = doorMid(D); // pintu terganjal: tetap dipukul walau daunnya jebol / manusia terlihat di balik ganjal
      if (Math.hypot(m[0] - x, m[1] - y) > BASH_R + 0.6 || (!S.plugs.has(D) && (D.open || a.losOk))) b.bash = null;
      else {
        a.mode = 'chase'; a.nav = null; a.route = null; a.goal = null; a.losOk = false;
        b.yaw = a.scanYaw = Math.atan2(m[0] - x, -(m[1] - y)); a.scanT = now + 5; // menghadap daun pintu
        if (now >= b.bashAt) { b.bashAt = now + BASH_T * rnd(0.92, 1.08); bash(b, D, now); W.t = now; }
        return;
      }
    }
    if (b.bashF) {
      const f = b.bashF, R = rectAt(RA, f, f.x, f.y, f.rot);
      if (f.gone || f.fall || rectDist(R, x, y) > BLK_R + 0.35) b.bashF = null;
      else {
        a.mode = 'chase'; a.nav = null; a.route = null; a.goal = null; a.losOk = false;
        const p = rectNear(R, x, y);
        b.yaw = a.scanYaw = Math.atan2(p[0] - x, -(p[1] - y)); a.scanT = now + 5; // menghadap titik terdekat perabot
        if (now >= b.bashAt) { b.bashAt = now + BASH_T * rnd(0.92, 1.08); b.pose.punch = 1; S.bashes++; hitFurn(b, f, now); W.t = now; }
        return;
      }
    }
    const fb = blocker(b, x, y, tx, ty);
    if (!fb) b.blkT = 0;
    else if ((b.blkT += 0.3) < BLK_T) { a.stuckT = 0; a.anW = 0; } // tetap menekan: macet bawaan bot (lepas diri 1,2 dtk) ditahan selama dinilai
    else {
      b.blkT = 0; b.bashAt = now + 0.25;
      a.mode = 'chase'; a.nav = null; a.route = null; a.goal = null; a.losOk = false;
      const D = fb.plug;
      if (D && !S.broken.has(D) && (x - D.x) * D.nx + (y - D.y) * D.ny < 0) b.bash = D; // ganjal pintu utuh, dari luar: lapis lengkap
      else b.bashF = fb;
      return;
    }
    if (a.losOk) { a.mode = 'fight'; a.tac = 'melee'; a.seenAt = now; a.lastSeen.copy(t.pos); a.nav = null; a.route = null; a.goal = null; b.zGoal = null; return; }
    if (a.mode === 'fight') a.nav = null;
    a.mode = 'chase'; a.tac = null;
    if (!a.nav || !b.zGoal || Math.hypot(b.zGoal[0] - tx, b.zGoal[1] - ty) > 2.5) { K.go(b, tx, ty, b.zSpd, t.pos.y); b.zGoal = [tx, ty]; }
  }
  // lapis: palang → daun pintu → ganjal (perabot di muka dalam)
  function bash(b, D, now) {
    const P = S.plugs.get(D);
    if (S.broken.has(D) && !P) return;
    b.pose.punch = 1;
    S.bashes++;
    S.hits.set(D, (S.hits.get(D) || 0) + 1);
    if (P && S.broken.has(D)) { hitFurn(b, P, now); return; }
    const m = doorMid(D);
    let dmg = Z[b.z].door;
    const bar = S.bars.get(D) || 0;
    if (bar > 0) { // palang menahan dulu; sisa pukulan yang menghabiskannya diteruskan ke pintu
      S.barHits++;
      const left = bar - dmg;
      S.bars.set(D, Math.max(0, left)); barShow(D);
      if (left > 0) { sound(bar > BAR_HP / 2 && left <= BAR_HP / 2 ? 'patah' : 'dobrak', m[0], m[1]); return; }
      sound('patah', m[0], m[1]);
      dmg = -left;
      if (dmg <= 0) return;
    }
    const hp = (S.doors.has(D) ? S.doors.get(D) : DOOR_HP) - dmg;
    S.doors.set(D, hp);
    if (hp > 0) { sound('dobrak', m[0], m[1]); return; }
    // jebol: daun tak tergambar & tanpa collider, celah terbuka selamanya
    S.broken.add(D);
    D.sy = 0.001; D.ghost = 1;
    col.setDoor(D, true, null, now, b);
    sound('jebol', m[0], m[1]);
    if (P) { // pendobrak tetap di tempat; sisa pukulan diteruskan ke ganjal
      if (hp < 0) { P.hp = (P.hp ?? FURN[P.kind].hp) + hp; if (P.hp <= 0) topple(P, b, now); }
      return;
    }
    for (const o of zs) if (o.bash === D) o.bash = null;
  }
  // pose Terjangkit di atas pose dasar rig (b.poseFx, bots.js draw): lengan menjulur ke depan dengan ayun kecil, dada
  // condong, kepala miring; Pelari condong lebih jauh. Pukulan (rig.m.punch) menambah sentakan lengan.
  // Milestone 2: lengan atas sedikit ke dalam (z ∓0,14; dulu ±0,1 ke luar) dan siku lebih tertekuk (−0,35): tangan ±0,25 m
  // dari garis tengah, bukan ±0,25 m di luar bahu. Lengan yang menunjuk ke kamera dengan bidang pandang 70° tampak melebar ke
  // samping dari depan-serong bila tangan selebar bahu atau lebih.
  function pose(b, p, dt) {
    if (!b.alive) return;
    const R = b.rig.b, k = Z[b.z], t = (b.zT += dt), pk = b.rig.m.punch || 0;
    const f = b.z === 'lari' ? 8.5 : 3.1, sw = Math.sin(t * f) * (b.z === 'lari' ? 0.2 : 0.12);
    const ax = -1.2 - pk * 0.4; // lengan menjulur ke depan sedikit di bawah dada
    R.armL.rotation.set(ax + sw, 0, -0.14);
    R.armR.rotation.set(ax - sw, 0, 0.14);
    R.foreL.rotation.set(-0.35, 0, 0);
    R.foreR.rotation.set(-0.35, 0, 0);
    R.chest.rotation.x += k.lean;
    R.head.rotation.z += 0.22 * Math.sin(t * 0.6 + b.i);
    R.head.rotation.x += 0.12;
  }
  // pemisah gerombolan: pasangan < 0,7 m saling dorong setengah selisihnya (n² ≤ 1.128 pasang), hasil divalidasi collider.
  // Milestone 2 (anggaran ≤ 0,1 ms; terukur 0,14–0,19 ms pada 48 hidup, ±30 dorongan × col.resolve + col.guard per frame):
  // dorongan < 1 cm dilewati tanpa uji collider (±0,07 ms, kasar). Menjalankan tiap frame kedua (±0,04 ms) dicoba lalu
  // dibatalkan: dua dari dua simulasi 10 gelombang menyisakan sepasang Terjangkit menempel 48–91 dtk (main: 0).
  const push = new Float32Array(LIVE_MAX * 4 * 2);
  function separate() {
    let n = 0;
    const L = sepList; L.length = 0;
    for (const b of zs) if (b.alive && b.state === 'ground') L.push(b);
    n = L.length;
    if (n < 2) return;
    push.fill(0, 0, n * 2);
    for (let i = 0; i < n; i++) {
      const p = L[i], px = p.pos.x, pz = p.pos.z;
      for (let j = i + 1; j < n; j++) {
        const q = L[j], dx = q.pos.x - px, dz = q.pos.z - pz;
        if (dx > SEP || dx < -SEP || dz > SEP || dz < -SEP || Math.abs(q.pos.y - p.pos.y) > 1.2) continue;
        let d = Math.hypot(dx, dz), ux, uz;
        if (d >= SEP) continue;
        if (d < 1e-4) { const t = Math.random() * Math.PI * 2; ux = Math.cos(t); uz = Math.sin(t); d = 0; } else { ux = dx / d; uz = dz / d; }
        const s = (SEP - d) / 2;
        push[i * 2] -= ux * s; push[i * 2 + 1] -= uz * s; push[j * 2] += ux * s; push[j * 2 + 1] += uz * s;
      }
    }
    for (let i = 0; i < n; i++) {
      const vx = push[i * 2], vz = push[i * 2 + 1];
      if (vx * vx + vz * vz < 1e-4) continue;
      const b = L[i], x0 = b.pos.x, y0 = -b.pos.z, h = b.pos.y;
      const r = col.guard(x0, y0, col.resolve(x0 + vx, y0 - vz, 0.35, false, h), h, 0.35);
      b.pos.x = r.x; b.pos.z = -r.y;
    }
  }
  const sepList = [];

  // ---------- suara geram: tiap Terjangkit tiap 3–7 dtk, ≤ 6 per dtk (terdekat dulu), ≤ 35 m ----------
  let growlTok = 6;
  const growlQ = [];
  function growls(dt, now) {
    growlTok = Math.min(6, growlTok + dt * 6);
    growlQ.length = 0;
    const c = camera.position;
    for (const b of zs) {
      if (!b.alive || b.state !== 'ground' || now < b.grT) continue;
      const d = Math.hypot(b.pos.x - c.x, b.pos.z - c.z);
      b.grT = now + rnd(3, 7);
      if (d < 35) growlQ.push(b, d);
    }
    if (!growlQ.length) return;
    const idx = [];
    for (let i = 0; i < growlQ.length; i += 2) idx.push(i);
    idx.sort((p, q) => growlQ[p + 1] - growlQ[q + 1]);
    for (const i of idx) { if (growlTok < 1) break; growlTok--; const b = growlQ[i]; sound('geram', b.pos.x, -b.pos.z); }
  }

  // ---------- regu ----------
  function lineup() {
    const mates = agents.filter((a) => !a.isPlayer && a.i < 3); // rekan regu (lobi; slot kosong = bot)
    squad = [me, ...mates];
    pool = agents.filter((a) => !a.isPlayer && a.i >= 3);
    env.setTeams([{ team: 0, members: squad }, ...pool.map((b) => ({ team: 99, members: [b] }))]);
  }
  function spawnHuman(h, i) {
    const p = A.spawns[i % A.spawns.length], f = col.findFree(p[0], p[1], 6, 0.5) || p;
    env.spawn(h, { x: f[0], y: f[1], z: 0, yaw: yawTo(f[0], f[1], f[0], f[1] - 10) }, h.isPlayer ? KIT_ME : KIT_MATE); // menghadap selatan (rumah)
    if (!h.isPlayer) { h.brain = rekanOtak; h.noDoor = true; } // pintu lewat RULES.door (pintu berpalang tidak dibuka)
  }
  // otak rekan (b.brain): pikiran bot BR apa adanya, lalu untuk sasaran Terjangkit yang terlihat taktik berlindung /
  // mengintip / memburu / mendesak diganti baku tembak di tempat (steer 'engage' menjaga jarak senjata sendiri: mundur
  // bila Terjangkit terlalu dekat). Tanpa ini rekan menghabiskan waktu berlindung dari musuh yang tidak menembak.
  function rekanOtak(b, now, K) {
    K.think(b, now);
    const a = b.ai, t = a.target;
    if (a.mode !== 'fight' || !t || !t.z || !a.losOk || b.down) return;
    if (a.tac === 'cover' || a.tac === 'peek' || a.tac === 'hunt' || a.tac === 'flank' || a.tac === 'push') {
      a.tac = 'engage'; a.tacUntil = now + 1.2; a.cover = null; a.nav = null; a.route = null; b.crouch = false; b.prone = false;
    }
  }
  function refillMates() {
    for (const h of squad) {
      if (h.isPlayer || !h.alive) continue;
      for (const w of h.weapons) { if (!w) continue; const d = WEAPONS[w.kind]; h.ammo[d.ammo] = Math.min(AMMO_CAP[d.ammo] || 300, Math.max(h.ammo[d.ammo] || 0, d.mag * 6)); }
    }
  }

  // ---------- toko Pos Ronda ----------
  const nearPost = () => me.alive && !me.down && me.state === 'ground' && Math.hypot(me.pos.x - POST[0], -me.pos.z - POST[1]) <= POST_R && me.pos.y < 1;
  function owned(it) {
    if (it.w) return me.weapons.some((w) => w && w.kind === it.w);
    if (it.id === 'kit') return me.heals.kit >= 3;
    if (it.id === 'frag') return (me.nades.frag || 0) >= 3;
    if (it.id === 'vest') return me.vest >= 2 && me.vestHp === undefined;
    return false;
  }
  function shopData() {
    return { title: 'Pos Ronda', dana: S.pts + ' poin', cats: [], items: SHOP.map((it) => ({ key: it.key, name: it.name, price: it.price, note: it.note || '', st: owned(it) ? 'owned' : S.pts < it.price ? 'off' : '' })), hint: 'Angka = beli · F / B = tutup' };
  }
  function buy(it) {
    if (owned(it)) { cue('tolak'); env.hud.toast(it.w ? 'Sudah punya ' + it.name : 'Sudah penuh'); return; }
    if (S.pts < it.price) { cue('tolak'); env.hud.toast('Poin kurang · ' + it.name + ' ' + it.price); return; }
    S.pts -= it.price;
    if (it.id === 'ammo') {
      for (const w of me.weapons) { if (!w) continue; const d = WEAPONS[w.kind]; me.ammo[d.ammo] = Math.min(AMMO_CAP[d.ammo] || 300, Math.max(me.ammo[d.ammo] || 0, d.mag * 6)); }
    } else if (it.id === 'kit') me.heals.kit = (me.heals.kit || 0) + 1;
    else if (it.id === 'frag') me.nades.frag = (me.nades.frag || 0) + 1;
    else if (it.id === 'vest') { me.vest = 2; me.vestHp = undefined; }
    else if (it.w) {
      const prim = me.weapons[0] && me.weapons[1] ? (me.cur === 0 || me.cur === 1 ? me.cur : 0) : undefined;
      const r = giveWeapon(me, it.w, { replaceSlot: prim });
      if (r) {
        const d = WEAPONS[it.w], w = me.weapons[r.slot];
        me.ammo[d.ammo] = Math.min(AMMO_CAP[d.ammo] || 300, (me.ammo[d.ammo] || 0) + w.mag * 4);
        me.cur = -1; player.select(r.slot, true);
      }
    }
    cue('beli');
    env.hud.flash(it.name + ' · −' + it.price);
  }
  function setShop(on) {
    if (shopOn === on) return;
    shopOn = on;
    if (!on && ui) ui.shop(null);
  }

  // ---------- gelombang ----------
  function startKent() {
    S.state = 'kent'; kentT = 0; kentK = 0;
    S.wave++;
    ui.banner('Kentongan!', `Gelombang ${S.wave} dari ${WAVES} datang`, 'warn', 2.4);
  }
  const KNOCK = [0, 0.32, 0.64, 1.4, 1.72, 2.04, 2.9]; // pola 3-3-1
  function startWave() {
    S.state = 'gel'; S.spawned = 0; S.killed = 0; spawnT = 0;
    refillMates();
    ui.banner('Gelombang ' + S.wave, S.wave === WAVES ? 'Gelombang terakhir' : quota(S.wave) + ' Terjangkit', 'gold count', 1.8);
  }
  function waveClear() {
    S.cleared = S.wave;
    const bonus = PTS.wave * S.wave;
    S.pts += bonus; S.earned += bonus;
    if (S.wave >= WAVES) { end(true); return; }
    S.state = 'jeda'; jedaT = JEDA;
    S.barUsed.clear(); // tiap pintu boleh dipalang lagi
    for (const f of S.moved) if (!f.gone) { f.hp = FURN[f.kind].hp; f.reyot = false; } // perabot geser pulih, posisi tetap
    // yang gugur kembali di Pos Ronda; rekan diisi ulang
    squad.forEach((h, i) => { if (!h.alive) { spawnHuman(h, i); if (h.isPlayer) { ui.respawn(null); cue('muncul'); } } });
    refillMates();
    ui.banner(`Gelombang ${S.wave} bersih`, `+${bonus} poin · jeda ${JEDA} dtk · belanja di Pos Ronda`, 'gold', 3);
    cue('menang');
  }
  function end(win) {
    if (S.state === 'selesai' || S.state === 'akhir') return;
    S.state = 'selesai'; S.win = win; endT = END_T;
    setShop(false); holdEnd('keadaan'); grabEnd('keadaan'); holdF = false;
    if (ui) { ui.respawn(null); ui.outside(false); ui.banner(win ? 'Ronda selesai' : 'Regu tumbang', win ? 'Sepuluh gelombang bertahan · Pos Ronda aman' : `Gugur di gelombang ${S.wave}`, win ? 'gold' : 'bad', END_T + 1); }
    cue(win ? 'menang' : 'kalah');
  }
  function spawnTick(dt) {
    if (S.spawned >= quota(S.wave)) return;
    spawnT -= dt;
    if (spawnT > 0) return;
    spawnT = 0.35;
    let live = 0;
    for (const b of zs) if (b.alive && b.state === 'ground') live++;
    if (live >= liveCap(S.wave)) return;
    const p = spawnPoint();
    if (!p) { spawnT = 0.6; return; }
    if (spawnZ(pickKind(S.wave), p)) S.spawned++;
  }

  // ---------- kentongan (benda) ----------
  let prop = null;
  function placeProp() {
    const at = new THREE.Vector3(POST[0], 0, -POST[1]);
    new GLTFLoader().loadAsync('game/assets/modes/modeprops.glb').then((g) => {
      if (S.state === 'akhir') return;
      const pl = g.scene.getObjectByName('palang');
      if (pl && pl.isMesh) barMesh(pl.geometry, pl.material);
      const o = g.scene.getObjectByName('kentongan');
      if (!o) return;
      prop = o; o.parent && o.parent.remove(o);
      o.position.copy(at); o.rotation.set(0, Math.PI * 0.5, 0);
      o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      env.scene.add(o); o.updateMatrixWorld(true);
    }).catch(() => { // cadangan: tiang + bambu prosedural
      const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: '#7a5a34' });
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.12), mat); pole.position.y = 1.05; g.add(pole);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 8), new THREE.MeshLambertMaterial({ color: '#b8a060' })); tube.position.set(0.18, 1.5, 0); g.add(tube);
      g.position.copy(at); env.scene.add(g); g.updateMatrixWorld(true); prop = g;
      barMesh(new THREE.BoxGeometry(1.8, 0.035, 0.2).translate(0, 0.0175, 0), new THREE.MeshLambertMaterial({ color: '#8a6a45' }));
    });
  }

  // ---------- palang pintu ----------
  // dua bilah per pintu rumah dalam satu InstancedMesh (bilah glTF: X panjang 1,8, Y tebal 0,035 dari 0, Z lebar 0,2). Bilah
  // bersilang di muka luar daun pintu (daun ±0,035 m di tengah tebal dinding), tengah 1,1 m; sudut dipilih supaya ujungnya
  // tetap di dalam kusen (pintu #783 1,7 m → ±27°). Keadaan bilah: 0 tak tampil, 1 terpasang, 2 tergeletak di depan pintu.
  let homeDoors = [], bars = null;
  const BAR_Y = 1.1, ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const _m = new THREE.Matrix4(), _L = new THREE.Vector3(), _W = new THREE.Vector3(), _N = new THREE.Vector3(), _U = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
  function barMesh(geo, mat) {
    if (bars || !homeDoors.length) return;
    bars = new THREE.InstancedMesh(geo, mat, homeDoors.length * 2);
    bars.name = 'ronda_palang'; bars.frustumCulled = false; bars.castShadow = false; bars.receiveShadow = true;
    const tint = new THREE.Color(1.45, 1.32, 1.1); // kayu baru lebih terang dari daun pintu (terbaca dari 10 m)
    for (let i = 0; i < homeDoors.length * 2; i++) { bars.setMatrixAt(i, ZERO); bars.setColorAt(i, tint); }
    env.scene.add(bars);
    for (const D of homeDoors) barShow(D);
  }
  function barMatrix(D, j, st) {
    _U.set(D.ux, 0, -D.uy); _N.set(-D.nx, 0, D.ny); // sepanjang pintu; normal ke LUAR (three)
    const out = D.T / 2 - 0.037; // bilah menempel muka luar daun
    if (st === 1) {
      const a0 = Math.acos(Math.min(0.95, Math.max(0.3, (D.w - 0.12) / 1.8))), a = j ? -a0 : a0;
      _L.copy(_U).multiplyScalar(Math.cos(a)).addScaledVector(_Y, Math.sin(a)); // panjang
      _W.copy(_U).multiplyScalar(-Math.sin(a)).addScaledVector(_Y, Math.cos(a)); // lebar (di bidang pintu)
      const th = new THREE.Vector3().crossVectors(_W, _L); // tebal = W × L (basis X, Y, Z tangan kanan)
      if (th.dot(_N) < 0) { _L.negate(); th.negate(); }
      _m.makeBasis(_L, th, _W);
      const px = D.x + D.nx * out, py = D.y + D.ny * out;
      _m.setPosition(px + th.x * 0.036 * j, BAR_Y, -py + th.z * 0.036 * j); // bilah kedua menumpang di atas yang pertama
      return _m;
    }
    // tergeletak di tanah di depan pintu, sedikit serong
    const a = j ? 0.35 : -0.2;
    _L.copy(_U).multiplyScalar(Math.cos(a)).addScaledVector(_N, Math.sin(a));
    _W.crossVectors(_L, _Y);
    _m.makeBasis(_L, _Y, _W);
    const v = j ? 0.75 : 0.45, s = j ? 0.25 : -0.3, gx = D.x - D.nx * v + D.ux * s, gy = D.y - D.ny * v + D.uy * s;
    _m.setPosition(gx, (col.floorAt ? col.floorAt(gx, gy, D.z + 0.3) : 0) + 0.005 + j * 0.036, -gy); // di atas teras bila ada
    return _m;
  }
  // bilah pintu D menurut sisa HP palang: > 60 keduanya terpasang, ≤ 60 bilah pertama jatuh, 0 keduanya tergeletak
  function barShow(D) {
    const k = homeDoors.indexOf(D);
    if (k < 0) return;
    const has = S.bars.has(D), hp = S.bars.get(D) || 0;
    const want = [!has ? 0 : hp > BAR_HP / 2 ? 1 : 2, !has ? 0 : hp > 0 ? 1 : 2];
    for (let j = 0; j < 2; j++) {
      if (bars) bars.setMatrixAt(k * 2 + j, want[j] ? barMatrix(D, j, want[j]) : ZERO);
    }
    if (bars) bars.instanceMatrix.needsUpdate = true;
  }
  const isHome = (D) => !!D && homeDoors.includes(D);
  const barOpen = () => S.state === 'kent' || S.state === 'gel' || S.state === 'jeda';
  const canAct = () => me.alive && !me.down && me.state === 'ground';
  const mateDownNear = () => squad.some((h) => h !== me && h.alive && h.down && Math.hypot(h.pos.x - me.pos.x, h.pos.z - me.pos.z) < 2.0);
  const meDoor = () => col.doorNear(me.pos.x, -me.pos.z, me.pos.y, 1.9);
  // pintu rumah yang bisa ditahan F: tertutup, belum jebol, tanpa palang (poin & batas per gelombang diperiksa setelah ketuk)
  const holdable = (D) => isHome(D) && !D.open && !S.broken.has(D) && !(S.bars.get(D) > 0);
  function holdStart(D) {
    S.hold = { D, t: 0, x: me.pos.x, y: -me.pos.z, ok: false, knock: 0 };
  }
  function holdEnd(why) {
    const h = S.hold;
    if (!h) return;
    S.hold = null;
    if (ui) ui.hold(null);
    if (why === 'luka') env.hud.toast('Memalang batal · kena serang');
    else if (why === 'gerak') env.hud.toast('Memalang batal · jangan bergerak');
  }
  function holdTick(dt) {
    const h = S.hold;
    if (!h) return;
    const D = h.D;
    if (!canAct() || !barOpen() || !holdable(D)) { holdEnd('keadaan'); return; }
    if (Math.hypot(me.pos.x - h.x, -me.pos.z - h.y) > BAR_MOVE) { holdEnd('gerak'); return; }
    if (!holdF) { // dilepas: ketukan pendek = buka pintu seperti biasa (F milik mode selama ditekan)
      const tap = h.t < BAR_TAP;
      holdEnd('lepas');
      if (tap && S.plugs.has(D)) { cue('tolak'); env.hud.toast('Pintu terganjal · geser perabotnya dulu'); }
      else if (tap && col.setDoor(D, true, agents, env.now(), me)) houseDoor(true, 0.9, 0, false);
      return;
    }
    h.t += dt;
    if (h.t < BAR_TAP) return;
    if (!h.ok) {
      if (S.barUsed.has(D)) { cue('tolak'); env.hud.toast('Pintu ini sudah dipalang gelombang ini'); S.hold = null; return; }
      if (S.pts < BAR_COST) { cue('tolak'); env.hud.toast('Poin kurang · palang ' + BAR_COST); S.hold = null; return; }
      h.ok = true;
    }
    const m = doorMid(D);
    if (h.t >= BAR_TAP + h.knock * 0.5) { h.knock++; sound('palu', m[0], m[1]); }
    if (ui) ui.hold('Memalang pintu', h.t / BAR_T);
    if (h.t + 1e-6 >= BAR_T) {
      S.hold = null; if (ui) ui.hold(null);
      S.pts -= BAR_COST;
      S.bars.set(D, BAR_HP); S.barUsed.add(D); S.barN++;
      barShow(D);
      env.hud.flash('Pintu dipalang · +' + BAR_HP + ' · −' + BAR_COST);
    }
  }
  const onKeyUp = (e) => { if (e.code === 'KeyF') holdF = false; };
  const onBlur = () => { holdF = false; };

  // ---------- dorong perabot (milestone 2b, docs/rancangan/2026-12-03/dorong-perabot.md) ----------
  // Tahan F 0,4 dtk sambil membidik perabot geser (sinar datar ≤ 1,35 m dari pusat badan) → dipegang: W dorong / S tarik
  // sepanjang normal muka yang dipegang, lepas F = letakkan. Sejak 0,25 dtk perabot asli tidak digambar interior (f.off +
  // interiors.refresh); mode menggambar pengganti (rekaman perabot 3D sendiri; pose asal f.p0 → biji motif tetap) dan
  // collider dipindah tiap langkah (col.moveFurn). Tiap langkah diuji persis: persegi vs poligon padat, busur daun pintu,
  // agen, kaki tangga, tapak rumah; langkah pemain sendiri lewat col.step.
  let HM = null, HP0 = null, movable = [], furnDoors = [], zoneD = null;
  const furnPi = new Set(), seen = new Set(), sectC = new Map(), reps = new Map(), falls = [];
  const RA = { x: 0, y: 0, c: 1, s: 0, hw: 0, hd: 0 }, RB = { x: 0, y: 0, c: 1, s: 0, hw: 0, hd: 0 }, LB = [0, 1];
  const WHY = { dinding: 'Terhalang dinding', perabot: 'Terhalang perabot', pintu: 'Terhalang pintu', tangga: 'Terhalang tangga', orang: 'Terhalang orang', keluar: 'Tidak bisa keluar rumah', ambang: 'Terhalang ayunan pintu',
    kecil: 'Terlalu kecil untuk mengganjal', buka: 'Tutup pintu dulu', ada: 'Sudah ada ganjal', reyot: 'Reyot · pulih saat gelombang bersih' };
  const doorName = (D) => 'Pintu ' + (Math.abs(D.ny) >= Math.abs(D.nx) ? (D.ny < 0 ? 'utara' : 'selatan') : D.nx < 0 ? 'timur' : 'barat'); // sisi luar = −n
  const hdOf = (f) => f.d / 2 + (f.kind === 'table' ? 0.51 : 0); // meja makan: persegi collider termasuk kursi (collide.js furnPts)
  function rectAt(R, f, x, y, rot, e = 0) { R.x = x; R.y = y; R.c = Math.cos(rot); R.s = Math.sin(rot); R.hw = f.w / 2 - e; R.hd = hdOf(f) - e; return R; }
  function rectBox(f, x, y, rot) { const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), hw = f.w / 2, hd = hdOf(f), ex = hw * c + hd * s, ey = hw * s + hd * c; return [x - ex, y - ey, x + ex, y + ey]; }
  function pipFlat(x, y, a) {
    let ins = false;
    for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) {
      const xi = a[2 * i], yi = a[2 * i + 1], xj = a[2 * j], yj = a[2 * j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  const clipT = (p, q) => { // satu sisi Liang–Barsky pada LB = [t0, t1]
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) { if (r > LB[1]) return false; if (r > LB[0]) LB[0] = r; } else { if (r < LB[0]) return false; if (r < LB[1]) LB[1] = r; }
    return true;
  };
  function segBox(x0, y0, x1, y1, hw, hd) { const dx = x1 - x0, dy = y1 - y0; LB[0] = 0; LB[1] = 1; return clipT(-dx, x0 + hw) && clipT(dx, hw - x0) && clipT(-dy, y0 + hd) && clipT(dy, hd - y0); }
  function rectPoly(R, a) { // persegi R menyentuh poligon datar a [x, y, …]? (sisi memotong / persegi di dalam poligon)
    const n = a.length >> 1;
    let pu = 0, pv = 0;
    for (let i = 0; i <= n; i++) {
      const k = (i % n) * 2, dx = a[k] - R.x, dy = a[k + 1] - R.y, u = dx * R.c + dy * R.s, v = dy * R.c - dx * R.s;
      if (i && segBox(pu, pv, u, v, R.hw, R.hd)) return true;
      pu = u; pv = v;
    }
    return pipFlat(R.x, R.y, a);
  }
  function rectDist(R, px, py) { const dx = px - R.x, dy = py - R.y; return Math.hypot(Math.max(Math.abs(dx * R.c + dy * R.s) - R.hw, 0), Math.max(Math.abs(dy * R.c - dx * R.s) - R.hd, 0)); }
  function polyDist(x, y, a) { // jarak titik ke tepi poligon datar
    let best = Infinity;
    for (let i = 0, n = a.length >> 1, j = n - 1; i < n; j = i++) {
      const ax = a[2 * j], ay = a[2 * j + 1], dx = a[2 * i] - ax, dy = a[2 * i + 1] - ay, L = dx * dx + dy * dy, t = L > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
      best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
    return best;
  }
  // sebab langkah pemain terpotong saat menarik: poligon padat terdekat dari badan di tujuan (x, y); bawaan dinding
  function stepWhy(x, y) {
    let why = 'dinding', best = 0.38;
    seen.clear();
    col.near(x, y, 0.5, (c) => {
      for (const pi of c.p) {
        if (seen.has(pi)) continue;
        seen.add(pi);
        const G = col.polys[pi];
        if (!(G.h >= 0.35) || G.z0 > 1.9 || G.b === -1) continue;
        const d = pipFlat(x, y, G.pts) ? 0 : polyDist(x, y, G.pts);
        if (d < best) { best = d; why = G.stair ? 'tangga' : G.leaf || G.door ? 'pintu' : furnPi.has(pi) ? 'perabot' : 'dinding'; }
      }
    });
    return why;
  }
  function rayRect(R, x, y, dx, dy) { // jarak sinar (x, y) + t·(dx, dy) ke persegi R; Infinity bila meleset
    const px = x - R.x, py = y - R.y, ou = px * R.c + py * R.s, ov = py * R.c - px * R.s, du = dx * R.c + dy * R.s, dv = dy * R.c - dx * R.s;
    let t0 = 0, t1 = Infinity;
    if (Math.abs(du) < 1e-9) { if (Math.abs(ou) > R.hw) return Infinity; } else { const a = (-R.hw - ou) / du, b = (R.hw - ou) / du; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (Math.abs(dv) < 1e-9) { if (Math.abs(ov) > R.hd) return Infinity; } else { const a = (-R.hd - ov) / dv, b = (R.hd - ov) / dv; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    return t0 <= t1 ? t0 : Infinity;
  }
  // busur ayun daun pintu D (rumah: ke dalam; kamar mandi: ke luar = kamar tidur) + marjin, satu poligon datar per daun;
  // engsel = interiors.js leafPose / collide.js leafFlat. Disimpan per pintu, dihitung ulang bila engselnya dibalik (fitDoor).
  function sectors(D) {
    let C = sectC.get(D);
    if (C && C.ux === D.ux && C.uy === D.uy) return C.list;
    C = { ux: D.ux, uy: D.uy, list: [] };
    const hw = D.w / 2, lw = D.w / D.leaves, R = lw + LEAF_M, dir = D.bath ? -1 : 1;
    for (let l = 0; l < D.leaves; l++) {
      const hu = l === 0 ? -hw : hw, du = l === 0 ? 1 : -1, cx = D.x + D.ux * hu + D.nx * D.T / 2, cy = D.y + D.uy * hu + D.ny * D.T / 2, a = [cx, cy];
      for (let k = 0; k <= 6; k++) { const t = k / 6 * Math.PI / 2, u = du * Math.cos(t) * R, v = dir * Math.sin(t) * R; a.push(cx + D.ux * u + D.nx * v, cy + D.uy * u + D.ny * v); }
      C.list.push(a);
    }
    sectC.set(D, C);
    return C.list;
  }
  // Pose (x, y, rot) perabot f: null = sah, atau sebab (kunci WHY; pintu/busur yang ditabrak → zoneD). Poligon f sendiri
  // dimatikan selama uji. Sebab yang sudah ada di pose lama (ox, oy, orot) dan tidak memburuk (pusat tidak mendekatinya)
  // diabaikan: perabot yang terlanjur menempel tetap bisa ditarik menjauh. plugD: busur pintu itu boleh (pose ganjal).
  // skip: agen yang tidak dihitung (pemain yang memegang; null saat perabot terdorong Terjangkit).
  function poseBad(f, x, y, rot, ox = x, oy = y, orot = rot, plugD = null, skip = me) {
    zoneD = null;
    const R = rectAt(RA, f, x, y, rot, FURN_E), O = rectAt(RB, f, ox, oy, orot, FURN_E);
    for (let k = 0; k < 4; k++) { const a = k & 1 ? 1 : -1, b = k & 2 ? 1 : -1; if (!pipFlat(x + a * R.hw * R.c - b * R.hd * R.s, y + a * R.hw * R.s + b * R.hd * R.c, HP0)) return 'keluar'; }
    const st = A.home.stair, ds = rectDist(R, st[0], st[1]);
    if (ds < STAIR_R && !(rectDist(O, st[0], st[1]) < STAIR_R && ds >= rectDist(O, st[0], st[1]) - 1e-4)) return 'tangga';
    let why = null;
    const rr = Math.hypot(R.hw, R.hd) + 0.1;
    seen.clear();
    col.furnSolid(f, false);
    col.near(x, y, rr, (c) => {
      if (why) return;
      for (const pi of c.p) {
        if (seen.has(pi)) continue;
        seen.add(pi);
        const G = col.polys[pi];
        if (!(G.h >= 0.35) || G.z0 >= f.h || G.b === -1 || G.x1 < x - rr || G.x0 > x + rr || G.y1 < y - rr || G.y0 > y + rr || !rectPoly(R, G.pts)) continue;
        if (rectPoly(O, G.pts) && polyDist(x, y, G.pts) >= polyDist(ox, oy, G.pts) - 1e-4) continue;
        why = G.stair ? 'tangga' : G.leaf || G.door ? 'pintu' : furnPi.has(pi) ? 'perabot' : 'dinding';
        zoneD = G.leaf || G.door || null;
        return;
      }
    });
    col.furnSolid(f, true);
    if (why) return why;
    for (const D of furnDoors) {
      if (S.broken.has(D) || D === plugD) continue; // pintu jebol tidak berayun lagi
      for (const a of sectors(D)) {
        if (!rectPoly(R, a) || (rectPoly(O, a) && Math.hypot(x - D.x, y - D.y) >= Math.hypot(ox - D.x, oy - D.y) - 1e-4)) continue;
        zoneD = D;
        return 'ambang';
      }
    }
    for (const a of agents) {
      if (a === skip || !a.alive || a.state !== 'ground' || Math.abs(a.pos.y) > 1) continue;
      const ax = a.pos.x, ay = -a.pos.z, d = rectDist(R, ax, ay);
      if (d > AGENT_R || (rectDist(O, ax, ay) <= AGENT_R && d >= rectDist(O, ax, ay) - 1e-4)) continue;
      return 'orang';
    }
    return null;
  }
  const inZone = (f, x, y, rot, D) => { const R = rectAt(RA, f, x, y, rot, FURN_E); return sectors(D).some((a) => rectPoly(R, a)); };
  // Ganjal (§3.2): perabot yang didorong ke busur pintu rumah D searah normalnya meluncur 0,25 dtk ke pose ganjal — pusat
  // D + n·(T + d/2 + 0,03), sumbu w sejajar pintu, muka depan ke dalam (diputar bila perlu) — bila lebarnya cukup, pintu
  // tertutup/jebol, belum ada ganjal lain, tidak reyot, dan pose itu sah. Pemain tetap memegang dari sisi dalam. → sebab / null
  function plugTry(g, f, D) {
    if (f.w < D.w - 0.8) return 'kecil';
    if (D.open && !S.broken.has(D)) return 'buka';
    if (S.plugs.has(D) && S.plugs.get(D) !== f) return 'ada';
    if (f.reyot) return 'reyot';
    const hd = hdOf(f), rot = Math.atan2(-D.nx, D.ny), k = D.T + hd + 0.03, x = D.x + D.nx * k, y = D.y + D.ny * k;
    const why = poseBad(f, x, y, rot, f.x, f.y, f.rot, D);
    if (why) return why;
    const lat = Math.max(-f.w / 2, Math.min(f.w / 2, (g.px - x) * D.ux + (g.py - y) * D.uy)), px = x + D.ux * lat + D.nx * (hd + GRIP), py = y + D.uy * lat + D.ny * (hd + GRIP);
    const o = [f.x, f.y, f.rot];
    f.x = x; f.y = y; f.rot = rot; col.moveFurn(f);
    if (col.blocked(px, py, 0.33) || col.crossed(g.px, g.py, px, py, 0)) { f.x = o[0]; f.y = o[1]; f.rot = o[2]; col.moveFurn(f); return 'dinding'; }
    slideTo(g, o, px, py);
    g.nx = -D.nx; g.ny = -D.ny;
    f.plug = D; S.plugs.set(D, f); S.plugN++;
    if (f.hp === undefined) f.hp = FURN[f.kind].hp;
    S.moved.add(f);
    sound('seret', x, y); sound('tok', x, y);
    env.hud.flash(doorName(D) + ' terganjal · ' + FURN[f.kind].name + ' ' + Math.ceil(f.hp));
    return null;
  }
  // tarik ganjal (S): meluncur ke dalam rumah sampai lepas dari busur ayun pintunya (tidak pernah berhenti di dalam busur)
  function plugPull(g, f, D) {
    for (let k = 0.05; k <= 1.5; k += 0.05) {
      const x = f.x + D.nx * k, y = f.y + D.ny * k;
      if (inZone(f, x, y, f.rot, D)) continue;
      const why = poseBad(f, x, y, f.rot, f.x, f.y, f.rot, D);
      if (why) return why;
      const tx = g.px + D.nx * k, ty = g.py + D.ny * k;
      col.furnSolid(f, false);
      const r = col.step(g.px, g.py, tx, ty, 0.35, false, 0), blk = Math.hypot(r.x - tx, r.y - ty) > 0.02 ? stepWhy(tx, ty) : null;
      col.furnSolid(f, true);
      if (blk) return blk;
      const o = [f.x, f.y, f.rot];
      f.x = x; f.y = y; col.moveFurn(f);
      slideTo(g, o, tx, ty);
      f.plug = null; S.plugs.delete(D);
      S.pushM += k;
      sound('seret', x, y);
      return null;
    }
    return 'dinding';
  }
  // luncur 0,25 dtk: collider sudah di pose akhir tetapi tembus selama meluncur (ganjal yang ditarik menimpa tempat pemain
  // yang belum mundur); pengganti & pemain diinterpolasi dari pose lama o / tempat pemain lama
  function slideTo(g, o, px, py) { g.slide = { t: 0, x0: o[0], y0: o[1], r0: o[2], px0: g.px, py0: g.py }; g.px = px; g.py = py; col.furnSolid(g.f, false); }
  // perabot geser yang dibidik: pemain berdiri di rumah (teras ikut), sinar datar searah pandang ≤ 1,35 m, tidak terhalang
  // sekat / perabot lain (ruas badan → titik kena, poligon sasaran dimatikan)
  function aimFurn() {
    if (!HM || !canAct() || !barOpen() || me.pos.y > 0.5 || col.inBuilding(me.pos.x, -me.pos.z) !== HM.i) return null;
    const x = me.pos.x, y = -me.pos.z, dx = Math.sin(player.st.yaw), dy = -Math.cos(player.st.yaw);
    let best = null, bt = AIM_R;
    for (const f of movable) { if (f.gone || f.fall) continue; const t = rayRect(rectAt(RA, f, f.x, f.y, f.rot), x, y, dx, dy); if (t < bt) { bt = t; best = f; } }
    if (!best) return null;
    col.furnSolid(best, false);
    const hid = col.crossed(x, y, x + dx * bt, y + dy * bt, 0);
    col.furnSolid(best, true);
    return hid ? null : best;
  }
  // pengganti perabot f di pose (x, y, rot): rekaman perabot 3D sendiri (interiors.addFurn: pose asal f.p0 → model, warna, biji
  // motif sama dengan aslinya), dibuat ulang tiap langkah; cadangan tanpa perabot 3D: kotak Lambert seukuran perabot. Satu
  // pengganti per perabot (yang dipegang, yang meluncur terdorong Terjangkit)
  function repShow(f, x = f.x, y = f.y, rot = f.rot) {
    const F = env.furniture;
    let R = reps.get(f);
    if (!R) reps.set(f, (R = { rec: null, box: null }));
    if (R.rec) { F.hide(R.rec); R.rec = null; }
    if (F && !F.disabled) {
      const B = F.begin(HM);
      if (B && env.interiors.addFurn(B, x === f.x && y === f.y && rot === f.rot ? f : { ...f, x, y, rot }, 0)) { R.rec = F.commit(B); F.show(R.rec); if (R.box) R.box.visible = false; return; }
    }
    if (!R.box) { R.box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#8a6a45' })); R.box.name = 'ronda_perabot'; env.scene.add(R.box); }
    R.box.visible = true;
    R.box.scale.set(f.w, f.h, f.d);
    R.box.position.set(x, f.h / 2, -y);
    R.box.rotation.set(0, rot, 0);
  }
  function repHide(f) {
    const R = reps.get(f);
    if (!R) return;
    if (R.rec) { env.furniture.hide(R.rec); R.rec = null; }
    if (R.box) R.box.visible = false;
  }
  // muka yang dipegang: normal luar paling berlawanan dengan arah pandang; n = normal ke dalam (arah dorong); pemain 0,4 m di
  // depan muka, geser samping dijepit ke setengah panjang muka (tengah muka bila tempat itu terhalang) → null bila tak ada tempat
  function gripAt(f) {
    const vx = Math.sin(player.st.yaw), vy = -Math.cos(player.st.yaw), c = Math.cos(f.rot), s = Math.sin(f.rot), hw = f.w / 2, hd = hdOf(f);
    let ox = c, oy = s, e = hw, L = hd, bd = c * vx + s * vy;
    for (const [qx, qy, qe, qL] of [[-c, -s, hw, hd], [-s, c, hd, hw], [s, -c, hd, hw]]) { const d = qx * vx + qy * vy; if (d < bd) { bd = d; ox = qx; oy = qy; e = qe; L = qL; } }
    const tx = -oy, ty = ox, cx = f.x + ox * e, cy = f.y + oy * e, mx = me.pos.x, my = -me.pos.z;
    for (const lat of [Math.max(-L, Math.min(L, (mx - cx) * tx + (my - cy) * ty)), 0]) {
      const px = cx + tx * lat + ox * GRIP, py = cy + ty * lat + oy * GRIP;
      if (!col.blocked(px, py, 0.33) && !col.crossed(mx, my, px, py, 0)) return { nx: -ox, ny: -oy, px, py };
    }
    return null;
  }
  function grabStart(f) {
    S.grab = { f, st: 'tahan', t: 0, x: me.pos.x, y: -me.pos.z, x0: f.x, y0: f.y, r0: f.rot, req: false, swap: false, why: null, whyT: 0, tokT: 0, seretT: 0, nx: 0, ny: 0, px: 0, py: 0, ax: 0, ay: 0, slide: null };
  }
  // pegangan selesai: perabot tinggal di pose kini. Sudah ditukar (req) → kembali digambar interior, pengganti dibuang saat
  // pertukaran selesai; bergeser → nav dikosongkan di kotak lama ∪ baru + 1 m, bayangan diperbarui, masuk S.moved
  function grabEnd(why) {
    const g = S.grab;
    if (!g) return;
    S.grab = null;
    if (ui) ui.hold(null);
    if (g.slide) col.furnSolid(g.f, true);
    if (why === 'luka') env.hud.toast(g.st === 'tahan' ? 'Memegang batal · kena serang' : 'Perabot lepas · kena serang');
    else if (why === 'gerak') env.hud.toast('Memegang batal · jangan bergerak');
    if (!g.req) return;
    const f = g.f, moved = Math.hypot(f.x - g.x0, f.y - g.y0) > 0.01 || f.rot !== g.r0;
    f.off = false;
    env.interiors.refresh(HM.i, () => { if (!f.off) repHide(f); if (moved) env.refreshShadows(me.pos); }); // f.off lagi: dipegang ulang / terdorong
    if (!moved) return;
    const a = rectBox(f, g.x0, g.y0, g.r0), b = rectBox(f, f.x, f.y, f.rot);
    bots.kit.nav.forget(Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[2], b[2]) + 1, Math.max(a[3], b[3]) + 1);
    S.moved.add(f);
    if (f.hp === undefined) f.hp = FURN[f.kind].hp;
  }
  function grabTick(dt, now) {
    const g = S.grab;
    if (!g) return;
    const f = g.f, K = FURN[f.kind];
    if (!canAct() || !barOpen()) { grabEnd('keadaan'); return; }
    if (g.st === 'tahan') {
      if (Math.hypot(me.pos.x - g.x, -me.pos.z - g.y) > BAR_MOVE) { grabEnd('gerak'); return; }
      if (!holdF) { grabEnd('lepas'); return; } // ketukan pendek: tidak terjadi apa-apa (sebelum 0,25 dtk belum ada pertukaran)
      g.t += dt;
      if (ui) ui.hold('Memegang ' + K.name, g.t / GRAB_T);
      if (g.t >= BAR_TAP && !g.req) { // ketukan tidak membangun ulang interior
        g.req = true;
        if (!f.p0) f.p0 = [f.x, f.y, f.rot];
        f.off = true;
        env.interiors.refresh(HM.i, () => { if (S.grab === g) { repShow(f); g.swap = true; } });
      }
      if (g.t < GRAB_T || !g.swap) return;
      const q = gripAt(f);
      if (!q) { cue('tolak'); env.hud.toast('Tidak ada tempat untuk memegang ' + K.name); grabEnd('tempat'); return; }
      Object.assign(g, q, { st: 'pegang', ax: q.px, ay: q.py });
      if (ui) ui.hold(null);
      me.pos.x = g.px; me.pos.z = -g.py; me.vel.set(0, 0);
      return;
    }
    if (!holdF) { grabEnd('lepas'); return; }
    if (Math.hypot(me.pos.x - g.ax, -me.pos.z - g.ay) > SHOVE) { grabEnd('terdorong'); return; }
    if (Math.sin(player.st.yaw) * g.nx - Math.cos(player.st.yaw) * g.ny < Math.cos(LOOK_MAX)) { grabEnd('pandang'); return; }
    if (now >= g.whyT) g.why = null;
    const thr = player.input().throttle;
    if (g.slide) { // luncur ganjal masuk / keluar
      const L = g.slide, k = Math.min(1, (L.t += dt) / 0.25), e = k * (2 - k);
      let dr = f.rot - L.r0; dr -= Math.round(dr / (Math.PI * 2)) * Math.PI * 2;
      repShow(f, L.x0 + (f.x - L.x0) * e, L.y0 + (f.y - L.y0) * e, L.r0 + dr * e);
      g.ax = L.px0 + (g.px - L.px0) * e; g.ay = L.py0 + (g.py - L.py0) * e;
      if (k >= 1) { g.slide = null; col.furnSolid(f, true); }
    } else if (thr) {
      const mx = g.nx * thr, my = g.ny * thr; // arah gerak perabot
      let why = null, done = false;
      if (f.plug) why = mx * f.plug.nx + my * f.plug.ny > 0.9 ? plugPull(g, f, f.plug) : 'ganjal'; // ganjal hanya bisa ditarik ke dalam
      else {
        const d = thr * K.v * Math.min(dt, 0.05), x = f.x + g.nx * d, y = f.y + g.ny * d, tx = g.px + g.nx * d, ty = g.py + g.ny * d;
        why = poseBad(f, x, y, f.rot, f.x, f.y, f.rot);
        let D = why === 'ambang' || why === 'pintu' ? zoneD : null;
        if (!D) for (const E of homeDoors) if (S.broken.has(E) && inZone(f, x, y, f.rot, E)) { D = E; break; } // busur pintu jebol tidak menghalangi, tetapi tetap tempat ganjal
        if (D && homeDoors.includes(D) && mx * D.nx + my * D.ny < -0.9) { why = plugTry(g, f, D); done = !why; }
        if (!why && !done) { // langkah pemain: tarik ke dinding berhenti
          col.furnSolid(f, false);
          const r = col.step(g.px, g.py, tx, ty, 0.35, false, 0), blk = Math.hypot(r.x - tx, r.y - ty) > 0.02 ? stepWhy(tx, ty) : null;
          col.furnSolid(f, true);
          if (blk) why = blk;
          else {
            f.x = x; f.y = y; col.moveFurn(f);
            g.px = g.ax = tx; g.py = g.ay = ty;
            S.pushM += Math.abs(d);
            repShow(f);
            if (now >= g.seretT) { g.seretT = now + SERET_T; sound('seret', f.x, f.y); }
          }
        }
      }
      if (why) {
        g.why = why; g.whyT = now + 0.6;
        if (now >= g.tokT) { g.tokT = now + TOK_T; sound('tok', f.x, f.y); }
      }
    }
    me.pos.x = g.ax; me.pos.z = -g.ay; me.vel.set(0, 0);
  }

  // ---------- Terjangkit vs perabot geser (§3.4) ----------
  // Hanya perabot yang pernah digeser pemain (S.moved). Ganjal di pintu utuh didobrak lewat lapis pintu (bash); ganjal di
  // pintu jebol dan rintangan lain lewat b.bashF (otak: menempel ≥ 1,2 dtk). Kerusakan = nilai door jenis Terjangkit.
  function segRect(R, x0, y0, x1, y1) { // ruas memotong persegi R?
    const ax = x0 - R.x, ay = y0 - R.y, bx = x1 - R.x, by = y1 - R.y;
    return segBox(ax * R.c + ay * R.s, ay * R.c - ax * R.s, bx * R.c + by * R.s, by * R.c - bx * R.s, R.hw, R.hd);
  }
  function rectNear(R, px, py) { // titik persegi R terdekat ke (px, py)
    const dx = px - R.x, dy = py - R.y, u = Math.max(-R.hw, Math.min(R.hw, dx * R.c + dy * R.s)), v = Math.max(-R.hd, Math.min(R.hd, dy * R.c - dx * R.s));
    return [R.x + u * R.c - v * R.s, R.y + u * R.s + v * R.c];
  }
  // perabot yang ditempeli Terjangkit di (x, y) menuju sasaran (tx, ty): pusat ≤ 0,55 m dari persegi, laju < 1,0, ruas ke
  // sasaran memotong persegi yang diperlebar 0,35. Yang reyot (HP 0) ikut: satu pukulan merobohkannya lagi.
  function blocker(b, x, y, tx, ty) {
    if (!(b.moveSpeed < BLK_V)) return null;
    for (const f of S.moved) {
      if (f.gone || f.fall) continue;
      const R = rectAt(RA, f, f.x, f.y, f.rot);
      if (rectDist(R, x, y) > BLK_R) continue;
      R.hw += BLK_W; R.hd += BLK_W;
      if (segRect(R, x, y, tx, ty)) return f;
    }
    return null;
  }
  // pukulan ke perabot: bunyi dobrak, patah sekali saat HP turun ke ≤ 50 %; HP 0 → terdorong / hancur
  function hitFurn(b, f, now) {
    if (f.gone || f.fall) return;
    S.plugHits++;
    const K = FURN[f.kind], h0 = f.hp ?? K.hp, h1 = h0 - Z[b.z].door;
    f.hp = Math.max(0, h1);
    if (h1 > 0) { sound(h0 > K.hp / 2 && h1 <= K.hp / 2 ? 'patah' : 'dobrak', f.x, f.y); return; }
    topple(f, b, now);
  }
  // HP 0: terdorong searah pukulan (ganjal: sepanjang normal pintunya) sejauh pose sah ≤ 0,9 m — agen di jalurnya (pemain
  // termasuk; yang memegang melepasnya dulu) menghentikan, tidak didorong. ≥ 0,5 m → reyot (tidak bisa mengganjal sampai
  // gelombang bersih), pengganti meluncur 0,3 dtk; kurang → hancur (collider mati, tidak digambar). Collider langsung di pose
  // akhir; pendobrak perabot / pintu ganjal ini dilepas; nav dikosongkan di kotak lama ∪ baru + 1 m.
  function topple(f, b, now) {
    if (S.grab && S.grab.f === f) grabEnd('roboh');
    const D = f.plug, x0 = f.x, y0 = f.y;
    let dx = x0 - b.pos.x, dy = y0 + b.pos.z;
    if (D) { const s = dx * D.nx + dy * D.ny < 0 ? -1 : 1; dx = D.nx * s; dy = D.ny * s; } else { const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; }
    let k = 0;
    for (let s = 0.05; s <= PUSH_D + 1e-6; s += 0.05) { if (poseBad(f, x0 + dx * s, y0 + dy * s, f.rot, x0 + dx * k, y0 + dy * k, f.rot, D, null)) break; k = s; }
    if (D) {
      f.plug = null; S.plugs.delete(D);
      if (Math.hypot(me.pos.x - x0, -me.pos.z - y0) <= 35) env.hud.flash('Ganjal ' + doorName(D).toLowerCase() + ' tembus!');
    }
    for (const o of zs) { if (o.bashF === f) o.bashF = null; if (D && o.bash === D && S.broken.has(D)) o.bash = null; }
    f.hp = 0;
    if (!f.p0) f.p0 = [x0, y0, f.rot];
    f.off = true;
    if (k >= PUSH_MIN - 1e-6) {
      f.reyot = true;
      f.x = x0 + dx * k; f.y = y0 + dy * k; col.moveFurn(f);
      const L = (f.fall = { t: -1, x0, y0 });
      falls.push(f);
      sound('roboh', x0, y0);
      env.interiors.refresh(HM.i, () => { if (f.fall === L) { L.t = 0; repShow(f, x0, y0, f.rot); } }); // luncur mulai saat asli hilang
    } else {
      f.gone = true; S.furnBroken++;
      col.furnSolid(f, false);
      sound('jebol', x0, y0);
      env.interiors.refresh(HM.i, () => { repHide(f); env.refreshShadows(me.pos); });
    }
    const a = rectBox(f, x0, y0, f.rot), c = rectBox(f, f.x, f.y, f.rot);
    bots.kit.nav.forget(Math.min(a[0], c[0]) - 1, Math.min(a[1], c[1]) - 1, Math.max(a[2], c[2]) + 1, Math.max(a[3], c[3]) + 1);
  }
  function fallTick(dt) {
    for (let i = falls.length - 1; i >= 0; i--) {
      const f = falls[i], L = f.fall;
      if (L.t < 0) continue; // menunggu interior dibangun ulang tanpa perabot ini
      const k = Math.min(1, (L.t += dt) / PUSH_T), e = k * (2 - k);
      repShow(f, L.x0 + (f.x - L.x0) * e, L.y0 + (f.y - L.y0) * e, f.rot);
      if (k < 1) continue;
      falls.splice(i, 1); f.fall = null; f.off = false;
      env.interiors.refresh(HM.i, () => { if (!f.off) repHide(f); env.refreshShadows(me.pos); });
    }
  }

  // ---------- penanda & pin (dipakai ulang tiap frame) ----------
  const postMark = { x: POST[0], y: POST[1], h: 2.6, text: 'Pos Ronda', c: 'obj', icon: 'chev', dist: 0 }, marks = [];
  const postPin = { x: POST[0], y: POST[1], color: '#D29F52', r: 5 };
  const rules = {
    ...BOT_RULES,
    // rekan: jelajah di sekitar rumah (titik jaga A.hot) bila tidak mengikuti pemain
    roam: (b) => { const p = A.hot[Math.random() * A.hot.length | 0]; return [p[0] + rnd(-2, 2), p[1] + rnd(-2, 2)]; },
    // Terjangkit (b.noDoor) di depan pintu tertutup: tidak membuka; mulai mendobrak (otak). Pintu jebol selalu terbuka.
    // Rekan bot (b.noDoor juga) membuka pintu seperti biasa kecuali pintu berpalang.
    door: (b, D, now) => {
      if (S.broken.has(D)) { col.setDoor(D, true, null, now, b); return true; }
      if (b.z) { if (!b.bash) { b.bash = D; b.bashAt = now + 0.25; b.ai.nav = null; } return false; }
      if (S.bars.get(D) > 0 || S.plugs.has(D)) return false;
      return col.setDoor(D, true, null, now, b);
    },
    poseOff: 3, // jatah pose bots.draw: bot di luar layar < 30 m (hanya untuk bayangan) dipose tiap 3 frame
  };

  const M = {
    id: 'ronda', crates: false, leave: true, botDmg: 1,
    get st() { return S; },
    start() {
      ui = createModeUi(env.hud);
      setupArena(env, A);
      lineup();
      squad.forEach((h, i) => spawnHuman(h, i));
      revives0 = env.stat.revives;
      bots.setRules({ ...rules, freeze: true });
      homeDoors = col.doors.filter((D) => D.b === H.b && !D.bath);
      HM = env.homes.get(H.b); HP0 = Float64Array.from(HM.pts.flat());
      movable = HM.furn.filter((f) => FURN[f.kind] && f.pi !== undefined && !(HM.bath && HM.bath.fix && HM.bath.fix.includes(f))); // lantai dasar saja
      for (const f of [...HM.furn, ...(HM.up ? HM.up.furn : [])]) if (f.pi !== undefined) { furnPi.add(f.pi); if (f.kind === 'counter') furnPi.add(f.pi + 1); } // + lemari gantung dapur
      furnDoors = col.doors.filter((D) => D.b === H.b && Math.abs(D.z) < 0.5); // pintu rumah + kamar mandi lantai dasar
      addEventListener('keyup', onKeyUp); addEventListener('blur', onBlur);
      placeProp();
      intro = createIntro(INTRO, (n) => {
        if (n === 4) ui.banner('Ronda Malam', `${A.name} · bertahan ${WAVES} gelombang`, 'gold', 1.05);
        else { ui.banner(String(n), '', 'count', 0.95); cue('hitung'); }
      }, () => {
        bots.setRules(rules);
        cue('mulai');
        startKent();
      });
      ui.goal('Jaga Pos Ronda · tahan F di pintu = palang · tahan F di perabot = geser');
      M.hud(env.now());
    },
    tick(dt, now) {
      const u = zone.wall.material.uniforms; if (u && u.uTime) u.uTime.value += dt;
      fallTick(dt); // perabot terdorong tetap selesai meluncur walau laga sudah berakhir
      if (S.state === 'siap') { intro.tick(dt); return; }
      if (S.state === 'selesai') { endT -= dt; if (endT <= 0) { S.state = 'akhir'; removeEventListener('keyup', onKeyUp); removeEventListener('blur', onBlur); env.finish(S.win); } return; }
      if (S.state === 'akhir') return;
      S.elapsed += dt;
      // pulihkan rekan oleh pemain → poin
      if (env.stat.revives > revives0) { const k = env.stat.revives - revives0; revives0 = env.stat.revives; S.pts += PTS.revive * k; S.earned += PTS.revive * k; }
      // mayat → cadangan
      for (const b of zs) if (!b.alive && b.state === 'dead' && now > b.goneAt) { b.state = 'plane'; b.alive = true; b.bash = null; b.bashF = null; b.brain = null; }
      // pintu jebol tetap terbuka (rekan bot bisa menutup pintu: doorThink)
      for (const D of S.broken) if (!D.open) col.setDoor(D, true, null, now, null);
      let live = 0;
      for (const b of zs) if (b.alive && b.state === 'ground') live++;
      S.live = live;
      if (S.state === 'kent') {
        kentT += dt;
        while (kentK < KNOCK.length && kentT >= KNOCK[kentK]) { kentK++; sound('kentongan', POST[0], POST[1]); }
        if (kentT >= KENT) startWave();
      } else if (S.state === 'gel') {
        spawnTick(dt);
        if (S.spawned >= quota(S.wave) && live === 0) waveClear();
      } else if (S.state === 'jeda') {
        jedaT -= dt;
        if (jedaT <= 0) startKent();
      }
      if (live > 1) separate();
      growls(dt, now);
      holdTick(dt);
      grabTick(dt, now);
      // kalah: tidak ada anggota regu yang berdiri
      if (S.state !== 'selesai' && !squad.some(standing)) end(false);
      if (shopOn && !nearPost()) setShop(false);
    },
    damage(t, amount, part, attacker, w) {
      if (S.state === 'siap' || S.state === 'selesai' || S.state === 'akhir') return 0;
      if (t === me && S.hold && amount > 0) holdEnd('luka');
      if (t === me && S.grab && amount > 0) grabEnd('luka');
      if (attacker && attacker.z && w && w.def && w.def.short === 'Tinju') {
        amount = Z[attacker.z].hit * amount / FIST_DMG;
        sound('cakar', t.pos.x, -t.pos.z);
      }
      return amount;
    },
    kill(t, attacker, w, part) {
      const now = env.now();
      if (t.z) {
        t.goneAt = now + CORPSE_T; t.bash = null; t.bashF = null;
        S.killed++;
        if (attacker === me) { const p = part === 'head' ? PTS.head : PTS.kill; S.pts += p; S.earned += p; S.zKills++; }
        else if (attacker && attacker !== t && squad.includes(attacker)) { S.pts += PTS.mate; S.earned += PTS.mate; S.matePts += PTS.mate; S.mateKills++; } // kill rekan: poin regu
        return;
      }
      if (t.isPlayer) {
        player.onDead();
        setShop(false); holdEnd('keadaan'); grabEnd('keadaan'); holdF = false;
        const m = squad.find((h) => !h.isPlayer && h.alive && h.state === 'ground');
        env.spectate(m || null);
      }
    },
    specList: () => squad,
    key(e) {
      if (e.code === 'KeyF' && !shopOn) { // tahan F di pintu rumah = palang; ketukan pendek tetap membuka pintu (holdTick)
        if (S.hold || S.grab) { holdF = true; return true; }
        if (e.repeat || !canAct() || !barOpen() || mateDownNear() || nearPost()) return false;
        const f = aimFurn(); // perabot yang dibidik didahulukan dari palang (ganjal berdiri di dalam radius pintunya)
        if (f) { holdF = true; grabStart(f); return true; }
        const D = meDoor();
        if (!holdable(D)) return false;
        holdF = true; holdStart(D);
        return true;
      }
      if (S.grab && e.code === 'Space') return true; // memegang perabot: tidak melompat / melompati perabot
      if (!shopOn) return false;
      const d = /^Digit([1-7])$/.exec(e.code);
      if (d) { if (!e.repeat) buy(SHOP[+d[1] - 1]); return true; }
      if (e.code === 'KeyB') { setShop(false); return true; }
      return false;
    },
    use() {
      if (S.state === 'siap' || S.state === 'selesai' || S.state === 'akhir') return false;
      for (const h of squad) if (h !== me && h.alive && h.down && Math.hypot(h.pos.x - me.pos.x, h.pos.z - me.pos.z) < 2.0) return false; // pulihkan dulu
      if (S.grab) return true;
      if (shopOn) { setShop(false); return true; }
      if (nearPost()) { setShop(true); cue('beli'); return true; }
      const D = col.doorNear(me.pos.x, -me.pos.z, me.pos.y, 1.9);
      if (D && S.broken.has(D)) { env.hud.toast('Pintu rusak · tidak bisa ditutup lagi'); cue('tolak'); return true; }
      if (D && S.bars.get(D) > 0) { env.hud.toast('Pintu dipalang · tidak bisa dibuka'); cue('tolak'); return true; }
      if (D && S.plugs.has(D)) { env.hud.toast('Pintu terganjal · geser perabotnya dulu'); cue('tolak'); return true; }
      return false;
    },
    prompt() {
      if (!me.alive || me.down || S.state === 'siap') return null;
      for (const h of squad) if (h !== me && h.alive && h.down && Math.hypot(h.pos.x - me.pos.x, h.pos.z - me.pos.z) < 2.0) return null;
      if (nearPost()) return shopOn ? 'Tutup toko Pos Ronda' : 'Belanja di Pos Ronda · ' + S.pts + ' poin';
      if (S.grab) {
        const g = S.grab;
        if (g.st !== 'pegang') return null;
        if (g.why && g.why !== 'ganjal') return WHY[g.why];
        return g.f.plug ? doorName(g.f.plug) + ' terganjal · lepas F' : 'W dorong · S tarik · lepas F letakkan';
      }
      const af = aimFurn();
      if (af) return 'Tahan F: geser ' + FURN[af.kind].name + (af.reyot ? ' · reyot, pulih saat gelombang bersih' : homeDoors.some((D) => af.w >= D.w - 0.8) ? ' · ganjal ' + Math.ceil(af.hp ?? FURN[af.kind].hp) : '');
      const D = col.doorNear(me.pos.x, -me.pos.z, me.pos.y, 1.9);
      if (D && S.plugs.has(D)) { const f = S.plugs.get(D); return 'Pintu terganjal · ' + FURN[f.kind].name + ' ' + Math.ceil(f.hp) + ' HP'; }
      if (D && S.broken.has(D)) return 'Pintu rusak';
      if (D && S.bars.get(D) > 0) return 'Pintu dipalang · ' + Math.ceil(S.bars.get(D)) + ' HP palang';
      if (S.hold) return null;
      if (barOpen() && holdable(D)) return S.barUsed.has(D) ? 'Buka pintu · sudah dipalang gelombang ini' : 'Buka pintu · tahan F: palang +' + BAR_HP + ' (' + BAR_COST + ' poin)';
      return null;
    },
    lock: () => (S.state === 'siap' || S.state === 'selesai' || S.state === 'akhir' || (S.grab && S.grab.st === 'pegang') ? 3 : shopOn ? 2 : 0),
    frame(cam) {
      marks.length = 0;
      const d = Math.hypot(POST[0] - cam.position.x, -POST[1] - cam.position.z);
      if (d > 8 && S.state !== 'akhir') { postMark.dist = d; marks.push(postMark); }
      ui.marks(marks, cam);
    },
    pins(list) { list.push(postPin); return list; },
    hud(now) {
      if (!ui) return;
      const zl = S.state === 'gel' ? Math.max(0, quota(S.wave) - S.killed) : 0;
      const time = S.state === 'gel' ? String(zl) : S.state === 'jeda' ? mmss(jedaT) : S.state === 'kent' ? mmss(KENT - kentT) : S.state === 'siap' ? mmss(intro.left) : '–';
      const label = S.state === 'gel' ? 'Terjangkit tersisa' : S.state === 'jeda' ? 'Jeda' : S.state === 'kent' ? 'Kentongan' : S.state === 'siap' ? 'Bersiap' : '';
      ui.top({ left: { k: 'Gelombang', v: `${Math.max(1, S.wave)}/${WAVES}`, p: S.cleared / WAVES, c: 'a' }, right: { k: 'Poin', v: S.pts, p: 0, c: 'me' }, time, label, tone: S.state === 'gel' && zl <= 5 ? 'warn' : '' });
      if (S.state === 'siap') ui.respawn({ k: 'Bersiap', tone: 'ready', by: 'Jaga Pos Ronda', when: 'Mulai dalam', whenNow: 'Mulai!', left: intro.left, total: INTRO, kits: [], sel: -1, hint: 'Terjangkit datang dari segala arah · pintu rumah bisa didobrak · geser lemari untuk mengganjal pintu' });
      else if (!me.alive && S.state !== 'selesai' && S.state !== 'akhir') ui.respawn({ k: 'Gugur', by: 'Menonton rekan · Spasi / klik ganti', when: '', whenNow: 'Kembali di Pos Ronda saat gelombang bersih', left: 0, total: 1, kits: [], sel: -1, hint: 'Rekan masih bertahan' });
      else ui.respawn(null);
      ui.outside(me.alive && S.state !== 'akhir' && zone.outside(me.pos.x, -me.pos.z) > 0, A.dps);
      if (shopOn) ui.shop(shopData());
    },
    summary(win, base) {
      const sk = env.skill().label.toLowerCase();
      const s = { ...base, mode: 'ronda', rondaWave: Math.max(1, S.wave), rondaKills: S.zKills, revives: env.stat.revives, rondaPoin: S.earned };
      s.end = {
        kicker: `Ronda Malam · ${A.name} · ${sk}`,
        title: win ? 'Ronda selesai' : `Gugur di gelombang ${Math.max(1, S.wave)}`,
        sub: win ? `Sepuluh gelombang bertahan · ${S.zKills} Terjangkit kamu lumpuhkan` : `${S.cleared} gelombang bersih · ${S.zKills} Terjangkit kamu lumpuhkan`,
        stats: [['Gelombang bersih', `${S.cleared}/${WAVES}`], ['Terjangkit', S.zKills], ['Pulihkan rekan', env.stat.revives], ['Poin', S.earned], ['Kerusakan', base.damage], ['Lama laga', mmss(base.matchSec)]],
      };
      return s;
    },
  };
  return M;
}

export default {
  id: 'ronda', label: 'Ronda Malam', tag: 'Bertahan 10 gelombang Terjangkit · regu 4', soon: false,
  info: (n) => ({ name: 'Ronda Malam', sub: '10 gelombang · ' + A.name + (n > 1 ? ' · regu ' + n + ' orang' : ' · bersama 3 rekan'), start: 'Mulai ronda' }),
  dusk: true, // senja berkabut (game/duskfx.js, dipasang main.js startArena)
  create: (env) => create(env),
};
