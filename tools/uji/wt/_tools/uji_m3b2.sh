#!/bin/bash
# uji_m3b2.sh <id> <varian…> <sufiks> [langkah…] — Kostum M3b-2 §7.3: urutan uji peramban satu kostum (server 8853 + cdpd 9353 sudah
# nyala). Langkah bawaan: muat lekuk tembus hijau polos gerak. Keluaran JSON ke $S/uji/<nama>-<langkah>-<sufiks>.json + ringkasan.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-11-26/kostum-m3b2/uji
export CDP_API=${CDP_API:-9353}
ID=$1; VARS=$2; SUF=$3; shift 3; STEPS=${@:-muat lekuk tembus hijau polos gerak}; N=${ID#char_}; mkdir -p $S
POSES=lobi,lari0,lari1,lari2,lari3,lari4,lari5,lari6,lari7,jongkok,bidikB,bidik,bidikA,jbidik,rl30,rl60
$T/cdp eval 1 >/dev/null 2>&1 || { echo "cdpd 9353 MATI"; exit 9; }
for st in $STEPS; do case $st in
  muat) $T/cdp open http://127.0.0.1:8853/royale.html >/dev/null; $T/cdp wait 'window.__G && window.__G.phase === "menu"' 150 >/dev/null; $T/cdp run $T/setup.js >/dev/null; $T/cdp logs >/dev/null; echo "muat ok";;
  lekuk) $T/cdp run $T/lekuk_ukur.js $ID ${VARS// /,} | tr -d '\n ' ; echo;;
  tembus) $T/cdp run $T/tembus.js "$N,v3" ${VARS// /,} '' $POSES >/dev/null; node $T/tembus_ambil.mjs $S/$N-tembus-$SUF.json >/dev/null; node $T/tembus_ringkas_m3b2.mjs $S/$N-tembus-$SUF.json;;
  hijau) for v in $VARS; do [ $v = m2 -o $v = f2 ] && continue; $T/cdp run $T/foto2.js $ID $v 0 1.05 1.6 0 0 ar siaga 0.05 >/dev/null; $T/cdp run $T/kulit_hijau.js ukur $ID $v bawaan > $S/$N-hijau-$v-$SUF.json; python3 -c "import json,sys;d=json.load(open(sys.argv[1]));print('hijau',sys.argv[2],d['izin'],'total',d['total'],[ (s['v'],s['hijau'],s['pusat']) for s in d['sudut'] if s['hijau']])" $S/$N-hijau-$v-$SUF.json $v; done;;
  polos) for v in $VARS; do [ $v = m1 ] || continue; $T/polos_cek.sh $ID $v 0; done;;
  gerak) for v in $VARS; do [ $v = m2 -o $v = f2 ] && continue; $T/cdp run $T/gerak.js metrik $ID $v all > $S/$N-gerak-$v-$SUF.json; $T/cdp run $T/gerak.js biaya $ID $v > $S/$N-biaya-$v-$SUF.json
    python3 - $S/$N-gerak-$v-$SUF.json $S/$N-biaya-$v-$SUF.json $v <<'PY'
import json,sys
d=json.load(open(sys.argv[1])); b=json.load(open(sys.argv[2]))
r={x['sc']:x for x in d['res']}
nan=any(x['nan'] for x in d['res']); ld=max(x['lenDevPct'] for x in d['res']); lag=max(x['lagCm'] for x in d['res']); pen={k:(r[k]['penPct'],r[k]['penMaxPct']) for k in ('diam','lari')}
print('gerak',sys.argv[3],'rantai',d['chains'],'NaN',nan,'ruas%',ld,'getar',r['diam'].get('jitterMm'),'tenang',r['lari'].get('settleS'),'kedip',r['lari'].get('flickPerS'),'lag maks',lag,'(',max(d['res'],key=lambda x:x['lagCm'])['sc'],') tembus diam/lari',pen,'biaya',b.get('springMs'))
PY
  done;;
  logs) $T/cdp logs;;
esac; done
