#!/usr/bin/env bash
set -euo pipefail

data_root=${1:?Indiquer le répertoire du lot à valider}
site_root=${2:?Indiquer un nouveau répertoire de destination}
if [[ -e "$site_root" || -L "$site_root" ]]; then
  echo 'La destination du site existe déjà.' >&2
  exit 1
fi

node scripts/verify-data.js "$data_root"
python scripts/check-csp.py
staging="$(mktemp -d "$(dirname "$site_root")/.parklibre-site.XXXXXX")"
trap 'rm -rf -- "$staging"' EXIT
cp index.html favicon.ico parking-model.js data-policy.js static-data.js offline-map.js parklibre-live.mjs parklibre-live-map.mjs parklibre-live-start.mjs sources.html DATA-LICENSE.md sw.js .nojekyll "$staging/"
cp -a vendor "$staging/"
mkdir "$staging/data"
cp -a data/regions "$staging/data/"
cp data/municipal.json "$staging/data/"
cp -a "$data_root"/tiles "$data_root"/manifest.json "$data_root"/*-conflicts.json "$staging/data/"
python scripts/export-data.py "$staging/data"
python scripts/pack-tiles.py "$staging/data"
python -m zipfile -t "$staging/data/parklibre-odbl.zip"
mv -nT -- "$staging" "$site_root"
if [[ -d "$staging" ]]; then
  echo 'La destination du site a été créée pendant la préparation.' >&2
  exit 1
fi
