#!/bin/zsh
# Cap ulang semua ?v= di import map royale.html dengan satu cap integrasi (argumen 1), lalu cek JSON.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN
python3 -I - "$1" <<'PY'
import re, json, sys
p='/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/web/royale.html'; s=open(p).read()
m=re.search(r'(<script type="importmap">)(.*?)(</script>)', s, re.S)
body, n = re.subn(r'\?v=[0-9A-Za-z_-]+', '?v='+sys.argv[1], m.group(2))
json.loads(body)
s=s[:m.start(2)]+body+s[m.end(2):]
s, k = re.subn(r'(<link rel="stylesheet" href="[^"?]+)\?v=[0-9A-Za-z_-]+', r'\g<1>?v='+sys.argv[1], s)
open(p,'w').write(s); print('cap', sys.argv[1], 'pada', n, 'modul +', k, 'css; importmap sah')
PY
