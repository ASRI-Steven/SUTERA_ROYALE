#!/bin/bash
# uji Pelayang G2 satu/lebih varian: hijau (izin kepala,leher,pergelangan; lobi) → kb-uji (tempel pelat) → tempel gelondong (info) →
# kapsul paha rig IK (jongkok, mendarat) → bagian berkelompok (ciri px + kotak gelap). Pakai: uji-layang.sh "<varian…>" <sufiks> [langkah kb-uji…]
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; G2=$R/.wt/_stage/kb-revisi; T=$R/.wt/_tools; S=$R/.wt/_shots/2026-12-04/kostum-bundel/uji
export CDP_API=9375; VS=$1; SUF=$2; shift 2; ST=${@:-bolong lekuk tembus kapsul tempel kamera regang gerak logs}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
LY="layangan+layangan_dalam+layangan_rangka+layangan_busur+layangan_tali_busur"; PT="pita0+pita1+pita2"
BD="bandana+bandana_simpul+bandana_ujung"; GG="goggle+goggle_lensa+goggle_tali"; GL="gelondong_bibir+gelondong+benang+gelondong_tali"
DD="dudukan_pelat"; KL="kelim_L+kelim_R"
GR="$LY,$PT,$BD,$GG,rambut,$GL,$DD,$KL"
KOTAK="$LY,$GL"
$T/kb-env.sh muat >/dev/null
if [ -z "$TANPA_HIJAU" ]; then
  IZIN=kepala,leher,pergelangan IZIN2=kepala,leher,pergelangan $G2/sk/hijau.sh char_layang "$VS" $SUF; fi
IZIN=kepala,leher,pergelangan TEMPEL="dudukan_pelat:belakang" $T/kb-uji.sh char_layang "$VS" $SUF $ST
case " $ST " in *" tempel "*)
  for v in $VS; do [ $v = m1 -o $v = f1 ] || continue
    TO 200 $T/cdp run $G3/alat/tempel_sisi.js char_layang $v gelondong_bibir,gelondong,benang arah:2.35 > $S/layang-tempel-gelondong-$v-$SUF.json
    python3 -c "import json,sys;d=json.load(open(sys.argv[1]))
if 'rest' not in d: print('tempel gelondong',sys.argv[2],d); sys.exit()
P=[k for k in d if k not in ('back','tris','rest')];mn=min(d[k]['minCm'] for k in P if d[k]);p95=max(d[k]['p95Cm'] for k in P if d[k]);r=d['rest']
print('tempel gelondong (info, benda gantung bulat; arah 2,35)',sys.argv[2],'diam med',r['medCm'],'p95',r['p95Cm'],'min',r.get('minCm'),'· semua pose min',mn,'p95 maks',p95,'n',r['n'])" $S/layang-tempel-gelondong-$v-$SUF.json $v
  done;; esac
case " $ST " in *" kapsul "*)
  for v in $VS; do [ $v = m1 -o $v = f1 ] || continue
    TO 300 $T/cdp run $G3/sk/kb-kapsul-m.js char_layang $v '' 'jongkok,mendarat' > $S/layang-kapsulpaha-$v-$SUF.json
    python3 $G3/sk/kapsul-m.py $S/layang-kapsulpaha-$v-$SUF.json $v 2>&1 | head -12
  done;; esac
[ -z "$TANPA_BAGIAN" ] && for v in $VS; do [ $v = m1 -o $v = f1 ] && KOTAK="$KOTAK" $G2/sk/bagian.sh char_layang $v $SUF "$GR"; done
$T/kb-env.sh park >/dev/null
echo SELESAI
