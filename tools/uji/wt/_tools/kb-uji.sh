#!/bin/bash
# kb-uji.sh <id> "<varian…>" <sufiks> [langkah…] — Kostum bundel §7/§9: urutan uji peramban satu kostum (serve 8875 + cdpd 9375 nyala).
# Langkah bawaan: muat hijau bolong lekuk tembus kapsul tempel gerak bagian kamera polos regang. Keluaran JSON di $S/uji/<nama>-<langkah>-
# [<varian>-]<sufiks>.json + ringkasan satu baris per butir. Variabel: IZIN (izin kulit hijau, wajib untuk 'hijau'), TEMPEL ("bagian,…:sisi"
# untuk tempel_cek; kosong = lewati). tembus: semua varian yang diberi × 11 senjata × 16 pose + v3 di muat yang sama (+ serong); tanpa vest1 sejak G1c (keputusan integrator (c), cadangan kb-uji.sh.asli).
# 'hijau' close-up kulit_hijau.js butuh baris katalog (foto2.js → equipCostume); badan penuh kb-hijau.js tidak.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-04/kostum-bundel/uji; G=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb
export CDP_API=9375 TMPDIR=$G/tmp; mkdir -p $S $G/tmp
ID=$1; VARS=$2; SUF=$3; shift 3; STEPS=${@:-muat hijau bolong lekuk tembus kapsul tempel gerak bagian kamera polos regang}; N=${ID#char_}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
TO 10 $T/cdp eval 1 >/dev/null 2>&1 || { echo "cdpd 9375 MATI"; exit 9; }
py() { python3 -c "$1" "${@:2}"; }
for st in $STEPS; do case $st in
  muat) $T/kb-env.sh muat;;
  hijau) [ -z "$IZIN" ] && { echo "hijau: IZIN kosong"; continue; }
    for v in $VARS; do
      TO 20 $T/cdp size 1280 720 >/dev/null
      if TO 60 $T/cdp run $T/foto2.js $ID $v 0 1.05 1.6 0 0 ar siaga 0.05 | grep -q "\"costume\": \"$ID\""; then
        TO 120 $T/cdp run $T/kulit_hijau.js ukur $ID $v $IZIN > $S/$N-hijauDekat-$v-$SUF.json
        py "import json,sys;d=json.load(open(sys.argv[1]));print('hijau dekat',sys.argv[2],d.get('izin'),'total',d.get('total'),[(s['v'],s['hijau']) for s in d.get('sudut',[]) if s['hijau']])" $S/$N-hijauDekat-$v-$SUF.json $v
      else echo "hijau dekat $v: foto2/equipCostume gagal (baris katalog?)"; fi
      TO 60 $T/cdp run $T/kb-pose.js $ID $v siaga >/dev/null; TO 300 $T/cdp run $T/kb-hijau.js $IZIN > $S/$N-hijau-$v-$SUF.json
      py "import json,sys;d=json.load(open(sys.argv[1]));print('hijau badan',sys.argv[2],d.get('vonis'),'maksPx',d.get('maksPx'),'gugus',d.get('maksGugus'),'total',d.get('total'),[(b['pose'],b['az'],b['hijau'],b['gugus']) for b in d.get('buruk',[])[:4]])" $S/$N-hijau-$v-$SUF.json $v
    done;;
  bolong) for v in $VARS; do [ $v = m1 -o $v = f1 ] || continue; TO 60 $T/cdp run $T/kb-pose.js $ID $v siaga >/dev/null; TO 300 $T/cdp run $T/kb-bolong.js siaga,bidik,lari0,jongkok 1 > $S/$N-bolong-$v-$SUF.json
      TO 30 $T/cdp eval 'window.__KBB || ""' | sed 's/^data:image\/jpeg;base64,//' | base64 -d > $S/$N-bolong-$v-$SUF.jpg 2>/dev/null
      py "import json,sys;d=json.load(open(sys.argv[1]));print('bolong',sys.argv[2],'total',d.get('total'),'rata',d.get('rata'),'maks',d.get('maks'),'>150',[(b['pose'],b['az'],b['el'],b['px']) for b in d.get('lebih150',[])][:8])" $S/$N-bolong-$v-$SUF.json $v; done;;
  lekuk) echo "lekuk (cm, [siaga, bidik]): $(TO 60 $T/cdp run $T/lekuk_ukur.js $ID,char_default ${VARS// /,} | tr -d '\n ')";;
  tembus) TO 400 $T/cdp run $T/kb-tembus.js "$N,v3" ${VARS// /,} '' '' >/dev/null; TO 120 node $T/tembus_ambil.mjs $S/$N-tembus-$SUF.json >/dev/null; node $T/kb-tembus-ringkas.mjs $S/$N-tembus-$SUF.json | grep "^$N:"
    TO 200 $T/cdp run $T/kb-tembus.js "$N,v3" ${VARS// /,} '' serongK,serongN >/dev/null; TO 120 node $T/tembus_ambil.mjs $S/$N-tembusSerong-$SUF.json >/dev/null
    py "import json,sys;J=json.load(open(sys.argv[1]));C=J['cols'];r=[x for x in J['rows'] if x[0]==sys.argv[2]];b=max(r,key=lambda x:x[4]);v=[x for x in J['rows'] if x[0]=='v3'];bv=max(v,key=lambda x:x[4]);print('tembus serong ±0,5 rad: maks',b[4],'/'.join(map(str,b[1:4])),'· v3 maks',bv[4],'· >1cm',sum(1 for x in r if x[4]>1))" $S/$N-tembusSerong-$SUF.json $N;;
  kapsul) for v in $VARS; do [ $v = m1 -o $v = f1 ] || continue; TO 300 $T/cdp run $T/kb-kapsul.js $ID $v > $S/$N-kapsul-$v-$SUF.json
      py "import json,sys;d=json.load(open(sys.argv[1]));print('kapsul',sys.argv[2],d.get('vonis'),'kelompok',{k:(v['maksCm'],v['at']) for k,v in d.get('kelompok',{}).items()},'tanah tiarap',d.get('tanahTiarapCm'),'terburuk',d.get('terburuk',[])[:4]) if 'vonis' in d else print('kapsul',sys.argv[2],d)" $S/$N-kapsul-$v-$SUF.json $v; done;;
  tempel) [ -z "$TEMPEL" ] && { echo "tempel: TEMPEL kosong, dilewati"; continue; }
    for tp in $TEMPEL; do IFS=: read parts side alas <<< "$tp"; for v in $VARS; do [ $v = m1 -o $v = f1 ] || continue
      TO 200 $T/cdp run $T/tempel_cek.js $ID $v $parts $side $alas > $S/$N-tempel-$parts-$v-$SUF.json
      py "import json,sys;d=json.load(open(sys.argv[1]));
if 'rest' not in d: print('tempel',sys.argv[2],sys.argv[3],d); sys.exit()
P=[k for k in d if k not in ('back','tris','rest')];mn=min(d[k]['minCm'] for k in P if d[k]);p95=max(d[k]['p95Cm'] for k in P if d[k]);r=d['rest'];ok=r['medCm']<=0.8 and r['p95Cm']<=1.5 and mn>=-0.3 and p95<=2.0
print('tempel',sys.argv[2],sys.argv[3],'LULUS' if ok else 'GAGAL','diam med',r['medCm'],'p95',r['p95Cm'],'· semua pose min',mn,'p95 maks',p95,'n',r['n'])" $S/$N-tempel-$parts-$v-$SUF.json $parts $v; done; done;;
  gerak) for v in $VARS; do [ $v = m1 -o $v = f1 ] || continue; TO 300 $T/cdp run $T/gerak.js metrik $ID $v all > $S/$N-gerak-$v-$SUF.json; TO 200 $T/cdp run $T/gerak.js biaya $ID $v > $S/$N-biaya-$v-$SUF.json
    python3 - $S/$N-gerak-$v-$SUF.json $S/$N-biaya-$v-$SUF.json $v <<'PY'
import json,sys
d=json.load(open(sys.argv[1])); b=json.load(open(sys.argv[2]))
if 'res' not in d: print('gerak',sys.argv[3],d); sys.exit()
r={x['sc']:x for x in d['res']}
nan=any(x['nan'] for x in d['res']); ld=max(x['lenDevPct'] for x in d['res']); lag=max(x['lagCm'] for x in d['res']); pen={k:(r[k]['penPct'],r[k]['penMaxPct']) for k in ('diam','lari')}
print('gerak',sys.argv[3],'rantai',d['chains'],'NaN',nan,'ruas%',ld,'getar',r['diam'].get('jitterMm'),'tenang',r['lari'].get('settleS'),'kedip',r['lari'].get('flickPerS'),'pingpong',r['lari'].get('pingPongPerS'),'lag maks',lag,'(',max(d['res'],key=lambda x:x['lagCm'])['sc'],') tembus diam/lari',pen,'biaya',b.get('springMs'),'ms')
PY
    done;;
  bagian) TO 20 $T/cdp size 1280 720 >/dev/null; TO 60 $T/cdp run $T/kb-pose.js $ID m1 siaga >/dev/null; TO 300 $T/cdp run $T/kb-bagian.js > $S/$N-bagian-m1-$SUF.json
    py "import json,sys;d=json.load(open(sys.argv[1]));print('bagian kotak gelap',d.get('vonisKotak'),d.get('kotakGelap'));[print('  ',k,o['ukuranCm'],'besar' if o['besar'] else '',' '.join(f\"{nm}:{o[nm]['px']}\" for nm in ('lobi-depan','lobi-34kiri','lobi-belakang','laga'))) for k,o in d.get('bagian',{}).items()]" $S/$N-bagian-m1-$SUF.json;;
  kamera) TO 20 $T/cdp size 1280 720 >/dev/null; for v in $VARS; do [ $v = m1 -o $v = f1 ] || continue; TO 60 $T/cdp run $T/kb-pose.js $ID $v siaga >/dev/null; TO 200 $T/cdp run $T/kb-kamera.js siaga,lari2,jongkok,bidikA4,bidikB4 1 > $S/$N-kamera-$v-$SUF.json
      TO 30 $T/cdp eval 'window.__KBK || ""' | sed 's/^data:image\/jpeg;base64,//' | base64 -d > $S/$N-kamera-$v-$SUF.jpg 2>/dev/null
      py "import json,sys;d=json.load(open(sys.argv[1]));print('kamera',sys.argv[2],'minJarak',d.get('minJarakPx'),'kotak',d.get('maksKotakPx'),'tutupan',d.get('maksTutupanPct'),[(p['pose'],p['jarakPx'],p['kotakTengahPx'],p['tutupanPct']) for p in d.get('pose',[])])" $S/$N-kamera-$v-$SUF.json $v; done;;
  polos) for az in 0 180; do TO 120 $T/polos_cek.sh $ID m1 $az; done;;
  regang) for v in $VARS; do [ $v = m1 -o $v = f1 ] || continue; TO 300 $T/cdp run $T/kb-regang.js $ID $v > $S/$N-regang-$v-$SUF.json
      py "import json,sys;d=json.load(open(sys.argv[1]));print('regang',sys.argv[2],d.get('vonis'),'>2,5× non-pegas',d.get('gt25NonPegas'),'>1,8×%',d.get('gt18NonPegasPct'),'tanpa tubuh v3',d.get('tanpaTubuhV3'),'pegas >1,8/>2,5',d.get('pegasGt18'),d.get('pegasGt25'),'bagian',{k:(o['gt25'],o['gt18'],o['maks'],o['at']) for k,o in list(d.get('bagian',{}).items())[:6]})" $S/$N-regang-$v-$SUF.json $v; done;;
  logs) echo "logs: $(TO 10 $T/cdp logs | tr -d '\n' | cut -c1-400)";;
esac; done
echo "logs akhir: $(TO 20 $T/cdp eval 'JSON.stringify((window.__LOGS||[]).slice(0,6))' | cut -c1-400)"
