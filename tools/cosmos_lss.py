#!/usr/bin/env python3
"""Baut data/cosmos/lss.json + lss.bin aus dem 2MASS Redshift Survey (Huchra et al. 2012, ApJS 199, 26; VizieR J/ApJS/199/26/table3).

Aufruf: python3 -I tools/cosmos_lss.py <2mrs.tsv> <lv.json> <ausgabe-ordner>
Die TSV kommt von VizieR (asu-tsv) mit den Spalten RAJ2000, DEJ2000, Ksmag (bzw. K-Helligkeit) und cz.

Entfernung aus der Rotverschiebung wie in js/cosmos.js (flaches ΛCDM, H0 = 70, Ωm = 0,3;
Geschwindigkeit im LG-System bis 2000 km/s, im CMB-System ab 6000 km/s, dazwischen gleitend).
Galaxien näher als 8 Mpc (im Rotverschiebungsraum) und solche mit LVDB-Gegenstück entfallen:
dort zeigt die Ansicht die LVDB-Galaxien mit gemessener Entfernung.
Binärformat: Int16 x,y,z × n (Einheit meta.unit kpc, relativ zur Sonne, galaktische Achsen), danach Uint8 Leuchtkraft-Rang × n.
"""
import json, math, struct, sys
from pathlib import Path

D2R = math.pi / 180
R0, ZSUN = 8.275, 0.0208
SUN = (-R0, 0.0, ZSUN)
MEQ = [[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
       [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
       [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]]
C, H0, OM = 299792.458, 70.0, 0.3


def gal_vec(ra, dec):
    a, d = ra * D2R, dec * D2R
    e = (math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d))
    return tuple(r[0] * e[0] + r[1] * e[1] + r[2] * e[2] for r in MEQ)


def lb_vec(l, b):
    return (math.cos(b * D2R) * math.cos(l * D2R), math.cos(b * D2R) * math.sin(l * D2R), math.sin(b * D2R))


APEX_LG, APEX_CMB = lb_vec(93, -4), lb_vec(264.021, 48.253)
dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def v_frame(g, vh):
    vlg = vh + 316 * dot(g, APEX_LG)
    vcmb = vh + 369.82 * dot(g, APEX_CMB)
    w = min(1.0, max(0.0, (vlg - 2000) / 4000))
    return vlg + w * (vcmb - vlg)


def z_dist(z, n=64):   # mitbewegte Entfernung in kpc, wie zDist() in js/cosmos.js
    E = lambda zz: math.sqrt(OM * (1 + zz) ** 3 + 1 - OM)
    return C / H0 * sum(1 / E((i + 0.5) / n * z) for i in range(n)) * z / n * 1000


def ang(ra1, de1, ra2, de2):
    a = math.sin(de1 * D2R) * math.sin(de2 * D2R) + math.cos(de1 * D2R) * math.cos(de2 * D2R) * math.cos((ra1 - ra2) * D2R)
    return math.acos(max(-1.0, min(1.0, a))) / D2R


CLUSTERS = {  # wie CLUSTERS in js/cosmos.js: ra, dec, nominelle v_helio, Kegelradius in Grad
    'virgo': (187.7059, 12.3911, 1100, 6), 'fornax': (54.6212, -35.4507, 1425, 3), 'centaurus': (192.2052, -41.3108, 3000, 2),
    'hydra': (159.1784, -27.5281, 3780, 2), 'norma': (243.8946, -60.9083, 4871, 2), 'perseus': (49.9507, 41.5117, 5366, 2),
    'coma': (194.953, 27.981, 6925, 2), 'shapley': (201.9867, -31.4956, 14400, 3),
}


def read_tsv(path):
    rows, head = [], None
    for line in open(path, encoding='utf-8', errors='replace'):
        if not line.strip() or line.startswith('#'):
            continue
        parts = [p.strip() for p in line.rstrip('\n').split('\t')]
        if head is None:
            head = parts; continue
        if set(line.strip()) <= set('-\t ') or len(parts) != len(head):
            continue   # Einheiten-/Trennzeilen
        rows.append(dict(zip(head, parts)))
    return head, rows


def main(tsv, lvjson, outdir):
    head, rows = read_tsv(tsv)
    kcol = next(c for c in ('Ksmag', 'Kcmag', 'Ktmag', 'K_tc', 'Kmag') if c in head)
    vcol = next(c for c in ('cz', 'v', 'Vh', 'HRV') if c in head)
    print('Spalten:', head, '→', kcol, vcol, '| Zeilen', len(rows))
    lv = json.load(open(lvjson))
    # LVDB-Galaxien als Himmelsrichtung (aus Welt-Lage zurückgerechnet) für den Abgleich
    lvdirs = []
    for g in lv['gal']:
        p = [g['p'][i] - SUN[i] for i in range(3)]
        r = math.sqrt(dot(p, p)) or 1
        lvdirs.append(tuple(x / r for x in p))
    out, skipped_near, skipped_lv, bad = [], 0, 0, 0
    cos2 = math.cos(2.5 / 60 * D2R)
    cl_v = {k: [] for k in CLUSTERS}
    for r in rows:
        try:
            ra, de, vh, k = float(r['RAJ2000']), float(r['DEJ2000']), float(r[vcol]), float(r[kcol])
        except (ValueError, KeyError):
            bad += 1; continue
        for cid, (cra, cde, cv, cone) in CLUSTERS.items():
            if abs(vh - cv) < (1500 if cid != 'shapley' else 3000) and ang(ra, de, cra, cde) < cone:
                cl_v[cid].append(vh)
        g = gal_vec(ra, de)
        vf = v_frame(g, vh)
        if vf <= 0:
            skipped_near += 1; continue
        d = z_dist(vf / C)
        if d < 8000:
            skipped_near += 1; continue
        if d < 16000 and any(dot(g, q) > cos2 for q in lvdirs):
            skipped_lv += 1; continue
        dl = d * (1 + vf / C) * 1000   # Leuchtkraftentfernung in pc
        mk = k - 5 * math.log10(dl / 10)
        out.append((g, d, mk))
    depth = max(o[1] for o in out)
    unit = float(math.ceil(depth / 32000))   # kpc je Int16-Schritt
    assert depth / unit < 32767, depth
    mks = sorted(o[2] for o in out)
    import bisect
    pos, rank = bytearray(), bytearray()
    for g, d, mk in out:
        q = [int(round(d * g[i] / unit)) for i in range(3)]
        pos += struct.pack('<3h', *q)
        pct = 1 - bisect.bisect_left(mks, mk) / len(mks)   # 1 = leuchtstärkste
        rank.append(max(0, min(255, int(round(pct * 255)))))
    clusters = {}
    for cid, vs in cl_v.items():
        if len(vs) >= 8:
            vs.sort(); med = vs[len(vs) // 2]
            clusters[cid] = {'v': round(med), 'n': len(vs)}
            print(f'{cid:10s} nominell {CLUSTERS[cid][2]:6d}  2MRS-Median {med:7.0f}  n={len(vs)}')
        else:
            print(f'{cid:10s} zu wenige 2MRS-Galaxien ({len(vs)})')
    depth_p99 = sorted(o[1] for o in out)[int(len(out) * 0.99)]
    Path(outdir).mkdir(parents=True, exist_ok=True)
    (Path(outdir) / 'lss.bin').write_bytes(bytes(pos) + bytes(rank))
    meta = {'src': '2MASS Redshift Survey, Huchra et al. 2012, ApJS 199, 26 (VizieR J/ApJS/199/26/table3)', 'n': len(out), 'unit': unit,
            'bin': 'lss.bin', 'depth': round(depth_p99), 'clusters': clusters,
            'note': 'Rotverschiebungsraum; H0=70, Om=0.3; LG-System bis 2000 km/s, CMB-System ab 6000 km/s; ohne Galaxien unter 8 Mpc und LVDB-Gegenstücke'}
    (Path(outdir) / 'lss.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
    print(f'{len(out)} Galaxien, entfallen: {skipped_near} nah, {skipped_lv} LVDB, {bad} ohne Daten; Tiefe max {depth/1000:.0f} Mpc, 99 % {depth_p99/1000:.0f} Mpc;',
          (Path(outdir) / 'lss.bin').stat().st_size, 'Bytes')


if __name__ == '__main__':
    main(*sys.argv[1:4])
