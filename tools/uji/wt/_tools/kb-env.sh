#!/bin/bash
# kb-env.sh <perintah> — Kostum bundel (rancangan 2026-12-04 §1/§7): lingkungan uji worktree .wt/kostum-bundel.
#   nyala  : serve 8875 (web worktree) + cdpd 9375 / Chrome 9475 (1280×720, dpr 1), bila belum jalan
#   mati   : matikan serve 8875 + cdpd 9375 (pola port sendiri saja)
#   muat   : buka royale.html, tunggu menu, setup.js, F4 sekali (Ultra manual) lalu periksa __G.gov.step === 0 (§66)
#   ultra  : hanya langkah F4 + periksa (halaman sudah termuat)
#   koin   : isi koin 99999 lewat cuplikan localStorage royale.profile.v1 (bukan flag di kode game), muat ulang, lalu 'muat'
#   park   : about:blank
# Variabel (bisa di-source): R W T S C G, CDP_API=9375, URL.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; W=$R/.wt/kostum-bundel; T=$R/.wt/_tools; S=$R/.wt/_shots/2026-12-04/kostum-bundel; C=~/.cache/senara-digital-twin; G=$R/.wt/_stage/kb
export CDP_API=9375; URL=http://127.0.0.1:8875/royale.html
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
ultra() {
  TO 30 $T/cdp eval '(async () => { const G = window.__G; if (!window.__KBU) { dispatchEvent(new KeyboardEvent("keydown", { code: "F4", bubbles: true })); window.__KBU = 1; } await new Promise((r) => setTimeout(r, 300)); return JSON.stringify({ step: G.gov && G.gov.step, half: G.gov && G.gov.half, pr: G.renderer.getPixelRatio(), w: G.renderer.domElement.width }); })()'
}
case "$1" in
  nyala)
    pgrep -f "serve.mjs $W/web 8875" >/dev/null || nohup node $T/serve.mjs $W/web 8875 > $G/serve.log 2>&1 &
    pgrep -f "cdpd.mjs 9375 9475" >/dev/null || nohup node $T/cdpd.mjs 9375 9475 1280x720 1 > $G/cdpd.log 2>&1 &
    for i in $(seq 1 40); do TO 5 $T/cdp eval 1 >/dev/null 2>&1 && break; sleep 0.5; done; TO 5 $T/cdp eval 1 >/dev/null 2>&1 && echo "nyala" || echo "cdpd belum siap";;
  mati) pkill -f "cdpd.mjs 9375 9475"; pkill -f "serve.mjs $W/web 8875"; sleep 1; pkill -f "chrome-prof-9475" ; echo "mati";;
  muat)
    TO 20 $T/cdp open $URL >/dev/null
    TO 200 $T/cdp wait 'window.__G && window.__G.phase === "menu"' 180 >/dev/null || { echo "MENU TIDAK MUNCUL"; exit 7; }
    TO 30 $T/cdp run $T/setup.js >/dev/null; TO 10 $T/cdp logs >/dev/null
    ultra;;
  ultra) ultra;;
  koin)
    TO 20 $T/cdp eval '(() => { const k = "royale.profile.v1"; const p = JSON.parse(localStorage.getItem(k) || "{}"); p.coins = 99999; localStorage.setItem(k, JSON.stringify(p)); return 1; })()' >/dev/null
    $0 muat;;
  park) TO 20 $T/cdp park;;
  *) echo "pakai: kb-env.sh nyala|mati|muat|ultra|koin|park";;
esac
