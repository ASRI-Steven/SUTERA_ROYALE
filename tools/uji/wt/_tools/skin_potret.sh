#!/bin/sh
# Pengemudi potret lembar tinjauan Skin v2 M3b (alat lokal, BUKAN bagian repo). Dibuat 27 Nov 2026.
#   CDP_API=9351 skin_potret.sh <folder keluaran> <berkas rencana>
# Rencana: satu langkah per baris.
#   nama|ekspresi JS      → eval ekspresi (boleh async; hasil dicetak), lalu `cdp shot <folder>/nama.jpg`
#   !|ekspresi JS         → eval saja (tanpa potret)
#   sel:nama|ekspresi JS  → ekspresi mengembalikan dataURL PNG → disimpan <folder>/nama.png
#   # …                   → komentar
T=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/_tools
OUT="$1"; PLAN="$2"
mkdir -p "$OUT"
while IFS= read -r line; do
  case "$line" in ''|'#'*) continue ;; esac
  name="${line%%|*}"; expr="${line#*|}"
  r=$("$T/cdp" eval "$expr" 2>&1)
  case "$name" in
    '!') echo "! $r" | head -c 300; echo ;;
    sel:*) n="${name#sel:}"; printf '%s' "$r" | sed 's/^data:image\/png;base64,//' | base64 -D > "$OUT/$n.png"; echo "sel $n" ;;
    *) "$T/cdp" shot "$OUT/$name.jpg" >/dev/null; echo "$name: $(echo "$r" | head -c 200)" ;;
  esac
done < "$PLAN"
