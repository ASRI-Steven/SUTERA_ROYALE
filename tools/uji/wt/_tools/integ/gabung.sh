#!/bin/zsh
# gabung.sh <commit> <cap> <judul pesan>  — gabung ke main lokal, selesaikan konflik ?v= royale.html, cap versi, cek sintaks, commit, uji asap.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; S=${0:A:h}; cd $R || exit 1
[ "$(git rev-parse --abbrev-ref HEAD)" = main ] || { echo "BUKAN di main"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "main tidak bersih:"; git status -sb | head; exit 1; }
MSG="$3

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git merge --no-ff --no-commit $1 2>&1 | grep -v '^Auto-merging' | tail -3
KONF=$(git diff --name-only --diff-filter=U)
for f in ${(f)KONF}; do
  if [ "$f" = web/royale.html ]; then python3 -I $S/versi.py web/royale.html; else echo "KONFLIK BUKAN ROYALE: $f"; fi
done
if [ -n "$(git diff --name-only --diff-filter=U | grep -v '^web/royale.html$')" ]; then echo "BERHENTI: selesaikan konflik manual (merge masih terbuka)"; exit 2; fi
$S/cap.sh $2 || exit 3
git add web/royale.html
GAGAL=0
for f in $(git diff --cached --name-only --diff-filter=AM | grep '\.js$'); do cp "$f" /tmp/_chk.mjs && node --check /tmp/_chk.mjs >/dev/null 2>&1 || { echo "SINTAKS GAGAL $f"; GAGAL=1; }; done
[ $GAGAL = 1 ] && { echo "BERHENTI: sintaks (merge masih terbuka)"; exit 4; }
git commit -q -m "$MSG" && git log --oneline -1
$S/asap.sh
