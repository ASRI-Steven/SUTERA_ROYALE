#!/bin/zsh
# Audit pintu Pintu-2 di browser (dengan benda lingkungan dari envprops, beda dengan Node): pintu2_audit_web.sh <keluaran.json>
# Salinan pintu_audit_web.sh memakai audit-pintu2-core.js (T1x, T7, statistik fit). Butuh CDP_API, halaman dimuat + setup.js, fase menu.
T=${0:A:h}; F=$(mktemp -t pintu2audit).js
{ cat $T/audit-pintu2-core.js; echo 'const t0 = performance.now(); const { R, per } = auditDoors(window.__G.col, window.__G.homes); R.poligon = window.__G.col.polys.length; R.daunPoligon = window.__G.col.polys.filter((P) => P.leaf).length; R.msWeb = Math.round(performance.now() - t0); return { R, per };'; } > $F
$T/cdp run $F > $1; rm -f $F
