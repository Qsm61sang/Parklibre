"""Download official exports and extract only relevant OSM objects from Geofabrik."""
import argparse
import concurrent.futures
import gzip
import json
from pathlib import Path
import re
import tempfile
import time
from urllib.request import Request, urlopen

from period import tariff_year
import osmium
from pyproj import Transformer

API = '/api/explore/v2.1/catalog/datasets/'
PARIS = 'https://opendata.paris.fr' + API
NANTES = 'https://data.nantesmetropole.fr' + API + '244400404_'
LYON = 'https://data.grandlyon.com/geoserver/'
EXPORT = '/exports/geojson'
STREET_QUERY = ('?select=id,id_old,parite,n_sq_tv,c_voie_vp,numvoie,locsta,regpri,regpar,typevoie,nomvoie,geo_point_2d,mtlast_edit_date_field,datereleve'
                '&where=regpri%20IN%20(%22PAYANT%20MIXTE%22,%22PAYANT%20ROTATIF%22,%22GRATUIT%22)')


def wfs(workspace, layer):
    return f'{LYON}{workspace}/ows?SERVICE=WFS&VERSION=2.0.0&request=GetFeature&typename={workspace}:{layer}&outputFormat=application/json&SRSNAME=EPSG:4326'


URLS = {
    'paris': PARIS + 'stationnement-en-ouvrage' + EXPORT,
    'paris-street': PARIS + 'stationnement-voie-publique-emplacements/exports/json' + STREET_QUERY,
    'lyon': wfs('metropole-de-lyon', 'pvo_patrimoine_voirie.pvoparking'),
    'lyon-lpa': wfs('lyon-parc-auto', 'lpa_mobilite.parking_lpa_2_0_0'),
    'lyon-access': wfs('lyon-parc-auto', 'lpa_mobilite.entree_parking'),
    'nantes': NANTES + 'parkings-publics-parcs-relais-nantes-metropole-tarification-horaire/exports/json',
    'nantes-parking': NANTES + 'parkings-publics-nantes' + EXPORT,
    'nantes-relay': NANTES + 'parcs-relais-nantes-metropole' + EXPORT,
}
NANTES_META = 'https://www.data.gouv.fr/api/1/datasets/tarifs-horaires-des-parkings-publics-et-parkings-relais-naolib-de-nantes-metropole/'
REGIONS = {'paris': 'ile-de-france', 'lyon': 'rhone-alpes', 'nantes': 'pays-de-la-loire'}
STREET = re.compile(r'^parking:(lane:)?(left|right|both)(:orientation)?$')
MAX_DOWNLOAD = 900_000_000


def download(url, target):
    request = Request(url, headers={'User-Agent': 'ParkLibre/0.8 open-data collector'})
    for attempt in range(3):
        try:
            with urlopen(request, timeout=90) as response, target.open('wb') as output:
                remaining = MAX_DOWNLOAD
                while chunk := response.read(1024 * 1024):
                    remaining -= len(chunk)
                    if remaining < 0:
                        raise ValueError(f'Export trop volumineux: {url}')
                    output.write(chunk)
                expected = response.headers.get('Content-Length')
                if expected and MAX_DOWNLOAD-remaining != int(expected):
                    raise OSError('Téléchargement incomplet')
            return
        except OSError as exc:
            if attempt == 2:
                raise
            delay = (getattr(exc, 'headers', None) or {}).get('Retry-After', '5')
            time.sleep(int(delay) if delay.isdigit() else 60)


def tags_for(obj):
    tags = obj.tags
    if tags.get('amenity') in {'parking', 'parking_entrance'}:
        return dict(tags)
    if tags.get('highway') and any(STREET.match(tag.k) for tag in tags):
        return dict(tags)
    return None


def extract(path, box):
    south, west, north, east = box
    relation_members = {}
    relations = {}
    member_boxes = {}
    items = []

    class Relations(osmium.SimpleHandler):
        def relation(self, relation):
            tags = tags_for(relation)
            if not tags:
                return
            members = [m.ref for m in relation.members if m.type == 'w' and m.role != 'inner']
            if members:
                relation_members[relation.id] = members
                relations[relation.id] = record(relation, 'relation', tags)
                member_boxes.update(dict.fromkeys(members))

    def record(obj, kind, tags):
        timestamp = obj.timestamp.isoformat() if obj.version else None
        return dict(type=kind, id=obj.id, tags=tags, timestamp=timestamp)

    def coordinates(geom):
        return [min(p[0] for p in geom), min(p[1] for p in geom),
                max(p[0] for p in geom), max(p[1] for p in geom)]

    def add(item, bounds, geometry=None):
        a, b, c, d = bounds
        if c < south or a > north or d < west or b > east:
            return
        item['bounds'] = bounds
        item['center'] = dict(lat=(a+c)/2, lon=(b+d)/2)
        if geometry:
            item['geometry'] = [dict(lat=p[0], lon=p[1]) for p in geometry]
        items.append(item)

    class Objects(osmium.SimpleHandler):
        def node(self, node):
            tags = tags_for(node)
            if tags and node.location.valid():
                add(record(node, 'node', tags), [node.lat, node.lon] * 2)

        def way(self, way):
            tags = tags_for(way)
            if not tags and way.id not in member_boxes:
                return
            geom = [(n.lat, n.lon) for n in way.nodes if n.location.valid()]
            if not geom:
                return
            bounds = coordinates(geom)
            if way.id in member_boxes:
                member_boxes[way.id] = bounds
            if tags:
                add(record(way, 'way', tags), bounds, geom if tags.get('highway') else None)

    with osmium.io.Reader(path, osmium.osm.RELATION) as reader:
        osmium.apply(reader, osmium.filter.TagFilter(('amenity', 'parking'), ('amenity', 'parking_entrance')), Relations())
    index = osmium.index.create_map('flex_mem')
    locations = osmium.NodeLocationsForWays(index)
    locations.ignore_errors()
    with osmium.io.Reader(path, osmium.osm.NODE | osmium.osm.WAY) as reader:
        osmium.apply(reader, locations, osmium.filter.KeyFilter('amenity', 'highway'), Objects())

    class Boundaries(osmium.SimpleHandler):
        def way(self, way):
            geom = [(n.lat, n.lon) for n in way.nodes if n.location.valid()]
            if geom:
                member_boxes[way.id] = coordinates(geom)

    missing = [ident for ident, bounds in member_boxes.items() if bounds is None]
    if missing:
        with osmium.io.Reader(path, osmium.osm.WAY) as reader:
            osmium.apply(reader, osmium.filter.IdFilter(missing), locations, Boundaries())
    for ident, members in relation_members.items():
        boxes = [member_boxes[m] for m in members if member_boxes[m]]
        if boxes:
            add(relations[ident], [min(b[0] for b in boxes), min(b[1] for b in boxes),
                                   max(b[2] for b in boxes), max(b[3] for b in boxes)])
    if not items:
        raise ValueError(f'Extrait OSM vide: {path}')
    with osmium.io.Reader(str(path)) as reader:
        timestamp = reader.header().get('osmosis_replication_timestamp')
    if not timestamp:
        raise ValueError(f'Horodatage Geofabrik manquant: {path}')
    return {'timestamp': timestamp, 'items': items}


REQUIRED_FIELDS = {
    'paris': ('id', 'nom', 'gratuit', 'type_usagers', 'tarif_1h'),
    'paris-street': ('id', 'regpri', 'regpar', 'geo_point_2d'),
    'lyon': ('idparking', 'nom', 'usage', 'reglementation'),
    'lyon-lpa': ('identifier', 'name', 'publicaccess', 'offer'),
    'lyon-access': ('identifier', 'parking_identifier', 'pedestrianaccess'),
    'nantes': ('nom_parking', '30min', '1h', 'nuit_1h'),
    'nantes-parking': ('idobj', 'nom_complet', 'capacite_voiture'),
    'nantes-relay': ('idobj', 'nom_complet', 'conditions_d_acces'),
}


def validate_export(source, records):
    minimum = {'paris-street': 10000, 'lyon': 500, 'paris': 60}.get(source, 10)
    if not isinstance(records, list) or len(records) < minimum:
        raise ValueError(f'Export incomplet: {source}')
    for record in records:
        if not isinstance(record, dict):
            raise ValueError(f'Enregistrement invalide: {source}')
        properties = record if source in {'nantes', 'paris-street'} else record.get('properties')
        if not isinstance(properties, dict) or any(key not in properties for key in REQUIRED_FIELDS[source]):
            raise ValueError(f'Schéma non reconnu: {source}')


def paris_access(records):
    projection = Transformer.from_crs(2154, 4326, always_xy=True)
    for feature in records:
        row = feature['properties']
        ids = row.get('id_entrees') or []
        addresses = row.get('adress_geo_entrees') or []
        xs = (row.get('point_x_entrees') or '').split(' | ')
        ys = (row.get('point_y_entrees') or '').split(' | ')
        row['parklibre_accesses'] = []
        for i, ident in enumerate(ids):
            access = {'id': ident, 'name': addresses[i] if i < len(addresses) else ident}
            if len(xs) == len(ys) == len(ids):
                try:
                    lon, lat = projection.transform(float(xs[i]), float(ys[i]))
                    if 48.7 < lat < 49 and 2.1 < lon < 2.6:
                        access['coords'] = [lat, lon]
                except ValueError:
                    pass
            row['parklibre_accesses'].append(access)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('output', type=Path)
    parser.add_argument('--inputs', type=Path, help='Exports locaux authentiques, pour reproduire une collecte')
    parser.add_argument('--national-meta', type=Path, help='Catalogue déjà contrôlé par monitor.py')
    parser.add_argument('--official-only', action='store_true')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    cities = json.loads(Path('scripts/cities.json').read_text())
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)

        def catalogue(name, url):
            path = (args.inputs or tmp) / name
            if not args.inputs and not path.exists():
                download(url, path)
            binary = path.read_bytes()
            return json.loads(gzip.decompress(binary) if binary.startswith(b'\x1f\x8b') else binary)

        producer = URLS['nantes'].removesuffix('/exports/json')
        national = json.loads(args.national_meta.read_bytes()) if args.national_meta else catalogue('nantes-meta.json', NANTES_META)
        year = tariff_year(national,
                           catalogue('nantes-local.meta', producer))

        def official(source):
            path = args.inputs / f'{source}.json' if args.inputs else tmp / source
            if not args.inputs:
                download(URLS[source], path)
            binary = path.read_bytes()
            data = json.loads(gzip.decompress(binary) if binary.startswith(b'\x1f\x8b') else binary)
            records = data if isinstance(data, list) else data.get('features')
            validate_export(source, records)
            if source == 'paris':
                paris_access(records)
            (args.output / f'{source}.json').write_text(json.dumps(records, ensure_ascii=False))
            return source, {'records': len(records), 'bytes': len(binary), 'url': URLS[source]}

        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
            metrics = dict(executor.map(official, URLS))

        metrics['nantes'].update(tariffYear=year,periodSource=NANTES_META,producerPeriodSource=producer)

        # One regional extract at a time bounds peak memory and disk usage.
        for city, region in ([] if args.official_only else REGIONS.items()):
            name = region + '-latest.osm.pbf'
            url = f'https://download.geofabrik.de/europe/france/{name}'
            path = args.inputs / (region + '.pbf') if args.inputs else tmp / name
            if not args.inputs:
                download(url, path)
            start = time.monotonic()
            result = extract(path, cities[city]['extract'])
            metrics[f'osm-{city}'] = dict(records=len(result['items']), bytes=path.stat().st_size,
                                         seconds=round(time.monotonic()-start, 2), url=url,
                                         timestamp=result['timestamp'])
            (args.output / f'osm-{city}.json').write_text(json.dumps(result))
            if not args.inputs:
                path.unlink()
        (args.output / 'metrics.json').write_text(json.dumps(metrics, ensure_ascii=False))


if __name__ == '__main__':
    main()
