// Client for cdpd.mjs.   CDP_API=9400 node cdp.mjs <cmd> ...
//   open <url>            navigate (page kept focused/visible by the daemon)
//   eval '<js expr>'      evaluate (awaits promises), prints JSON value
//   run <file.js> [args]  evaluate file as body of an async function (args available as `ARGS` array); prints JSON of return
//   shot <file> [jpeg]    screenshot of the viewport
//   wait '<js cond>' [s]  poll until truthy (default 120 s)
//   logs                  console errors/warnings/logs since last call
//   size W H [dpr]        viewport size
//   park                  navigate to about:blank (stop GPU work)
import fs from 'node:fs';
const API = +(process.env.CDP_API || 9400);
const call = async (p, body, ms = 180000) => {
  const r = await fetch(`http://127.0.0.1:${API}${p}`, { method: 'POST', body: JSON.stringify(body || {}), signal: AbortSignal.timeout(ms) });
  return r.json();
};
const [cmd, ...a] = process.argv.slice(2);
const print = (o) => console.log(typeof o === 'string' ? o : JSON.stringify(o, null, 1));
if (cmd === 'open') print(await call('/open', { url: a[0] }));
else if (cmd === 'eval') { const r = await call('/eval', { expr: a[0], timeout: 170000 }); print(r.error ? { error: r.error } : r.value === undefined ? r.desc || r.type : r.value); }
else if (cmd === 'run') {
  const src = fs.readFileSync(a[0], 'utf8');
  const expr = `(async (ARGS) => {\n${src}\n})(${JSON.stringify(a.slice(1))})`;
  const r = await call('/eval', { expr, timeout: 590000 }, 600000);
  print(r.error ? { error: r.error } : r.value === undefined ? r.desc || r.type : r.value);
}
else if (cmd === 'shot') print(await call('/shot', { file: a[0], format: a[1] === 'jpeg' || /\.jpe?g$/.test(a[0]) ? 'jpeg' : 'png', quality: 85 }));
else if (cmd === 'wait') {
  const t0 = Date.now(), lim = (+a[1] || 120) * 1000;
  for (;;) {
    const r = await call('/eval', { expr: `!!(${a[0]})` });
    if (r.value === true) { print({ ok: true, s: (Date.now() - t0) / 1000 }); break; }
    if (Date.now() - t0 > lim) { print({ ok: false, timeout: true, err: r.error }); process.exitCode = 2; break; }
    await new Promise((res) => setTimeout(res, 500));
  }
}
else if (cmd === 'logs') { const r = await call('/logs'); print(r.logs.join('\n') || '(no logs)'); }
else if (cmd === 'size') print(await call('/size', { w: +a[0], h: +a[1], dpr: +(a[2] || 1) }));
else if (cmd === 'park') print(await call('/open', { url: 'about:blank' }));
else print('unknown command');
