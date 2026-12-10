// Hujan laga (rancangan zona-banjir §2.7, langkah P5): garis hujan di sekitar kamera, langit mendung murah, kilat + guntur
// saat badai, suara hujan. Hanya dibuat bila laga BR punya cuaca ≠ cerah (main.js startFlood); pada 'cerah' modul ini tidak
// membuat apa pun.
//
//   const rain = createRain({ scene, intensity: 2, post, sky, sun, hemi, audio, col });
//   rain.update(dt, camera, under)   // tiap frame; under = kamera di bawah air
//   rain.exposure                    // pengali eksposur pasca-proses (mendung + kilat)
//   rain.fogK                        // pengali kerapatan kabut pasca-proses
//
// Satu InstancedMesh (1 draw call): tiap garis = segi empat tipis yang menghadap kamera (billboard sumbu tegak). Posisi
// dihitung di vertex shader dari benih per instans: kotak 44 × 44 × 24 m yang "membungkus" kamera (garis diam di dunia
// saat kamera bergerak, tidak ikut terseret), jatuh 9–11 m/dtk, miring sedikit oleh angin. CPU per frame = beberapa uniform.
import * as THREE from 'three';

const NAME = ['cerah', 'gerimis', 'hujan', 'badai'];
const COUNT = [0, 520, 1000, 1400];          // garis hujan per intensitas (≤ 1.400 → ≤ 2,8 rb segitiga)
const EXPO = [1, 0.92, 0.84, 0.74];          // eksposur mendung
const FOGK = [1, 1.5, 2.0, 2.8];             // kabut pasca-proses lebih dekat
const SUN = [1, 0.62, 0.42, 0.3];            // matahari tertutup awan
const SAT = [1, 0.86, 0.76, 0.68];           // warna memudar (langit kelabu)
const SUNK = [1, 0.35, 0.12, 0.05];          // piringan matahari di kubah langit
const SKYG = [1, 0.9, 0.8, 0.68];            // kubah langit foto lebih gelap
const OVC = [0, 0.6, 0.82, 0.93];            // kubah langit → awan kelabu (bentuk awan foto tetap, biru hilang)
const ALPHA = [0, 0.36, 0.5, 0.6];
const LEN = [0, 0.7, 1.0, 1.3];              // panjang garis (m)
const VOL = [0, 0.35, 0.62, 0.9];            // suara hujan
const HALF = 22, HGT = 24;

export function createRain({ scene, intensity, post = null, sky = null, sun = null, hemi = null, audio = null, col = null }) {
  const n = Math.max(0, Math.min(3, intensity | 0));
  const N = COUNT[n];
  // satu segi empat: x −0,5…0,5 (lebar), y 0…1 (panjang, ujung bawah = 0)
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const seed = new Float32Array(N * 4);
  let s = 0x9e3779b9 ^ (n * 7919);
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < N; i++) { seed[i * 4] = rnd(); seed[i * 4 + 1] = rnd(); seed[i * 4 + 2] = rnd(); seed[i * 4 + 3] = rnd(); }
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  geo.instanceCount = N;
  quad.dispose();
  const U = {
    uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uAlpha: { value: ALPHA[n] }, uLen: { value: LEN[n] },
    uWind: { value: new THREE.Vector2(0.9 + n * 0.35, 0.35) }, uCol: { value: new THREE.Color('#dde3ea') }, uFade: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: `attribute vec4 aSeed; uniform vec3 uCam; uniform float uTime, uLen; uniform vec2 uWind; varying float vA; varying vec2 vUv;
const float H = ${HALF.toFixed(1)}, HG = ${HGT.toFixed(1)};
void main() {
  float sp = 9.0 + aSeed.w * 2.0;                                   // laju jatuh (m/dtk)
  // kotak 2H × HG × 2H di sekitar kamera, dibungkus: tiap garis punya tempat tetap di dunia
  vec2 xz = uCam.xz + mod(aSeed.xy * 2.0 * H - uCam.xz + H, 2.0 * H) - H;
  float y = uCam.y + HG * 0.4 - mod(aSeed.z * HG + uTime * sp - uCam.y, HG);
  vec2 w = uWind / sp;                                              // kemiringan karena angin
  xz += w * (y - uCam.y) * -1.0;
  vec3 base = vec3(xz.x, y, xz.y);
  vec3 up = normalize(vec3(-w.x, 1.0, -w.y));
  vec3 toCam = uCam - base; toCam.y = 0.0;
  vec3 side = normalize(cross(up, toCam + vec3(1e-4, 0.0, 0.0)));
  float d = length(uCam - base);
  float wid = 0.016 + d * 0.0022;                                   // jauh: sedikit lebih lebar supaya tidak berkedip
  vec3 p = base + side * position.x * wid + up * position.y * uLen;
  vA = smoothstep(0.6, 2.5, d) * (1.0 - smoothstep(HG * 0.6, H, d)); // terlalu dekat lensa / tepi kotak: pudar
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: `uniform float uAlpha, uFade; uniform vec3 uCol; varying float vA; varying vec2 vUv;
void main() {
  float a = uAlpha * uFade * vA * (1.0 - abs(vUv.x - 0.5) * 2.0) * smoothstep(0.0, 0.35, vUv.y);
  if (a < 0.004) discard;
  gl_FragColor = vec4(uCol, a);
}`,
  });
  mat.name = 'hujan';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'hujan';
  mesh.frustumCulled = false; // posisi dihitung di shader (kotak selalu mengelilingi kamera)
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 40; // setelah air banjir (20) dan dinding zona (30)
  if (N > 0) scene.add(mesh);

  // langit mendung murah: nilai lama disimpan untuk dikembalikan di dispose
  const sat0 = post && post.P && post.P.sat ? post.P.sat.value : null;
  const sunI0 = sun ? sun.intensity : 0;
  let dome = null;
  let domeMesh = null;
  if (sky) sky.traverse((o) => { if (!dome && o.material && o.material.uniforms && o.material.uniforms.uSunK) { dome = o.material.uniforms; domeMesh = o; } });
  const sunK = dome ? dome.uSunK : null, sunK0 = sunK ? sunK.value : 0, skyP = dome && dome.uSkyP ? dome.uSkyP.value : null, skyG0 = skyP ? skyP.y : 0;
  const hemiI0 = hemi ? hemi.intensity : 0;
  if (post && post.P && post.P.sat) post.P.sat.value = sat0 * SAT[n];
  if (sun) sun.intensity = sunI0 * SUN[n];
  if (sunK) sunK.value = sunK0 * SUNK[n];
  if (skyP) skyP.y = skyG0 * SKYG[n];
  // langit mendung: shader kubah langit foto (realism.js skyDomeMaterial) ditambal saat hujan saja — warna digeser ke kelabu
  // menurut terang foto (awan tetap terbaca), lebih gelap di zenit; dikembalikan di dispose
  const domeMat = dome ? domeMesh.material : null, domeFS = domeMat ? domeMat.fragmentShader : null;
  if (domeMat && OVC[n] > 0 && domeFS.includes('gl_FragColor = vec4(c, 1.0);')) {
    domeMat.uniforms.uOvc = { value: OVC[n] };
    domeMat.fragmentShader = domeFS.replace('void main() {', 'uniform float uOvc;\nvoid main() {').replace('gl_FragColor = vec4(c, 1.0);',
      `{ float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); vec3 gTop = vec3(0.36, 0.38, 0.41), gHor = vec3(0.62, 0.64, 0.66);
    vec3 g = mix(gHor, gTop, smoothstep(0.0, 0.6, d.y)) * (0.7 + 0.6 * smoothstep(0.15, 1.1, l)) * uSkyP.y * 1.3;
    c = mix(c, g, uOvc); }
  gl_FragColor = vec4(c, 1.0);`);
    domeMat.needsUpdate = true;
  }

  // kilat (badai): kilatan 2–3 denyut, guntur menyusul (jarak 0,3–3 km → tertunda d/343 dtk)
  let nextBolt = n >= 3 ? 6 + Math.random() * 8 : Infinity, bolt = -1, boltD = 0, thunderAt = -1, t = 0, flash = 0, inT = 0, indoor = 0;
  const r = {
    mesh, name: NAME[n], intensity: n, count: N, tris: N * 2,
    exposure: EXPO[n], fogK: FOGK[n],
    get flash() { return flash; },
    update(dt, cam, under = false) {
      t += dt;
      U.uTime.value = t;
      U.uCam.value.copy(cam.position);
      mesh.visible = N > 0 && !under;
      // kamera di dalam gedung: garis hujan tetap di luar (pudar), suara teredam
      if (col && (inT -= dt) <= 0) { inT = 0.3; indoor = cam.position.y < 9 && col.inBuilding(cam.position.x, -cam.position.z) >= 0 ? 1 : 0; }
      U.uFade.value += ((indoor ? 0.15 : 1) - U.uFade.value) * Math.min(1, dt * 3);
      if (t >= nextBolt) { bolt = t; boltD = 300 + Math.random() * 2700; thunderAt = t + Math.min(6, boltD / 343); nextBolt = t + 9 + Math.random() * 14; }
      flash = 0;
      if (bolt >= 0) {
        const a = t - bolt;
        // tiga denyut cepat lalu padam: 0–0,07 · 0,13–0,2 · 0,32–0,38 dtk
        flash = a < 0.07 ? 1 : a < 0.13 ? 0.15 : a < 0.2 ? 0.75 : a < 0.32 ? 0.1 : a < 0.38 ? 0.45 : a < 0.6 ? 0.45 * (1 - (a - 0.38) / 0.22) : 0;
        if (a > 0.6) bolt = -1;
      }
      if (thunderAt >= 0 && t >= thunderAt) { thunderAt = -1; if (audio && audio.finisher) audio.finisher('petir', boltD < 900 ? 3 : 1, boltD / 12, (Math.random() - 0.5) * 1.2); }
      const k = flash * (1.1 - Math.min(1, boltD / 3000) * 0.5);
      // kilat menerangi, tidak memutihkan layar: eksposur ≤ ×1,39 dan cahaya langit ≤ ×1,88 (semula ×2,76 dan ×3,75; di Ultra
      // lebih dari separuh layar > 200 selama 1–2 frame)
      r.exposure = EXPO[n] * (1 + 0.35 * k);
      if (hemi) hemi.intensity = hemiI0 * (1 + 0.8 * k);
      if (audio && audio.rainLevel) audio.rainLevel(under ? 0 : VOL[n] * (indoor ? 0.45 : 1), indoor || under);
    },
    dispose() {
      scene.remove(mesh); geo.dispose(); mat.dispose();
      if (sat0 != null) post.P.sat.value = sat0;
      if (sun) sun.intensity = sunI0;
      if (sunK) sunK.value = sunK0;
      if (skyP) skyP.y = skyG0;
      if (domeMat && domeMat.fragmentShader !== domeFS) { domeMat.fragmentShader = domeFS; delete domeMat.uniforms.uOvc; domeMat.needsUpdate = true; }
      if (hemi) hemi.intensity = hemiI0;
      if (audio && audio.rainLevel) audio.rainLevel(0);
    },
  };
  return r;
}
