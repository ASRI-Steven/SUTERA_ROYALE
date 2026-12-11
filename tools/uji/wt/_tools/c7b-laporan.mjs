// c7b-laporan.mjs — ringkas data ukur C7b (K1–K4) jadi tabel teks (alat lokal). node c7b-laporan.mjs <folder data>
import fs from 'node:fs';
const D = process.argv[2];
const rd = (f) => { try { return JSON.parse(fs.readFileSync(D + '/' + f, 'utf8')); } catch (e) { return null; } };
const K3 = ['gun_garuda', 'gun_kawung', 'gun_reog', 'gun_rotan', 'gun_phinisi', 'gun_cendrawasih', 'gun_ijen', 'gun_piring', 'gun_sasirangan', 'gun_jepara', 'gun_perak', 'gun_layang', 'gun_rempah'];
const p4 = (v) => (v == null ? '   -  ' : v.toFixed(4));
const p2 = (v) => (v == null ? '  - ' : v.toFixed(2));
const out = [];
const log = (s = '') => out.push(s);
for (const tn of ['ultra', 'hemat']) {
  const k1 = rd(`k1-teduh-${tn}.json`);
  if (!k1) continue;
  log(`== K1 teduh, ${tn} (keyK ${k1[0].cahaya.keyK}, gerbang ${k1[0].cahaya.gerbang}, kanvas ${k1[0].cahaya.W}×${k1[0].cahaya.H}): median luminans linear dark / poly`);
  log('jenis     mode   | main            | C7              | C7b             | C7b min');
  let mn = 9, mnAt = '', mnC7 = 9;
  for (const r of k1) {
    const L = r.lum, m = Math.min(L.now.dark ?? 9, L.now.poly ?? 9), mc = Math.min(L.c7.dark ?? 9, L.c7.poly ?? 9);
    if (m < mn) { mn = m; mnAt = r.kind + (r.ads ? ' ADS' : ' pinggul'); }
    mnC7 = Math.min(mnC7, mc);
    log(`${r.kind.padEnd(9)} ${r.ads ? 'ADS    ' : 'pinggul'}| ${p4(L.main.dark)} ${p4(L.main.poly)} | ${p4(L.c7.dark)} ${p4(L.c7.poly)} | ${p4(L.now.dark)} ${p4(L.now.poly)} | ${p4(m)}${m < 0.035 ? '  < 0,035' : ''}`);
  }
  log(`→ C7b terendah ${p4(mn)} (${mnAt}); C7 terendah ${p4(mnC7)}. K1 ${mn >= 0.035 ? 'LULUS' : 'GAGAL'} (ambang 0,035). Konsol: ${k1[k1.length - 1].logs} baris.`);
  log();
  for (const [f, judul] of [[`skin-matahari-${tn}.json`, 'K2 MATAHARI'], [`skin-teduh-${tn}.json`, 'K3 TEDUH']]) {
    const R = rd(f);
    if (!R) continue;
    log(`== ${judul}, ${tn}, ar (keyK ${R[0].cahaya.keyK}, gerbang ${R[0].cahaya.gerbang}): selisih rata-rata |ΔRGB| /255 terhadap main — kotak senjata (tangan di kotak ikut) / tanpa tangan; uji nol main vs main`);
    log('skin              mode    | C7 kotak  tnpTgn | C7b kotak tnpTgn  maks | rona8 C7b med/p90 | ronaLin senjata C7b med/p90 merah keluar% | nol');
    let mxAll = 0, mxK3 = 0, fail = [];
    for (const r of R) {
      const c = r.beda.c7, n = r.beda.now, rl = r.ronaLin.now && r.ronaLin.now.senjata, m = rl && rl.merah;
      const isK3 = K3.includes(r.skin);
      mxAll = Math.max(mxAll, n.kotak); if (isK3) mxK3 = Math.max(mxK3, n.kotak);
      if (n.kotak > 4 && (judul.startsWith('K2') || isK3)) fail.push(`${r.skin}${r.ads ? ' ADS' : ''} ${p2(n.kotak)}`);
      log(`${r.skin.padEnd(17)} ${r.ads ? 'ADS    ' : 'pinggul'} | ${p2(c.kotak).padStart(6)} ${p2(c.kotakTanpaTangan).padStart(6)} | ${p2(n.kotak).padStart(6)} ${p2(n.kotakTanpaTangan).padStart(6)} ${String(n.maks).padStart(5)} | ${p2(n.rona.med)}/${p2(n.rona.p90)} | ${rl ? p2(rl.med) + '/' + p2(rl.p90) : '-'} ${m ? m.hueAcuan + '→' + m.hueVarian + ' ' + m.keluar + '%' : '-'} | ${r.beda.nol.kotak}${isK3 ? '  [K3]' : ''}`);
    }
    if (judul.startsWith('K2')) log(`→ C7b maks semua skin ${p2(mxAll)} /255. K2 ${mxAll <= 4 ? 'LULUS' : 'GAGAL: ' + fail.join(', ')}.`);
    else log(`→ C7b maks daftar K3 ${p2(mxK3)} /255 (semua skin ${p2(mxAll)}). K3 ${fail.length ? 'GAGAL: ' + fail.join(', ') : 'LULUS'}.`);
    log(`   Konsol: ${R[R.length - 1].logs} baris; varian miss ${R[R.length - 1].varian.miss}.`);
    log();
  }
  const km = rd(`k1-matahari-${tn}.json`);
  if (km) {
    log(`== K2 MATAHARI Baja Standar 11 senjata, ${tn} (keyK ${km[0].cahaya.keyK}, gerbang ${km[0].cahaya.gerbang}): kotak /255 C7 | C7b`);
    let mx = 0;
    for (const r of km) { mx = Math.max(mx, r.beda.now.kotak); log(`${r.kind.padEnd(9)} ${r.ads ? 'ADS    ' : 'pinggul'} | ${p2(r.beda.c7.kotak).padStart(6)} | ${p2(r.beda.now.kotak).padStart(6)}  lum dark main ${p4(r.lum.main.dark)} C7b ${p4(r.lum.now.dark)}`); }
    log(`→ C7b maks ${p2(mx)} /255. ${mx <= 4 ? 'LULUS' : 'GAGAL'}.`);
    log();
  }
  const kt = rd(`k1-teduh-${tn}.json`);
  if (kt) {
    log(`== K4 rona Baja Standar 11 senjata, teduh, ${tn}: ruang linear, piksel senjata berkroma (S ≥ 0,35) — |Δhue| med/p90 (°), merah: hue main→varian, keluar%`);
    for (const r of kt) {
      const f = (v) => { const s = r.ronaLin[v] && r.ronaLin[v].senjata, m = s && s.merah; return s ? `${p2(s.med)}/${p2(s.p90)}${m ? ` m${m.hueAcuan}→${m.hueVarian} k${m.keluar}%` : ''}` : '-'; };
      log(`${r.kind.padEnd(9)} ${r.ads ? 'ADS    ' : 'pinggul'} | C7 ${f('c7').padEnd(34)} | C7b ${f('now')}`);
    }
    log();
  }
}
console.log(out.join('\n'));
