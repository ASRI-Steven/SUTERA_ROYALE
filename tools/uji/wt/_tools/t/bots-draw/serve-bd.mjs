// serve-bd.mjs: salinan perabot-serve.mjs untuk alur bots-draw (7 Des): + Math.random berbenih sejak <head> bila
// localStorage 'bd.seed' ada (mulberry32; window.__seed(v) = benih ulang, mis. tepat sebelum startMatch)
// Static test server for Sutera Royale.  node serve.mjs <webDir> <port>
// - no-cache headers (like the BFF)
// - game/main.js: injects window.__G (getters for game internals) right before loadStep(100, 'Siap')
// - royale.html / index.html: injects console/error capture into window.__LOGS
// The repo files are NOT modified; the hook only exists in what this server sends.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const port = +(process.argv[3] || 8791);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2' };
const NAMES = 'now phase paused me agents bots player col homes interiors W camera scene renderer hud loot vehicles startMatch finish ctx squads mySquad zone damage kill spec specNext lobby post gov D R nades fx grass flight jumpOut explode combat big refreshShadows audio aliveCount squadsLeft mates props envProps spectate killcam kills furniture sfx M env modeId flood stat diff'.split(' ');
const HOOK = 'window.__G = {' + NAMES.map((n) => `get ${n}() { try { return ${n}; } catch (e) { return undefined; } }`).join(', ') + '};\n';
const SEED = `<script>(function(){var s=null;try{s=localStorage.getItem('bd.seed');}catch(e){}if(s===null)return;var a=(+s)>>>0;Math.random=function(){a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};window.__seed=function(v){a=v>>>0;};window.__seedOn=true;})();</script>`;
const LOGS = `<script>window.__LOGS=[];(function(){const push=(k,a)=>{try{window.__LOGS.push(k+': '+Array.from(a).map(x=>x&&x.stack?x.stack:(typeof x==='object'?JSON.stringify(x):String(x))).join(' ').slice(0,2000));if(window.__LOGS.length>400)window.__LOGS.splice(0,100);}catch(e){}};for(const k of ['error','warn']){const o=console[k].bind(console);console[k]=function(){push(k,arguments);o.apply(null,arguments);};}addEventListener('error',e=>push('uncaught',[e.message+' @'+e.filename+':'+e.lineno]));addEventListener('unhandledrejection',e=>push('rejection',[e.reason&&e.reason.stack||String(e.reason)]));})();</script>`;

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    const ext = path.extname(f).toLowerCase();
    let body = buf;
    if (p === '/game/main.js') {
      const s = buf.toString('utf8');
      const at = s.lastIndexOf("loadStep(100, 'Siap')");
      body = at >= 0 ? s.slice(0, at) + HOOK + s.slice(at) : s;
    } else if (ext === '.html') {
      const s = buf.toString('utf8');
      body = s.replace(/<head>/i, '<head>' + SEED + LOGS);
    }
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache, no-store', 'Access-Control-Allow-Origin': '*' });
    res.end(body);
  });
}).listen(port, '127.0.0.1', () => console.log('serving', root, 'on', port));
