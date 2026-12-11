// Senja berkabut untuk mode arena (Ronda Malam; rancangan mode-baru §"Suasana senja berkabut", antrean §72 butir 13).
// Memakai kendali langit yang sama dengan hujan (game/rainfx.js): matahari + cahaya langit diredupkan, kubah langit foto
// ditambal jadi gradasi senja (bentuk awan foto tetap), eksposur dan kabut pasca-proses lewat exposure/fogK, lampu jalan
// dan jendela gedung menyala (fase 'dusk' milik peta).
//   const dusk = createDusk({ post, sky, sun, hemi, lamps, nightU });
//   dusk.exposure, dusk.fogK     // pengali untuk post.render (seperti rain)
//   dusk.sky                     // warna kabut / latar datar (Hemat: tanpa pasca-proses, tanpa kubah langit)
//   dusk.sunK, dusk.hemiK, dusk.sunCol   // untuk lampu senjata orang pertama (player.vm.setLight)
// Dibuat sekali saat laga mulai; halaman dimuat ulang setelah laga, dispose() ada untuk kelengkapan.
import * as THREE from 'three';

const SUN_K = 0.42, HEMI_K = 0.72, EXPO = 0.8, FOGK = 5, SAT = 0.9, SUNK = 0.25, SKYG = 0.8;

export function createDusk({ post = null, sky = null, sun = null, hemi = null, lamps = null, nightU = null }) {
  const sunCol = new THREE.Color('#ffb27a');   // matahari rendah: jingga
  const hemiCol = new THREE.Color('#c9cdf0');  // cahaya langit: kebiruan
  const fog = new THREE.Color('#8c7c78');      // kabut senja: kelabu hangat
  const sat0 = post && post.P && post.P.sat ? post.P.sat.value : null;
  const sunI0 = sun ? sun.intensity : 0, sunC0 = sun ? sun.color.clone() : null;
  const hemiI0 = hemi ? hemi.intensity : 0, hemiC0 = hemi ? hemi.color.clone() : null;
  let dome = null, domeMesh = null;
  if (sky) sky.traverse((o) => { if (!dome && o.material && o.material.uniforms && o.material.uniforms.uSunK) { dome = o.material.uniforms; domeMesh = o; } });
  const sunK = dome ? dome.uSunK : null, sunK0 = sunK ? sunK.value : 0, skyP = dome && dome.uSkyP ? dome.uSkyP.value : null, skyG0 = skyP ? skyP.y : 0;
  const fogCol0 = post && post.U && post.U.uFogCol ? post.U.uFogCol.value.clone() : null;
  const pSun0 = post && post.U && post.U.uSunCol ? post.U.uSunCol.value.clone() : null;
  const pSky0 = post && post.U && post.U.tSky ? [post.U.tSky.value, post.U.uSkyP.value.x, post.U.uSkyP.value.y] : null;
  const night0 = nightU ? nightU.value : 0;

  if (sat0 != null) post.P.sat.value = sat0 * SAT;
  if (sun) { sun.intensity = sunI0 * SUN_K; sun.color.lerp(sunCol, 0.6); }
  if (hemi) { hemi.intensity = hemiI0 * HEMI_K; hemi.color.lerp(hemiCol, 0.45); }
  if (sunK) sunK.value = sunK0 * SUNK;
  if (skyP) skyP.y = skyG0 * SKYG;
  // kabut pasca-proses: warna tetap (bukan langit foto siang di arah itu) → varian tanpa SKYMAP + uFogCol
  if (post && post.setSky && pSky0) post.setSky(null, pSky0[1], pSky0[2]);
  if (fogCol0) post.U.uFogCol.value.copy(fog);
  if (pSun0) post.U.uSunCol.value.lerp(sunCol, 0.6).multiplyScalar(0.5);
  if (nightU) nightU.value = 0.6;
  if (lamps && lamps.userData.set) lamps.userData.set('dusk');
  // kubah langit foto → gradasi senja: zenit biru tua, kaki langit jingga pudar; awan foto tetap terbaca lewat terang foto
  const domeMat = dome ? domeMesh.material : null, domeFS = domeMat ? domeMat.fragmentShader : null;
  if (domeMat && domeFS.includes('gl_FragColor = vec4(c, 1.0);')) {
    domeMat.fragmentShader = domeFS.replace('gl_FragColor = vec4(c, 1.0);',
      `{ float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); vec3 gTop = vec3(0.10, 0.13, 0.24), gMid = vec3(0.42, 0.34, 0.42), gHor = vec3(0.86, 0.50, 0.30);
    float h = max(d.y, 0.0); vec3 g = mix(mix(gHor, gMid, smoothstep(0.0, 0.16, h)), gTop, smoothstep(0.1, 0.62, h));
    g *= (0.72 + 0.5 * smoothstep(0.15, 1.1, l)) * uSkyP.y * 1.25;
    c = mix(c, g, 0.9); }
  gl_FragColor = vec4(c, 1.0);`);
    domeMat.needsUpdate = true;
  }

  return {
    exposure: EXPO, fogK: FOGK, sky: fog, sunK: SUN_K, hemiK: HEMI_K, sunCol,
    dispose() {
      if (sat0 != null) post.P.sat.value = sat0;
      if (sun) { sun.intensity = sunI0; sun.color.copy(sunC0); }
      if (hemi) { hemi.intensity = hemiI0; hemi.color.copy(hemiC0); }
      if (sunK) sunK.value = sunK0;
      if (skyP) skyP.y = skyG0;
      if (post && post.setSky && pSky0) post.setSky(pSky0[0], pSky0[1], pSky0[2]);
      if (fogCol0) post.U.uFogCol.value.copy(fogCol0);
      if (pSun0) post.U.uSunCol.value.copy(pSun0);
      if (nightU) nightU.value = night0;
      if (lamps && lamps.userData.set) lamps.userData.set('day');
      if (domeMat && domeMat.fragmentShader !== domeFS) { domeMat.fragmentShader = domeFS; domeMat.needsUpdate = true; }
    },
  };
}
