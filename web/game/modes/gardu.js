// Sabotase Gardu: 5 lawan 5 di ruko The Prominence. Penyusup memasang Pengacau di Gardu Barat atau Gardu Timur; Penjaga
//   mencegah atau menjinakkan. Tanpa muncul lagi di dalam ronde, tanpa tumbang. Menang 5 ronde; tukar sisi setelah
//   ronde 4 (4–4 → ronde penentu, maks 9). Pemain mulai sebagai Penyusup dan membawa Pengacau selama ia Penyusup.
//   Tim pemain = pemain + rekan lobi + bot (5 orang); lawan = 5 bot. Semua bot satu regu sendiri (tidak mengekor), jadi
//   gerak mereka sepenuhnya dari otak mode (b.brain) di atas pikiran bot BR (pertempuran tetap milik bots.js).
// Mesin keadaan: siap (4, beku) → [ beli (12, beku) → aksi (105) → (terpasang → sumbu (40)) → akhir (5) ] × n
//   → tukar sisi (6) setelah ronde 4 → … → selesai (3 dtk spanduk) → env.finish(win).
// Akhir ronde: semua Penyusup gugur sebelum pasang → Penjaga · semua Penjaga gugur → Penyusup · waktu habis tanpa
//   pasang → Penjaga · Pengacau meledak → Penyusup · Pengacau dijinakkan → Penjaga.
// Angka: pasang tahan F 3,5 dtk di dalam lingkaran gardu (r 6); jinakkan tahan F 7 dtk dalam 1,6 m (4 dtk dengan
//   Tang Potong); kena tembak atau bergerak > 0,35 m membatalkan. Dana: awal 800, maks 10.000; kill +250; pasang/jinak
//   +300; menang ronde +2.500; kalah +1.400/1.800/2.200/2.600 (beruntun). Selamat = perlengkapan dibawa; gugur = P9.
//   Tukar sisi = Dana & perlengkapan semua kembali ke awal.
// Keadaan mode terbuka lewat M.st (dibaca HUD & alat uji; tidak ada bendera uji).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { setupArena, createIntro, mmss, yawTo, papan } from './core.js';
import { createModeUi } from './ui.js';
import { cue } from './sfx.js';
import { giveWeapon } from '../loot.js';
import { WEAPONS, AMMO_CAP, ATTACH } from '../weapons.js';
import { partySlots } from '../profile.js';
import A from './arena/prominence.js';

const SIDE_N = 5, WIN_N = 5, HALF_N = 4;
const T_INTRO = 4, T_BUY = 12, T_ACT = 105, T_FUSE = 40, T_END = 5, T_SWAP = 6, T_DONE = 3;
const PLANT_T = 3.5, DEFUSE_T = 7, DEFUSE_TANG = 4, DEFUSE_R = 1.6, MOVE_TOL = 0.35, PICK_R = 1.2;
const DANA = { start: 800, max: 10000, kill: 250, obj: 300, win: 2500, lose: [1400, 1800, 2200, 2600] };
const DEF_REACH = 2.2, RALLY_FUSE = 20, PUSH_T = 9, ROT_N = 2; // Penjaga menembak dari pos lebih jauh · Penyusup mendesak setelah 9 dtk · penjaga gardu lain yang berputar
const BLAST_R = 22, BLAST_DMG = 420, MARK_R = 40;
const BOOM_W = { def: { name: 'Pengacau', short: 'Pengacau' } };
const SITE_NAME = { barat: 'Gardu Barat', timur: 'Gardu Timur' };
// seragam: Penyusup jingga-arang, Penjaga ungu-emas (pemain selalu memakai skinnya sendiri)
const DRESS = { atk: { shirt: '#b5651d', sleeve: '#b5651d', pants: '#26292f' }, def: { shirt: '#503EBA', sleeve: '#503EBA', trim: '#D29F52' } };
const ROLE = { atk: { name: 'Penyusup', c: 'b', pin: '#ff9a52' }, def: { name: 'Penjaga', c: 'a', pin: '#a99bff' } };
// bot: lebih tajam dari antar-bot BR (rancangan §6: botDmg 1, botErr 1,8, botReact 0,1)
const BOT_RULES = { botErr: 1.8, botReact: 0.1, roamSpd: 5.2 };
const KIT0 = { w: ['pistol'], mags: 4 };
// toko (B saat fase beli): angka pilih kategori, lalu angka beli; 0 / Backspace kembali; B tutup
const SHOP = [
  { key: 1, name: 'Pistol & SMG', items: [
    { id: 'revolver', w: 'revolver', name: 'Revolver Kobra', price: 500 },
    { id: 'pdw', w: 'pdw', name: 'SMG Lebah', price: 1100 },
    { id: 'smg', w: 'smg', name: 'SMG Kilat', price: 1300 }] },
  { key: 2, name: 'Shotgun', items: [
    { id: 'dbs', w: 'dbs', name: 'Shotgun Gada', price: 1000 },
    { id: 'shotgun', w: 'shotgun', name: 'Shotgun Badai', price: 1500 }] },
  { key: 3, name: 'Senapan', items: [
    { id: 'burst', w: 'burst', name: 'Senapan Petir', price: 2400 },
    { id: 'ar', w: 'ar', name: 'Senapan Garuda', price: 2600 },
    { id: 'dmr', w: 'dmr', name: 'DMR Elang', price: 2900 },
    { id: 'lmg', w: 'lmg', name: 'SMR Gempa', price: 3600 },
    { id: 'sniper', w: 'sniper', name: 'Runduk Rajawali', price: 4200 }] },
  { key: 4, name: 'Perlengkapan', items: [
    { id: 'vest1', name: 'Rompi lv.1', price: 400 },
    { id: 'vest2', name: 'Rompi lv.2 + helm', price: 1000 },
    { id: 's2', name: 'Scope 2×', price: 200, note: 'untuk senjata di tangan' },
    { id: 's4', name: 'Scope 4×', price: 400, note: 'untuk senjata di tangan' },
    { id: 'mag', name: 'Magasin panjang', price: 300, note: 'untuk senjata di tangan' },
    { id: 'frag', name: 'Granat', price: 300 },
    { id: 'smoke', name: 'Asap', price: 200 },
    { id: 'band', name: 'Perban', price: 100, note: 'maks 2' },
    { id: 'tang', name: 'Tang Potong', price: 300, note: 'Penjaga · jinak 4 dtk' }] },
];
const rnd = (a, b) => a + Math.random() * (b - a);
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function create(env) {
  const { me, agents, bots, col, zone, player, camera } = env;
  let ui = null, intro = null, shopOn = false, shopCat = 0, boardOn = false, holdF = false, alarmT = 0;
  const S = { // keadaan (M.st)
    state: 'siap', t: 0, round: 0, half: 1, atk: 0, score: [0, 0], streak: [0, 0], T: [[], []],
    dana: new Map(), site: 'barat', alarm: null, rally: null, rallyGo: false, defuser: null, picker: null,
    bomb: { st: 'none', by: null, x: 0, y: 0, z: 0, site: null, fuse: 0, planter: null, bipT: 0 },
    acts: new Map(), rounds: [], log: [], myRounds: 0, myObj: 0, win: false, elapsed: 0, deaths: new Map(),
  };
  const roleOf = (ti) => (ti === S.atk ? 'atk' : 'def');
  const teamOf = (a) => (S.T[0].includes(a) ? 0 : S.T[1].includes(a) ? 1 : -1);
  const isAtk = (a) => teamOf(a) === S.atk;
  const live = (a) => a.alive && a.state === 'ground';
  const aliveN = (ti) => S.T[ti].reduce((n, a) => n + (live(a) ? 1 : 0), 0);
  const d2 = (a, x, y) => Math.hypot(a.pos.x - x, -a.pos.z - y);
  const camPan = (x, y) => { const c = camera.position, dx = x - c.x, dz = -y - c.z; return [Math.hypot(dx, dz), -Math.sin(Math.atan2(dx, dz) - player.st.yaw)]; };
  const sound = (name, x, y) => { const [d, p] = camPan(x, y); cue(name, d, p); };
  const log = (ev, o = {}) => { S.log.push({ t: +env.now().toFixed(3), ev, ...o }); if (S.log.length > 400) S.log.shift(); };
  const siteOf = (x, y, z) => { for (const k in A.sites) { const s = A.sites[k]; if (Math.hypot(x - s.x, y - s.y) <= s.r && Math.abs(z) < 1.6) return k; } return null; };
  const dana = (a) => S.dana.get(a) || 0;
  const addDana = (a, n) => { S.dana.set(a, Math.max(0, Math.min(DANA.max, dana(a) + n))); };

  // ---------- susunan tim ----------
  function lineup() {
    const free = agents.filter((a) => !a.isPlayer && a.i >= 3);
    const on = partySlots(), mates = [1, 2, 3].filter((k) => on[k - 1]).map((k) => agents[k]);
    const mine = [me, ...mates, ...free.slice(0, SIDE_N - 1 - mates.length)];
    const foe = free.slice(SIDE_N - 1 - mates.length, SIDE_N - 1 - mates.length + SIDE_N);
    // regu pemain = pemain + rekan lobi (panel regu & penanda rekan HUD lama); bot pengisi satu regu per agen (tidak mengekor).
    // Gerak rekan lobi tetap dari otak mode (brain), sama dengan bot pengisi.
    const regu = [me, ...mates];
    env.setTeams([{ team: 0, members: regu }, ...mine.filter((a) => !regu.includes(a)).map((a) => ({ team: 0, members: [a] })), ...foe.map((a) => ({ team: 1, members: [a] }))]);
    S.T[0] = mine; S.T[1] = foe;
    for (const a of [...mine, ...foe]) { S.dana.set(a, DANA.start); S.deaths.set(a, 0); a.gGear = null; }
  }
  function dressAll() {
    for (let ti = 0; ti < 2; ti++) for (const a of S.T[ti]) if (!a.isPlayer) env.dress(a, DRESS[roleOf(ti)]);
  }

  // ---------- perlengkapan ----------
  // gear disimpan saat ronde berakhir untuk yang selamat; null = kembali ke P9
  function snapGear(a) {
    return { w: a.weapons.map((w) => (w ? { kind: w.kind, att: w.att ? { ...w.att } : null } : null)), vest: a.vest | 0, vestHp: a.vestHp, helmet: a.helmet | 0, helmetHp: a.helmetHp,
      frag: (a.nades && a.nades.frag) | 0, smoke: (a.nades && a.nades.smoke) | 0, band: (a.heals && a.heals.band) | 0, tang: !!a.gTang };
  }
  function spawnWith(a, sp, g) {
    if (!g) { env.spawn(a, sp, KIT0); a.gTang = false; return; }
    const list = g.w.filter(Boolean);
    const s0 = g.w[0] || g.w[1];
    env.spawn(a, sp, { w: list.map((w) => w.kind), att: s0 && s0.att ? s0.att : undefined, mags: 4, vest: g.vest, helmet: g.helmet, band: g.band, frag: g.frag, smoke: g.smoke });
    // aksesori tiap slot & daya tahan pelindung dikembalikan seperti saat ronde berakhir
    for (const inst of a.weapons) { if (!inst) continue; const src = list.find((w) => w.kind === inst.kind); inst.att = src && src.att ? { ...src.att } : inst.att; inst.mag = magOf(inst); }
    a.vestHp = g.vestHp; a.helmetHp = g.helmetHp; a.gTang = g.tang;
  }
  const magOf = (inst) => { const d = WEAPONS[inst.kind]; return inst.att && inst.att.mag ? Math.ceil(d.mag * 1.5) : d.mag; };
  function giveAmmo(a, kind) { const d = WEAPONS[kind], inst = a.weapons.find((w) => w && w.kind === kind); if (!inst) return; a.ammo[d.ammo] = Math.min(AMMO_CAP[d.ammo] || 300, (a.ammo[d.ammo] || 0) + magOf(inst) * 4); }
  const hasPrimary = (a) => !!(a.weapons[0] || a.weapons[1]);
  // belanja bot (awal fase beli): Dana ≥ 3.000 → senapan + rompi · ≥ 2.600 → senapan · ≥ 1.300 → SMG (+ rompi bila
  // cukup) · selain itu pistol. Penjaga yang masih punya sisa ≥ 300 membeli Tang Potong. Yang selamat dengan senjata utama
  // hanya melengkapi rompi.
  function botBuy(b) {
    const pay = (n) => { if (dana(b) < n) return false; addDana(b, -n); return true; };
    if (!hasPrimary(b)) {
      const k = Math.random() < 0.2 ? 'burst' : 'ar';
      if (dana(b) >= 2600 && pay(k === 'burst' ? 2400 : 2600)) { gun(b, k); }
      else if (dana(b) >= 1300 && pay(1300)) gun(b, 'smg');
    }
    if (!b.vest && dana(b) >= 400 && (hasPrimary(b) || dana(b) >= 1400)) { pay(400); b.vest = 1; b.vestHp = undefined; }
    if (!isAtk(b) && !b.gTang && dana(b) >= 300 && hasPrimary(b) && pay(300)) b.gTang = true;
  }
  function gun(a, kind, replaceSlot) {
    const r = giveWeapon(a, kind, replaceSlot !== undefined ? { replaceSlot } : {});
    if (!r) return null;
    giveAmmo(a, kind);
    if (!a.isPlayer) a.cur = r.slot;
    return r;
  }

  // ---------- toko pemain ----------
  const inShop = () => S.state === 'beli' && me.alive;
  const heldPrimary = () => { const i = me.cur === 0 || me.cur === 1 ? me.cur : me.weapons[0] ? 0 : me.weapons[1] ? 1 : -1; return i >= 0 ? me.weapons[i] : null; };
  function owned(it) {
    if (it.w) return me.weapons.some((w) => w && w.kind === it.w);
    const h = heldPrimary();
    switch (it.id) {
      case 'vest1': return (me.vest | 0) >= 1 && me.vestHp === undefined;
      case 'vest2': return (me.vest | 0) >= 2 && me.vestHp === undefined && (me.helmet | 0) >= 1 && me.helmetHp === undefined;
      case 's2': case 's4': return !h || !ATTACH[it.id].fits.includes(h.kind) || (h.att && h.att.scope === ATTACH[it.id].scope);
      case 'mag': return !h || !ATTACH.mag.fits.includes(h.kind) || !!(h.att && h.att.mag);
      case 'frag': return (me.nades.frag | 0) >= 1;
      case 'smoke': return (me.nades.smoke | 0) >= 1;
      case 'band': return (me.heals.band | 0) >= 2;
      case 'tang': return isAtk(me) || !!me.gTang;
      default: return false;
    }
  }
  function buy(it) {
    if (!it) return;
    if (owned(it)) { cue('tolak'); env.hud.toast(it.id === 'tang' && isAtk(me) ? 'Tang Potong hanya untuk Penjaga' : /^(s2|s4|mag)$/.test(it.id) ? 'Tidak cocok / sudah terpasang di senjata di tangan' : it.w ? 'Sudah punya ' + it.name : 'Sudah penuh'); return; }
    if (dana(me) < it.price) { cue('tolak'); env.hud.toast('Dana kurang · ' + it.name + ' ' + fmt(it.price)); return; }
    addDana(me, -it.price);
    if (it.w) {
      const slot2 = WEAPONS[it.w].slot === 2;
      const prim = !slot2 && me.weapons[0] && me.weapons[1] ? (me.cur === 0 || me.cur === 1 ? me.cur : 0) : undefined;
      const r = gun(me, it.w, prim);
      if (r) { me.cur = -1; player.select(r.slot, true); }
    } else {
      const h = heldPrimary();
      switch (it.id) {
        case 'vest1': me.vest = Math.max(1, me.vest | 0); me.vestHp = undefined; break;
        case 'vest2': me.vest = 2; me.vestHp = undefined; me.helmet = Math.max(1, me.helmet | 0); me.helmetHp = undefined; break;
        case 's2': case 's4': h.att = { ...(h.att || {}), scope: ATTACH[it.id].scope }; break;
        case 'mag': h.att = { ...(h.att || {}), mag: true }; break;
        case 'frag': me.nades.frag = (me.nades.frag | 0) + 1; break;
        case 'smoke': me.nades.smoke = (me.nades.smoke | 0) + 1; break;
        case 'band': me.heals.band = (me.heals.band | 0) + 1; break;
        case 'tang': me.gTang = true; break;
        default:
      }
    }
    log('beli', { who: 'me', id: it.id, price: it.price, dana: dana(me) });
    cue('beli');
    env.hud.flash(it.name + ' · −' + fmt(it.price));
  }
  function shopData() {
    const C = shopCat ? SHOP[shopCat - 1] : null;
    return {
      title: 'Toko · ' + ROLE[roleOf(0)].name, dana: 'Dana ' + fmt(dana(me)),
      cats: SHOP.map((c) => ({ key: c.key, name: c.name, on: c.key === shopCat })),
      items: C ? C.items.map((it, i) => ({ key: i + 1, name: it.name, price: fmt(it.price), note: it.note || '', st: owned(it) ? 'owned' : dana(me) < it.price ? 'off' : '' })) : [],
      hint: C ? 'Angka = beli · 0 = kategori · B = tutup' : 'Angka = pilih kategori · B = tutup',
    };
  }
  function setShop(on) {
    if (shopOn === on) return;
    shopOn = on; shopCat = 0;
    if (!on && ui) ui.shop(null);
  }

  // ---------- Pengacau & gardu (benda) ----------
  const G = { root: new THREE.Group(), bomb: null, lamp: null, cabs: [], ring: null, cols: [] };
  function placeProps() {
    env.scene.add(G.root);
    // lingkaran gardu: dua cincin cat di tanah + pita tegak 0,55 m yang memudar ke atas, satu geometri (satu draw call). Cincin
    // cat saja tinggal ±1 px pada 40 m (sudut pandang ±2°); pita tegak yang membuatnya terbaca dari jauh.
    const pos = [], colr = [], idx = [], SEG = 72, BAND = 0.55;
    for (const k in A.sites) {
      const s = A.sites[k], h = (col.floorAt ? col.floorAt(s.x, s.y, 0) : 0) + 0.035, base = pos.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG * Math.PI * 2, c = Math.cos(t), si = Math.sin(t);
        pos.push(s.x + c * (s.r - 0.22), h, -(s.y + si * (s.r - 0.22)), s.x + c * s.r, h, -(s.y + si * s.r)); colr.push(1, 1, 1, 0.85, 1, 1, 1, 0.85);
        if (i < SEG) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const b2 = pos.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG * Math.PI * 2, c = Math.cos(t), si = Math.sin(t);
        pos.push(s.x + c * s.r, h, -(s.y + si * s.r), s.x + c * s.r, h + BAND, -(s.y + si * s.r)); colr.push(1, 1, 1, 0.6, 1, 1, 1, 0);
        if (i < SEG) { const a = b2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4)); g.setIndex(idx);
    G.ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#D29F52', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    G.ring.renderOrder = 2; G.root.add(G.ring);
    // kabinet gardu di tepi utara lingkaran (ber-collider kecil; bot & pemain memutarinya)
    const cabAt = (s) => [s.x, s.y + 2.6];
    for (const k in A.sites) { const [x, y] = cabAt(A.sites[k]); G.cols.push(...(col.addLayer ? col.addLayer([{ x, y, w: 1.05, d: 0.66, rot: 0, h: 1.6 }]) : [])); }
    new GLTFLoader().loadAsync('game/assets/modes/modeprops.glb').then((gl) => {
      if (S.state === 'tamat') return;
      const cab = gl.scene.getObjectByName('gardu_kabinet'), p0 = gl.scene.getObjectByName('pengacau'), p1 = gl.scene.getObjectByName('pengacau_lod1');
      for (const k in A.sites) {
        const [x, y] = cabAt(A.sites[k]), o = cab.clone();
        o.position.set(x, col.floorAt ? col.floorAt(x, y, 0) : 0, -y); o.rotation.y = 0; // muka depan (+Z glTF) menghadap selatan (ke dalam lingkaran)
        G.root.add(o); G.cabs.push(o);
      }
      const lod = new THREE.LOD();
      p0.parent && p0.parent.remove(p0); p1.parent && p1.parent.remove(p1);
      lod.addLevel(p0, 0); lod.addLevel(p1, 28);
      setBombMesh(lod);
    }).catch(() => { // cadangan: kotak prosedural
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: '#3b3f46' })); box.position.y = 0.25;
      const g2 = new THREE.Group(); g2.add(box); setBombMesh(g2);
      for (const k in A.sites) { const [x, y] = cabAt(A.sites[k]), c = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.6, 0.64), new THREE.MeshLambertMaterial({ color: '#5a5f68' })); c.position.set(x, 0.8, -y); G.root.add(c); G.cabs.push(c); }
    });
  }
  function setBombMesh(o) {
    const g = new THREE.Group();
    g.add(o);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    // lampu indikator (titik bantu "merah" di modeprops.json): berkedip bersama bunyi bip
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.35, 0.25), toneMapped: false }));
    lamp.position.set(0.155, 0.161, 0.165); lamp.visible = false;
    g.add(lamp);
    g.visible = false;
    G.bomb = g; G.lamp = lamp;
    G.root.add(g);
    syncBomb();
  }
  function syncBomb() {
    const B = S.bomb, g = G.bomb;
    if (!g) return;
    const show = B.st === 'dropped' || B.st === 'planted' || B.st === 'defused' || B.st === 'idle';
    g.visible = show;
    if (!show) return;
    g.position.set(B.x, B.z, -B.y);
    g.rotation.set(0, B.yaw || 0, B.st === 'dropped' ? 0.12 : 0);
    g.updateMatrixWorld(true);
  }

  // ---------- aksi tahan F (pasang / jinakkan) ----------
  function canPlant(a) {
    const B = S.bomb;
    if (S.state !== 'aksi' || B.st !== 'carried' || B.by !== a || !live(a) || S.acts.has(a)) return null;
    return siteOf(a.pos.x, -a.pos.z, a.pos.y);
  }
  function canDefuse(a) {
    const B = S.bomb;
    if (S.state !== 'sumbu' || B.st !== 'planted' || isAtk(a) || !live(a) || S.acts.has(a)) return false;
    for (const [o, x] of S.acts) if (x.k === 'defuse' && o !== a) return false; // satu penjinak sekaligus
    return d2(a, B.x, B.y) <= DEFUSE_R && Math.abs(a.pos.y - B.z) < 1.5;
  }
  function startAct(a, k) {
    const dur = k === 'plant' ? PLANT_T : a.gTang ? DEFUSE_TANG : DEFUSE_T;
    S.acts.set(a, { k, t: 0, dur, x: a.pos.x, y: -a.pos.z, site: k === 'plant' ? canPlant(a) : S.bomb.site });
    log(k + 'Mulai', { who: a.isPlayer ? 'me' : a.name, dur });
    if (k === 'plant') sound('pasang', a.pos.x, -a.pos.z);
    if (!a.isPlayer) { const ai = a.ai; ai.nav = null; ai.goal = null; ai.route = null; ai.mode = 'gact'; ai.target = null; ai.losOk = false; a.vel.set(0, 0); a.crouch = true; a.prone = false; }
  }
  function cancelAct(a, why) {
    const x = S.acts.get(a);
    if (!x) return;
    S.acts.delete(a);
    log(x.k + 'Batal', { who: a.isPlayer ? 'me' : a.name, why, t: +x.t.toFixed(2) });
    if (!a.isPlayer) { a.crouch = false; if (a.ai.mode === 'gact') a.ai.mode = 'roam'; }
    if (a.isPlayer && ui) { ui.hold(null); if (why === 'luka') env.hud.toast(x.k === 'plant' ? 'Pemasangan batal · kena tembak' : 'Penjinakan batal · kena tembak'); else if (why === 'gerak') env.hud.toast(x.k === 'plant' ? 'Pemasangan batal · jangan bergerak' : 'Penjinakan batal · jangan bergerak'); }
  }
  function tickActs(dt) {
    for (const [a, x] of [...S.acts]) {
      if (!live(a)) { cancelAct(a, 'gugur'); continue; }
      if (Math.hypot(a.pos.x - x.x, -a.pos.z - x.y) > MOVE_TOL) { cancelAct(a, 'gerak'); continue; }
      if (x.k === 'plant' && (S.state !== 'aksi' || S.bomb.by !== a)) { cancelAct(a, 'keadaan'); continue; }
      if (x.k === 'defuse' && (S.state !== 'sumbu' || S.bomb.st !== 'planted')) { cancelAct(a, 'keadaan'); continue; }
      if (a.isPlayer && !holdF) { cancelAct(a, 'lepas'); continue; }
      x.t += dt;
      if (x.k === 'plant' && Math.floor(x.t / 0.7) !== Math.floor((x.t - dt) / 0.7)) sound('pasang', x.x, x.y);
      if (x.t + 1e-6 >= x.dur) { S.acts.delete(a); if (!a.isPlayer) a.crouch = false; if (a.isPlayer && ui) ui.hold(null); if (x.k === 'plant') planted(a, x); else defused(a, x); }
    }
  }
  function planted(a, x) {
    const B = S.bomb;
    B.st = 'planted'; B.by = null; B.planter = a; B.x = a.pos.x; B.y = -a.pos.z; B.z = a.pos.y; B.yaw = a.yaw || 0; B.site = x.site; B.fuse = T_FUSE; B.bipT = 0;
    S.state = 'sumbu'; S.t = T_FUSE;
    addDana(a, DANA.obj);
    if (a.isPlayer) S.myObj++;
    log('terpasang', { who: a.isPlayer ? 'me' : a.name, site: B.site, holdT: +x.t.toFixed(3), dana: dana(a) });
    sound('terpasang', B.x, B.y);
    syncBomb();
    guardSpots();
    { const s = A.sites[B.site], p = spotNear(s.x, s.y + 24, 0, 5); S.rally = [p[0], p[1], yawTo(p[0], p[1], s.x, s.y)]; S.rallyGo = false; }
    if (ui) ui.banner('Pengacau terpasang', SITE_NAME[B.site] + ' · meledak dalam ' + T_FUSE + ' dtk', isAtk(me) ? 'gold' : 'bad', 2.4);
  }
  function defused(a, x) {
    const B = S.bomb;
    B.st = 'defused';
    addDana(a, DANA.obj);
    if (a.isPlayer) S.myObj++;
    log('dijinakkan', { who: a.isPlayer ? 'me' : a.name, holdT: +x.t.toFixed(3), tang: !!a.gTang, dana: dana(a), fuseLeft: +B.fuse.toFixed(2) });
    sound('jinak', B.x, B.y);
    if (G.lamp) G.lamp.visible = false;
    roundEnd(1 - S.atk, 'Pengacau dijinakkan');
  }
  function boom() {
    const B = S.bomb;
    B.st = 'boom';
    log('meledak', { fuse: T_FUSE });
    if (G.bomb) G.bomb.visible = false;
    env.nades.boomFx(new THREE.Vector3(B.x, B.z + 0.3, -B.y));
    const hits = [];
    for (const a of [...S.T[0], ...S.T[1]]) {
      if (!live(a)) continue;
      const d = Math.hypot(a.pos.x - B.x, a.pos.y + 1 - B.z, -a.pos.z - B.y);
      if (d > BLAST_R || !col.los(B.x, B.y, B.z + 0.6, a.pos.x, -a.pos.z, a.pos.y + 1)) continue;
      hits.push([a, BLAST_DMG * Math.pow(1 - d / BLAST_R, 0.7)]);
    }
    roundEnd(S.atk, 'Pengacau meledak'); // hasil ronde dulu (korban ledakan tidak mengubahnya)
    for (const [a, dmg] of hits) env.combat.damage(a, dmg, 'blast', B.planter && B.planter !== a ? B.planter : null, BOOM_W);
    const dc = Math.hypot(camera.position.x - B.x, camera.position.z + B.y);
    if (dc < 90) player.shake(1.6 * (1 - dc / 90));
  }

  // ---------- ronde ----------
  function spawnPoint(ti, i) {
    const L = roleOf(ti) === 'atk' ? A.sides.a : A.sides.b, p = L[i % L.length];
    const f = col.findFree(p[0], p[1], 6, 0.5) || p;
    return { x: f[0], y: f[1], z: 0, yaw: p[3] ?? yawTo(f[0], f[1], A.c[0], A.c[1]) };
  }
  function spawnAll(fresh) {
    for (let ti = 0; ti < 2; ti++) S.T[ti].forEach((a, i) => {
      const g = fresh ? null : a.gGear;
      spawnWith(a, spawnPoint(ti, i), g);
      a.gGear = null; a.gDest = null; a.gWp = 0; a.gRoute = null; a.gSpot = null; a.gPost = null;
      if (!a.isPlayer) { a.brain = brain; a.poseFx = null; a.noDoor = false; a.noPack = false; }
    });
  }
  function startRound() {
    // yang selamat membawa perlengkapannya; yang gugur kembali ke P9 (ditentukan saat ronde berakhir: gGear)
    S.round++;
    S.acts.clear(); holdF = false; if (ui) ui.hold(null);
    spawnAll(false);
    S.state = 'beli'; S.t = T_BUY; S.alarm = null; S.rally = null; S.rallyGo = false; S.defuser = null; S.picker = null;
    bots.setRules({ ...rules, freeze: true });
    // Pengacau: pemain bila ia Penyusup, selain itu Penyusup bot acak
    const atk = S.T[S.atk], carrier = atk.includes(me) ? me : atk[Math.random() * atk.length | 0];
    Object.assign(S.bomb, { st: 'carried', by: carrier, planter: null, site: null, fuse: 0, bipT: 0 });
    syncBomb(); if (G.lamp) G.lamp.visible = false;
    S.site = Math.random() < 0.5 ? 'barat' : 'timur';
    planRound();
    for (let ti = 0; ti < 2; ti++) for (const a of S.T[ti]) if (!a.isPlayer) botBuy(a);
    log('ronde', { n: S.round, atk: S.atk, site: S.site, carrier: carrier.isPlayer ? 'me' : carrier.name, dana: S.T[0].concat(S.T[1]).map((a) => dana(a)) });
    const r = roleOf(0);
    if (ui) {
      ui.banner('Ronde ' + S.round, (S.round === WIN_N * 2 - 1 ? 'Ronde penentu · ' : '') + 'Kamu ' + ROLE[r].name + (carrier === me ? ' · kamu membawa Pengacau' : '') + ' · B = toko', 'gold', 2.6);
      ui.respawn(null);
    }
  }
  function startAction() {
    S.state = 'aksi'; S.t = T_ACT;
    setShop(false);
    bots.setRules(rules);
    cue('mulai');
    if (ui) ui.banner('Mulai!', isAtk(me) ? 'Pasang Pengacau di Gardu Barat atau Timur' : 'Jaga kedua gardu', 'gold count', 1.2);
  }
  function roundEnd(win, why) {
    if (S.state === 'akhir' || S.state === 'tukar' || S.state === 'selesai' || S.state === 'tamat') return;
    for (const a of [...S.acts.keys()]) cancelAct(a, 'akhir');
    S.state = 'akhir'; S.t = T_END;
    S.score[win]++;
    const lose = 1 - win;
    S.streak[win] = 0; S.streak[lose]++;
    for (const a of S.T[win]) addDana(a, DANA.win);
    for (const a of S.T[lose]) addDana(a, DANA.lose[Math.min(DANA.lose.length, S.streak[lose]) - 1]);
    const planted = S.bomb.st === 'planted' || S.bomb.st === 'defused' || S.bomb.st === 'boom';
    S.rounds.push({ n: S.round, win, winRole: roleOf(win), why, planted, atk: S.atk, t: +(T_ACT - (S.bomb.st === 'carried' || S.bomb.st === 'dropped' ? S.t : 0)).toFixed(1) });
    if (win === 0) S.myRounds++;
    log('akhirRonde', { n: S.round, win, winRole: roleOf(win), why, score: [...S.score], dana: S.T[0].concat(S.T[1]).map((a) => dana(a)) });
    const mine = win === 0;
    if (ui) ui.banner(mine ? 'Ronde milikmu' : 'Ronde lawan', `${why} · ${ROLE[roleOf(win)].name} menang · ${S.score[0]}–${S.score[1]}`, mine ? 'gold' : 'bad', T_END - 0.5);
    cue(mine ? 'menang' : 'kalah');
    setShop(false);
  }
  function afterEnd() {
    // perlengkapan dibawa oleh yang selamat (dicatat sekarang, sebelum muncul ulang)
    for (let ti = 0; ti < 2; ti++) for (const a of S.T[ti]) a.gGear = a.alive ? snapGear(a) : null;
    if (S.score[0] >= WIN_N || S.score[1] >= WIN_N) { finishMatch(); return; }
    if (S.round === HALF_N) { S.state = 'tukar'; S.t = T_SWAP; bots.setRules({ ...rules, freeze: true }); if (ui) ui.banner('Tukar sisi', 'Kamu kini ' + ROLE[roleOf(1)].name + ' · Dana & perlengkapan kembali ke awal', 'gold', T_SWAP - 1); return; }
    startRound();
  }
  function swapSides() {
    S.atk = 1 - S.atk; S.half = 2;
    S.streak = [0, 0];
    for (let ti = 0; ti < 2; ti++) for (const a of S.T[ti]) { S.dana.set(a, DANA.start); a.gGear = null; a.gTang = false; }
    log('tukar', { atk: S.atk, dana: S.T[0].concat(S.T[1]).map((a) => dana(a)) });
    dressAll();
    startRound();
  }
  function finishMatch() {
    S.state = 'selesai'; S.t = T_DONE; S.win = S.score[0] > S.score[1];
    bots.setRules({ ...rules, freeze: true });
    setShop(false);
    if (boardOn && ui) { boardOn = false; ui.board(null); }
    if (ui) { ui.respawn(null); ui.hold(null); ui.banner(S.win ? 'Menang ' + S.score[0] + '–' + S.score[1] : 'Kalah ' + S.score[0] + '–' + S.score[1], S.win ? 'Timmu memenangi Sabotase Gardu' : 'Tim lawan memenangi Sabotase Gardu', S.win ? 'gold' : 'bad', T_DONE + 1); }
    cue(S.win ? 'menang' : 'kalah');
  }

  // ---------- rencana bot ----------
  // Penyusup: satu gardu per ronde (S.site). 3 dari 5 lewat lorong gardu itu, 2 lewat lorong tengah lalu memotong ke
  //   gardu dari utara. Titik akhir: pembawa di dekat pusat lingkaran, sisanya 4–8 m di sekitarnya.
  // Penjaga: 2 pos per gardu + 1 di lorong tengah (A.posts). Saat ada Penyusup terlihat ≤ 35 m dari satu gardu (alarm),
  //   penjaga tengah + satu penjaga gardu lain berputar ke sana.
  function spotNear(x, y, r0, r1, tries = 12) {
    for (let k = 0; k < tries; k++) {
      const t = Math.random() * Math.PI * 2, r = rnd(r0, r1), px = x + Math.cos(t) * r, py = y + Math.sin(t) * r;
      if (!col.blocked(px, py, 0.5) && col.inBuilding(px, py) < 0) return [px, py];
    }
    const f = col.findFree(x, y, r1 + 2, 0.5);
    return f ? [f[0], f[1]] : [x, y];
  }
  function planRound() {
    const s = A.sites[S.site], atk = S.T[S.atk], def = S.T[1 - S.atk];
    let k = 0;
    for (const b of atk) {
      if (b.isPlayer) continue;
      const mid = k++ >= 3;
      const L = mid ? A.lanes.tengah : A.lanes[S.site];
      const end = S.bomb.by === b ? spotNear(s.x, s.y, 0, 1.6) : spotNear(s.x, s.y, 3.5, 7.5);
      b.gRoute = [...L.slice(0, mid ? 3 : 2), end]; b.gWp = 0;
      b.gEndYaw = yawTo(end[0], end[1], s.x, s.y + 40);
    }
    const posts = [...A.posts.barat.map((p) => ['barat', p]), ...A.posts.timur.map((p) => ['timur', p]), ...A.posts.tengah.map((p) => ['tengah', p])];
    for (let i = posts.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [posts[i], posts[j]] = [posts[j], posts[i]]; }
    def.forEach((b, i) => { const [site, p] = posts[i % posts.length]; b.gPost = { site, x: p[0], y: p[1], yaw: p[2] }; b.gRot = null; });
  }
  function raiseAlarm(site) {
    if (S.alarm) return;
    S.alarm = site;
    const def = S.T[1 - S.atk].filter((b) => !b.isPlayer && live(b));
    const s = A.sites[site], other = site === 'barat' ? 'timur' : 'barat';
    const movers = def.filter((b) => b.gPost && b.gPost.site === 'tengah');
    const far = def.filter((b) => b.gPost && b.gPost.site === other).sort((p, q) => d2(p, s.x, s.y) - d2(q, s.x, s.y));
    movers.push(...far.slice(0, ROT_N));
    for (const b of movers) { const p = spotNear(s.x, s.y + 9, 2, 6); b.gRot = { x: p[0], y: p[1], yaw: yawTo(p[0], p[1], s.x, s.y - 30) }; }
    log('alarm', { site, n: movers.length });
  }
  function guardSpots() {
    const B = S.bomb;
    for (const b of S.T[S.atk]) {
      if (b.isPlayer) continue;
      const p = spotNear(B.x, B.y, 5, 10);
      b.gSpot = { x: p[0], y: p[1], yaw: yawTo(B.x, B.y, p[0], p[1]) }; // membelakangi Pengacau (menghadap jalan datang)
    }
    S.T[1 - S.atk].forEach((b) => { if (!b.isPlayer) { const p = spotNear(B.x, B.y, 3, 6); b.gSpot = { x: p[0], y: p[1], yaw: yawTo(p[0], p[1], B.x, B.y) }; } });
  }
  // tujuan bot saat ini: [x, y, yaw | null (bukan titik tunggu), arriveR]
  function dest(b) {
    const B = S.bomb;
    if (isAtk(b)) {
      if (B.st === 'planted') return b.gSpot ? [b.gSpot.x, b.gSpot.y, b.gSpot.yaw] : [B.x, B.y, null];
      if (B.st === 'dropped' && S.picker === b) return [B.x, B.y, null, 0.6];
      const R = b.gRoute;
      if (!R) return null;
      const last = b.gWp >= R.length - 1, p = R[Math.min(b.gWp, R.length - 1)];
      if (B.by === b && last) { const s = A.sites[S.site]; return [p[0], p[1], yawTo(p[0], p[1], s.x, s.y + 40), 1.0]; }
      return [p[0], p[1], last ? b.gEndYaw : null];
    }
    if (B.st === 'planted') {
      // rebut kembali bersama: kumpul dulu di titik utara gardu sampai ≥ 2 Penjaga hidup berkumpul (atau sumbu < 20 dtk)
      if (S.rally && !S.rallyGo) return [S.rally[0], S.rally[1], S.rally[2]];
      return S.defuser === b ? [B.x, B.y, null, 0.9] : b.gSpot ? [b.gSpot.x, b.gSpot.y, b.gSpot.yaw] : [B.x, B.y, null];
    }
    if (b.gRot) return [b.gRot.x, b.gRot.y, b.gRot.yaw];
    return b.gPost ? [b.gPost.x, b.gPost.y, b.gPost.yaw] : null;
  }
  // otak bot (b.brain, ±0,3 dtk): pertempuran tetap milik pikiran BR (K.think); di luar pertempuran bot menuju tujuan
  // mode dan menunggu di sana (a.mode 'hold' menghadap holdYaw). Kehilangan musuh > batas (pembawa 1,5 dtk, Penyusup
  // 4 dtk, Penjaga 6 dtk; 2 dtk setelah terpasang) → pertempuran ditinggalkan, kembali ke tujuan.
  function brain(b, now, K) {
    const a = b.ai;
    if (S.state !== 'aksi' && S.state !== 'sumbu') { K.think(b, now); return; }
    if (S.acts.has(b)) { a.nav = null; a.goal = null; a.route = null; a.mode = 'gact'; a.target = null; a.losOk = false; b.vel.set(0, 0); b.crouch = true; return; }
    if (a.mode === 'gact') a.mode = 'roam';
    const atk = isAtk(b), B = S.bomb;
    // rekan regu pemain (rekan lobi) mengawal pemain seperti di BR hanya selama Pengacau masih dibawa dan pemain hidup; begitu
    // Pengacau terpasang/jatuh, pemain gugur, atau bot ini punya tugas (pembawa, pemungut, penjinak) → pemimpin regu dilepas
    // selama berpikir, sehingga ia menuju tujuan mode seperti bot pengisi
    const sq = b.sq, L = sq ? sq.leader : null;
    // Penjaga tidak pernah mengawal: mereka menuju pos jaganya (tanpa ini rekan regu Penjaga mengekor pemain selama Penyusup membawa Pengacau)
    const bebas = L && (!atk || L !== me || !me.alive || B.st !== 'carried' || B.by === b || S.picker === b || S.defuser === b);
    if (bebas) sq.leader = null;
    K.think(b, now);
    if (bebas) sq.leader = L;
    if (a.mode === 'fight') {
      const t = a.target, dt0 = t ? d2(b, t.pos.x, -t.pos.z) : 0;
      const lim = atk ? (B.by === b ? 1.5 : B.st === 'planted' ? 3 : 4) : (B.st === 'planted' ? 2 : 6);
      if (!a.losOk && now - a.seenAt > lim) K.endFight(b);
      // musuh di luar jangkauan senjata di tangan dan tidak sedang melukai → abaikan, teruskan tujuan (lorong 160 m:
      // tanpa ini kedua tim saling intip dari jauh dengan pistol sampai waktu habis)
      else if (t && dt0 > engageR(b) * (atk ? 1 : DEF_REACH) && now - a.hurtAt > 2.5) K.endFight(b);
      // Penyusup yang baku tembak > 6 dtk tanpa hasil sebelum Pengacau terpasang: mendesak ke lawan 3 dtk
      else if (atk && B.st !== 'planted' && a.losOk && t) {
        if (!b.gFight0) b.gFight0 = now;
        if (now - b.gFight0 > PUSH_T && a.tac !== 'push') { b.gFight0 = now; a.tac = 'push'; a.tacUntil = now + 3; a.cover = null; b.crouch = b.prone = false; K.go(b, t.pos.x, -t.pos.z, 5.4); }
      }
    }
    if (a.mode !== 'fight') b.gFight0 = 0;
    if (a.mode === 'fight' || a.mode === 'flee' || b.healEnd) return;
    // tindakan tujuan
    if (atk && B.by === b && B.st === 'carried' && now - a.seenAt > 1.5) {
      const s = siteOf(b.pos.x, -b.pos.z, b.pos.y);
      if (s && d2(b, A.sites[s].x, A.sites[s].y) < A.sites[s].r - 1) { startAct(b, 'plant'); return; }
    }
    if (!atk && S.defuser === b && now - a.seenAt > 1 && canDefuse(b)) { startAct(b, 'defuse'); return; }
    const D = dest(b);
    if (!D) return;
    // titik jalan lorong: dekat (< 6 m) → titik berikutnya
    if (atk && b.gRoute && B.st !== 'planted' && !(B.st === 'dropped' && S.picker === b) && b.gWp < b.gRoute.length - 1 && d2(b, D[0], D[1]) < 6) { b.gWp++; return brainGo(b, now, K); }
    const ar = D[3] ?? 2.5, dd = d2(b, D[0], D[1]);
    const changed = !b.gDest || Math.hypot(b.gDest[0] - D[0], b.gDest[1] - D[1]) > 1.5;
    if (changed) { b.gDest = D; if (dd > ar) { a.mode = 'roam'; K.go(b, D[0], D[1], BOT_RULES.roamSpd); return; } }
    if (dd <= ar + 0.6 && D[2] !== null && D[2] !== undefined) { // sampai: menunggu menghadap arah jaga
      if (a.mode !== 'hold') { a.mode = 'hold'; a.nav = null; a.goal = null; a.route = null; }
      a.holdH = null; a.holdEnd = now + 600; a.holdYaw = D[2];
      return;
    }
    if (dd > ar && (a.mode === 'hold' || (!a.nav && !a.route))) { a.mode = 'roam'; K.go(b, D[0], D[1], BOT_RULES.roamSpd); }
  }
  const ENGAGE = { pistol: 32, revolver: 36, smg: 34, pdw: 30, shotgun: 24, dbs: 20, ar: 62, burst: 62, lmg: 58, dmr: 95, sniper: 110 };
  function engageR(b) { const w = b.cur >= 0 && b.weapons[b.cur]; let r = w ? ENGAGE[w.kind] || 40 : 12; for (const x of b.weapons) if (x && (ENGAGE[x.kind] || 0) > r) r = ENGAGE[x.kind]; return r; }
  function brainGo(b, now, K) { const D = dest(b); if (!D) return; b.gDest = D; b.ai.mode = 'roam'; K.go(b, D[0], D[1], BOT_RULES.roamSpd); }
  const rules = {
    ...BOT_RULES,
    roam: (b) => { const D = S.state === 'aksi' || S.state === 'sumbu' ? dest(b) : null; return D ? [D[0], D[1]] : null; },
    idle: (b) => { const D = S.state === 'aksi' || S.state === 'sumbu' ? dest(b) : null; return !!D && d2(b, D[0], D[1]) <= (D[3] ?? 2.5) + 0.6; },
  };

  // ---------- pembaruan peran tiap 0,5 dtk ----------
  function roles(now) {
    const B = S.bomb;
    if (B.st === 'dropped') { // pemungut: Penyusup bot hidup terdekat
      let best = null, bd = Infinity;
      for (const a of S.T[S.atk]) if (!a.isPlayer && live(a)) { const d = d2(a, B.x, B.y); if (d < bd) { bd = d; best = a; } }
      S.picker = best;
    } else S.picker = null;
    if (B.st === 'planted' && S.rally && !S.rallyGo) {
      const D = S.T[1 - S.atk].filter((a) => !a.isPlayer && live(a)), near = D.filter((a) => d2(a, S.rally[0], S.rally[1]) < 7).length;
      if (B.fuse < RALLY_FUSE || near >= Math.min(2, D.length) || D.length === 0) { S.rallyGo = true; log('rebut', { n: near, fuse: +B.fuse.toFixed(1) }); }
    }
    if (B.st === 'planted') { // penjinak: Penjaga bot hidup terdekat (yang sedang menjinakkan tetap)
      const cur = [...S.acts].find(([, x]) => x.k === 'defuse');
      if (cur) S.defuser = cur[0];
      else { let best = null, bd = Infinity; for (const a of S.T[1 - S.atk]) if (!a.isPlayer && live(a)) { const d = d2(a, B.x, B.y); if (d < bd) { bd = d; best = a; } } S.defuser = best; }
    }
    if (!S.alarm && S.state === 'aksi') { // alarm: Penjaga melihat Penyusup ≤ 35 m dari satu gardu
      for (const b of S.T[1 - S.atk]) {
        const t = b.ai && b.ai.target;
        if (b.isPlayer || !live(b) || !t || !b.ai.losOk || now - b.ai.seenAt > 1) continue;
        for (const k in A.sites) if (d2(t, A.sites[k].x, A.sites[k].y) < 35) { raiseAlarm(k); break; }
        if (S.alarm) break;
      }
    }
  }

  // ---------- penanda & pin (dipakai ulang tiap frame) ----------
  const siteMark = Object.fromEntries(Object.keys(A.sites).map((k) => [k, { x: A.sites[k].x, y: A.sites[k].y, h: 2.6, text: SITE_NAME[k], c: 'obj', icon: 'pin', dist: 0 }]));
  const bombMark = { x: 0, y: 0, h: 1.2, text: 'Pengacau', c: 'b', icon: 'blast', dist: 0 };
  const mateBuf = Array.from({ length: 4 }, () => ({ x: 0, y: 0, h: 0, text: '', c: '', icon: 'chev' })), marks = [];
  const sitePins = Object.keys(A.sites).map((k) => ({ x: A.sites[k].x, y: A.sites[k].y, color: '#D29F52', r: 6 }));
  const bombPin = { x: 0, y: 0, color: '#ff5a4a', r: 4 };
  const matePins = Array.from({ length: 4 }, () => ({ x: 0, y: 0, color: '#fff', r: 4 }));
  const dots = (n) => '●'.repeat(n) + '○'.repeat(Math.max(0, SIDE_N - n));
  const bombKnown = () => { const B = S.bomb; return B.st === 'planted' || (B.st === 'dropped' && isAtk(me)); };
  const onKeyUp = (e) => {
    if (e.code === 'Tab' && boardOn) { boardOn = false; ui.board(null); }
    if (e.code === 'KeyF') { holdF = false; }
  };
  const onBlur = () => { holdF = false; if (boardOn) { boardOn = false; ui.board(null); } };
  function boardData() {
    const stats = { get: (a) => ({ d: S.deaths.get(a) || 0 }) };
    const rows = (L) => papan(L, stats, (a) => dana(a)).map((r) => ({ name: r.name, k: r.k, d: r.d, s: fmt(r.s), you: r.you, mate: !r.you && teamOf(r.a) === 0 }));
    return { title: 'Sabotase Gardu · ronde ' + S.round, sub: `${A.name} · menang ${WIN_N} ronde · kolom Skor = Dana`, groups: [0, 1].map((ti) => ({ label: (ti === 0 ? 'Timmu · ' : 'Lawan · ') + ROLE[roleOf(ti)].name, c: ROLE[roleOf(ti)].c, score: S.score[ti], rows: rows(S.T[ti]) })) };
  }

  const M = {
    id: 'gardu', downs: false, crates: false, leave: true, botDmg: 1,
    get st() { return S; },
    start() {
      ui = createModeUi(env.hud);
      setupArena(env, A);
      lineup();
      dressAll();
      spawnAll(true);
      bots.setRules({ ...rules, freeze: true });
      placeProps();
      intro = createIntro(T_INTRO, (n) => {
        if (n === 4) ui.banner('Sabotase Gardu', `${A.name} · menang ${WIN_N} ronde · kamu ${ROLE[roleOf(0)].name}`, 'gold', 1.05);
        else { ui.banner(String(n), '', 'count', 0.95); cue('hitung'); }
      }, () => startRound());
      ui.goal('Penyusup memasang Pengacau di salah satu gardu · Penjaga mencegah atau menjinakkannya');
      addEventListener('keyup', onKeyUp);
      addEventListener('blur', onBlur);
      M.hud(env.now());
    },
    tick(dt, now) {
      const u = zone.wall.material.uniforms; if (u && u.uTime) u.uTime.value += dt;
      if (S.state === 'siap') { intro.tick(dt); return; }
      if (S.state === 'tamat') return;
      S.elapsed += dt;
      S.t -= dt;
      if (S.state === 'selesai') { if (S.t <= 0) { S.state = 'tamat'; removeEventListener('keyup', onKeyUp); removeEventListener('blur', onBlur); env.finish(S.win); } return; }
      if (S.state === 'beli') { if (S.t <= 0) startAction(); return; }
      if (S.state === 'tukar') { if (S.t <= 0) swapSides(); return; }
      if (S.state === 'akhir') { if (S.t <= 0) afterEnd(); return; }
      // aksi / sumbu
      tickActs(dt);
      if (S.state !== 'aksi' && S.state !== 'sumbu') return; // ronde berakhir di tickActs (dijinakkan)
      const B = S.bomb;
      if (B.st === 'dropped') { // dipungut Penyusup yang melewatinya
        for (const a of S.T[S.atk]) if (live(a) && d2(a, B.x, B.y) <= PICK_R && Math.abs(a.pos.y - B.z) < 1.5) {
          B.st = 'carried'; B.by = a; syncBomb(); log('dipungut', { who: a.isPlayer ? 'me' : a.name });
          if (!a.isPlayer && a.gRoute) { const s = A.sites[S.site], R = a.gRoute; R[R.length - 1] = spotNear(s.x, s.y, 0, 1.6); a.gDest = null; } // pembawa baru: titik akhir di pusat gardu
          if (a === me) { env.hud.toast('Kamu membawa Pengacau · tahan F di lingkaran gardu'); cue('beli'); }
          break;
        }
      }
      alarmT -= dt;
      if (alarmT <= 0) { alarmT = 0.5; roles(now); }
      const nA = aliveN(S.atk), nD = aliveN(1 - S.atk);
      if (S.state === 'aksi') {
        if (nD === 0) { roundEnd(S.atk, 'Semua Penjaga gugur'); return; }
        if (nA === 0) { roundEnd(1 - S.atk, 'Semua Penyusup gugur'); return; }
        if (S.t <= 0) { roundEnd(1 - S.atk, 'Waktu habis'); return; }
      } else {
        B.fuse -= dt; S.t = B.fuse;
        B.bipT -= dt;
        if (B.bipT <= 0) { B.bipT = 0.15 + 0.85 * Math.max(0, B.fuse) / T_FUSE; sound('bip', B.x, B.y); if (G.lamp) G.lamp.visible = true; }
        else if (G.lamp && G.lamp.visible && B.bipT < (0.15 + 0.85 * Math.max(0, B.fuse) / T_FUSE) - 0.08) G.lamp.visible = false;
        if (nD === 0) { roundEnd(S.atk, 'Semua Penjaga gugur'); return; }
        if (B.fuse <= 0) { boom(); return; }
      }
    },
    damage(t, amount, part) {
      if (S.state === 'siap' || S.state === 'beli' || S.state === 'tukar' || S.state === 'selesai' || S.state === 'tamat') return 0;
      if (part !== 'zone' && S.acts.has(t)) cancelAct(t, 'luka');
      return amount;
    },
    kill(t, attacker, w, part) {
      S.deaths.set(t, (S.deaths.get(t) || 0) + 1);
      if (attacker && attacker !== t && teamOf(attacker) >= 0 && teamOf(attacker) !== teamOf(t)) addDana(attacker, DANA.kill);
      if (S.acts.has(t)) cancelAct(t, 'gugur');
      const B = S.bomb;
      if (B.by === t && B.st === 'carried') { // Pengacau jatuh di tempat pembawanya gugur
        const f = col.findFree(t.pos.x, -t.pos.z, 2, 0.3) || [t.pos.x, -t.pos.z];
        Object.assign(B, { st: 'dropped', by: null, x: f[0], y: f[1], z: t.pos.y, yaw: t.yaw || 0 });
        syncBomb(); log('jatuh', { who: t.isPlayer ? 'me' : t.name });
      }
      if (t.isPlayer) {
        player.onDead();
        setShop(false); holdF = false;
        const m = S.T[0].find((h) => !h.isPlayer && live(h));
        env.spectate(m || null);
        if (ui) ui.hold(null);
      } else if (!me.alive && player.st.spec === t) { // yang ditonton gugur → rekan lain
        const m = S.T[0].find((h) => !h.isPlayer && live(h)) || agents.find((h) => !h.isPlayer && live(h) && teamOf(h) >= 0);
        env.spectate(m || null);
      }
    },
    specList: () => S.T[0],
    key(e) {
      if (e.code === 'Tab') { if (!e.repeat && ui) { boardOn = true; ui.board(boardData()); } return true; }
      if (e.code === 'KeyF') {
        if (S.acts.has(me)) return true;
        if (e.repeat || !me.alive) return false;
        if (canPlant(me)) { holdF = true; startAct(me, 'plant'); return true; }
        if (canDefuse(me)) { holdF = true; startAct(me, 'defuse'); return true; }
        return false;
      }
      if (e.code === 'KeyB') {
        if (e.repeat) return true;
        if (shopOn) { setShop(false); return true; }
        if (inShop()) { setShop(true); cue('beli'); return true; }
        if (S.state === 'aksi' || S.state === 'sumbu') { env.hud.toast('Toko hanya buka di fase beli'); return true; }
        return false;
      }
      if (shopOn) {
        const d = /^Digit([0-9])$/.exec(e.code);
        if (e.code === 'Backspace' || (d && d[1] === '0')) { if (!e.repeat) shopCat = 0; return true; }
        if (d) {
          if (e.repeat) return true;
          const n = +d[1];
          if (!shopCat) { if (n <= SHOP.length) shopCat = n; }
          else buy(SHOP[shopCat - 1].items[n - 1]);
          return true;
        }
      }
      return false;
    },
    prompt() {
      if (!me.alive) return null;
      if (S.acts.has(me)) return null;
      const s = canPlant(me);
      if (s) return 'Tahan F · pasang Pengacau di ' + SITE_NAME[s];
      if (canDefuse(me)) return 'Tahan F · jinakkan Pengacau (' + (me.gTang ? DEFUSE_TANG : DEFUSE_T) + ' dtk)';
      return null;
    },
    lock: () => (S.state === 'siap' || S.state === 'beli' || S.state === 'tukar' || S.state === 'selesai' || S.state === 'tamat' ? 3 : S.acts.has(me) ? 2 : 0),
    frame(cam) {
      marks.length = 0;
      const cx = cam.position.x, cz = cam.position.z;
      if (S.state !== 'tamat') {
        for (const k in siteMark) { const m = siteMark[k], d = Math.hypot(m.x - cx, -m.y - cz); if (d > 9) { m.dist = d; marks.push(m); } }
        const B = S.bomb;
        if (bombKnown()) { bombMark.x = B.x; bombMark.y = B.y; bombMark.h = B.z + 1.1; bombMark.text = B.st === 'planted' ? 'Pengacau · ' + Math.max(0, Math.ceil(B.fuse)) : 'Pengacau jatuh'; bombMark.c = B.st === 'planted' ? 'b' : 'obj'; bombMark.dist = Math.hypot(B.x - cx, -B.y - cz); marks.push(bombMark); }
        let k = 0;
        const c = ROLE[roleOf(0)].c;
        for (const a of S.T[0]) {
          if (k >= mateBuf.length || a.isPlayer || !live(a)) continue;
          const d = Math.hypot(a.pos.x - cx, a.pos.z - cz);
          if (d > MARK_R || d < 2) continue;
          const reguKu = a.sq === me.sq; // rekan regu: nama & jarak dari penanda HUD lama; di sini hanya tanda pembawa Pengacau
          if (reguKu && S.bomb.by !== a) continue;
          const m = mateBuf[k++]; m.x = a.pos.x; m.y = -a.pos.z; m.h = a.pos.y + (a.crouch ? 1.7 : 2.15) + (reguKu ? 0.4 : 0); m.text = reguKu ? 'Pengacau' : a.name + (S.bomb.by === a ? ' · Pengacau' : ''); m.c = c; m.icon = 'chev';
          marks.push(m);
        }
      }
      ui.marks(marks, cam);
    },
    pins(list) {
      for (const p of sitePins) list.push(p);
      if (bombKnown()) { bombPin.x = S.bomb.x; bombPin.y = S.bomb.y; list.push(bombPin); }
      let k = 0;
      for (const a of S.T[0]) {
        if (k >= matePins.length || a.isPlayer || !live(a) || a.sq === me.sq) continue; // rekan regu: titik minimap HUD lama
        const p = matePins[k++]; p.x = a.pos.x; p.y = -a.pos.z; p.color = ROLE[roleOf(0)].pin; list.push(p);
      }
      return list;
    },
    hud(now) {
      if (!ui) return;
      const r0 = roleOf(0), r1 = roleOf(1), B = S.bomb;
      const time = S.state === 'siap' ? mmss(intro.left) : S.state === 'tamat' ? '–' : mmss(S.t);
      const label = { siap: 'Bersiap', beli: 'Fase beli', aksi: 'Ronde ' + S.round, sumbu: 'Pengacau', akhir: 'Akhir ronde', tukar: 'Tukar sisi', selesai: 'Selesai', tamat: '' }[S.state];
      ui.top({ left: { k: ROLE[r0].name, v: S.score[0], p: S.score[0] / WIN_N, c: ROLE[r0].c }, right: { k: ROLE[r1].name, v: S.score[1], p: S.score[1] / WIN_N, c: ROLE[r1].c },
        time, label: S.round && S.state !== 'tamat' && S.state !== 'selesai' ? label + ' · ' + dots(aliveN(0)) + ' ' + dots(aliveN(1)) : label, tone: (S.state === 'sumbu' && B.fuse <= 10) || (S.state === 'aksi' && S.t <= 15) ? 'warn' : '' });
      let goal = '';
      if (S.state === 'beli') goal = 'Fase beli · B = toko · Dana ' + fmt(dana(me));
      else if (S.state === 'aksi') goal = r0 === 'atk' ? (B.by === me ? 'Kamu membawa Pengacau · tahan F di lingkaran Gardu Barat atau Timur' : B.st === 'dropped' ? 'Pengacau jatuh · pungut dengan melewatinya' : 'Kawal pembawa Pengacau ke gardu') : 'Jaga Gardu Barat dan Gardu Timur';
      else if (S.state === 'sumbu') goal = r0 === 'atk' ? 'Lindungi Pengacau di ' + SITE_NAME[B.site] : 'Jinakkan Pengacau di ' + SITE_NAME[B.site] + ' · tahan F' + (me.gTang ? ' (Tang Potong 4 dtk)' : ' (7 dtk)');
      ui.goal(goal);
      if (S.state === 'siap') ui.respawn({ k: 'Bersiap', tone: 'ready', by: 'Kamu ' + ROLE[r0].name + ' · ' + A.name, when: 'Mulai dalam', whenNow: 'Mulai!', left: intro.left, total: T_INTRO, kits: [], sel: -1, hint: 'Pasang atau jinakkan Pengacau · tanpa muncul lagi dalam ronde · B = toko saat fase beli' });
      else if (!me.alive && (S.state === 'aksi' || S.state === 'sumbu')) ui.respawn({ k: 'Gugur', by: 'Menonton rekan · Spasi / klik ganti', when: '', whenNow: 'Kembali di ronde berikutnya', left: 0, total: 1, kits: [], sel: -1, hint: aliveN(0) ? 'Rekan masih berjuang' : 'Timmu habis' });
      else ui.respawn(null);
      const x = S.acts.get(me);
      if (x) ui.hold(x.k === 'plant' ? 'Memasang Pengacau' : 'Menjinakkan', x.t / x.dur);
      ui.outside(me.alive && S.state !== 'tamat' && zone.outside(me.pos.x, -me.pos.z) > 0, A.dps);
      if (shopOn) { if (!inShop()) setShop(false); else ui.shop(shopData()); }
      if (boardOn) ui.board(boardData());
    },
    summary(win, base) {
      const sk = env.skill().label.toLowerCase(), r = `${S.score[0]}–${S.score[1]}`;
      const s = { ...base, mode: 'gardu', garduRounds: S.myRounds, garduObj: S.myObj, garduScore: [...S.score], deaths: S.deaths.get(me) || 0 };
      s.end = {
        kicker: `Sabotase Gardu · ${A.name} · bot ${sk}`,
        title: win ? 'Menang ' + r : 'Kalah ' + r,
        sub: `${S.round} ronde · ${S.myObj ? S.myObj + '× pasang/jinak · ' : ''}${me.kills} kill`,
        stats: [['Ronde', r], ['Kill', me.kills], ['Mati', s.deaths], ['Pasang / jinak', S.myObj], ['Kerusakan', base.damage], ['Lama laga', mmss(base.matchSec)]],
      };
      return s;
    },
  };
  return M;
}

export default {
  id: 'gardu', label: 'Sabotase Gardu', tag: '5 lawan 5 · pasang atau jinakkan Pengacau', soon: false,
  info: (n) => ({ name: 'Sabotase Gardu', sub: '5 lawan 5 · ' + A.name + (n > 1 ? ' · regu ' + n + ' orang' : ' · bersama bot'), start: 'Mulai sabotase' }),
  create: (env) => create(env),
};
