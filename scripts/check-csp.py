"""Synchronise or verify the pinned inline script in the Pages document."""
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
inline = re.search(r'<script>(.*?)</script>', html, re.S).group(1)
digest = base64.b64encode(hashlib.sha384(inline.encode()).digest()).decode()
expected = re.sub(r"(script-src 'self' 'sha384-)[^']+", lambda m: m[1]+digest, html, count=1)
if args.write:
    page.write_text(expected)
elif html != expected:
    raise SystemExit('Empreinte CSP du script HTML invalide.')
