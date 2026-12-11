#!/bin/bash
# c7b-lembar.sh — lembar U6b Senjata C7b (alat lokal). Halaman uji harus sudah terpasang setup/vwaktu/fpskin/c7b-c7teks/c7b-uji,
# tingkat grafis sudah dipaksa (Ultra). pakai: CDP_API=9374 c7b-lembar.sh <folder keluaran>
# Kolom main | C7 | C7b; tiap subjek dua baris (teduh, matahari); pinggul; potongan = kotak senjata (bbox bahan senjata + 6 %).
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
OUT=$1; P=$OUT/potong; mkdir -p "$P"
TEDUH='{x:280.3,y:1668,yaw:0,pitch:-0.06}'; MATA='{x:120,y:-260,yaw:0,pitch:0.04}'
SUBJ=("ar gun_default Baja_Standar_(ar)" "ar gun_garuda Emas_Garuda_(ar)" "ar gun_kawung Batik_Kawung_(ar)" "ar gun_ijen Api_Biru_Ijen_(M4)" "ar gun_jepara Ukir_Jepara_(M5)" "ar gun_sasirangan Sasirangan_(M5)" "lmg gun_default LMG_Baja_Standar" "revolver gun_default Revolver_Baja_Standar")
for lt in teduh matahari; do
  pos=$([ $lt = teduh ] && echo "$TEDUH" || echo "$MATA")
  $T/cdp eval "(async()=>{ await __H.prep($pos); return __C7B.cahaya().keyK; })()" > "$P/keyK-$lt.txt"
  for s in "${SUBJ[@]}"; do
    read -r K S N <<< "$s"
    $T/c7b-potret.sh "$P" "$lt-$S-$K" "$K" "$S" false main c7 now > /dev/null
    # selisih kotak (sama dengan c7b-jalan): ukur ulang cepat pada frame yang sama
    $T/cdp eval "(async()=>{ const B=__C7B; B.varian('main'); const u=B.ukur(); const b=B.banding(u.kotak, __V.t/1000, ['c7','now']); return [b.c7.kotak.toFixed(1), b.now.kotak.toFixed(1), B.cahaya().keyK, B.cahaya().gerbang].join(' '); })()" | tr -d '"' > "$P/$lt-$S-$K.txt"
  done
done
# susun
FONT=$(fc-match -f '%{file}' 'Helvetica' 2>/dev/null || true); FA=(); [ -n "$FONT" ] && FA=(-font "$FONT")
tile() { # crop, caption, out
  magick "$1" -resize 330x210 -background '#1b1b1b' -gravity center -extent 330x210 "${FA[@]}" -gravity south -fill white -undercolor '#000000b0' -pointsize 15 -annotate +0+4 " $2 " "$3"
}
rows=()
i=0
for s in "${SUBJ[@]}"; do
  read -r K S N <<< "$s"
  for lt in teduh matahari; do
    read -r d7 db kk gg < "$P/$lt-$S-$K.txt"
    tile "$P/$lt-$S-$K-main-k.png" "main" "$P/t-$lt-$S-$K-1.png"
    tile "$P/$lt-$S-$K-c7-k.png" "C7  selisih $d7/255" "$P/t-$lt-$S-$K-2.png"
    tile "$P/$lt-$S-$K-now-k.png" "C7b  selisih $db/255" "$P/t-$lt-$S-$K-3.png"
    lab=$(echo "$N" | tr '_' ' ')
    magick -size 170x210 xc:'#262626' "${FA[@]}" -fill '#f0c060' -pointsize 15 -gravity northwest -annotate +8+10 "$lab" -fill '#dddddd' -pointsize 14 -annotate +8+52 "$lt
keyK $kk
gerbang $gg" "$P/l-$lt-$S-$K.png"
    magick "$P/l-$lt-$S-$K.png" "$P/t-$lt-$S-$K-1.png" "$P/t-$lt-$S-$K-2.png" "$P/t-$lt-$S-$K-3.png" -background '#111' -splice 3x0 +append -splice 0x3 "$P/r-$i.png"
    rows+=("$P/r-$i.png"); i=$((i+1))
  done
done
half=$(( ${#rows[@]} / 2 ))
magick "${rows[@]:0:$half}" -append "$P/panel-a.png"
magick "${rows[@]:$half}" -append "$P/panel-b.png"
magick "$P/panel-a.png" "$P/panel-b.png" -background '#111' -splice 12x0 +append "$P/badan.png"
W=$(magick identify -format '%w' "$P/badan.png")
magick -size ${W}x96 xc:'#111' "${FA[@]}" -fill white -pointsize 22 -gravity northwest -annotate +12+10 "U6b — Senjata C7b (vm8): bahan gelap di tempat teduh. Pinggul, Ultra, frame beku; main | C7 (6bce7f0) | C7b pada frame yang SAMA." -fill '#cccccc' -pointsize 15 -annotate +12+44 "Teduh (280,3; 1668) keyK 0,12 · matahari (120; −260) keyK 1. Potongan = kotak senjata. Selisih = rata-rata |dRGB| per 255 di kotak (tangan di kotak ikut) terhadap main.
C7b: isi hanya bila gerbang > 0 (keyK < 0,9) · gelap = kanal terbesar albedo · skin senjata (SF_GUN) tidak diisi · sarung tangan gelap ikut terangkat." "$P/kepala.png"
magick "$P/kepala.png" "$P/badan.png" -background '#111' -append -quality 88 "$OUT/U6b-vm.jpg"
echo "$OUT/U6b-vm.jpg"
