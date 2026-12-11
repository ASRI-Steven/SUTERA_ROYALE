# Ambil laporan akhir sebuah subagen dari transkrip JSONL → berkas .md (tanpa mencetak isinya).
# Laporan = input.message pada tool_use SubagentHandback terakhir; cadangan: teks asisten terakhir.
import json, sys
src, dst = sys.argv[1], sys.argv[2]
hand = None; text = None
with open(src, encoding='utf-8') as f:
    for line in f:
        try:
            o = json.loads(line)
        except Exception:
            continue
        m = o.get('message') if isinstance(o, dict) else None
        if not isinstance(m, dict) or m.get('role') != 'assistant':
            continue
        c = m.get('content')
        if isinstance(c, str):
            if c.strip(): text = c
            continue
        for b in c or []:
            if not isinstance(b, dict): continue
            if b.get('type') == 'text' and b.get('text', '').strip(): text = b['text']
            if b.get('type') == 'tool_use' and b.get('name') == 'SubagentHandback':
                msg = (b.get('input') or {}).get('message')
                if isinstance(msg, str) and msg.strip(): hand = msg
out = hand or text
if not out:
    print('TIDAK ADA LAPORAN'); sys.exit(1)
open(dst, 'w', encoding='utf-8').write(out)
print('ok', 'handback' if hand else 'teks', len(out), 'karakter;', out[:80].replace('\n', ' '), '…')
