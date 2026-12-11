# Selesaikan konflik `?v=` di import map web/royale.html: gabungan kedua sisi, versi tertinggi per kunci.
import re, sys
p = sys.argv[1]; s = open(p).read()
key = lambda l: (re.search(r'"([^"]+)"\s*:', l) or re.search(r'(?:href|src)="([^"?]+)', l) or [None, l.strip()])[1]
js = lambda l: re.search(r'"([^"]+)"\s*:', l) is not None  # baris importmap (JSON) butuh koma; <link>/<script> tidak
ver = lambda l: int((re.search(r'\?v=(\d+)', l) or [0, '0'])[1])
def pick(m):
    a = [l for l in m.group(1).splitlines() if l.strip()]; b = [l for l in m.group(2).splitlines() if l.strip()]
    out = []; seen = {}
    for l in a: seen[key(l)] = len(out); out.append(l)
    for l in b:
        k = key(l)
        if k in seen:
            if ver(l) > ver(out[seen[k]]): out[seen[k]] = l
        else: seen[k] = len(out); out.append(l)
    out = [l if (not js(l) or l.rstrip().endswith(',')) else l.rstrip() + ',' for l in out]
    return '\n'.join(out) + '\n'
s2, n = re.subn(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n', pick, s, flags=re.S)
s2 = re.sub(r',(\s*\n\s*\})', r'\1', s2)  # koma buntut sebelum kurung tutup objek
open(p, 'w').write(s2); print('blok diselesaikan:', n)
