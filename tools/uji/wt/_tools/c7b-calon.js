// c7b-calon.js — teks VM_FS_LIGHT calon untuk kalibrasi C7b di halaman uji (alat lokal, BUKAN bagian repo).
// ARGS[0] = JSON { id: { ch: 'max'|'lum', lo, hi, k1, k2, p, aoW, tint, tintL, skin: true|false, gate: true|false }, … }
// tintL: seperti tint tetapi dinormalkan ke luminans albedo (kuat isi tetap, hanya warnanya ikut albedo)
// → __C7B.calon[id] = teks. aoW: bobot AO bake atas isi (1 = seperti C7: isi × AO), tint: isi diwarnai kroma albedo,
// skin false: isi tidak berlaku untuk material ber-skin (SF_GUN), gate: dikali uVmSh (kode yang disajikan harus punya uVmSh)
const B = window.__C7B;
if (!B) return 'pasang c7b-uji.js dulu';
const P = JSON.parse(ARGS[0]);
const f = (v) => { const s = String(+v); return s.indexOf('.') >= 0 || s.indexOf('e') >= 0 ? s : s + '.0'; };
const out = {};
for (const id in P) {
  const o = Object.assign({ ch: 'max', lo: 0.03, hi: 0.12, k1: 0.048, k2: 0.1, p: 4, aoW: 1, tint: 0, tintL: 0, skin: true, gate: false }, P[id]);
  const ch = o.ch === 'lum' ? 'dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))' : 'max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))';
  const guard = '#if NUM_HEMI_LIGHTS > 0 && !defined(VM_GLASS)' + (o.skin ? '' : ' && !defined(SF_GUN)');
  const tint = o.tint ? ` * ((diffuseColor.rgb + ${f(o.tint)}) / (vmMx + ${f(o.tint)}))` : o.tintL ? ` * ((diffuseColor.rgb + ${f(o.tintL)}) / (dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) + ${f(o.tintL)}))` : '';
  const t = '\n  { float vmAo = vWx.x, vmD = mix(1.0, vmAo, 0.5); vec3 vmFill = vec3(0.0), vmRim = vec3(0.0);\n' + guard + '\n' +
    (o.gate ? '    if (uVmSh > 0.0) {\n' : '    {\n') +
    `      float vmMx = ${ch};\n` +
    `      float vmDk = ${o.gate ? 'uVmSh * ' : ''}(1.0 - smoothstep(${f(o.lo)}, ${f(o.hi)}, vmMx));\n` +
    '      float vmSl = max(dot(hemisphereLights[0].skyColor, vec3(0.2126, 0.7152, 0.0722)), 1e-3);\n' +
    '      vec3 vmSky = hemisphereLights[0].skyColor / vmSl, vmGnd = hemisphereLights[0].groundColor / vmSl;\n' +
    `      vmFill = vmDk * ${f(o.k1)} * mix(vmGnd, vmSky, 0.5 + 0.5 * dot(geometryNormal, hemisphereLights[0].direction))${tint};\n` +
    `      vmRim = vmDk * ${f(o.k2)} * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), ${f(o.p)}) * vmSky; }\n#endif\n` +
    '    reflectedLight.indirectDiffuse *= vmAo; reflectedLight.indirectSpecular *= mix(1.0, vmAo, 0.85);\n' +
    `    reflectedLight.indirectDiffuse += vmFill * mix(1.0, vmAo, ${f(o.aoW)}); reflectedLight.indirectSpecular += vmRim * mix(1.0, vmAo, 0.85);\n` +
    '    reflectedLight.directDiffuse *= vmD; reflectedLight.directSpecular *= vmD; }\n';
  B.calon[id] = t; out[id] = t.length;
}
return out;
