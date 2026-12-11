#!/bin/bash
# uji Penari Piring G2 satu/lebih varian: hijau (izin kepala,leher,pergelangan,kaki; lobi) → kb-uji (tempel ikatan+simpul piring di cawek/piring)
# → tempel piring ke cawek (info: piring condong, bukan pelat rata) → kapsul paha rig IK (jongkok, mendarat) → bagian berkelompok (ciri px + kotak
# gelap). Pakai: uji-piring.sh "<varian…>" <sufiks> [langkah kb-uji…]
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; G2=$R/.wt/_stage/kb-revisi; T=$R/.wt/_tools; S=$R/.wt/_shots/2026-12-04/kostum-bundel/uji
export CDP_API=9375; VS=$1; SUF=$2; shift 2; ST=${@:-bolong lekuk tembus kapsul tempel kamera regang gerak logs}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
KP="tengkuluk+tengkuluk_pita+tengkuluk_ujung+tengkuluk_lilit0+tengkuluk_lilit1+tengkuluk_simpul+tengkuluk_juntai+saluak+saluak_tingkat+saluak_lipat"; PR="piring+piring_ikat+piring_simpul+piring_ujung"
JR="jarik+jarik_wiron"; SB="stagen+epek+timang"; KL="kelim_L+kelim_R"
GR="$KP,$PR,selempang,$JR,$SB,rambut,$KL"
KOTAK="$PR"
$T/kb-env.sh muat >/dev/null
if [ -z "$TANPA_HIJAU" ]; then
  IZIN=kepala,leher,pergelangan,kaki $G2/sk/hijau.sh char_piring "$VS" $SUF; fi
IZIN=kepala,leher,pergelangan,kaki TEMPEL="piring_ikat,piring_simpul:belakang:stagen,epek,jarik,piring" $T/kb-uji.sh char_piring "$VS" $SUF $ST
case " $ST " in *" tempel "*)
  for v in $VS; do [ $v = m1 -o $v = f1 ] || continue
    TO 200 $T/cdp run $T/tempel_cek.js char_piring $v piring belakang stagen,epek,jarik > $S/piring-tempel-piring-$v-$SUF.json
    python3 -c "import json,sys;d=json.load(open(sys.argv[1]))
if 'rest' not in d: print('tempel piring',sys.argv[2],d); sys.exit()
P=[k for k in d if k not in ('back','tris','rest')];mn=min(d[k]['minCm'] for k in P if d[k]);p95=max(d[k]['p95Cm'] for k in P if d[k]);r=d['rest']
print('tempel piring (info, piring condong; syarat tembus: semua pose min ≥ −0,3)',sys.argv[2],'diam med',r['medCm'],'p95',r['p95Cm'],'min',r.get('minCm'),'· semua pose min',mn,'p95 maks',p95,'n',r['n'])" $S/piring-tempel-piring-$v-$SUF.json $v
  done;; esac
case " $ST " in *" kapsul "*)
  for v in $VS; do [ $v = m1 -o $v = f1 ] || continue
    TO 300 $T/cdp run $G3/sk/kb-kapsul-m.js char_piring $v '' 'jongkok,mendarat' > $S/piring-kapsulpaha-$v-$SUF.json
    python3 $G3/sk/kapsul-m.py $S/piring-kapsulpaha-$v-$SUF.json $v 2>&1 | head -12
  done;; esac
[ -z "$TANPA_BAGIAN" ] && for v in $VS; do [ $v = m1 -o $v = f1 ] && KOTAK="$KOTAK" $G2/sk/bagian.sh char_piring $v $SUF "$GR"; done
$T/kb-env.sh park >/dev/null
echo SELESAI
