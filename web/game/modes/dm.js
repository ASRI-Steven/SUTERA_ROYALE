// Tarung Bebas (dm) dan Tarung Tim (tim) di arena Pasar Delapan.
//   Bebas: pemain + 9 bot, semua lawan semua; menang = 30 kill pertama, atau kill terbanyak saat 8:00 (seri → kematian
//          paling sedikit). Tim: 6 lawan 6 (regu pemain = pemain + rekan lobi; sisa kursi bot dalam regu ≤ 3);
//          menang = 60 kill tim, atau unggul saat 10:00.
//   Tanpa tumbang, tanpa peti, tanpa tembak kawan, boleh keluar lewat Esc. Muncul lagi 3 dtk (Tim 4 dtk) dengan
//   perlengkapan pilihan (1–5); perlindungan muncul 2,5 dtk (gugur saat menembak: main.js fire). Kill = +25 HP.
// Mesin keadaan: siap (4 dtk, semua beku) → main → selesai (2 dtk spanduk) → env.finish(win).
import * as THREE from 'three';
import { setupArena, createSpawner, KITS, botKit, createTimer, papan, createIntro, mmss } from './core.js';
import { createModeUi } from './ui.js';
import { cue } from './sfx.js';
import { partySlots } from '../profile.js';
import A from './arena/pasar8.js';

const CFG = {
  dm: { name: 'Tarung Bebas', target: 30, limit: 480, respawn: 3 },
  tim: { name: 'Tarung Tim', target: 60, limit: 600, respawn: 4 },
};
const BOTS_DM = 9, SIDE = 6, REGU = 3; // Bebas: 9 bot · Tim: 6 per tim, regu bot ≤ 3
const PROT = 2.5, HEAL = 25, INTRO = 4, END_T = 2, MARK_R = 40, PROT_R = 60;
// antar-bot: rancangan botDmg 0,8 · botErr 2,2 · botReact 0,15 memberi 9–10 kill antar-bot/menit di D5 (sasaran 3–6);
// dipakai galat & reaksi BR (3,0 / +0,35 dtk) dan luka 0,4 (BR 0,5) → ±7/menit. Luka 0,3, galat 3,6, reaksi 0,5 tidak
// menurunkannya lebih jauh (laju bunuh ditentukan seringnya bertemu). Hanya bot lawan bot; pemain tidak terpengaruh.
const BOT_RULES = { botErr: 3.0, botReact: 0.35, roamSpd: 5.6 };
const BOT_DMG = 0.4;
const STALL_N = 3, STALL_M = 1.5; // otak arena: bot yang dalam 3 dtk terakhir bergeser < 1,5 m dipaksa pindah
const ORBIT_N = 6, ORBIT_M = 2.5; // … dan yang dalam 6 dtk hanya bolak-balik di sekitar satu titik (< 2,5 m) dipindah jauh
const TEAM = [ // seragam: tim pemain ungu-emas, lawan jingga-arang (Bebas: warna asli bot)
  { label: 'Tim Ungu', c: 'a', palet: { shirt: '#503EBA', sleeve: '#503EBA', trim: '#D29F52' }, pin: '#a99bff' },
  { label: 'Tim Jingga', c: 'b', palet: { shirt: '#b5651d', sleeve: '#b5651d', pants: '#26292f' }, pin: '#ff9a52' },
];
const KIT_KEY = 'royale.kit';
const loadKit = () => { try { const v = +localStorage.getItem(KIT_KEY); return v >= 0 && v < KITS.length ? v | 0 : 0; } catch (e) { return 0; } };
const saveKit = (i) => { try { localStorage.setItem(KIT_KEY, String(i)); } catch (e) { /* abaikan */ } };
const wName = (w) => (w && w.def ? w.def.name || w.def.short || '' : '');
const chunk = (L, n) => { const out = []; for (let i = 0; i < L.length; i += n) out.push(L.slice(i, i + n)); return out; };

function create(env, id) {
  const C = CFG[id], tim = id === 'tim';
  const { me, agents, bots, zone, player } = env;
  let ui = null, state = 'siap', endT = 0, win = false, place = 0, intro = null, sel = loadKit(), boardOn = false;
  let killer = null, killW = '', killWhy = '', minuteSaid = false;
  const timer = createTimer(C.limit), spawner = createSpawner(env, A);
  const deaths = new Map(), wait = new Map(); // agen → jumlah mati · agen → saat muncul lagi
  const score = [0, 0]; // Tim: kill per tim
  let fighters = [], sideOf = new Map(); // agen aktif · Tim: agen → 0 (ungu) / 1 (jingga)
  const rules = { ...BOT_RULES, roam: (b) => roamHot(b) };
  const stats = { get: (a) => ({ d: deaths.get(a) || 0 }) }; // untuk papan() di core.js

  // tujuan jelajah bot: titik hot acak 25–90 m dari bot (arena kecil: bot terus bergerak, tidak menumpuk di tengah)
  function roamHot(b) {
    const x = b.pos.x, y = -b.pos.z;
    for (let k = 0; k < 12; k++) {
      const p = A.hot[Math.random() * A.hot.length | 0], d = Math.hypot(p[0] - x, p[1] - y);
      if (d >= 25 && d <= 90) return [p[0] + (Math.random() - 0.5) * 6, p[1] + (Math.random() - 0.5) * 6];
    }
    return [A.c[0], A.c[1]];
  }
  // otak arena (b.brain, kait bots.js): pikiran bot BR apa adanya, ditambah penjaga gerak — siklus berlindung-mengintip
  // BR membuat bot bertahan lama di satu tempat; di arena kecil dengan muncul lagi itu terasa diam. Posisi dicatat tiap
  // 1 dtk; bila dalam STALL_N dtk terakhir bot bergeser < STALL_M (bukan sedang obat/isi ulang): lawan terlihat →
  // pindah 6–10 m ke samping sambil menembak (jarak kira-kira tetap); lawan tidak terlihat → buru ke dekatnya; tanpa
  // lawan → jelajah ke titik hot lain. Bot yang 6 dtk hanya bolak-balik dalam 2,5 m dipindah lebih jauh (12–18 m).
  function brain(b, now, K) {
    K.think(b, now);
    if (state !== 'main') return;
    const a = b.ai, x = b.pos.x, y = -b.pos.z, W = b.arenaW || (b.arenaW = { h: [], t: -1, until: 0 });
    if (now - W.t >= 1) { W.t = now; W.h.push(x, y); if (W.h.length > 2 * (ORBIT_N + 1)) W.h.splice(0, 2); }
    const n = W.h.length, k = n - 2 * (STALL_N + 1);
    if (now < W.until || k < 0 || b.healEnd > now || b.reloadEnd > now) return;
    const far = n === 2 * (ORBIT_N + 1) && Math.hypot(x - W.h[0], y - W.h[1]) < ORBIT_M;
    if (!far && Math.hypot(x - W.h[k], y - W.h[k + 1]) > STALL_M) return;
    W.until = now + (far ? 3 : 2); W.n = (W.n || 0) + 1; a.coverCD = now + 8; // jangan langsung kembali ke perlindungan yang sama
    if (far) W.h.length = 0;
    const t = a.mode === 'fight' && a.target && a.target.alive && a.target.state === 'ground' ? a.target : null;
    if (t && a.losOk) { // pindah 6–10 m (bolak-balik: 12–18 m) menyamping dari arah lawan sambil menembak; gagal → bergeser
      const side = (W.n % 2) * 2 - 1, ang = Math.atan2(-t.pos.z - y, t.pos.x - x) + side * (1.05 + Math.random() * 1.05), r = far ? 12 + Math.random() * 6 : 6 + Math.random() * 4;
      const f = env.col.findFree(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 4, 0.5);
      a.cover = null; a.tacUntil = now + (far ? 3 : 2); b.crouch = b.prone = false;
      if (f && Math.hypot(f[0] - A.c[0], f[1] - A.c[1]) < A.r - 4) { a.tac = 'push'; K.go(b, f[0], f[1], 4.2); if (a.nav) return; }
      a.nav = null; a.tac = 'engage'; a.strafe = side; a.strafeT = now + 2;
      return;
    }
    if (t) { a.cover = null; a.tac = 'hunt'; a.scanUntil = 0; }
    const d = t ? [t.pos.x + (Math.random() - 0.5) * 10, -t.pos.z + (Math.random() - 0.5) * 10] : roamHot(b);
    K.go(b, d[0], d[1], BOT_RULES.roamSpd);
  }
  const sideList = (a) => (tim ? (sideOf.get(a) === 0 ? A.sides.a : A.sides.b) : A.spawns);
  const kitFor = (a) => (a.isPlayer ? KITS[sel] : botKit());
  function spawn(a, prot) {
    const sp = spawner.pick(a, sideList(a), fighters);
    if (!a.isPlayer) { a.brain = brain; a.arenaW = null; }
    env.spawn(a, sp, { ...kitFor(a), prot });
    return sp;
  }

  // ---------- susunan petarung ----------
  function lineup() {
    const free = agents.filter((a) => !a.isPlayer && a.i >= 3); // bot rekan lobi (i 0–2) hanya ikut sebagai rekan di Tarung Tim
    if (!tim) {
      fighters = [me, ...free.slice(0, BOTS_DM)];
      env.setTeams(fighters.map((a, i) => ({ team: i, members: [a] })));
      return;
    }
    const on = partySlots(), mates = [1, 2, 3].filter((k) => on[k - 1]).map((k) => agents[k]);
    const mine = [me, ...mates], fillA = free.slice(0, SIDE - mine.length), teamB = free.slice(SIDE - mine.length, SIDE - mine.length + SIDE);
    const groups = [{ team: 0, members: mine }, ...chunk(fillA, REGU).map((m) => ({ team: 0, members: m })), ...chunk(teamB, REGU).map((m) => ({ team: 1, members: m }))];
    env.setTeams(groups);
    fighters = [...mine, ...fillA, ...teamB];
    for (const a of fighters) sideOf.set(a, a.team === me.team ? 0 : 1);
    for (const a of fighters) if (!a.isPlayer) env.dress(a, TEAM[sideOf.get(a)].palet);
  }

  // ---------- akhir ----------
  const rank = () => papan(fighters, stats);
  function end(how) {
    if (state !== 'main') return;
    state = 'selesai'; endT = END_T;
    bots.setRules({ ...rules, freeze: true });
    if (boardOn) ui.board(null);
    ui.respawn(null); ui.prot(0); ui.outside(false);
    const R = rank();
    place = R.findIndex((r) => r.you) + 1;
    if (tim) {
      win = score[0] > score[1];
      const tie = score[0] === score[1];
      ui.banner(tie ? 'Seri' : win ? 'Tim menang' : 'Tim kalah', `${TEAM[0].label} ${score[0]} – ${score[1]} ${TEAM[1].label}` + (how === 'time' ? ' · waktu habis' : ''), tie ? '' : win ? 'a' : 'b', END_T + 1);
    } else {
      win = place === 1;
      const top = R[0];
      ui.banner(win ? 'Juara!' : 'Peringkat #' + place, win ? (how === 'time' ? 'Kill terbanyak saat waktu habis' : `Kamu mencapai ${C.target} kill`) : `${top.name} juara · ${top.k} kill`, win ? 'gold' : 'bad', END_T + 1);
    }
    cue(win ? 'menang' : 'kalah');
  }
  function timeUp() { end('time'); }

  // ---------- papan skor (Tab) ----------
  function boardData() {
    const rows = (L) => papan(L, stats).map((r) => ({ name: r.name, k: r.k, d: r.d, s: r.s, you: r.you, mate: !r.you && r.a.sq === me.sq && tim }));
    if (!tim) return { title: C.name, sub: `${A.name} · sasaran ${C.target} kill · ${timer.text}`, groups: [{ rows: rows(fighters) }] };
    return { title: C.name, sub: `${A.name} · sasaran ${C.target} kill · ${timer.text}`, groups: [0, 1].map((s) => ({ label: TEAM[s].label, c: TEAM[s].c, score: score[s], rows: rows(fighters.filter((a) => sideOf.get(a) === s)) })) };
  }
  const onKeyUp = (e) => { if (e.code === 'Tab' && boardOn) { boardOn = false; ui.board(null); } };
  const onBlur = () => { if (boardOn) { boardOn = false; ui.board(null); } };

  // ---------- perlengkapan ----------
  function pickKit(i) {
    if (i === sel) return;
    sel = i; saveKit(i);
    cue('beli');
    if (state === 'siap' && me.alive) env.spawn(me, { x: me.pos.x, y: -me.pos.z, z: me.pos.y, yaw: player.st.yaw }, { ...KITS[sel] }); // sebelum mulai: langsung ganti
  }

  // ---------- cincin kaki warna tim (Tarung Tim) ----------
  // Satu InstancedMesh (1 draw call, ≤ 11 instans): cincin cat di tanah + pita tegak yang memudar ke atas. Cincin datar saja
  // tinggal 1–2 px pada 40 m (sudut pandang ±2°); pita tegak yang membuatnya terbaca. Makin jauh makin tinggi/lebar
  // (k = jarak / 16, 1–2,5). Uji kedalaman tetap hidup: tidak tembus dinding. Pemain sendiri tanpa cincin.
  let rings = null;
  const ringM = new THREE.Matrix4(), ringQ = new THREE.Quaternion(), ringP = new THREE.Vector3(), ringS = new THREE.Vector3();
  const ringC = ['#7B5CFF', '#FF7A1A'].map((c) => new THREE.Color(c)); // lebih jenuh dari pin minimap: lantai pasar terang
  function makeRings() {
    const pos = [], colr = [], idx = [], SEG = 28, R = 0.5, R0 = 0.38, R1 = 0.6, H = 0.22;
    for (let i = 0; i <= SEG; i++) { // pita tegak: bawah pekat, atas bening
      const t = i / SEG * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      pos.push(c * R, 0, s * R, c * R, H, s * R); colr.push(1, 1, 1, 0.85, 1, 1, 1, 0);
      if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const b = pos.length / 3;
    for (let i = 0; i <= SEG; i++) { // cincin datar di tanah
      const t = i / SEG * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      pos.push(c * R0, 0, s * R0, c * R1, 0, s * R1); colr.push(1, 1, 1, 0.9, 1, 1, 1, 0.9);
      if (i < SEG) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4)); g.setIndex(idx);
    rings = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), SIDE * 2);
    rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rings.frustumCulled = false; rings.renderOrder = 2; rings.count = 0;
    for (let i = 0; i < SIDE * 2; i++) rings.setColorAt(i, ringC[0]);
    env.scene.add(rings); rings.updateMatrixWorld(); // adegan tidak memperbarui matriks turunannya sendiri (main.js)
  }
  function drawRings(camera) {
    let n = 0;
    for (const a of fighters) {
      if (a.isPlayer || !a.alive || a.state !== 'ground') continue;
      const k = Math.max(1, Math.min(2.5, Math.hypot(a.pos.x - camera.position.x, a.pos.z - camera.position.z) / 16)), w = 1 + (k - 1) * 0.4;
      ringM.compose(ringP.set(a.pos.x, a.pos.y + 0.04, a.pos.z), ringQ, ringS.set(w, k, w));
      rings.setMatrixAt(n, ringM); rings.setColorAt(n, ringC[sideOf.get(a) | 0]); n++;
    }
    rings.count = n;
    rings.instanceMatrix.needsUpdate = true; rings.instanceColor.needsUpdate = true;
  }

  // ---------- penanda dunia & titik minimap (dipakai ulang tiap frame) ----------
  const markBuf = Array.from({ length: 8 }, () => ({ x: 0, y: 0, h: 0, text: '', c: '', icon: '' })), marks = [];
  const pinBuf = Array.from({ length: 6 }, () => ({ x: 0, y: 0, color: TEAM[0].pin, r: 4 }));

  const M = {
    id, downs: false, crates: false, leave: true, botDmg: BOT_DMG,
    start() {
      ui = createModeUi(env.hud, { solo: !tim });
      setupArena(env, A);
      lineup();
      for (const a of fighters) deaths.set(a, 0);
      if (tim) makeRings();
      // muncul awal: pemain dulu (titik terbaik), lalu bot satu per satu (pemilih titik menyebar mereka)
      for (const a of fighters) spawn(a, 0);
      bots.setRules({ ...rules, freeze: true });
      intro = createIntro(INTRO, (n) => {
        if (n === 4) ui.banner(C.name, `${A.name} · ${C.target} kill atau ${Math.round(C.limit / 60)} menit`, 'gold', 1.05);
        else { ui.banner(String(n), '', 'count', 0.95); cue('hitung'); }
      }, () => {
        state = 'main';
        bots.setRules(rules);
        ui.banner('Mulai!', tim ? 'Bantu timmu mencapai ' + C.target + ' kill' : 'Semua lawan semua', 'gold count', 1.2);
        cue('mulai');
        ui.goal('');
      });
      ui.goal(tim ? `${TEAM[0].label} lawan ${TEAM[1].label} · ${C.target} kill tim menang` : `Semua lawan semua · ${C.target} kill menang`);
      addEventListener('keyup', onKeyUp);
      addEventListener('blur', onBlur);
      M.hud(env.now());
    },
    tick(dt, now) {
      const u = zone.wall.material.uniforms; if (u && u.uTime) u.uTime.value += dt; // tirai batas tetap beranimasi (zone.update tidak dipanggil)
      if (state === 'siap') { intro.tick(dt); return; }
      if (state === 'selesai') { endT -= dt; if (endT <= 0) { state = 'akhir'; env.finish(win); } return; }
      if (state !== 'main') return;
      timer.tick(dt);
      for (const [a, at] of wait) if (now >= at) { wait.delete(a); spawn(a, PROT); if (a.isPlayer) { ui.respawn(null); cue('muncul'); killer = null; } }
      if (!minuteSaid && timer.left <= 60) { minuteSaid = true; ui.banner('1 menit lagi', '', '', 1.6); cue('hitung'); }
      if (timer.left <= 0) timeUp();
    },
    damage(t, amount, part) {
      if (state !== 'main') return 0; // hitung mundur / spanduk akhir: tidak ada kerusakan
      if (part !== 'zone' && t.protUntil > env.now()) return 0; // perlindungan muncul
      return amount;
    },
    kill(t, attacker, w, part) {
      const now = env.now(), by = attacker && attacker !== t ? attacker : null;
      deaths.set(t, (deaths.get(t) || 0) + 1);
      spawner.died(t);
      if (state === 'main') wait.set(t, now + C.respawn);
      if (by && by.alive) by.hp = Math.min(100, by.hp + HEAL); // kill = +25 HP
      if (tim && by && sideOf.has(by)) score[sideOf.get(by)]++;
      if (t.isPlayer) {
        player.onDead();
        killer = by; killW = by ? wName(w) : ''; killWhy = part === 'zone' ? 'Terlalu lama di luar arena' : 'Celaka sendiri';
        env.spectate(by && by.alive && !by.isPlayer ? by : null);
      }
      if (state !== 'main') return;
      if (tim ? score[0] >= C.target || score[1] >= C.target : by && by.kills >= C.target) end('score');
    },
    specList: () => fighters,
    key(e) {
      if (e.code === 'Tab') { if (!e.repeat && ui) { boardOn = true; ui.board(boardData()); } return true; }
      const d = /^Digit([1-5])$/.exec(e.code);
      if (d && (state === 'siap' || (state === 'main' && !me.alive))) { if (!e.repeat) pickKit(+d[1] - 1); return true; }
      return false;
    },
    lock: () => (state === 'main' ? 0 : 3),
    frame(camera) {
      if (rings) drawRings(camera);
      marks.length = 0;
      const now = env.now(), cx = camera.position.x, cz = camera.position.z;
      let k = 0;
      for (const a of fighters) {
        if (k >= markBuf.length) break;
        if (a.isPlayer || !a.alive || a.state !== 'ground') continue;
        const d = Math.hypot(a.pos.x - cx, a.pos.z - cz);
        const ally = a.team === me.team, prot = !ally && a.protUntil > now;
        if (ally ? !tim || a.sq === me.sq || d > MARK_R : !prot || d > PROT_R) continue; // rekan regu: penanda HUD lama; lawan: hanya yang terlindung
        if (prot && !env.col.los(cx, -cz, camera.position.y, a.pos.x, -a.pos.z, a.pos.y + 1.4)) continue;
        const m = markBuf[k++];
        m.x = a.pos.x; m.y = -a.pos.z; m.h = a.pos.y + (a.crouch ? 1.7 : 2.15);
        m.text = ally ? a.name : ''; m.c = ally ? 'a' : 'prot'; m.icon = ally ? 'chev' : 'shield';
        marks.push(m);
      }
      ui.marks(marks, camera);
    },
    pins(list) {
      if (!tim) return list;
      let k = 0;
      for (const a of fighters) {
        if (k >= pinBuf.length) break;
        if (a.isPlayer || !a.alive || a.sq === me.sq || sideOf.get(a) !== 0 || a.state !== 'ground') continue;
        const p = pinBuf[k++]; p.x = a.pos.x; p.y = -a.pos.z;
        list.push(p);
      }
      return list;
    },
    hud(now) {
      if (!ui) return;
      const tone = state === 'main' && timer.left <= 30 ? 'warn' : '';
      if (tim) {
        ui.top({ left: { k: TEAM[0].label, v: score[0], p: score[0] / C.target, c: 'a' }, right: { k: TEAM[1].label, v: score[1], p: score[1] / C.target, c: 'b' }, time: timer.text, label: 'Sasaran ' + C.target, tone });
      } else {
        let best = null;
        for (const a of fighters) if (!a.isPlayer && (!best || a.kills > best.kills)) best = a;
        ui.top({ left: { k: 'Kamu', v: me.kills, p: me.kills / C.target, c: 'me' }, right: best ? { k: best.name, v: best.kills, p: best.kills / C.target, c: 'foe' } : null, time: timer.text, label: 'Sasaran ' + C.target, tone });
      }
      if (state === 'siap') ui.respawn({ k: 'Bersiap', tone: 'ready', by: 'Pilih perlengkapan', when: 'Mulai dalam', whenNow: 'Mulai!', left: intro.left, total: INTRO, kits: KITS, sel, hint: 'Tekan 1–5 untuk memilih · semua mulai bersamaan' });
      else if (state === 'main' && !me.alive && wait.has(me)) ui.respawn({ k: 'Tersingkir', by: killer ? 'oleh ' + killer.name + (killW ? ' · ' + killW : '') : killWhy, left: wait.get(me) - now, total: C.respawn, kits: KITS, sel });
      else ui.respawn(null);
      ui.prot(state === 'main' && me.alive && me.protUntil > now ? (me.protUntil - now) / PROT : 0);
      ui.outside(state === 'main' && me.alive && zone.outside(me.pos.x, -me.pos.z) > 0, A.dps);
      if (boardOn) ui.board(boardData());
    },
    summary(w, base) {
      const R = rank();
      place = R.findIndex((r) => r.you) + 1;
      const d = deaths.get(me) || 0, sk = env.skill().label.toLowerCase();
      const s = { ...base, mode: id, dmKills: me.kills, deaths: d };
      if (!tim) s.dmPlace = place;
      const tie = tim && score[0] === score[1];
      s.end = {
        kicker: `${C.name} · ${A.name} · bot ${sk}`,
        title: tim ? (tie ? 'Seri' : w ? 'Tim menang' : 'Tim kalah') : place === 1 ? 'Juara Tarung Bebas' : 'Peringkat #' + place,
        sub: tim ? `${TEAM[0].label} ${score[0]} – ${score[1]} ${TEAM[1].label} · kamu ${me.kills} kill` : `${me.kills} kill dari ${fighters.length} petarung` + (place === 1 ? '' : ` · juara ${R[0].name} (${R[0].k} kill)`),
        stats: [['Kill', me.kills], ['Mati', d], ['Kerusakan', base.damage], ['Tembakan kepala', base.headshots],
          tim ? ['Skor tim', `${score[0]} – ${score[1]}`] : ['Peringkat', `#${place} dari ${fighters.length}`], ['Lama laga', mmss(timer.elapsed)]],
      };
      return s;
    },
  };
  return M;
}

export const DM = {
  id: 'dm', label: 'Tarung Bebas', tag: '10 petarung · 30 kill atau 8 menit', soon: false,
  info: () => ({ name: 'Tarung Bebas', sub: '10 petarung · ' + A.name, start: 'Masuk arena' }),
  create: (env) => create(env, 'dm'),
};
export const TIM = {
  id: 'tim', label: 'Tarung Tim', tag: '6 lawan 6 · 60 kill atau 10 menit', soon: false,
  info: (n) => ({ name: 'Tarung Tim', sub: '6 lawan 6 · ' + (n > 1 ? 'regu ' + n + ' orang' : 'bersama bot'), start: 'Masuk arena' }),
  create: (env) => create(env, 'tim'),
};
