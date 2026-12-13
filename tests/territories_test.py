"""Offline regression checks on real published rows and a deliberately failed refresh."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from territories import CONFIG, LEGACY, ROOT, normalize


class Inventories(unittest.TestCase):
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
