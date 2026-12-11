// ganti_cepat.js — Kostum M3b-1 §1.7 no. 4: ganti pratinjau skin karakter cepat di Toko (klik kartu beruntun tanpa menunggu kostum
// dimuat), lalu periksa anggota 0 memakai kostum kartu TERAKHIR (jumlah segitiga badan = tris LOD0 costume.json varian itu) dan tidak
// ada karakter yatim di panggung. Halaman harus sudah di Toko tab Karakter (toko_kartu.js). Hanya klik DOM; kode game tidak diubah.
// ARGS: daftar id dipisah koma (bawaan 10 klik berakhir di char_ondel), jeda ms antarklik (bawaan 60)
const list = (ARGS[0] || 'char_batik,char_kabut,char_garuda,char_ondel,char_malam,char_kabut,char_batik,char_garuda,char_kabut,char_ondel').split(',');
const gap = +(ARGS[1] || 60);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const G = window.__G, lob = G.scene.getObjectByName('lobby');
for (const id of list) { const el = document.querySelector(`[data-thumb="${id}"]`); if (!el) return 'kartu ' + id + ' tidak ada'; (el.closest('button') || el).click(); await wait(gap); }
const last = list[list.length - 1];
let res = null;
for (let k = 0; k < 60; k++) { // tunggu sampai 9 dtk: kostum terakhir dimuat
  await wait(150);
  const S = G.lobby && G.lobby.focus;
  const roots = lob.children.filter((o) => o.children.some((c) => c.isSkinnedMesh));
  const near = roots.map((o) => ({ o, d: S ? Math.hypot(o.position.x - S.x, o.position.z - S.z) : 0 })).sort((a, b) => a.d - b.d)[0];
  const body = near && near.o.children.find((c) => c.isSkinnedMesh && c.geometry && c.geometry.index);
  const tris = body ? body.geometry.index.count / 3 : 0;
  res = { roots: roots.length, visible: roots.filter((o) => o.visible).length, tris };
  if (k > 20 && tris > 9000) break;
}
const J = await fetch(`/game/assets/costumes/${last}/costume.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const want = J ? Object.fromEntries(Object.entries(J.variants).map(([v, x]) => [v, x.tris[0]])) : null;
return { last, ...res, costumeTris: want, ok: !!want && Object.values(want).includes(res.tris) };
