// UI mode arena (Tarung Bebas/Tim, kelak Sabotase Gardu & Ronda Malam), di atas HUD lama (game/hud.js):
//   top({ left, right, time, label, tone })   bilah skor atas: skor kiri · waktu + label · skor kanan
//   goal(teks)                                 satu baris di bawah bilah
//   banner(besar, kecil, tone, detik)          spanduk tengah ("MULAI", "RONDE 3", hitung mundur)
//   respawn({ k, by, left, total, kits, sel, hint, when, tone }) | respawn(null)   lapisan muncul lagi + perlengkapan 1–5
//   board(data | null)                         papan skor (selama Tab ditahan)
//   shop(data | null)                          toko papan-ketik (B buka, angka pilih, B tutup)
//   marks(list, camera)                        ≤ 8 penanda dunia (rekan tim, titik, perangkat), proyeksi sendiri
//   outside(on, dps)                           "Di luar arena · kembali"
//   hold(teks, k) | hold(null)                 cincin aksi (pasang, jinakkan, palang)
//   prot(k)                                    lencana perlindungan muncul (k = sisa 0..1; ≤ 0 = sembunyi)
// Dibuat hanya oleh mode non-BR: di BR tidak ada simpul tambahan di #hud. Semua tulisan DOM lewat pemeriksaan "berubah?";
// animasi hanya transform/opacity; tanpa backdrop-filter. CSS: modes.css (dipasang di sini lewat <link>, royale.html tetap).
import * as THREE from 'three';

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dec = (v, n = 1) => v.toFixed(n).replace('.', ',');
// glif tambahan (24×24, satu warna); glif HUD lama dipakai lewat #hi-<nama>
const GLYPHS = {
  shield: '<path d="M12 2.2 4 5.4v6.1c0 4.9 3.3 9 8 10.3 4.7-1.3 8-5.4 8-10.3V5.4L12 2.2zm0 2.2 6 2.4v4.7c0 3.8-2.4 7-6 8.2-3.6-1.2-6-4.4-6-8.2V6.8l6-2.4z"/><path d="M12 6.4 7.8 8.1v3.4c0 2.6 1.7 4.9 4.2 5.8V6.4z" opacity=".55"/>',
  clock: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2.2a7.8 7.8 0 1 1 0 15.6 7.8 7.8 0 0 1 0-15.6zM11 6.5v6.1l4.6 2.8 1.1-1.8-3.5-2.1V6.5H11z"/>',
  crown: '<path d="m3 7.5 4.6 3.6L12 4.6l4.4 6.5L21 7.5l-1.9 10.3H4.9L3 7.5zm2.2 12.1h13.6V21H5.2v-1.4z"/>',
  chev: '<path d="M12 21 4.5 9.5h4.3V3h6.4v6.5h4.3L12 21z"/>',
};
const SPRITE = '<svg class="h-sprite" aria-hidden="true" focusable="false">' + Object.entries(GLYPHS).map(([k, v]) => `<symbol id="mi-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('') + '</svg>';
const ic = (id) => `<svg class="hi" viewBox="0 0 24 24" aria-hidden="true"><use href="#${GLYPHS[id] ? 'mi' : 'hi'}-${id}"/></svg>`;

const TPL = SPRITE + `
<div class="m-marks" data-m="marks"></div>
<div class="m-top" data-m="top" hidden>
  <div class="mt-side l" data-m="tl"><span data-m="tlK"></span><b data-m="tlV">0</b><i class="mt-bar"><i data-m="tlP"></i></i></div>
  <div class="mt-mid" data-m="tm">${ic('clock')}<b data-m="tT">0:00</b><span data-m="tL"></span></div>
  <div class="mt-side r" data-m="tr"><b data-m="trV">0</b><span data-m="trK"></span><i class="mt-bar"><i data-m="trP"></i></i></div>
</div>
<div class="m-goal" data-m="goal" hidden></div>
<div class="m-banner" data-m="banner"><b data-m="bnB"></b><span data-m="bnS"></span></div>
<div class="m-out" data-m="out" hidden>${ic('warn')}<div><b>Di luar arena</b><span data-m="outS">Kembali ke dalam batas</span></div></div>
<div class="m-prot" data-m="prot" hidden>${ic('shield')}<span>Terlindung</span><i class="mp-bar"><i data-m="protP"></i></i></div>
<div class="m-hold" data-m="hold" hidden><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="t" cx="22" cy="22" r="19"/><circle class="v" data-m="holdR" cx="22" cy="22" r="19" pathLength="100"/></svg><span data-m="holdT"></span></div>
<div class="m-resp" data-m="resp" hidden>
  <div class="mr-head"><span class="mr-k" data-m="rK">Tersingkir</span><b data-m="rBy"></b></div>
  <div class="mr-time"><span data-m="rT"></span><i class="mr-bar"><i data-m="rP"></i></i></div>
  <div class="mr-kits" data-m="rKits"></div>
  <div class="mr-hint" data-m="rH"></div>
</div>
<div class="m-board" data-m="board" hidden></div>
<div class="m-shop" data-m="shop" hidden></div>`;

export function createModeUi(hud, opt = {}) { // opt.solo: mode tanpa regu (Tarung Bebas) → kotak KILL, panel regu & penanda rekan BR disembunyikan
  const H = hud.el.hud, root = document.createElement('div');
  if (!document.querySelector('link[data-modes-css]')) {
    root.style.visibility = 'hidden';
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = new URL('./modes.css', import.meta.url).href; l.dataset.modesCss = '1';
    l.onload = l.onerror = () => { root.style.visibility = ''; }; // tanpa kilasan UI tanpa gaya saat CSS belum termuat
    document.head.appendChild(l);
  }
  H.classList.add('m-arena');
  if (opt.solo) { H.classList.add('m-solo'); hud.el.killBox.hidden = true; } // kill pemain sudah ada di bilah skor atas
  hud.el.zone.hidden = hud.el.aliveBox.hidden = hud.el.sqBox.hidden = true; // zona, jumlah tersisa & regu: tidak berlaku di arena
  root.className = 'm-ui';
  root.innerHTML = TPL;
  H.appendChild(root);
  const el = {};
  root.querySelectorAll('[data-m]').forEach((n) => { el[n.dataset.m] = n; });
  // tulis hanya bila berubah (nilai terakhir disimpan per kunci)
  const last = new Map();
  const set = (k, v, fn) => { if (last.get(k) !== v) { last.set(k, v); fn(v); } };
  const txt = (node, k, v) => set(k, v, (x) => { node.textContent = x; });
  let bannerT = 0;

  // ---------- bilah atas ----------
  // left/right: { k: label, v: angka, p: kemajuan 0..1, c: 'me' | 'a' | 'b' | 'foe' }; time: teks m:ss; label: di bawah waktu
  function side(s, L, o) {
    const pre = 't' + s;
    if (!o) { set(pre + 'on', false, () => { L.hidden = true; }); return; }
    set(pre + 'on', true, () => { L.hidden = false; });
    set(pre + 'c', o.c || '', (c) => { L.className = 'mt-side ' + s + (c ? ' c-' + c : ''); });
    txt(el[pre + 'K'], pre + 'K', o.k || '');
    set(pre + 'V', o.v, (v) => { el[pre + 'V'].textContent = v; el[pre + 'V'].classList.remove('pop'); void el[pre + 'V'].offsetWidth; el[pre + 'V'].classList.add('pop'); });
    set(pre + 'P', Math.round(Math.max(0, Math.min(1, o.p || 0)) * 200), (v) => { el[pre + 'P'].style.transform = 'scaleX(' + v / 200 + ')'; });
  }
  function top(o) {
    set('topOn', !!o, (v) => { el.top.hidden = !v; });
    if (!o) return;
    side('l', el.tl, o.left);
    side('r', el.tr, o.right);
    txt(el.tT, 'tT', o.time || '');
    txt(el.tL, 'tL', o.label || '');
    set('tTone', o.tone || '', (t) => { el.top.className = 'm-top' + (t ? ' ' + t : ''); });
  }
  function goal(t) { set('goal', t || '', (v) => { el.goal.hidden = !v; el.goal.textContent = v; }); }

  // ---------- spanduk ----------
  function banner(big, small = '', tone = '', secs = 2.2) {
    clearTimeout(bannerT);
    el.bnB.textContent = big || '';
    el.bnS.textContent = small || '';
    el.banner.className = 'm-banner';
    void el.banner.offsetWidth; // animasi masuk diulang
    el.banner.className = 'm-banner on' + (tone ? ' ' + tone : '');
    if (secs > 0) bannerT = setTimeout(() => { el.banner.className = 'm-banner' + (tone ? ' ' + tone : ''); }, secs * 1000);
  }

  // ---------- muncul lagi ----------
  // kits: [{ key, name, note }]; sel: indeks terpilih; left/total: detik tersisa / lama tunggu; k: judul; by: penyingkir
  let kitsRef = null, kitEls = [];
  function respawn(o) {
    set('respOn', !!o, (v) => { el.resp.hidden = !v; H.classList.toggle('m-dead', v); });
    if (!o) return;
    set('rTone', o.tone || '', (t) => { el.resp.className = 'm-resp' + (t ? ' ' + t : ''); });
    txt(el.rK, 'rK', o.k || 'Tersingkir');
    set('rBy', o.by || '', (v) => { el.rBy.textContent = v; el.rBy.hidden = !v; });
    const left = Math.max(0, o.left || 0), total = Math.max(0.01, o.total || 1);
    txt(el.rT, 'rT', left > 0 ? (o.when || 'Muncul lagi dalam') + ' ' + dec(left) + ' dtk' : o.whenNow || 'Muncul…');
    set('rP', Math.round((1 - left / total) * 100), (v) => { el.rP.style.transform = 'scaleX(' + v / 100 + ')'; });
    if (o.kits !== kitsRef) {
      kitsRef = o.kits;
      el.rKits.innerHTML = (o.kits || []).map((k) => `<div class="mr-kit"><kbd>${k.key}</kbd><b>${esc(k.name)}</b><span>${esc(k.note || '')}</span></div>`).join('');
      kitEls = [...el.rKits.children];
      last.delete('rSel');
    }
    set('rSel', o.sel | 0, (s) => { kitEls.forEach((n, i) => n.classList.toggle('on', i === s)); });
    txt(el.rH, 'rH', o.hint ?? 'Tekan 1–5 untuk ganti perlengkapan · Tab = papan skor');
  }

  // ---------- papan skor ----------
  // data = { title, sub, groups: [{ label, c, score, rows: [{ name, k, d, s, you, mate }] }] } atau daftar baris saja
  function board(data) {
    set('boardOn', !!data, (v) => { el.board.hidden = !v; });
    if (!data) return;
    const D = Array.isArray(data) ? { groups: [{ rows: data }] } : data;
    const row = (r, i) => `<tr class="${r.you ? 'you' : r.mate ? 'mate' : ''}"><td class="n">${i + 1}</td><td class="nm">${esc(r.name)}</td><td>${r.k}</td><td>${r.d}</td><td class="s">${r.s}</td></tr>`;
    const html = (D.title ? `<header><b>${esc(D.title)}</b>${D.sub ? `<span>${esc(D.sub)}</span>` : ''}</header>` : '')
      + `<div class="mb-groups n${D.groups.length}">` + D.groups.map((g) => `<section class="${g.c ? 'c-' + g.c : ''}">${g.label ? `<h4><span>${esc(g.label)}</span>${g.score !== undefined ? `<b>${g.score}</b>` : ''}</h4>` : ''}
        <table><thead><tr><th class="n">#</th><th class="nm">Nama</th><th>K</th><th>M</th><th class="s">Skor</th></tr></thead><tbody>${g.rows.map(row).join('')}</tbody></table></section>`).join('') + '</div>';
    set('boardH', html, (v) => { el.board.innerHTML = v; });
  }

  // ---------- toko (papan-ketik) ----------
  // data = { title, dana, cats: [{ key, name, on }], items: [{ key, name, price, note, st: '' | 'owned' | 'off' }], hint }
  function shop(data) {
    set('shopOn', !!data, (v) => { el.shop.hidden = !v; });
    if (!data) return;
    const html = `<header><b>${esc(data.title || 'Toko')}</b><span class="ms-dana">${esc(String(data.dana ?? ''))}</span></header>
      <div class="ms-cats">${(data.cats || []).map((c) => `<span class="${c.on ? 'on' : ''}"><kbd>${esc(c.key)}</kbd>${esc(c.name)}</span>`).join('')}</div>
      <div class="ms-items">${(data.items || []).map((it) => `<div class="${it.st || ''}"><kbd>${esc(it.key)}</kbd><b>${esc(it.name)}</b><em>${esc(String(it.price ?? ''))}</em>${it.note ? `<span>${esc(it.note)}</span>` : ''}</div>`).join('')}</div>
      <footer>${esc(data.hint || 'Angka = beli · B = tutup')}</footer>`;
    set('shopH', html, (v) => { el.shop.innerHTML = v; });
  }

  // ---------- penanda dunia ----------
  // list: [{ x, y, h, text, c: 'a' | 'b' | 'me' | 'prot' | 'obj', icon?, dist? }] (koordinat data: y utara, h tinggi m)
  const MAXM = 8, pool = [], mV = new THREE.Vector3(), mM = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < MAXM; i++) {
    const m = document.createElement('div');
    m.className = 'm-mark';
    m.innerHTML = '<div><span class="mm-t"></span><i class="mm-i"></i></div>';
    el.marks.appendChild(m);
    pool.push({ el: m, t: m.firstChild.children[0], i: m.firstChild.children[1], on: false, x: -1, y: -1, key: '', c: '', ic: '' });
  }
  function marks(list, camera) {
    const n = list ? Math.min(MAXM, list.length) : 0;
    if (n) mM.compose(camera.position, camera.quaternion, one).invert();
    const w = innerWidth, h = innerHeight;
    for (let i = 0; i < MAXM; i++) {
      const p = pool[i], o = i < n ? list[i] : null;
      let vis = false, x = 0, y = 0;
      if (o) {
        mV.set(o.x, o.h, -o.y).applyMatrix4(mM);
        if (mV.z < -0.3) {
          mV.applyMatrix4(camera.projectionMatrix);
          if (Math.abs(mV.x) < 1.05 && Math.abs(mV.y) < 1.05) { vis = true; x = Math.round((mV.x * 0.5 + 0.5) * w * 2) / 2; y = Math.round((-mV.y * 0.5 + 0.5) * h * 2) / 2; }
        }
      }
      if (vis !== p.on) { p.on = vis; p.el.classList.toggle('on', vis); }
      if (!vis) continue;
      if (x !== p.x || y !== p.y) { p.x = x; p.y = y; p.el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'; }
      const key = (o.text || '') + (o.dist !== undefined ? ' · ' + Math.round(o.dist) + ' m' : '');
      if (key !== p.key) { p.key = key; p.t.textContent = key; p.t.hidden = !key; }
      if ((o.c || '') !== p.c) { p.c = o.c || ''; p.el.className = 'm-mark on' + (p.c ? ' c-' + p.c : ''); }
      const icn = o.icon || 'chev';
      if (icn !== p.ic) { p.ic = icn; p.i.innerHTML = ic(icn); }
    }
  }

  // ---------- peringatan batas, perlindungan, cincin aksi ----------
  function outside(on, dps) {
    set('outOn', !!on, (v) => { el.out.hidden = !v; });
    if (on) txt(el.outS, 'outS', dps ? 'Kembali ke dalam batas · −' + dec(dps, dps % 1 ? 1 : 0) + ' HP/dtk' : 'Kembali ke dalam batas');
  }
  function prot(k) {
    const on = k > 0;
    set('protOn', on, (v) => { el.prot.hidden = !v; });
    if (on) set('protP', Math.round(Math.min(1, k) * 100), (v) => { el.protP.style.transform = 'scaleX(' + v / 100 + ')'; });
  }
  function hold(t, k = 0) {
    set('holdOn', !!t, (v) => { el.hold.hidden = !v; });
    if (!t) return;
    txt(el.holdT, 'holdT', t);
    set('holdK', Math.round(Math.max(0, Math.min(1, k)) * 100), (v) => { el.holdR.style.strokeDashoffset = 100 - v; });
  }

  return { el, top, goal, banner, respawn, board, shop, marks, outside, hold, prot };
}
