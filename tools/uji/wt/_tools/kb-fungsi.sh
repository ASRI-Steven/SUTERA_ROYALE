#!/bin/bash
# kb-fungsi.sh <id> <daftar ganti_cepat> <set id> — Kostum bundel §7/§8 fungsi (salinan fungsi_m3b2.sh untuk port 8875/9375): koin
# (cuplikan localStorage) → beli & pakai (beli_kostum.js) → Koleksi → ganti cepat 10× (berakhir di id) → asap_kostum.sh → MUAT ULANG →
# laga penuh (vwaktu + laga_kostum.js: udara, payung, lari, jongkok, tiarap, fp/tp, mobil, tumbang) → lembar laga-<nama>.jpg →
# rekan m2/f1/f2 berkostum (kb-rekan.js) + lembar lobi-<nama>.jpg → bundel (kb-bundel.js) → blokir (halaman segar, tepat satu warn).
# Keluaran: $S/uji/fungsi-<nama>.txt + gambar di $S/${GB:-gerbang1}. Berkas antara di $G/tmp.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; S=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/2026-12-04/kostum-bundel; G=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_stage/kb
export CDP_API=9375 PORT=8875 TMPDIR=$G/tmp; ID=$1; N=${ID#char_}; LIST=$2; SET=$3; URL=http://127.0.0.1:8875/royale.html; D=$G/tmp/fungsi-$$; mkdir -p $D $S/uji $S/${GB:-gerbang1}
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
O=$S/uji/fungsi-$N.txt; : > $O; say() { echo "$*" | tee -a $O; }
ULTRA='(async () => { if (!window.__KBU) { dispatchEvent(new KeyboardEvent("keydown", { code: "F4", bubbles: true })); window.__KBU = 1; } await new Promise((r) => setTimeout(r, 300)); return window.__G.gov.step; })()'
muat() { TO 20 $T/cdp open $URL >/dev/null; TO 200 $T/cdp wait 'window.__G && window.__G.phase === "menu"' 180 >/dev/null; TO 30 $T/cdp run $T/setup.js >/dev/null; TO 10 $T/cdp logs >/dev/null; [ "$(TO 20 $T/cdp eval "$ULTRA" | tr -d '"')" = 0 ] || echo "PERINGATAN: Ultra tidak aktif" | tee -a $O; }
TO 10 $T/cdp eval 1 >/dev/null 2>&1 || { echo "cdpd 9375 MATI"; exit 9; }
TO 20 $T/cdp size 1280 720 >/dev/null
muat; TO 20 $T/cdp eval "(() => { localStorage.removeItem('royale.profile.v1'); const k = 'royale.profile.v1'; const p = { coins: 99999 }; localStorage.setItem(k, JSON.stringify(p)); return 1; })()" >/dev/null; muat
say "bundel awal: $(TO 30 $T/cdp run $T/kb-bundel.js $SET hitung | tr -d '\n ')"
say "beli: $(TO 60 $T/cdp run $T/beli_kostum.js $ID | tr -d '\n ')"
TO 30 $T/cdp run $T/toko_kartu.js $ID >/dev/null
say "ganti: $(TO 60 $T/cdp run $T/ganti_cepat.js $LIST 60 | tr -d '\n ')"
say "log toko: $(TO 10 $T/cdp logs | tr -d '\n' | cut -c1-300)"
TO 300 $T/asap_kostum.sh $S/uji/asap-$N.jpg > $S/uji/asap-$N.txt 2>&1; say "asap: $(tr -d '\n' < $S/uji/asap-$N.txt | cut -c1-500)"
muat; TO 30 $T/cdp run $T/vwaktu.js >/dev/null; L=()
for a in "mulai" "lompat" "jatuh 3" "payung" "turun" "lari 2" "jongkok" "tiarap" "berdiri" "fp" "tp" "mobil" "tumbang"; do
  r=$(TO 120 $T/cdp run $T/laga_kostum.js $a | tr -d '\n '); say "laga $a: $r"
  f=$D/$(echo $a | tr ' ' _).jpg; TO 20 $T/cdp shot $f >/dev/null; magick $f -resize 400x225 -gravity South -fill white -undercolor '#0009' -pointsize 13 -annotate +0+3 "$N: $a" $f; L+=($f)
done
magick montage "${L[@]}" -tile 5x -geometry 400x225+2+2 -background '#111' -quality 85 $S/${GB:-gerbang1}/laga-$N.jpg
say "laga log: $(TO 20 $T/cdp eval 'JSON.stringify((window.__LOGS||[]).slice(0,5))' | cut -c1-300)"
TO 20 $T/cdp eval 'window.__V && window.__V.off()' >/dev/null
# rekan regu berkostum (m2/f1/f2) + lembar lobi: regu 4 + Toko pratinjau 8 azimut
muat; TO 20 $T/cdp run $T/kb-rekan.js atur $ID >/dev/null; muat
say "rekan: $(TO 60 $T/cdp run $T/kb-rekan.js cek $ID | tr -d '\n ')"
sleep 2; TO 20 $T/cdp shot $D/regu.jpg >/dev/null
L2=($D/regu.jpg); TO 30 $T/cdp run $T/toko_kartu.js $ID >/dev/null; TO 20 $T/cdp eval "(() => { const e = document.querySelector('[data-thumb=$ID]'); (e.closest('button') || e).click(); return 1; })()" >/dev/null; sleep 3
# pratinjau Toko berputar sendiri (spin 0,55 rad/dtk; daftar anggota tidak dibuka G.lobby) → 8 potret tiap π/4 ≈ 1,43 dtk; sudut
# terukur = rotasi akar berkulit terdekat ke titik fokus relatif potret pertama
AZ='(() => { const G = window.__G, S = G.lobby.focus, lob = G.scene.getObjectByName("lobby"); const r = lob.children.filter((o) => o.visible && o.children.some((c) => c.isSkinnedMesh)).map((o) => ({ o, d: Math.hypot(o.position.x - S.x, o.position.z - S.z) })).sort((a, b) => a.d - b.d)[0]; const y = r.o.rotation.y; if (window.__KBAZ == null) window.__KBAZ = y; return Math.round(((((y - window.__KBAZ) * 180 / Math.PI) % 360) + 360) % 360); })()'
TO 20 $T/cdp eval 'window.__KBAZ = null' >/dev/null
for k in 0 1 2 3 4 5 6 7; do
  az=$(TO 20 $T/cdp eval "$AZ" | tr -d '"'); f=$D/toko_$k.jpg; TO 20 $T/cdp shot $f >/dev/null
  magick $f -resize 640x360 -gravity South -fill white -undercolor '#0009' -pointsize 14 -annotate +0+4 "$N toko ${az}°" $f; L2+=($f); sleep 1.2
done
magick $D/regu.jpg -resize 1280x720 $D/regu.jpg
magick montage "${L2[@]:1}" -tile 4x -geometry 640x360+2+2 -background '#111' $D/toko.jpg
magick $D/regu.jpg $D/toko.jpg -background '#111' -gravity center -append -quality 85 $S/${GB:-gerbang1}/lobi-$N.jpg
say "log lobi: $(TO 10 $T/cdp logs | tr -d '\n' | cut -c1-300)"
# bundel: profil baru (koin, tanpa kepemilikan) → beli set lewat tab Bundel
muat; TO 20 $T/cdp eval "(() => { localStorage.setItem('royale.profile.v1', JSON.stringify({ coins: 99999 })); return 1; })()" >/dev/null; muat
say "bundel: $(TO 60 $T/cdp run $T/kb-bundel.js $SET beli | tr -d '\n ')"
TO 20 $T/cdp shot $S/${GB:-gerbang1}/bundel-$N.jpg >/dev/null
# blokir: halaman segar
muat; say "blokir: $(TO 60 $T/cdp run $T/blokir_kostum.js $ID m1 | tr -d '\n ')"; say "log blokir: $(TO 10 $T/cdp logs | tr -d '\n' | cut -c1-400)"
rm -rf $D; echo "selesai → $O"
