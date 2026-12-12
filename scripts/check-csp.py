"""Synchronise or verify the pinned inline script and stylesheet in the Pages document."""
import argparse
import base64
import hashlib
from pathlib import Path
import re

parser = argparse.ArgumentParser()
parser.add_argument('--write', action='store_true')
args = parser.parse_args()
page = Path('index.html')
html = page.read_text()
expected = html
for tag in ('script', 'style'):
    inline = re.search(fr'<{tag}>(.*?)</{tag}>', html, re.S).group(1)
    digest = base64.b64encode(hashlib.sha384(inline.encode()).digest()).decode()
    pattern = fr"({tag}-src 'self' 'sha384-)[^']+"
    expected, count = re.subn(pattern, lambda m: m[1]+digest, expected)
    if count != 1:
        raise SystemExit(f'Directive CSP {tag} absente ou ambiguë.')
if args.write:
    page.write_text(expected)
elif html != expected:
    raise SystemExit('Empreinte CSP du document HTML invalide.')
