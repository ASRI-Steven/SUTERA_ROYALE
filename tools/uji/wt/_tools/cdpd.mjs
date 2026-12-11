// CDP daemon: launches ONE headless Chrome (Metal GPU) and keeps a DevTools session open on its page, so the page stays
// "visible + focused" (rAF keeps running) between commands. Commands come over a tiny local HTTP API (see cdp.mjs).
//   node cdpd.mjs [apiPort=9400] [chromePort=9333] [WxH=1600x900] [dpr=1]
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const API = +(process.argv[2] || 9400), CP = +(process.argv[3] || 9333);
const [VW, VH] = (process.argv[4] || '1600x900').split('x').map(Number);
const DPR = +(process.argv[5] || 1);
const SP = process.env.CDP_PROF_DIR || path.dirname(path.dirname(new URL(import.meta.url).pathname));
const prof = path.join(SP, 'chrome-prof-' + CP);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chrome = spawn(CHROME, ['--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false',
  `--remote-debugging-port=${CP}`, `--user-data-dir=${prof}`, `--window-size=${VW},${VH}`, '--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run',
  '--no-default-browser-check', '--mute-audio', '--disable-features=CalculateNativeWinOcclusion', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
chrome.stderr.on('data', () => {});
chrome.on('exit', (c) => { console.log('chrome exited', c); process.exit(1); });
process.on('exit', () => { try { chrome.kill('SIGKILL'); } catch (e) {} });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null, nextId = 1;
const pending = new Map(), logs = [];
async function connect() {
  for (let i = 0; i < 100; i++) { try { const r = await fetch(`http://127.0.0.1:${CP}/json/list`); if (r.ok) { const L = await r.json(); const p = L.find((t) => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } } catch (e) {} await sleep(200); }
  throw new Error('chrome not reachable');
}
function send(method, params = {}) {
  return new Promise((res, rej) => { const id = nextId++; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function setup() {
  const url = await connect();
  ws = new WebSocket(url);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message + ' ' + (m.error.data || ''))) : p.res(m.result); return; }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning' || m.params.type === 'log')) {
      logs.push(m.params.type + ': ' + m.params.args.map((a) => a.value !== undefined ? String(a.value) : a.description || a.type).join(' ').slice(0, 1500));
      if (logs.length > 600) logs.splice(0, 200);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails; logs.push('EXC: ' + (d.exception && d.exception.description || d.text) + ' @' + d.url + ':' + d.lineNumber);
    }
  };
  ws.onclose = () => { console.log('ws closed'); process.exit(1); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: DPR, mobile: false });
  await send('Page.bringToFront');
}
async function evaluate(expr, timeout = 60000) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout, userGesture: true });
  if (r.exceptionDetails) return { error: (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text };
  return { value: r.result.value, type: r.result.type, desc: r.result.description };
}
await setup();
http.createServer(async (req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', async () => {
    let out;
    try {
      const a = body ? JSON.parse(body) : {};
      const u = req.url;
      if (u === '/open') {
        await send('Page.bringToFront');
        await send('Page.navigate', { url: a.url });
        await sleep(300);
        await send('Emulation.setFocusEmulationEnabled', { enabled: true });
        out = { ok: true };
      } else if (u === '/eval') out = await evaluate(a.expr, a.timeout || 60000);
      else if (u === '/shot') {
        await send('Page.bringToFront');
        const r = await send('Page.captureScreenshot', { format: a.format || 'png', quality: a.quality, captureBeyondViewport: false, ...(a.clip ? { clip: { ...a.clip, scale: 1 } } : {}) });
        fs.writeFileSync(a.file, Buffer.from(r.data, 'base64'));
        out = { ok: true, file: a.file };
      } else if (u === '/logs') { out = { logs: logs.splice(0) }; }
      else if (u === '/cdp') out = await send(a.method, a.params || {});
      else if (u === '/size') { await send('Emulation.setDeviceMetricsOverride', { width: a.w, height: a.h, deviceScaleFactor: a.dpr || DPR, mobile: false }); out = { ok: true }; }
      else out = { error: 'unknown ' + u };
    } catch (e) { out = { error: String(e && e.stack || e) }; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
  });
}).listen(API, '127.0.0.1', () => console.log('cdpd ready api', API, 'chrome', CP));
