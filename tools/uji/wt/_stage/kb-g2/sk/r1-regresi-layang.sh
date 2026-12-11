#!/bin/bash
# revisi Pelayang: keluaran $G/regresi/G2-layang. regresi pustaka G2 (arahan §5): char_batik, char_garuda, char_maung m1 (+ char_gurun: pemakai gaiter & belt_pockets yang diberi param baru)
# → $G/regresi/G2 (BUKAN aset worktree); GLB + 3 WebP dibanding dengan HEAD (shasum)
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; G=$R/.wt/_stage/kb; W=$R/.wt/kostum-bundel; T=$R/.wt/_tools
IDS=${IDS:-"char_batik char_garuda char_maung char_gurun"}
for id in $IDS; do rm -rf $G/regresi/G2-layang/$id; OUT=$G/regresi/G2-layang STAGE=all $T/kb-bangun.sh $id m1 regG2 | head -3; done
: > $G/regresi/G2-layang.txt
for id in $IDS; do for f in m1.glb m1_albedo.webp m1_normal.webp m1_orm.webp; do
  a=$(shasum $G/regresi/G2-layang/$id/$f | cut -c1-12); r=$(git -C $W show HEAD:web/game/assets/costumes/$id/$f | shasum | cut -c1-12)
  echo "$id $f G2=$a HEAD=$r $([ "$a" = "$r" ] && echo SAMA || echo BEDA)" >> $G/regresi/G2-layang.txt
done; done
echo "HEAD $(git -C $W rev-parse --short HEAD)" >> $G/regresi/G2-layang.txt
cat $G/regresi/G2-layang.txt
