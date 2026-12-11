#!/bin/bash
# uji Ranger G2 satu/lebih varian: hijau (izin ketat + lengan, lobi) → kb-uji (gerak terakhir) → bagian berkelompok (ciri px + kotak gelap).
# Pakai: uji-ranger.sh "<varian…>" <sufiks> [langkah kb-uji…]
G3=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-g2; G2=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb-revisi; T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
export CDP_API=9375; VS=$1; SUF=$2; shift 2; ST=${@:-bolong lekuk tembus kapsul tempel kamera regang gerak logs}
TOPI="topi+topi_tepi+topi_bawah+topi_pita+topi_dalam"; KL="kelim_L+kelim_R"; TG="tongkat+tongkat_cabang+sling_cincin"   # G2c: tanpa penutup tengkuk
BT="botol+botol_tutup+botol_tali"; SL="sisik_lengan_L+sisik_lengan_L_tali"; SKL="sisik_kaki_L+sisik_tali0_L+sisik_tali1_L"; GL="gaiter_L+gaiter_tali_L"
ST2="setangan+setangan_segitiga+setangan_simpul"
GR="$TOPI,$TG,sling,$BT,$SL,$SKL,$GL,$ST2,sabuk_taktis+sabuk_gesper,$KL"
KOTAK="$TOPI,$BT,$SL,$SKL,$GL"
if [ -z "$TANPA_HIJAU" ]; then $T/kb-env.sh muat >/dev/null
  IZIN=kepala,leher,lengan,kaki IZIN2=kepala,leher,lengan,kaki,pergelangan $G2/sk/hijau.sh char_ranger "$VS" $SUF; fi
IZIN=kepala,leher,lengan,kaki $T/kb-uji.sh char_ranger "$VS" $SUF $ST
# tempel botol (samping-belakang kiri, θ 2,3 rad): tempel_sisi.js = salinan tempel_cek.js dengan arah normal sembarang ($G3/alat)
case " $ST " in *" tempel "*) S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-04/kostum-bundel/uji
  for v in $VS; do [ $v = m1 -o $v = f1 ] || continue
    perl -e 'alarm 200; exec @ARGV' $T/cdp run $G3/alat/tempel_sisi.js char_ranger $v botol arah:2.3 sabuk_taktis > $S/ranger-tempel-botol-$v-$SUF.json
    python3 -c "import json,sys;d=json.load(open(sys.argv[1]))
if 'rest' not in d: print('tempel botol',sys.argv[2],d); sys.exit()
P=[k for k in d if k not in ('back','tris','rest')];mn=min(d[k]['minCm'] for k in P if d[k]);p95=max(d[k]['p95Cm'] for k in P if d[k]);r=d['rest'];ok=r['medCm']<=0.8 and r['p95Cm']<=1.5 and mn>=-0.3 and p95<=2.0
print('tempel botol (arah 2,3)',sys.argv[2],'LULUS' if ok else 'GAGAL','diam med',r['medCm'],'p95',r['p95Cm'],'· semua pose min',mn,'p95 maks',p95,'n',r['n'],{k:(d[k]['minCm'],d[k]['p95Cm']) for k in P if d[k]})" $S/ranger-tempel-botol-$v-$SUF.json $v
  done;; esac
for v in $VS; do [ $v = m1 -o $v = f1 ] && KOTAK="$KOTAK" $G2/sk/bagian.sh char_ranger $v $SUF "$GR"; done
$T/kb-env.sh park >/dev/null
echo SELESAI
