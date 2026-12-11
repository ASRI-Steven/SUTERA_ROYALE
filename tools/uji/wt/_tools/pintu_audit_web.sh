#!/bin/zsh
# Audit pintu di browser (dengan benda lingkungan dari envprops, beda dengan Node): pintu_audit_web.sh <keluaran.json>
# Butuh CDP_API, halaman sudah dimuat + setup.js. Fase menu (sebelum resetDoors pertandingan).
T=${0:A:h}; F=$(mktemp -t pintuaudit).js
{ cat $T/audit-pintu-core.js; echo 'const t0 = performance.now(); const { R, per } = auditDoors(window.__G.col, window.__G.homes); R.poligon = window.__G.col.polys.length; R.daunPoligon = window.__G.col.polys.filter((P) => P.leaf).length; R.msWeb = Math.round(performance.now() - t0); return { R, per };'; } > $F
$T/cdp run $F > $1; rm -f $F
