"""Offline regression checks on real published rows and a deliberately failed refresh."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from period import tariff_year
from territories import CONFIG, LEGACY, ROOT, normalize


class Inventories(unittest.TestCase):
    def test_catalogue_watch(self):
        from tariff_watch import check, bordeaux
        self.assertTrue(all(w for _,w in check(lambda url: {})))
        baseline=dict(dataset_id='parkings-tarifs-2026-fevrier',metas=dict(default=dict(
            license='Licence Ouverte',modified='2026-02-28T14:35:25+00:00')))
        self.assertIsNone(bordeaux(dict(results=[baseline],total_count=1)))
        future=dict(baseline,dataset_id='parkings-tarifs-2027')
        self.assertTrue(bordeaux(dict(results=[baseline,future],total_count=2)))

    def test_bordeaux_examples(self):
        from bordeaux import attach
        rows=json.loads((ROOT/'data/regions/bordeaux.json').read_text())['rows']
        self.assertEqual(sum('referenceRates' in r for r in rows),5)
        with self.assertRaisesRegex(ValueError,'ambigu'):
            attach(rows,b'[]',b'[]')
        for r in rows:
            if 'referenceRates' in r:
                self.assertEqual(r['tariffExpiry'],'2026-12-31T23:00:00Z')
                self.assertNotIn('prices',r)

    def test_geometry(self):
        from paris_geometry import compare
        from shapely.geometry import box
        a=box(0,0,1,1)
        self.assertEqual(compare(a,None),('à contrôler',None))
        self.assertEqual(compare(a,box(2,0,3,1)),('disjoint',1))
        self.assertEqual(compare(a,box(1,0,2,1)),('contact',0))
        self.assertEqual(compare(a,a),('chevauchement',0))

    def test_paris_sides(self):
        from paris_sides import relation
        a=dict(c_voie_vp='1010',n_sq_tv='250',parite='Pair')
        for change,label in [({},'même côté'),({'parite':'Impair'},'côtés opposés'),
                             ({'parite':'Inconnu'},'parité inconnue'),
                             ({'n_sq_tv':'300'},'tronçons différents'),
                             ({'c_voie_vp':'1111'},'voies différentes')]:
            self.assertEqual(relation(a,{**a,**change}),label)
        self.assertEqual(relation(a,None),'source absente')

    def test_nice(self):
        rows=json.loads((ROOT/'data/regions/nice.json').read_text())['rows']
        self.assertEqual(len(rows),6)
        for row in rows:
            self.assertEqual(row['insee'],'06088')
            self.assertFalse({'capacity','fee','hours','prices','accessibleSpaces'} & row.keys())
        csv=b'id;nom;type_usagers;insee;Xlong;Ylat\n06088-P-001;CORVESY;abonnes;06088;7.27;43.69'
        with self.assertRaisesRegex(ValueError,'accès'):
            normalize('nice',csv)

    def test_deadlines(self):
        from period import deadlines
        row=dict(city='paris',id='A',expiry='2026-12-31T23:00:00Z',soon=True,
                 status='conflict',checked=True,source='test')
        result=deadlines([row,dict(row,soon=False)])
        self.assertTrue(result['2027-01-01']['paris'][0]['conflict'])
        with self.assertRaises(ValueError):
            deadlines([row,row])
        with self.assertRaises(ValueError):
            deadlines([dict(row,expiry='2027-01-01')])

    def test_renewal(self):
        from datetime import date
        from period import renewal_due
        self.assertFalse(renewal_due(2026,2026,date(2026,12,1)))
        self.assertTrue(renewal_due(2026,2026,date(2026,12,2)))
        self.assertTrue(renewal_due(2026,2026,date(2027,1,1)))
        self.assertTrue(renewal_due(2027,2026,date(2026,11,1)))
        self.assertFalse(renewal_due(2027,2027,date(2027,1,1)))


    def test_tariff_period(self):
        national={'license':'lov2','description':'année en vigueur (2026)'}
        source={'license':'Licence Ouverte-LO','description':national['description']}
        def check(**changes):
            return tariff_year(national,{'metas':{'default':dict(source,**changes)}})
        self.assertEqual(check(),2026)
        for text in ('','année en vigueur (2027)','année en vigueur (2026) année en vigueur (2027)'):
            with self.assertRaises(ValueError):
                check(description=text)
        with self.assertRaises(ValueError):
            check(license='unknown')
        national['archived']=True
        with self.assertRaises(ValueError):
            check()

    def test_isolated_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)/'candidate'
            # Absent resources simulate outages. An unexpected licence must also fail closed.
            (Path(tmp)/'angers.meta').write_text(json.dumps({'license':'unknown','last_update':'2026-01-01'}))
            result=subprocess.run([sys.executable,'scripts/territories.py',str(out),'--inputs',tmp],
                                  cwd=ROOT, capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('licence modifiée',result.stderr)
            for city in set(CONFIG)-LEGACY:
                self.assertEqual(json.loads((out/(city+'.json')).read_text()),
                                 json.loads((ROOT/'data/regions'/(city+'.json')).read_text()))
            self.assertEqual(json.loads((out/'municipal.json').read_text()),
                             json.loads((ROOT/'data/municipal.json').read_text()))

    def test_soissons_homonyms(self):
        rows=json.loads((ROOT/'data/regions/soissons.json').read_text())['rows']
        matches=[row for row in rows if row['name'].startswith('Avenue de Reims')]
        self.assertEqual(len({r['id'] for r in matches}),2)
        self.assertEqual(len({tuple(r['coords']) for r in matches}),2)

    def test_orleans_static(self):
        fields=CONFIG['orleans']['url'].split('select=')[1].split('&')[0].split(',')
        self.assertEqual(set(fields),{'nom','insee','type_usagers','nb_places','nb_pmr','xlong','ylat','type_parking','info'})
        rows=json.loads((ROOT/'data/regions/orleans.json').read_text())['rows']
        for row in rows:
            self.assertNotIn('dépose minute',row['name'].lower())
            self.assertTrue(set(row)<={'id','name','kind','type','coords','source','sourceUrl',
                                       'insee','capacity','accessibleSpaces','pmr'})

    def test_reserved_street_inventory(self):
        for city in ('loiret','tours','bayonne','cannes'):
            rows=json.loads((ROOT/'data/regions'/(city+'.json')).read_text())['rows']
            self.assertEqual(len(rows),len({tuple(r['coords']) for r in rows}))
            for r in rows:
                self.assertTrue(r['pmrOnly'] and r['pmr'] and r['restricted'])
                self.assertEqual(r['kind'],'street')
                self.assertFalse({'prices','rates','referenceRates','fee','confirmedFree'} & r.keys())

    def test_rochelle_rejects_bad_join(self):
        from rochelle import attach_rates, PERIOD
        rows=json.loads((ROOT/'data/regions/rochelle.json').read_text())['rows']
        row=next(r for r in rows if r.get('referenceRates'))
        key=row['id'].split(':')[1]
        header='ID,NOM,PERIODE,PERIODE_OPENINGHOURS,DUREE_MIN,DUREE_MAX,TARIF_CUMULE\n'
        line=f"{key},{row['name']},{PERIOD},08:00-20:00,105,120,{row['referenceRates']['120']}\n"
        for grid,reason in [(line+line,'ambiguë'),(line.replace(row['name'],'?'),'identité'),
                            (line.replace('08:00-20:00',''),'période')]:
            with self.assertRaisesRegex(ValueError,reason):
                attach_rates(rows,b'',(header+grid).encode(),row['updated'])

    def test_carpool_services(self):
        for city in ('aude','loircher','garonne','herault','armor'):
            rows=json.loads((ROOT/'data/regions'/(city+'.json')).read_text())['rows']
            for row in rows:
                self.assertIn('covoiturage',row['type'])
                self.assertFalse({'prices','fee','hours','confirmedFree','referenceRates'} & row.keys())
            if city=='aude':
                source=[dict(id_local=rows[0]['id'],type='Aire de covoiturage',ouvert='true',
                             statut='En projet',duree=None)]
                with self.assertRaisesRegex(ValueError,'inventaire vide'):
                    normalize(city,json.dumps(source).encode())

    def test_no_empty_overwrite(self):
        with self.assertRaises(ValueError):
            normalize('angers',b'[]')

    def test_runtime_bounds(self):
        runtime=(ROOT/'static-data.js').read_text()
        for city,cfg in CONFIG.items():
            entry=dict(city=city,label=cfg['label'],box=cfg['box'])
            self.assertIn(json.dumps(entry,ensure_ascii=False,separators=(',',':')),runtime)


if __name__=='__main__':
    unittest.main()
