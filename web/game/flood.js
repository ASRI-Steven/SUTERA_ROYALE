// Zona banjir: air yang naik dari kanal/danau (rancangan docs/rancangan/2026-11-30/zona-banjir.md §2.5–§2.7).
// Hanya dibuat bila laga BR dan setelan `royale.cuaca` ≠ 'cerah' (main.js startBR). Pada 'cerah' modul ini tidak membuat
// apa pun: tanpa mesh, tanpa DOM, tanpa fetch.
//
// Kerangka: tanah game tetap datar (y = 0); kedalaman banjir d = L − E(x, y) (E = peil sintetis, web/map/peil.js; L = muka
// air, web/game/floodsim.js). Permukaan air digambar di y = d sehingga mobil, pagar, dan kusen benar-benar terendam.
//   const f = createFlood({ scene, inArea, zone, peil, intensity: 'hujan', env, horizon });
//   f.update(dt, ev)   // tiap frame setelah zone.update (ev = kejadian zona)
//   f.S(x, y) / f.D(x, y)   // tinggi permukaan banjir di atas tanah (m) = kedalaman di atas tanah; 0 = kering
//   f.soon(x, y, dtk)       // kedalaman dtk detik lagi menurut rencana
import * as THREE from 'three';
import { loadPeil } from '../map/peil.js';
import { SKY_GLSL } from '../map/realism.js';
import { createFloodSim, NAMES } from './floodsim.js';

// setelan permainan (lobi kelak menulisnya; sekarang lewat localStorage). 'live' = ikut BFF (langkah P6, belum disambung).
export const CUACA = ['cerah', 'live', 'gerimis', 'hujan', 'badai'];
export function readCuaca() {
  try { const v = localStorage.getItem('royale.cuaca'); return CUACA.includes(v) ? v : 'cerah'; } catch (e) { return 'cerah'; }
}
// peil dimuat sekali per halaman, hanya bila dibutuhkan (cuaca ≠ cerah); gagal → null (laga jalan tanpa banjir)
let peilP = null, peilNow = null;
export function loadPeilOnce() {
  if (!peilP) peilP = fetch('data/alsut-peil.json').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((j) => (peilNow = loadPeil(j)))
    .catch((e) => { console.warn('Peil banjir tidak dimuat:', e.message); return null; });
  return peilP;
}
export const peilLoaded = () => peilNow; // sudah termuat → startMatch membuat banjir saat itu juga (tanpa menunggu)
export { NAMES };

const RAIN = [0, 0.45, 0.75, 1]; // kerapatan cincin tetes hujan di permukaan per intensitas

// GLSL bersama: derau nilai kuintik (gaya world.js waterize) untuk riak, lumpur, buih
const NOISE = `
float fh21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float fnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(fh21(i), fh21(i + vec2(1.0, 0.0)), f.x), mix(fh21(i + vec2(0.0, 1.0)), fh21(i + vec2(1.0, 1.0)), f.x), f.y); }
// riak air banjir: lebih tenang dari danau, arus pelan ke satu arah (air mengalir keluar dari kanal)
float fwave(vec2 p, float t) {
  float n1 = fnoise(mat2(0.7986, 0.6018, -0.6018, 0.7986) * p * 0.55 + vec2(t * 0.22, t * 0.13));
  float n2 = fnoise(mat2(0.3256, 0.9455, -0.9455, 0.3256) * p * 2.3 - vec2(t * 0.45, -t * 0.3) + n1 * 0.8);
  float s1 = sin(dot(p, vec2(0.62, 0.78)) * 1.7 + t * 1.3 + n1 * 2.0);
  return s1 * 0.012 + (n1 - 0.5) * 0.06 + (n2 - 0.5) * 0.022;
}`;

// kisi peil → mesh: simpul tiap 16 m, atribut aE = peil (m). Hanya segi empat yang menyentuh kawasan (+2 sel) dan yang
// sudut terendahnya bisa tergenang (E < batas atas intensitas + 0,1) yang diberi indeks. Topeng kawasan diisi per baris
// (scanline genap-ganjil atas poligon batas): ±2 ms, bukan ±280 ms untuk 51 rb uji titik-dalam-poligon.
function areaMask(peil, boundary, inArea) {
  const { nx, ny, cell, x0, y0 } = peil, W = nx - 1, H = ny - 1, m = new Uint8Array(W * H);
  if (!boundary || boundary.length < 3) { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (inArea(x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell)) m[j * W + i] = 1; return m; }
  const xs = [];
  for (let j = 0; j < H; j++) {
    const y = y0 + (j + 0.5) * cell;
    xs.length = 0;
    for (let k = 0, l = boundary.length - 1; k < boundary.length; l = k++) {
      const A = boundary[k], B = boundary[l];
      if ((A.y > y) !== (B.y > y)) xs.push(A.x + (y - A.y) * (B.x - A.x) / (B.y - A.y));
    }
    xs.sort((p, q) => p - q);
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const i0 = Math.max(0, Math.ceil((xs[q] - x0) / cell - 0.5)), i1 = Math.min(W - 1, Math.floor((xs[q + 1] - x0) / cell - 0.5));
      for (let i = i0; i <= i1; i++) m[j * W + i] = 1;
    }
  }
  return m;
}
function buildGeometry(peil, inArea, cap, boundary) {
  const { nx, ny, cell, x0, y0, E } = peil;
  const pos = new Float32Array(nx * ny * 3), nrm = new Float32Array(nx * ny * 3);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3; pos[k] = x0 + i * cell; pos[k + 1] = 0; pos[k + 2] = -(y0 + j * cell); nrm[k + 1] = 1; }
  const cin = areaMask(peil, boundary, inArea), R = 2;
  const idx = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let near = false;
    for (let dj = -R; dj <= R && !near; dj++) for (let di = -R; di <= R; di++) {
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < nx - 1 && jj < ny - 1 && cin[jj * (nx - 1) + ii]) { near = true; break; }
    }
    if (!near) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.min(E[a], E[b], E[c], E[d]) >= cap + 0.1) continue;
    idx.push(a, b, d, a, d, c); // muka ke atas (z three = −y data)
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(E), 1));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(idx);
  // batas: kisi penuh, tinggi sampai batas atas muka air (vertex shader mengangkat simpul ke y = L − E)
  g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, 0, -(y0 + (ny - 1) * cell)), new THREE.Vector3(x0 + (nx - 1) * cell, cap + 1, -y0));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
}

// real (opsional) = W.real dari world.js: pantulan langit foto (kubah) seperti danau; tanpa itu pantulan warna cakrawala
// col (opsional) = collider: kamera di dalam gedung → pantulan langit diredam (lantai dalam rumah tidak memantulkan awan)
export function createFlood({ scene, inArea, boundary = null, zone, peil, intensity, real = null, horizon = '#c9d3dc', col = null, camera = null }) {
  const sim = createFloodSim({ peil, inArea, intensity });
  // lingkaran berikut dipilih di tanah yang masih kering (floodsim.accept); lingkaran pertama dipilih ulang (zona masih 'pre')
  zone.accept = sim.accept;
  zone.reset();
  const geo = buildGeometry(peil, inArea, sim.cap, boundary);
  const U = {
    uLevel: { value: 0 }, uTime: { value: 0 }, uRain: { value: RAIN[sim.intensity] || 0 },
    uShallow: { value: new THREE.Color('#8c7a58') }, uDeep: { value: new THREE.Color('#6b5839') }, uFoam: { value: new THREE.Color('#d6ceb8') },
    uHorizon: { value: new THREE.Color(horizon) }, uIndoor: { value: 0 },
    ...(real ? { tSky: { value: real.dome }, uSkyP: { value: new THREE.Vector3(real.skyV0, real.skyGain, 0) } } : {}),
  };
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 0.22, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
  });
  mat.name = 'banjir';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float aE;\nuniform float uLevel;\nvarying float vFH;\nvarying vec3 vFW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vFH = uLevel - aE;
  transformed.y = max(0.0, vFH);
  vFW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = (real ? '#define FREAL\n' + SKY_GLSL : '') + 'uniform float uIndoor;\nuniform float uTime;\nuniform float uRain;\nuniform vec3 uShallow;\nuniform vec3 uDeep;\nuniform vec3 uFoam;\nuniform vec3 uHorizon;\nvarying float vFH;\nvarying vec3 vFW;\n' + NOISE + '\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (vFH < -0.02) discard; // kering`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 fp = vFW.xz;
  // garis pantai tidak lurus: kedalaman diberi derau ±5 cm (sel kisi 16 m menghasilkan garis lurus bila tanpa derau)
  float fd = vFH + (fnoise(fp * 0.31) - 0.5) * 0.1 + (fnoise(fp * 1.7 + 3.7) - 0.5) * 0.035;
  if (fd < 0.05) discard; // kering (dan pita tipis garis pantai): tanah tidak tertutup lapisan air setipis kertas
  vec3 fN = vec3(0.0, 1.0, 0.0);
  // lumpur: dangkal cokelat keruh → dalam cokelat-hijau gelap, berbintik pelan (arus membawa endapan)
  vec3 fcol = mix(uShallow, uDeep, smoothstep(0.1, 1.5, fd));
  fcol *= 0.82 + 0.34 * fnoise(fp * 0.045 + vec2(uTime * 0.01, 0.0)) * (0.7 + 0.3 * fnoise(fp * 0.21 - uTime * 0.03));
  // buih garis pantai (kedalaman 0,05–0,14 m), putus-putus dan bernapas pelan
  float fw = 0.13 + 0.035 * sin(uTime * 1.1 + fnoise(fp * 0.17) * 6.2832);
  float foam = (1.0 - smoothstep(0.05, fw, fd)) * mix(0.35, 1.0, smoothstep(0.3, 0.75, fnoise(fp * 1.6 + vec2(uTime * 0.16, -uTime * 0.11))));
  // sampah apung tipis di air yang lebih dalam (bercak terang jarang)
  float debris = smoothstep(0.82, 0.9, fnoise(fp * 0.9 + vec2(uTime * 0.05, uTime * 0.03))) * smoothstep(0.3, 0.8, fd) * 0.35;
  fcol = mix(fcol, uFoam, max(foam * 0.5, debris));
  diffuseColor.rgb = fcol;
  // keruh: tepi = lapisan air tipis yang tembus pandang (kilap langit di emissive, bukan cokelat lumpur), lalu makin pekat;
  // ±0,7 m hampir tak tembus pandang (marka & rumput hilang)
  float fsh = smoothstep(0.06, 0.4, fd);
  diffuseColor.a = clamp(smoothstep(0.05, 0.16, fd) * (0.22 + 0.4 * fsh + 0.33 * smoothstep(0.4, 0.8, fd)) + foam * 0.45, 0.0, 0.95);
  // di dalam rumah: cahaya langit (hemi) tidak terhalang atap untuk air ini → diredupkan supaya tidak lebih terang dari luar
  diffuseColor.rgb *= 1.0 - 0.55 * uIndoor;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.75, foam);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float e = 0.12, h0 = fwave(fp, uTime);
    vec3 nW = vec3(-(fwave(fp + vec2(e, 0.0), uTime) - h0) / e, 1.0, -(fwave(fp + vec2(0.0, e), uTime) - h0) / e);
    if (uRain > 0.0) { // cincin tetes hujan: sel 0,8 m, fase acak per sel, cincin melebar lalu pudar
      vec2 g = fp / 0.55, ci = floor(g), f = fract(g) - 0.5;
      float ph = fh21(ci), t = fract(uTime * 1.3 + ph * 7.0);
      f -= (vec2(fh21(ci + 3.1), fh21(ci + 7.7)) - 0.5) * 0.4;
      float r = length(f), ring = exp(-pow((r - t * 0.3) * 30.0, 2.0)) * (1.0 - t) * (1.0 - t) * step(ph, uRain);
      nW.xz += f / max(r, 1e-3) * ring * 0.22;
    }
    nW = normalize(nW);
    fN = nW;
    normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { // pantulan langit (Fresnel air, F0 2 %): dari mata orang berdiri hampir semua permukaan terlihat landai → air memantulkan
    // langit dan awan; buih dan sampah tidak memantul
    vec3 Vw = normalize(cameraPosition - vFW);
    // air keruh beriak bukan cermin: Fresnel dibatasi 0,45 dan langit diambil buram (mip 4); lapisan tipis di tepi tetap
    // berkilap (minimal 0,16) supaya terbaca sebagai air, bukan tanah becek
    float F0 = 0.02 + 0.98 * pow(1.0 - max(dot(Vw, fN), 0.0), 5.0);
    float F = min(max(F0, 0.16 * (1.0 - fsh)), 0.45) * (1.0 - foam * 0.85) * (1.0 - 0.85 * uIndoor);
    vec3 rdir = reflect(-Vw, fN);
    rdir.y = abs(rdir.y);
#ifdef FREAL
    vec3 sk = min(skyAt(rdir, 4.0), vec3(2.2));
    sk = mix(sk, vec3(dot(sk, vec3(0.2126, 0.7152, 0.0722))) * 0.85, min(1.0, uRain * 1.1)); // hujan: langit mendung kelabu (game/rainfx.js)
    totalEmissiveRadiance += sk * F;
#else
    totalEmissiveRadiance += mix(uHorizon, uHorizon * vec3(0.75, 0.85, 1.1), rdir.y) * F * 0.9;
#endif
    diffuseColor.rgb *= 1.0 - F;
    diffuseColor.a = mix(diffuseColor.a, 0.95, F * smoothstep(0.05, 0.25, fd));
  }`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'banjir';
  mesh.renderOrder = 20; // di bawah dinding zona (30), di atas lapisan datar dan permukaan danau
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false; // muncul begitu muka air > 0
  scene.add(mesh);
  const tris = geo.index.count / 3;
  let inT = 0, inOn = 0, muted = false;
  const C_SHALLOW = U.uShallow.value.clone(), C_DEEP = U.uDeep.value.clone(), GREY = new THREE.Color();

  const f = {
    sim, mesh, peil, tris, name: sim.name, intensity: sim.intensity,
    get L() { return sim.L; },
    S: (x, y) => sim.depth(x, y),
    D: (x, y) => sim.depth(x, y),
    soon: (x, y, dtk = 30) => sim.depthSoon(x, y, dtk),
    // ev = kejadian zona frame ini ('announce' | 'shrink' | 'next' | 'final' | null)
    update(dt, ev) {
      sim.update(dt);
      if (ev === 'announce' || ev === 'next') sim.onZone(zone.next);
      U.uLevel.value = sim.L;
      U.uTime.value += dt;
      if (col && camera && (inT -= dt) <= 0) { inT = 0.25; inOn = camera.position.y < 9 && col.inBuilding(camera.position.x, -camera.position.z) >= 0 ? 1 : 0; }
      U.uIndoor.value += (inOn - U.uIndoor.value) * Math.min(1, dt * 4);
      mesh.visible = sim.L > 0.05;
    },
    // tingkat tanpa pasca-proses (Hemat): tidak ada lintasan saturasi mendung, lumpur tampil jingga → warna air digeser
    // ke kelabu-cokelat (60 % menuju kelabu seterang warna asalnya); mute(false) mengembalikan warna asal
    mute(on) {
      if (!!on === muted) return; muted = !!on;
      for (const [u, c0] of [[U.uShallow, C_SHALLOW], [U.uDeep, C_DEEP]]) { u.value.copy(c0); if (muted) { const l = c0.r * 0.2126 + c0.g * 0.7152 + c0.b * 0.0722; u.value.lerp(GREY.setRGB(l * 0.96, l, l * 1.05), 0.6); } }
    },
    // peil berubah setempat (Titik Luapan, P6): salin ulang atribut aE
    refreshE() { geo.attributes.aE.array.set(peil.E); geo.attributes.aE.needsUpdate = true; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); if (zone.accept === sim.accept) zone.accept = null; },
  };
  return f;
}
