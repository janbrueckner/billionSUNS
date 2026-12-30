#!/usr/bin/env python3
"""Baut data/cosmos/exo.json aus dem NASA Exoplanet Archive (Tabelle pscomppars, bestätigte Planeten).

CSV holen (TAP):
  https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=select pl_name,hostname,pl_letter,sy_snum,sy_pnum,
      discoverymethod,disc_year,disc_facility,disc_pubdate,pl_orbper,pl_orbsmax,pl_rade,pl_bmasse,pl_bmassprov,pl_eqt,pl_insol,
      pl_orbeccen,pl_controv_flag,cb_flag,st_spectype,st_teff,st_rad,st_mass,ra,dec,sy_dist,sy_vmag from pscomppars
Dazu die Quellenangaben (für berechnete statt gemessene Werte):
  ...query=select pl_name,pl_rade_reflink,pl_eqt_reflink,pl_bmasse_reflink from pscomppars
Aufruf: python3 -I tools/cosmos_exo.py <ps.csv> <ref.csv> <JJJJ-MM-TT> data/cosmos/exo.json

Ein Eintrag je Sternsystem: [host, ra, dec, d_pc, spektraltyp, teff, m_stern, r_stern, v_mag, n_sterne, planeten]
Planet: [buchstabe, methode, jahr, einrichtung, umlauf_d, a_AE, r_erde, m_erde, massenart, t_gl_K, exzentrizitaet, umstritten, berechnet]
massenart: 0 = gemessen, 1 = Mindestmasse (M·sin i), 2 = aus dem Radius geschätzt
berechnet (Bits, vom Archiv berechnet statt veröffentlicht): 1 = Radius, 2 = Gleichgewichtstemperatur, 4 = Masse
"""
import csv, json, sys
from collections import Counter


def num(s, sig=4):
    if s in ('', None):
        return None
    x = float(s)
    if x == 0:
        return 0
    return float(f'{x:.{sig}g}')


def main(src, refsrc, date, dst):
    rows = list(csv.DictReader(open(src, encoding='utf-8')))
    calc = {}
    for r in csv.DictReader(open(refsrc, encoding='utf-8')):
        calc[r['pl_name']] = ('Calculated' in r['pl_rade_reflink']) * 1 + ('Calculated' in r['pl_eqt_reflink']) * 2 + ('Calculated' in r['pl_bmasse_reflink']) * 4
    meth = sorted({r['discoverymethod'] for r in rows})
    fac = sorted({r['disc_facility'] for r in rows})
    mi, fi = {m: i for i, m in enumerate(meth)}, {f: i for i, f in enumerate(fac)}
    prov = {'Mass': 0, 'Msini': 1, 'Msin(i)/sin(i)': 0, 'M-R relationship': 2}
    hosts = {}
    for r in rows:
        hosts.setdefault(r['hostname'], []).append(r)
    sysl, nodist = [], 0
    for h, pl in hosts.items():
        r0 = pl[0]
        if not r0['sy_dist']:
            nodist += len(pl); continue
        pl.sort(key=lambda r: (float(r['pl_orbper']) if r['pl_orbper'] else 1e12, r['pl_letter']))
        P = [[r['pl_letter'], mi[r['discoverymethod']], int(r['disc_year']), fi[r['disc_facility']], num(r['pl_orbper']), num(r['pl_orbsmax'], 3),
              num(r['pl_rade'], 3), num(r['pl_bmasse'], 3), prov.get(r['pl_bmassprov'], 0), num(r['pl_eqt'], 3), num(r['pl_orbeccen'], 2),
              1 if r['pl_controv_flag'] == '1' else 0, calc.get(r['pl_name'], 0)] for r in pl]
        sysl.append([h, round(float(r0['ra']), 4), round(float(r0['dec']), 4), num(r0['sy_dist'], 5), r0['st_spectype'] or None, num(r0['st_teff'], 4),
                     num(r0['st_mass'], 3), num(r0['st_rad'], 3), num(r0['sy_vmag'], 3), int(r0['sy_snum'] or 1), P])
    sysl.sort(key=lambda s: s[3])
    out = {'src': 'NASA Exoplanet Archive, Planetary Systems Composite Parameters (pscomppars)', 'date': date,
           'n': len(rows), 'nSys': len(hosts), 'noDist': nodist, 'meth': meth, 'fac': fac,
           'methN': dict(Counter(r['discoverymethod'] for r in rows).most_common()), 'sys': sysl}
    js = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    open(dst, 'w', encoding='utf-8').write(js)
    print(f"{len(rows)} Planeten, {len(hosts)} Systeme, ohne Entfernung {nodist} Planeten; {len(js)} Bytes")


if __name__ == '__main__':
    main(*sys.argv[1:5])
