#!/usr/bin/env python3
"""Baut data/cosmos/galmod.json: Formdaten großer Galaxien für die prozedurale 3D-Darstellung in Kosmos-3D.

Die App rendert jede dieser Galaxien selbst als Sternwolke (keine Fremdbilder). Grundlage sind Messdaten:
  RC3 (de Vaucouleurs et al. 1991, VizieR VII/155): Hubble-Stufe T, Balken (SA/SAB/SB), D25, R25 = log(a/b), PA.
  Lage und Entfernung: Local Volume Database (data/cosmos/lv.json, dieselbe Lage wie der 3D-Punkt).
  Neigung aus dem Achsenverhältnis nach Hubble (1926): cos² i = (q² − q0²)/(1 − q0²), q0 = 0,2,
  außer wo kinematische Messungen vorliegen (OVR unten, mit Quelle; dort auch die nahe Seite).
Abfrage über den VizieR-Spiegel der IDIA (vizier.idia.ac.za), Suche nach Namen (Sesame), 3′ Radius.
Aufruf: python3 -I tools/cosmos_galmod.py
"""
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIZ = 'https://vizier.idia.ac.za/viz-bin/asu-tsv'
KEYS = ['lmc', 'smc', 'm_031', 'm_033', 'ngc_0205', 'm_032', 'ngc_0147', 'ngc_0185', 'ic_0010', 'ngc_6822', 'ic_1613', 'wlm',
        'ngc_3109', 'ngc_0055', 'ngc_0300', 'ngc_0253', 'm_081', 'm_082', 'ngc_2403', 'ngc_5128', 'm_083', 'ngc_4945', 'circinus',
        'ngc_4826', 'ngc_5194', 'ngc_5055', 'ngc_4258', 'ngc_0628', 'ngc_3623', 'ngc_3627', 'ngc_3628', 'ngc_4594', 'ngc_4565',
        'ngc_6946', 'ngc_6744', 'ngc_3379', 'ngc_1313', 'ngc_4449', 'ngc_4236', 'ngc_2903', 'ngc_5195',
        'ngc_1023', 'ngc_3521', 'ngc_1291', 'ngc_3115', 'ngc_4631', 'ngc_7090', 'ngc_3621', 'ngc_1808', 'ngc_3344',
        'ngc_3556', 'ngc_7424', 'ngc_3432', 'ngc_4656', 'ngc_2787', 'ngc_7713', 'ic_5332', 'ngc_1637', 'ngc_4605', 'eso_300-014', 'ngc_3037']
# Namensauflösung über Sesame (die Kegelsuche nach Koordinaten hängt am Spiegel)
NAME = {'lmc': 'PGC 17223', 'smc': 'NGC 292', 'm_031': 'NGC 224', 'm_033': 'NGC 598', 'm_032': 'NGC 221', 'wlm': 'DDO 221', 'circinus': 'Circinus Galaxy', 'maffei_2': 'Maffei 2', 'ic_0010': 'IC 10', 'ic_1613': 'IC 1613', 'ic_0342': 'IC 342', 'maffei_1': 'Maffei 1', 'eso_300-014': 'ESO 300-14'}
# Kinematisch bestimmte Neigung i, Knotenlinie bzw. PA (Grad, N über O) und nahe Seite (Richtung am Himmel, Grad N über O)
OVR = {
    'lmc': dict(i=34.7, pa=122.5, near=32.5, src='van der Marel & Cioni 2001, AJ 122, 1807'),
    'm_031': dict(i=77.0, pa=38.0, near=308.0, src='Corbelli et al. 2010, A&A 511, A89; nahe Seite NW (Staubbänder)'),
    'm_033': dict(i=55.0, pa=22.0, near=None, src='Corbelli & Schneider 1997, ApJ 479, 244 (innere Scheibe)'),
}


def lvdb_radec(p, r0, zs):
    M = [[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
         [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
         [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]]
    v = [p[0] + r0, p[1], p[2] - zs]; d = math.sqrt(sum(c * c for c in v)); u = [c / d for c in v]
    e = [sum(M[r][i] * u[r] for r in range(3)) for i in range(3)]
    return math.degrees(math.atan2(e[1], e[0])) % 360, math.degrees(math.asin(e[2])), d


def rc3(name):
    url = f"{VIZ}?-source=VII/155/rc3&-c={urllib.parse.quote(name)}&-c.rm=3&-out.all"
    txt = ''
    for k in range(4):
        try:
            with urllib.request.urlopen(url, timeout=90) as r: txt = r.read().decode()
            break
        except Exception:
            time.sleep(2 + 3 * k)
    rows = [l.split('\t') for l in txt.splitlines() if l and not l.startswith('#')]
    if len(rows) < 4: return None
    hdr = [h.strip() for h in rows[0]]
    row = min((dict(zip(hdr, (c.strip() for c in r))) for r in rows[3:] if len(r) == len(hdr)), key=lambda x: float(x['_r']))
    f = lambda k: float(row[k]) if row.get(k) else None
    return {'name': row['name'] or row['altname'] or row['PGC'], 'type': row['type'], 'T': f('T'), 'logD': f('D25'), 'logR': f('R25'), 'PA': f('PA')}


def main():
    lv = json.load(open(os.path.join(ROOT, 'data/cosmos/lv.json')))
    by = {g['k']: g for g in lv['gal']}; out = []
    nm = lambda k: NAME.get(k) or (lambda a, b: ('M' if a == 'm' else a.upper() + ' ') + str(int(b)))(*k.split('_'))
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(3) as ex: RES = dict(zip(KEYS, ex.map(lambda k: rc3(nm(k)), KEYS)))
    for k in KEYS:
        g = by.get(k)
        if not g: print('fehlt in LVDB:', k, file=sys.stderr); continue
        ra, dec, d = lvdb_radec(g['p'], lv['R0'], lv['zsun']); c = RES[k]
        if not c or c['logD'] is None: print('kein RC3:', k, file=sys.stderr); continue
        a = 10 ** c['logD'] / 10; q = 10 ** -(c['logR'] or 0)
        e = {'k': k, 'rc3': c['name'], 'type': c['type'], 'T': c['T'], 'D25': round(a, 2), 'q': round(q, 3), 'pa': c['PA'],
             'a': round(d * math.tan(math.radians(a / 60)), 3)}   # Durchmesser D25 in kpc
        o = OVR.get(k)
        if o:
            e.update(i=o['i'], pa=o['pa'], src=o['src'])
            if o['near'] is not None: e['near'] = o['near']
        out.append(e); print(k, e, file=sys.stderr)
    json.dump({'src': 'RC3 (de Vaucouleurs et al. 1991, VizieR VII/155); Lage und Entfernung: LVDB; Neigung nach Hubble 1926 mit q0 = 0,2, '
               'kinematisch: LMC van der Marel & Cioni 2001, M31 Corbelli et al. 2010, M33 Corbelli & Schneider 1997',
               'gal': out}, open(os.path.join(ROOT, 'data/cosmos/galmod.json'), 'w'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
