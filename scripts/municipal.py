"""Generate reviewed local supplements. Usage: python scripts/municipal.py DIRECTORY > candidate.json"""
import hashlib
import json
from pathlib import Path
import sys

sources = {
    'rennes': ('Rennes Métropole', 'parkings-sur-le-territoire-de-rennes-metropole',
               'https://data.rennesmetropole.fr/api/explore/v2.1/catalog/datasets/parkings/exports/geojson',
               [47.85, -2.05, 48.4, -1.3]),
    'toulouse': ('Toulouse Métropole', 'parkings-relais-toulouse-metropole',
                 'https://data.toulouse-metropole.fr/api/explore/v2.1/catalog/datasets/parkings-relais/exports/geojson',
                 [43.35, 1.15, 43.85, 1.75])
}


def extract(city, folder):
    label, slug, url, (south, west, north, east) = sources[city]
    data = (folder / (city + '.geojson')).read_bytes()
    rows = {}
    for feature in json.loads(data)['features']:
        p = feature['properties']
        if city == 'rennes':
            if (p['etat'] != 'Existant' or p['domaine'] != 'Public intercommunal' or
                    p['type'] not in ('Parking sur dalle', 'Parking souterrain', 'Parking en ouvrage')):
                continue
            key, capacity, kind = p['id_parking'], p['nb_pl_total'], p['type']
            if p['usage'] == 'Parc relais':
                kind = p['usage']
        else:
            if (p['public'], p['type_usager'], p['fonction']) != ('T', 'tous', 'relais'):
                continue
            key, capacity, kind = p['id'], p['nb_places'], 'Parc relais'
        point = p['geo_point_2d']
        lat, lon = point['lat'], point['lon']
        if not (south <= lat <= north and west <= lon <= east):
            raise ValueError(f'Coordonnées incohérentes : {key}')
        if not key or key in rows or not p['nom'].strip() or type(capacity) is not int or capacity <= 0:
            raise ValueError(f'Fiche non validée : {key}')
        # No pricing, opening hours or occupancy fields are imported.
        rows[key] = dict(id=f'{city}:{key}', name=p['nom'].strip(), kind='parking', type=kind,
                         coords=[lat, lon], capacity=capacity, source=label,
                         sourceUrl='https://www.data.gouv.fr/datasets/' + slug)
        if city == 'toulouse' and type(p['nb_pmr']) is int and 0 <= p['nb_pmr'] <= capacity:
            rows[key].update(accessibleSpaces=p['nb_pmr'], pmr=p['nb_pmr'] > 0)
    if not rows:
        raise ValueError(f'Aucune fiche éligible : {city}')
    return dict(url=url, sha256=hashlib.sha256(data).hexdigest(),
                rows=[rows[key] for key in sorted(rows)])


if __name__ == '__main__':
    print(json.dumps({city: extract(city, Path(sys.argv[1])) for city in sources},
                     ensure_ascii=False, indent=2))
