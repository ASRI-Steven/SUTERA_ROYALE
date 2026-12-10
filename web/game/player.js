// Pemain: pesawat → terjun bebas → payung → darat. Di darat: orang pertama (default) atau ketiga (V), mouse terkunci
// (pointer lock), W A S D, Shift lari, C jongkok, Spasi lompat, klik kiri tembak, klik kanan bidik, R isi ulang,
// 1/2/3/scroll ganti senjata, F ambil barang / naik kendaraan / terjun / buka payung, 4 perban, 5 P3K, M peta besar,
// Z tiarap (di rumput tinggi tidak terlihat dari jauh), C jongkok. Di air: berenang (senjata disimpan), C menyelam
// (tidak terlihat bot, napas 20 dtk), Spasi naik ke permukaan.
// Di kendaraan: W gas, S rem/mundur, A D setir, Spasi rem tangan, Shift boost, H klakson, V kamera, F turun,
// klik kiri tembak / klik kanan bidik (sopir: pistol/SMG saja, satu tangan; penumpang: semua senjata), R isi ulang,
// 1/2/3 ganti senjata, Ctrl+1..4 pindah kursi (1 = sopir; kendaraan tanpa sopir meluncur lalu berhenti).
import * as THREE from 'three';
import { WEAPONS, NADES, createViewModel, ATTACH, magCap, adsFov, hasScope, attList } from './weapons.js';
import { applyItem, propGeometry, crateEntries, takeCrateEntry, crateEmpty, ITEMS, bagWeight, bagCap, armorHp, armorMax, armorText } from './loot.js';
import { itemIcon } from './icons.js';
import { buildCharacter } from '../map/rig.js';
import { applyEquipped, wearVm } from './skins.js';
import * as audio from './audio.js';
import { chuteShape, chuteCollapse, COLLAPSE_T } from './chutefx.js';

const D2R = Math.PI / 180;
const EYE = 1.62, EYE_CROUCH = 1.12, EYE_PRONE = 0.42, RAD = 0.35, GRAV = 18;
const SPEED = { walk: 4.1, sprint: 6.6, crouch: 2.1, ads: 2.6, prone: 1.15, swim: 2.2, swimFast: 3.1, dive: 1.8 };
const SWIM_Y = -1.3, BREATH = 25, WADE_D = 1.2, WATER_S = 0.08; // kepala di permukaan; napas (dtk); < 1,2 m = mengarungi; tinggi permukaan air
const BOOST_MAX = 100, BOOST_DRINK = 40; // tenaga (minuman energi): 1 tenaga = 1 HP, habis 1 per detik
const OUTFIT = { shirt: '#503EBA', sleeve: '#503EBA', pants: '#2b2940', skin: '#c68c66', hair: '#231c18', shoes: '#1c1b22', gear: '#4c5340', pack: '#3a3d34', trim: '#D29F52',
  glove: '#25232c', cuff: '#D29F52', inner: '#d9d5cc' }; // sarung tangan & manset = tangan orang pertama (game/weapons.js)
const clamp = THREE.MathUtils.clamp;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// menembak dari kendaraan: sopir hanya pistol/SMG; busur tembak relatif hadap kendaraan (sopir ±100°, penumpang ±150°)
const DRIVER_GUNS = { pistol: true, smg: true, pdw: true, revolver: true };
const ARC_DRIVER = 100 * D2R, ARC_PASS = 150 * D2R;
// kamera udara (orang ketiga) — semua angka setelan di satu tempat. Jarak m, tinggi pivot m, FOV derajat, roll rad (maks ±5°)
const AIRCAM = {
  exitD: 14, fallD: 6.5, trackD: 1.0, diveD: 2.0, chuteD: 7.5, deployD: 9, jerk: -10, punch: 5, rate: 3, fallH: 1.1, chuteH: 2.4, lag: 0.5,
  fov: 75, trackFov: 6, diveFov: 14, chuteFov: 74, fovRate: 2.5,
  roll: 0.06, rollChute: 0.045, rollMax: 5 * D2R, shake: 0.003, bob: 0.02,
};
// mendarat — jenis 0 serap (payung + S, pelan), 1 lari kecil, 2 berguling (masih terjun bebas / payung + W kencang).
// dur = lama animasi (sama dengan map/rigair.js LAND_DUR); rollV = sisa laju berguling (m/dtk; jenis 1 ikut laju datar
// 1,6–3,2); roofK = pengali sisa laju di atap; slide = laju respons gerak saat baru mendarat (lalu naik ke 12 = normal);
// camHold = kamera tetap orang ketiga sampai dur + camHold dtk (0 = langsung orang pertama); camD = jarak kamera itu.
const LAND = { dur: [0.55, 0.7, 1.35], rollV: 5.0, roofK: 0.4, slide: 3.5, camHold: 0.15, camD: 3.4 };

export function createPlayer(ctx) {
  const { scene, camera, renderer, col, loot, combat, hud, agent: me } = ctx;
  const cvs = renderer.domElement;
  const vm = createViewModel({ kit: propGeometry('kit'), band: propGeometry('band'), cue: (k) => { audio.cue(k); const ev = ctx.sfx && ctx.sfx.cue(me, k); if (ev) audio.skinCue(ev); } }); // barang Blender untuk animasi obat; bunyi aksi dari lini waktu animasi
  const char = buildCharacter(OUTFIT, { pack: true, hair: true, stripe: true }, { variant: 'm1', hair: 0 });
  // perlengkapan karakter orang ketiga diatur ulang hanya saat berubah (bukan tiap frame)
  const GUN_KEYS = Object.keys(WEAPONS), GUN_GEAR = {};
  for (const k of GUN_KEYS) GUN_GEAR[k] = 'gun_' + k;
  let charGun = null, charHelm = -1, charVest = -1;
  char.root.visible = false;
  scene.add(char.root);
  const chuteGLB = propGeometry('parachute'); // parasut Blender: asal di titik gantung (bahu), kanopi di atas, tepi depan −Z
  if (chuteGLB) chuteGLB.rotateY(Math.PI); // tepi depan menghadap arah terbang (+Z karakter)
  const chute = new THREE.Mesh(chuteGLB || new THREE.SphereGeometry(3.4, 18, 6, 0, Math.PI * 2, 0, Math.PI * 0.32).scale(1, 0.55, 0.75), new THREE.MeshLambertMaterial({ color: '#D29F52', emissive: '#7a5520', side: THREE.DoubleSide, vertexColors: !!chuteGLB }));
  const chuteY = chuteGLB ? 1.45 : 4.6;
  chute.visible = false;
  chute.rotation.order = 'YXZ';
  scene.add(chute);
  // tali kemudi: tepi belakang kanopi → tangan (terlihat ditarik saat belok/mengerem)
  const steerPos = new Float32Array(12), steerGeo = new THREE.BufferGeometry();
  steerGeo.setAttribute('position', new THREE.BufferAttribute(steerPos, 3));
  const steerLines = new THREE.LineSegments(steerGeo, new THREE.LineBasicMaterial({ color: '#2a2a2a' }));
  steerLines.frustumCulled = false; steerLines.visible = false;
  scene.add(steerLines);
  const chuteO = { vis: false, sx: 1, sy: 1, sz: 1, rx: 0 }, steerV = new THREE.Vector3();
  const st = {
    yaw: 0, pitch: -0.1, tpp: false, ads: false, firing: false, trigger: false, crouch: false, sprint: false, nextShot: 0, reloadEnd: 0, reloadFor: null,
    switchEnd: 0, healEnd: 0, healKind: null, recoilP: 0, recoilY: 0, mdx: 0, mdy: 0, sens: 1, camD: 0, plane: null, landedAt: -1, stepT: 0, prompt: null, lastLock: 0,
    vfp: false, vzoom: 1, lookT: 0, shake: 0, prone: false, stanceT: 0, swapPose: 0, swim: false, dive: false, breath: 1,
    // di kendaraan: vDraw = sopir sudah mencabut senjata, vArmed = siap tembak, vBlock = bidikan di luar busur tembak,
    // vRel = arah bidik relatif kendaraan (rad), vSpread = sebaran saat ini, vLean = condong keluar jendela (0..1)
    vDraw: false, vIdle: 0, vArmed: false, vBlock: false, vRel: 0, vSpread: 1.5, vLean: 0,
    // menonton: specFP = pilihan orang pertama, specFree = kamera bebas (orang ketiga) — keduanya diingat selama sesi;
    // fpOf = yang sedang dilihat dari matanya (null = orang ketiga), fpWhy = alasan sementara orang ketiga yang sudah
    // diberitahukan, vmLook = palet pakaian yang sedang dipakai view-model (null = skin pemain)
    specFP: false, specFree: false, fpOf: null, fpNow: null, fpWhy: '', vmLook: null,
  };
  const keys = { fwd: 0, back: 0, left: 0, right: 0, hb: 0 };
  const drv = () => me.state === 'drive' && me.vehicle;
  const isDriver = () => !!(me.vehicle && me.vehicle.driver === me);
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), muz = new THREE.Vector3();
  const org = new THREE.Vector3(), dirV = new THREE.Vector3(), tip = new THREE.Vector3();

  // ---------- Input ----------
  const locked = () => document.pointerLockElement === cvs;
  let lockFailed = false; // browser menolak pointer lock → seret mouse untuk melihat
  let escRelock = false, softLockAt = -1e9; // Esc menutup panel loot: kunci mouse lagi saat Esc dilepas (lihat keydown)
  document.addEventListener('pointerlockerror', () => { if (performance.now() - softLockAt < 1500) return; lockFailed = true; }); // gagal kunci setelah Esc: klik saja untuk mengunci, jangan pindah ke mode seret
  ctx.locked = locked;
  // Setelah Esc menutup panel loot, browser menolak mengunci mouse untuk sesaat. Selama itu: kursor disembunyikan, kamera
  // tetap ikut mouse (lihat mousemove), dan penguncian dicoba ulang berkala sampai berhasil (paling lama 6 detik).
  let relockT = 0;
  function relockLoop() {
    clearInterval(relockT);
    document.body.style.cursor = 'none';
    const t0 = performance.now();
    relockT = setInterval(() => {
      const waiting = st.wantLock && !locked() && !st.lootUI && ctx.playing();
      if (!waiting || performance.now() - t0 > 6000) { clearInterval(relockT); document.body.style.cursor = ''; if (!waiting || locked()) st.wantLock = false; return; }
      softLockAt = performance.now();
      ctx.lock();
    }, 250);
  }
  ctx.lock = () => { if (!locked() && cvs.requestPointerLock) { try { const p = cvs.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* abaikan */ } } };
  addEventListener('mousemove', (e) => {
    if (!(locked() || (lockFailed && e.buttons) || (st.wantLock && !st.lootUI)) || !ctx.playing()) return; // wantLock: menunggu kunci mouse setelah Esc — kamera tetap ikut mouse
    const s = 0.0022 * st.sens * (st.ads ? (weapon() && hasScope(weapon().inst) ? 0.35 : 0.7) : 1);
    st.yaw -= e.movementX * s;
    st.pitch = clamp(st.pitch - e.movementY * s, -1.45, 1.45);
    st.mdx += e.movementX;
    st.mdy += e.movementY;
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) st.lookT = ctx.now();
  });
  cvs.addEventListener('mousedown', (e) => {
    if (!ctx.playing()) return;
    if (st.lootUI) { closeLoot(true); return; } // klik di luar panel loot = tutup
    if (st.wantLock && !locked()) softLockAt = performance.now();
    if (!locked() && !lockFailed) { ctx.lock(); if (!st.wantLock) return; } // menunggu kunci setelah Esc: klik ini tetap dihitung (menembak)
    if (!me.alive) { if (ctx.specNext && (e.button === 0 || e.button === 2)) ctx.specNext(e.button === 0 ? 1 : -1); return; } // menonton: klik kiri = berikutnya, kanan = sebelumnya
    if (me.down || st.liftPick) return; // tumbang / memilih lantai lift: tidak menembak
    if (drv()) { // kendaraan: klik kiri tembak, klik kanan bidik (cabut senjata yang boleh dipakai di kursi ini dulu)
      if ((e.button === 0 || e.button === 2) && vehDraw()) { if (e.button === 0) { st.firing = true; st.trigger = true; } else st.ads = true; }
      return;
    }
    if (st.nade) { // granat di tangan: klik kiri tahan = ancang-ancang (lepas = lempar), klik kanan = batal ancang-ancang
      if (e.button === 0) nadeCharge(); else if (e.button === 2) st.nade.charging = false;
      return;
    }
    if (e.button === 0) { st.firing = true; st.trigger = true; }
    if (e.button === 2) st.ads = true;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) { st.firing = false; if (st.nade && st.nade.charging) nadeRelease(); } if (e.button === 2) st.ads = false; });
  cvs.addEventListener('contextmenu', (e) => e.preventDefault());
  cvs.addEventListener('wheel', (e) => {
    if (!ctx.playing()) return;
    if (drv()) st.vzoom = clamp(st.vzoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.6, 1.8);
    else if (st.liftPick) { const P = st.liftPick; P.sel = Math.max(0, Math.min(P.L.floors.length + 1, P.sel + (e.deltaY < 0 ? 1 : -1))); drawPick(); }
    else if (me.state === 'ground' && me.alive && !me.down) {
      const w = weapon();
      if (st.ads && w && w.inst.att && w.inst.att.scope === 8) { // scope 8×: gulir = atur perbesaran 4×–8× (bukan ganti senjata)
        const z = clamp((w.inst.zoom || 8) + (e.deltaY < 0 ? 1 : -1), 4, 8);
        if (z !== (w.inst.zoom || 8)) { w.inst.zoom = z; hud.flash('Perbesaran ' + z + '×'); }
      } else cycle(e.deltaY > 0 ? 1 : -1);
    }
  }, { passive: true });
  const KM = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
  addEventListener('keydown', (e) => {
    if (!ctx.playing()) return;
    if (ctx.modeKey && ctx.modeKey(e)) { e.preventDefault(); return; } // tombol milik mode arena (papan skor, perlengkapan, …); juga saat tersingkir
    // panel loot ditutup dengan Esc tapi mouse belum terkunci lagi: tombol apa pun (selain Esc) menguncinya
    if (st.wantLock) { if (locked()) st.wantLock = false; else if (e.code !== 'Escape' && e.code !== 'KeyM' && !st.lootUI && !e.repeat && !(ctx.mapOpen && ctx.mapOpen())) { softLockAt = performance.now(); ctx.lock(); } }
    // Esc saat peta besar (M) terbuka: tutup peta saja — sama seperti panel loot, mouse dikunci lagi setelah Esc dilepas
    if (e.code === 'Escape' && ctx.mapOpen && ctx.mapOpen()) { e.preventDefault(); if (!e.repeat) { ctx.closeMap(); escRelock = true; st.wantLock = true; st.escAt = performance.now(); relockLoop(); } return; }
    if (!me.alive) { // menonton: Spasi/F/D/→ = berikutnya, A/← = sebelumnya, V = orang pertama ⇄ ketiga, C = kamera ikut/bebas (orang ketiga), M = peta
      if (e.repeat || !ctx.specNext) return;
      if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'KeyD' || e.code === 'ArrowRight') { e.preventDefault(); ctx.specNext(1); }
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') { e.preventDefault(); ctx.specNext(-1); }
      else if (e.code === 'KeyV') { st.specFP = !st.specFP; st.fpWhy = ''; hud.flash(st.specFP ? 'Orang pertama' : 'Orang ketiga'); }
      else if (e.code === 'KeyC') { st.specFree = !st.specFree; hud.flash((st.specFree ? 'Kamera bebas (mouse)' : 'Kamera ikut pandangan') + (st.specFP ? ' · di orang ketiga' : '')); }
      else if (e.code === 'KeyM') ctx.toggleMap();
      return;
    }
    if (st.liftPick) { liftPickKey(e); return; } // panel lift terbuka: tombol untuk memilih lantai
    const k = KM[e.code];
    if (k) { keys[k] = 1; e.preventDefault(); return; }
    if (me.down) { if (e.code === 'KeyM' && !e.repeat) ctx.toggleMap(); else if (e.code === 'KeyV' && !e.repeat) st.tpp = !st.tpp; return; } // tumbang: hanya merangkak, kamera & peta
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') st.sprint = true;
    if (drv()) { // di kendaraan
      if (e.code === 'Space') { e.preventDefault(); keys.hb = 1; return; }
      if (e.ctrlKey && /^Digit[1-9]$/.test(e.code)) { e.preventDefault(); if (!e.repeat) ctx.switchSeat(+e.code.slice(5) - 1); return; } // Ctrl+1..9 pindah kursi
      if (e.repeat) return;
      switch (e.code) {
        case 'KeyF': ctx.exitVehicle(); break; // hanya F (E tidak lagi keluar kendaraan)
        case 'KeyH': ctx.horn(); break;
        case 'KeyV': st.vfp = !st.vfp; hud.flash(st.vfp ? 'Kamera kursi' : 'Kamera belakang'); break;
        case 'KeyM': ctx.toggleMap(); break;
        case 'KeyR': reload(); break;
        case 'KeyB': refuel(); break; // isi bensin dari jeriken
        case 'Digit1': vSelect(0); break;
        case 'Digit2': vSelect(1); break;
        case 'Digit3': vSelect(2); break;
        case 'KeyX': select(-1); st.vDraw = false; break;
        default:
      }
      return;
    }
    if (e.repeat) return;
    if (st.lootUI) { // panel loot terbuka: F/Tab/Esc tutup, angka = ambil barang
      // Esc: browser memakai tombol itu untuk melepas kunci mouse — kalau langsung dikunci lagi di sini, kuncinya lepas
      // lagi dan layar Jeda muncul. Jadi tutup panel dulu, kunci mouse saat Esc dilepas.
      if (e.code === 'Escape') { e.preventDefault(); closeLoot(false); escRelock = true; st.wantLock = true; st.escAt = performance.now(); relockLoop(); return; }
      if (e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Tab') { e.preventDefault(); closeLoot(true); return; }
      if (/^Digit[1-9]$/.test(e.code)) { lootTake(+e.code.slice(5) - 1); return; }
    } else if (e.code === 'Tab' && me.state === 'ground' && !st.swim) { e.preventDefault(); openLoot(null); return; } // inventaris + barang sekitar
    switch (e.code) {
      case 'Space': e.preventDefault(); jump(); break;
      case 'KeyC': case 'ControlLeft': if (st.swim) { keys.dn = 1; if (!st.dive) { st.dive = true; st.diveY = me.pos.y; audio.splash(0.25); } } else if (st.prone) setProne(false, true); else st.crouch = !st.crouch; break; // berenang: tahan C = menyelam turun
      case 'KeyZ': if (!st.swim) setProne(!st.prone); break;
      case 'KeyR': reload(); break;
      case 'KeyF': case 'KeyE': interact(); break;
      case 'KeyQ': if (me.state === 'plane' && ctx.cycleDrop) ctx.cycleDrop(); break; // pilihan terjun: regu ikut / ikut rekan / sendiri
      case 'Digit1': select(0); break;
      case 'Digit2': select(1); break;
      case 'Digit3': select(2); break;
      case 'KeyX': select(-1); break;
      case 'Digit4': heal('band'); break;
      case 'Digit5': heal('kit'); break;
      case 'Digit6': heal('drink'); break;
      case 'KeyV': st.tpp = !st.tpp; hud.flash(st.tpp ? 'Orang ketiga' : 'Orang pertama'); break;
      case 'KeyI': if (!st.reloadEnd && !st.healEnd) vm.inspect(); break; // periksa senjata
      case 'KeyG': if (!e.repeat) { if (st.nade) nadeAbort(); else nadeStart(); } break; // pegang / simpan granat (lempar: klik kiri)
      case 'KeyT': nadeCycle(); break; // ganti jenis granat
      case 'KeyM': ctx.toggleMap(); break;
      default:
    }
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'Escape' && escRelock) { escRelock = false; if (!st.lootUI && ctx.playing() && !locked()) { softLockAt = performance.now(); ctx.lock(); } }
    const k = KM[e.code];
    if (k) keys[k] = 0;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') st.sprint = false;
    if (e.code === 'Space') { keys.hb = 0; keys.up = 0; }
    if (e.code === 'KeyC' || e.code === 'ControlLeft') keys.dn = 0;
    if (e.code === 'KeyF' || e.code === 'KeyE') st.revive = null; // lepas F: berhenti memulihkan rekan
  });
  addEventListener('blur', () => { keys.fwd = keys.back = keys.left = keys.right = keys.hb = 0; st.sprint = st.firing = st.ads = false; st.revive = null; if (st.nade) st.nade.charging = false; });

  // ---------- Granat: G = pegang / simpan granat (lintasan tampil); klik kiri tahan = ancang-ancang (makin lama makin jauh),
  // lepas = lempar; klik kanan saat menahan = batal (sumbu kembali penuh); T ganti jenis. Sumbu mulai berjalan saat klik kiri
  // ditekan (frag 5 dtk): ditahan sampai habis → meledak di tangan. ----------
  st.nadeSel = 'frag';
  function nadeStart() {
    if (me.state !== 'ground' || !me.alive || st.swim || st.healEnd || st.nade || st.vault || st.lift) return;
    if (!(me.nades[st.nadeSel] > 0)) { const o = Object.keys(NADES).find((k) => me.nades[k] > 0); if (!o) { hud.toast('Tidak punya granat'); return; } st.nadeSel = o; }
    st.nade = { kind: st.nadeSel, t0: 0, charging: false };
    st.nadeNext = 0;
    st.reloadEnd = 0; st.ads = false; st.firing = false; st.trigger = false;
    vm.nadeHold(st.nadeSel);
    if (!st.nadeTip) { st.nadeTip = true; hud.toast('Klik kiri tahan = sumbu jalan, lepas = lempar · klik kanan batal · G simpan'); }
  }
  function nadeCycle() {
    const ks = Object.keys(NADES);
    if (!ks.some((k) => me.nades[k] > 0)) { hud.toast('Tidak punya granat'); return; }
    const i = ks.indexOf(st.nadeSel);
    st.nadeSel = [...ks.slice(i + 1), ...ks.slice(0, i + 1)].find((k) => me.nades[k] > 0);
    hud.flash(NADES[st.nadeSel].name + ' ×' + me.nades[st.nadeSel]);
    audio.click();
    if (st.nade && st.nade.kind !== st.nadeSel) { st.nade.kind = st.nadeSel; st.nade.charging = false; vm.nadeHold(st.nadeSel); } // sedang dipegang: tukar granat di tangan
  }
  const nO = new THREE.Vector3(), nV = new THREE.Vector3(), nR = new THREE.Vector3(), nT = new THREE.Vector3();
  function nadeThrowVec(now) { // titik lepas (tangan kanan / depan kamera) & kecepatan dari arah bidik, 11–21 m/dtk
    camera.getWorldDirection(nV);
    nR.set(-nV.z, 0, nV.x).normalize();
    if (st.tpp) nO.set(me.pos.x, me.pos.y + 1.7, me.pos.z).addScaledVector(nR, 0.3).addScaledVector(nT.set(nV.x, 0, nV.z).normalize(), 0.3);
    else nO.copy(camera.position).addScaledVector(nV, 0.45).addScaledVector(nR, 0.18).add(nT.set(0, -0.12, 0));
    const hold = st.nade.charging ? Math.min(1, (now - st.nade.t0) / 1.1) : 0, sp = 10 + 12 * hold; // ancang-ancang 0–1,1 dtk → 10–22 m/dtk
    nV.y += 0.22; nV.normalize().multiplyScalar(sp);
    return [nO, nV];
  }
  function nadeRelease() {
    if (!st.nade) return;
    const N = st.nade, now = ctx.now();
    if (ctx.nadeAim) ctx.nadeAim(null);
    if (me.state !== 'ground' || !me.alive || !(me.nades[N.kind] > 0)) { st.nade = null; vm.nadeCancel(); return; }
    const [o, v] = nadeThrowVec(now);
    const cooked = N.charging ? Math.max(0, now - N.t0) : 0, late = cooked >= NADES[N.kind].fuse; // sumbu habis di tangan: jatuh di kaki
    if (late) { o.set(me.pos.x, me.pos.y + 1.1, me.pos.z); v.set(0, 0, 0); }
    st.nade = null;
    if (ctx.nadeCook) ctx.nadeCook(null);
    me.nades[N.kind]--;
    ctx.throwNade(me, N.kind, o.clone(), v.clone(), cooked);
    vm.nadeThrow();
    me.pose.fire = 1;
    st.switchEnd = Math.max(st.switchEnd, now + 0.5);
    st.nadeNext = me.nades[N.kind] > 0 ? now + 0.75 : 0; // masih punya: granat berikutnya langsung dipegang
  }
  function nadeCharge() { if (st.nade && !st.nade.charging && me.state === 'ground' && !st.swim) { st.nade.charging = true; st.nade.t0 = ctx.now(); audio.click(); } }
  function nadeAbort() { st.nadeNext = 0; if (ctx.nadeCook) ctx.nadeCook(null); if (st.nade) { st.nade = null; if (ctx.nadeAim) ctx.nadeAim(null); vm.nadeCancel(); } }

  // ---------- Senjata ----------
  function weapon() { const w = me.cur >= 0 ? me.weapons[me.cur] : null; return w ? { inst: w, def: WEAPONS[w.kind] } : null; }
  function select(i, quiet) {
    if (st.swim && !quiet) return; // senjata disimpan selama berenang
    if (i >= 0 && !me.weapons[i]) return;
    if (st.nade || st.nadeNext) { nadeAbort(); if (i === me.cur) return; } // ganti ke senjata: granat disimpan
    if (i === me.cur) return;
    me.cur = i;
    st.reloadEnd = 0;
    st.switchEnd = ctx.now() + 0.45;
    me.pose.swap = 1;
    vm.show(i >= 0 ? me.weapons[i].kind : null);
    if (!quiet) audio.click();
  }
  function cycle(d) {
    const order = [0, 1, 2].filter((i) => me.weapons[i]);
    if (!order.length) return;
    const at = order.indexOf(me.cur);
    select(order[(at + d + order.length) % order.length]);
  }
  function reload() {
    const w = weapon(), now = ctx.now();
    if (!w || st.reloadEnd || st.nade || w.inst.mag >= magCap(w.inst) || me.ammo[w.def.ammo] <= 0) return;
    st.reloadEnd = now + w.def.reload;
    st.reloadFor = w.inst;
    vm.reload(w.def.reload, magCap(w.inst) - w.inst.mag); // animasi isi ulang (shotgun: jumlah selongsong); bunyinya dari animasi (vm cue)
    st.healEnd = 0;
  }
  function heal(kind) {
    if (me.state !== 'ground' || st.swim || !me.heals[kind] || st.healEnd || st.nade) return;
    if (kind === 'band' && me.hp >= 75) { hud.toast(me.heals.drink > 0 ? 'Perban hanya sampai 75 HP · minum minuman energi (6)' : 'Perban hanya sampai 75 HP'); return; }
    if (kind === 'drink') { if ((me.boost || 0) >= BOOST_MAX - 1) { hud.toast('Tenaga sudah penuh'); return; } }
    else if (me.hp >= 100) return;
    const dur = kind === 'kit' ? 6 : kind === 'drink' ? 4 : 3.5;
    st.healKind = kind;
    st.healDur = dur;
    st.healEnd = ctx.now() + dur;
    st.reloadEnd = 0;
    vm.heal(kind, dur); // animasi membalut perban / menyuntik P3K / membuka kaleng lalu minum
  }
  // ---------- Bensin: isi tangki dari jeriken (B, 3 dtk, kendaraan harus berhenti; satu jeriken = +60 %) ----------
  function refuel() {
    const v = me.vehicle;
    if (!v || st.fuelEnd) return;
    if (v.flooded) { hud.toast('Mesin rusak terendam air'); return; }
    if (!(me.fuel > 0)) { hud.toast('Tidak punya jeriken bensin'); return; }
    if (v.fuel >= 99.5) { hud.toast('Tangki sudah penuh'); return; }
    if (Math.abs(v.speed) > 1.5) { hud.toast('Berhenti dulu untuk mengisi bensin'); return; }
    st.fuelEnd = ctx.now() + 3;
    st.fuelV = v;
    hud.flash('Mengisi bensin…');
  }
  // ---------- Senjata di kendaraan ----------
  function driverGun() { // slot SMG (diutamakan) atau pistol, −1 kalau tidak punya
    let p = -1;
    for (let i = 0; i < 3; i++) { const w = me.weapons[i]; if (!w) continue; if (w.kind === 'smg' || w.kind === 'pdw') return i; if ((w.kind === 'pistol' || w.kind === 'revolver') && p < 0) p = i; }
    return p;
  }
  function vArmedNow() { // senjata siap ditembakkan dari kursi ini?
    const w = weapon();
    if (!drv() || !w) return false;
    return isDriver() ? !!DRIVER_GUNS[w.inst.kind] && st.vDraw : true;
  }
  function vehDraw() { // klik di kendaraan → cabut senjata yang boleh (sopir: ganti otomatis ke SMG/pistol kalau ada)
    const w = weapon();
    if (isDriver()) {
      if (!w || !DRIVER_GUNS[w.inst.kind]) {
        const i = driverGun();
        if (i < 0) { hud.toast('Sopir hanya bisa menembak pistol/SMG'); return false; }
        select(i);
      }
    } else if (!w) {
      const i = [0, 1, 2].find((j) => me.weapons[j]);
      if (i === undefined) { hud.toast('Belum punya senjata'); return false; }
      select(i);
    }
    st.vDraw = true;
    st.vIdle = ctx.now();
    return true;
  }
  function vSelect(i) { // 1/2/3 di kendaraan
    if (!me.weapons[i]) return;
    select(i);
    const ok = !isDriver() || DRIVER_GUNS[me.weapons[i].kind];
    st.vDraw = !!ok;
    st.vIdle = ctx.now();
    if (!ok) { st.ads = false; st.firing = false; hud.toast('Sopir hanya bisa menembak pistol/SMG'); }
  }
  // asal & arah peluru dari kendaraan. Orang pertama: dari mata (kamera sudah di kursi). Kamera belakang: dari tangan
  // penembak menuju titik di bawah bidikan tengah layar (sinar kamera dulu → paralaks benar).
  function vehShot(o, d) {
    camera.getWorldDirection(fwd);
    if (st.vfp) { o.copy(camera.position); d.copy(fwd); return; }
    ctx.vehicles.eyeWorld(me.vehicle, o, me.seat);
    const h = Math.hypot(fwd.x, fwd.z) || 1;
    o.x += fwd.x / h * 0.42; o.z += fwd.z / h * 0.42; o.y -= 0.16;
    const s = Math.max(0, tmp2.copy(o).sub(camera.position).dot(fwd)); // mulai dari kedalaman penembak: abaikan yang di antara kamera & kendaraan
    tmp2.copy(camera.position).addScaledVector(fwd, s);
    const w = weapon(), t = combat.probe(me, tmp2, fwd, w ? w.def.maxRange : 500);
    tmp2.addScaledVector(fwd, Math.max(3, t));
    d.copy(tmp2).sub(o).normalize();
  }
  // tangan kosong: klik kiri = tinju (tahan = berulang, ±1,8 pukulan/dtk); tidak bisa saat tiarap, berenang, atau berobat
  function punch(now) {
    const tap = st.trigger; // klik singkat (tombol sudah dilepas sebelum frame ini) tetap dihitung
    st.trigger = false;
    if (st.swim || st.prone || st.healEnd || now < st.switchEnd || now < st.stanceT) return;
    if (now < st.nextShot) { if (tap && st.nextShot - now < 0.25) st.trigger = true; return; } // klik sedikit terlalu cepat: antre
    st.nextShot = now + 0.55;
    camera.getWorldDirection(fwd);
    org.set(me.pos.x, me.pos.y + (st.crouch ? EYE_CROUCH : EYE), me.pos.z); // dari mata pemain (kamera orang ketiga ada di belakang badan)
    combat.melee(me, org, fwd);
    vm.punch();
    me.pose.punch = 1;
    st.recoilP += 0.4 * D2R;
  }
  function fire(now) {
    const w = weapon();
    if (!w || st.swim || st.reloadEnd || st.healEnd || now < st.switchEnd || now < st.nextShot || now < st.stanceT) return;
    const inVeh = !!drv();
    if (inVeh && (!st.vArmed || st.vBlock)) { st.trigger = false; return; } // di luar busur tembak kursi ini
    if (w.def.burst) { // semburan: satu tarikan pelatuk = N butir beruntun, lalu jeda
      if (!(st.burstLeft > 0)) { if (!st.trigger) return; st.burstLeft = w.def.burst; }
    } else if (!w.def.auto && !st.trigger) return;
    st.trigger = false;
    if (w.inst.mag <= 0) { st.burstLeft = 0; audio.click(); st.nextShot = now + 0.3; reload(); return; }
    w.inst.mag--;
    st.nextShot = now + 60 / w.def.rpm;
    if (w.def.burst && --st.burstLeft <= 0) st.nextShot = now + w.def.burstDelay;
    const moving = me.moveSpeed > 1;
    const spread = (st.ads ? w.def.ads * (moving ? 1.8 : 1) : w.def.spread * (moving ? w.def.move : 1) * (st.crouch ? 0.8 : 1)) * (st.prone ? 0.55 : 1);
    camera.getWorldDirection(fwd);
    // pelacak keluar dari moncong senjata (perkiraan ruang kamera → dunia)
    vm.muzzleWorld(muz);
    muz.applyQuaternion(camera.quaternion).add(camera.position);
    if (inVeh) {
      vehShot(org, dirV);
      combat.fire(me, org, dirV, w, st.vSpread, st.vfp ? muz : tip.copy(org).addScaledVector(dirV, 0.4));
    } else combat.fire(me, camera.position, fwd, w, spread * (me.state === 'ground' && me.grounded ? 1 : 2.5), st.tpp ? null : muz);
    vm.fire();
    if (ctx.sfx) ctx.sfx.fire(me, w.inst.kind, !st.tpp && !inVeh, st.tpp || inVeh ? tip.set(me.pos.x, me.pos.y + (st.crouch ? 1.0 : 1.38), me.pos.z).addScaledVector(fwd, 0.75) : null, inVeh ? dirV : fwd, !!w.def.auto); // efek tembak berbentuk (skin v2)
    me.pose.fire = 1;
    const rc = w.def.recoil * (st.ads ? 0.65 : 1) * (st.crouch ? 0.8 : 1) * (st.prone ? 0.5 : 1);
    st.recoilP += rc * D2R;
    st.recoilY += (Math.random() - 0.5) * rc * 0.5 * D2R;
    me.lastShot = now;
  }
  // ---------- Ambil barang ----------
  function nearestItem() {
    const x = me.pos.x, y = -me.pos.z;
    camera.getWorldDirection(fwd);
    let best = null, bs = Infinity;
    loot.near(x, y, 2.6, (it) => {
      if (Math.abs((it.z || 0) - me.pos.y) > 1.3) return; // barang di lantai lain
      const dx = it.x - x, dy = it.y - y, d = Math.hypot(dx, dy);
      const facing = d > 0.3 ? (dx * fwd.x - dy * fwd.z) / (d * Math.hypot(fwd.x, fwd.z) || 1) : 1;
      const score = d - facing * 1.2;
      if (score < bs) { bs = score; best = it; }
    });
    return best;
  }
  // pintu rumah di depan pemain (≤ 1,9 m, menghadapnya): F buka / tutup (map/collide.js setDoor; tutup ditolak bila ada
  // yang berdiri di ambang atau di busur ayun)
  function doorFacing() {
    if (!col.doorNear || me.state !== 'ground') return null;
    const x = me.pos.x, y = -me.pos.z, D = col.doorNear(x, y, me.pos.y, 1.9);
    if (!D) return null;
    const cx = D.x + D.nx * D.T / 2 - x, cy = D.y + D.ny * D.T / 2 - y, L = Math.hypot(cx, cy);
    return L < 0.6 || (cx * Math.sin(st.yaw) - cy * Math.cos(st.yaw)) / L >= 0.3 ? D : null;
  }
  function toggleDoor(D) {
    const now = ctx.now(), open = !D.open;
    if (!col.setDoor(D, open, ctx.agents, now, me)) { hud.toast('Pintu terhalang'); return; }
    audio.houseDoor(open, 0.9, 0, false);
  }
  function interact() {
    if (st.swim) return;
    if (me.state === 'plane') { ctx.jumpOut(); return; }
    if (me.state === 'fall' && me.pos.y < 700) { me.state = 'chute'; return; }
    if (me.state !== 'ground' || me.down) return;
    if (ctx.modeUse && ctx.modeUse()) return; // F dipakai mode (pasang/jinakkan/palang …)
    const rt = ctx.reviveTarget ? ctx.reviveTarget() : null; // rekan tumbang di dekat sini: tahan F untuk memulihkan
    if (rt && !st.lootUI) { st.revive = rt; Object.assign(st, { ads: false, firing: false, sprint: false, reloadEnd: 0, healEnd: 0 }); nadeAbort(); return; }
    const it = nearestItem(), v = nearVehicle();
    if (st.lootUI) { closeLoot(true); return; }
    if (v && (!it || Math.hypot(it.x - me.pos.x, it.y + me.pos.z) > 1.3)) { ctx.enterVehicle(v); return; }
    { const lf = !v && col.liftAt ? col.liftAt(me.pos.x, -me.pos.z, me.pos.y) : null; if (lf && (!it || Math.hypot(it.x - me.pos.x, it.y + me.pos.z) > 1.3)) { openLiftPick(lf); return; } }
    { const dr = !v ? doorFacing() : null; if (dr && (!it || Math.hypot(it.x - me.pos.x, it.y + me.pos.z) > 1.3)) { toggleDoor(dr); return; } }
    if (!v && !it && ctx.vehicles && ctx.vehicles.fullNear(me)) { hud.toast('Kendaraan penuh'); return; }
    if (!it) { startVault(); return; } // F juga untuk melompati jendela
    if (it.def.kind === 'crate') { openLoot(it); return; } // buka peti: panel inventaris (kiri) + isi peti (kanan)
    take(it);
  }
  // ---------- Panel loot (seperti PUBG): kiri inventaris, kanan isi peti / barang di sekitar, bergambar ----------
  const ENTRY_TYPE = { weapon: (k) => 'w_' + k, ammo: (k) => 'a_' + k, heal: (k) => 'h_' + k, vest: (k) => 'v' + k, helmet: (k) => 'm' + k, nade: (k) => 'g_' + k, bag: (k) => 'b' + k, fuel: () => 'jerry' };
  function vicinity() { const L = []; loot.near(me.pos.x, -me.pos.z, 2.6, (it) => { if (it.def.kind !== 'crate' && Math.abs((it.z || 0) - me.pos.y) < 1.3) L.push(it); }); return L.slice(0, 12); }
  function itemName(it) { return it.name || it.def.name || (it.def.w && WEAPONS[it.def.w].name) || it.type; }
  function lootModel() {
    const guns = [0, 1, 2].map((s) => { const w = me.weapons[s]; return w ? { slot: s, type: 'w_' + w.kind, name: WEAPONS[w.kind].name, att: attList(w), mag: w.mag, cap: magCap(w), ammo: me.ammo[WEAPONS[w.kind].ammo] || 0 } : { slot: s }; });
    const items = [];
    for (const [k, n] of Object.entries(me.ammo)) if (n > 0) items.push({ type: 'a_' + k, n, name: (ITEMS['a_' + k] ? ITEMS['a_' + k].name : k).replace(/ ×\d+$/, '') });
    for (const k of ['band', 'kit', 'drink']) if (me.heals[k] > 0) items.push({ type: 'h_' + k, n: me.heals[k], name: k === 'kit' ? 'P3K' : k === 'drink' ? 'Minuman energi' : 'Perban' });
    for (const [k, n] of Object.entries(me.nades || {})) if (n > 0) items.push({ type: 'g_' + k, n, name: NADES[k] ? NADES[k].name : k });
    if (me.fuel > 0) items.push({ type: 'jerry', n: me.fuel, name: 'Jeriken bensin' });
    for (const [k, n] of Object.entries(me.atts || {})) if (n > 0 && ATTACH[k]) items.push({ type: 'x_' + k, n, name: ATTACH[k].name }); // aksesori belum terpasang
    const gear = [{ type: me.vest ? 'v' + me.vest : null, name: me.vest ? armorText('vest', me.vest, me.vestHp) : 'Tanpa rompi' }, { type: me.helmet ? 'm' + me.helmet : null, name: me.helmet ? armorText('helmet', me.helmet, me.helmetHp) : 'Tanpa helm' }, { type: me.bag ? 'b' + me.bag : null, name: me.bag ? 'Tas lv.' + me.bag : 'Tanpa tas' }];
    const loot2 = st.crate ? crateEntries(st.crate.contents).map((e) => { const type = ENTRY_TYPE[e.t] ? ENTRY_TYPE[e.t](e.k) : 'crate'; return { type, name: e.text, rar: (ITEMS[type] || {}).rar || 0 }; })
      : vicinity().map((it) => ({ type: it.type, name: itemName(it), rar: it.def.rar || 0 }));
    return { title: st.crate ? 'Peti jarahan' : 'Di sekitar', guns, items, gear, loot: loot2, bagW: Math.round(bagWeight(me)), bagCap: bagCap(me) };
  }
  // buang barang dari inventaris ke tanah (klik kanan di panel): 'w:<slot>' senjata, 'a_<jenis>' satu pak peluru, 'h_<jenis>' penyembuh, 'g_<jenis>' granat
  // taruh rompi / helm / tas di tanah dekat kaki; rompi & helm membawa sisa daya tahannya (hp)
  function putGear(type, hp) {
    const d = ITEMS[type];
    if (!d) return;
    const up = me.pos.y > 0.5, a = Math.random() * Math.PI * 2, r = up ? 0 : 0.75, extra = { z: up ? me.pos.y : 0 };
    if (d.kind !== 'bag' && hp !== undefined && hp < armorMax(d.kind, d.lvl)) { extra.hp = hp; extra.name = armorText(d.kind, d.lvl, hp); }
    loot.add(type, me.pos.x + Math.cos(a) * r, -me.pos.z + Math.sin(a) * r, extra);
  }
  // senjata dilepas (dibuang / ditukar): aksesorinya dicopot — pindah ke senjata pengganti kalau cocok & slotnya kosong,
  // selain itu jatuh ke tanah sebagai barang terpisah; peluru lebih dari magasin biasa kembali ke cadangan
  function shedAtts(inst, to) {
    const at = inst.att;
    if (!at) return;
    const ta = to ? to.att || (to.att = {}) : null;
    for (const k of [at.scope ? 's' + at.scope : null, at.mag ? 'mag' : null]) {
      if (!k) continue;
      const A = ATTACH[k];
      if (ta && A.fits.includes(to.kind) && !(A.scope ? ta.scope : ta.mag)) { if (A.scope) ta.scope = A.scope; else ta.mag = true; }
      else putGear('x_' + k);
    }
    inst.att = null;
    const over = inst.mag - WEAPONS[inst.kind].mag;
    if (over > 0) { inst.mag -= over; const ak = WEAPONS[inst.kind].ammo; me.ammo[ak] = (me.ammo[ak] || 0) + over; }
  }
  function lootDrop(key) {
    if (!me.alive || me.down || me.state !== 'ground') return;
    const up = me.pos.y > 0.5, a = Math.random() * Math.PI * 2, r = up ? 0 : 0.75; // di lantai atas: tepat di kaki (jangan jatuh ke luar lantai)
    const put = (type, extra) => loot.add(type, me.pos.x + Math.cos(a) * r, -me.pos.z + Math.sin(a) * r, { z: up ? me.pos.y : 0, ...extra });
    let name = '';
    if (key.startsWith('w:')) {
      const s = +key.slice(2), w = me.weapons[s];
      if (!w || !ITEMS['w_' + w.kind]) return;
      me.weapons[s] = null;
      shedAtts(w, null); // aksesori jatuh terpisah di samping senjata
      put('w_' + w.kind, { mag: w.mag });
      name = WEAPONS[w.kind].name;
      if (me.cur === s) { // yang dibuang sedang dipegang: pindah ke senjata lain, atau tangan kosong
        st.firing = false; st.ads = false; st.burstLeft = 0;
        const o = [0, 1, 2].find((j) => me.weapons[j]);
        me.cur = -2; select(o === undefined ? -1 : o, true);
      }
    } else if (key.startsWith('a_')) {
      const k = key.slice(2), d = ITEMS[key], n = d ? Math.min(me.ammo[k] || 0, d.n) : 0;
      if (n <= 0) return;
      me.ammo[k] -= n;
      name = d.name.replace(/ ×\d+$/, '') + ' ×' + n;
      put(key, n === d.n ? {} : { n, name });
    } else if (key.startsWith('h_')) {
      const k = key.slice(2);
      if (!ITEMS[key] || !(me.heals[k] > 0)) return;
      if (st.healEnd) { hud.toast('Sedang dipakai'); return; }
      me.heals[k]--;
      put(key);
      name = ITEMS[key].name;
    } else if (/^x_(mag|s2|s4|s8)$/.test(key)) { // aksesori yang tersimpan di tas
      const k = key.slice(2);
      if (!(me.atts && me.atts[k] > 0)) return;
      me.atts[k]--;
      putGear(key);
      name = ATTACH[k].name;
    } else if (key.startsWith('x:')) { // lepas aksesori dari senjata: 'x:<slot>:<mag|s2|s4>' → jatuh ke tanah
      const [, s, k] = key.split(':'), w = me.weapons[+s], at = w && w.att;
      if (!at || !ATTACH[k]) return;
      if (st.reloadEnd && me.cur === +s) { hud.toast('Sedang isi ulang'); return; }
      if (k === 'mag') {
        if (!at.mag) return;
        at.mag = false;
        const over = w.mag - magCap(w); // peluru yang tidak muat lagi kembali ke cadangan
        if (over > 0) { w.mag -= over; const ak = WEAPONS[w.kind].ammo; me.ammo[ak] = (me.ammo[ak] || 0) + over; }
      } else { if (at.scope !== ATTACH[k].scope) return; at.scope = 0; st.ads = false; }
      putGear('x_' + k);
      name = ATTACH[k].name;
    } else if (/^[vm][1-3]$/.test(key)) { // rompi / helm yang sedang dipakai
      const k = key[0] === 'v' ? 'vest' : 'helmet';
      if ((me[k] | 0) !== +key[1]) return;
      name = armorText(k, me[k], me[k + 'Hp']);
      putGear(key, armorHp(me, k));
      me[k] = 0; me[k + 'Hp'] = undefined;
    } else if (/^b[1-3]$/.test(key)) { // tas: hanya kalau isinya masih muat tanpa tas
      const lvl = me.bag | 0;
      if (lvl !== +key[1]) return;
      me.bag = 0;
      if (bagWeight(me) > bagCap(me) + 0.01) { me.bag = lvl; hud.toast('Isi tas terlalu banyak · kurangi dulu sampai ' + bagCap({ bag: 0 })); return; }
      putGear(key);
      name = ITEMS[key].name;
    } else if (key === 'jerry') {
      if (!(me.fuel > 0)) return;
      me.fuel--;
      put('jerry');
      name = ITEMS.jerry.name;
    } else if (key.startsWith('g_')) {
      const k = key.slice(2);
      if (!ITEMS[key] || !(me.nades && me.nades[k] > 0)) return;
      me.nades[k]--;
      if (st.nade && st.nade.kind === k && !(me.nades[k] > 0)) nadeAbort();
      put(key);
      name = ITEMS[key].name;
    } else return;
    audio.click();
    hud.toast('Dibuang: ' + name);
  }
  // seret aksesori di panel: dari senjata ke senjata lain (key 'x:<slot>:<jenis>'), atau dari "Di sekitar" ke senjata tertentu
  function moveAtt(key, to) {
    const [, s, k] = key.split(':'), from = me.weapons[+s], dst = me.weapons[to], A = ATTACH[k];
    if (!from || !dst || !A || +s === to || !from.att) return;
    if (st.reloadEnd) { hud.toast('Sedang isi ulang'); return; }
    if (!A.fits.includes(dst.kind)) { hud.toast(A.name + ' tidak cocok untuk ' + WEAPONS[dst.kind].name); return; }
    const da = dst.att || (dst.att = {});
    if (k === 'mag') {
      if (!from.att.mag) return;
      if (da.mag) { hud.toast(WEAPONS[dst.kind].name + ' sudah memakai magasin panjang'); return; }
      from.att.mag = false; da.mag = true;
      const over = from.mag - magCap(from); // peluru yang tidak muat lagi kembali ke cadangan
      if (over > 0) { from.mag -= over; const ak = WEAPONS[from.kind].ammo; me.ammo[ak] = (me.ammo[ak] || 0) + over; }
    } else {
      if (from.att.scope !== A.scope) return;
      const old = da.scope | 0; // scope di senjata tujuan: ditukar kalau cocok, kalau tidak jatuh ke tanah
      da.scope = A.scope;
      from.att.scope = old && ATTACH['s' + old].fits.includes(from.kind) ? old : 0;
      if (old && !from.att.scope) putGear('x_s' + old);
      st.ads = false;
    }
    audio.click();
    hud.toast(A.name + ' → ' + WEAPONS[dst.kind].short);
  }
  function takeTo(i, slot) { // aksesori di tanah diseret ke senjata tertentu
    if (st.crate) return;
    const it = vicinity()[i];
    if (!it || it.def.kind !== 'att') return;
    const r = applyItem(me, it, { attSlot: slot });
    if (!r) { hud.toast(me.weapons[slot] ? 'Tidak cocok atau sudah terpasang di ' + WEAPONS[me.weapons[slot].kind].name : 'Slot kosong'); return; }
    loot.remove(it);
    if (r.swap) putGear(r.swap.type, r.swap.hp);
    audio.pickup();
    hud.toast('Dipasang: ' + r.text);
  }
  function bagTo(type, slot) { // aksesori di tas diseret ke senjata
    const k = type.slice(2);
    if (!ITEMS[type] || !(me.atts && me.atts[k] > 0)) return;
    const r = applyItem(me, { type, def: ITEMS[type] }, { attSlot: slot });
    if (!r) { hud.toast(me.weapons[slot] ? 'Tidak cocok atau sudah terpasang di ' + WEAPONS[me.weapons[slot].kind].name : 'Slot kosong'); return; }
    me.atts[k]--;
    if (r.swap) { const ok = r.swap.type.slice(2); me.atts[ok] = (me.atts[ok] || 0) + 1; } // scope lama kembali ke tas
    audio.pickup();
    hud.toast('Dipasang: ' + r.text);
  }
  function stashAtt(key) { // aksesori di senjata diseret ke tas: dilepas dan disimpan (tas penuh → jatuh ke tanah)
    const [, s, k] = key.split(':'), w = me.weapons[+s], at = w && w.att;
    if (!at || !ATTACH[k] || (k === 'mag' ? !at.mag : at.scope !== ATTACH[k].scope)) return;
    if (st.reloadEnd && me.cur === +s) { hud.toast('Sedang isi ulang'); return; }
    if (k === 'mag') { at.mag = false; const over = w.mag - magCap(w); if (over > 0) { w.mag -= over; const ak = WEAPONS[w.kind].ammo; me.ammo[ak] = (me.ammo[ak] || 0) + over; } }
    else { at.scope = 0; st.ads = false; }
    me.atts ||= {};
    me.atts[k] = (me.atts[k] || 0) + 1;
    if (bagWeight(me) > bagCap(me) + 0.01) { me.atts[k]--; putGear('x_' + k); hud.toast('Tas penuh · ' + ATTACH[k].name + ' dijatuhkan'); }
    else hud.toast(ATTACH[k].name + ' disimpan di tas');
    audio.click();
  }
  const lootH = { icon: itemIcon, take: (i) => lootTake(i), takeAll: () => lootTakeAll(), close: () => closeLoot(true), drop: (k) => lootDrop(k), moveAtt, takeTo, bagTo, stashAtt };
  function openLoot(crate) {
    st.crate = crate || null;
    st.lootUI = true;
    st.firing = false; st.ads = false;
    if (locked()) document.exitPointerLock();
    audio.pickup();
    hud.lootPanel(lootModel(), lootH);
  }
  function closeLoot(relock) {
    st.lootUI = false;
    st.crate = null;
    hud.lootPanel(null);
    if (relock && ctx.playing()) ctx.lock();
  }
  function lootTake(i) {
    if (st.crate) return crateTake(i);
    const it = vicinity()[i];
    if (!it) return false;
    const before = it.alive;
    take(it);
    return before && !it.alive;
  }
  function lootTakeAll() { // hanya dari sumber yang sedang dibuka (peti ini, atau barang di sekitar)
    const src = st.crate;
    for (let guard = 0; guard < 30 && st.lootUI && st.crate === src; guard++) {
      const n = st.crate ? crateEntries(st.crate.contents).length : vicinity().length;
      let took = false;
      for (let i = 0; i < n && !took; i++) took = lootTake(i);
      if (!took) break;
    }
  }
  function crateTake(i) {
    const it = st.crate, e = it && crateEntries(it.contents)[i];
    if (!e) return false;
    const r = takeCrateEntry(me, it.contents, e, { replaceSlot: me.cur === 0 || me.cur === 1 ? me.cur : 0 });
    if (!r) { hud.toast(e.t === 'weapon' ? 'Slot senjata penuh' : e.t === 'vest' || e.t === 'helmet' || e.t === 'bag' ? 'Sudah punya yang setara atau lebih baik' : 'Tas penuh'); return false; }
    if (r.dropped) { shedAtts(r.dropped, me.weapons[r.slot]); const up = me.pos.y > 0.5; loot.add('w_' + r.dropped.kind, me.pos.x + (up ? 0 : 0.6), -me.pos.z + (up ? 0 : 0.4), { z: up ? me.pos.y : 0, mag: r.dropped.mag }); } // senjata lama jatuh dengan isi magasinnya; aksesorinya pindah ke senjata baru atau jatuh terpisah
    audio.pickup();
    me.looted = (me.looted || 0) + 1;
    hud.toast('Diambil: ' + r.text);
    if (r.slot !== undefined && (me.cur < 0 || me.cur === r.slot || !me.weapons[me.cur])) { me.cur = -2; select(r.slot, true); }
    if (crateEmpty(it.contents)) { loot.remove(it); st.crate = null; }
    return true;
  }
  function nearVehicle() { return ctx.vehicles ? ctx.vehicles.nearestFor(me) : null; }
  function take(it, auto) {
    const replaceSlot = me.cur === 0 || me.cur === 1 ? me.cur : 0;
    const r = applyItem(me, it, { replaceSlot });
    if (!r) { if (!auto) hud.toast(it.def.kind === 'heal' || it.def.kind === 'ammo' || it.def.kind === 'nade' || it.def.kind === 'fuel' || it.def.kind === 'att' ? 'Tas penuh' : 'Sudah punya yang setara atau lebih baik'); return; }
    if (!r.keep) loot.remove(it);
    if (r.swap) putGear(r.swap.type, r.swap.hp); // rompi / helm / tas lama jatuh ke tanah
    if (r.dropped) { shedAtts(r.dropped, me.weapons[r.slot]); const up = me.pos.y > 0.5; loot.add('w_' + r.dropped.kind, me.pos.x + (up ? 0 : 0.6), -me.pos.z + (up ? 0 : 0.4), { z: up ? me.pos.y : 0, mag: r.dropped.mag }); } // senjata lama jatuh dengan isi magasinnya; aksesorinya pindah ke senjata baru atau jatuh terpisah
    audio.pickup();
    me.looted = (me.looted || 0) + 1; // statistik pertandingan (misi)
    hud.toast('Diambil: ' + r.text);
    if (r.slot !== undefined && (me.cur < 0 || me.cur === r.slot || !me.weapons[me.cur])) { me.cur = -2; select(r.slot, true); }
  }
  function setProne(on, toCrouch) { // tiarap ↔ berdiri/jongkok; transisi 0,6 dtk (tidak bisa menembak/bergerak cepat)
    if (me.state !== 'ground' || !me.grounded || on === st.prone) return;
    st.prone = on;
    st.crouch = !on && !!toCrouch;
    st.stanceT = ctx.now() + 0.6;
    st.sprint = false;
    audio.step(0.12);
  }
  function jump() {
    if (me.state !== 'ground' || st.lift) return;
    if (st.swim) { keys.up = 1; return; } // berenang: tahan Spasi = naik ke permukaan
    if (st.prone) { setProne(false, true); return; }
    if (st.crouch) { st.crouch = false; return; }
    if (me.grounded && startVault()) return;
    if (me.grounded) { me.vy = 5.2; me.grounded = false; }
  }
  // lompat lewat jendela / melewati perabot rendah (seperti PUBG): setinggi lutut terhalang, setinggi dada tembus
  const vaultOut = { b: -2 };
  function vaultSpot() {
    if (me.state !== 'ground' || !me.grounded || st.swim || st.prone || st.vault) return null;
    const fx = Math.sin(st.yaw), fy = -Math.cos(st.yaw), x = me.pos.x, y = -me.pos.z, h = me.pos.y;
    const low = col.ray(x, y, h + 0.45, fx, fy, 0, 1.3, vaultOut);
    if (low >= 1.3 || col.ray(x, y, h + 1.55, fx, fy, 0, low + 1.6, vaultOut) < low + 1.2) return null;
    const d = low + 0.8, lx = x + fx * d, ly = y + fy * d;
    if (h > 6 && h - col.floorAt(lx, ly, h) > 6) return null; // parapet atap menara: tidak bisa melompat ke bawah
    return col.blocked(lx, ly, RAD, h) ? null : [lx, ly];
  }
  // ---------- Lift lobi menara ↔ atap (map/collide.js liftAt): layar meredup, lift berjalan, muncul di depan pintu lift ----------
  let fadeEl = null;
  function fade(k, text) {
    if (!fadeEl) {
      fadeEl = document.createElement('div');
      fadeEl.style.cssText = 'position:fixed;inset:0;background:#07080b;opacity:0;pointer-events:none;z-index:30;display:flex;align-items:center;justify-content:center;color:#e9e4da;font:600 1.1rem/1.4 system-ui,sans-serif;letter-spacing:.08em';
      document.body.appendChild(fadeEl);
    }
    fadeEl.style.opacity = String(k);
    fadeEl.style.display = k > 0.001 ? 'flex' : 'none';
    if (text !== undefined && fadeEl.textContent !== text) fadeEl.textContent = text;
  }
  // Panel pilih lantai (F di pintu lift): W/S atau gulir = pilih, F/Spasi/Enter = berangkat, Esc/Q = batal.
  // Tingkat: 0 lobi, 1..n lantai (L.floors), n + 1 atap. Nomor lantai Indonesia: lobi = lantai 1.
  let pickEl = null;
  const levelName = (L, lv) => (lv <= 0 ? 'Lobi' : lv > L.floors.length ? 'Atap' : 'Lantai ' + (Math.round(L.floors[lv - 1] / (L.fh || 3.7)) + 1));
  function drawPick() {
    const P = st.liftPick;
    if (!pickEl) {
      pickEl = document.createElement('div');
      pickEl.style.cssText = 'position:fixed;right:6%;top:50%;transform:translateY(-50%);z-index:25;min-width:13rem;padding:.8rem 1rem;border-radius:.6rem;background:rgba(14,16,24,.86);border:1px solid rgba(210,159,82,.55);color:#e9e4da;font:500 .95rem/1.5 system-ui,sans-serif;pointer-events:none';
      document.body.appendChild(pickEl);
    }
    if (!P) { pickEl.style.display = 'none'; return; }
    const n = P.L.floors.length + 1, lo = Math.max(0, Math.min(n - 8, P.sel - 4)), hi = Math.min(n, lo + 8);
    let h = '<div style="font-weight:700;letter-spacing:.12em;color:#D29F52;margin-bottom:.35rem">LIFT</div>';
    if (hi < n) h += '<div style="opacity:.45">⋮</div>';
    for (let lv = hi; lv >= lo; lv--) h += `<div style="padding:.05rem .45rem;border-radius:.3rem;${lv === P.sel ? 'background:#D29F52;color:#14161e;font-weight:700' : ''}">${lv === P.sel ? '▸ ' : ''}${levelName(P.L, lv)}${lv === P.cur ? ' · di sini' : ''}</div>`;
    if (lo > 0) h += '<div style="opacity:.45">⋮</div>';
    h += '<div style="margin-top:.45rem;font-size:.78rem;opacity:.7">W/S pilih · F naik · Esc batal</div>';
    pickEl.innerHTML = h;
    pickEl.style.display = 'block';
  }
  function openLiftPick(lf) {
    if (st.lift || me.down) return;
    const n = lf.L.floors.length + 1;
    st.liftPick = { L: lf.L, cur: lf.level, sel: lf.level === 0 ? n : 0, x: me.pos.x, y: -me.pos.z }; // dari lobi: atap dulu; dari atas: lobi
    keys.fwd = keys.back = keys.left = keys.right = 0;
    Object.assign(st, { ads: false, firing: false, sprint: false });
    audio.click();
    drawPick();
  }
  function closeLiftPick() { st.liftPick = null; drawPick(); }
  function liftPickKey(e) {
    const P = st.liftPick, n = P.L.floors.length + 1;
    const ud = e.code === 'KeyW' || e.code === 'ArrowUp' ? 1 : e.code === 'KeyS' || e.code === 'ArrowDown' ? -1 : 0;
    if (ud) { // W/S yang masih ditahan dari berjalan ke pintu lift (ulangan otomatis) diabaikan sampai ditekan baru; sesudahnya tahan = gulir cepat
      e.preventDefault();
      if (e.repeat && !P.fresh) return;
      P.fresh = true;
      P.sel = Math.max(0, Math.min(n, P.sel + ud));
      drawPick();
    }
    else if (!e.repeat && (e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (P.sel === P.cur) closeLiftPick(); else { const to = P.sel; closeLiftPick(); startLift(P.L, P.cur, to); } }
    else if (e.code === 'Escape' || e.code === 'KeyQ' || e.code === 'Backspace') { e.preventDefault(); closeLiftPick(); if (e.code === 'Escape') { escRelock = true; st.wantLock = true; st.escAt = performance.now(); relockLoop(); } }
  }
  function startLift(L, from, to) {
    if (st.lift || me.down) return;
    const z0 = col.liftSpot(L, from).z, z1 = col.liftSpot(L, to).z, ride = Math.min(2.6, 0.9 + Math.abs(z1 - z0) / 70); // lama perjalanan (dtk)
    st.lift = { L, to, up: z1 > z0, t: 0, ride, moved: false };
    Object.assign(st, { ads: false, firing: false, sprint: false, crouch: false, prone: false });
    nadeAbort();
    audio.door();
  }
  function liftStep(dt) { // 0,35 dtk meredup → berjalan (layar gelap) → pindah → 0,4 dtk terang kembali
    const R = st.lift, FO = 0.35, FI = 0.4;
    R.t += dt;
    me.vel.set(0, 0); me.moveSpeed = 0; st.prompt = null; me.vy = 0; me.grounded = true;
    if (R.t >= FO && !R.moved) {
      const to = col.liftSpot(R.L, R.to);
      me.pos.set(to.x, to.z, -to.y);
      st.yaw = to.yaw; st.pitch = -0.05; st.floorY = to.z; st.camD = 0;
      R.moved = true;
    }
    const k = R.t < FO ? R.t / FO : R.t < FO + R.ride ? 1 : 1 - (R.t - FO - R.ride) / FI;
    fade(Math.max(0, Math.min(1, k)), (R.up ? '▲  ' : '▼  ') + levelName(R.L, R.to).toUpperCase());
    if (!R.ding && R.t >= FO + R.ride) { R.ding = true; audio.pickup(); }
    if (R.t >= FO + R.ride + FI) { st.lift = null; fade(0); }
  }
  function startVault() {
    const v = vaultSpot();
    if (!v) return false;
    st.vault = { t: 0, x0: me.pos.x, y0: -me.pos.z, x1: v[0], y1: v[1], h0: me.pos.y };
    Object.assign(st, { ads: false, sprint: false, crouch: false });
    audio.step(0.16);
    return true;
  }

  // ---------- Kamera ----------
  function aimDir(out) { return out.set(Math.sin(st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), Math.cos(st.yaw) * Math.cos(st.pitch)); }
  function placeCamera(dt) {
    const p = me.pos;
    camera.rotation.order = 'YXZ';
    const pitch = st.pitch + st.recoilP, yaw = st.yaw + st.recoilY;
    if (me.state === 'plane' && st.plane) {
      aimDir(fwd);
      camera.position.copy(st.plane).addScaledVector(fwd, -48).add(tmp.set(0, 8, 0));
      camera.lookAt(st.plane);
      return;
    }
    if (!me.alive && st.spec && st.spec.alive) { specCamera(dt); return; }
    if (drv()) { driveCamera(dt); return; }
    if (st.inAir && (me.state === 'fall' || me.state === 'chute')) { airCamera(dt, pitch, yaw); return; }
    const lc = me.state === 'ground' && st.landCam > 0 && !st.tpp; // baru mendarat: orang ketiga sebentar lalu ke mata
    if (me.state === 'fall' || me.state === 'chute' || me.state === 'dead' || st.tpp || lc) {
      aimDir(fwd);
      const hor = me.state === 'ground';
      const dist = me.state === 'dead' ? 5 : lc ? (st.landCam < 0.25 ? 0.3 : LAND.camD) : hor ? 2.6 : 6.5;
      right.set(-Math.cos(st.yaw), 0, Math.sin(st.yaw));
      const pivot = tmp.set(p.x, p.y + (me.state === 'dead' ? 0.6 : st.prone && hor ? 0.75 : 1.6), p.z);
      let d = dist, wall = false;
      { // jangan menembus dinding (sinar tepat, aman untuk dinding tipis rumah)
        tmp2.copy(fwd).multiplyScalar(-dist).addScaledVector(right, hor ? 0.6 : 0);
        const len = tmp2.length(), t = col.ray(pivot.x, -pivot.z, pivot.y, tmp2.x / len, -tmp2.z / len, tmp2.y / len, len);
        if (t < len) wall = true, d = Math.max(0.12, (t - 0.3) * dist / len); // mepet dinding/tangga: kamera boleh sangat dekat (karakter disembunyikan), tidak menembus ke balik dinding
      }
      st.camD = st.camD ? st.camD + (d - st.camD) * (1 - Math.exp(-dt * (d < st.camD && (wall || !lc) ? 30 : 5))) : d; // kamera baru mendarat bergerak pelan, KECUALI terhalang dinding (dulu ikut pelan → sempat menembus ke dalam rumah)
      camera.position.copy(pivot).addScaledVector(fwd, -st.camD).addScaledVector(right, hor ? 0.6 * st.camD / dist : 0);
      if (st.swim && !st.dive && camera.position.y < 0.5 + (st.wS - WATER_S)) camera.position.y = 0.5 + (st.wS - WATER_S); // berenang: kamera tetap di atas permukaan air
      if (st.swim && st.dive) { const bed = st.wLake ? -col.waterDepth(camera.position.x, -camera.position.z) : st.wBed; if (camera.position.y < bed + 0.35) camera.position.y = bed + 0.35; } // menyelam: kamera tidak menembus dasar
      if (st.flood && !st.swim && camera.position.y < st.wS + 0.25) camera.position.y = st.wS + 0.25; // mengarungi banjir: kamera tidak masuk air
      camera.rotation.set(pitch, yaw + Math.PI, 0);
      return;
    }
    const bob = me.grounded ? Math.sin(char.rig.phase * 2) * 0.03 * Math.min(1, me.moveSpeed / 6) * (st.ads ? 0.3 : 1) : 0;
    st.eye = (st.eye ?? EYE) + ((st.prone ? EYE_PRONE : st.crouch ? EYE_CROUCH : EYE) - (st.eye ?? EYE)) * (1 - Math.exp(-dt * (st.prone ? 6 : 12)));
    camera.position.set(p.x, p.y + st.eye + bob, p.z);
    if (st.flood && !st.swim && camera.position.y < st.wS + 0.2) camera.position.y = st.wS + 0.2; // tiarap di banjir dangkal: kepala di atas air
    camera.rotation.set(pitch, yaw + Math.PI, 0);
    if (st.shake > 0) { camera.rotation.x += (Math.random() - 0.5) * st.shake * 0.05; camera.rotation.y += (Math.random() - 0.5) * st.shake * 0.05; st.shake = Math.max(0, st.shake - dt * 2.5); }
  }

  // Kamera udara (orang ketiga): jarak/FOV mengikuti gaya terjun (meluncur → menjauh & melebar, menukik → lebih jauh lagi),
  // miring halus mengikuti belokan badan, guncang angin halus (sinus, bukan acak), tertinggal sedikit ke samping saat belok.
  // Nilai pegas diambil dari pose udara karakter (char.rig.A.S, map/rigair.js: kanal 0 track, 1 dive, 3 bank).
  function airCamera(dt, pitch, yaw) {
    const p = me.pos, ch = me.state === 'chute', A = char.rig.A, S = A && A.on ? A.S : null;
    const trk = S ? clamp(S[0], 0, 1.2) : 0, dv = S ? clamp(S[2], 0, 1.2) : 0, bank = S ? clamp(S[6], -1.2, 1.2) : 0;
    const spd = me.pose.airSpd || 0, wk = clamp(spd / 60, 0, 1.3), wk2 = wk * wk;
    aimDir(fwd);
    right.set(-Math.cos(st.yaw), 0, Math.sin(st.yaw));
    const ct = st.chuteT >= 0 ? st.chuteT : 5, dep = ch ? 1 - sstep(0.6, 2.2, ct) : 0; // baru membuka: kamera sedikit menjauh
    const dist = ch ? AIRCAM.chuteD + (AIRCAM.deployD - AIRCAM.chuteD) * dep : AIRCAM.fallD + AIRCAM.trackD * trk * (1 - dv) + AIRCAM.diveD * dv;
    const pivot = tmp.set(p.x, p.y + (ch ? AIRCAM.chuteH : AIRCAM.fallH), p.z).addScaledVector(right, -AIRCAM.lag * bank);
    let d = dist;
    { // tidak menembus atap/dinding (dekat tanah)
      tmp2.copy(fwd).multiplyScalar(-dist);
      const len = tmp2.length(), t = col.ray(pivot.x, -pivot.z, pivot.y, tmp2.x / len, -tmp2.z / len, tmp2.y / len, len);
      if (t < len) d = Math.max(0.5, (t - 0.3) * dist / len);
    }
    st.camD = st.camD ? st.camD + (d - st.camD) * (1 - Math.exp(-dt * (d < st.camD - 0.5 && d < dist ? 20 : AIRCAM.rate))) : d;
    camera.position.copy(pivot).addScaledVector(fwd, -st.camD);
    { // pegas vertikal (sentakan kanopi)
      const w = 2 * Math.PI * 1.1, k = Math.min(dt, 0.05);
      st.cjv = (st.cjv || 0) + (-w * w * (st.cjy || 0) - 2 * 0.6 * w * (st.cjv || 0)) * k;
      st.cjy = (st.cjy || 0) + st.cjv * k;
      camera.position.y += st.cjy;
    }
    const tt = ctx.now(), a = AIRCAM.shake * wk2 * (ch ? 0.2 : 1);
    camera.position.y += AIRCAM.bob * wk2 * (ch ? 0.2 : 1) * Math.sin(tt * 31);
    const roll = clamp(-(ch ? AIRCAM.rollChute : AIRCAM.roll) * bank, -AIRCAM.rollMax, AIRCAM.rollMax);
    camera.rotation.set(pitch + a * Math.sin(tt * 23.1) * Math.sin(tt * 7.3 + 1), yaw + Math.PI + a * Math.sin(tt * 19.7 + 2) * Math.sin(tt * 5.9), roll);
    const fovT = ch ? AIRCAM.chuteFov - AIRCAM.punch * sstep(0.45, 0.6, ct) * (1 - sstep(0.6, 1.4, ct)) : AIRCAM.fov + AIRCAM.trackFov * trk * (1 - dv) + AIRCAM.diveFov * dv;
    st.airFov = (st.airFov || 75) + (fovT - (st.airFov || 75)) * (1 - Math.exp(-dt * AIRCAM.fovRate));
  }

  // Menonton (pemain sudah tersingkir): V = orang pertama (mata yang ditonton, specEye) ⇄ orang ketiga di atas bahunya.
  // Orang ketiga bawaan "ikut": selama mouse diam ±1,2 dtk kamera berputar pelan ke arah hadap/laju yang ditonton (melihat
  // apa yang ia lihat); C = bebas (mouse saja). Orang pertama saat ia di kendaraan / di udara / tumbang / berenang:
  // sementara orang ketiga (diberitahukan sekali), kembali ke matanya setelah ia berjalan lagi.
  function specCamera(dt) {
    const t = st.spec, why = st.specFP ? fpWhy(t) : '';
    if (why !== st.fpWhy) { st.fpWhy = why; if (why) hud.flash('Orang ketiga sementara · ' + why); }
    if (st.specFP && !why) { specEye(dt, t); return; }
    if (st.fpOf === t) st.camD = 0.6; // keluar dari mata: kamera mundur pelan ke belakang bahu
    const p = t.pos, inVeh = t.state === 'drive', dist = inVeh ? 7.5 : t.state === 'ground' ? 3.6 : 7;
    if (!st.specFree && ctx.now() - st.lookT > 1.2) {
      const ty = inVeh && t.vehicle ? t.vehicle.yaw : t.yaw;
      if (ty === ty) st.yaw += wrap(ty - st.yaw) * (1 - Math.exp(-dt * 2.6));
      st.pitch += ((inVeh ? -0.2 : -0.13) - st.pitch) * (1 - Math.exp(-dt * 2));
    }
    aimDir(fwd);
    right.set(-Math.cos(st.yaw), 0, Math.sin(st.yaw));
    const side = t.state === 'ground' && !t.down ? 0.55 : 0; // geser ke bahu kanan supaya yang ditonton tidak menutupi tengah layar
    const pivot = tmp.set(p.x, inVeh ? (t.sitY || 0) + 1.6 : p.y + (t.down || t.prone ? 0.8 : 1.65), p.z);
    tmp2.copy(fwd).multiplyScalar(-dist).addScaledVector(right, side);
    const len = tmp2.length();
    let d = dist;
    const tw = col.ray(pivot.x, -pivot.z, pivot.y, tmp2.x / len, -tmp2.z / len, tmp2.y / len, len);
    if (tw < len) d = Math.max(0.6, (tw - 0.3) * dist / len);
    st.camD = st.camD ? st.camD + (d - st.camD) * (1 - Math.exp(-dt * (d < st.camD ? 30 : 5))) : d;
    camera.position.copy(pivot).addScaledVector(fwd, -st.camD).addScaledVector(right, side * st.camD / dist);
    if (camera.position.y < 0.4) camera.position.y = 0.4;
    camera.rotation.set(st.pitch, st.yaw + Math.PI, 0);
  }
  // alasan yang ditonton tidak bisa dilihat dari matanya ('' = bisa); pendaratan dihitung masih di udara
  function fpWhy(t) {
    if (t.state === 'drive') return 'di kendaraan';
    if (t.state !== 'ground' || (t.landAt != null && ctx.now() - t.landAt < 0.7)) return 'di udara';
    return t.down ? 'tumbang' : t.swim ? 'berenang' : '';
  }
  // Menonton orang pertama: kamera di mata yang ditonton (tinggi menurut sikap × skala badannya, ayun langkah seperti
  // pemain). Arah = bidikannya ke sasaran (persis arah tembakannya sebelum sebaran, bots.js aim) atau, saat tidak membidik,
  // arah hadap badannya (dihaluskan; ditahan 0,5 dtk setelah tembakan terakhir); ganti sasaran / mulai membidik → selisih
  // arah memudar ±0,1 dtk. Badannya tidak digambar (fpCam), view-model mengikuti senjata & gerakannya (specView).
  function specEye(dt, t) {
    const spd = t.moveSpeed || 0, first = st.fpOf !== t, y0 = st.fpY, p0 = st.fpP;
    const d = ctx.botAim ? ctx.botAim(t, tmp, tmp2) : null, key = d ? t.ai.target : null;
    const shot = st.fpShotN, sy = shot ? Math.atan2(st.fpShot.x, st.fpShot.z) : 0, sp = shot ? Math.asin(clamp(st.fpShot.y, -1, 1)) : 0;
    st.fpShotN = false;
    if (d) {
      const yaw = Math.atan2(d.x, d.z), pitch = Math.asin(clamp(d.y, -1, 1));
      if (shot) { st.fpOy = wrap(sy - yaw); st.fpOp = sp - pitch; } // menembak frame ini: tepat arah tembakannya (sasaran/sikap bisa bergeser sesudahnya)
      else if (first) st.fpOy = st.fpOp = 0;
      else {
        if (key !== st.fpKey) { st.fpOy = wrap(st.fpY - yaw); st.fpOp = st.fpP - pitch; }
        const k = Math.exp(-dt * 10);
        st.fpOy *= k; st.fpOp *= k;
      }
      st.fpY = yaw + st.fpOy; st.fpP = pitch + st.fpOp;
    } else if (shot) { st.fpY = sy; st.fpP = sp; }
    else if (first) { st.fpY = t.yaw; st.fpP = -0.06; }
    else if (ctx.now() - (t.lastShot ?? -99) > 0.5) { st.fpY += wrap(t.yaw - st.fpY) * (1 - Math.exp(-dt * 8)); st.fpP += (-0.06 - st.fpP) * (1 - Math.exp(-dt * 6)); } // baru menembak (sasaran tumbang/hilang): arah ditahan sebentar
    st.fpKey = key;
    st.fpAim = !!d && !t.reloadEnd && !t.healEnd && spd < 5.6; // membidik (ADS): ada sasaran terlihat & bisa menembak
    // gerak arah pandang → ayunan senjata view-model (setara gerak mouse pemain, sensitivitas bawaan)
    st.fpDx = first ? 0 : clamp(-wrap(st.fpY - y0) / 0.0022, -80, 80); st.fpDy = first ? 0 : clamp(-(st.fpP - p0) / 0.0022, -80, 80);
    const crouch = t.crouch || !!t.healEnd || !!t.reviving, eh = (t.prone ? EYE_PRONE : crouch ? EYE_CROUCH : EYE) * (t.look ? t.look.scale : 1);
    st.fpEye = first ? eh : st.fpEye + (eh - st.fpEye) * (1 - Math.exp(-dt * (t.prone ? 6 : 12)));
    if (spd > 0.05) st.fpPh = (st.fpPh || 0) + dt * Math.PI * 2 * (0.82 + 0.2 * spd); // fase langkah (map/rig.js)
    const bob = Math.sin((st.fpPh || 0) * 2) * 0.03 * Math.min(1, spd / 6) * (st.fpAim ? 0.3 : 1);
    camera.position.set(t.pos.x, t.pos.y + st.fpEye + bob, t.pos.z);
    camera.rotation.set(st.fpP, st.fpY + Math.PI, 0);
    st.yaw = st.fpY; st.pitch = st.fpP; // kompas; kembali ke orang ketiga dari arah ini
    st.fpNow = t;
  }
  // mulai / berhenti melihat dari mata a (null = berhenti): badannya disembunyikan (bots.js draw), view-model menyusul
  // senjatanya di specView; berhenti saat masih tersingkir → senjata disimpan
  function specFP(a) {
    if (st.fpOf) st.fpOf.fpCam = false;
    st.fpOf = a;
    st.fpKind = undefined; st.fpRel = 0; st.fpHeal = 0; st.fpShotN = false;
    if (a) { a.fpCam = true; st.fpPunch = a.lastPunch; } else if (!me.alive) vm.show(null);
  }
  // view-model saat menonton orang pertama: senjata, isi ulang, obat, tinju, bidik (ADS) & langkah yang ditonton (t);
  // tembakannya lewat specShot (main.js fire). Lengan memakai pakaiannya (skins.js wearVm). → hasil update() untuk
  // main.js: fp (gambar view-model), scoped, spec = { spread, ads } titik bidik HUD
  function specView(dt, now, t) {
    const look = t.wear || t.outfit;
    if (look && st.vmLook !== look) { wearVm(vm, look); st.vmLook = look; }
    const inst = t.cur >= 0 ? t.weapons[t.cur] : null, def = inst ? WEAPONS[inst.kind] : null, kind = inst && !t.reviving ? inst.kind : null; // memulihkan rekan: senjata diturunkan
    if (kind !== st.fpKind) { st.fpKind = kind; vm.show(kind); st.fpRel = 0; }
    if (t.reloadEnd && t.reloadEnd !== st.fpRel && kind) { st.fpRel = t.reloadEnd; vm.reload(Math.max(0.2, t.reloadEnd - now), Math.max(1, magCap(inst) - inst.mag)); }
    if (t.healEnd && t.healEnd !== st.fpHeal) { st.fpHeal = t.healEnd; vm.heal(t.ai.healKind || 'band', Math.max(0.2, t.healEnd - now)); }
    if (t.lastPunch !== st.fpPunch) { st.fpPunch = t.lastPunch; vm.punch(); }
    const ads = st.fpAim && !!kind, scoped = ads && hasScope(inst), spd = t.moveSpeed || 0;
    const crouch = t.crouch || !!t.healEnd || !!t.reviving;
    const tuck = kind && !ads && now - (t.lastShot ?? -99) > 0.3 ? clamp((/pistol|revolver/.test(kind) ? 0.7 : 0.95) - col.ray(t.pos.x, -t.pos.z, t.pos.y + (t.prone ? 0.35 : crouch ? 1.0 : 1.5), Math.sin(st.fpY) * Math.cos(st.fpP), -Math.cos(st.fpY) * Math.cos(st.fpP), Math.sin(st.fpP), 1), 0, 0.4) / 0.4 : 0;
    vm.update({ dt, tuck, reloading: !!t.reloadEnd, healing: !!t.healEnd, ads, moving: Math.min(1, spd / 5), sprint: !ads && spd > 4.6, mdx: st.fpDx, mdy: st.fpDy, grounded: true, scoped, fov: camera.fov, zoom: inst ? inst.zoom : 8, att: inst ? inst.att : null, mag: inst ? inst.mag : -1, fists: !inst && !t.healEnd && !t.reviving });
    st.mdx = st.mdy = 0;
    camera.fov += ((ads ? adsFov(inst) : 75) - camera.fov) * (1 - Math.exp(-dt * 14));
    camera.updateProjectionMatrix();
    return { fp: true, scoped, spec: { spread: def ? (ads ? def.ads : def.spread * (spd > 1 ? def.move : 1)) : 1.5, ads: ads ? (vm.opticOn ? 'optic' : 'iron') : '' } };
  }

  // Kamera kendaraan: kejar dari belakang (mouse = lihat sekeliling, kembali ke belakang sendiri saat mouse diam)
  // atau kursi pengemudi (V).
  function driveCamera(dt) {
    const v = me.vehicle, T = v.def, now = ctx.now(), idle = now - st.lookT > (st.vfp ? 0.6 : 1.1);
    const fighting = st.vArmed && (st.ads || st.firing || now - me.lastShot < 2.5); // sedang menembak: kamera tidak kembali ke belakang
    if (idle && !fighting && Math.abs(v.speed) > 2.5) { // ikuti arah laju (mundur → tetap menghadap depan kendaraan)
      st.yaw += wrap(v.yaw - st.yaw) * (1 - Math.exp(-dt * (st.vfp ? 5 : 2.6)));
      st.pitch += ((st.vfp ? -0.05 : -0.2) - st.pitch) * (1 - Math.exp(-dt * 2));
    }
    if (st.vfp) { const lim = isDriver() ? 1.9 : ARC_PASS; const rel = clamp(wrap(st.yaw - v.yaw), -lim, lim); st.yaw = v.yaw + rel; }
    const sh = st.shake > 0 ? st.shake : 0;
    st.shake = Math.max(0, st.shake - dt * 2.5);
    st.vLean += ((st.vArmed && st.ads ? 1 : 0) - st.vLean) * (1 - Math.exp(-dt * 8));
    camera.rotation.order = 'YXZ';
    if (st.vfp) {
      ctx.vehicles.eyeWorld(v, camera.position, me.seat);
      if (st.vLean > 0.01) { camera.position.x += Math.sin(st.yaw) * 0.16 * st.vLean; camera.position.z += Math.cos(st.yaw) * 0.16 * st.vLean; } // condong ke jendela saat membidik
      camera.rotation.set(st.pitch + st.recoilP + (Math.random() - 0.5) * sh * 0.05, st.yaw + Math.PI + (Math.random() - 0.5) * sh * 0.05, T.kind === 'bike' ? -v.leanA * 0.55 : -v.roll);
      return;
    }
    aimDir(fwd);
    const dist = T.camDist * st.vzoom * (1 + Math.min(0.25, Math.abs(v.speed) / 120)), up = T.kind === 'bus' ? 3.2 : T.kind === 'bike' ? 1.55 : 1.75;
    const pivot = tmp.set(v.x, up, -v.y);
    let d = dist;
    for (let s = 1; s < dist; s += 0.45) { // jangan menembus gedung
      tmp2.copy(pivot).addScaledVector(fwd, -s);
      if (tmp2.y < 0.4 || col.solidAt(tmp2.x, -tmp2.z, tmp2.y)) { d = Math.max(1.2, s - 0.5); break; }
    }
    st.camD = st.camD ? st.camD + (d - st.camD) * (1 - Math.exp(-dt * (d < st.camD ? 25 : 4))) : d;
    camera.position.copy(pivot).addScaledVector(fwd, -st.camD);
    camera.position.y = Math.max(0.5, camera.position.y);
    camera.rotation.set(st.pitch + st.recoilP + (Math.random() - 0.5) * sh * 0.04, st.yaw + st.recoilY + Math.PI + (Math.random() - 0.5) * sh * 0.04, 0);
  }

  // ---------- Gerak ----------
  function ground(dt, now) {
    if (st.lift) { liftStep(dt); return; }
    if (st.vault) { // sedang melompati jendela: lintasan melengkung 0,5 dtk, lalu jatuh/mendarat seperti biasa
      const V = st.vault, k = Math.min(1, (V.t += dt / 0.5)), e = k * k * (3 - 2 * k);
      me.pos.set(V.x0 + (V.x1 - V.x0) * e, V.h0 + Math.sin(Math.PI * k) * 0.95, -(V.y0 + (V.y1 - V.y0) * e));
      me.vel.set(0, 0);
      me.moveSpeed = 0;
      st.prompt = null;
      if (k >= 1) { st.vault = null; me.grounded = false; me.vy = 0; st.floorY = V.h0; }
      return;
    }
    const w = weapon();
    // air: dangkal (< 1,2 m) = mengarungi (kaki di dasar, jalan pelan, senjata tetap bisa dipakai); lebih dalam = berenang
    // (senjata disimpan). Menyelam: tahan C turun ±1,5 m/dtk sampai dekat dasar, lepas = bertahan (naik pelan),
    // tahan Spasi naik. Napas berkurang selama kepala di bawah air.
    // banjir (ctx.floodS = tinggi permukaan banjir di atas tanah, 0 = tidak ada): semua rumus relatif ke permukaan S dan
    // dasar bed, sehingga danau tanpa banjir (S = WATER_S, bed = −wdep) sama persis dengan dulu. Danau: dasar = −wdep;
    // darat: dasar = lantai di bawah kaki (lantai 2 di atas air = kering).
    const wdep = col.waterDepth(me.pos.x, -me.pos.z), fS = ctx.floodS ? ctx.floodS(me.pos.x, -me.pos.z) : 0, lake = wdep > 0;
    const S = lake ? Math.max(WATER_S, fS) : fS, dS = S - WATER_S;
    const bed = lake ? -wdep : fS > 0 ? col.floorAt(me.pos.x, -me.pos.z, me.pos.y) : 0;
    const dep = lake ? wdep + (S - WATER_S) : fS > 0 ? S - bed : 0, wet = dep >= WADE_D;
    st.wade = lake ? dep > 0 && !wet : dep > 0.15 && !wet;
    st.flood = !lake && dep > 0 ? dep : 0; // kedalaman banjir di kaki (laju mengarungi, sikap, kamera)
    st.wS = S; st.wBed = bed; st.wLake = lake;
    if (st.flood > 0.35 && st.prone && !me.down) { setProne(false); hud.flash('Air terlalu dalam'); } // tiarap ditolak di air > 0,35 m
    if (st.flood > 0.7 && st.crouch && !st.swim) { st.crouch = false; hud.flash('Air terlalu dalam'); } // jongkok ditolak di air > 0,7 m
    if (wet !== st.swim) {
      st.swim = wet;
      if (wet) { Object.assign(st, { prone: false, crouch: false, ads: false, firing: false, reloadEnd: 0, healEnd: 0, sprint: false, dive: false }); vm.show(null); audio.splash(0.6); hud.toast('Berenang · tahan C menyelam · tahan Spasi naik'); }
      else { st.dive = false; me.pos.y = bed; me.vy = 0; me.grounded = true; vm.show(w ? w.inst.kind : null); st.switchEnd = now + 0.6; }
    }
    const eyeUnder = st.swim && me.pos.y + EYE < S - 0.05;
    st.breath = eyeUnder ? Math.max(0, st.breath - dt / BREATH) : Math.min(1, st.breath + dt / 4);
    if (st.swim) {
      if (st.breath <= 0) combat.damage(me, 9 * dt, 'drown', null, null);
      const minY = bed - 1.0; // mata tetap ±0,6 m di atas dasar
      if (st.dive) {
        st.diveY = st.diveY ?? me.pos.y;
        st.diveY += (keys.up ? 2.0 : keys.dn ? -1.5 : 0.12) * dt;
        st.diveY = Math.max(minY, Math.min(SWIM_Y + dS, st.diveY));
        if (st.diveY >= SWIM_Y + dS - 0.02 && !keys.dn) st.dive = false; // sampai permukaan
      }
      const ty = st.dive ? st.diveY : SWIM_Y + dS;
      me.pos.y += (ty - me.pos.y) * (1 - Math.exp(-dt * 4));
      if (me.pos.y < minY) me.pos.y = minY;
      me.grounded = true; me.vy = 0;
      st.ads = false; st.firing = false;
    } else st.diveY = null;
    me.swim = st.swim; me.dive = st.swim && me.pos.y + EYE < -0.9 + dS; // > ±1 m di bawah permukaan: bot tidak melihat
    me.wS = st.swim && !lake ? S - 0.01 : undefined; // permukaan banjir untuk peluru (main.js fire); danau: 0,07 tetap
    let ix = keys.right - keys.left, iz = keys.fwd - keys.back;
    const il = Math.hypot(ix, iz);
    if (il > 1) { ix /= il; iz /= il; }
    // tumbang: hanya merangkak pelan (diam selama dipulihkan); memulihkan rekan: diam di tempat sambil menahan F
    if (me.down) { Object.assign(st, { prone: true, crouch: false, ads: false, firing: false, sprint: false, reloadEnd: 0, healEnd: 0, revive: null }); if (st.nade) nadeAbort(); }
    if (st.revive) { const t = ctx.reviveTarget(); if (t !== st.revive || st.swim || me.down || st.vault) st.revive = null; }
    if (ctx.reviveHold && (st.revive || me.reviving)) ctx.reviveHold(st.revive, !!st.revive);
    if (!!st.revive !== !!st.revOn && !me.down) { st.revOn = !!st.revive; vm.show(st.revOn || !w ? null : w.inst.kind); if (!st.revOn) st.switchEnd = now + 0.45; } // memulihkan: senjata diturunkan
    const healing = !!st.healEnd, sprint = st.sprint && iz > 0 && !st.ads && !healing && !st.crouch && !st.prone;
    if (sprint && st.firing) st.sprint = false;
    const lk = ctx.modeLock ? ctx.modeLock() : 0; // mode arena: bit 1 = tidak boleh bergerak, bit 2 = tidak boleh menembak (hitung mundur)
    const spK = lk & 1 ? 0 : st.revive ? 0 : me.down ? (me.reviver && me.reviver.reviving === me ? 0 : 0.8) : 1; // pengali kecepatan (tumbang merangkak 0,9 m/dtk)
    const sp = spK * (st.swim ? (st.dive ? SPEED.dive : st.sprint && iz > 0 ? SPEED.swimFast : SPEED.swim) : st.prone ? (now < st.stanceT ? 0 : SPEED.prone * (healing ? 0 : 1)) : (sprint ? SPEED.sprint : st.crouch ? SPEED.crouch : st.ads || healing ? SPEED.ads : SPEED.walk)) * (st.wade ? (st.flood && st.flood < 0.5 ? 0.8 : 0.6) : 1); // mengarungi: pelan (banjir dangkal < 0,5 m: × 0,8)
    fwd.set(Math.sin(st.yaw), 0, Math.cos(st.yaw));
    right.set(-Math.cos(st.yaw), 0, Math.sin(st.yaw));
    const tx = (fwd.x * iz + right.x * ix) * sp, tz = (fwd.z * iz + right.z * ix) * sp;
    const k = 1 - Math.exp(-dt * (me.grounded ? (st.landT >= 0 ? LAND.slide + (12 - LAND.slide) * sstep(0.25 * st.landDur, st.landDur, st.landT) : 12) : 2)); // baru mendarat: sisa laju meluruh pelan
    me.vel.x += (tx - me.vel.x) * k;
    me.vel.y += (tz - me.vel.y) * k;
    const x0 = me.pos.x, y0 = -me.pos.z;
    const ay = me.grounded ? me.pos.y : st.floorY || 0; // tinggi kaki untuk tabrakan (lantai 2 / tangga)
    let r = col.step(x0, y0, x0 + me.vel.x * dt, y0 - me.vel.y * dt, RAD, true, ay); // pemain boleh masuk air (berenang)
    if (ctx.vehicles) { const q = ctx.vehicles.pushOut(r.x, r.y, RAD); if (q.x !== r.x || q.y !== r.y) r = col.guard(r.x, r.y, col.resolve(q.x, q.y, RAD, false, ay), ay, RAD); } // tidak menembus kendaraan (dorongan yang menyeberang dinding ditolak)
    if ((st.prone || me.down) && !st.swim) { // tiarap / tumbang: kepala & kaki juga tidak menembus dinding (didorong halus, bukan melompat)
      const f = col.fitProne(r.x, r.y, Math.sin(st.yaw), -Math.cos(st.yaw), ay), k = Math.min(1, dt * 14);
      if (f.x !== r.x || f.y !== r.y) r = { x: r.x + (f.x - r.x) * k, y: r.y + (f.y - r.y) * k };
    }
    me.moveSpeed = Math.hypot(r.x - x0, r.y - y0) / Math.max(dt, 1e-4);
    me.moveYaw = me.moveSpeed > 0.3 ? wrap(Math.atan2(r.x - x0, -(r.y - y0)) - st.yaw) : 0;
    me.pos.x = r.x;
    me.pos.z = -r.y;
    // permukaan di bawah kaki: tanah, tangga, atau pelat lantai 2 (naik/turun tangga mengikuti permukaan, jatuh dari tepi)
    const wd2 = st.swim ? 0 : col.waterDepth(r.x, r.y);
    const fl = st.swim ? me.pos.y : wd2 > 0 ? -wd2 : col.floorAt(r.x, r.y, me.pos.y); // mengarungi: kaki di dasar air
    if (me.grounded && !st.swim) { if (fl >= me.pos.y - 0.45) me.pos.y = fl; else { me.grounded = false; me.vy = 0; } }
    if (!me.grounded) {
      me.vy -= GRAV * dt;
      me.pos.y += me.vy * dt;
      if (me.pos.y <= fl) { me.pos.y = fl; me.vy = 0; me.grounded = true; audio.step(0.12); }
    }
    if (me.grounded) st.floorY = me.pos.y;
    me.yaw = st.yaw;
    me.crouch = st.crouch;
    me.prone = st.prone;
    st.sprinting = sprint && me.moveSpeed > 4;
    // langkah kaki
    st.stepT -= dt * me.moveSpeed;
    if (me.grounded && st.stepT <= 0 && me.moveSpeed > 1) { st.stepT = st.swim ? 2.6 : st.crouch ? 1.6 : 1.9; if (st.swim) { if (!st.dive) audio.splash(0.12); } else if (st.wade) audio.splash(0.07); else audio.step(st.crouch ? 0.03 : 0.07); }
    // isi ulang / obat
    if (st.reloadEnd && now >= st.reloadEnd) {
      const wi = st.reloadFor, def = wi && WEAPONS[wi.kind];
      if (def && wi === (w && w.inst)) { const got = Math.min(magCap(wi) - wi.mag, me.ammo[def.ammo]); wi.mag += got; me.ammo[def.ammo] -= got; }
      st.reloadEnd = 0;
    }
    if (st.healEnd && now >= st.healEnd) {
      me.heals[st.healKind]--;
      if (st.healKind === 'drink') me.boost = Math.min(BOOST_MAX, (me.boost || 0) + BOOST_DRINK); // tenaga: darah naik pelan-pelan (lihat di bawah)
      else me.hp = st.healKind === 'kit' ? 100 : Math.min(75, me.hp + 15);
      st.healEnd = 0;
      audio.heal();
    }
    if (me.boost > 0 && me.alive) { // tenaga dari minuman energi: turun 1/dtk; selama ada, darah naik 1 HP/dtk sampai 100 (tidak saat tumbang)
      const d = Math.min(me.boost, dt);
      me.boost -= d;
      if (!me.down && me.hp < 100) me.hp = Math.min(100, me.hp + d);
    }
    if (lk & 2) { /* mode arena: belum boleh menembak */ }
    else if ((st.firing || st.trigger) && !weapon() && !st.nade && !me.down && !st.revive) punch(now); // tangan kosong (boleh sambil lari)
    else if ((st.firing || st.burstLeft > 0) && !st.sprinting && !st.nade && !me.down && !st.revive) fire(now);
    if (st.nadeNext && now >= st.nadeNext) { st.nadeNext = 0; nadeStart(); }
    if (st.nade && st.nade.charging && now - st.nade.t0 >= NADES[st.nade.kind].fuse) nadeRelease(); // ditahan sampai sumbu habis
    if (ctx.nadeCook) ctx.nadeCook(st.nade && st.nade.charging ? NADES[st.nade.kind].fuse - (now - st.nade.t0) : null);
    if (st.nade) { if (st.swim) nadeAbort(); else if (ctx.nadeAim) { const [o, v] = nadeThrowVec(now); ctx.nadeAim(o, v); } } // pratinjau lintasan granat
    // barang terdekat untuk prompt
    if (st.swim || me.down) { st.prompt = null; if (me.down && st.lootUI) closeLoot(false); return; }
    { const rt = ctx.reviveTarget ? ctx.reviveTarget() : null; if (rt) { st.prompt = st.revive ? null : 'Tahan F · pulihkan ' + rt.name; if (st.lootUI) hud.lootPanel(lootModel(), lootH); return; } }
    const it = nearestItem(), nv = nearVehicle();
    const cr = st.crate; // peti terbuka: tutup bila menjauh / habis
    if (cr && (!cr.alive || Math.hypot(cr.x - me.pos.x, cr.y + me.pos.z) > 2.8 || Math.abs(cr.z - me.pos.y) > 1.3)) { st.crate = null; if (st.lootUI) closeLoot(false); }
    if (st.lootUI) hud.lootPanel(lootModel(), lootH);
    const lf = !nv && col.liftAt && (!it || Math.hypot(it.x - me.pos.x, it.y + me.pos.z) > 1.3) ? col.liftAt(me.pos.x, -me.pos.z, me.pos.y) : null;
    let dr = null;
    if (st.liftPick && (!lf || lf.L !== st.liftPick.L || Math.hypot(me.pos.x - st.liftPick.x, -me.pos.z - st.liftPick.y) > 2.2)) closeLiftPick(); // menjauh dari pintu lift
    st.prompt = st.lootUI || st.liftPick ? null : it && (!nv || Math.hypot(it.x - me.pos.x, it.y + me.pos.z) <= 1.3) && !lf ? (it.def.kind === 'crate' ? 'Buka peti jarahan' : 'Ambil ' + itemName(it)) : nv ? 'Naik ' + nv.def.name : lf ? 'Lift · pilih lantai' : !it && ctx.vehicles && ctx.vehicles.fullNear(me) ? 'Kendaraan penuh' : (dr = doorFacing()) ? (dr.open ? 'Tutup pintu' : 'Buka pintu') : vaultSpot() ? 'Lompati (atau Spasi)' : null;
  }
  const folT = new THREE.Vector3(), landPos = new THREE.Vector3();
  // menyentuh tanah: pilih jenis pendaratan, sisakan sedikit laju searah badan (bukan dinolkan), kamera ditahan
  function touchDown(roof, moved) {
    const hs0 = Math.hypot(me.vel.x, me.vel.y), vs0 = st.airVs || 0;
    let kind = me.state === 'fall' || hs0 > 11 ? 2 : vs0 < 7.6 && hs0 < 3.5 ? 0 : 1;
    if (roof && kind === 2) kind = 1;
    const v = (kind === 2 ? LAND.rollV : kind === 1 ? clamp(hs0, 1.6, 3.2) : 0) * (roof ? LAND.roofK : 1) * (moved ? 0 : 1), y = st.visYaw ?? me.yaw;
    me.vel.set(Math.sin(y) * v, Math.cos(y) * v);
    Object.assign(st, { landT: 0, landKind: kind, landDur: LAND.dur[kind], landYaw: y, landCam: LAND.camHold > 0 ? LAND.dur[kind] + LAND.camHold : 0, landChute: me.state === 'chute' });
    audio.land(kind);
  }
  function air(dt) {
    let ix = keys.right - keys.left, iz = keys.fwd - keys.back;
    if (!st.inAir) { st.inAir = true; st.airT = 0; st.chuteT = -1; st.visYaw = null; st.airTurn = 0; st.camD = AIRCAM.exitD; st.airFov = 75; st.cjy = 0; st.cjv = 0; } // baru keluar pesawat
    st.airT += dt;
    if (me.state === 'chute') { // dtk sejak payung dibuka (animasi tarik → mengembang → sentakan)
      const c0 = st.chuteT;
      st.chuteT = c0 >= 0 ? c0 + dt : 0;
      if (c0 < 0.4 && st.chuteT >= 0.4) audio.chuteOpen();
      if (c0 < 0.45 && st.chuteT >= 0.45) st.cjv = AIRCAM.jerk; // sentakan kanopi: kamera tersentak (karakter tampak tertarik ke atas)
    } else st.chuteT = -1;
    st.aFwd = 0.35; st.aSide = 0; st.aDive = 0; // masukan pose udara (map/rigair.js); mode ikut rekan: melayang maju pelan
    // ikut rekan: melayang otomatis di belakangnya (payung ikut terbuka); W/A/S/D melepas, rekan mendarat → mendarat sendiri
    const L = me.follow;
    if (L) {
      if (ix || iz || !L.alive || (L.state !== 'fall' && L.state !== 'chute')) { me.follow = null; st.folOff = null; if (ix || iz) hud.toast('Lepas dari ' + L.name + ' · kendali sendiri'); }
      else {
        const sn = Math.sin(L.yaw), cs = Math.cos(L.yaw), x0 = me.pos.x, z0 = me.pos.z, y0 = me.pos.y;
        if (!st.folOff) st.folOff = new THREE.Vector3().subVectors(me.pos, L.pos);
        // slot di belakang-kiri pemimpin + goyangan formasi pelan (sama seperti rekan bot, bots.js allyAir)
        const wt = st.airT, ws = 3.5 + 0.5 * Math.sin(0.7 * wt), wa = -5 + 0.4 * Math.sin(0.5 * wt), ox = st.folOff.x, oz = st.folOff.z;
        folT.set(sn * wa + cs * ws, 1.2 + 0.3 * Math.sin(0.9 * wt), cs * wa - sn * ws);
        st.folOff.lerp(folT, 1 - Math.exp(-dt * 1.5));
        airMove(L.pos.x + st.folOff.x, L.pos.z + st.folOff.z, y0); // tertahan gedung: slot formasi menyusul posisi sebenarnya
        st.folOff.x = me.pos.x - L.pos.x; st.folOff.z = me.pos.z - L.pos.z;
        me.pos.y = Math.max(0.5, L.pos.y + st.folOff.y);
        if (airLand(y0)) { me.follow = null; st.folOff = null; return; } // turun ke atap: mendarat sendiri
        if (dt > 0) {
          me.vel.set((me.pos.x - x0) / dt, (me.pos.z - z0) / dt);
          st.aSide = clamp(((st.folOff.x - ox) * -cs + (st.folOff.z - oz) * sn) / dt / 6, -1, 1); // bergeser menyamping di formasi → badan miring
        }
        me.yaw = L.yaw;
        if (L.state === 'chute' && me.state !== 'chute') audio.click();
        me.state = L.state;
        st.airVs = L.state === 'chute' ? 9 : 50; st.airLean = 0;
        audio.airWind(L.state === 'chute' ? 0.18 : 0.85, L.state === 'chute' ? 0 : 0.35);
        return;
      }
    }
    const chuteOn = me.state === 'chute';
    if (!chuteOn && me.pos.y < 120) { me.state = 'chute'; audio.click(); }
    // Terjun bebas + W: arah pandang menentukan gaya. Memandang datar = melayang jauh (maju 62, turun 30 m/dtk → ±1 km dari
    // ketinggian pesawat, + payung ±350 m: dari tengah peta sampai ke tepi kiri/kanan); memandang ke bawah = menukik (maju
    // turun sampai 14, turun sampai 70 m/dtk). Tanpa W: jatuh biasa 46 m/dtk. Payung + W: maju 20, turun 7 m/dtk.
    const dive = !chuteOn && iz > 0 ? clamp((-st.pitch - 0.3) / 0.7, 0, 1) : 0; // menunduk sampai ±17° masih dihitung melayang penuh
    const hs = chuteOn ? (iz > 0 ? 20 : 6) : (iz > 0 ? 62 - 48 * dive : 14);
    const vsT = chuteOn ? (iz > 0 ? 7 : iz < 0 ? 6 : 9) : iz > 0 ? 30 + 40 * dive : 46; // payung + S: mengerem, turun lebih pelan
    st.airVs = st.airVs ? st.airVs + (vsT - st.airVs) * (1 - Math.exp(-dt * 3)) : vsT; // perubahan laju turun dihaluskan
    const vs = st.airVs;
    st.aFwd = iz; st.aSide = ix; st.aDive = dive;
    fwd.set(Math.sin(st.yaw), 0, Math.cos(st.yaw));
    right.set(-Math.cos(st.yaw), 0, Math.sin(st.yaw));
    // A/D: geser samping kekuatan penuh, tidak tergantung W (gabungan maju+samping dibatasi ke kecepatan maksimum)
    const cap = chuteOn ? 13 : 28;
    let fs = iz < 0 ? 0 : Math.max(0.35, iz) * hs, ss = ix * cap; // S = rem: laju maju jadi nol (tanpa tombol tetap melayang maju pelan)
    { const m = Math.hypot(fs, ss), lim = Math.max(cap, fs); if (m > lim) { fs *= lim / m; ss *= lim / m; } }
    const tx = fwd.x * fs + right.x * ss, tz = fwd.z * fs + right.z * ss;
    const k = 1 - Math.exp(-dt * (iz < 0 ? 3.5 : 1.8)); // mengerem lebih sigap daripada menambah laju
    me.vel.x += (tx - me.vel.x) * k;
    me.vel.y += (tz - me.vel.y) * k;
    if (!ctx.inArea(me.pos.x, -me.pos.z)) { // di luar kawasan: dorong kembali ke tengah
      const c = ctx.areaCenter, dx = c.x - me.pos.x, dz = -c.y - me.pos.z, d = Math.hypot(dx, dz) || 1;
      me.vel.x = dx / d * hs;
      me.vel.y = dz / d * hs;
    }
    const nx = me.pos.x + me.vel.x * dt, nz = me.pos.z + me.vel.y * dt, y0 = me.pos.y;
    if (ctx.inArea(nx, -nz) || !ctx.inArea(me.pos.x, -me.pos.z)) {
      const px = me.pos.x, pz = me.pos.z;
      airMove(nx, nz, y0);
      if (dt > 0 && (me.pos.x !== nx || me.pos.z !== nz)) me.vel.set((me.pos.x - px) / dt, (me.pos.z - pz) / dt); // menabrak dinding: laju tinggal yang searah dinding
    }
    me.pos.y -= vs * dt;
    if (Math.hypot(me.vel.x, me.vel.y) > 2) me.yaw = Math.atan2(me.vel.x, me.vel.y) || st.yaw;
    else { const d = Math.atan2(Math.sin(st.yaw - me.yaw), Math.cos(st.yaw - me.yaw)); me.yaw += d * (1 - Math.exp(-dt * 4)); } // nyaris diam (direm): badan menghadap arah kamera
    audio.airWind(chuteOn ? 0.18 : clamp(Math.hypot(Math.hypot(me.vel.x, me.vel.y), vs) / 60, 0, 1.2), chuteOn ? 0 : Math.max(dive, iz > 0 ? 0.45 : 0)); // desis/deru angin
    airLand(y0);
  }
  // Gerak datar di udara ke (nx, nz) dunia dengan kaki setinggi ay: dinding/sisi gedung yang lebih tinggi dari kaki menahan
  // badan dan badan meluncur di sepanjangnya (col.step yang sama dengan di darat). Hanya bila posisi sekarang dan berikutnya
  // sama-sama di dalam kawasan: di luar kawasan badan didorong ke tengah tanpa tabrakan (tidak terkunci di luar).
  function airMove(nx, nz, ay) {
    const x0 = me.pos.x, y0 = -me.pos.z;
    if (ctx.inArea(x0, y0) && ctx.inArea(nx, -nz)) { const r = col.step(x0, y0, nx, -nz, RAD, true, ay); me.pos.x = r.x; me.pos.z = -r.y; }
    else { me.pos.x = nx; me.pos.z = nz; }
  }
  // Mendarat setelah turun dari ketinggian y0 (true = sudah di darat). Atap terbuka (menara, kanopi, atap teras) di bawah kaki
  // → berdiri di atasnya. Menyentuh tanah atau masuk gedung lewat atap biasa (di ketinggian berapa pun) → titik muncul di luar
  // gedung (jalan terdekat / depan gedung). Benda di atas atap terbuka (unit AC, tandon) → badan digeser ke dek, turun lagi.
  function airLand(y0) {
    const x = me.pos.x, y = -me.pos.z;
    const rf = y0 < 260 && col.roofAt ? col.roofAt(x, y, y0) : 0; // atap terbuka (menara, kanopi): mendarat di atasnya
    st.airGnd = me.pos.y - (rf > 0.5 ? rf : 0); // tinggi di atas tanah/atap (pose pra-mendarat)
    if (rf > 0.5 && me.pos.y <= rf) {
      me.pos.y = rf; me.vy = 0;
      touchDown(true, false); landPos.copy(me.pos);
      me.state = 'ground'; me.grounded = true; st.floorY = rf;
      st.airLean = 0; st.airVs = 0;
      audio.windLevel(0);
      ctx.landed(me.pos.x, -me.pos.z);
      return true;
    }
    if (me.pos.y > 0 && ((rf > 0.5 && me.pos.y < rf + 1.5) || !col.solidAt(x, y, me.pos.y))) return false; // tepat di atas atap terbuka: jangan dianggap menabrak gedung
    if (me.pos.y > 0 && rf > 0.5) {
      const q = col.resolve(x, y, RAD, false, rf);
      if ((q.x !== x || q.y !== y) && !col.solidAt(q.x, q.y, me.pos.y) && col.roofAt(q.x, q.y, y0) > 0.5) { me.pos.x = q.x; me.pos.z = -q.y; return false; }
    }
    const f = me.pos.y <= 0 && col.inBuilding(x, y) < 0 && !col.blocked(x, y, RAD - 0.1) ? [x, y] : col.arrival(x, y) || [x, y]; // tertahan di sisi gedung (sejarak badan dari dinding): mendarat di tempat
    touchDown(false, Math.hypot(f[0] - x, f[1] - y) > 0.5); // dipindah keluar gedung: tanpa sisa laju
    me.pos.set(f[0], 0, -f[1]); landPos.copy(me.pos);
    me.state = 'ground';
    me.grounded = true;
    st.airLean = 0; st.airVs = 0;
    audio.windLevel(0);
    ctx.landed(f[0], f[1]);
    return true;
  }

  // ---------- Di kursi kendaraan: isi ulang, siaga senjata, busur tembak, menembak ----------
  function seated(dt, now) {
    const v = me.vehicle, w = weapon(), driver = isDriver();
    if (st.fuelEnd) { // sedang mengisi bensin: batal kalau kendaraan bergerak / pindah kendaraan
      if (st.fuelV !== v || Math.abs(v.speed) > 2.5) { st.fuelEnd = 0; hud.toast('Pengisian bensin batal'); }
      else if (now >= st.fuelEnd) { st.fuelEnd = 0; if (me.fuel > 0) { me.fuel--; v.fuel = Math.min(100, v.fuel + 60); audio.pickup(); hud.toast('Bensin terisi'); } }
    }
    if (driver) { // peringatan bensin (sekali per keadaan)
      const fs = v.flooded ? 3 : v.fuel <= 0 ? 2 : v.fuel < 15 ? 1 : 0; // 3 = mesin mati terendam (pesannya dari onFlood)
      if (fs !== st.fuelWarn || st.fuelWarnV !== v) {
        if (fs === 2) hud.message('Bensin habis', me.fuel > 0 ? 'Tekan B untuk mengisi dari jeriken' : 'Cari jeriken bensin atau tinggalkan kendaraan', 'warn');
        else if (fs === 1 && (st.fuelWarnV !== v || st.fuelWarn === 0)) hud.flash('Bensin hampir habis');
        st.fuelWarn = fs; st.fuelWarnV = v;
      }
    }
    if (st.reloadEnd && now >= st.reloadEnd) { // isi ulang selesai (sama seperti di darat)
      const wi = st.reloadFor, def = wi && WEAPONS[wi.kind];
      if (def && wi === (w && w.inst)) { const got = Math.min(magCap(wi) - wi.mag, me.ammo[def.ammo]); wi.mag += got; me.ammo[def.ammo] -= got; }
      st.reloadEnd = 0;
    }
    if (st.ads || st.firing || st.reloadEnd) st.vIdle = now;
    if (driver && st.vDraw && now - Math.max(st.vIdle, me.lastShot) > 5) st.vDraw = false; // sopir: 5 dtk tidak menembak → kembali pegang setir
    const armed = vArmedNow();
    if (armed && !st.vArmed) { vm.show(w.inst.kind); st.switchEnd = Math.max(st.switchEnd, now + 0.35); } // cabut senjata
    if (!armed) { st.ads = false; st.firing = false; }
    st.vArmed = armed;
    st.vRel = wrap(st.yaw - v.yaw);
    st.vBlock = armed && Math.abs(st.vRel) > (driver ? ARC_DRIVER : ARC_PASS);
    if (w) { // sebaran: sopir (satu tangan) lebih lebar, makin lebar saat melaju
      const base = st.ads ? w.def.ads : w.def.spread;
      st.vSpread = base * (driver ? 1.5 : 1.15) * (1 + Math.min(1, Math.abs(v.speed) / 16));
    }
    if ((st.firing || st.burstLeft > 0) && armed) fire(now);
  }

  return {
    st, vm,
    reset() {
      Object.assign(st, { landT: -1, landCam: 0, landChute: false, inAir: false });
      Object.assign(st, { yaw: 0, pitch: -0.25, tpp: false, ads: false, firing: false, crouch: false, prone: false, sprint: false, nextShot: 0, reloadEnd: 0, switchEnd: 0, healEnd: 0, recoilP: 0, recoilY: 0, camD: 0, prompt: null, spec: null, revive: null, revOn: false, lift: null, liftPick: null });
      if (fadeEl) fade(0);
      if (pickEl) drawPick();
      specFP(null); st.vmLook = null;
      vm.show(null);
      chute.visible = false;
      applyEquipped(char, vm, OUTFIT); // skin karakter & senjata yang sedang dipakai (game/skins.js, profile.equipped)
    },
    // mode arena: muncul lagi di darat (me sudah dihidupkan & diberi perlengkapan oleh main.js spawnAgent)
    respawn(yaw) {
      Object.assign(st, { landT: -1, landCam: 0, landChute: false, inAir: false });
      Object.assign(st, { yaw, pitch: -0.05, tpp: false, ads: false, firing: false, crouch: false, prone: false, sprint: false, nextShot: 0, reloadEnd: 0, switchEnd: 0, healEnd: 0, recoilP: 0, recoilY: 0, camD: 0, prompt: null, spec: null, revive: null, revOn: false, lift: null, liftPick: null, swim: false, dive: false, breath: 1, burstLeft: 0, trigger: false });
      nadeAbort();
      if (st.lootUI || st.crate) closeLoot(false);
      if (fadeEl) fade(0);
      chute.visible = false;
      specFP(null);
      if (st.vmLook) { st.vmLook = null; applyEquipped(null, vm, OUTFIT); } // habis menonton orang pertama: lengan & senjata kembali ke skin pemain
      const w = weapon();
      vm.show(w ? w.inst.kind : null);
    },
    weapon,
    select,
    setPlane(p) { st.plane = p; },
    // masukan setir untuk kendaraan pemain
    input() { return { throttle: keys.fwd - keys.back, steer: keys.right - keys.left, handbrake: !!keys.hb, boost: st.sprint && keys.fwd > 0 }; },
    onEnter(v) {
      Object.assign(st, { ads: false, firing: false, crouch: false, prone: false, reloadEnd: 0, healEnd: 0, camD: 0, vzoom: 1, lookT: -9, vDraw: false, vArmed: false, vBlock: false, vLean: 0 });
      me.prone = false;
      st.yaw = v.yaw;
      st.pitch = -0.2;
      vm.show(null);
    },
    onSeat(i) { // setelah pindah kursi: jeda singkat sebelum bisa menembak; sopir kembali pegang setir
      Object.assign(st, { ads: false, firing: false, vDraw: false, vArmed: false, vLean: 0 });
      st.switchEnd = ctx.now() + 0.6;
      keys.hb = 0;
      if (i === 0 && me.vehicle) st.lookT = -9;
    },
    onExit() {
      st.camD = 0;
      keys.hb = 0;
      Object.assign(st, { ads: false, firing: false, vDraw: false, vArmed: false, vBlock: false, vLean: 0 });
      const w = weapon();
      vm.show(w ? w.inst.kind : null);
      st.switchEnd = ctx.now() + 0.45;
    },
    shake(k) { st.shake = Math.max(st.shake, k); },
    // regu: pemain tumbang (merangkak, kamera orang ketiga) / dipulihkan / tersingkir lalu menonton rekan
    onDown() {
      if (st.liftPick) closeLiftPick();
      st.tppWas = st.tpp;
      Object.assign(st, { prone: true, crouch: false, ads: false, firing: false, sprint: false, reloadEnd: 0, healEnd: 0, revive: null, revOn: false, tpp: true, camD: 0 });
      nadeAbort();
      if (st.lootUI) closeLoot(false);
      vm.show(null);
    },
    onRevived() {
      st.prone = false; st.crouch = true; st.tpp = !!st.tppWas; st.camD = 0;
      st.stanceT = ctx.now() + 0.6;
      const w = weapon();
      vm.show(w ? w.inst.kind : null);
      st.switchEnd = ctx.now() + 0.6;
    },
    onDead() { Object.assign(st, { ads: false, firing: false, revive: null, camD: 0 }); if (st.lift) { st.lift = null; fade(0); } if (st.liftPick) closeLiftPick(); vm.show(null); },
    spectate(a) { st.spec = a || null; st.camD = 0; st.fpWhy = ''; if (a) { st.yaw = a.yaw || st.yaw; st.pitch = -0.22; } },
    // main.js fire: tembakan yang ditonton di orang pertama (d = arah bidiknya) → kamera frame ini tepat ke arah itu, kilatan &
    // sentakan view-model, tip = moncongnya (awal pelacak); false = bukan yang ditonton (kilatan dunia biasa)
    specShot(a, tip, d) {
      if (a !== st.fpOf) return false;
      (st.fpShot ||= new THREE.Vector3()).copy(d); st.fpShotN = true;
      vm.muzzleWorld(tip).applyQuaternion(camera.quaternion).add(camera.position);
      vm.fire();
      return true;
    },
    update(dt, now) {
      if (me.state === 'ground' && me.alive) ground(dt, now);
      else if (st.crate || st.lootUI) { st.crate = null; st.lootUI = false; hud.lootPanel(null); } // naik kendaraan / mati → panel loot ditutup
      else if ((me.state === 'fall' || me.state === 'chute') && me.alive) air(dt);
      if (me.state !== 'fall' && me.state !== 'chute') st.inAir = false;
      if (st.landT >= 0) { st.landT += dt; if (st.landT > st.landDur || me.state !== 'ground') st.landT = -1; }
      if (st.landCam > 0) st.landCam = me.state === 'ground' && me.alive ? Math.max(0, st.landCam - dt) : 0;
      if (me.state !== 'ground' || !me.alive) nadeAbort(); // granat batal: naik kendaraan / mati
      // pulihkan sentakan
      st.recoilP *= Math.exp(-dt * 7);
      st.recoilY *= Math.exp(-dt * 7);
      st.fpNow = null;
      placeCamera(dt);
      if (st.fpNow !== st.fpOf) specFP(st.fpNow); // menonton: mulai / berhenti melihat dari mata yang ditonton
      if (drv() && me.alive) seated(dt, now); // setelah kamera: sinar bidik memakai kamera frame ini
      // karakter orang ketiga / saat terjun
      const driving = !!drv();
      const showChar = me.state === 'fall' || me.state === 'chute' || me.state === 'dead' || (me.state === 'ground' && (st.tpp || st.landCam > 0) && st.camD > 0.4) || (driving && !st.vfp);
      char.root.visible = showChar;
      if (st.inAir) { // arah badan di udara: me.yaw = atan2(kecepatan) bisa meloncat (S lalu A/D) → dihaluskan untuk tampilan saja
        const y0 = st.visYaw ?? me.yaw;
        st.visYaw = y0 + wrap(me.yaw - y0) * (1 - Math.exp(-dt * 8));
        const tr = dt > 0 ? clamp(-wrap(st.visYaw - y0) / dt, -3, 3) : 0; // laju belok (+ = kanan)
        st.airTurn += (tr - st.airTurn) * (1 - Math.exp(-dt * 6));
      }
      if (showChar) {
        if (driving) { char.root.position.set(me.pos.x, me.sitY || 0, me.pos.z); char.root.rotation.set(0, me.yaw, me.sitRoll || 0); }
        else if (st.inAir) { char.root.position.copy(me.pos); char.root.rotation.set(0, st.visYaw ?? me.yaw, 0); } // di udara: miring/belok/bandul diartikulasikan rig (map/rigair.js)
        else { // baru mendarat: badan berputar halus dari arah mendarat ke arah pandang
          const ry = me.state !== 'ground' ? me.yaw : st.landT >= 0 ? st.landYaw + wrap(st.yaw - st.landYaw) * sstep(0.5 * st.landDur, st.landDur, st.landT) : st.yaw;
          char.root.position.copy(me.pos); char.root.rotation.set(0, ry, 0);
        }
        const p = me.pose;
        p.speed = me.state === 'ground' ? me.moveSpeed : 0;
        p.moveYaw = me.moveYaw || 0;
        p.crouch = st.crouch || !!st.revive;
        p.prone = st.prone && me.state === 'ground';
        p.swim = st.swim && me.state === 'ground';
        { const w0 = weapon(); p.reload = st.reloadEnd && w0 ? 1 - (st.reloadEnd - ctx.now()) / w0.def.reload : null; }
        p.heal = !!st.healEnd || !!st.revive;
        p.healKind = st.healEnd ? st.healKind : null; // pose obat per jenis (perban / P3K / minum)
        p.nadeHold = !!st.nade; // granat digenggam: lengan kanan ditarik ke belakang
        p.gunKind = me.cur >= 0 && me.weapons[me.cur] ? me.weapons[me.cur].kind : null;
        p.air = me.state === 'ground' && !me.grounded;
        p.armed = me.cur >= 0 && !!me.weapons[me.cur] && !me.down && !st.revive;
        p.aim = st.ads || st.firing;
        p.guard = !p.armed && me.state === 'ground' && !st.swim && !me.down && ctx.now() - (me.lastPunch ?? -99) < 3; // habis meninju: kuda-kuda
        p.pitch = st.pitch; p.tuck = st.tuck || 0;
        p.dead = !me.alive;
        p.freefall = me.state === 'fall';
        p.chute = me.state === 'chute';
        p.chuteDrive = p.chute ? keys.fwd - keys.back : 0;
        p.landT = me.state === 'ground' && st.landT >= 0 ? st.landT : -1; p.landKind = st.landKind | 0;
        if (st.inAir) { // masukan pose udara (map/rigair.js)
          p.airGnd = st.airGnd;
          p.airT = st.airT; p.chuteT = st.chuteT; p.airFwd = st.aFwd; p.airSide = st.aSide; p.airDive = st.aDive; p.airTurn = st.airTurn;
          p.airSpd = Math.hypot(Math.hypot(me.vel.x, me.vel.y), st.airVs || 0);
          p.lookYaw = wrap(st.yaw - (st.visYaw ?? me.yaw)); p.lookPitch = st.pitch; p.airSeed = 0.5;
        }
        p.sit = driving ? me.sitKind || 'car' : null;
        p.recline = driving ? me.sitRecline || 0 : 0;
        p.steer = driving && isDriver() ? me.vehicle.steerN || 0 : 0;
        p.pass = driving && !isDriver(); // penumpang: tangan di pangkuan kalau tidak bersenjata
        p.twist = 0; p.oneHand = false;
        if (driving) {
          const armed = st.vArmed; // bersenjata: badan memutar ke arah bidikan (dibatasi busur kursi), sopir satu tangan
          p.speed = 0; p.crouch = false; p.prone = false; p.heal = false;
          p.armed = armed; p.aim = armed && (st.ads || ctx.now() - me.lastShot < 0.6);
          p.pitch = armed ? st.pitch : 0;
          if (!armed) p.reload = null;
          const arc = isDriver() ? ARC_DRIVER : ARC_PASS;
          p.twist = armed ? clamp(st.vRel, -arc, arc) : 0;
          p.oneHand = armed && isDriver();
        }
        if (p.swim) { p.armed = false; p.aim = false; p.crouch = false; p.prone = false; p.reload = null; p.heal = false; }
        char.rig.pose(p, dt);
        { const wk = me.cur >= 0 && me.weapons[me.cur] ? me.weapons[me.cur].kind : null, gunOn = p.armed && !p.dead && wk ? wk : ''; // model senjata yang dipegang
          if (gunOn !== charGun || me.helmet !== charHelm || me.vest !== charVest) {
            charGun = gunOn; charHelm = me.helmet; charVest = me.vest;
            for (const k of GUN_KEYS) char.setGear(GUN_GEAR[k], gunOn === k);
            char.setGear('gun', !!gunOn && !char.parts[GUN_GEAR[gunOn]]);
            char.setGear('helmet', me.helmet); // tingkat 0–3 (model lama: nyala/mati)
            char.setGear('vest', me.vest);
            char.setGear('hair', me.helmet === 0);
          } }
      } else char.rig.pose(me.pose, dt); // tetap jalan untuk goyangan kamera
      chute.visible = false; steerLines.visible = false;
      if (me.state === 'chute') { // kanopi: mengembang (game/chutefx.js), miring ikut belok, condong saat W, tepi belakang turun saat S
        const A = char.rig.A, ct = st.chuteT >= 0 ? st.chuteT : 5;
        chuteShape(ct, Math.hypot(me.vel.x, me.vel.y), st.airVs || 9, chuteO);
        if (chuteO.vis) {
          chute.visible = true;
          chute.position.set(me.pos.x, me.pos.y + chuteY, me.pos.z);
          chute.scale.set(chuteO.sx, chuteO.sy, chuteO.sz);
          chute.rotation.set(chuteO.rx + (A ? 0.10 * A.cfw - 0.16 * A.cbr : 0), st.visYaw ?? me.yaw, A ? 0.30 * A.bank : 0);
          if (chuteGLB && ct > 0.5 && char.root.visible) {
            chute.updateMatrixWorld();
            for (let k = 0; k < 2; k++) {
              steerV.set(k === 0 ? 2.4 : -2.4, 3.95, -1.15).applyMatrix4(chute.matrixWorld);
              steerPos[k * 6] = steerV.x; steerPos[k * 6 + 1] = steerV.y; steerPos[k * 6 + 2] = steerV.z;
              steerV.setFromMatrixPosition((k === 0 ? char.rig.b.handL : char.rig.b.handR).matrixWorld);
              steerPos[k * 6 + 3] = steerV.x; steerPos[k * 6 + 4] = steerV.y; steerPos[k * 6 + 5] = steerV.z;
            }
            steerGeo.attributes.position.needsUpdate = true;
            steerLines.visible = true;
          }
        }
      } else if (st.landChute && st.landT >= 0 && st.landT < COLLAPSE_T && chuteCollapse(st.landT, chuteO)) { // kanopi kempis
        chute.visible = true;
        chute.position.set(landPos.x, landPos.y + chuteY, landPos.z);
        chute.scale.set(chuteO.sx, chuteO.sy, chuteO.sz);
        chute.rotation.set(chuteO.rx, st.landYaw, 0);
      }
      // senjata di tangan
      if (st.fpOf) return specView(dt, now, st.fpOf); // menonton orang pertama: senjata yang ditonton
      // orang pertama di kendaraan (V) dengan senjata siap: senjata di tangan digambar di atas kabin (tidak terpotong interior)
      const vfp = driving && st.vfp && st.vArmed && me.alive;
      const fp = (me.state === 'ground' && !st.tpp && !(st.landCam > 0) && me.alive) || vfp;
      const w = weapon();
      // menempel dinding: sinar pendek dari mata searah pandang → senjata ditarik (vm tuck, pose.tuck); membidik / menembak: senjata kembali
      st.tuck = w && me.state === 'ground' && me.alive && !st.swim && !st.ads && !st.firing && ctx.now() - me.lastShot > 0.3 ? clamp((/pistol|revolver/.test(w.inst.kind) ? 0.7 : 0.95) - col.ray(me.pos.x, -me.pos.z, me.pos.y + (st.prone ? 0.35 : st.crouch ? 1.0 : 1.5), Math.sin(st.yaw) * Math.cos(st.pitch), -Math.cos(st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), 1), 0, 0.4) / 0.4 : 0;
      const scoped = fp && st.ads && w && hasScope(w.inst) && ctx.now() > st.switchEnd;
      vm.update({ dt, tuck: fp ? st.tuck : 0, reloading: !!st.reloadEnd, healing: !!st.healEnd, ads: fp && st.ads && !st.reloadEnd, moving: driving ? Math.min(0.25, Math.abs(me.vehicle.speed) / 60) : Math.min(1, me.moveSpeed / 5), sprint: !driving && st.sprinting, mdx: st.mdx, mdy: st.mdy, grounded: driving || me.grounded, scoped, fov: camera.fov, zoom: w ? w.inst.zoom : 8, att: w ? w.inst.att : null, mag: w ? w.inst.mag : -1, fists: fp && !driving && !w && !st.swim && !me.down && !st.revive });
      st.mdx = st.mdy = 0;
      const targetFov = fp && st.ads && w ? adsFov(w.inst) : driving && st.vArmed && st.ads && w ? Math.max(42, w.def.fovAds) : st.inAir && me.alive ? Math.min(89, st.airFov || 75) : 75; // kamera belakang: zoom bidik; di udara: FOV gaya terjun
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 14));
      camera.updateProjectionMatrix();
      return { fp, scoped };
    },
  };
}
