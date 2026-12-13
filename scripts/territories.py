"""Static municipal inventory candidates. Never writes to the published tree."""
import argparse
import csv
import gzip
import hashlib
import io
import json
import re
import sys
import zipfile
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree
from municipal import extract
import bordeaux
from rochelle import attach_rates

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / 'scripts/regions.json').read_text())
LEGACY = {'rennes', 'toulouse'}


def decode(data):
    if data.startswith(b'\x1f\x8b'):
        with gzip.GzipFile(fileobj=io.BytesIO(data)) as f:
            data = f.read(16_000_001)
    if len(data) > 16_000_000:
        raise ValueError('volume anormal')
    return data


def metadata(city, raw):
    if city == 'havre':
        xml = ElementTree.fromstring(raw)
        return xml.findtext('licence'), xml.findtext('dateMaj')
    doc = json.loads(raw)
    if 'metas' in doc:
        d = doc['metas']['default']
        return d['license'], d['modified']
    if doc.get('archived') or doc.get('deleted'):
        raise ValueError('source retirée')
    return doc['license'], doc['last_update']


def get(url):
    with urlopen(Request(url, headers={'User-Agent':'ParkLibre/0.8 static audit'}), timeout=35) as f:
        if not f.url.startswith('https:'):
            raise ValueError('redirection hors HTTPS')
        return decode(f.read(16_000_001))


def features(city, data):
    if city=='nice':
        yield from csv.DictReader(io.StringIO(data.decode('utf-8-sig')),delimiter=';')
    elif city=='armor':
        yield from csv.DictReader(io.StringIO(data.decode('utf-8').lstrip('\ufeff')))
    elif city=='bayonne':
        for f in json.loads(data)['features']:
            if f['geometry']['type']!='Point':
                raise ValueError('géométrie inattendue')
            lon,lat=f['geometry']['coordinates']
            yield dict(f['properties'],geo_point_2d=dict(lat=lat,lon=lon))
    elif city in ('cannes','loiret'):
        from collections import Counter
        entries=json.loads(data)
        def coords(r):
            return tuple(r['geo_point_2d'][k] for k in ('lat','lon'))
        counts=Counter(map(coords,entries))
        yield from (r for r in entries if counts[coords(r)]==1)
    elif city == 'annecy':
        yield from csv.DictReader(io.StringIO(data.decode('utf-8-sig')),delimiter=';')
    elif city == 'soissons':
        for feature in json.loads(data)['features']:
            geo,props=feature['geometry'],feature['properties']
            if geo['type']!='Point' or geo['coordinates']!=[props['longitude'],props['latitude']]:
                raise ValueError('point incohérent')
            yield props
    elif city == 'antibes':
        from openpyxl import load_workbook
        workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        try:
            rows = iter(workbook.active.values)
            names = next(rows)
            for values in rows:
                if any(values):
                    yield dict(zip(names,values))
        finally:
            workbook.close()
    elif city in ('montpellier','mont','brieuc','rochelle','loircher'):
        yield from csv.DictReader(io.StringIO(data.decode('utf-8-sig')))
    elif city == 'havre':
        from pyproj import Transformer
        from shapely.geometry import shape
        transform = Transformer.from_crs(3950, 4326, always_xy=True)
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            with archive.open('OD.STATIONNEMENT_PARC.json') as f:
                doc = json.loads(decode(f.read(16_000_001)))
        if doc['crs']['properties']['name'] != 'EPSG:3950':
            raise ValueError('projection inconnue')
        for feature in doc['features']:
            point = shape(feature['geometry']).representative_point()
            lon, lat = transform.transform(point.x, point.y)
            yield dict(feature['properties'], geo_point_2d=dict(lat=lat, lon=lon))
    else:
        doc = json.loads(data)
        if isinstance(doc, list):
            yield from doc
        else:
            if doc.get('numberMatched', len(doc['features'])) != len(doc['features']):
                raise ValueError('export incomplet')
            for feature in doc['features']:
                yield feature['properties']


def integer(value):
    return int(value) if re.fullmatch(r'[0-9]+', str(value)) else None


def normalize(city, data, resource_date=None):
    cfg = CONFIG[city]
    south, west, north, east = cfg['box']
    rows = {}
    for p in features(city, data):
        point = p.get('geo_point_2d') or p.get('position') or {}
        cap, pmr = p.get('nb_places'), p.get('nb_pmr')
        key, name, kind = p.get('id'), p.get('nom'), 'parking'
        label = 'Parking'
        if city=='nice':
            # Six public addresses checked against Parkings d'Azur. No fees or capacities.
            names={'06088-P-001':'CORVESY','06088-P-002':'PALAIS MASSENA',
                   '06088-P-003':'VALOMBROSE','06088-P-004':'PROMENADE DES ARTS',
                   '06088-P-005':'MARSHALL','06088-P-006':'PALMEIRA'}
            if key not in names:
                continue
            if p['insee']!='06088' or p['type_usagers']!='tous' or name!=names[key]:
                raise ValueError('identité ou accès niçois modifié')
            point=dict(lat=p['Ylat'],lon=p['Xlong'])
            name='Nice · '+name
            cap=pmr=None
        elif city=='armor':
            if p['STATUT'].lower() not in ('départementale','communale','intercommunale','communale départementale'):
                continue
            geo=json.loads(p['geometry'])
            if (geo['type']!='Point' or not re.fullmatch(r'22[0-9]{3}',p['CODINSEE'])
                    or not integer(p['NOMBREPLAC']) or not p['COMMUNE'] or not p['LBAIRECOV']):
                raise ValueError('aire incohérente')
            lon,lat=geo['coordinates']
            point=dict(lat=lat,lon=lon)
            key,cap,pmr=p['IDAIRECOV'],p['NOMBREPLAC'],p['NBPLACEPMR']
            name='Covoiturage · '+p['COMMUNE']+' · '+p['LBAIRECOV']
            label='Aire de covoiturage · accès à vérifier'
        elif city == 'antibes':
            if (str(p['insee']).strip(),p['type_usagers'],p['gratuit']) != ('06004','tous','oui'):
                continue
            point = dict(lat=p['Ylat'],lon=p['Xlong'])
            key = hashlib.sha256((name+'|'+p['adresse']).encode()).hexdigest()[:20]
        elif city in ('loiret','tours','bayonne','cannes'):
            kind='street'
            label='Stationnement réservé PMR'
            if city=='loiret':
                if (p['type_sta']!='Réservé PMR' or p['date_deb'] or p['date_fin'] or
                        not p['adresse'] or not p['commune'] or
                        re.search(r'priv[ée]|travaux|interdit|supprim|temporaire|fermé',p['precis_loc'] or '',re.I)):
                    continue
                key=hashlib.sha256(f"{p['code_commune']}|{point['lat']}|{point['lon']}".encode()).hexdigest()[:20]
                road=p['adresse'].strip()+' · '+p['commune']
            elif city=='tours':
                if ((p['norme_largeur'] or '').lower()!='oui' or p['observation'] or
                        re.search(r'priv[ée]|travaux|interdit|supprim|temporaire|fermé',p['localisation'] or '',re.I) or
                        not p['commune'] or not p['nom_rue'] or not integer(p['nbre_place'])):
                    continue
                key=hashlib.sha256(f"{p['codcomm']}|{point['lat']}|{point['lon']}".encode()).hexdigest()[:20]
                pmr=p['nbre_place']
                road=p['nom_rue']+' · '+p['commune']
            elif city=='cannes':
                if p['categorie']!='SURFACE' or p['observations'] or not integer(p['nombre']) or not p['nom_voie']:
                    continue
                key,pmr=p['objectid'],p['nombre']
                road=' · '.join(filter(None,[p['nom_voie'],p['position']]))
            else:
                if (p['situation']!='en voirie' or p['gestionnaire']!='commune' or p['comm'] or
                    p['signalPMR']!=1 or p['marquageSol']!=1 or not p['adr_rue'] or
                    p['signalPMRConforme']==0 or p['marquageSolConforme']==0):
                    continue
                key=p['idStationnement']
                road=p['adr_rue']
            name='Réservé PMR · '+road
        elif city == 'brieuc':
            if p['Signal_Ver'] != 'Conforme-Bon':
                continue
            geo = json.loads(p['geometry'])
            if geo['type']!='Point':
                raise ValueError('géométrie inattendue')
            lon,lat = geo['coordinates']
            point = dict(lat=lat,lon=lon)
            key,kind = p['OBJECTID'],'street'
            name = 'Réservé PMR · '+(p['Adress'] or 'Saint-Brieuc')
        elif city == 'soissons':
            if p['commune']!='SOISSONS' or p['code_postal']!='02200':
                raise ValueError('commune inattendue')
            point=dict(lat=p['latitude'],lon=p['longitude'])
            name=p['nom_parking'].strip()
            address=p['adresse'].strip()
            key=hashlib.sha256((name+'|'+address).encode()).hexdigest()[:20]
            if address.casefold()!=name.casefold():
                name+=' · '+address
            label='Parking · accès à vérifier'
        elif city == 'orleans':
            if p['type_usagers']!='tous' or re.search(r'dépose[ -]minute',name,re.I) or p['info']:
                continue
            point=dict(lat=p['ylat'],lon=p['xlong'])
            if not re.fullmatch('45[0-9]{3}',p['insee']) or not integer(cap):
                raise ValueError('commune ou capacité non conforme')
            label=p['type_parking']
            key=hashlib.sha256((p['insee']+'|'+name).encode()).hexdigest()[:20]
        elif city in ('herault','garonne','aude','loircher'):
            if (p['type'].casefold()!='aire de covoiturage' or p['ouvert']!=('oui' if city=='herault' else 'true')
                    or p.get('duree') or p.get('horaires') and city in ('garonne','herault')):
                continue
            if city in ('garonne','herault') and (p['date_maj']<'2025-01-01' or p['comm'] not in (None,'portique')
                    or not integer(p['nbre_pl']) or 'PROJET' in (p['ad_lieu'] or '').upper()):
                continue
            if city=='aude' and (p['statut']!='En service' or p['control_ac']!='false'):
                continue
            if city=='loircher' and p['comm']:
                continue
            if not p['insee'].startswith({'aude':'11','loircher':'41','herault':'34','garonne':'31'}[city]) or date.fromisoformat(p['date_maj'])>date.today():
                raise ValueError('commune ou date incohérente')
            key=p['id_lieu'] if city=='garonne' else p['id_local']
            label='Aire de covoiturage · accès à vérifier'
            if p.get('comm')=='portique':
                label+=' · portique, hauteur à vérifier'
            name='Covoiturage · '+p['com_lieu']+' · '+p['nom_lieu']
            point=dict(lat=p.get('ylat',p.get('Ylat')),lon=p.get('xlong',p.get('Xlong')))
            cap,pmr=p['nbre_pl'],p['nbre_pmr']
        elif city == 'marseille':
            if p['statut'] != 'Public':
                continue
            key, cap = p['objectid'], p['nb_place']
        elif city == 'bordeaux':
            key, cap, pmr = p['gid'], p['np_total'], p['np_pmr']
            if not cap or 'fourrière' in name.lower():
                continue
        elif city == 'lille':
            key, cap, label = p['libelle'], p['capacite'], 'Parc relais'
            point = dict(lat=p['latitude'], lon=p['longitude'])
        elif city == 'strasbourg':
            key, name = p['normalizedalias'], p['name']
        elif city == 'havre':
            key, name = p['OBJECTID'], p['NOM_PARC']
            cap, pmr = p['NB_PLACE_TOTAL'], p['NB_PLACE_GIGGIC']
            label = 'Parking · point intérieur, entrée à vérifier'
        elif city == 'caen':
            if (p['conforme'] or '').lower() != 'oui' or not integer(p['nombre']):
                continue
            point = dict(lat=p['latitude'], lon=p['longitude'])
            key, pmr, kind = p['fid'], p['nombre'], 'street'
            name = 'Réservé PMR · '+(p['adresse'] or p['commune'])
        else:
            if p['type_usagers'] != 'tous':
                continue
            if city=='rochelle':
                if key=='17300-P-011' or 'camping-car' in name.lower():
                    continue
                if integer(p['nb_pr']):
                    label='Parc relais · conditions de transport à vérifier'
            if city == 'montpellier' and p['domanialite'] != 'Public':
                continue
            if city == 'saintlouis' and 'Voitures' not in p['type_vehic']:
                continue
            point = dict(lat=p.get('ylat', p.get('Ylat')), lon=p.get('xlong', p.get('Xlong')))
        lat, lon = float(point['lat']), float(point['lon'])
        if not (south <= lat <= north and west <= lon <= east):
            raise ValueError(f'coordonnées {key}: {lat}, {lon}')
        if not key or not name or key in rows:
            raise ValueError(f'identité {key} {name}')
        row = dict(id=f'{city}:{key}', name=name.strip(), kind=kind, type=label,
                   coords=[lat,lon], source=cfg['label'], sourceUrl=cfg['link'])
        if city=='nice':
            row.update(insee=p['insee'])
        if city=='armor':
            row.update(insee=p['CODINSEE'],updated=resource_date)
        if city=='annecy' and (p['insee']!='74010' or not integer(cap)):
            raise ValueError('commune ou capacité non conforme')
        if city in ('annecy','soissons','loiret','tours','cannes','bayonne','rochelle'):
            row['updated']=resource_date
        if city in ('herault','garonne','aude','loircher'):
            row.update(updated=p['date_maj'],insee=p['insee'])
            height=p.get('limite_h')
            if height and re.fullmatch(r'[1-3]([.,][0-9]+)?',height):
                row['maxHeight']=height.replace(',','.')+' m'
        if city=='orleans':
            row['insee']=p['insee']
        if integer(cap):
            row['capacity'] = int(cap)
        if integer(pmr) is not None and (not integer(cap) or int(pmr) <= int(cap)):
            row.update(accessibleSpaces=int(pmr), pmr=int(pmr)>0)
        if city in ('caen','brieuc','loiret','tours','cannes','bayonne') or (city=='mont' and integer(cap) and integer(pmr)==integer(cap)):
            row.update(pmrOnly=True, restricted=True, pmr=True)
        if city=='mont':
            row['name']='Mont-Saint-Michel · '+name
            if p['info']=='Ouvert 24h/24 et 7j/7':
                row['hours']='24/7'
            if integer(p['hauteur_max']):
                row['maxHeight']=p['hauteur_max']+' cm'
        if city=='antibes':
            updated=datetime.fromisoformat(resource_date)
            row.update(fee='free',confirmedFree=True,updated=resource_date,
                       tariffExpiry=(updated+timedelta(days=180)).isoformat())
        if city in ('angers','rouen') and resource_date and not p.get('info') and str(p['gratuit']) in ('FAUX','0'):
            amounts={}
            for hours in (1,2,3,4,24):
                amount=p[f'tarif_{hours}h']
                if amount is None or amount==0:
                    continue
                if type(amount) not in (int,float) or not 0<amount<float('inf'):
                    raise ValueError(f'montant invalide {key}')
                amounts[str(hours*60)]=amount
            if amounts:
                cutoff=date.fromisoformat(resource_date[:10])+timedelta(days=365)
                row.update(referenceRates=amounts,referencePublished=resource_date[:10],
                           tariffExpiry=cutoff.isoformat()+'T00:00:00Z')
        rows[key] = row
    if not rows:
        raise ValueError('inventaire vide')
    return list(sorted(rows.values(),key=lambda x:x['id']))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--inputs',type=Path)
    parser.add_argument('--refresh',action='store_true')
    args=parser.parse_args()
    args.out.mkdir(exist_ok=False,parents=True)
    legacy=json.loads((ROOT/'data/municipal.json').read_text())
    errors=[]
    for city,cfg in CONFIG.items():
        path=ROOT/'data/regions'/(city+'.json')
        old=legacy[city] if city in LEGACY else json.loads(path.read_text()) if path.exists() else {}
        new=old
        try:
            meta=decode((args.inputs/(city+'.meta')).read_bytes()) if args.inputs else get(cfg['meta'])
            license_name, modified=metadata(city,meta)
            if license_name!=cfg['license']:
                raise ValueError('licence modifiée')
            age=(date.today()-date.fromisoformat(modified[:10])).days
            if age < -1 or (old.get('modified') and modified<old['modified']):
                raise ValueError('date incohérente')
            if age>365:
                print(city,'métadonnées anciennes',modified[:10],file=sys.stderr)
            resource_date=modified if city in ("angers","rouen") else None
            if city in ('nice','armor','herault','garonne','aude','loircher','antibes','mont','brieuc','annecy','soissons','loiret','tours','cannes','bayonne','rochelle'):
                resources=json.loads(meta)['resources']
                match=next((r for r in resources if r['url']==cfg['url']),None)
                if not match:
                    raise ValueError('ressource remplacée, revue requise')
                resource_date=match['last_modified']
                if city in ('nice','armor','annecy','soissons','loiret','tours','cannes','bayonne','rochelle') and date.fromisoformat(resource_date[:10])>date.today():
                    raise ValueError('ressource future')
                if city=='antibes' and resource_date[:10]!='2026-07-30':
                    raise ValueError('nouvelle édition, vérifier attribution et conditions')
            if city=='rochelle':
                grid=cfg['grid']
                grid_meta=decode((args.inputs/'rochelle-rates.meta').read_bytes()) if args.inputs else get(grid['meta'])
                grid_license,grid_modified=metadata(city,grid_meta)
                dates=[r['last_modified'] for r in json.loads(grid_meta)['resources'] if r['url']==grid['url']]
                if grid_license!=grid['license'] or dates!=[resource_date] or grid_modified!=modified:
                    raise ValueError('grille et inventaire non synchronisés ou licence modifiée')
            if city=='bordeaux':
                examples=cfg['examples']
                raw_meta=decode((args.inputs/'bordeaux-tarifs.meta').read_bytes()) if args.inputs else get(examples['meta'])
                licence,version=metadata(city,raw_meta)
                if licence!=examples['license'] or version!='2026-02-28T14:35:25+00:00':
                    raise ValueError('licence ou grille de Bordeaux à revoir')
            # Metadata for some catalogues does not change with their exports.
            if args.refresh or args.inputs or old.get('modified')!=modified:
                if city=='antibes' and old and old['rows'][0]['updated']!=resource_date:
                    raise ValueError('date de ressource modifiée, nouvelle validation nécessaire')
                filename=city+('.geojson' if city in LEGACY else '.raw')
                binary=decode((args.inputs/filename).read_bytes()) if args.inputs else get(cfg['url'])
                if city in LEGACY:
                    (args.out/filename).write_bytes(binary)
                    result=extract(city,args.out)
                    (args.out/filename).unlink()
                else:
                    result=dict(url=cfg['url'],sha256=hashlib.sha256(binary).hexdigest(),rows=normalize(city,binary,resource_date))
                if city=='bordeaux':
                    grid=(decode((args.inputs/'bordeaux-tarifs.raw').read_bytes()) if args.inputs
                          else get(examples['url']))
                    result['gridSha256']=bordeaux.attach(result['rows'],binary,grid)
                    result['gridUrl']=examples['url']
                    if old.get('gridSha256') and result['gridSha256']!=old['gridSha256']:
                        raise ValueError('nouvelle grille de Bordeaux à contrôler')
                if city=='nice' and (len(result['rows'])!=6 or old and result['rows']!=old['rows']):
                    raise ValueError('nouvelle vérification des sites niçois requise')
                if city=='rochelle':
                    rates=decode((args.inputs/'rochelle-rates.raw').read_bytes()) if args.inputs else get(grid['url'])
                    result['gridSha256']=attach_rates(result['rows'],binary,rates,resource_date)
                    result['gridUrl']=grid['url']
                    if old and (result['gridSha256']!=old['gridSha256'] or result['sha256']!=old['sha256']):
                        raise ValueError('inventaire ou grille modifié, vérifier les conditions avant intégration')
                if len(result['rows'])<len(old.get('rows',[]))*.8:
                    raise ValueError('baisse supérieure à 20 %')
                if old and city=='antibes' and result['rows']!=old['rows']:
                    raise ValueError('liste de gratuités modifiée, nouvelle validation nécessaire')
                if city in ('angers','rouen','rochelle'):
                    previous={r['id']:r for r in old.get('rows',[])}
                    for row in result['rows']:
                        prior=previous.pop(row['id'],{})
                        if prior.get('referenceRates')!=row.get('referenceRates'):
                            print('::warning::',row['id'],prior.get('referenceRates'),'→',row.get('referenceRates'))
                        elif row.get('referenceRates'):
                            for field in ('referencePublished','tariffExpiry'):
                                row[field]=prior[field]
                    if any(r.get('referenceRates') for r in previous.values()):
                        raise ValueError('disparition de fiches avec montants')
                new=dict(result,modified=modified,license=license_name)
            print(city,len(new['rows']), 'identique' if old==new else 'candidat')
        except Exception as error:
            errors.append(city)
            print(f'::warning::{city} — copie précédente conservée ({error})',file=sys.stderr)
        if city in LEGACY:
            legacy[city]=new
        elif new:
            (args.out/path.name).write_text(json.dumps(new,ensure_ascii=False,indent=1)+'\n')
    (args.out/'municipal.json').write_text(json.dumps(legacy,ensure_ascii=False,indent=2)+'\n')
    if errors:
        sys.exit(1)


if __name__=='__main__':
    main()
