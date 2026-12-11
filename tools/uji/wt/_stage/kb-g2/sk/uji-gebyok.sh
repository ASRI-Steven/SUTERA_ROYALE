#!/bin/bash
# uji Zirah Gebyok G2 satu/lebih varian: hijau (izin kepala,leher; lobi) → kb-uji (tempel panel punggung ke kemeja) → kapsul paha rig IK
# (jongkok, mendarat) → bagian berkelompok (ciri px + kotak gelap pelat dada/panel/mahkota). Pakai: uji-gebyok.sh "<varian…>" <sufiks> [langkah kb-uji…]
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G3=$R/.wt/_stage/kb-g2; G2=$R/.wt/_stage/kb-revisi; T=$R/.wt/_tools; S=$R/.wt/_shots/2026-12-04/kostum-bundel/uji
export CDP_API=9375; VS=$1; SUF=$2; shift 2; ST=${@:-bolong lekuk tembus kapsul tempel kamera regang gerak logs}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
KP="bandana+bandana_simpul+bandana_ujung+bandana_lipat+jamang_ukir+visor_kerawang+visor_dinding"
DD="pelat_dada+pelat_dada_lis+pelat_dada_paku+pelat_dada_paku2"; PG="panel_gebyok+panel_gebyok_atas+panel_gebyok_lis+panel_gebyok_tepi+panel_gebyok_paku+panel_gebyok_paku2"; MK="mahkota_kerawang"; TB="tali_bahu+tali_bahu_gesper+tali_bahu_gesper2"
PD="pauldron_L1+pauldron_L1_lis+pauldron_L2+pauldron_L2_lis"; LB="pelat_lengan_L+pelat_lengan_L_lis+pelat_lengan_R+pelat_lengan_R_lis"
BT="pelat_betis_L+betis_lis0_L+betis_lis1_L+pelat_betis_R+betis_lis0_R+betis_lis1_R"; SB="stagen+stagen_lilit+rumbai_L+rumbai_L_kepala+rumbai_R+rumbai_R_kepala"
GR="$KP,$DD,$PG,$MK,$TB,$PD,$LB,$BT,$SB,rambut"
KOTAK="$DD,$PG,$MK"
$T/kb-env.sh muat >/dev/null
if [ -z "$TANPA_HIJAU" ]; then
  IZIN=kepala,leher $G2/sk/hijau.sh char_gebyok "$VS" $SUF; fi
IZIN=kepala,leher TEMPEL="panel_gebyok,panel_gebyok_lis:belakang" $T/kb-uji.sh char_gebyok "$VS" $SUF $ST
case " $ST " in *" kapsul "*)
  for v in $VS; do [ $v = m1 -o $v = f1 ] || continue
    TO 300 $T/cdp run $G3/sk/kb-kapsul-m.js char_gebyok $v '' 'jongkok,mendarat' > $S/gebyok-kapsulpaha-$v-$SUF.json
    python3 $G3/sk/kapsul-m.py $S/gebyok-kapsulpaha-$v-$SUF.json $v 2>&1 | head -12
  done;; esac
case " $ST " in *" tempel "*)   # revisi: tempel acuan tegak (kemeja di bawah pelat lebar dibuang cull_hidden → alat resmi memakai tepi lubang)
  for v in $VS; do [ $v = m1 -o $v = f1 ] || continue
    TO 300 $T/cdp run $G3/sk/tempel-acuan.js char_gebyok $v panel_gebyok,panel_gebyok_lis belakang > $S/gebyok-tempelacuan-$v-$SUF.json
  done;; esac
[ -z "$TANPA_BAGIAN" ] && for v in $VS; do [ $v = m1 -o $v = f1 ] && KOTAK="$KOTAK" $G2/sk/bagian.sh char_gebyok $v $SUF "$GR"; done
$T/kb-env.sh park >/dev/null
echo SELESAI
