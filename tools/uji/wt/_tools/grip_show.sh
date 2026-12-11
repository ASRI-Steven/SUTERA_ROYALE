#!/bin/sh
# cetak ringkas hasil grip.js
python3 -c "
import json,sys;d=json.load(sys.stdin);print('worst',d['worst'])
for k,v in d['out'].items(): print(k, ' '.join(f'{p}:{v[p]}/{v[p+\"R\"]}' for p in ['siaga','bidik','jongkok','tiarap','duduk']))"
