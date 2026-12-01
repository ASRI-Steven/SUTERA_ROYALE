// Alam Sutera live di laga (rancangan zona-banjir §3.3, langkah P6): laporan terbuka (tersamar, dari game/live.js) menjadi
// Posko Tanggap — tiang cahaya jingga + kerucut pengaman + Peti Tanggap — dan, untuk kategori 'air', Titik Luapan (peil
// diturunkan setempat sehingga genangan muncul lebih awal). Hanya dibuat bila laga BR punya cuaca ≠ cerah (termasuk
// 'live' dengan intensitas 0). Teks yang tampil ke pemain hanya dari tabel di bawah + nama tempat dari peta (placeAt).
//
//   const ev = createEvents({ scene, state: live.state, col, inArea, loot, placeAt, notify });
//   ev.attachFlood(flood, floodUI)   // Titik Luapan diterapkan begitu banjir ada (peil bisa termuat belakangan)
//   ev.onLive(state, now)            // keadaan live baru (tiap 60 dtk): laporan baru → posko baru (maks. 3, jeda ≥ 60 dtk)
//   ev.update(dt, now)
//   ev.pins(list)                    // pin jingga posko untuk peta kecil & peta besar
import * as THREE from 'three';

// kategori → tampilan & isi Peti Tanggap (barang yang sudah ada di loot.js)
export const KAT_INFO = {
  air: { label: 'saluran air', crate: { heals: { drink: 2, kit: 1 } } },
  lampu: { label: 'lampu jalan', crate: { ammo: { light: 30, rifle: 30 } }, att: ['x_s2', 'x_s4'] },
  listrik: { label: 'listrik', crate: { nades: { smoke: 2 }, ammo: { rifle: 60 } } },
  jalan: { label: 'jalan rusak', crate: { fuel: 1, ammo: { light: 60 } } },
  sampah: { label: 'sampah', crate: { nades: { frag: 1 }, heals: { band: 5 } } },
  pohon: { label: 'pohon tumbang', crate: { vest: 2 } },
  keamanan: { label: 'keamanan', crate: { helmet: 2, vest: 2 } },
  lain: { label: 'laporan warga', crate: { ammo: { light: 45, rifle: 45, shell: 10 } } },
};
const BONUS = ['ar', 'smg', 'shotgun', 'dmr', 'burst', 'pdw']; // posko telat / tahap BARU: satu senjata tambahan
const MAX_START = 8, MIN_START = 4, MIN_GAP = 250, MAX_NEW = 3, NEW_GAP = 60, CONES = 4;
const PIN = '#ff8a2a';
const DIP_R = 70, DIP_DZ = 1.2;

function contents(kat, rich, small) {
  const K = KAT_INFO[kat] || KAT_INFO.lain, c = K.crate;
  const half = (v) => (small ? Math.max(1, Math.ceil(v / 2)) : v);
  const o = { weapons: [], ammo: {}, heals: { band: 0, kit: 0, drink: 0 }, nades: {}, vest: 0, helmet: 0, bag: 0, fuel: 0 };
  for (const k in c.ammo || {}) o.ammo[k] = half(c.ammo[k]);
  for (const k in c.heals || {}) o.heals[k] = half(c.heals[k]);
  for (const k in c.nades || {}) o.nades[k] = half(c.nades[k]);
  if (c.vest) o.vest = c.vest;
  if (c.helmet) o.helmet = c.helmet;
  if (c.fuel) o.fuel = c.fuel;
  if (rich && !small) o.weapons.push(BONUS[Math.floor(Math.random() * BONUS.length)]);
  return o;
}

// tiang cahaya: silinder terbuka, terang di kaki dan memudar ke atas, berdenyut pelan (additif, tanpa tulis kedalaman)
function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(PIN) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false,
    vertexShader: `varying float vH; varying vec3 vN, vV;
void main() { vH = position.y / 34.0;
  // dari jauh tiang melebar (≥ ±2 piksel sampai 250 m) supaya posko tetap terbaca dari payung / jarak tembak
  vec3 c = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float k = max(1.0, distance(cameraPosition, c) / 35.0);
  vec4 w = modelMatrix * instanceMatrix * vec4(position.x * k, position.y, position.z * k, 1.0);
  vN = normalize(mat3(modelMatrix * instanceMatrix) * vec3(position.x, 0.0, position.z)); vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uCol; varying float vH; varying vec3 vN, vV;
void main() { float rim = 1.0 - abs(dot(normalize(vN), vV)); float core = pow(1.0 - rim, 1.5);
  float a = core * (1.0 - smoothstep(0.0, 1.0, vH)) * (0.55 + 0.15 * sin(uTime * 2.4 - vH * 9.0));
  gl_FragColor = vec4(uCol * 2.2 * a, a); }`,
  });
}
// kerucut lalu lintas: jingga dengan pita putih, alas persegi gelap (warna per simpul, satu geometri)
function coneGeometry() {
  const g = new THREE.CylinderGeometry(0.035, 0.19, 0.62, 8, 4).translate(0, 0.33, 0).toNonIndexed();
  const base = new THREE.BoxGeometry(0.42, 0.04, 0.42).translate(0, 0.02, 0).toNonIndexed();
  const pos = new Float32Array(g.attributes.position.count * 3 + base.attributes.position.count * 3);
  const nrm = new Float32Array(pos.length), col = new Float32Array(pos.length);
  pos.set(g.attributes.position.array, 0); pos.set(base.attributes.position.array, g.attributes.position.array.length);
  nrm.set(g.attributes.normal.array, 0); nrm.set(base.attributes.normal.array, g.attributes.normal.array.length);
  const O = [1, 0.36, 0.05], W = [0.95, 0.95, 0.92], B = [0.08, 0.08, 0.09];
  // warna per segitiga (titik berat): pita putih tegas = baris segmen ke-3 (y 0,33–0,49); ≈ 92 segitiga per kerucut
  for (let i = 0; i < pos.length / 3; i += 3) {
    const y = (pos[i * 3 + 1] + pos[i * 3 + 4] + pos[i * 3 + 7]) / 3, isBase = i >= g.attributes.position.count;
    const c = isBase ? B : (y > 0.33 && y < 0.49) ? W : O;
    col.set(c, i * 3); col.set(c, i * 3 + 3); col.set(c, i * 3 + 6);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.dispose(); base.dispose();
  return out;
}

export function createEvents({ scene, state, col, inArea, loot, placeAt = () => '', notify = () => {} }) {
  const cap = MAX_START + MAX_NEW;
  const beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 34, 10, 1, true).translate(0, 17, 0);
  const beamMat = beamMaterial();
  const beams = new THREE.InstancedMesh(beamGeo, beamMat, cap);
  beams.name = 'posko-tiang'; beams.count = 0; beams.frustumCulled = false; beams.renderOrder = 35;
  const coneGeo = coneGeometry();
  const coneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, cap * CONES);
  cones.name = 'posko-kerucut'; cones.count = 0; cones.frustumCulled = false; cones.castShadow = false; cones.receiveShadow = true;
  scene.add(beams, cones);
  const list = [], seen = new Set(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  let flood = null, floodUI = null, newN = 0, lastNew = -1e9;
  const pinObjs = [];

  // titik samaran → tempat posko: jalan terdekat yang kosong, atau tempat bebas di luar rumah
  function spotFor(x, y) {
    const r = (col.roadSpot && col.roadSpot(x, y, 120)) || col.findFree(x, y, 220, 0.32, true);
    if (!r || !inArea(r[0], r[1]) || col.waterAt(r[0], r[1]) || col.blocked(r[0], r[1])) return null;
    return r;
  }
  function far(x, y) { for (const p of list) if (Math.hypot(p.x - x, p.y - y) < MIN_GAP) return false; return true; }
  function add(it, small) {
    const sp = spotFor(it.x, it.y);
    if (!sp || !far(sp[0], sp[1])) return null;
    const [x, y] = sp, rich = it.telat || it.tahap === 'BARU';
    const K = KAT_INFO[it.kat] || KAT_INFO.lain;
    const p = { k: it.k, kat: it.kat, x, y, rich, small: !!small, label: K.label, place: (placeAt(x, y) || '').replace(/^Dekat /, ''), dip: false, crate: null };
    // Peti Tanggap di samping tiang (findFree di loot.crate), aksesori bidik untuk 'lampu' di sebelahnya
    p.crate = loot.crate(x + 1.3, y, contents(it.kat, rich, small));
    if (K.att && !small) { const a = K.att[rich ? 1 : 0], f = col.findFree(x - 1.2, y + 0.6, 6, 0.3); if (f) loot.add(a, f[0], f[1]); }
    const i = list.length;
    list.push(p);
    // tiang + kerucut melingkar 2,4 m
    M4.compose(V.set(x, 0, -y), Q.identity(), S1); beams.setMatrixAt(i, M4); beams.count = list.length; beams.instanceMatrix.needsUpdate = true;
    for (let c = 0; c < CONES; c++) {
      const a = (c + 0.5) / CONES * Math.PI * 2 + i;
      M4.compose(V.set(x + Math.cos(a) * 2.4, 0, -(y + Math.sin(a) * 2.4)), Q.setFromAxisAngle(UP, a), S1);
      cones.setMatrixAt(i * CONES + c, M4);
    }
    cones.count = list.length * CONES; cones.instanceMatrix.needsUpdate = true;
    pinObjs.push({ x, y, color: PIN, r: 5 });
    if (it.kat === 'air') applyDip(p);
    return p;
  }
  // Titik Luapan: peil diturunkan 1,2 m di pusat (meluruh sampai 70 m) → genangan setempat lebih awal
  function applyDip(p) {
    if (!flood || p.dip) return;
    p.E0 = flood.peil.at(p.x, p.y);
    if (flood.peil.dip(p.x, p.y, DIP_R, DIP_DZ)) { p.dip = true; flood.refreshE(); if (floodUI && floodUI.refreshPeil) floodUI.refreshPeil(); }
  }

  // pilihan awal: 4–8 posko, diutamakan yang melewati SLA (telat), lalu yang terbaru; saling berjarak ≥ 250 m
  const items = ((state && state.kejadian && state.kejadian.items) || []).filter((it) => inArea(it.x, it.y));
  for (const it of items) seen.add(it.k);
  const order = items.map((it, i) => ({ it, s: (it.telat ? 0 : 10) + (it.tahap === 'BARU' ? 0 : 1) + it.umur * 2 + i * 1e-3 })).sort((a, b) => a.s - b.s);
  const want = MIN_START + Math.floor(Math.random() * (MAX_START - MIN_START + 1));
  for (const { it } of order) { if (list.length >= want) break; add(it, false); }

  const ev = {
    list, beams, cones, sumber: state && state.kejadian ? state.kejadian.sumber : 'cadangan', get newN() { return newN; },
    attachFlood(f, ui) { flood = f; floodUI = ui; for (const p of list) if (p.kat === 'air') applyDip(p); },
    // keadaan live baru: kunci k yang belum pernah terlihat → kejadian baru (maks. 3 per laga, jeda ≥ 60 dtk), peti kecil
    onLive(st, now) {
      const its = (st && st.kejadian && st.kejadian.items) || [];
      for (const it of its) {
        if (seen.has(it.k)) continue;
        if (newN >= MAX_NEW || now - lastNew < NEW_GAP) return; // sisanya dicoba lagi di pembaruan berikutnya
        seen.add(it.k);
        if (!inArea(it.x, it.y)) continue;
        const p = add(it, true);
        if (!p) continue;
        newN++; lastNew = now;
        notify('Laporan baru masuk · Posko Tanggap dibuka', p.label + (p.place ? ' · dekat ' + p.place : ''));
      }
    },
    update(dt) { beamMat.uniforms.uTime.value += dt; },
    pins(l) { for (const p of pinObjs) l.push(p); return l; },
    dispose() { scene.remove(beams, cones); beamGeo.dispose(); beamMat.dispose(); coneGeo.dispose(); coneMat.dispose(); },
  };
  return ev;
}
