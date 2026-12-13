"""Triage municipal street conflicts. No change to rates or the conflict ledger."""
import csv
import json
from pathlib import Path


def relation(a, b):
    if not a or not b:
        return 'source absente'
    if not a.get('c_voie_vp') or not b.get('c_voie_vp'):
        return 'voie inconnue'
    if a['c_voie_vp'] != b['c_voie_vp']:
        return 'voies différentes'
    if not a.get('n_sq_tv') or not b.get('n_sq_tv'):
        return 'tronçon inconnu'
    if a['n_sq_tv'] != b['n_sq_tv']:
        return 'tronçons différents'
    if not {a.get('parite'), b.get('parite')} <= {'Pair', 'Impair'}:
        return 'parité inconnue'
    return 'même côté' if a['parite']==b['parite'] else 'côtés opposés'


def export_sides(rows, source, out):
    index={}
    for r in json.loads(Path(source).read_text()):
        key=r.get('id')
        if key is None:
            if not r.get('id_old'):
                continue
            key='ancien:'+str(r['id_old'])
        key='paris-street:'+str(key)
        index[key]=r if key not in index else None
    with Path(out).open('x',encoding='utf-8',newline='') as stream:
        writer=csv.writer(stream,lineterminator='\n')
        writer.writerow(['id','voie','troncon','parite','voisins','priorite','comparaisons'])
        for row in rows:
            key=row['id']
            if row['status']!='conflict' or not key.startswith('paris-street:'):
                continue
            a=index.get(key) or {}
            pairs={k:relation(a,index.get(k)) if k.startswith('paris-street:') else 'autre référentiel'
                   for k in row['pairs']}
            labels=set(pairs.values())
            if not a:
                label='source absente'
            elif not labels:
                label='sans voisin retrouvé'
            elif 'même côté' in labels:
                label='même côté'
            elif len(labels)==1:
                label=next(iter(labels))
            else:
                label='situations multiples'
            writer.writerow([key,a.get('c_voie_vp'),a.get('n_sq_tv'),a.get('parite'),len(pairs),label,
                             ' | '.join(k+' = '+v for k,v in pairs.items())])
