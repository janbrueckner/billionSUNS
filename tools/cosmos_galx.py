#!/usr/bin/env python3
"""Strukturparameter aller Galaxien der LVDB für die 3D-Scheiben in js/galimp.js → data/cosmos/galx.json.

Quellen, in dieser Rangfolge:
  RC3 (data/cosmos/galmod.json: Typ, Balken, D25, b/a, Positionswinkel),
  Updated Nearby Galaxy Catalog (Karachentsev, Makarov & Kaisina 2013, AJ 145, 101; VizieR J/AJ/145/101/catalog):
    T-Typ, Holmberg-Durchmesser A26 (kpc), b/a, mittlere Flächenhelligkeit <B_mu>, Hα- und FUV-Helligkeit (Sternentstehung),
  LVDB (data/cosmos/lv.json): Halblichtradius, Elliptizität, Positionswinkel, M_V, HI-Masse.
Abgleich UNGC ↔ LVDB über die Himmelslage (< 1,5′). Sternentstehung: Hα- bzw. FUV-Fluss je K-Band-Leuchtkraft relativ zum
Median (spezifische Sternentstehungsrate); ab dem Fünffachen des Medians gilt eine irreguläre Galaxie als Starburst.
Aufruf: python3 -I tools/cosmos_galx.py <ungc.tsv> [<rc3.tsv>]  (RC3: VizieR VII/155/rc3, -out=RA2000,DE2000,name,altname,PA,R25,D25,T)
Ausgabe je Galaxie: [T, Balken, R (kpc), b/a, PA (° oder null), Zwergtyp ('sph'|'irr'|'bcd'|''), Sternentstehung, Starburst, Helligkeit]
"""
import json, math, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D2R = math.pi / 180
SUN = (-8.275, 0.0, 0.0208)
MEQ = [[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
       [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
       [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]]


def read_tsv(path):
    L = [l.rstrip('\n') for l in open(path, encoding='utf-8', errors='replace') if l.strip() and not l.startswith('#')]
    h = [x.strip() for x in L[0].split('\t')]; rows = []
    for l in L[1:]:
        f = [x.strip() for x in l.split('\t')]
        if len(f) == len(h) and not set(l.strip()) <= set('-\t '): rows.append(dict(zip(h, f)))
    return rows


def fl(x):
    try: return float(x)
    except (TypeError, ValueError): return None


def radec(p):
    g = [p[i] - SUN[i] for i in range(3)]; r = math.sqrt(sum(x * x for x in g)); g = [x / r for x in g]
    e = [sum(MEQ[j][i] * g[j] for j in range(3)) for i in range(3)]   # Transponierte: galaktisch → äquatorial
    return (math.atan2(e[1], e[0]) / D2R) % 360, math.asin(max(-1, min(1, e[2]))) / D2R


def hms(s, deg=False):
    p = [float(x) for x in s.split()]; v = abs(p[0]) + (p[1] if len(p) > 1 else 0) / 60 + (p[2] if len(p) > 2 else 0) / 3600
    return (-v if s.strip().startswith('-') else v) * (1 if deg else 15)


def main(ungc_path, rc3_path=None):
    lv = json.load(open(os.path.join(ROOT, 'data/cosmos/lv.json')))
    gm = {m['k']: m for m in json.load(open(os.path.join(ROOT, 'data/cosmos/galmod.json')))['gal']}
    U = []
    for r in read_tsv(ungc_path):
        try: U.append((hms(r['RAJ2000']), hms(r['DEJ2000'], True), r))
        except (ValueError, IndexError): pass
    # spezifische Sternentstehung (Hα, sonst FUV) relativ zur K-Leuchtkraft; Entfernung kürzt sich bei Fluss/Leuchtkraft nicht → mit d²
    def ssfr(r):
        d, kl = fl(r['Dist']), fl(r['KLum'])
        if not d or kl is None: return None
        m = fl(r['Hamag']) if r['Hamag'] and r['l_Hamag'] != '>' else None
        f = 10 ** (-0.4 * m) if m is not None else (10 ** (-0.4 * fl(r['FUV'])) * 0.1 if fl(r['FUV']) else None)
        return f * d * d / 10 ** kl if f else None
    vals = sorted(v for v in (ssfr(u[2]) for u in U) if v); med = vals[len(vals) // 2]
    # Lagewinkel aus dem RC3 (VizieR VII/155/rc3, alle 23 011 Galaxien), Abgleich über die Himmelslage (< 1′)
    RC = []
    if rc3_path:
        for r in read_tsv(rc3_path):
            try: RC.append((hms(r['RA2000']), hms(r['DE2000'], True), float(r['PA'])))
            except (ValueError, KeyError): pass
    def rc3_pa(ra, de):
        best, bd = None, 1.0 / 60
        for (a, d, pa) in RC:
            if abs(d - de) > bd: continue
            dd = math.hypot((a - ra) * math.cos(de * D2R), d - de)
            if dd < bd: best, bd = pa, dd
        return best
    out, nU = {}, 0
    for g in lv['gal']:
        ra, de = radec(g['p']); best, bd = None, 1.5 / 60
        for (ura, ude, r) in U:
            dd = math.hypot((ura - ra) * math.cos(de * D2R), ude - de)
            if dd < bd: best, bd = r, dd
        m = gm.get(g['k']); T = bar = R = ba = pa = None; dw = ''; sf = 1.0; burst = 0.0; mb = None
        if best: nU += 1
        if m:
            T = m['T']; t = m['type']; bar = 1 if 'B' in t[1:3] else 0.5 if 'X' in t[1:3] else 0
            R = m['a'] / 2; ba = m['q']; pa = m['pa']
        if best:
            if T is None and fl(best['TT']) is not None: T = fl(best['TT'])
            if R is None and fl(best['A26']): R = fl(best['A26']) / 2 / 1.15   # Holmberg-Durchmesser ≈ 1,15 × D25
            if ba is None: ba = fl(best['b/a'])
            mu = fl(best['<Bmu>'])
            if mu: mb = max(0.06, min(1.1, 10 ** (-0.4 * (mu - 23.0) * 0.6)))
            s = ssfr(best)
            if s: sf = max(0.15, min(4.0, (s / med) ** 0.5))
            if s and s / med > 5 and (T or 0) >= 7: burst = min(1.0, (s / med - 5) / 10 + 0.4)
        if T is None:   # nur LVDB: mit Gas irregulär, ohne Gas sphäroidal
            T = 10 if g.get('hi') else -3
        if R is None:
            R = (g['rh'] * 3 if g.get('rh') else (g.get('D') or 1) / 2)
        # Zwerge geringer Flächenhelligkeit: Holmberg-Isophote unterschätzt die Ausdehnung, dann aus r_h (LVDB)
        if g.get('rh') and not m: R = max(R, g['rh'] * (2.5 if T <= -1 else 2.0))
        if ba is None and g.get('e') is not None: ba = 1 - g['e']
        if pa is None: pa = g.get('pa')
        if pa is None and RC: pa = rc3_pa(ra, de)
        if mb is None:
            mv = g.get('mv')
            mb = max(0.04, min(1.2, 10 ** (-0.4 * (mv + 2.5 * math.log10(2 * math.pi * g['rh'] ** 2) + 14) * 0.55))) if (mv is not None and g.get('rh')) else 0.3
        if T <= -1 and R < 6 and not m: dw = 'sph'
        elif T >= 9 and R < 8: dw = 'irr'
        if burst > 0 and T >= 8: dw = 'bcd'
        out[g['k']] = [T, bar if bar is not None else -1, round(R, 3), round(ba, 3) if ba else None, pa, dw, round(sf, 2), round(burst, 2), round(mb, 3)]
    json.dump({'src': 'RC3; Karachentsev et al. 2013 (UNGC); LVDB', 'g': out}, open(os.path.join(ROOT, 'data/cosmos/galx.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    print(len(out), 'Galaxien,', nU, 'mit UNGC-Gegenstück;', 'Starbursts:', [k for k, v in out.items() if v[7] > 0][:20])


if __name__ == '__main__':
    main(*sys.argv[1:3])
