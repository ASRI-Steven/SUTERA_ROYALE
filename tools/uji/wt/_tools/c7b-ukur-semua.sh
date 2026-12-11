#!/bin/bash
# c7b-ukur-semua.sh — seluruh ukuran C7b (K1–K4) di halaman uji yang sudah terpasang c7b-uji.js (alat lokal).
# pakai: CDP_API=9374 c7b-ukur-semua.sh <folder data>
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; D=$1; mkdir -p "$D"
TEDUH='{"x":280.3,"y":1668,"yaw":0,"pitch":-0.06}'; MATA='{"x":120,"y":-260,"yaw":0,"pitch":0.04}'
KINDS='["pistol","revolver","smg","pdw","ar","burst","dmr","sniper","lmg","shotgun","dbs"]'
SKINS=$($T/cdp eval '(async()=>JSON.stringify(__H.S.GUN_SKINS.map(s=>s.id)))()')
it_k1=$(node -e 'const k=JSON.parse(process.argv[1]); const it=[]; for(const a of [false,true]) for(const kind of k) it.push({kind, skin:"gun_default", ads:a}); console.log(JSON.stringify(it))' "$KINDS")
it_sk=$(node -e 'const k=JSON.parse(process.argv[1]); const it=[]; for(const a of [false,true]) for(const skin of k) it.push({kind:"ar", skin, ads:a}); console.log(JSON.stringify(it))' "$SKINS")
for tier in 0 4; do
  tn=$([ $tier = 0 ] && echo ultra || echo hemat)
  $T/cdp run $T/c7b-jalan.js "{\"pos\":$TEDUH,\"tier\":$tier,\"opt\":{\"list\":[\"c7\",\"now\"]},\"items\":$it_k1}" > "$D/k1-teduh-$tn.json"; echo "k1 $tn $(wc -c < "$D/k1-teduh-$tn.json")"
  $T/cdp run $T/c7b-jalan.js "{\"pos\":$TEDUH,\"tier\":$tier,\"opt\":{\"list\":[\"c7\",\"now\"]},\"items\":$it_sk}" > "$D/skin-teduh-$tn.json"; echo "skin teduh $tn $(wc -c < "$D/skin-teduh-$tn.json")"
  $T/cdp run $T/c7b-jalan.js "{\"pos\":$MATA,\"tier\":$tier,\"opt\":{\"list\":[\"c7\",\"now\"]},\"items\":$it_sk}" > "$D/skin-matahari-$tn.json"; echo "skin matahari $tn $(wc -c < "$D/skin-matahari-$tn.json")"
  $T/cdp run $T/c7b-jalan.js "{\"pos\":$MATA,\"tier\":$tier,\"opt\":{\"list\":[\"c7\",\"now\"]},\"items\":$it_k1}" > "$D/k1-matahari-$tn.json"; echo "k1 matahari $tn $(wc -c < "$D/k1-matahari-$tn.json")"
done
$T/cdp logs | tail -5
echo selesai
