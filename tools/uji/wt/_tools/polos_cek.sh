#!/bin/bash
# polos_cek.sh skin varian [az] — bidang polos terbesar pada tangkapan badan penuh (foto2.js, tanpa senjata, bayangan karakter
# disembunyikan): tangkap dengan & tanpa karakter (root.visible), lalu polos_ukur.mjs. Butuh CDP_API; halaman di menu.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; SK=$1; V=${2:-m1}; AZ=${3:-0}; D=$(mktemp -d)
$T/cdp size 480 640 >/dev/null
$T/cdp run $T/foto2.js $SK $V $AZ 3.7 1.08 0 0 '' siaga 0.12 >/dev/null
$T/cdp eval '(() => { const F = window.__F2; for (const o of F.ch.root.children) if (o.layers && o.layers.mask === 8) o.visible = false; return 1; })()' >/dev/null
$T/cdp eval 'new Promise((r) => { let k = 0; const f = () => (++k >= 6 ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); })' >/dev/null
$T/cdp shot $D/a.png >/dev/null
$T/cdp eval '(() => { window.__F2.ch.root.visible = false; return 1; })()' >/dev/null
$T/cdp eval 'new Promise((r) => { let k = 0; const f = () => (++k >= 6 ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); })' >/dev/null
$T/cdp shot $D/b.png >/dev/null
$T/cdp eval '(() => { window.__F2.ch.root.visible = true; return 1; })()' >/dev/null
magick $D/a.png -depth 8 ppm:$D/a.ppm; magick $D/b.png -depth 8 ppm:$D/b.ppm
r=$(node $T/polos_ukur.mjs $D/a.ppm $D/b.ppm); echo "${SK#char_} $V ${AZ}°: $r"
[ -n "$POLOS_SIMPAN" ] && cp $D/a.png "$POLOS_SIMPAN"
$T/cdp size 1280 720 >/dev/null; rm -rf $D
