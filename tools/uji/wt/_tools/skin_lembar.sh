#!/bin/sh
# Perakit lembar tinjauan Skin v2 M3b (alat lokal, BUKAN bagian repo). Dibuat 27 Nov 2026.
#   skin_lembar.sh <folder potret> <berkas spesifikasi> <keluaran.jpg>
# Spesifikasi, satu baris per butir:
#   # judul lembar          → teks judul
#   ## judul bagian         → teks bagian (menutup baris ubin yang sedang diisi)
#   berkas|keterangan       → ubin 480×270 + keterangan (berkas .png sel atlas dipusatkan di latar abu)
#   berkas@WxH+X+Y|ket      → ubin dari potongan berkas (crop) yang diperbesar ke 480×270
#   ---                     → paksa baris ubin baru
# 4 ubin per baris, lebar 1944 px.
IN="$1"; SPEC="$2"; OUT="$3"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/lembar.XXXXXX")
k=0; parts=""; row=""; nrow=0
flush_row() { if [ -n "$row" ]; then k=$((k+1)); f="$TMP/r$k.png"; magick montage $row -tile 4x -geometry +3+3 -background '#202024' "$f"; parts="$parts $f"; row=""; nrow=0; fi; }
text() { k=$((k+1)); f="$TMP/t$k.png"; magick -background '#202024' -fill "$2" -font Arial -pointsize "$3" -size 1944x caption:"$1" "$f"; parts="$parts $f"; }
while IFS= read -r line; do
  case "$line" in
    '') continue ;;
    '## '*) flush_row; text "${line#\#\# }" '#f2c25a' 20 ;;
    '# '*) flush_row; text "${line#\# }" '#ffffff' 24 ;;
    '---') flush_row ;;
    *) spec="${line%%|*}"; cap="${line#*|}"; file="${spec%%@*}"; crop=""; [ "$spec" != "$file" ] && crop="${spec#*@}"
       k=$((k+1)); t="$TMP/u$k.png"; src="$IN/$file"
       if [ ! -f "$src" ]; then magick -size 480x270 xc:'#402020' "$t"; cap="$cap (TIDAK ADA)";
       elif [ -n "$crop" ]; then magick "$src" -crop "$crop" +repage -resize 480x270 -background '#202024' -gravity center -extent 480x270 "$t";
       else case "$file" in *.png) magick -size 480x270 xc:'#5a5a60' \( "$src" -resize 470x262\> \) -gravity center -composite "$t" ;; *) magick "$src" -resize 480x270 "$t" ;; esac; fi
       magick "$t" -background '#202024' -gravity south -splice 0x22 -fill '#d8d8d8' -font Arial -pointsize 15 -annotate +0+3 "$cap" "$t"
       row="$row $t"; nrow=$((nrow+1)); [ "$nrow" -ge 4 ] && flush_row ;;
  esac
done < "$SPEC"
flush_row
magick $parts -background '#202024' -gravity west -append -quality 88 "$OUT"
rm -rf "$TMP"
echo "$OUT $(magick identify -format '%wx%h' "$OUT")"
