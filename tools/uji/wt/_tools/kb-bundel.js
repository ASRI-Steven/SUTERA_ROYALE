// kb-bundel.js — Kostum bundel §7/§8 fungsi bundel. ARGS: [set id] [mode: hitung | beli]. hitung: bundles().length + id yang tampil.
// beli: Toko → tab Bundel → kartu set → harga tampil = harga senjata + karakter yang belum dimiliki → Beli → konfirmasi → Pakai
// keduanya → bundleComplete(). Hanya klik DOM (koin diisi cuplikan localStorage sebelumnya); kode game tidak diubah.
const [setId = 'set_maung', mode = 'hitung'] = ARGS;
const SK = await import('/game/skins.js'), PR = await import('/game/profile.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (s) => document.querySelector(s);
const list = SK.bundles().map((b) => b.id);
if (mode === 'hitung') return { n: list.length, ids: list };
const b = SK.bundleById(setId); if (!b) return { err: 'bundel tidak tampil', n: list.length, ids: list };
const harga = SK.bundlePrice(b), hg = SK.skinById(b.gun).price, hc = SK.skinById(b.char).price, own0 = [PR.owns(b.gun), PR.owns(b.char)];
q('[data-go="toko"]').click(); await wait(700);
const tab = q('[data-tab="set"]'); if (!tab) return { err: 'tab Bundel tidak ada' };
tab.click(); await wait(700);
const card = q(`[data-set="${setId}"]`); if (!card) return { err: 'kartu bundel tidak ada' };
card.scrollIntoView({ block: 'center' }); card.click(); await wait(900);
const btn = q(`[data-buyset="${setId}"]`), teks = btn ? btn.textContent.replace(/\s+/g, ' ').trim() : null;
const angka = teks ? +(teks.match(/[\d.,]+/g) || ['0']).pop().replace(/[.,]/g, '') : null;
let dibeli = false; if (btn) { btn.click(); await wait(600); const ok = q('[data-act="dobuyset"]'); if (ok) { ok.click(); await wait(900); dibeli = PR.owns(b.gun) && PR.owns(b.char); } }
const eq = q(`[data-equipset="${setId}"]`); if (eq) { eq.click(); await wait(900); }
return { n: list.length, setId, harga, hargaSenjata: hg, hargaKarakter: hc, sudahDimiliki: own0, teksTombol: teks, hargaTampil: angka, hargaCocok: angka === harga && harga === (own0[0] ? 0 : hg) + (own0[1] ? 0 : hc), dibeli, lengkap: SK.bundleComplete(), equipped: PR.profile.equipped };
