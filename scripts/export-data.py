"""Offer the complete redistributable static database in a single download."""
import argparse
from pathlib import Path
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('data', type=Path)
args = parser.parse_args()
target = args.data / 'parklibre-odbl.zip'
with tempfile.NamedTemporaryFile(dir=args.data, suffix='.tmp', delete=False) as temporary:
    staging = Path(temporary.name)
try:
    with ZipFile(staging, 'w', compression=ZIP_DEFLATED, compresslevel=6) as archive:
        archive.write('DATA-LICENSE.md')
        for file in sorted(args.data.rglob('*.json')):
            archive.write(file, Path('data') / file.relative_to(args.data))
    staging.replace(target)
finally:
    staging.unlink(missing_ok=True)
