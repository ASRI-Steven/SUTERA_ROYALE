#!/usr/bin/env python3
# Pasang opsi C (anggaran-bots-draw §2): RULES.poseOff di bots.js draw + nilai Ronda 3. Dijalankan sekali di .wt/bots-draw/web.
# Baris C sengaja tidak bersebelahan dengan baris B (16be375) supaya `git revert` B tetap bersih bila Steven menolak B.
import sys
W = sys.argv[1] if len(sys.argv) > 1 else '/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN/.wt/bots-draw/web'
p = W + '/game/bots.js'
s = open(p).read()
rep = [
    ("      drawN++;\n      crowd.begin(camera);\n",
     "      drawN++;\n      crowd.begin(camera);\n"
     "      const poseOff = RULES.poseOff ?? 1; // mode arena: yang di luar layar < 30 m (hanya bayangan) paling sering tiap poseOff frame\n"),
    ("        const posed = !b.posed || ((inF || d < 30) && b.deadT < 3 && (drawN + b.i) % every === 0);",
     "        const posed = !b.posed || ((inF || d < 30) && b.deadT < 3 && (drawN + b.i) % (inF ? every : Math.max(every, poseOff)) === 0);"),
]
for a, b in rep:
    assert s.count(a) == 1, a
    s = s.replace(a, b)
open(p, 'w').write(s)
p = W + '/game/modes/ronda.js'
s = open(p).read()
a = ("      return col.setDoor(D, true, null, now, b);\n"
     "    },\n"
     "  };\n")
b = ("      return col.setDoor(D, true, null, now, b);\n"
     "    },\n"
     "    poseOff: 3, // jatah pose bots.draw: Terjangkit di luar layar < 30 m (hanya bayangan) dipose tiap 3 frame\n"
     "  };\n")
assert s.count(a) == 1, a
s = s.replace(a, b)
open(p, 'w').write(s)
print('C terpasang')
