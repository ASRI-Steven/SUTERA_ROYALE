// Varian uji "A+C tanpa B" (bahan keputusan Steven #2): aturan mode yang memasang pita B (pose1/pose2) diganti 60/60 =
// tanpa pita tiap 2 frame; poseOff (C) tetap. Dipasang setelah muat, sebelum laga dimulai (setRules dipanggil M.start).
const B = window.__G.bots;
if (!B.__tanpaB) { const set = B.setRules; B.setRules = (r) => set(r && r.pose1 != null ? { ...r, pose1: 60, pose2: 60 } : r); B.__tanpaB = true; }
return 'ok';
