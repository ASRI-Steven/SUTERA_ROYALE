// Efek kill pemain: tiap kill / lumpuhkan oleh pemain → denting bertingkat sesuai hitungan kill beruntun (1 → 5+,
// game/audio.js killSting) bertema skin senjata yang dipakai (game/skins.js gunTheme), animasi kill di senjata lama
// (weapons.js killPulse) untuk skin beranimasi tanpa efek berbentuk, dan efek berbentuk Skin v2 (game/fxlib.js: kipas di
// senjata + finisher di korban, hanya kill dengan senjata api). Spanduk HUD dihapus 24 Nov; kolam partikel Points lama
// (dimatikan sejak 18 Nov) dihapus di Skin v2 M2s.
// main.js: createKillFx({ scene, hud, sfx }) → { kill(korban, kepala, senjata), knock(korban, kepala), update(dt), preview(pos, n, id) }.
import { gunTheme, bundleComplete } from './skins.js';
import * as audio from './audio.js';
import { killPulse } from './weapons.js';

const STREAK_S = 12; // jeda maks antar-kill supaya masih dihitung beruntun (dtk permainan)

export function createKillFx({ sfx = null } = {}) {
  let clock = 0, streak = 0, last = -1e9, sting = null;
  function play(n, knock, th) { // satu denting per kejadian (kill berantai dalam satu frame = satu denting dengan hitungan terakhir)
    if (sting && sting.due !== Infinity && clock - sting.at < 0.06) { sting.n = Math.max(sting.n, n); sting.knock = sting.knock && knock; return; }
    sting = { n, knock, voice: th.voice, at: clock, due: clock + 0.03 };
  }
  return {
    // pemain menyingkirkan korban (main.js kill()); head = tembakan kepala
    // w = senjata yang dipakai (main.js kill()); efek berbentuk (kipas di senjata + finisher) hanya untuk kill dengan senjata api
    kill(victim, head, w) {
      if (!victim || !victim.pos) return;
      streak = clock - last <= STREAK_S ? streak + 1 : 1;
      last = clock;
      const th = gunTheme();
      play(streak, false, th); // denting bertema skin
      if (th.killAnim) killPulse(streak, false); // senjata beranimasi (skin epik/legendaris), pengganti spanduk
      if (sfx && th.fx) { const d = sfx.kill(victim, streak, head, !!(w && w.inst), bundleComplete()); if (d !== undefined) audio.finisher(th.fx.id, streak, d); } // Skin v2: kipas di senjata + finisher di korban (set lengkap: finisher +1 tingkat)
    },
    // pemain melumpuhkan korban (main.js knock()): denting ringan, hitungan beruntun tidak naik
    knock(victim, head) {
      if (!victim || !victim.pos) return;
      const th = gunTheme(), n = clock - last <= STREAK_S ? Math.max(1, streak) : 1;
      play(n, true, th);
      if (th.killAnim) killPulse(n, true);
      if (sfx && th.fx) sfx.knock(victim);
    },
    // pratinjau: denting kill bertema skin `id`, hitungan n (+ animasi kill di senjata etalase). p tidak dipakai lagi.
    preview(p, n = 1, id) { const th = gunTheme(id); audio.killSting(n, th.voice, false); if (th.killAnim) killPulse(n, false); },
    update(dt) {
      clock += dt;
      if (sting && clock >= sting.due) { audio.killSting(sting.n, sting.voice, sting.knock); sting.due = Infinity; }
    },
    get active() { return 0; }, // kolam partikel lama sudah dihapus (dulu = jumlah partikel hidup)
  };
}
