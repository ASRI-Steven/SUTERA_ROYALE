#!/bin/bash
# salin_lulus.sh <id…> — Kostum M3b-2 lanjutan: salin folder kostum yang LULUS dari pementasan (scratchpad/webuji) ke worktree .wt/kostum-m3b
# (+ CREDITS.md). Pratinjau Steven (8768) menyajikan worktree, jadi aset di sana hanya berganti saat bangun sudah lulus.
U=/private/tmp/claude-642194880/-Users-2403077-Documents-web/75db66c2-e797-4deb-8ca3-283787ca6830/scratchpad/webuji/game/assets/costumes
W=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/kostum-m3b/web/game/assets/costumes
for id in "$@"; do rsync -a --delete $U/$id/ $W/$id/ && echo "disalin $id"; done; cp $U/CREDITS.md $W/CREDITS.md
