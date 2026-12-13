"""Cross-check the annual grid against its publisher and national catalogue."""
import re


def tariff_year(national, local):
    publisher = local['metas']['default']
    if (national.get('archived') or national.get('deleted') or
            national['license'] != 'lov2' or publisher['license'] != 'Licence Ouverte-LO'):
        raise ValueError('Naolib : licence ou publication à contrôler')
    years = []
    for source in (national, publisher):
        matches = set(re.findall(r'année en vigueur\s*\((20\d{2})\)', source['description'], re.I))
        if len(matches) != 1:
            raise ValueError('Naolib : période absente ou ambiguë')
        years.append(int(matches.pop()))
    if years[0] != years[1]:
        raise ValueError('Naolib : millésimes divergents')
    return years[0]


def renewal_due(year, published, today):
    """Alert during the last 30 calendar days, even if both catalogues still agree."""
    from datetime import date
    remaining=(date(published+1, 1, 1)-today).days
    return year!=published or published!=today.year or remaining<=30
