// Daftar mode permainan + pilihan tersimpan (localStorage royale.mode).
// Battle royale tetap hidup di main.js (objek BR di sana); entri 'br' di sini hanya untuk lobi. Mode lain ada di
// berkasnya sendiri dan dibuat lewat create(env) saat laga dimulai (env = API host dari main.js, lihat startArena).
// Entri: { id, label, tag, info(n) → { name, sub, start } | null, soon, create(env) } — n = jumlah anggota regu lobi.
import { DM, TIM } from './dm.js';
import GARDU from './gardu.js';
import RONDA from './ronda.js';

const BR = { id: 'br', label: 'Battle Royale', tag: '100 petarung · zona menyusut · regu sampai 4', soon: false, info: () => null, create: null };

export const MODES = { br: BR, dm: DM, tim: TIM, gardu: GARDU, ronda: RONDA };
export const MODE_ORDER = ['br', 'dm', 'tim', 'gardu', 'ronda'];

const KEY = 'royale.mode';
// pilihan tersimpan; tidak sah atau belum tersedia (soon) → 'br'
export function storedMode() {
  let id = null;
  try { id = localStorage.getItem(KEY); } catch (e) { /* abaikan */ }
  const m = id && Object.prototype.hasOwnProperty.call(MODES, id) ? MODES[id] : null;
  return m && !m.soon && (id === 'br' || m.create) ? id : 'br';
}
export function saveMode(id) {
  try { localStorage.setItem(KEY, id); } catch (e) { /* penyimpanan ditolak: abaikan */ }
}
