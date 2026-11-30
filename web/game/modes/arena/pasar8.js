// Arena Pasar Delapan (Tarung Bebas / Tarung Tim): aula berkios #926 (159 × 114 m, 2 lantai, 15 bukaan) + pelataran keliling
// + empat blok 2 lantai di utara (#922–#925). Tanpa tembok kompleks, menara, atau air. Batas = lingkaran c, r.
// spawns: [x, y, z (lantai), yaw?] — yaw kosong = menghadap pusat. sides: titik muncul Tarung Tim (a barat x ≤ −621,
// b timur x ≥ −577; b ditambah (−535, 189) dari kandidat audit supaya tiap sisi punya 6 titik untuk 6 petarung).
// hot: tujuan jelajah bot (RULES.roam). Audit di halaman (.wt/_tools/mode-arena-audit.mjs, collider & nav game): ke-14 titik
// bebas tanpa geser, ≥ 8,1 m di dalam batas, terjangkau dari pusat (jalur 15–79 m), 20 dari 91 pasang saling terlihat.
const S = [
  [-659, 211, 0], [-513, 255, 0], [-603, 285, 0], [-581, 213, 0], [-649, 265, 0], [-561, 261, 0], [-621, 231, 0],
  [-593, 251, 0], [-529, 227, 0], [-633, 293, 0], [-577, 301, 0], [-621, 263, 0], [-649, 237, 0], [-563, 233, 0],
];
export default {
  id: 'pasar8', name: 'Pasar Delapan', c: [-588, 238], r: 85, dps: 4,
  spawns: S,
  sides: { a: S.filter((p) => p[0] <= -621), b: [...S.filter((p) => p[0] >= -577), [-535, 189, 0]] },
  hot: [...S.map((p) => [p[0], p[1]]), [-588, 238]],
};
