#!/bin/bash
# beda_kostum.sh OUTDIR "id …" — Kostum M3b-2 §9.1 / kostum.md §5.3 uji beda: tiap kostum m1, depan (0°) & samping (−90°), TANPA
# senjata (foto2.js, 480×640, d 3,7 m), tangkap dengan & tanpa karakter (topeng, seperti polos_cek.sh) → beda_ukur.mjs → beda-tabel.txt
# + beda.jpg (lembar siluet & foto). Butuh CDP_API; halaman royale.html di menu.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; OUT=$1; IDS=${2:-"char_malam char_batik char_garuda char_ondel char_kabut char_gurun char_merahputih char_samudra char_rimba char_tenun"}
mkdir -p $OUT/px; $T/cdp size 480 640 >/dev/null; L=()
for id in $IDS; do for az in 0 -90; do
  $T/cdp run $T/foto2.js $id m1 $az 3.7 1.0 0 0 '' siaga 0.1 >/dev/null
  # latar polos: semua mesh selain karakter disembunyikan (semak/awan/pohon lobi bergoyang → topeng palsu; percobaan pertama: topeng selebar layar)
  $T/cdp eval '(async () => { const THREE = await import("three"); const G = window.__G, ch = window.__F2.ch, own = new Set(); ch.root.traverse((o) => own.add(o)); window.__BDH = window.__BDH || []; G.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite || o.isInstancedMesh) && !own.has(o) && o.visible) { o.visible = false; window.__BDH.push(o); } }); if (!window.__BDBG) window.__BDBG = [G.scene.background]; G.scene.background = new THREE.Color(0x808080); for (const o of ch.root.children) if (o.layers && o.layers.mask === 8) o.visible = false; return 1; })()' >/dev/null
  $T/cdp eval 'new Promise((r) => { let k = 0; const f = () => (++k >= 6 ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); })' >/dev/null
  n=${id#char_}_$az; $T/cdp shot $OUT/px/$n.png >/dev/null
  $T/cdp eval '(() => { window.__F2.ch.root.visible = false; return 1; })()' >/dev/null
  $T/cdp eval 'new Promise((r) => { let k = 0; const f = () => (++k >= 6 ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); })' >/dev/null
  $T/cdp shot $OUT/px/${n}_bg.png >/dev/null
  $T/cdp eval '(() => { window.__F2.ch.root.visible = true; return 1; })()' >/dev/null
  magick $OUT/px/$n.png -depth 8 ppm:$OUT/px/$n.ppm; magick $OUT/px/${n}_bg.png -depth 8 ppm:$OUT/px/${n}_bg.ppm
  magick $OUT/px/$n.png -resize 160x213 -gravity South -fill white -undercolor '#0009' -pointsize 12 -annotate +0+3 "${id#char_} $az°" $OUT/px/${n}_k.jpg; L+=($OUT/px/${n}_k.jpg)
done; done
magick montage "${L[@]}" -tile 10x -geometry 160x213+2+2 -background '#111' $OUT/beda.jpg
$T/cdp eval '(() => { for (const o of window.__BDH || []) o.visible = true; if (window.__BDBG) window.__G.scene.background = window.__BDBG[0]; window.__BDH = []; window.__BDBG = null; return 1; })()' >/dev/null
node $T/beda_ukur.mjs $OUT/px $IDS > $OUT/beda-tabel.txt; cat $OUT/beda-tabel.txt | tail -8
$T/cdp size 1280 720 >/dev/null
