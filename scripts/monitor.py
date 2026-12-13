"""Drift report only. Published files are never replaced by network responses."""
import argparse
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from datetime import date, datetime
from zoneinfo import ZoneInfo
from period import renewal_due, deadlines
from paris_sides import export_sides
import paris_geometry
from territories import ROOT, get, decode, metadata

parser=argparse.ArgumentParser()
parser.add_argument('out',type=Path)
parser.add_argument('--inputs',type=Path,help='Répertoire des réponses brutes pour un contrôle reproductible')
parser.add_argument('--refresh',action='store_true')
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=False)
inputs=['--inputs',str(args.inputs)] if args.inputs else []
errors=[]
result=subprocess.run([sys.executable,'scripts/territories.py',str(args.out/'regions'),*inputs,
                       *(['--refresh'] if args.refresh else [])])
if result.returncode:
    errors.append('inventaires locaux')
# Stop before consuming an export when reuse conditions have changed.
for key,(url,expected) in json.loads((ROOT/'scripts/licenses.json').read_text()).items():
    raw=decode((args.inputs/(key+'.meta')).read_bytes()) if args.inputs else get(url)
    if key=='nantes':
        national=raw
    license_name,modified=metadata(key,raw)
    if license_name!=expected:
        sys.exit(f'{key}: licence modifiée, publication bloquée')
    age=(date.today()-date.fromisoformat(modified[:10])).days
    if age < -1:
        sys.exit(f'{key}: date de publication incohérente')
    if age>365:
        print(f'::warning::{key}: source ancienne ({modified[:10]})')
with TemporaryDirectory() as temp:
    root=Path(temp)
    cached=root/'nantes.meta'
    cached.write_bytes(national)
    result=subprocess.run([sys.executable,'scripts/collect.py',temp,'--official-only','--national-meta',str(cached),*inputs])
    if result.returncode:
        errors.append('collecte officielle indisponible, lot conservé')
    else:
        year=json.loads((root/'metrics.json').read_text())['nantes']['tariffYear']
        published=json.loads((ROOT/'data/manifest.json').read_text())['sources']['nantes']['tariffYear']
        today=datetime.now(ZoneInfo('Europe/Paris')).date()
        if renewal_due(year,published,today):
            print(f'::warning::Naolib : grille collectée {year}, lot publié {published}, contrôle requis')
        ids={'nodes':set(),'ways':set()}
        for ledger in (ROOT/'data').glob('*-conflicts.json'):
            for key in json.loads(ledger.read_text()):
                if key.startswith('osm:'):
                    _,kind,ident,*_=key.split(':')
                    if kind in ('way','street','node') and ident.isdigit():
                        ids['nodes' if kind=='node' else 'ways'].add(ident)
        for group,values in ids.items():
            try:
                if args.inputs:
                    items=json.loads((args.inputs/group).read_bytes())['elements']
                else:
                    items=[]
                    ordered=sorted(values)
                    for i in range(0,len(ordered),100):
                        url=f'https://api.openstreetmap.org/api/0.6/{group}.json?{group}='+','.join(ordered[i:i+100])
                        items.extend(json.loads(get(url))['elements'])
                (root/group).write_text(json.dumps({'elements':items}))
            except Exception as error:
                errors.append(f'{group}: {error}')
        try:
            blob=(args.inputs/'saemes').read_bytes() if args.inputs else get(
                'https://opendata.saemes.fr/api/explore/v2.1/catalog/datasets/donnees-saemes-pour-base-nationale-des-lieux-de-stationnement-data-gouv/exports/json')
            if not isinstance(json.loads(blob),list):
                raise ValueError('format inattendu')
            (root/'saemes').write_bytes(blob)
        except Exception as error:
            errors.append(f'Saemes: {error}')
        rows=json.loads(subprocess.check_output(['node','scripts/build-data.js',temp,'--review']))
        (args.out/'review.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1)+'\n')
        comparisons=(root/'saemes-review.json').read_text()
        (args.out/'saemes-review.json').write_text(comparisons)
        for pair in json.loads(comparisons):
            if pair['status']!='consistent':
                print('::warning::Saemes',pair['id'],pair['status'],pair['differences'])
        export_sides(rows,root/"paris-street.json",args.out/"voirie-paris.csv")
        try:
            meta=decode((args.inputs/'emprises.meta').read_bytes()) if args.inputs else get(paris_geometry.META)
            licence,modified=metadata('emprises',meta)
            age=(date.today()-date.fromisoformat(modified[:10])).days
            if licence!='Open Database License (ODbL)' or not -1<=age<=365:
                raise ValueError('licence ou date incohérente')
            raw=decode((args.inputs/'emprises.raw').read_bytes()) if args.inputs else get(paris_geometry.URL)
            paris_geometry.report(rows,root/'paris-street.json',raw,args.out)
        except Exception as error:
            errors.append(f'Emprises Paris: {error}')
        agenda=deadlines(rows)
        (args.out/'echeances.json').write_text(json.dumps(agenda,ensure_ascii=False,indent=1)+'\n')
        for day,cities in agenda.items():
            for city,items in cities.items():
                print('::warning::',day,city,len(items),'échéances dont',
                      sum(item['conflict'] for item in items),'conflits')
        for row in rows:
            if row['change'] or row.get('hoursChange') or not row['checked']:
                print('::warning::',row['id'],row['decision'])
        print('Fiches à surveiller',len(rows))
if errors:
    for error in errors:
        print('::warning::',error)
    sys.exit(1)
