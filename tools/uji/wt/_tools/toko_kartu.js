// toko_kartu.js — Kostum M3b-1 gerbang §1.8 no. 7: buka Toko → tab Karakter, gulir ke kartu ARGS[0] (bawaan char_ondel), tunggu
// gambar kartu. Lalu `cdp shot` dari luar. Hanya klik DOM; kode game tidak diubah.
const [id = 'char_ondel'] = ARGS;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (s) => document.querySelector(s);
const go = q('[data-go="toko"]'); if (!go) return 'tombol toko tidak ada';
go.click(); await wait(600);
const tab = q('[data-tab="char"]'); if (tab && tab.getAttribute('aria-selected') !== 'true') { tab.click(); await wait(600); }
const el = q(`[data-thumb="${id}"]`); if (!el) return 'kartu ' + id + ' tidak ada';
el.closest('button, .lb-card, div').scrollIntoView({ block: 'center' });
for (let k = 0; k < 40; k++) { await wait(150); const im = el.querySelector('img, canvas'); if (im && (im.complete === undefined || im.complete)) break; }
await wait(400);
return [...document.querySelectorAll('[data-thumb]')].filter((e) => /char_/.test(e.dataset.thumb)).map((e) => { const im = e.querySelector('img'); return [e.dataset.thumb, im ? (im.naturalWidth || 0) : (e.querySelector('canvas') ? 'canvas' : '-')]; });
