"""Generate optional gzip copies only in the staged site."""
import gzip
import json
from pathlib import Path
import sys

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
manifest.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n')
