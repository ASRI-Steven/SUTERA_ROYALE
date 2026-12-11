#!/bin/zsh
# Lembar & GIF klip §4.7: A (main) vs B (cabang) dari dua folder potret klip-NNN.png (potongan sama, frame sama).
#   lembar.sh <dirA> <dirB> <keluaranTanpaEkstensi> <frameAwal> <nKolom> <skala%> <label>
# Hasil: <out>.jpg (baris A, baris B, baris beda ×4; nKolom frame berturut-turut) dan <out>.gif (A|B berdampingan,
# semua frame, diputar 50 fps = lambat). CROP=WxH+X+Y (opsional) memotong lembar ke satu Terjangkit; GIF tetap utuh, A di atas B.
A=$1; B=$2; OUT=$3; S=$4; N=$5; Z=$6; LBL=$7
TMP=$(mktemp -d /private/tmp/claude-642194880/s/256336580510/scratchpad/lembar.XXXX)
rowA=(); rowB=(); rowD=(); CR=(); [ -n "$CROP" ] && CR=(-crop $CROP +repage)
for i in $(seq $S $((S + N - 1))); do
  f=$(printf 'klip-%03d.png' $i)
  magick $A/$f $CR -filter point -resize $Z% -gravity northwest -fill yellow -pointsize 14 -annotate +4+4 "A $i" $TMP/a$i.png
  magick $B/$f $CR -filter point -resize $Z% -gravity northwest -fill yellow -pointsize 14 -annotate +4+4 "B $i" $TMP/b$i.png
  magick $A/$f $B/$f -compose difference -composite $CR -evaluate multiply 4 -filter point -resize $Z% -gravity northwest -fill yellow -pointsize 14 -annotate +4+4 "|A-B|x4 $i" $TMP/d$i.png
  rowA+=$TMP/a$i.png; rowB+=$TMP/b$i.png; rowD+=$TMP/d$i.png
done
magick $rowA +append $TMP/RA.png; magick $rowB +append $TMP/RB.png; magick $rowD +append $TMP/RD.png
magick $TMP/RA.png $TMP/RB.png $TMP/RD.png -background '#222' -splice 0x2 -append -gravity north -background '#111' -splice 0x24 -fill white -pointsize 16 -annotate +0+3 "$LBL" -quality 90 $OUT.jpg
fr=()
for f in $A/klip-*.png; do n=${f:t}; magick $f $B/$n -background '#111' -splice 0x3 -append -filter point -resize 200% $TMP/g_$n; fr+=$TMP/g_$n; done
magick -delay 2 -loop 0 $fr -layers optimize $OUT.gif
rm -rf $TMP
echo "$OUT.jpg $OUT.gif"
