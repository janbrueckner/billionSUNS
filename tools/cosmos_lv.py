#!/usr/bin/env python3
"""Baut data/cosmos/lv.json für die Kosmos-Ansicht.

Quelle: Local Volume Database (LVDB), Pace 2025, OJAp 8, 142, Release v1.1.3,
        https://github.com/apace7/local_volume_database (comb_all.csv + Teiltabellen data/*.csv)
Ergänzt um Typ und Winkelgröße großer Galaxien aus der deutschsprachigen Wikipedia (Infobox).

Koordinaten: galaktozentrisch, kpc. Sonne bei (-R0, 0, z_sun), x zum Zentrum, y Richtung l = 90°, z zum galaktischen Nordpol.
R0 = 8,275 kpc (GRAVITY Collaboration 2021), z_sun = 20,8 pc (Bennett & Bovy 2019).
Aufruf: python3 tools/cosmos_lv.py <comb_all.csv> <ordner mit LVDB data/*.csv> data/cosmos/lv.json
"""
import csv, json, math, sys, os

R0, ZSUN = 8.275, 0.0208
# ICRS -> galaktisch (Hipparcos-Definition)
M = [[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
     [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
     [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]]

def gal(ra, dec):
    a, d = math.radians(ra), math.radians(dec)
    e = [math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d)]
    g = [sum(M[i][j] * e[j] for j in range(3)) for i in range(3)]
    return g

def world(ra, dec, dist):
    g = gal(ra, dec)
    return [round(-R0 + dist * g[0], 4), round(dist * g[1], 4), round(ZSUN + dist * g[2], 4)]

# Name (deutsch), Wikipedia-Titel, Hubble-Typ, große Achse in Bogenminuten (Wikipedia-Infobox)
CUR = {
    'm_031': ('Andromedagalaxie', 'Andromedagalaxie', 'SA(s)b', 191),
    'm_033': ('Dreiecksgalaxie', 'Dreiecksnebel', 'SA(s)cd', 70.8),
    'lmc': ('Große Magellansche Wolke', 'Große Magellansche Wolke', 'SBm', 324),
    'smc': ('Kleine Magellansche Wolke', 'Kleine Magellansche Wolke', 'SB(s)m pec', 318),
    'sagittarius_1': ('Sagittarius-Zwerggalaxie', 'Sagittarius-Zwerggalaxie', 'dSph', 450),
    'm_032': ('M32', 'Messier 32', 'cE2', 8.7),
    'ngc_0205': ('M110', 'Messier 110', 'E5 pec', 19.5),
    'ngc_6822': ('Barnards Galaxie', 'Barnards Galaxie', 'IB(s)m', 15.4),
    'ic_1613': ('IC 1613', 'IC 1613', 'IB(s)m', 16.2),
    'm_081': ('Bodes Galaxie (M81)', 'Messier 81', 'SA(s)ab', 24.9),
    'm_082': ('Zigarrengalaxie (M82)', 'Messier 82', 'I0', 11.2),
    'ngc_0253': ('Sculptor-Galaxie', 'Sculptor-Galaxie', 'SAB(s)c', 27.5),
    'ngc_5128': ('Centaurus A', 'Centaurus A', 'S0 pec', 25.7),
    'm_083': ('Südliche Feuerradgalaxie (M83)', 'Messier 83', 'SAB(s)c', 12.9),
    'm_101': ('Feuerradgalaxie (M101)', 'Messier 101', 'SAB(rs)cd', 28.8),
    'm_094': ('M94', 'Messier 94', '(R)SA(r)ab', 14.4),
    'ic_0342': ('IC 342', 'IC 342', 'SAB(rs)cd', 21.4),
    'maffei_1': ('Maffei 1', 'Maffei 1', 'E3 / S0 pec', None),   # stark verdeckt: Winkelgröße unterschätzt
    'maffei_2': ('Maffei 2', 'Maffei 2', 'SAB(rs)bc', 15.2),
    'ngc_0300': ('NGC 300', 'NGC 300', 'SA(s)d', 21.9),
    'ngc_0055': ('NGC 55', 'NGC 55', 'SB(s)m', 31.2),
    'ngc_4594': ('Sombrerogalaxie (M104)', 'Sombrerogalaxie', 'SA(s)a', 8.7),
    'ngc_6744': ('NGC 6744', 'NGC 6744', 'SAB(r)bc', 20.1),
    'ngc_3379': ('M105', 'Messier 105', 'E1', 5.3),
    'ngc_3627': ('M66', 'Messier 66', 'SAB(s)b', 9.1),
    'ngc_3623': ('M65', 'Messier 65', 'SAB(rs)a', 9.8),
    'ngc_3628': ('NGC 3628', 'NGC 3628', 'SAb', 13.1),
    'ngc_5194': ('Whirlpool-Galaxie (M51)', 'Whirlpool-Galaxie', 'SA(s)bc pec', 11.2),
    'ngc_4258': ('M106', 'Messier 106', 'SAB(s)bc', 18.6),
    'ngc_6946': ('Feuerwerksgalaxie', 'NGC 6946', 'SAB(rs)cd', 11.5),
    'ngc_5055': ('Sonnenblumen-Galaxie (M63)', 'Messier 63', 'SA(rs)bc', 12.6),
    'ngc_4826': ('Blackeye-Galaxie (M64)', 'Messier 64', '(R)SA(rs)ab', 10.0),
    'ngc_4565': ('Nadelgalaxie', 'NGC 4565', 'SA(s)b sp', 15.8),
    'circinus': ('Circinusgalaxie', 'Circinusgalaxie', 'SA(s)b', 6.9),
    'ngc_2403': ('NGC 2403', 'NGC 2403', 'SAB(s)cd', 21.9),
    'ngc_0628': ('M74', 'Messier 74', 'SA(s)c', 9.33),
    'ngc_4945': ('NGC 4945', 'NGC 4945', 'SB(s)cd sp', 19.8),
}
GROUP = {'mw': 'Milchstraße', 'm_031': 'Andromeda', 'm_081': 'M81-Gruppe', 'ngc_5128': 'Centaurus-A-Gruppe', 'ngc_0253': 'Sculptor-Gruppe',
         'ngc_3379': 'Leo-I-Gruppe', 'maffei_1': 'Maffei-Gruppe', 'ic_0342': 'Maffei-Gruppe'}

def f(x):
    try: return float(x)
    except Exception: return None

def main(comb, subdir, out):
    rows = list(csv.DictReader(open(comb)))
    sub = {}
    for fn in os.listdir(subdir):
        if fn.endswith('.csv'):
            for r in csv.DictReader(open(os.path.join(subdir, fn))): sub.setdefault(r['key'], set()).add(fn[:-4])
    by = {r['key']: r for r in rows}
    # Prüfung der Transformation gegen die LVDB-Spalten ll/bb
    worst = 0
    for r in rows:
        if r['ll'] and r['ra']:
            g = gal(float(r['ra']), float(r['dec']))
            l = math.degrees(math.atan2(g[1], g[0])) % 360; b = math.degrees(math.asin(g[2]))
            dl = abs((l - float(r['ll']) + 180) % 360 - 180) * math.cos(math.radians(b))
            worst = max(worst, dl, abs(b - float(r['bb'])))
    print('max. Abweichung l/b gegen LVDB: %.4f°' % worst)
    def top(k, seen=0):
        h = by.get(k, {}).get('host', '')
        return k if not h or h not in by or seen > 5 else top(h, seen + 1)
    gals, gcs = [], []
    for r in rows:
        k = r['key']; s = sub.get(k, set())
        d = f(r['distance'])
        if r['confirmed_galaxy'] == '1' and d and k != 'mw':
            ra, dec = float(r['ra']), float(r['dec'])
            cur = CUR.get(k)
            lm = f(r['mass_stellar'])
            if k == 'm_031': lm = 11.0   # LVDB ohne Wert; ~1e11 Sonnenmassen in Sternen (Wikipedia: 10,3e10 innerhalb 30 kpc)
            rh = f(r['rhalf']); rh_kpc = round(math.radians(rh / 60) * d, 4) if rh else None
            diam = round(math.radians(cur[3] / 60) * d, 2) if cur and cur[3] else None
            kind = 'mw' if 'dwarf_mw' in s else 'm31' if 'dwarf_m31' in s else 'lf' if 'dwarf_local_field' in s else 'lv'
            if not s & {'dwarf_all'}: kind = 'host'
            name = cur[0] if cur else r['name']
            g = top(k); grp = GROUP.get(g) if g != k or k in GROUP else None
            gals.append({'k': k, 'n': name, 'w': cur[1] if cur else None, 't': cur[2] if cur else None, 'p': world(ra, dec, d), 'd': round(d, 2),
                         'm': lm, 'mv': f(r['M_V']), 'rh': rh_kpc, 'D': diam, 'h': r['host'] or None, 'g': GROUP.get(g), 'v': f(r['vlos_systemic']), 'kind': kind,
                         'e': f(r.get('ellipticity', '')), 'pa': f(r.get('position_angle', '')), 'hi': f(r.get('mass_HI', ''))})
        elif s & {'gc_harris', 'gc_mw_new'} and r['confirmed_real'] == '1' and d:
            gcs.append([r['name'], *world(float(r['ra']), float(r['dec']), d), round(d, 3)])
    gals.sort(key=lambda g: -(g['m'] or 0))
    json.dump({'src': 'Local Volume Database v1.1.3 (Pace 2025); Typen und Winkelgrößen großer Galaxien: Wikipedia', 'R0': R0, 'zsun': ZSUN,
               'gal': gals, 'gc': gcs}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(gals), 'Galaxien,', len(gcs), 'Kugelsternhaufen ->', out, os.path.getsize(out), 'Bytes')
    missing = [k for k in CUR if k not in by]; print('fehlende Schlüssel:', missing)

if __name__ == '__main__':
    main(*sys.argv[1:4])
