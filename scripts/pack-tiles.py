"""Generate optional gzip copies only in the staged site."""
import gzip
import json
from pathlib import Path
import sys
import subprocess

root=Path(sys.argv[1])
manifest=root/'manifest.json'
doc=json.loads(manifest.read_text())
for path in (root/'tiles').glob('*.json'):
    original=path.read_bytes()
    compressed=gzip.compress(original,compresslevel=6,mtime=0)
    if gzip.decompress(compressed)!=original:
        raise ValueError(path.name)
    path.with_suffix('.json.gz').write_bytes(compressed)
doc['gzipTiles']=True

# Batch the default map only. Keep the original cells for offline recovery.
keys=json.loads(subprocess.check_output(['node','-e',"""
const {cells}=require('./data-policy.js');
const [lat,lon]=[48.8566,2.3522];
console.log(JSON.stringify([
 ...cells([lat-.035,lon-.054,lat+.035,lon+.054]).map(k=>'parking:'+k),
 ...cells([lat-.012,lon-.018,lat+.012,lon+.018],.01).map(k=>'street:'+k)
]));
"""]))
tiles=doc['cities']['paris']['tiles']
hashes=sorted({tiles[k] for k in keys if k in tiles})
parts=[b'"'+h.encode()+b'":'+(root/'tiles'/(h+'.json')).read_bytes() for h in hashes]
bundle=b'{'+b','.join(parts)+b'}'
packed=gzip.compress(bundle,compresslevel=6,mtime=0)
if gzip.decompress(packed)!=bundle or sorted(json.loads(bundle))!=hashes:
    raise ValueError('Lot initial incomplet')
(root/('initial-'+doc['version']+'.json.gz')).write_bytes(packed)
doc['initialTiles']=hashes
manifest.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n')

# Only staged pages advertise the compressed manifest.
raw=manifest.read_bytes()
compressed=gzip.compress(raw,compresslevel=9,mtime=0)
if gzip.decompress(compressed)!=raw:
    raise ValueError('Manifeste illisible')
manifest.with_suffix('.json.gz').write_bytes(compressed)
page=root.parent/'index.html'
html=page.read_text()
page.write_text(html.replace('<html lang="fr">','<html lang="fr" data-packed="true">',1))
