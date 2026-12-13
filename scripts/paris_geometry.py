"""Measure separation of candidate Paris parking areas without inferring fees."""
import csv
import json
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform

META='https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/stationnement-sur-voie-publique-emprises'
URL=(META+'/exports/json?select=geo_shape,id,id_old,parite,n_sq_tv,c_voie_vp,regpri,regpar,mtlast_edit_date_field,datereleve'
     '&where=regpri%20IN%20(%22PAYANT%20MIXTE%22,%22PAYANT%20ROTATIF%22,%22GRATUIT%22)')
TARGET={'tronçons différents','voies différentes'}


def index(records, needed):
    result={}
    for r in records:
        key=r.get('id')
        if key is None:
            key='ancien:'+str(r.get('id_old'))
        key='paris-street:'+str(key)
        if key in needed:
            result[key]=r if key not in result else None
    return result


def compare(a,b):
    if a is None or b is None:
        return 'à contrôler',None
    if a.intersects(b):
        return ('contact' if a.touches(b) else 'chevauchement'),0
    return 'disjoint',a.distance(b)


def report(rows, points, raw, directory):
    with (directory/'voirie-paris.csv').open() as f:
        targets={r['id']:r['priorite'] for r in csv.DictReader(f) if r['priorite'] in TARGET}
    peers={r['id']:r['pairs'] for r in rows if r['id'] in targets}
    keys=set(targets).union(*peers.values())
    locations=index(json.loads(Path(points).read_text()),keys)
    polygons=index(json.loads(raw),keys)
    project=Transformer.from_crs(4326,2154,always_xy=True).transform
    areas={}
    for key in keys:
        a,b=locations.get(key),polygons.get(key)
        if not a or not b or any(a.get(k)!=b.get(k) for k in ('regpri','regpar','parite','c_voie_vp','n_sq_tv')):
            continue
        geom=shape(b['geo_shape']['geometry'])
        if geom.geom_type not in ('Polygon','MultiPolygon') or not geom.is_valid or geom.is_empty:
            continue
        west,south,east,north=geom.bounds
        if 2.1<west<east<2.6 and 48.7<south<north<49:
            areas[key]=transform(project,geom)
    with (directory/'distances-paris.csv').open('x',newline='') as f:
        writer=csv.writer(f,lineterminator='\n')
        writer.writerow(['id','motif','voisin','emprises','distance_m'])
        for key in sorted(targets):
            for other in peers[key]:
                label,dist=compare(areas.get(key),areas.get(other))
                writer.writerow([key,targets[key],other,label,'' if dist is None else f'{dist:.3f}'])
    if targets and not areas:
        raise ValueError('Aucune emprise vérifiable')
