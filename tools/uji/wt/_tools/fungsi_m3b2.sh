#!/bin/bash
# fungsi_m3b2.sh <id> <daftar ganti_cepat> — Kostum M3b-2 §7.6: koin (cuplikan localStorage) → beli & pakai (beli_kostum.js) → ganti cepat
# 10× (berakhir di id) → asap_kostum.sh (kostum dipakai) → laga orang ketiga (vwaktu + laga_kostum.js, lembar laga-<nama>.jpg).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-11-26/kostum-m3b2
export CDP_API=${CDP_API:-9353}; ID=$1; N=${ID#char_}; LIST=$2; D=$(mktemp -d)
$T/cdp eval 1 >/dev/null 2>&1 || { echo "cdpd MATI"; exit 9; }
$T/cdp open http://127.0.0.1:8853/royale.html >/dev/null; $T/cdp wait 'window.__G && window.__G.phase === "menu"' 150 >/dev/null
$T/cdp eval '(() => { const k = "royale.profile.v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); p.coins = 99999; localStorage.setItem(k, JSON.stringify(p)); location.reload(); return 1; })()' >/dev/null 2>&1; sleep 3
$T/cdp wait 'window.__G && window.__G.phase === "menu"' 150 >/dev/null; $T/cdp run $T/setup.js >/dev/null; $T/cdp logs >/dev/null
echo "beli: $($T/cdp run $T/beli_kostum.js $ID | tr -d '\n ')"
$T/cdp run $T/toko_kartu.js $ID >/dev/null
echo "ganti: $($T/cdp run $T/ganti_cepat.js $LIST 60 | tr -d '\n ')"
echo "log toko: $($T/cdp logs | tr -d '\n' | cut -c1-300)"
$T/asap_kostum.sh $S/uji/asap-$N.jpg > $S/uji/asap-$N.txt 2>&1; echo "asap: $(tr -d '\n' < $S/uji/asap-$N.txt | cut -c1-500)"
# 27 Nov: muat ulang halaman sebelum laga (asap sudah mendaratkan pemain → 'mulai' tidak memulai laga baru, urutan udara tak teruji)
$T/cdp open http://127.0.0.1:8853/royale.html >/dev/null; $T/cdp wait 'window.__G && window.__G.phase === "menu"' 150 >/dev/null; $T/cdp run $T/setup.js >/dev/null; $T/cdp logs >/dev/null
$T/cdp run $T/vwaktu.js >/dev/null; L=(); : > $S/uji/laga-$N.txt
for a in "mulai" "lompat" "jatuh 3" "payung" "turun" "lari 2" "jongkok" "tiarap" "berdiri" "fp" "tp" "mobil" "tumbang"; do
  r=$($T/cdp run $T/laga_kostum.js $a | tr -d '\n '); echo "laga $a: $r" >> $S/uji/laga-$N.txt
  f=$D/$(echo $a | tr ' ' _).jpg; $T/cdp shot $f >/dev/null; magick $f -resize 400x225 -gravity South -fill white -undercolor '#0009' -pointsize 13 -annotate +0+3 "$N: $a" $f; L+=($f)
done
magick montage "${L[@]}" -tile 5x -geometry 400x225+2+2 -background '#111' $S/gerbang/laga-$N.jpg
echo "laga log: $($T/cdp eval 'JSON.stringify((window.__LOGS||[]).slice(0,5))' | cut -c1-300)"; tail -3 $S/uji/laga-$N.txt | cut -c1-200
$T/cdp run $T/laga_kostum.js info >/dev/null; $T/cdp eval 'window.__V && window.__V.off()' >/dev/null; rm -rf $D
