#!/usr/bin/env python3
# Klasifikasi putaran Ronda "cepat"/"lambat" (µs per bot dipose > 11 = lambat) per build, dan rata-rata per kelas.
#   mode-lambat.py <dir>   (label <irisan>-<dasar|cabang>-ronda-s<N>.json; irisan c/d = kode akhir A+B+C)
import json, glob, os, re, sys
D = sys.argv[1]
rows = []
for f in sorted(glob.glob(os.path.join(D, '*-ronda-s*.json'))):
    l = os.path.basename(f)[:-5]
    if l.endswith(('.beku', '.mulai')): continue
    m = re.match(r'(\w+?)-(dasar|cabang)-ronda-s(\d+)$', l)
    if not m: continue
    d = json.load(open(f))
    rows.append((m.group(1), m.group(2), int(m.group(3)), d['drawRata'], d['usPerPosed'], d['perFrame']['posed']))
def build(irisan, b):
    if b == 'dasar': return 'main'
    return {'a': 'A', 'b': 'A+B', 'c': 'A+B+C', 'd': 'A+B+C', 'e': 'A+C (tanpa B)'}.get(irisan, irisan)
groups = {}
for r in rows: groups.setdefault(build(r[0], r[1]), []).append(r)
for g, rs in groups.items():
    fast = [r for r in rs if r[4] <= 11]; slow = [r for r in rs if r[4] > 11]
    mean = lambda xs: sum(xs) / len(xs) if xs else float('nan')
    print(f"{g:14s} n {len(rs):2d} | semua rata {mean([r[3] for r in rs]):.3f} | cepat {len(fast)} rata {mean([r[3] for r in fast]):.3f} (µs {mean([r[4] for r in fast]):.2f}) | lambat {len(slow)} rata {mean([r[3] for r in slow]):.3f} (µs {mean([r[4] for r in slow]):.2f}) | pose/frame {mean([r[5] for r in rs]):.1f}")
