#!/usr/bin/env python3
"""Baut data/cosmos/lss.json + lss.bin aus dem 2MASS Redshift Survey (Huchra et al. 2012, ApJS 199, 26; VizieR J/ApJS/199/26/table3).

Aufruf: python3 -I tools/cosmos_lss.py <2mrs.tsv> <lv.json> <ausgabe-ordner> [<mcxc.tsv> <vcc.tsv> <fds.tsv> <xsc.tsv>]
Die 2MRS-TSV braucht zusätzlich type, b/a, Rext (VizieR -out=ID,RAJ2000,DEJ2000,Ktmag,Kcmag,cz,type,b/a,Rext,Riso).
xsc.tsv: VizieR VII/233/xsc mit K.ext=<12.1, -out=2MASX,Spa,Sb/a,K.ext.
Die TSV kommt von VizieR (asu-tsv) mit den Spalten RAJ2000, DEJ2000, Ksmag (bzw. K-Helligkeit) und cz.

Entfernung aus der Rotverschiebung wie in js/cosmos.js (flaches ΛCDM, H0 = 70, Ωm = 0,3;
Geschwindigkeit im LG-System bis 2000 km/s, im CMB-System ab 6000 km/s, dazwischen gleitend).
Galaxien näher als 8 Mpc (im Rotverschiebungsraum) und solche mit LVDB-Gegenstück entfallen:
dort zeigt die Ansicht die LVDB-Galaxien mit gemessener Entfernung.
Binärformat: Int16 x,y,z × n (Einheit meta.unit kpc, relativ zur Sonne, galaktische Achsen), danach Uint8 Leuchtkraft-Rang × n,
danach je Galaxie 5 Byte: Int8 T-Typ, Uint8 Balken (Bit 0–1: 0 unbekannt, 1 schwach, 2 stark, 3 ohne) + ergänzter Typ (Bit 3), Uint8 b/a × 255, Uint8 (log R/kpc + 0,3) × 85, Uint8 Helligkeit × 100, Uint8 Lagewinkel/180° × 254 (255 = unbekannt).
"""
import json, math, re, struct, sys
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


TYPE_SPIRAL_UNSPEC = (15, 19, 20)   # ZCAT-Kodes ohne Unterklasse: als Sb angenommen


def type_code(s):
    """2MRS-Morphologie (ZCAT-Kode, Huchra et al. 2012): T-Typ, dann Balken A/B/X. Rückgabe (T oder None, Balken 0–3)."""
    m = re.match(r'\s*(-?\d+)([ABX_]?)', s or '')
    if not m: return None, 0
    t, b = int(m.group(1)), {'B': 2, 'X': 1, 'A': 3}.get(m.group(2), 0)   # 0 = unbekannt, 3 = ohne Balken
    if t in TYPE_SPIRAL_UNSPEC: return 4, b
    if t > 11 or t < -6: return None, b
    return t, b


def hms(s, deg=False):
    p = [float(x) for x in s.split()]; v = abs(p[0]) + p[1] / 60 + p[2] / 3600
    return (-v if s.strip().startswith('-') else v) * (1 if deg else 15)


def read_mcxc(path, zmax):
    _, rows = read_tsv(path); out = []
    for r in rows:
        try: z = float(r['z'])
        except ValueError: continue
        if z > zmax: continue
        nm = (r['AName'] or r['OName']).strip()
        out.append({'id': r['MCXC'].strip(), 'name': nm, 'ra': hms(r['RAJ2000']), 'dec': hms(r['DEJ2000'], True), 'z': z,
                    'm500': float(r['M500']), 'r500': float(r['R500']) * 1000, 'l500': float(r['L500'])})
    return out


def nfw_depth(rng, Rp, c=4.0, rmax=1.5):
    """Tiefe z (Einheit r200) eines Mitglieds mit projiziertem Abstand Rp, gezogen aus einer NFW-Verteilung."""
    zmax = math.sqrt(max(rmax * rmax - Rp * Rp, 0.01)); rho = lambda r: 1 / (c * r * (1 + c * r) ** 2)
    r0 = max(Rp, 0.02); top = rho(r0)
    for _ in range(200):
        z = (rng.random() * 2 - 1) * zmax
        if rng.random() < rho(max(math.hypot(Rp, z), 0.02)) / top: return z
    return 0.0


# Gemessene Entfernungen (statt Rotverschiebung) für die beiden nächsten Haufen:
# Virgo 16,5 Mpc (Mei et al. 2007, ACS Virgo Cluster Survey, SBF), Fornax 20,0 Mpc (Blakeslee et al. 2009, SBF)
MEAS = {'J1230.7+1220': 16500.0, 'J0338.4-3526': 20000.0}


def main(tsv, lvjson, outdir, mcxc=None, vcc=None, fds=None, xsc=None):
    import numpy as np, random
    head, rows = read_tsv(tsv)
    # Lagewinkel am Himmel aus dem 2MASS Extended Source Catalog (Skrutskie et al. 2006; VizieR VII/233/xsc, Spalte Spa)
    PA = {}
    if xsc:
        for r in read_tsv(xsc)[1]:
            try: PA[r['2MASX'].strip()] = float(r['Spa']) % 180
            except (ValueError, KeyError): pass
    kcol = next(c for c in ('Ksmag', 'Kcmag', 'Ktmag', 'K_tc', 'Kmag') if c in head)
    vcol = next(c for c in ('cz', 'v', 'Vh', 'HRV') if c in head)
    print('Spalten:', head, '→', kcol, vcol, '| Zeilen', len(rows))
    lv = json.load(open(lvjson))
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
        dl = d * (1 + vf / C) * 1000
        mk = k - 5 * math.log10(dl / 10)
        T, bar = type_code(r.get('type', ''))
        try: ba = float(r.get('b/a', ''))
        except ValueError: ba = None
        try: rext = 10 ** float(r.get('Rext', ''))   # Bogensekunden (Tabelle: log)
        except ValueError: rext = None
        out.append({'g': g, 'd': d, 'mk': mk, 'k': k, 'vf': vf, 'T': T, 'bar': bar, 'ba': ba, 'rext': rext, 'ra': ra, 'de': de, 'pa': PA.get(r['ID'].strip())})
    rnd = random.Random(2012)
    # Fehlender Typ (42 %): aus den bekannten Typen ähnlich heller Galaxien gezogen (statistische Annahme)
    known = sorted((o['mk'], o['T']) for o in out if o['T'] is not None); kmk = [x[0] for x in known]
    import bisect
    for o in out:
        if o['T'] is None:
            i = bisect.bisect_left(kmk, o['mk']); j = min(len(known) - 1, max(0, i + rnd.randint(-150, 150))); o['T'] = known[j][1]; o['Tguess'] = 1
    # Haufenmitglieder (MCXC, z < 0,08) vom Rotverschiebungs- in den Ortsraum: Abstand zum Haufenzentrum entlang der
    # Sichtlinie aus einer NFW-Verteilung (c = 4) statt aus der Geschwindigkeit ("Finger Gottes" entfernt)
    cls = read_mcxc(mcxc, 0.08) if mcxc else []
    G = np.array([o['g'] for o in out]); VF = np.array([o['vf'] for o in out]); moved = 0
    member = np.full(len(out), -1)
    for ci, c in enumerate(cls):
        cg = gal_vec(c['ra'], c['dec']); vh = c['z'] * C; vf = v_frame(cg, vh); dc = MEAS.get(c['id'], z_dist(vf / C))
        m200 = 1.4 * c['m500'] * 1e14; r200 = 1.52 * c['r500']
        sig = 1177 * (0.7 * m200 / 1e15) ** 0.364          # Munari et al. 2013, Geschwindigkeitsdispersion aus der Masse
        c.update({'g': cg, 'dc': dc, 'vf': vf, 'sig': sig, 'r200': r200})
        th = np.arccos(np.clip(G @ np.array(cg), -1, 1)); Rp = th * dc / r200
        sel = np.nonzero((Rp < 1.2) & (np.abs(VF - vf) < 2.7 * sig) & (member < 0))[0]
        c['n2'] = int(len(sel))
        for i in sel:
            member[i] = ci; z = nfw_depth(rnd, float(Rp[i])) * r200; o = out[i]
            o['d'] = dc + z; o['cl'] = ci; moved += 1
    depth = max(o['d'] for o in out)
    unit = float(math.ceil(depth / 32000))
    assert depth / unit < 32767, depth
    mks = sorted(o['mk'] for o in out)
    pos, rank, ext = bytearray(), bytearray(), bytearray()
    for o in out:
        g, d, mk = o['g'], o['d'], o['mk']
        pos += struct.pack('<3h', *[int(round(d * g[i] / unit)) for i in range(3)])
        pct = 1 - bisect.bisect_left(mks, mk) / len(mks)
        rank.append(max(0, min(255, int(round(pct * 255)))))
        # Größe: K-Band-Ausdehnung r_ext (Jarrett et al. 2003) × 1,2 ≈ optischer Radius R25; sonst aus der Leuchtkraft
        da = d / (1 + o['vf'] / C)
        R = o['rext'] * da * math.pi / 648000 * 1.2 if o['rext'] else 12 * 10 ** (-0.4 * 0.35 * (mk + 24))
        R = max(0.5, min(300, R))
        sb = o['k'] + 2.5 * math.log10(2 * math.pi * max(1.0, (o['rext'] or 10) ** 2))   # mittlere K-Flächenhelligkeit
        mb = max(0.12, min(1.5, 10 ** (-0.4 * (sb - 20.5) * 0.5)))
        ext += struct.pack('<bBBBBB', max(-6, min(11, o['T'])), o['bar'] | (2 if o.get('Tguess') else 0) << 2,
                           int(round(255 * min(1, max(0.05, o['ba'] or 0.6)))), int(round(max(0, min(255, (math.log10(R) + 0.3) * 85)))), int(round(mb * 100)),
                           255 if o['pa'] is None else int(round(o['pa'] / 180 * 254)) % 255)
    clusters = {}
    for cid, vs in cl_v.items():
        if len(vs) >= 8:
            vs.sort(); med = vs[len(vs) // 2]
            clusters[cid] = {'v': round(med), 'n': len(vs)}
    depth_p99 = sorted(o['d'] for o in out)[int(len(out) * 0.99)]
    Path(outdir).mkdir(parents=True, exist_ok=True)
    (Path(outdir) / 'lss.bin').write_bytes(bytes(pos) + bytes(rank) + bytes(ext))
    meta = {'src': '2MASS Redshift Survey, Huchra et al. 2012, ApJS 199, 26 (VizieR J/ApJS/199/26/table3)', 'n': len(out), 'unit': unit,
            'bin': 'lss.bin', 'ext': 6, 'depth': round(depth_p99), 'clusters': clusters,
            'note': 'Rotverschiebungsraum; H0=70, Om=0.3; LG-System bis 2000 km/s, CMB-System ab 6000 km/s; ohne Galaxien unter 8 Mpc und LVDB-Gegenstücke; '
                    'Mitglieder der MCXC-Haufen (z < 0,08) im Ortsraum (NFW-Tiefe); fehlende Typen statistisch ergänzt'}
    (Path(outdir) / 'lss.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')))
    print(f'{len(out)} Galaxien, {moved} Haufenmitglieder verlegt, {sum(1 for o in out if o.get("Tguess"))} Typen ergänzt; Tiefe 99 % {depth_p99/1000:.0f} Mpc')
    # Haufen: Lage, Masse, Radius, Leuchtkraft; Grenzhelligkeit des 2MRS (K = 11,75) am Ort des Haufens
    cl_out = []
    for c in cls:
        if c['dc'] > depth * 1.05: continue
        p = [round(SUN[i] + c['g'][i] * c['dc'], 1) for i in range(3)]
        dl = c['dc'] * (1 + c['vf'] / C) * 1000
        cl_out.append({'id': c['id'], 'n': c['name'], 'p': p, 'z': c['z'], 'm5': round(c['m500'], 3), 'r5': round(c['r500']), 'l5': round(c['l500'], 4),
                       'sig': round(c['sig']), 'mlim': round(11.75 - 5 * math.log10(dl / 10), 2), 'n2': c['n2'], 'ra': round(c['ra'], 4), 'dec': round(c['dec'], 4)})
    res = {'src': 'MCXC (Piffaretti et al. 2011, VizieR J/A+A/534/A109); Mitglieder: 2MRS, VCC (Binggeli et al. 1985), FDS (Venhola et al. 2018)', 'cl': cl_out}
    # Virgo: Mitglieder der VCC (Memb = M) mit Typ und B-Helligkeit; Fornax: Zwerge der Fornax Deep Survey mit Form und Profil
    G2 = np.array([[o['ra'], o['de']] for o in out])
    def near2mrs(ra, de, rad=40 / 3600):
        dd = np.hypot((G2[:, 0] - ra) * math.cos(de * D2R), G2[:, 1] - de); return bool((dd < rad).any())
    if vcc:
        _, rows = read_tsv(vcc); L = []
        for r in rows:
            if r['Memb'] != 'M': continue
            ra, de = hms(r['_RA.icrs']), hms(r['_DE.icrs'], True)
            if near2mrs(ra, de): continue
            try: bt = float(r['BT'])
            except ValueError: continue
            L.append([round(ra, 4), round(de, 4), r['MType'].strip(), bt])
        res['vcc'] = L; print('VCC-Mitglieder ohne 2MRS-Gegenstück:', len(L))
    if fds:
        _, rows = read_tsv(fds); L = []
        for r in rows:
            try: L.append([round(float(r['RA_ICRS']), 4), round(float(r['DE_ICRS']), 4), round(float(r['PA']), 1), round(float(r['arat']), 3),
                           round(float(r['reff']), 2), round(float(r['rmag']), 2), round(float(r['n']), 2)])
            except ValueError: continue
        res['fds'] = L; print('FDS-Zwerge:', len(L))
    (Path(outdir) / 'clusters.json').write_text(json.dumps(res, ensure_ascii=False, separators=(',', ':')))
    print(len(cl_out), 'Haufen;', (Path(outdir) / 'lss.bin').stat().st_size, 'Bytes lss.bin;', (Path(outdir) / 'clusters.json').stat().st_size, 'Bytes clusters.json')


if __name__ == '__main__':
    main(*sys.argv[1:8])
