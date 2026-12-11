#!/bin/zsh
# Muat satu varian Pintu-2 di 8855 (alat uji lokal, 27 Nov): muat_pintu2.sh <main|hotfix|pintu2> [benih]
# Server 8855 dimulai ulang untuk web/ varian itu, halaman royale.html dibuka segar, tunggu menu, setup.js. Butuh cdpd 9355.
# benih (opsional): Math.random berbenih + royale.diff 'hard' sejak dokumen dimuat (= lintas_pintu2.sh), jadi jarahan awal sama antarvarian.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; export CDP_API=9355
L=/private/tmp/claude-642194880/-Users-2403077-Documents-web/75db66c2-e797-4deb-8ca3-283787ca6830/scratchpad/pintu2
case $1 in main) WEB=$R/web;; hotfix) WEB=$R/.wt/pintu/web;; pintu2) WEB=$R/.wt/pintu2/web;; *) echo "varian? main|hotfix|pintu2"; exit 1;; esac
pkill -f 'serve.mjs .* 8855$'
for i in {1..20}; do curl -s -o /dev/null http://127.0.0.1:8855/ 2>/dev/null || break; perl -e 'select(undef,undef,undef,0.3)'; done
(nohup node $T/serve.mjs $WEB 8855 > $L/serve-8855.log 2>&1 &)
for i in {1..30}; do curl -s -o /dev/null http://127.0.0.1:8855/royale.html && break; perl -e 'select(undef,undef,undef,0.3)'; done
$T/cdp logs >/dev/null
ID=""
if [ -n "$2" ]; then
  SRC="(function(){if(location.port!=='8855')return;try{localStorage.setItem('royale.diff','hard');}catch(e){}var s=($2*7919+17)|0;Math.random=function(){s=(s+0x6D2B79F5)|0;var t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};})();"
  BODY=$(python3 -c 'import json,sys; print(json.dumps({"method":"Page.addScriptToEvaluateOnNewDocument","params":{"source":sys.argv[1]}}))' "$SRC")
  ID=$(curl -s -X POST http://127.0.0.1:9355/cdp -d "$BODY" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("identifier",""))')
fi
$T/cdp open http://127.0.0.1:8855/royale.html >/dev/null
W=$($T/cdp wait 'window.__G && window.__G.phase === "menu"' 240 | tr -d '\n ')
[ -n "$ID" ] && curl -s -X POST http://127.0.0.1:9355/cdp -d "{\"method\":\"Page.removeScriptToEvaluateOnNewDocument\",\"params\":{\"identifier\":\"$ID\"}}" >/dev/null
$T/cdp run $T/setup.js >/dev/null
echo "$1 dimuat $W benih ${2:-tanpa}"
