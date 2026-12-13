"""Small, read-only catalogue checks for V0.8 pushes. Never publish from a response."""
import json
import os
from pathlib import Path
from urllib.request import urlopen
from period import tariff_year

ROOT=Path(__file__).resolve().parents[1]
BORDEAUX='https://datahub.bordeaux-metropole.fr/api/explore/v2.1/catalog/datasets?where=search%28%22parkings%20tarifs%22%29&limit=100'


def fetch(url):
    with urlopen(url,timeout=12) as response:
        raw=response.read(2_000_001)
        if len(raw)>2_000_000 or not response.url.startswith('https:'):
            raise ValueError('réponse inattendue')
        return json.loads(raw)


def bordeaux(doc):
    records=doc['results']
    if not records or len(records)!=doc['total_count']:
        raise ValueError('catalogue incomplet')
    base='parkings-tarifs-2026-fevrier'
    current=[r['metas']['default'] for r in records if r['dataset_id']==base]
    if len(current)!=1 or current[0]['license']!='Licence Ouverte' or current[0]['modified']!='2026-02-28T14:35:25+00:00':
        return 'édition ou licence modifiée'
    if any('tarif' in r['dataset_id'] and r['dataset_id']!=base and
           (r['metas']['default']['modified']>current[0]['modified'] or '2027' in r['dataset_id'])
           for r in records):
        return 'nouvelle grille possible'


def check(get=fetch):
    licences=json.loads((ROOT/'scripts/licenses.json').read_text())
    source=json.loads((ROOT/'data/manifest.json').read_text())['sources']['nantes']
    def nantes():
        year=tariff_year(get(licences['nantes'][0]),get(source['url'].removesuffix('/exports/json')))
        if year!=source['tariffYear']:
            return 'changement de millésime'
        from datetime import date
        if year<date.today().year:
            return 'grille annuelle échue'
    def saemes():
        doc=get(licences['saemes'][0])
        if (doc.get('archived') or doc.get('deleted') or doc['license']!=licences['saemes'][1]
                or doc['last_update']!='2026-06-23T09:28:06+00:00'):
            return 'édition ou licence modifiée'
    for name,run in [('Bordeaux',lambda:bordeaux(get(BORDEAUX))),('Naolib',nantes),('Saemes',saemes)]:
        try:
            yield name,run()
        except Exception as exc:
            yield name,'contrôle impossible ('+type(exc).__name__+')'


if __name__=='__main__':
    lines=['## Veille des catalogues tarifaires','']
    for name,warning in check():
        print(('::warning::' if warning else '')+name+' · '+(warning or 'aucun changement détecté'))
        lines.append('- '+name+' · '+(warning or 'aucun changement détecté'))
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:
            f.write('\n'.join(lines)+'\n')
