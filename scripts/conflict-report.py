"""Export the reviewed conflict ledger without copying full source records."""
import csv
import json
from pathlib import Path
import sys

source, target = map(Path, sys.argv[1:])
rows = [r for r in json.loads(source.read_text()) if r['status']=='conflict']
expected = {(p.name.split('-')[0], key) for p in Path('data').glob('*-conflicts.json')
            for key in json.loads(p.read_text())}
manifest=json.loads(Path('data/manifest.json').read_text())
active=set()
for city,region in manifest['cities'].items():
    for h in set(region['tiles'].values()):
        for item in json.loads(Path('data/tiles',h+'.json').read_text()):
            if item.get('tariffState')=='conflict':
                active.add((city,item['id']))
if not active<=expected or len(rows)!=len(active) or {(r['city'],r['id']) for r in rows}!=active:
    raise ValueError('Registre incomplet ou dupliqué')
for city,key in sorted(expected-active):
    print(city,key,'absent des conflits actifs')
fields = ['city','id','checked','statusPublished','sourceDate','expiry','nearestPeer',
          'distanceMetres','pairs','outsideLedger','reviewAction']
with target.open('x', newline='', encoding='utf-8') as f:
    writer=csv.DictWriter(f, fieldnames=fields, lineterminator='\n')
    writer.writeheader()
    for row in rows:
        writer.writerow({k:'|'.join(row[k]) if isinstance(row[k],list) else row[k] for k in fields})
