#!/bin/zsh
# asap_kostum.sh [shot.jpg] — uji asap ala integ/asap.sh tetapi untuk worktree Kostum yang SUDAH disajikan di 8853 + cdpd 9353
# (tidak menyalakan/mematikan server): muat royale.html, mulai pertandingan, majukan zona, udara → payung → darat → jalan, cek konsol.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; export CDP_API=${CDP_API:-9353}; PORT=${PORT:-8853}
$T/cdp open http://127.0.0.1:$PORT/royale.html >/dev/null
$T/cdp wait 'window.__G && window.__G.phase === "menu"' 150 >/dev/null || echo "MENU TIDAK MUNCUL"
$T/cdp run $T/setup.js >/dev/null
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G; await T.drop(270.3,1668.0,0.6,-0.05,0); await T.frames(180); const z=G.zone; let ev=[]; for(let i=0;i<4000;i++){const e=z.update(0.25); if(e) ev.push(e+"@"+z.phase);} await T.frames(60); return JSON.stringify({phase:G.phase, zona:{mode:z.mode,fase:z.phase,r:Math.round(z.cur.r)}, kejadian:ev.slice(0,6), err:(window.__LOGS||[]).length})})()'
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G,me=G.me; me.state="fall"; me.pos.y=520; const y0=me.pos.y; await T.frames(150); const y1=me.pos.y; me.state="chute"; await T.frames(90); return JSON.stringify({udara:{turun:Math.round(y0-y1), state:me.state, yAkhir:Math.round(me.pos.y)}, err:(window.__LOGS||[]).length})})()'
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G,me=G.me; me.state="chute"; me.pos.y=6; await T.frames(260); const st=me.state; const p0=me.pos.clone(); document.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyW",bubbles:true})); await T.frames(120); document.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyW",bubbles:true})); return JSON.stringify({darat:{state:st, y:+me.pos.y.toFixed(2), jalanSetelahMendarat:+me.pos.distanceTo(p0).toFixed(1)}, err:(window.__LOGS||[]).length})})()'
$T/cdp eval 'JSON.stringify((window.__LOGS||[]).slice(0,8))'
[ -n "$1" ] && $T/cdp shot "$1" >/dev/null
echo "asap selesai"
