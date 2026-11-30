// Titik sambung antara pertandingan (game/main.js) dan lapisan meta (lobi, misi, koin, skin).
// main.js memanggil; modul meta mengisi fungsinya. Semua opsional.
export const matchHooks = {
  onStart: null, // ({ diff, mode? }) → void : pertandingan dimulai (mode arena mengirim mode = id-nya)
  onEnd: null,   // (summary) → void : pertandingan selesai. summary = { mode, win, rank, total, kills, damage, surviveSec, diff, … }
                 // summary.mode: 'br' (battle royale) atau id mode arena (game/modes/); mode arena tanpa rank/total, dengan end = layar akhir
                 // (bidang tambahan boleh ditambah pembuatnya di main.js finish(); pemakai harus tahan bidang yang belum ada)
};
