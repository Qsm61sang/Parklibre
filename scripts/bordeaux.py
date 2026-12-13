"""Reviewed examples, never eligible for ranking or automatic renewal."""
from collections import Counter
import hashlib
import json
import math

SITES={'CUBPK15':'246','CUBPK85':'331','CUBPK103':'743','CUBPK14':'245','CUBPK06':'224'}


def attach(rows,inventory,grid):
    places=json.loads(inventory)
    rates=json.loads(grid)
    counts=Counter(p['ident_parking'] for p in rates)
    eligible=Counter(p['ident'] for p in places)
    by_id={r['id']:r for r in rows}
    for ref,gid in SITES.items():
        if counts[ref]!=1 or eligible[ref]!=1:
            raise ValueError('identifiant absent ou ambigu '+ref)
        p=next(x for x in places if x['ident']==ref)
        t=next(x for x in rates if x['ident_parking']==ref)
        if (str(p['gid'])!=gid or t['ident_equipement_public']!=int(gid)
                or p['insee']!=t['commune'] or p['nom']!=t['nom_du_parking']
                or t['type_de_tarif']!='PAYANT_TARIF_HORAIRE' or t['remarques']):
            raise ValueError('identité ou conditions modifiées '+ref)
        values=[t[f'exemple_tarif_horaire_{n}h'] for n in (1,2,3,4,24)]
        if (not all(type(v) in (float,int) and math.isfinite(v) and v>0 and round(v,2)==v for v in values)
                or values!=sorted(values)):
            raise ValueError('grille incohérente '+ref)
        row=by_id['bordeaux:'+gid]
        row.update(referenceRates=dict(zip(('60','120','180','240','1440'),values)),
                   referencePublished='2026-02-28',tariffExpiry='2026-12-31T23:00:00Z')
    return hashlib.sha256(grid).hexdigest()
