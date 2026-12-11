#!/bin/bash
# kb-muat.sh <id> [n=5] — Kostum bundel §8 waktu muat: n× halaman segar (profil: memiliki <id>, memakai char_default; diatur lewat
# cuplikan localStorage, bukan kode game) → kb-muat.js → JSON per putaran + median/maks. Butuh CDP_API + serve 8875; tanpa Ultra
# (pengatur kualitas tidak memengaruhi muat). Keluaran baris JSON ringkas di stdout.
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools; ID=$1; N=${2:-5}; URL=http://127.0.0.1:8875/royale.html
TO() { perl -e 'alarm shift; exec @ARGV' "$@"; }
TO 20 $T/cdp size 1280 720 >/dev/null
R=()
for i in $(seq 1 $N); do
  TO 20 $T/cdp open $URL >/dev/null; TO 200 $T/cdp wait 'window.__G && window.__G.phase === "menu"' 180 >/dev/null
  TO 20 $T/cdp eval "(() => { const k = 'royale.profile.v1'; const p = JSON.parse(localStorage.getItem(k) || '{}'); p.owned = [...new Set([...(p.owned || []), '$ID', 'char_default', 'gun_default'])]; p.equipped = { ...(p.equipped || {}), character: 'char_default' }; p.coins = Math.max(p.coins || 0, 99999); localStorage.setItem(k, JSON.stringify(p)); return 1; })()" >/dev/null
  TO 20 $T/cdp open $URL >/dev/null; TO 200 $T/cdp wait 'window.__G && window.__G.phase === "menu"' 180 >/dev/null
  TO 30 $T/cdp run $T/setup.js >/dev/null; TO 10 $T/cdp logs >/dev/null; sleep 2
  r=$(TO 60 $T/cdp run $T/kb-muat.js $ID | tr -d '\n'); R+=("$r")
done
printf '%s\n' "${R[@]}" | python3 -c "
import json,sys
rs=[json.loads(l) for l in sys.stdin if l.strip()]
k=sorted(r['kartuMs'] for r in rs if r.get('kartuMs') is not None); p=sorted(r['pakaiMs'] for r in rs if r.get('pakaiMs') is not None)
lt=[r['tugasPanjang']['maksMs'] for r in rs]
u={}
for n,b,t in rs[0]['unduhan']:
    if not n.endswith('thumb.webp'): u[n]=b
print(json.dumps({'id':'$ID','n':len(rs),'kartuMs':k,'medianKartuMs':k[len(k)//2] if k else None,'pakaiMs':p,'medianPakaiMs':p[len(p)//2] if p else None,'unduhanPakaiBytes':sum(u.values()),'unduhan':u,'tugasPanjangMaksMs':lt,'medianTugasPanjangMs':sorted(lt)[len(lt)//2],'awal':rs[0]['awal'],'logs':[r['logs'] for r in rs]}))"
