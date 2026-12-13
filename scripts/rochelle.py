"""Cross-check only the reviewed municipal day bands. Never extrapolate."""
import csv
import hashlib
import io
from datetime import date, timedelta
from decimal import Decimal

PERIOD = 'Tous les jours de 8h à 20h'


def records(data):
    return csv.DictReader(io.StringIO(data.decode('utf-8-sig')))


def attach_rates(rows, inventory, grid, published):
    by_id = {r['id'].split(':', 1)[1]: r for r in rows}
    tariffs = {}
    for band in records(grid):
        key = band['ID']
        if key == '17300-P-011':  # camping-cars
            continue
        if key not in by_id or by_id[key]['name'] != band['NOM']:
            raise ValueError(f'La Rochelle : identité non confirmée {key}')
        if band['PERIODE'] != PERIOD:
            continue
        if band['PERIODE_OPENINGHOURS'] != '08:00-20:00':
            raise ValueError('période incohérente')
        end = int(band['DUREE_MAX'])
        if end not in (120, 180, 240):
            continue
        if (key, end) in tariffs or int(band['DUREE_MIN']) != end - 15:
            raise ValueError('tranche ambiguë')
        tariffs[key, end] = Decimal(band['TARIF_CUMULE'])
    day = date.fromisoformat(published[:10])
    for place in records(inventory):
        key = place['id']
        amounts = {}
        for minutes in (120, 180, 240):
            value = tariffs.get((key, minutes))
            if value is None:
                continue
            if (place['gratuit'] != 'false' or not value.is_finite() or value <= 0 or
                    value != Decimal(place[f'tarif_{minutes//60}h'])):
                raise ValueError(f'montant divergent {key} {minutes}')
            amounts[str(minutes)] = float(value)
        if amounts:
            by_id[key].update(referenceRates=amounts, referencePublished=day.isoformat(),
                              referencePeriod=PERIOD,
                              tariffExpiry=(day+timedelta(days=365)).isoformat()+'T00:00:00Z')
    if len(tariffs) != 21:
        raise ValueError('grille de jour modifiée')
    return hashlib.sha256(grid).hexdigest()
