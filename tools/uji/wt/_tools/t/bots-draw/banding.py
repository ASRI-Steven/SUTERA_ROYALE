#!/usr/bin/env python3
# Ringkas & bandingkan putaran ukur bots-draw.  banding.py <dir> <labelA,...> [<labelB,...>]
#   Satu daftar: tabel. Dua daftar (berpasangan, benih sama): tabel + rata-rata tiap sisi + sidik identitas per pasangan.
import json, sys, os
D = sys.argv[1]
def load(l):
    d = json.load(open(os.path.join(D, l + '.json')))
    b = os.path.join(D, l + '.beku.json')
    d['_beku'] = json.load(open(b)) if os.path.exists(b) else {}
    return d
def row(l, d):
    pf, b = d['perFrame'], d['_beku']
    return f"{l:28s} rata {d['drawRata']:.4f} med {d['drawMed']:.2f} p95 {d['drawP95']:.2f} | pose {pf['posed']:5.2f} [<25 {pf['posedB'][0]:5.2f} 25-60 {pf['posedB'][1]:5.2f} 60-150 {pf['posedB'][2]:4.2f}] luar<30 {pf['posedOff30']:5.2f} mayat {pf['posedCorpse']:4.2f} | hidup {d['live']:4.1f} ≥44 {d['live44']:.2f} | µs/pose {d['usPerPosed']:5.2f} | beku {b.get('msPerCall', 0):.4f} ({b.get('posedPerCall', 0)} pose, {b.get('usPerPosed', 0)} µs) | galat {d['errs']['logs'] + d['errs']['rafErr']}" + (f" | bedaMain {d['bedaMain']['lewat']}/{d['bedaMain']['tambah']}" if 'bedaMain' in d else '') + (f" | blok {min(d['blokDraw']):.3f}–{max(d['blokDraw']):.3f} frame {min(d['blokFrame']):.1f}–{max(d['blokFrame']):.1f}" if d.get('blokFrame') else '')
L1 = sys.argv[2].split(',')
L2 = sys.argv[3].split(',') if len(sys.argv) > 3 else None
A = [load(l) for l in L1]
for l, d in zip(L1, A): print(row(l, d))
mean = lambda xs: sum(xs) / len(xs)
def side(X, name):
    r = [d['drawRata'] for d in X]
    bk = [d['_beku'].get('msPerCall', 0) for d in X]
    po = [d['perFrame']['posed'] for d in X]
    print(f"  {name}: rata-rata drawRata {mean(r):.4f} (min {min(r):.4f} maks {max(r):.4f}) | beku {mean(bk):.4f} | pose/frame {mean(po):.2f}")
    return mean(r), mean(bk)
if L2:
    Bx = [load(l) for l in L2]
    for l, d in zip(L2, Bx): print(row(l, d))
    a = side(A, 'kiri'); b = side(Bx, 'kanan')
    print(f"  selisih kanan−kiri: drawRata {b[0] - a[0]:+.4f} ms ({(b[0] / a[0] - 1) * 100:+.1f} %), beku {b[1] - a[1]:+.4f} ms")
    for (la, da), (lb, db) in zip(zip(L1, A), zip(L2, Bx)):
        hb = da['hb'] == db['hb']; ph = da.get('posedHash') == db.get('posedHash'); hp = da['hpos'] == db['hpos']
        print(f"  {la} vs {lb}: tulang(600 frame) {'SAMA' if hb else 'BEDA'} | himpunan pose {'SAMA' if ph else 'BEDA'} ({da.get('posedSum')} vs {db.get('posedSum')}) | posisi agen {'SAMA' if hp else 'BEDA'} | drawRata {db['drawRata'] - da['drawRata']:+.4f}")
else:
    side(A, 'semua')
