// Ukur Skin v2 M3b (alat lokal, BUKAN bagian repo; jangan disalin ke web/). Dibuat 27 Nov 2026.
//   cdp run skin_ukur.js → window.__U (sekali per muat halaman)
//   __U.rects()                    kotak sel atlas [{ n, x, y, w, h }] (dihitung balik dari atlas.rect)
//   __U.atlas()                    { used, pct, over: [nama sel di luar 2048×1024], rows: { y: [ ... ] } }
//   __U.programs()                 { total, by: { nama: jumlah } } dari renderer.info.programs
//   await __U.lobbyFrames(ms)      waktu NYATA antar-rAF selama ms (pakai SEBELUM vwaktu.js): { n, p50, p95, max }
//   __U.buildTimes(reps)           atlas BARU (createFxAtlas) per pengulangan: need(sel tema terumbu / kayon / ...) dan
//                                  satu sel [256,512] (gunungan) / [256,256] (manta | cincin): ms (median, min)
//   await __U.cost(fn, n, blocks)  ms/frame dinding (V.step + gl.finish) Penuh (level 2) vs Mati (level 0), blok
//                                  berselang; fn(level, i) dipanggil tiap frame sebelum step (mis. menahan picu)
const G = window.__G;
const rnow = () => Performance.prototype.now.call(performance); // jam nyata walau vwaktu.js mengganti performance.now
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const pq = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const AW = 2048, AH = 1024;
const PX1 = new Uint8Array(4);
// sinkron GPU: baca 1 piksel kanvas (memaksa antrean GPU selesai; gl.finish() di ANGLE Metal headless tidak menunggu)
const sync = (gl) => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PX1);
window.__U = {
  sync: () => sync(G.renderer.getContext()),
  rects(atlas = G.sfx.atlas) {
    const out = [], r = [0, 0, 0, 0];
    atlas.names.forEach((n) => { atlas.rect(atlas.cell(n), r); const w = Math.round(r[2] * AW), h = Math.round(-r[3] * AH), x = Math.round(r[0] * AW), y = Math.round(r[1] * AH) - h; out.push({ n, x, y, w, h }); });
    return out;
  },
  atlas() {
    const R = this.rects(), rows = {};
    let used = 0; const over = [];
    for (const c of R) { used += c.w * c.h; if (c.x < 0 || c.y < 0 || c.x + c.w > AW || c.y + c.h > AH) over.push(c.n); (rows[c.y] = rows[c.y] || []).push(c.n + '@' + c.x + '(' + c.w + 'x' + c.h + ')'); }
    // tumpang tindih antar-sel (seharusnya 0)
    let overlap = 0;
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) overlap++; }
    return { cells: R.length, used, pct: +(100 * used / (AW * AH)).toFixed(2), over, overlap, rows };
  },
  programs() {
    const by = {};
    for (const p of G.renderer.info.programs) by[p.name || '?'] = (by[p.name || '?'] || 0) + 1;
    return { total: G.renderer.info.programs.length, by };
  },
  lobbyFrames(ms = 4000) {
    return new Promise((res) => {
      const d = []; let last = -1; const t0 = rnow();
      const f = (t) => { const n = rnow(); if (last >= 0) d.push(n - last); last = n; if (n - t0 < ms) requestAnimationFrame(f); else res({ n: d.length, p50: +pq(d, 0.5).toFixed(2), p95: +pq(d, 0.95).toFixed(2), max: +Math.max(...d).toFixed(2), atlasReady: G.sfx.atlas.ready }); };
      requestAnimationFrame(f);
    });
  },
  async buildTimes(reps = 5) {
    const FS = await import('/game/fxshapes.js');
    const th = (id) => (G.sfx.themeName({ id }) || {}).cells || [];
    const out = {};
    const time = (fn) => { const a = FS.createFxAtlas(); const t0 = rnow(); fn(a); return rnow() - t0; };
    const sets = { terumbu: th('terumbu'), kayon: th('kayon'), angklung: th('angklung'), merak: th('merak') };
    for (const [k, cells] of Object.entries(sets)) { if (!cells.length) continue; const t = []; for (let i = 0; i < reps; i++) t.push(time((a) => a.need(cells))); out['need_' + k] = { cells: cells.length, med: +med(t).toFixed(2), min: +Math.min(...t).toFixed(2) }; }
    for (const n of ['gunungan', 'bulu_merak', 'manta', 'cincin', 'ikan', 'daun_bambu', 'batang_bambu', 'sisik']) {
      const a0 = FS.createFxAtlas(); if (!a0.names.includes(n)) continue;
      const t = []; for (let i = 0; i < reps; i++) t.push(time((a) => a.need([n])));
      const r = this.rects(a0).find((c) => c.n === n);
      out['sel_' + n] = { wh: r.w + 'x' + r.h, med: +med(t).toFixed(2), min: +Math.min(...t).toFixed(2) };
    }
    const tAll = []; for (let i = 0; i < Math.min(3, reps); i++) tAll.push(time((a) => a.buildAll()));
    out.buildAll = { med: +med(tAll).toFixed(1) };
    return out;
  },
  async cost(fn, n = 240, blocks = 8) {
    const V = window.__V, gl = G.renderer.getContext(), per = Math.max(1, Math.floor(n / blocks)), t = { 2: [], 0: [] };
    const lv0 = G.sfx.level;
    for (let b = 0; b < blocks; b++) {
      const lv = b % 2 ? 0 : 2; G.sfx.setLevel(lv);
      for (let i = 0; i < per; i++) {
        if (fn) await fn(lv, i);
        const a = rnow(); await V.step(1); sync(gl); t[lv].push(rnow() - a);
      }
    }
    G.sfx.setLevel(lv0);
    const s = (a) => ({ n: a.length, mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3), med: +med(a).toFixed(3), p90: +pq(a, 0.9).toFixed(3) });
    const P = s(t[2]), M = s(t[0]);
    return { penuh: P, mati: M, selisihMed: +(P.med - M.med).toFixed(3), selisihMean: +(P.mean - M.mean).toFixed(3) };
  },
};
return 'ok';
