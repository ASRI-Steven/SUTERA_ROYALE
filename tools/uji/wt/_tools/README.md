# Test harness (headless Chrome + Metal GPU) — local only, not part of the repo

Everything here lives in `.wt/` (ignored via `.git/info/exclude`). Never copy test hooks into `web/`.

## Start (one server + one Chrome per agent; pick YOUR ports)

```sh
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
# static server for YOUR worktree's web/ (no-cache; injects window.__G + window.__LOGS on the fly)
nohup node $T/serve.mjs /Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/<name>/web <HTTP_PORT> > /tmp/serve-<name>.log 2>&1 &
# CDP daemon: launches ONE headless Chrome (ANGLE Metal) and keeps the page focused/visible (rAF keeps running)
nohup node $T/cdpd.mjs <API_PORT> <CHROME_PORT> 1280x720 1 > /tmp/cdpd-<name>.log 2>&1 &
export CDP_API=<API_PORT>
$T/cdp open http://127.0.0.1:<HTTP_PORT>/royale.html
$T/cdp wait 'window.__G && window.__G.phase === "menu"' 120
$T/cdp run $T/setup.js          # installs window.__T helpers (+ free camera + god mode) — re-run after every page reload
```

## Commands (`$T/cdp <cmd>`, needs `CDP_API` env)
- `open <url>` · `park` (about:blank — do this when idle to free GPU)
- `eval '<expr>'` (awaits promises; prints JSON) · `run <file.js> [args]` (file = body of an async fn, `ARGS` array, `return` value printed)
- `shot <file.jpg|png>` viewport screenshot · `logs` (console errors/warnings since last call; also `window.__LOGS`)
- `wait '<cond>' [sec]` · `size W H [dpr]`

## Game internals: `window.__G` (getters, injected by serve.mjs before `loadStep(100,'Siap')` in game/main.js)
`now phase paused me agents bots player col homes interiors W camera scene renderer hud loot vehicles startMatch finish ctx squads mySquad zone damage kill spec specNext lobby post gov D R nades fx grass flight jumpOut explode combat big refreshShadows audio aliveCount squadsLeft mates`
(a name that does not exist in main.js just returns undefined). If you add a new top-level object in `start()` of main.js
that tests need, add its name to `NAMES` in serve.mjs.

## Helpers: `window.__T` (from setup.js)
- `__T.at(x, y, h, tx, ty, th, settleFrames)` — starts a match if needed, puts the player at data (x,y), FREE CAMERA at height h looking at (tx,ty,th)
- `__T.cam = null` — back to the normal player camera. `__T.god = true` (default) keeps player HP huge.
- `__T.drop(x, y, yaw, pitch, h)` — player on the ground (normal camera). `__T.look(yaw, pitch)`.
- `__T.bld(i)` building i centroid/bbox/h/kind · `__T.door(i, k)` door k of enterable building i (center + outward normal) · `__T.front(i, d, h)`
- `__T.frames(n)`, `__T.sleep(ms)`
- Coordinates: data x east, y north (m); three.js X = x, Y = up, Z = −y. Player yaw: forward = (sin yaw, cos yaw) in three XZ.
- Synthetic input works (no pointer lock needed): `dispatchEvent(new KeyboardEvent('keydown', {code:'KeyF'}))` … keyup.
- Hide HUD for clean shots: inject a `<style>` hiding `#hud, .h-fps, [class^=h-]`.
- Contact sheets: `magick montage a.jpg b.jpg -tile 3x -geometry 533x300+4+4 out.jpg`; view images with the Read tool.

## Etiquette (shared M1 Pro, 16 GB)
- One Chrome per agent; `park` when idle; kill your server & daemon when done (`pkill -f "cdpd.mjs <API_PORT>"`, `pkill -f "serve.mjs .*<HTTP_PORT>"`).
- Blender: `taskpolicy -b nice -n 19 ~/Applications/Blender.app/Contents/MacOS/Blender -b -P script.py -t 2 -- args`.
- Screenshots: `/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_shots/<name>/`.
