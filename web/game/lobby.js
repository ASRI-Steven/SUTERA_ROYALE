// Lobi (home) Sutera Royale + lapisan meta: profil, Koin Sutera, misi, toko & koleksi skin, regu, pengaturan, dan layar
// akhir pertandingan.
// - Panggung 3D: regu berempat berdiri di jalan palem dekat The Prominence, kamera melayang pelan. Karakter memakai skin
//   yang dipakai (game/skins.js). Digambar lewat pipeline game yang sama (langit HDR, post-processing, bayangan).
// - UI: DOM dibuat di sini (isi #menu dan #end), gaya di game/lobby.css. Tanpa backdrop-filter; animasi transform/opacity.
// - Data hanya di localStorage (game/profile.js, game/quests.js). Tanpa server.
// main.js: createLobby(…) → { focus, frame(dt, t), hide(), showEnd() }.
import * as THREE from 'three';
import { buildCharacter, characterVariants } from '../map/rig.js';
import { profile, saveProfile, owns, buy, equip, setName, ensureSquad, setMate, partySlots, setParty } from './profile.js';
import { RARITY, CHAR_SKINS, GUN_SKINS, COLLECTIONS, skinById, charOutfit, applyGunSkin, skinThumb, skinFeatures, collectionOf, previewWeapon, previewCharacter, setCharAura, equipCostume, gunTheme, compileSkinAsync, applyGunSkinAsync, warmSkinCache, warmState, bundles, bundleById, bundlePrice } from './skins.js';
import { questState, applyMatch, claimQuest, claimAll, rerollDaily, fmtLeft, fmtProgress } from './quests.js';
import { matchHooks } from './hooks.js';
import { tickSkins } from './skinfx.js';
import { WEAPONS, createSkinFlame, setVmGlow, muzzleLocal, killPulse, killAnimTick, weaponMeta } from './weapons.js';
import { SKINFX_LEVELS } from './fxlib.js';
import * as audio from './audio.js';

// ---------- ikon (garis, 24×24) ----------
const IC = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v8.5h11V10"/><path d="M10 18.5v-5h4v5"/>',
  misi: '<rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9.5 4.5v-1h5v1"/><path d="m9 12.3 2 2 4-4.6"/>',
  toko: '<path d="M5.5 8.5h13l-1 11h-11z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
  koleksi: '<path d="M8.5 4 4 7l2 3.5 2-1V20h8V9.5l2 1L20 7l-4.5-3a3.5 3.5 0 0 1-7 0z"/>',
  regu: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3.3 2.7-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M16 14.2c2.4.2 4 1.6 4.5 4.3"/>',
  setelan: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.6M12 18.4V21M3 12h2.6M18.4 12H21M5.6 5.6l1.9 1.9M16.5 16.5l1.9 1.9M18.4 5.6l-1.9 1.9M7.5 16.5l-1.9 1.9"/>',
  pencil: '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  spark: '<path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z"/><path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  anim: '<path d="M4 12c2-5 4-5 6 0s4 5 6 0 3-4 4-2"/><path d="M4 18h16" opacity=".5"/>',
  aura: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.5M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2 18 18M18 6l-1.8 1.8M7.8 16.2 6 18"/>',
  tracer: '<path d="M3.5 17.5 17 6"/><path d="M14 4.5h4.5V9" /><path d="M5 12.5 9.5 8" opacity=".5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v3.2h-3.2"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.7-3.8 3.3-5.8 7-5.8s6.3 2 7 5.8"/>',
  map: '<path d="M3.5 6.5 9 4.5l6 2 5.5-2v13L15 19.5l-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  skull: '<path d="M6 13.5V11a6 6 0 0 1 12 0v2.5l-1.5 1.2V18h-9v-3.3z"/><circle cx="9.7" cy="11.3" r="1.1"/><circle cx="14.3" cy="11.3" r="1.1"/><path d="M10.5 18v-1.8M13.5 18v-1.8"/>',
  burst: '<path d="M12 3l1.8 5 5-2-2.6 4.6 4.8 2.2-5 1.2 1 5.2-4-3.4-3.6 4 .3-5.3-5.2-.4 4.2-3.2-3.2-4.2 5.2 1.3z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  flag: '<path d="M6 21V4"/><path d="M6 5h11l-2.2 3.5L17 12H6"/>',
  trophy: '<path d="M8 4.5h8v4a4 4 0 0 1-8 0z"/><path d="M8 6H5v1.5a3 3 0 0 0 3 3M16 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 12.5V16M8.5 19.5h7M10 16h4v3.5h-4z"/>',
  target: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  crown: '<path d="M4 17.5 5 8l4.5 4L12 6l2.5 6L19 8l1 9.5z"/><path d="M4 20.5h16"/>',
  head: '<circle cx="12" cy="10" r="4.6"/><path d="M12 3v3.2M12 13.8V17M5 10h3.2M15.8 10H19"/><path d="M7 20.5c1-2 2.8-3 5-3s4 1 5 3"/>',
  heart: '<path d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4C19 15.6 12 20 12 20z"/><path d="M12 10.8v4M10 12.8h4"/>',
  down: '<circle cx="6.5" cy="15.5" r="2"/><path d="M9 16.5h10.5M12 16.5l2-4h4"/><path d="M12 4v5.5m-2.5-2.3L12 9.7l2.5-2.5"/>',
  hands: '<path d="M3.5 12.5 8 8l3.2 2L13 8h3l4.5 4.5"/><path d="M6.5 14.5 10 18l2-1.6 2 1.6 3.5-3.5"/><path d="M8 8V5.5M16 8V5.5"/>',
  gun: '<path d="M3 8.5h14.5l1 1.8H21v2h-6.5l-1 2H11l-1.5 5H6.5l1.2-5H3z"/>',
  scope: '<circle cx="12" cy="12" r="7"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/>',
  car: '<path d="M3.5 15.5v-3l2-4.5h13l2 4.5v3z"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/><path d="M5 12h14"/>',
  wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4v5.8M12 14.2V20M4 12h5.8M14.2 12H20"/>',
  nade: '<path d="M9 9.5h6a5.5 5.5 0 1 1-6 0z"/><path d="M10.5 9.5v-3h3v3M13.5 6.5h3l1.5 3"/>',
  medkit: '<rect x="4" y="7.5" width="16" height="12" rx="2.2"/><path d="M9.5 7.5V5.5h5v2M12 10.5v6M9 13.5h6"/>',
  crate: '<path d="M4 8.5 12 4.5l8 4v8l-8 4-8-4z"/><path d="M4 8.5l8 4 8-4M12 12.5v8"/>',
  boot: '<path d="M8 4h5v8l5.5 2.5a2 2 0 0 1 1.5 2V19H6v-6l2-2z"/><path d="M6 16.5h14"/>',
  mouse: '<rect x="7" y="3.5" width="10" height="17" rx="5"/><path d="M12 7v3.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
};
const ic = (name, cls = '') => `<svg class="lb-i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[name] || IC.flag}</svg>`;
const coin = '<span class="lb-coin" aria-hidden="true"></span>';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('id-ID');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// pakaian bawaan regu (sama dengan pemain di game/player.js): seragam ungu, sarung tangan gelap, manset emas
const BASE_OUTFIT = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52', glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' };
const ME_LOOK = { variant: 'm1', hair: 0, tone: '#c68c66', hairC: '#231c18' };
// tata panggung per anggota: [geser kanan (m), mundur (m), putar (rad), senjata di tangan, rompi, helm]
const SLOTS = [[0, 0, 0.0, 'ar', 2, 0], [-1.12, 0.62, 0.2, 'smg', 1, 2], [1.14, 0.56, -0.22, '', 0, 0], [2.22, 1.22, -0.34, 'shotgun', 2, 1]];
// tempat lobi (koordinat data, m): trotoar jalan palem di tenggara menara The Prominence; kamera memunggungi matahari
const SPOT = { x: 270.3, y: 1668.0 };

// skin karakter → { outfit, look, gear }. charOutfit boleh mengembalikan palet langsung atau { outfit, look, gear }.
function skinLook(id) {
  let r = null;
  try { r = charOutfit(id); } catch (e) { r = null; }
  if (!r || typeof r !== 'object') return {};
  return r.outfit || r.look || r.gear ? r : { outfit: r };
}

// ---------- panggung 3D ----------
function createStage({ scene, camera, col, sunDir, sfx = null }) {
  const g = new THREE.Group();
  g.name = 'lobby';
  scene.add(g);
  const sl = Math.hypot(sunDir.x, sunDir.z) || 1, ux = sunDir.x / sl, uz = sunDir.z / sl; // arah datar ke matahari (three)
  const rx = uz, rz = -ux; // kanan layar saat kamera memandang menjauhi matahari
  let sp = [SPOT.x, SPOT.y];
  try { const f = col.findFree(SPOT.x, SPOT.y, 30, 0.6, true); if (f) sp = f; } catch (e) { /* pakai titik asli */ }
  const S = new THREE.Vector3(sp[0], 0, -sp[1]), yaw0 = Math.atan2(ux, uz);
  const variants = characterVariants().map((v) => v.key);
  const members = [null, null, null, null];
  const memberOf = (i) => (i === 0 ? { ...ME_LOOK, skin: profile.equipped.character } : ensureSquad()[i - 1]);
  function dispose(ch) {
    if (ch.aura) { ch.aura.dispose(); ch.aura = null; }
    ch.cosTok = (ch.cosTok || 0) + 1; // kostum yang masih dimuat untuk karakter ini dibatalkan
    g.remove(ch.root);
    ch.root.traverse((o) => { if (o.geometry && o.geometry.isInstancedBufferGeometry) o.geometry.dispose(); if (o.isSkinnedMesh && o.skeleton && o.skeleton.dispose) o.skeleton.dispose(); });
  }
  // selama etalase senjata tampil regu disembunyikan: senjata di tangan & badan anggota 0 tepat di belakang etalase (garis pecah)
  let squadOn = true;
  function squadVis(v) { squadOn = v; for (const m of members) if (m) m.ch.root.visible = v; }
  // (bangun ulang) anggota i; skinId: pratinjau skin lain tanpa menyimpannya
  const active = (i) => i === 0 || partySlots()[i - 1]; // slot rekan kosong: tidak ada karakter di panggung
  function build(i, skinId) {
    if (members[i]) dispose(members[i].ch);
    if (!active(i)) { members[i] = null; return; }
    const m = memberOf(i), sk = skinLook(skinId || m.skin), sl2 = SLOTS[i];
    const outfit = { ...BASE_OUTFIT, skin: m.tone, hair: m.hairC, ...(sk.outfit || {}) };
    const look = { variant: variants.includes(m.variant) ? m.variant : variants[0], hair: m.hair, ...(sk.look || {}) };
    const ch = buildCharacter(outfit, {}, look);
    const gear = { pack: true, hair: sl2[5] === 0, vest: sl2[4], helmet: sl2[5], ...(sk.gear || {}), ...(skinId ? { pack: false, vest: 0, helmet: 0, hair: true } : {}) }; // pratinjau skin: jaket tidak tertutup rompi/ransel
    ch.setGear('hair', !!gear.hair); ch.setGear('pack', !!gear.pack); ch.setGear('vest', gear.vest); ch.setGear('helmet', gear.helmet);
    if (sl2[3]) { ch.setGear('gun_' + sl2[3], true); gunSkin(ch, sl2[3], profile.equipped.weapon); }
    ch.root.position.set(S.x + rx * sl2[0] - ux * sl2[1], 0, S.z + rz * sl2[0] - uz * sl2[1]);
    ch.root.rotation.y = yaw0 + sl2[2];
    ch.root.visible = squadOn;
    g.add(ch.root);
    ch.root.updateMatrixWorld(true);
    const skn = skinById(skinId || m.skin);
    setCharAura(ch, skn && skn.aura); // legendaris: serbuk cahaya mengitari badan
    equipCostume(ch, skn ? skn.id : '', look); // kostum bermodel menyusul setelah dimuat & dikompilasi (cadangan: palet + aura di atas)
    members[i] = { ch, yaw: yaw0 + sl2[2], pose: { speed: 0, armed: !!sl2[3], aim: false, pitch: 0, moveYaw: 0, gunKind: sl2[3] || null }, gun: sl2[3], spin: 0 };
  }
  let gunTok = 0;
  function gunSkin(ch, kind, id) { for (const o of ch.parts['gun_' + kind] || []) { try { applyGunSkin(o, id); } catch (e) { /* skin belum tersedia */ } } }
  for (let i = 0; i < 4; i++) build(i);

  // kamera: melayang pelan; target = seluruh regu, atau satu anggota (koleksi/toko/regu); panel terbuka → adegan digeser ke kiri
  const cur = { dist: 7.4, h: 1.42, lookY: 1.06, fx: 0, fz: 0, off: 0, fov: 34 }, tgt = { ...cur };
  let W0 = 0, H0 = 0, off0 = -1;
  const focus = new THREE.Vector3().copy(S), _v = new THREE.Vector3();
  // titik layar (px) di atas kepala anggota i untuk label nama; false kalau di belakang kamera
  function headXY(i, out) {
    if (!members[i] || !members[i].ch.root.visible) return false;
    const hb = members[i].ch.rig.b.head;
    _v.setFromMatrixPosition(hb.matrixWorld);
    _v.y += 0.34;
    _v.project(camera);
    if (_v.z > 1) return false;
    out[0] = (_v.x + 1) * 0.5 * innerWidth; out[1] = (1 - _v.y) * 0.5 * innerHeight;
    return true;
  }
  // ---------- etalase senjata (toko/koleksi): model senjata orang pertama ber-skin melayang & berputar di depan regu ----------
  // memakai material view-model (pola, pendar & animasi sama persis dengan di tangan); program shader dikompilasi dulu
  // (compileAsync) sebelum ditampilkan supaya lobi tidak tersendat
  const SHOW = new THREE.Vector3(S.x + ux * 1.9 - rx * 0.55, 1.25, S.z + uz * 1.9 - rz * 0.55);
  const show = { root: new THREE.Group(), key: '', obj: null, t0: 0, flame: createSkinFlame(1.3), th: null, gun: null, kind: 'ar', id: '', mag: null, mag0: null, queue: [], demoT: 0, demoRot: -0.9, rot: -1.2, magT: -1, man: null, manT: 0 };
  show.root.position.copy(SHOW);
  show.root.visible = false;
  g.add(show.root);
  function gunShow(id, kind) {
    const key = id + '|' + kind;
    if (key === show.key) { show.root.visible = true; squadVis(false); return; }
    show.key = key;
    const gun = previewWeapon(kind, id);
    if (!gun) return;
    if (show.obj) show.root.remove(show.obj);
    const hold = new THREE.Group();
    hold.add(gun);
    const bb = new THREE.Box3().setFromObject(gun), c = bb.getCenter(new THREE.Vector3()), len = Math.max(0.2, bb.max.z - bb.min.z);
    gun.position.sub(c);
    // nyala moncong beranimasi di ujung laras (skin epik & legendaris); ditempel sesudah kotak batas dihitung
    const sk = skinById(id);
    show.th = sk && sk.th && sk.th.glow ? sk.th : null;
    show.flame.set(show.th && show.th.flame);
    gun.add(show.flame.mesh);
    show.flame.mesh.position.copy(muzzleLocal(kind));
    hold.scale.setScalar(Math.min(1.25, 0.82 / len)); // senapan panjang & pistol mengisi bingkai yang sama
    hold.rotation.set(0.08, 0, 0);
    // bahan view-model hanya tergambar di stensil ≠ 1 (lensa optik), padahal tanah luar kawasan menulis stensil 1 (world.js,
    // renderOrder −50) → garis bolong di pita cakrawala. Bagian opak digambar sesudah langit (−100), sebelum tanah.
    hold.traverse((o) => { if (o.isMesh && o.material && !o.material.transparent && !o.renderOrder) o.renderOrder = -75; });
    show.obj = hold;
    show.gun = gun; show.kind = kind; show.id = id; show.queue.length = 0; show.demoT = 0;
    show.mag = gun.children.find((ch) => ch.name === kind + '_mag') || null;
    show.mag0 = show.mag ? show.mag.position.clone() : null;
    if (sfx) { // efek berbentuk (Skin v2): jangkar = senjata etalase, titik kerja dari data senjata
      const w = weaponMeta(kind) || {}, sy = w.sight ? w.sight[1] : 0.09, op = w.optic && w.optic.default ? w.optic.pos : null, mg = show.mag0;
      sfx.show(gun, { muzzle: muzzleLocal(kind), port: new THREE.Vector3(0.03, sy - 0.035, -0.04), mag: mg ? new THREE.Vector3(mg.x, mg.y - 0.05, mg.z) : new THREE.Vector3(0, 0, -0.08), top: new THREE.Vector3(0, sy + (op ? 0.03 : 0.008), op ? op[2] - 0.02 : -0.06) }, sk && sk.th ? sk.th.fx : null);
    }
    show.t0 = performance.now() / 1000;
    hold.visible = false;
    show.root.add(hold);
    show.root.visible = true;
    squadVis(false);
    const done = () => { if (show.obj === hold) hold.visible = true; };
    compileSkinAsync(hold, camera, scene).then(done, done);
  }
  function gunHide() { show.root.visible = false; squadVis(true); show.queue.length = 0; show.demoT = 0; if (show.man) { g.remove(show.man.root); dispose(show.man.char); show.man = null; } }
  // ---------- "Lihat efek" (Skin v2): peragaan efek berbentuk di senjata etalase lewat sutradara yang sama dengan di tangan ----------
  // what = 'fire' | 'reload' | 'kill' | 'finisher'; n = hitungan kill beruntun. Selama peragaan meja putar ditahan tiga perempat.
  const later = (t, fn) => show.queue.push({ t, fn });
  function fxDemo(what, n = 1) {
    if (!sfx || !show.obj || !show.obj.visible) return;
    const th = gunTheme(show.id), kind = show.kind;
    show.queue.length = 0; show.demoT = 2.5; show.demoRot = what === 'fire' ? 1.15 : -0.9; // tembak: senjata dibalik (moncong di kiri, bebas dari panel toko) supaya kartu tembaknya terlihat
    if (what === 'fire') { // lima tembakan seirama senjata terpilih (maks 8/dtk)
      const gap = Math.max(0.125, 60 / (WEAPONS[kind].rpm || 600));
      for (let i = 0; i < 5; i++) later(0.35 + i * gap, () => { sfx.demo('fire'); audio.previewShot(kind, th.voice); show.kick = 1; });
    } else if (what === 'reload') { // tanpa tangan: magasin turun, hilang, masuk lagi; kejadian & bunyi sama dengan di tangan
      later(0.35, () => { show.magT = 0; sfx.demo('out'); audio.skinCue('out', th.voice); });
      later(1.05, () => { sfx.demo('in'); audio.skinCue('in', th.voice); });
      later(1.35, () => { sfx.demo('bolt'); audio.skinCue('bolt', th.voice); });
    } else if (what === 'kill') later(0.3, () => { killPreview(show.id, n); sfx.demo('kill', n); });
    else if (what === 'finisher') { // kamera mundur ke titik kill, manekin tumbang, finisher dimainkan di sana, lalu kembali ke etalase
      show.demoT = 3.4;
      if (!show.man) { show.man = previewCharacter('char_default'); show.man.root.position.copy(killAt); show.man.root.rotation.y = Math.atan2(ux, uz); g.add(show.man.root); }
      show.man.pose = { speed: 0 }; show.man.root.visible = true; show.manT = 3.4;
      const back = aimMode;
      aim('fin');
      later(0.55, () => { show.man.pose = { speed: 0, dead: true }; audio.killSting(n, th.voice, false); sfx.demo('finisher', n, killAt); audio.finisher(th.fx && th.fx.id, n, 5); });
      later(3.2, () => { aim(back === 'fin' ? 'show' : back); });
    }
  }
  // animasi kill (pratinjau): denting bertema skin + animasi kill di senjata etalase, hitungan beruntun n
  const killAt = new THREE.Vector3(S.x - rx * 1.25 + ux * 0.2, 0, S.z - rz * 1.25 + uz * 0.2);
  function killPreview(id, n) { const th = gunTheme(id); audio.killSting(n, th.voice, false); if (th.killAnim) killPulse(n, false); }
  let aimMode = 'squad';
  function aim(mode, i = 0) {
    if ((mode === 'member' || mode === 'gun') && !members[i]) mode = 'squad';
    aimMode = mode;
    if (mode === 'show') { // etalase senjata: dekat, sedikit dari atas
      Object.assign(tgt, { dist: 1.12, h: SHOW.y + 0.12, lookY: SHOW.y - 0.01, fx: SHOW.x - S.x, fz: SHOW.z - S.z, fov: 34 });
      return;
    }
    if (mode === 'fin') { // peragaan finisher: cukup jauh supaya kipas 2,4 m utuh di bingkai
      Object.assign(tgt, { dist: 8.6, h: 1.9, lookY: 1.5, fx: (killAt.x - S.x) * 0.8, fz: (killAt.z - S.z) * 0.8, fov: 36 });
      return;
    }
    if (mode === 'kill') { // pratinjau efek kill: mundur supaya ledakan & regu sama-sama terlihat
      Object.assign(tgt, { dist: 5.6, h: 1.65, lookY: 1.0, fx: (killAt.x - S.x) * 0.5, fz: (killAt.z - S.z) * 0.5, fov: 36 });
      return;
    }
    if (mode === 'member' || mode === 'gun') { // 'gun': lebih dekat ke senjata di tangan (pratinjau skin senjata)
      const p = members[i].ch.root.position, gun = mode === 'gun';
      Object.assign(tgt, { dist: gun ? 2.7 : 4.0, h: gun ? 1.2 : 1.34, lookY: gun ? 1.0 : 1.0, fx: p.x - S.x, fz: p.z - S.z, fov: 34 });
    }
    else { // seluruh regu: bidik titik tengah anggota yang ada, makin sedikit orang makin dekat
      let n = 0, ax = 0, ab = 0;
      for (let k = 0; k < 4; k++) if (members[k]) { n++; ax += SLOTS[k][0]; ab += SLOTS[k][1]; }
      n = n || 1; ax /= n; ab = ab / n * 0.5;
      Object.assign(tgt, { dist: 5.0 + 0.8 * (n - 1), h: 1.42, lookY: 1.06, fx: rx * ax - ux * ab, fz: rz * ax - uz * ab, fov: 34 });
    }
  }
  aim('squad');
  return {
    group: g, focus, members,
    build, aim, headXY,
    refit() { if (aimMode === 'squad') aim('squad'); }, // anggota bertambah/berkurang: bingkai ulang kamera
    setOffset(v) { tgt.off = v; },
    preview(skinId) { build(0, skinId); if (members[0]) members[0].spin = 1; }, // pratinjau skin karakter: berputar pelan
    gunPreview(id) { // senjata di tangan regu: shader skin dikompilasi di latar dulu, baru dipasang (klik skin tidak menahan frame)
      const tok = ++gunTok, roots = [];
      for (const m of members) if (m && m.gun) roots.push(...(m.ch.parts['gun_' + m.gun] || []));
      applyGunSkinAsync(roots, id, camera, scene, () => tok === gunTok);
    },
    gunRoots() { const r = []; for (const m of members) if (m && m.gun) r.push(...(m.ch.parts['gun_' + m.gun] || [])); return r; },
    gunShow, gunHide, killPreview, fxDemo,
    stopSpin() { for (const m of members) if (m) m.spin = 0; },
    frame(dt, t) {
      const k = 1 - Math.exp(-dt * 3.4);
      for (const key in cur) cur[key] += (tgt[key] - cur[key]) * k;
      const a = Math.sin(t * 0.17) * 0.085, ca = Math.cos(a), sa = Math.sin(a), dx = ux * ca - uz * sa, dz = uz * ca + ux * sa; // ayunan mengitari regu
      const cx = S.x + cur.fx, cz = S.z + cur.fz;
      camera.position.set(cx + dx * cur.dist, cur.h + Math.sin(t * 0.23) * 0.035, cz + dz * cur.dist);
      camera.lookAt(cx, cur.lookY, cz);
      const W = innerWidth, H = innerHeight;
      if (Math.abs(camera.fov - cur.fov) > 0.01 || W !== W0 || H !== H0 || Math.abs(cur.off - off0) > 0.0005) {
        W0 = W; H0 = H; off0 = cur.off;
        camera.fov = cur.fov;
        if (cur.off > 0.001) camera.setViewOffset(W, H, Math.round(cur.off * W), 0, W, H); else if (camera.view) camera.clearViewOffset();
        camera.updateProjectionMatrix();
      }
      for (let i = 0; i < 4; i++) { // napas & pergeseran berat badan; pratinjau skin: berputar pelan (meja putar)
        const m = members[i];
        if (!m) continue;
        if (m.spin) m.spin += dt * 0.55;
        m.ch.root.rotation.y = m.yaw + (m.spin ? m.spin - 1 : Math.sin(t * 0.43 + i * 1.7) * 0.035);
        { const sp = m.ch.springs; // peragaan kostum ber-mech: mekar 4,2 dtk tiap 9 dtk (anggota bergiliran), kilau emisi di awal mekar
          if (sp && sp.mech) { const on = (t + i * 2.3) % 9 < 4.2; if (on && !m.pose.show) m.pose.cheer = 1; m.pose.show = on; } else if (m.pose.show) m.pose.show = false; }
        m.ch.rig.pose(m.pose, dt);
        if (m.spin) m.ch.root.updateMatrixWorld(true);
      }
      if (show.root.visible && show.obj) { // etalase senjata: berputar & sedikit mengapung
        const u = t - show.t0;
        // meja putar; selama peragaan efek ditahan di tiga perempat (−0,9 rad)
        if (show.demoT > 0) { show.demoT -= dt; let d = (show.demoRot - show.rot) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; show.rot += d * (1 - Math.exp(-dt * 9)); }
        else show.rot += dt * 0.5;
        show.obj.rotation.y = show.rot;
        for (let i = 0; i < show.queue.length; i++) { const e = show.queue[i]; e.t -= dt; if (e.t <= 0) { show.queue.splice(i--, 1); e.fn(); } }
        if (show.mag && show.magT >= 0) { // magasin etalase: turun 14 cm (0,25 dtk) → hilang (0,2 dtk) → masuk lagi (0,3 dtk, sedikit lewat)
          const m = (show.magT += dt), k = m < 0.25 ? m / 0.25 : m < 0.45 ? 1 : m < 0.75 ? 1 - (m - 0.45) / 0.3 : 0, y = m < 0.45 ? -0.14 * k * k : -0.14 * k + (m < 0.85 ? 0.008 * Math.sin(Math.min(1, (m - 0.7) / 0.15) * Math.PI) : 0);
          show.mag.position.y = show.mag0.y + y; show.mag.visible = !(m >= 0.25 && m < 0.45); show.mag.updateMatrix();
          if (m > 0.9) { show.magT = -1; show.mag.position.copy(show.mag0); show.mag.visible = true; show.mag.updateMatrix(); }
        }
        show.root.position.y = SHOW.y + Math.sin(u * 1.3) * 0.015;
        show.root.updateMatrixWorld(true);
        // peragaan efek skin (material view-model yang sama dengan di tangan): pendar berdenyut, panas naik-turun seperti
        // menembak beruntun, sapuan cahaya dari popor ke moncong tiap 3,5 dtk; nyala moncong mengikuti panas
        if (show.th) {
          const heat = 0.5 + 0.5 * Math.sin(u * 0.9), cyc = (u % 3.5) / 1.2;
          show.kick = (show.kick || 0) * Math.exp(-dt * 10);
          setVmGlow(0.25 + 0.25 * Math.sin(u * 2.2), heat, show.kick, cyc < 1 ? 0.5 - cyc * 1.6 : -99);
          const fk = killAnimTick(dt); // animasi kill (tombol "Animasi kill"): uSfK material yang sama + nyala membesar
          show.flame.mesh.visible = !!show.th.flame && show.obj.visible;
          show.flame.update(heat + (fk - 1) * 0.6, 0, 1, fk);
        } else { setVmGlow(0, 0, 0, -99); show.flame.mesh.visible = false; }
      }
      if (show.man && show.man.root.visible) { show.man.rig.pose(show.man.pose, dt); if ((show.manT -= dt) <= 0) show.man.root.visible = false; } // manekin peragaan finisher
      if (sfx) sfx.update(dt);
    },
    hide() { // pertandingan mulai: regu lobi dilepas dari adegan (layar akhir memuat ulang halaman, jadi tidak dipakai lagi)
      gunHide(); if (sfx) sfx.show(null);
      if (camera.view) camera.clearViewOffset();
      for (let i = 0; i < 4; i++) { if (members[i]) dispose(members[i].ch); members[i] = null; }
      scene.remove(g);
    },
  };
}

// ---------- lobi ----------
export function createLobby(o) {
  const { camera, difficulty: DIFF } = o;
  const menu = document.getElementById('menu'), endEl = document.getElementById('end');
  document.body.classList.remove('g-menu'); // gaya menu lama meredupkan kanvas dengan filter CSS (mahal); lobi memakai kelas sendiri
  document.body.classList.add('lb-on');
  ensureSquad();
  saveProfile();
  const stage = createStage(o);
  let mode = o.mode || 'br'; // mode permainan terpilih (game/modes/index.js); teks chip & tombol Mulai dari o.modeInfo
  let diff = o.diff, panel = '', shopTab = 'char', selSkin = '', selSet = '', lastSummary = null, lastDeltas = [], shownCoins = profile.coins, coinAnim = 0, lookI = -1;
  let sens = 1;
  try { const v = parseFloat(localStorage.getItem('royale.sens')); if (v) sens = clamp(v, 0.3, 2.5); } catch (e) { /* abaikan */ }
  // cuaca laga (zona banjir): o.cuaca = { get(), set(v), live() }; hanya Battle Royale. Cerah (bawaan) = lobi & laga lama persis:
  // kartu cuaca tidak dibuat dan live.js tidak dipanggil (tanpa fetch)
  const CU = o.cuaca || null;
  const CU_OPTS = [['cerah', 'Cerah'], ['live', 'Ikut Alam Sutera'], ['gerimis', 'Gerimis'], ['hujan', 'Hujan'], ['badai', 'Badai']];
  const CU_NAME = ['Cerah', 'Gerimis', 'Hujan', 'Badai'];
  let wxSub = null;
  o.onSens(sens);
  let again = false;
  try { again = sessionStorage.getItem('royale.again') === '1'; sessionStorage.removeItem('royale.again'); } catch (e) { /* abaikan */ }

  const NAV = [['', 'home', 'Lobi'], ['misi', 'misi', 'Misi'], ['toko', 'toko', 'Toko'], ['koleksi', 'koleksi', 'Koleksi'], ['regu', 'regu', 'Regu'], ['setelan', 'setelan', 'Pengaturan']];
  const TITLE = { misi: 'Misi', toko: 'Toko', koleksi: 'Koleksi', regu: 'Regu', setelan: 'Pengaturan' };
  menu.className = 'lb' + (again ? ' lb-again' : '');
  menu.innerHTML = `
    <div class="lb-shade" aria-hidden="true"></div>
    <header class="lb-top">
      <div class="lb-brand"><b>Sutera Royale</b><span data-brandsub>Alam Sutera · mode regu</span></div>
      <div class="lb-top-r">
        <button class="lb-chip lb-coins" type="button" data-go="toko" title="Koin Sutera · dipakai di Toko">${coin}<b data-coins>${fmt(profile.coins)}</b><span>Koin Sutera</span></button>
        <button class="lb-chip lb-name" type="button" data-act="rename" title="Ganti nama">${ic('user')}<b data-name>${esc(profile.name)}</b>${ic('pencil', 'lb-i-s')}</button>
        <button class="lb-chip lb-ico" type="button" data-go="setelan" aria-label="Pengaturan">${ic('setelan')}</button>
      </div>
    </header>
    <nav class="lb-nav" aria-label="Menu lobi">
      ${NAV.map(([id, icn, label]) => `<button type="button" data-go="${id}" title="${label}"${id === '' ? ' aria-current="page"' : ''}>${ic(icn)}<span>${label}</span><i class="lb-dot" data-dot="${id}" hidden></i></button>`).join('')}
    </nav>
    <div class="lb-tags" data-tags aria-hidden="true">${[0, 1, 2, 3].map((i) => `<div class="lb-nt${i === 0 ? ' me' : ''}"><span><i>${i + 1}</i><b></b></span></div>`).join('')}</div>
    <aside class="lb-mini" data-mini></aside>
    <div class="lb-squad" data-squad></div>
    <div class="lb-go">
      <button type="button" class="lb-mode" data-act="mode" aria-haspopup="dialog" title="Pilih mode"><span>Mode</span><b data-modeb>Solo</b><em data-modee>26 regu · 100 petarung</em></button>
      <div class="lb-diff" data-level="${diff}">
        <div class="lb-diff-h"><span>Kesulitan bot</span><p data-diffnote></p></div>
        <div class="lb-seg" role="radiogroup" aria-label="Tingkat kesulitan bot">
          ${Object.keys(DIFF).map((k) => `<button type="button" role="radio" data-diff="${k}" aria-checked="${k === diff}">${esc(DIFF[k].label)}</button>`).join('')}
        </div>
      </div>
      <button class="lb-start" type="button" id="playBtn">${ic('play')}<b>Mulai</b><span data-startsub>Terjun sendirian</span></button>
    </div>
    <section class="lb-panel" data-panel aria-hidden="true">
      <header><h2 data-ptitle></h2><button class="lb-chip lb-ico" type="button" data-go="" aria-label="Tutup panel">${ic('x')}</button></header>
      <div class="lb-body" data-pbody></div>
    </section>
    <div class="lb-modal" data-modal hidden></div>
    <div class="lb-toast" data-toast aria-live="polite"></div>`;
  const $ = (sel) => menu.querySelector(sel), $$ = (sel) => [...menu.querySelectorAll(sel)];
  const elPanel = $('[data-panel]'), elBody = $('[data-pbody]'), elModal = $('[data-modal]'), elToast = $('[data-toast]');

  // ---------- potongan tampilan ----------
  const rar = (s) => RARITY[s.rarity] || RARITY.biasa;
  function questRow(q, compact) {
    const pct = Math.round(100 * q.p / Math.max(1, q.n)), state = q.claimed ? 'claimed' : q.complete ? 'done' : '';
    if (compact) return `<div class="lb-q lb-q-c ${state}"><span class="lb-q-i">${ic(q.icon)}</span><div class="lb-q-m"><p>${esc(q.text)}</p><div class="lb-bar"><i style="transform:scaleX(${pct / 100})"></i></div></div><span class="lb-q-r">${q.claimed ? ic('check') : coin + fmt(q.reward)}</span></div>`;
    return `<div class="lb-q ${state}">
      <span class="lb-q-i">${ic(q.icon)}</span>
      <div class="lb-q-m"><p>${esc(q.text)}</p><div class="lb-bar"><i style="transform:scaleX(${pct / 100})"></i></div><small>${esc(fmtProgress(q))}</small></div>
      <div class="lb-q-a"><span class="lb-q-r">${coin}<b>${fmt(q.reward)}</b></span>
        ${q.claimed ? `<span class="lb-tag ok">${ic('check')}Diklaim</span>` : q.complete ? `<button type="button" class="lb-btn gold" data-claim="${q.scope}:${q.index}">Klaim</button>` : `<span class="lb-tag">${pct}%</span>`}
      </div></div>`;
  }
  function thumb(s) { return `<div class="lb-thumb r-${s.rarity}" data-thumb="${s.id}" style="--rc:${rar(s).color}"><span class="lb-ph">${ic(s.id.startsWith('gun_') ? 'gun' : 'koleksi')}</span></div>`; }
  const FEAT_IC = { anim: 'anim', sound: 'sound', kill: 'spark', tracer: 'tracer', muzzle: 'burst', glow: 'aura', aura: 'aura', model: 'user', spring: 'anim', mech: 'anim', set: 'crown' };
  function fillThumbs(root) {
    for (const el of root.querySelectorAll('[data-thumb]')) {
      const id = el.dataset.thumb;
      Promise.resolve().then(() => skinThumb(id, 256)).then((url) => { if (url && el.isConnected) { const im = new Image(); im.alt = ''; im.src = url; im.onload = () => { el.appendChild(im); el.classList.add('has'); };
        im.onerror = () => { if (im.dataset.fb) return; im.dataset.fb = '1'; skinThumb(id, 256, true).then((u2) => { if (u2) im.src = u2; }); }; } }).catch(() => { /* placeholder tetap */ });
    }
  }
  function skinCard(s, mode) { // mode: 'shop' | 'own'
    const slot = s.id.startsWith('gun_') ? 'weapon' : 'character', has = owns(s.id), on = profile.equipped[slot] === s.id, r = rar(s);
    const state = on ? `<span class="lb-tag ok">${ic('check')}Dipakai</span>` : has ? '<span class="lb-tag">Dimiliki</span>' : `<span class="lb-price${profile.coins < s.price ? ' no' : ''}">${coin}<b>${fmt(s.price)}</b></span>`;
    const ft = skinFeatures(s).filter(([k]) => k === 'sound' || k === 'anim' || k === 'aura' || k === 'kill').map(([k, t]) => `<i title="${esc(t)}">${ic(FEAT_IC[k], 'lb-i-s')}</i>`).join('');
    return `<button type="button" class="lb-card r-${s.rarity}${selSkin === s.id ? ' sel' : ''}${has ? '' : ' locked'}" data-skin="${s.id}" style="--rc:${r.color}" aria-pressed="${selSkin === s.id}">
      ${thumb(s)}${ft ? `<span class="lb-feat">${ft}</span>` : ''}<span class="lb-rar">${esc(r.label)}</span><b>${esc(s.name)}</b>${mode === 'own' && !on ? '<span class="lb-tag">Dimiliki</span>' : state}</button>`;
  }
  // pratinjau senjata di etalase: jenis senjata yang sedang diperagakan (bisa diganti di kartu detail)
  const SHOW_KINDS = ['ar', 'smg', 'pistol', 'shotgun', 'sniper', 'lmg', 'dmr', 'burst', 'pdw', 'revolver', 'dbs'];
  let showKind = 'ar', killN = 0;
  function skinDetail(id) {
    const s = skinById(id);
    if (!s) return '';
    const slot = id.startsWith('gun_') ? 'weapon' : 'character', has = owns(id), on = profile.equipped[slot] === id, r = rar(s), lack = s.price - profile.coins, cl = collectionOf(s);
    const act = on ? `<span class="lb-tag ok big">${ic('check')}Sedang dipakai</span>` : has ? `<button type="button" class="lb-btn gold" data-equip="${id}">Pakai</button>`
      : lack > 0 ? `<button type="button" class="lb-btn" disabled>${ic('lock')}Kurang ${fmt(lack)} koin</button>` : `<button type="button" class="lb-btn gold" data-buy="${id}">${coin}Beli · ${fmt(s.price)}</button>`;
    const feats = skinFeatures(s).map(([k, t]) => `<span class="lb-chipf">${ic(FEAT_IC[k], 'lb-i-s')}${esc(t)}</span>`).join('');
    const gun = slot === 'weapon', th = s.th || {};
    const tools = gun ? `<div class="lb-pv">
        <div class="lb-kinds" role="group" aria-label="Peragakan di senjata">${SHOW_KINDS.map((k) => `<button type="button" data-kind="${k}" aria-pressed="${k === showKind}">${esc(WEAPONS[k].short)}</button>`).join('')}</div>
        <div class="lb-pv-a"><button type="button" class="lb-btn ghost" data-hear="${id}">${ic('sound', 'lb-i-s')}${th.voice ? 'Dengar tembakan' : 'Tembakan pabrik'}</button>
        ${th.fx && o.sfx && o.sfx.has(th.fx) ? '' : th.killAnim ? `<button type="button" class="lb-btn ghost" data-killfx="${id}">${ic('spark', 'lb-i-s')}Animasi kill</button>` : ''}</div>
        ${th.fx && o.sfx && o.sfx.has(th.fx) && o.sfx.level > 0 ? `<div class="lb-fxd" role="group" aria-label="Lihat efek"><span>Lihat efek</span>${[['fire', 'Tembak'], ['reload', 'Isi ulang'], ['kill', 'Kill'], ['finisher', 'Finisher']].map(([k, t]) => `<button type="button" class="lb-btn ghost" data-fxdemo="${k}">${t}</button>`).join('')}</div>` : ''}</div>` : '';
    return `<div class="lb-detail r-${s.rarity}" style="--rc:${r.color}"><div class="lb-detail-m"><span class="lb-rar">${esc(r.label)} · ${gun ? 'Skin senjata' : 'Skin karakter'} · ${esc(cl.name)}</span><h3>${esc(s.name)}</h3><p>${esc(s.desc || '')}</p>
      ${feats ? `<div class="lb-feats">${feats}</div>` : ''}${!has && lack > 0 && !gun ? '<p class="lb-hint">Selesaikan misi untuk mengumpulkan Koin Sutera.</p>' : ''}${tools}</div><div class="lb-detail-a">${act}</div></div>`;
  }
  // daftar skin per koleksi bertema (kepala bagian: nama koleksi, keterangan, jumlah dimiliki)
  function byCollection(list, mode) {
    return COLLECTIONS.map((c) => {
      const L = list.filter((s) => s.col === c.id);
      if (!L.length) return '';
      const n = L.filter((s) => owns(s.id)).length;
      return `<div class="lb-col"><div class="lb-col-h"><h4>${esc(c.name)}</h4><span>${esc(c.desc)}</span><em>${n}/${L.length}</em></div><div class="lb-grid">${L.map((s) => skinCard(s, mode)).join('')}</div></div>`;
    }).join('');
  }

  // ---------- bundel (tab ketiga toko): set skin senjata + karakter; harga = jumlah barang yang belum dimiliki ----------
  const setRar = (b) => { const a = skinById(b.gun), c = skinById(b.char); return rar(a).rank >= rar(c).rank ? a : c; };
  const setOn = (b) => profile.equipped.weapon === b.gun && profile.equipped.character === b.char;
  function setCard(b) {
    const price = bundlePrice(b), top = setRar(b), r = rar(top);
    const state = setOn(b) ? `<span class="lb-tag ok">${ic('check')}Dipakai</span>` : !price ? '<span class="lb-tag">Dimiliki</span>' : `<span class="lb-price${profile.coins < price ? ' no' : ''}">${coin}<b>${fmt(price)}</b></span>`;
    return `<button type="button" class="lb-card r-${top.rarity}${selSet === b.id ? ' sel' : ''}${price ? ' locked' : ''}" data-set="${b.id}" style="--rc:${r.color}" aria-pressed="${selSet === b.id}">
      <span class="lb-bd-th">${thumb(skinById(b.gun))}${thumb(skinById(b.char))}</span><span class="lb-rar">Bundel</span><b>${esc(b.name)}</b>${state}</button>`;
  }
  function setDetail(id) {
    const b = bundleById(id);
    if (!b) return '';
    const gs = skinById(b.gun), cs = skinById(b.char), price = bundlePrice(b), lack = price - profile.coins, top = setRar(b), r = rar(top);
    const row = (s, slot) => `<div class="lb-bd-i" style="--rc:${rar(s).color}">${thumb(s)}<div><span class="lb-rar">${esc(rar(s).label)} · ${slot === 'weapon' ? 'Senjata' : 'Karakter'}</span><b>${esc(s.name)}</b></div>${profile.equipped[slot] === s.id ? `<span class="lb-tag ok">${ic('check')}Dipakai</span>` : owns(s.id) ? '<span class="lb-tag">Dimiliki</span>' : `<span class="lb-price">${coin}<b>${fmt(s.price)}</b></span>`}</div>`;
    const act = setOn(b) ? `<span class="lb-tag ok big">${ic('check')}Sedang dipakai</span>` : !price ? `<button type="button" class="lb-btn gold" data-equipset="${b.id}">Pakai keduanya</button>`
      : lack > 0 ? `<button type="button" class="lb-btn" disabled>${ic('lock')}Kurang ${fmt(lack)} koin</button>` : `<button type="button" class="lb-btn gold" data-buyset="${b.id}">${coin}Beli bundel · ${fmt(price)}</button>`;
    return `<div class="lb-detail r-${top.rarity}" style="--rc:${r.color}"><div class="lb-detail-m"><span class="lb-rar">Bundel · ${esc(collectionOf(gs).name)}</span><h3>${esc(b.name)}</h3>
      <p>Skin senjata dan skin karakter yang serasi. Harga bundel = jumlah harga barang yang belum kamu miliki.${gs.th.fx && !gs.th.fx.lite ? ' Pakai keduanya: finisher kill naik satu tingkat.' : ''}</p>
      <div class="lb-bd-l">${row(gs, 'weapon')}${row(cs, 'character')}</div></div><div class="lb-detail-a">${act}</div></div>`;
  }

  // ---------- panel ----------
  const P = {
    misi() {
      const q = questState();
      return `<div class="lb-sum"><div>${coin}<p><b>${fmt(q.claimable)}</b> koin siap diklaim</p></div><button type="button" class="lb-btn gold" data-act="claimall"${q.claimable ? '' : ' disabled'}>Klaim semua</button></div>
        <div class="lb-sec"><h3>Harian</h3><span>${ic('clock', 'lb-i-s')}berganti dalam ${fmtLeft(q.dailyMs)}</span>
          <button type="button" class="lb-btn ghost" data-act="reroll"${q.canReroll ? '' : ' disabled'} title="Ganti misi harian yang belum diklaim. Sekali sehari.">${ic('refresh', 'lb-i-s')}Acak ulang · ${q.rerollLeft}</button></div>
        <div class="lb-qs">${q.daily.map((x) => questRow(x)).join('')}</div>
        <div class="lb-sec"><h3>Mingguan</h3><span>${ic('clock', 'lb-i-s')}berganti dalam ${fmtLeft(q.weeklyMs)}</span></div>
        <div class="lb-qs">${q.weekly.map((x) => questRow(x)).join('')}</div>
        <p class="lb-foot">Kemajuan misi dihitung di akhir tiap pertandingan. Untuk saat ini Koin Sutera hanya didapat dari misi.</p>`;
    },
    toko() {
      const sets = bundles();
      if (shopTab === 'set' && !sets.length) shopTab = 'char';
      const tabs = `<div class="lb-tabs" role="tablist"><button type="button" role="tab" data-tab="char" aria-selected="${shopTab === 'char'}">${ic('koleksi', 'lb-i-s')}Karakter · ${CHAR_SKINS.length}</button><button type="button" role="tab" data-tab="gun" aria-selected="${shopTab === 'gun'}">${ic('gun', 'lb-i-s')}Senjata · ${GUN_SKINS.length}</button>${sets.length ? `<button type="button" role="tab" data-tab="set" aria-selected="${shopTab === 'set'}">${ic('crown', 'lb-i-s')}Bundel · ${sets.length}</button>` : ''}</div>`;
      if (shopTab === 'set') {
        if (!sets.some((b) => b.id === selSet)) selSet = (sets.find((b) => bundlePrice(b) > 0) || sets[0]).id;
        return `${tabs}<p class="lb-foot">Satu skin senjata + satu skin karakter yang serasi. Barang yang sudah kamu miliki tidak dibayar lagi.</p>
          <div class="lb-grid">${sets.map(setCard).join('')}</div>${setDetail(selSet)}`;
      }
      const list = shopTab === 'gun' ? GUN_SKINS : CHAR_SKINS;
      if (!list.some((s) => s.id === selSkin)) selSkin = (list.find((s) => !owns(s.id) && s.rarity === 'legendaris') || list.find((s) => !owns(s.id)) || list[0]).id;
      return `${tabs}
        <p class="lb-foot">${shopTab === 'gun' ? 'Skin senjata berlaku untuk semua senjatamu. Epik & legendaris: animasi, suara tembakan sendiri, pelacak berwarna, dan efek kill.' : 'Skin karakter dipakai di lobi dan pertandingan. Kostum bermodel punya bentuk sendiri; sebagian dengan kain dan rumbai yang bergerak.'}</p>
        ${byCollection(list, 'shop')}
        ${skinDetail(selSkin)}`;
    },
    koleksi() {
      const mine = (L) => L.filter((s) => owns(s.id));
      const all = [...mine(CHAR_SKINS), ...mine(GUN_SKINS)];
      if (!all.some((s) => s.id === selSkin)) selSkin = profile.equipped.character;
      const total = CHAR_SKINS.length + GUN_SKINS.length;
      return `<div class="lb-sum"><div>${ic('koleksi')}<p><b>${all.length}</b> dari ${total} skin dimiliki</p></div><button type="button" class="lb-btn ghost" data-go="toko">Buka toko</button></div>
        <div class="lb-sec"><h3>Karakter</h3><span>dipakai kamu di lobi & pertandingan</span></div>
        <div class="lb-grid">${mine(CHAR_SKINS).map((s) => skinCard(s, 'own')).join('')}</div>
        <div class="lb-sec"><h3>Senjata</h3><span>berlaku untuk semua senjatamu</span></div>
        <div class="lb-grid">${mine(GUN_SKINS).map((s) => skinCard(s, 'own')).join('')}</div>
        ${skinDetail(selSkin)}`;
    },
    regu() {
      const sq = ensureSquad(), mine = CHAR_SKINS.filter((s) => owns(s.id));
      const row = (i, name, skinId, bot) => {
        const s = skinById(skinId) || CHAR_SKINS[0];
        return `<div class="lb-mate" data-mate="${i}" style="--rc:${rar(s).color}">
          <span class="lb-ava">${i + 1}</span>
          <div class="lb-mate-m"><label>${bot ? 'Rekan bot' : 'Kamu'}<input type="text" maxlength="14" value="${esc(name)}" data-mname="${i}" aria-label="Nama anggota ${i + 1}" spellcheck="false" autocomplete="off"></label></div>
          <div class="lb-mate-s"><span>Skin</span>${bot ? `<select data-mskin="${i}" aria-label="Skin anggota ${i + 1}">${mine.map((k) => `<option value="${k.id}"${k.id === skinId ? ' selected' : ''}>${esc(k.name)}</option>`).join('')}</select>` : `<button type="button" class="lb-btn ghost" data-go="koleksi">${esc(s.name)}</button>`}</div>
          <button type="button" class="lb-chip lb-ico" data-look="${i}" aria-label="Lihat anggota ${i + 1}">${ic('eye')}</button></div>`;
      };
      const on = partySlots();
      const add = (i) => `<div class="lb-mate lb-mate-add"><span class="lb-ava">+</span><div class="lb-mate-m"><label>Slot ${i + 1} kosong</label></div><button type="button" class="lb-btn ghost" data-add="${i}">Tambah anggota</button></div>`;
      return `<p class="lb-lead">Kamu mulai sendirian. Isi slot kosong dengan rekan bot: mereka mengikutimu, ikut menembak, dan bisa menghidupkanmu kembali. Beri mereka nama dan pilihkan skin yang sudah kamu miliki.</p>
        <div class="lb-mates">${row(0, profile.name, profile.equipped.character, false)}${sq.map((m, i) => (on[i] ? row(i + 1, m.name, m.skin, true) : add(i + 1))).join('')}</div>
        <p class="lb-foot">Skin rekan diambil dari koleksimu. Skin baru bisa dibeli di Toko.</p>
        <div class="lb-sec"><h3>Karier</h3><span>tersimpan di peramban ini</span></div>
        <div class="lb-career">${career().map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
    },
    setelan() {
      const cu = CU ? CU.get() : 'cerah';
      const wx = CU ? `<div class="lb-set lb-set-wx"><div class="lb-set-l">${ic('spark')}<span><b>Cuaca laga</b><small>Hanya Battle Royale. Selain Cerah: hujan turun, air kanal naik sehingga tanah rendah tergenang, dan Posko Tanggap muncul dari laporan warga (disamarkan). Ikut Alam Sutera = cuaca sekarang dari BMKG bila tersedia. <span data-wxnote>${cu === 'cerah' ? '' : esc(wxNow())}</span></small></span></div><div class="lb-seg lb-seg-wx" role="radiogroup" aria-label="Cuaca laga">${CU_OPTS.map(([v, t]) => `<button type="button" role="radio" data-cuaca="${v}" aria-checked="${cu === v}">${t}</button>`).join('')}</div></div>
        ` : '';
      return `${wx}<div class="lb-set"><label for="lbSens">${ic('mouse')}<span><b>Sensitivitas mouse</b><small>Seberapa cepat bidikan mengikuti gerakan mouse.</small></span></label><div class="lb-range"><input id="lbSens" type="range" min="0.3" max="2.5" step="0.1" value="${sens}" data-sens><output data-sensval>${sens.toFixed(1)}</output></div></div>
        <div class="lb-set"><div class="lb-set-l">${ic('eye')}<span><b>Grafik</b><small>Kualitas menyesuaikan sendiri supaya gerakan tetap mulus. <kbd>F3</kbd> menampilkan FPS, <kbd>F4</kbd> memilih kualitas secara manual.</small></span></div></div>
        <div class="lb-set"><div class="lb-set-l">${ic('eye')}<span><b>Cache grafis di awal</b><small>Semua skin senjata &amp; karakter disiapkan di latar begitu lobi terbuka, supaya toko dan pertandingan tidak tersendat saat skin pertama kali tampil. <span data-warmst>${warmText()}</span></small></span></div><button type="button" class="lb-btn ${warmOn() ? 'gold' : 'ghost'}" data-act="warm" aria-pressed="${warmOn()}">${warmOn() ? 'Aktif' : 'Nonaktif'}</button></div>
        ${o.sfx ? `<div class="lb-set"><div class="lb-set-l">${ic('spark')}<span><b>Efek skin</b><small>Efek berbentuk skin senjata: bulu saat menembak &amp; isi ulang, kipas di senjata dan finisher saat kill. Ringkas = jumlahnya setengah.</small></span></div><div class="lb-seg lb-seg-s" role="radiogroup" aria-label="Efek skin">${[[2, 'Penuh'], [1, 'Ringkas'], [0, 'Mati']].map(([v, t]) => `<button type="button" role="radio" data-skinfx="${v}" aria-checked="${o.sfx.level === v}">${t}</button>`).join('')}</div></div>` : ''}
        <div class="lb-sec"><h3>Kontrol</h3></div>
        <ul class="lb-keys">
          <li><span>Gerak</span><p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> jalan · <kbd>Shift</kbd> lari · <kbd>Spasi</kbd> lompat · <kbd>C</kbd> jongkok · <kbd>Z</kbd> tiarap</p></li>
          <li><span>Tembak</span><p><kbd>Klik kiri</kbd> tembak (tangan kosong: tinju) · <kbd>Klik kanan</kbd> bidik · <kbd>R</kbd> isi ulang</p></li>
          <li><span>Senjata</span><p><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> atau gulir · <kbd>G</kbd> pegang / simpan granat · <kbd>Klik kiri</kbd> lempar (tahan = lebih jauh; sumbu 5 dtk jalan sejak ditekan) · <kbd>Klik kanan</kbd> batal · <kbd>T</kbd> ganti granat</p></li>
          <li><span>Obat</span><p><kbd>4</kbd> perban (sampai 75 HP) · <kbd>5</kbd> P3K · <kbd>6</kbd> minuman energi (darah naik pelan-pelan sampai 100)</p></li>
          <li><span>Aksi</span><p><kbd>F</kbd> ambil / naik kendaraan / terjun / buka payung · tahan <kbd>F</kbd> pulihkan rekan yang tumbang · <kbd>Tab</kbd> tas · <kbd>V</kbd> kamera 1/3 · <kbd>M</kbd> peta · <kbd>Esc</kbd> jeda / tutup tas &amp; peta</p></li>
          <li><span>Terjun</span><p><kbd>W</kbd> + kamera datar melayang jauh · <kbd>W</kbd> + kamera menunduk menukik · <kbd>A</kbd><kbd>D</kbd> geser · <kbd>S</kbd> mengerem (payung: turun lebih pelan)</p></li>
          <li><span>Tas</span><p><kbd>Tab</kbd> buka · klik barang untuk mengambil · <kbd>Klik kanan</kbd> barang di inventaris untuk membuang (senjata, peluru, obat, granat, jeriken, rompi, helm, tas) · tas lv.1–3 menambah kapasitas</p></li>
          <li><span>Aksesori</span><p>Magasin panjang (+50 % isi magasin) dan Scope 2× / 4× / 8× langsung terpasang ke senjata yang cocok saat diambil (kalau belum ada, disimpan di tas) · seret dari tas ke senjata untuk memasang · seret aksesori ke senjata lain untuk memindahkan · <kbd>Klik kanan</kbd> aksesori di kartu senjata untuk melepas · Scope 8×: gulir mouse saat membidik untuk mengatur perbesaran 4×–8×</p></li>
          <li><span>Kendaraan</span><p><kbd>W</kbd><kbd>S</kbd> gas/rem · <kbd>A</kbd><kbd>D</kbd> setir · <kbd>Spasi</kbd> rem tangan · <kbd>Shift</kbd> boost (bensin lebih boros) · <kbd>B</kbd> isi bensin dari jeriken (saat berhenti) · <kbd>H</kbd> klakson · <kbd>F</kbd> turun · <kbd>Ctrl</kbd>+<kbd>1</kbd>–<kbd>4</kbd> pindah kursi</p></li>
          <li><span>Jeriken</span><p>Di tanah meledak setelah kena 3 peluru, atau langsung bila terkena ledakan granat / kendaraan</p></li>
        </ul>
        <div class="lb-set-row"><a class="lb-btn ghost" href="index.html">${ic('map', 'lb-i-s')}Peta digital twin</a><button type="button" class="lb-btn ghost danger" data-act="reset">Atur ulang profil</button></div>`;
    },
  };

  // ---------- gambar ulang ----------
  function drawMini() {
    const q = questState();
    $('[data-mini]').innerHTML = `<button type="button" class="lb-mini-h" data-go="misi"><b>Misi harian</b><span>${ic('clock', 'lb-i-s')}${fmtLeft(q.dailyMs)}</span></button>
      ${q.daily.map((x) => questRow(x, true)).join('')}
      <button type="button" class="lb-mini-f" data-go="misi">${q.claimable ? `${coin}<b>${fmt(q.claimable)}</b> koin siap diklaim` : 'Lihat semua misi'}<span aria-hidden="true">›</span></button>`;
    for (const d of $$('[data-dot]')) d.hidden = !(d.dataset.dot === 'misi' && q.claimable > 0);
  }
  const tagEls = $$('.lb-nt'), tagXY = [0, 0], tagLast = [0, 0, 0, 0, 0, 0, 0, 0];
  function drawSquad() {
    const sq = ensureSquad(), me = skinById(profile.equipped.character) || CHAR_SKINS[0];
    const on = partySlots(), n = 1 + on.filter(Boolean).length;
    tagEls.forEach((el, i) => { el.querySelector('b').textContent = i === 0 ? profile.name : sq[i - 1].name; el.hidden = i > 0 && !on[i - 1]; });
    // kartu anggota; rekan bot bisa dikeluarkan (×); slot kosong = tombol + (tambah bot / pemain online)
    const card = (i, name, s, bot) => `<span class="lb-mw"><button type="button" class="lb-m" data-look="${i}" style="--rc:${rar(s).color}"><span class="lb-ava">${i + 1}</span><span class="lb-m-t"><b>${esc(name)}</b><small>${esc(s.name)}</small></span><em>${bot ? 'Bot' : 'Kamu'}</em></button>${bot ? `<button type="button" class="lb-m-x" data-kick="${i}" aria-label="Keluarkan ${esc(name)} dari regu" title="Keluarkan dari regu">×</button>` : ''}</span>`;
    const empty = (i) => `<span class="lb-mw"><button type="button" class="lb-m lb-m-add" data-add="${i}" aria-label="Tambah anggota regu di slot ${i + 1}"><span class="lb-ava">+</span><span class="lb-m-t"><b>Tambah</b><small>Bot / online</small></span></button></span>`;
    $('[data-squad]').innerHTML = card(0, profile.name, me, false) + sq.map((m, i) => (on[i] ? card(i + 1, m.name, skinById(m.skin) || CHAR_SKINS[0], true) : empty(i + 1))).join('');
    const mi = o.modeInfo ? o.modeInfo(mode, n) : null; // mode arena: nama, keterangan, teks tombol; BR (null) = teks lama
    $('[data-modeb]').textContent = mi ? mi.name : n === 1 ? 'Solo' : 'Regu · ' + n + ' orang';
    $('[data-modee]').textContent = mi ? mi.sub : (n === 4 ? 25 : 26) + ' regu · 100 petarung';
    $('[data-brandsub]').textContent = 'Alam Sutera · ' + (mi ? mi.name : n === 1 ? 'mode solo' : 'mode regu');
    $('[data-startsub]').textContent = mi ? mi.start : n === 1 ? 'Terjun sendirian' : 'Terjun bersama regu';
    $('.lb-mode').dataset.mode = mode;
    drawWx();
  }
  // kartu cuaca di atas chip mode: hanya bila cuaca ≠ cerah dan mode Battle Royale (selain itu elemennya tidak ada)
  function wxNow() {
    const st = CU.live().state, c = st.cuaca, k = st.kejadian;
    const hm = /T(\d\d):(\d\d)/.exec(c.berlaku || '');
    return 'Alam Sutera sekarang: ' + (c.desc || CU_NAME[c.intensitas] || 'Cerah') + (c.sumber === 'bmkg' ? ' (BMKG' + (hm ? ' ' + hm[1] + '.' + hm[2] : '') + ')' : ' · data cadangan')
      + ' · ' + k.total + (k.sumber === 'townshipdb' ? ' laporan terbuka' : ' laporan contoh');
  }
  function drawWx() {
    if (!CU) return;
    const cu = CU.get();
    let el = $('[data-wx]');
    if (cu === 'cerah' || mode !== 'br') { if (el) el.remove(); return; }
    const L = CU.live();
    if (!wxSub) wxSub = L.on(() => { if (!lobbyAlive) return; drawWx(); const n = $('[data-wxnote]'); if (n && CU.get() !== 'cerah') n.textContent = wxNow(); });
    if (!el) { el = document.createElement('div'); el.className = 'lb-wx'; el.dataset.wx = ''; const g = $('.lb-go'); g.insertBefore(el, g.firstChild); }
    const name = cu === 'live' ? 'Ikut Alam Sutera · ' + (CU_NAME[L.state.cuaca.intensitas] || 'Cerah') : CU_OPTS.find((x) => x[0] === cu)[1];
    el.innerHTML = `<span>Cuaca laga</span><b>${esc(name)}</b><em>${esc(wxNow())}</em>`;
  }
  function drawDiff() {
    for (const b of $$('[data-diff]')) b.setAttribute('aria-checked', String(b.dataset.diff === diff));
    $('.lb-diff').dataset.level = diff;
    $('[data-diffnote]').textContent = DIFF[diff].note;
  }
  function drawPanel() {
    if (!panel) return;
    const top = elBody.scrollTop;
    $('[data-ptitle]').textContent = TITLE[panel];
    elBody.innerHTML = P[panel]();
    elBody.scrollTop = top;
    fillThumbs(elBody);
  }
  function setCoins() {
    $('[data-name]').textContent = profile.name;
    if (profile.coins === shownCoins) { $('[data-coins]').textContent = fmt(shownCoins); return; }
    const from = shownCoins, to = profile.coins, t0 = performance.now(), el = $('[data-coins]'), id = ++coinAnim;
    shownCoins = to;
    el.parentElement.classList.remove('bump'); void el.offsetWidth; el.parentElement.classList.add('bump');
    const step = (t) => { if (id !== coinAnim) return; const k = clamp((t - t0) / 700, 0, 1), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function refresh() { drawMini(); drawSquad(); drawPanel(); setCoins(); }
  // ---------- cache grafis di awal (pengaturan; bawaan aktif) ----------
  const warmOn = () => profile.warm !== false;
  const warmText = () => (warmState.finished ? 'Status: siap.' : warmState.running ? `Status: menyiapkan ${warmState.done}/${warmState.total}…` : warmOn() ? 'Status: menunggu.' : 'Status: mati (skin disiapkan saat diklik).');
  let warmEl = null, lobbyAlive = true;
  function startWarm() {
    if (warmState.running || warmState.finished) return;
    if (!warmEl) {
      warmEl = document.createElement('div');
      warmEl.style.cssText = 'position:absolute;left:50%;bottom:1.1em;transform:translateX(-50%);z-index:5;pointer-events:none;padding:.4em .9em;border-radius:99px;background:rgba(18,16,34,.72);color:#e9e6f5;font-size:.82em;white-space:nowrap;transition:opacity .4s';
      menu.appendChild(warmEl);
    }
    warmEl.style.opacity = '1';
    warmSkinCache({
      camera, scene: o.scene, roots: () => stage.gunRoots(), alive: () => lobbyAlive && warmOn(),
      onProgress: (n, total) => { warmEl.textContent = `Menyiapkan cache grafis ${n}/${total}`; const st = $('[data-warmst]'); if (st) st.textContent = warmText(); },
    }).then((ok) => { if (warmEl) { warmEl.textContent = ok ? 'Cache grafis siap' : 'Cache grafis dihentikan'; setTimeout(() => { if (warmEl) warmEl.style.opacity = '0'; }, 1200); } const st = $('[data-warmst]'); if (st) st.textContent = warmText(); });
  }
  if (warmOn()) setTimeout(() => { if (lobbyAlive) startWarm(); }, 1500); // setelah lobi tampil & tenang
  function toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'lb-t ' + kind;
    el.innerHTML = msg;
    elToast.appendChild(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3100);
  }
  function go(id) {
    if (id && !P[id]) return;
    drawMini();
    const was = panel;
    panel = id;
    for (const b of $$('.lb-nav [data-go]')) { if (b.dataset.go === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    menu.classList.toggle('lb-open', !!id);
    elPanel.setAttribute('aria-hidden', String(!id));
    if (was === 'toko' || was === 'koleksi') { stage.build(0); stage.gunPreview(profile.equipped.weapon); stage.gunHide(); stage.stopSpin(); } // pratinjau dibatalkan
    if (id === 'toko') { shopTab = 'char'; selSkin = ''; }
    if (id === 'koleksi') selSkin = profile.equipped.character;
    stage.setOffset(id ? 0.2 : 0);
    lookI = -1;
    stage.aim(id === 'toko' || id === 'koleksi' ? 'member' : 'squad', 0);
    if (id) { elBody.scrollTop = 0; drawPanel(); preview(); }
    if (id) elPanel.querySelector('header button').focus({ preventScroll: true });
  }
  // skin yang dipilih di toko/koleksi langsung tampak 3D (tanpa disimpan): karakter berputar di meja putar; senjata di
  // etalase melayang (berputar) + di tangan regu
  let killT = 0;
  function preview() {
    if (panel !== 'toko' && panel !== 'koleksi') return;
    if (panel === 'toko' && shopTab === 'set') { // bundel: anggota 0 memakai skin karakter set, regu memegang senjata ber-skin set
      const b = bundleById(selSet);
      if (b) { clearTimeout(killT); stage.gunHide(); stage.preview(b.char); stage.gunPreview(b.gun); stage.aim('member', 0); }
      return;
    }
    const s = skinById(selSkin);
    if (!s) return;
    clearTimeout(killT);
    if (s.id.startsWith('gun_')) { stage.build(0); stage.gunPreview(s.id); stage.gunShow(s.id, showKind); stage.aim('show', 0); }
    else { stage.gunHide(); stage.preview(s.id); stage.gunPreview(profile.equipped.weapon); stage.aim('member', 0); }
  }
  function career() { // ringkasan karier dari profile.stats (diisi quests.applyMatch tiap akhir pertandingan)
    const st = profile.stats || {};
    return [['Pertandingan', fmt(st.matches || 0)], ['Menang', fmt(st.wins || 0)], ['Kill', fmt(st.kills || 0)], ['Peringkat terbaik', st.bestRank ? '#' + st.bestRank : '–'], ['Koin dari misi', fmt(st.earned || 0)]];
  }

  // ---------- dialog ----------
  let modalClose = null;
  function modal(html, onOpen) {
    elModal.innerHTML = `<div class="lb-dlg" role="dialog" aria-modal="true">${html}</div>`;
    elModal.hidden = false;
    const back = document.activeElement;
    modalClose = () => { elModal.hidden = true; elModal.innerHTML = ''; modalClose = null; if (back && back.isConnected) back.focus({ preventScroll: true }); };
    const f = elModal.querySelector('[autofocus], input, button');
    if (f) f.focus({ preventScroll: true });
    if (onOpen) onOpen(elModal.querySelector('.lb-dlg'));
  }
  function confirmBuy(id) {
    const s = skinById(id);
    if (!s || owns(id)) return;
    modal(`<h3>Beli skin ini?</h3><div class="lb-dlg-s" style="--rc:${rar(s).color}">${thumb(s)}<div><span class="lb-rar">${esc(rar(s).label)}</span><b>${esc(s.name)}</b><p>${coin}<b>${fmt(s.price)}</b> · sisa ${fmt(profile.coins - s.price)} koin</p></div></div>
      <div class="lb-dlg-a"><button type="button" class="lb-btn ghost" data-act="cancel">Batal</button><button type="button" class="lb-btn gold" data-act="dobuy" data-id="${id}" autofocus>Beli</button></div>`, (d) => fillThumbs(d));
  }
  function confirmBuySet(id) {
    const b = bundleById(id), price = b ? bundlePrice(b) : 0;
    if (!b || !price) return;
    const items = [b.gun, b.char].filter((x) => !owns(x)).map(skinById);
    modal(`<h3>Beli bundel ini?</h3><div class="lb-dlg-s" style="--rc:${rar(setRar(b)).color}"><span class="lb-bd-th">${items.map(thumb).join('')}</span><div><span class="lb-rar">Bundel · ${items.length} barang</span><b>${esc(b.name)}</b><p>${coin}<b>${fmt(price)}</b> · sisa ${fmt(profile.coins - price)} koin</p></div></div>
      <div class="lb-dlg-a"><button type="button" class="lb-btn ghost" data-act="cancel">Batal</button><button type="button" class="lb-btn gold" data-act="dobuyset" data-id="${b.id}" autofocus>Beli</button></div>`, (d) => fillThumbs(d));
  }
  function renameDlg() {
    modal(`<h3>Nama pemain</h3><input type="text" maxlength="14" value="${esc(profile.name)}" data-newname aria-label="Nama pemain" spellcheck="false" autocomplete="off" autofocus>
      <div class="lb-dlg-a"><button type="button" class="lb-btn ghost" data-act="cancel">Batal</button><button type="button" class="lb-btn gold" data-act="dorename">Simpan</button></div>`, (d) => d.querySelector('input').select());
  }

  // ---------- kejadian ----------
  function setDiff(k) {
    if (!DIFF[k]) return;
    diff = k;
    try { localStorage.setItem('royale.diff', k); } catch (e) { /* abaikan */ }
    o.onDiff(k);
    drawDiff();
  }
  menu.addEventListener('click', (e) => {
    const t = e.target.closest('button, a, [data-go]');
    if (!t || !menu.contains(t)) { if (e.target === elModal && modalClose) modalClose(); return; }
    const d = t.dataset;
    if (t.id === 'playBtn') { o.onStart(); return; }
    if (d.diff) { setDiff(d.diff); return; }
    if (d.cuaca && CU) { CU.set(d.cuaca); drawPanel(); drawWx(); return; }
    if (d.go !== undefined) { go(d.go === panel && d.go !== '' && t.closest('.lb-nav') ? '' : d.go); return; }
    if (d.tab) { shopTab = d.tab; selSkin = ''; drawPanel(); preview(); return; }
    if (d.skin) { selSkin = d.skin; killN = 0; drawPanel(); preview(); return; }
    if (d.set) { selSet = d.set; drawPanel(); preview(); return; }
    if (d.buyset) { confirmBuySet(d.buyset); return; }
    if (d.equipset) { // pakai skin senjata & karakter set sekaligus
      const b = bundleById(d.equipset);
      if (b && equip('weapon', b.gun) && equip('character', b.char)) {
        toast(`${ic('check')}<b>${esc(b.name)}</b> dipakai`);
        stage.build(0); stage.gunPreview(b.gun); stage.preview(b.char);
        const gs = skinById(b.gun); if (gs.th && gs.th.voice) { audio.unlockAudio(); audio.skinCue('equip', gs.th.voice); }
      }
      refresh(); return;
    }
    if (d.kind) { showKind = d.kind; for (const b of $$('[data-kind]')) b.setAttribute('aria-pressed', String(b.dataset.kind === showKind)); preview(); return; }
    if (d.hear) { const s = skinById(d.hear); audio.previewShot(showKind, s && s.th ? s.th.voice || null : null); return; }
    if (d.fxdemo) { // Skin v2: peragaan efek berbentuk; Kill & Finisher: hitungan beruntun naik tiap klik (1 → 5)
      audio.unlockAudio();
      if (d.fxdemo === 'kill' || d.fxdemo === 'finisher') killN = killN % 5 + 1;
      stage.fxDemo(d.fxdemo, killN || 1);
      return;
    }
    if (d.skinfx !== undefined) { if (o.sfx) o.sfx.setLevel(+d.skinfx); drawPanel(); return; }
    if (d.killfx) { // pratinjau animasi & denting kill: hitungan beruntun naik tiap klik (1 → 5); kamera tetap di etalase
      audio.unlockAudio();
      killN = killN % 5 + 1;
      stage.killPreview(d.killfx, killN);
      return;
    }
    if (d.claim) { const [scope, i] = d.claim.split(':'), got = claimQuest(scope, +i); if (got) toast(`${coin}<b>+${fmt(got)}</b> Koin Sutera`, 'gold'); refresh(); return; }
    if (d.buy) { confirmBuy(d.buy); return; }
    if (d.equip) {
      const s = skinById(d.equip), slot = d.equip.startsWith('gun_') ? 'weapon' : 'character';
      if (s && equip(slot, d.equip)) {
        toast(`${ic('check')}<b>${esc(s.name)}</b> dipakai`);
        stage.build(0); stage.gunPreview(profile.equipped.weapon);
        if (slot === 'character') stage.preview(s.id);
        if (s.th && s.th.voice) { audio.unlockAudio(); audio.skinCue('equip', s.th.voice); } // bunyi khas skin saat dipakai
      }
      refresh(); return;
    }
    if (d.add !== undefined) { // slot kosong: pilih pengisi (bot sekarang; pemain online belum ada servernya)
      const i = +d.add;
      modal(`<h3>Tambah anggota</h3><p>Pilih siapa yang mengisi slot ${i + 1} regumu.</p>
        <div class="lb-opts">
          <button type="button" class="lb-opt" data-act="addbot" data-id="${i}" autofocus><b>Rekan bot</b><small>Mengikutimu, ikut menembak, dan bisa menghidupkanmu kembali.</small></button>
          <button type="button" class="lb-opt" disabled><b>Pemain online</b><small>Belum tersedia — game ini belum punya server multipemain.</small></button>
        </div>
        <div class="lb-dlg-a"><button type="button" class="lb-btn ghost" data-act="cancel">Batal</button></div>`);
      return;
    }
    if (d.kick !== undefined) { const i = +d.kick; setParty(i - 1, false); lookI = -1; stage.build(i); stage.aim('squad'); refresh(); return; }
    if (d.look !== undefined) { const i = +d.look; lookI = lookI === i ? -1 : i; stage.aim(lookI < 0 ? 'squad' : 'member', i); return; } // klik lagi = kembali melihat seluruh regu
    if (d.act === 'warm') { profile.warm = !warmOn(); saveProfile(); if (warmOn()) startWarm(); drawPanel(); return; }
    switch (d.act) {
      case 'claimall': { const got = claimAll(); if (got) toast(`${coin}<b>+${fmt(got)}</b> Koin Sutera`, 'gold'); refresh(); break; }
      case 'reroll': modal(`<h3>Acak ulang misi harian?</h3><p>Misi harian yang belum diklaim diganti dan kemajuannya hilang. Hanya bisa sekali sehari.</p><div class="lb-dlg-a"><button type="button" class="lb-btn ghost" data-act="cancel">Batal</button><button type="button" class="lb-btn gold" data-act="doreroll" autofocus>Acak ulang</button></div>`); break;
      case 'doreroll': if (modalClose) modalClose(); if (rerollDaily()) toast(`${ic('refresh')}Misi harian diganti`); refresh(); break;
      case 'rename': renameDlg(); break;
      case 'dorename': { const v = elModal.querySelector('[data-newname]').value; if (setName(v)) { if (modalClose) modalClose(); refresh(); } break; }
      case 'dobuyset': { // koin dicek ≥ jumlah dulu, lalu satu buy() per barang yang belum dimiliki
        const b = bundleById(d.id), price = b ? bundlePrice(b) : 0;
        if (modalClose) modalClose();
        if (b && price && profile.coins >= price) { for (const x of [b.gun, b.char]) if (!owns(x)) buy(x, skinById(x).price); toast(`${ic('check')}<b>${esc(b.name)}</b> jadi milikmu`, 'gold'); selSet = b.id; }
        else toast('Koin belum cukup', 'warn');
        refresh(); break;
      }
      case 'dobuy': { const s = skinById(d.id); if (modalClose) modalClose(); if (s && buy(s.id, s.price)) { toast(`${ic('check')}<b>${esc(s.name)}</b> jadi milikmu`, 'gold'); selSkin = s.id; } else toast('Koin belum cukup', 'warn'); refresh(); break; }
      case 'reset': modal(`<h3>Atur ulang profil?</h3><p>Koin, skin yang dibeli, misi, dan nama regu dihapus dari peramban ini. Tidak bisa dibatalkan.</p><div class="lb-dlg-a"><button type="button" class="lb-btn ghost" data-act="cancel" autofocus>Batal</button><button type="button" class="lb-btn danger" data-act="doreset">Hapus</button></div>`); break;
      case 'doreset': try { localStorage.removeItem('royale.profile.v1'); } catch (er) { /* abaikan */ } location.reload(); break;
      case 'addbot': { const i = +d.id; if (modalClose) modalClose(); if (setParty(i - 1, true)) { stage.build(i); if (panel === 'regu') stage.aim('member', i); else stage.refit(); toast(`${ic('check')}<b>${esc(ensureSquad()[i - 1].name)}</b> bergabung ke regu`); } refresh(); break; }
      case 'mode': { // pemilih mode: kartu per mode; yang belum tersedia tampil "Segera hadir" dan tidak bisa dipilih
        const L = o.modes || [];
        modal(`<h3>Pilih mode</h3><p>Pilihan tersimpan untuk laga berikutnya.</p>
          <div class="lb-opts lb-modes">${L.map((m) => `<button type="button" class="lb-opt lb-mopt${m.id === mode ? ' on' : ''}" data-act="pickmode" data-id="${m.id}"${m.soon ? ' disabled' : ''}${m.id === mode ? ' aria-pressed="true" autofocus' : ''}><b>${esc(m.label)}</b><small>${esc(m.tag)}</small><em>${m.soon ? 'Segera hadir' : m.id === mode ? ic('check') : ''}</em></button>`).join('')}</div>
          <div class="lb-dlg-a"><button type="button" class="lb-btn ghost" data-act="cancel">Tutup</button></div>`);
        break;
      }
      case 'pickmode': {
        const m = (o.modes || []).find((x) => x.id === d.id);
        if (modalClose) modalClose();
        if (!m || m.soon) break;
        if (m.id !== mode) { mode = m.id; o.onMode(mode); toast(`${ic('check')}Mode <b>${esc(m.label)}</b>`); }
        drawSquad();
        break;
      }
      case 'cancel': if (modalClose) modalClose(); break;
      default:
    }
  });
  menu.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-sens]')) { sens = parseFloat(t.value); $('[data-sensval]').textContent = sens.toFixed(1); o.onSens(sens); try { localStorage.setItem('royale.sens', String(sens)); } catch (er) { /* abaikan */ } }
  });
  menu.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-mname]')) { const i = +t.dataset.mname; if (i === 0) { if (!setName(t.value)) t.value = profile.name; } else setMate(i - 1, { name: t.value }); drawSquad(); setCoins(); }
    if (t.matches('[data-mskin]')) { const i = +t.dataset.mskin; setMate(i - 1, { skin: t.value }); stage.build(i); stage.aim('member', i); drawSquad(); drawPanel(); }
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-newname]')) { e.preventDefault(); elModal.querySelector('[data-act="dorename"]').click(); }
    if (e.key === 'Enter' && e.target.matches('[data-mname]')) { e.preventDefault(); e.target.blur(); }
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.matches('[data-diff]')) { // radiogroup: panah berpindah pilihan
      const keys = Object.keys(DIFF), i = keys.indexOf(diff) + (e.key === 'ArrowRight' ? 1 : -1);
      if (keys[i]) { setDiff(keys[i]); $(`[data-diff="${keys[i]}"]`).focus(); }
    }
  });
  const onKey = (e) => {
    if (menu.hidden) return;
    if (e.key === 'Escape') { if (modalClose) { modalClose(); e.preventDefault(); } else if (panel) { go(''); e.preventDefault(); } }
  };
  addEventListener('keydown', onKey);

  // ---------- akhir pertandingan ----------
  matchHooks.onEnd = (summary) => { lastSummary = summary || {}; try { lastDeltas = applyMatch(lastSummary); } catch (e) { lastDeltas = []; console.warn('Misi tidak diperbarui:', e); } };
  function showEnd() {
    const s = lastSummary || {}, win = !!s.win, rank = s.squadRank ?? s.rank, total = s.squads ?? s.total, squad = !!s.squadMode || (total > 0 && total <= 30);
    const E = s.end; // mode arena: judul, keterangan & statistik dari mode (summary.end); tanpa E = layar akhir battle royale
    const mm = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
    const stats = [['Kill', fmt(s.kills || 0)], ['Kerusakan', fmt(s.damage || 0)], ['Bertahan', mm(s.surviveSec || 0)]];
    if (s.headshots !== undefined) stats.push(['Tembakan kepala', fmt(s.headshots)]);
    if (s.knocks !== undefined) stats.push(['Menjatuhkan', fmt(s.knocks)]);
    if (s.assists !== undefined) stats.push(['Assist', fmt(s.assists)]);
    if (s.revives !== undefined) stats.push(['Revive', fmt(s.revives)]);
    if (s.longestKillM) stats.push(['Kill terjauh', fmt(s.longestKillM) + ' m']);
    const shown = E && Array.isArray(E.stats) ? E.stats.map(([k, v]) => [k, typeof v === 'number' ? fmt(v) : esc(String(v))]) : stats;
    const bm = E && profile.stats.byMode ? profile.stats.byMode[s.mode] : null; // catatan per mode (quests.js applyMatch)
    const car = bm ? [['Laga', fmt(bm.matches)], ['Menang', fmt(bm.wins)], ['Kill', fmt(bm.kills)]] : career().slice(0, 4);
    const q = questState(), dl = lastDeltas;
    const rows = dl.length ? dl.map((c) => {
      const a = c.after, from = c.before.p / Math.max(1, a.n), to = a.p / Math.max(1, a.n);
      return `<div class="lb-q lb-q-c ${a.complete ? 'done' : ''}"><span class="lb-q-i">${ic(a.icon)}</span><div class="lb-q-m"><p>${esc(a.text)}<small>${a.scope === 'weekly' ? 'Mingguan' : 'Harian'} · ${esc(fmtProgress(a))}</small></p><div class="lb-bar"><i data-from="${from}" data-to="${to}" style="transform:scaleX(${from})"></i></div></div><span class="lb-q-r">${a.complete ? `${coin}<b>+${fmt(a.reward)}</b>` : Math.round(to * 100) + '%'}</span></div>`;
    }).join('') : '<p class="lb-foot">Belum ada misi yang bergerak di pertandingan ini.</p>';
    endEl.className = 'lb lb-end' + (win ? ' win' : '');
    endEl.innerHTML = `<div class="lb-end-card">
      <div class="lb-end-l">
        <span class="lb-end-k">${E ? esc(E.kicker || '') : `${squad ? 'Mode regu' : 'Pertandingan'} · bot ${esc((DIFF[s.diff] || DIFF[diff]).label.toLowerCase())}`}</span>
        <h2>${E ? esc(E.title || '') : win ? 'Juara #1' : 'Tersingkir'}</h2>
        <p class="lb-end-sub">${E ? esc(E.sub || '') : win ? (squad ? 'Regumu yang terakhir bertahan di Alam Sutera.' : 'Kamu yang terakhir bertahan di Alam Sutera.') : rank ? `Peringkat <b>#${rank}</b>${total ? ' dari ' + total + (squad ? ' regu' : ' pemain') : ''}` : 'Pertandingan selesai.'}</p>
        <div class="lb-end-stats">${shown.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
        <div class="lb-end-a"><button type="button" class="lb-start small" data-act="again">${ic('play')}<b>Main lagi</b></button><button type="button" class="lb-btn ghost" data-act="lobby">Kembali ke lobi</button></div>
        <p class="lb-end-car">${car.map(([k, v]) => `<span><b>${v}</b> ${k.toLowerCase()}</span>`).join('')}</p>
      </div>
      <div class="lb-end-r">
        <div class="lb-sec"><h3>Kemajuan misi</h3></div>
        <div class="lb-qs">${rows}</div>
        <div class="lb-sum"><div>${coin}<p data-endsum>${q.claimable ? `<b>${fmt(q.claimable)}</b> koin siap diklaim` : 'Belum ada hadiah untuk diklaim'}</p></div><button type="button" class="lb-btn gold" data-act="endclaim"${q.claimable ? '' : ' disabled'}>Klaim</button></div>
        <p class="lb-end-bal">Saldo: ${coin}<b data-endcoins>${fmt(profile.coins)}</b> Koin Sutera</p>
      </div></div>`;
    endEl.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => { for (const b of endEl.querySelectorAll('.lb-bar i[data-to]')) b.style.transform = `scaleX(${b.dataset.to})`; }));
    const f = endEl.querySelector('[data-act="again"]');
    if (f) f.focus({ preventScroll: true });
  }
  endEl.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.act === 'endclaim') {
      const got = claimAll();
      if (got) { endEl.querySelector('[data-endsum]').innerHTML = `<b>+${fmt(got)}</b> koin diklaim`; endEl.querySelector('[data-endcoins]').textContent = fmt(profile.coins); t.disabled = true; t.textContent = 'Diklaim'; }
    } else if (t.dataset.act === 'again') { try { sessionStorage.setItem('royale.again', '1'); } catch (er) { /* abaikan */ } location.reload(); }
    else if (t.dataset.act === 'lobby') location.reload();
  });

  drawDiff();
  refresh();
  if (again) { toast(`${ic('play')}Ronde berikutnya siap. Tekan <b>Mulai</b>.`); requestAnimationFrame(() => { const b = document.getElementById('playBtn'); if (b) b.focus({ preventScroll: true }); }); }
  // hitung mundur misi & pergantian hari saat lobi dibiarkan terbuka (sekali per menit; tidak menyentuh DOM kalau tak berubah)
  const tick = setInterval(() => { if (!menu.hidden) { drawMini(); if (panel === 'misi') drawPanel(); } }, 60000);

  return {
    focus: stage.focus,
    get diff() { return diff; },
    frame(dt, t) {
      tickSkins(); // waktu animasi skin (pola beranimasi, aura) selama di lobi
      stage.frame(dt, t);
      for (let i = 0; i < 4; i++) { // label nama mengikuti kepala (ditulis hanya bila bergeser ≥ 0,5 px)
        const el = tagEls[i], ok = stage.headXY(i, tagXY), x = ok ? Math.round(tagXY[0] * 2) / 2 : -9999, y = ok ? Math.round(tagXY[1] * 2) / 2 : -9999;
        if (x !== tagLast[i * 2] || y !== tagLast[i * 2 + 1]) { tagLast[i * 2] = x; tagLast[i * 2 + 1] = y; el.style.transform = `translate(${x}px, ${y}px)`; }
      }
    },
    hide() {
      lobbyAlive = false; // pemanasan cache berhenti di skin berikutnya
      clearInterval(tick);
      removeEventListener('keydown', onKey);
      if (modalClose) modalClose();
      menu.hidden = true;
      document.body.classList.remove('lb-on');
      stage.hide();
      camera.fov = 75;
      camera.updateProjectionMatrix();
    },
    showEnd,
  };
}
