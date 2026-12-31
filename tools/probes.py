#!/usr/bin/env python3
"""Bahnen der Raumsonden für das Sonnensystem (data/probes.json, Schlüssel 'probes').

Quelle: NASA/JPL Horizons (ssd.jpl.nasa.gov/api/horizons.api), Zustandsvektoren (Ort und Geschwindigkeit, ICRF, km und km/s).
Außerhalb der Einflusssphären der Planeten werden die Vektoren um die Sonne gespeichert, in Planetennähe (Vorbeiflüge,
Umlaufbahnen) um den Planeten. Zwischen zwei Stützstellen rechnet die App nach Kepler (Zweikörperproblem) weiter; das Werkzeug
behält nur so viele Stützstellen, dass die Abweichung zu den Horizons-Daten unter der Toleranz bleibt (Sonne 2000 km,
Vorbeiflug 30 km, Umlaufbahn 300 km, Merkur 20 km, Vesta/Ceres 25 km, jeweils mindestens ein kleiner Bruchteil des Abstands). Dazu eine vereinfachte
Linie der Flugbahn zum Zeichnen; nahe einem Körper relativ zu ihm, Umlaufphasen zeichnet die App als Bahn um den Körper.
Der Schlüssel 'helio' (Form der Heliosphäre aus tools/solar_belts.py) bleibt erhalten.

Aufruf: python3 -I tools/probes.py <cache-ordner>
"""
import json, math, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/probes_cache'
os.makedirs(CACHE, exist_ok=True)
API = 'https://ssd.jpl.nasa.gov/api/horizons.api'
AU = 149597870.7
# GM in km³/s² (JPL DE440 / Planetenmodelle), Einflusssphäre nach Laplace in km
GM = {10: 1.32712440041279e11, 199: 22031.868551, 299: 324858.592, 399: 398600.435507, 499: 42828.375816,
      599: 126686531.9, 699: 37931206.23, 799: 5793951.3, 899: 6835099.97}
SOI = {199: 1.12e5, 299: 6.16e5, 399: 9.25e5, 499: 5.77e5, 599: 4.82e7, 699: 5.48e7, 799: 5.18e7, 899: 8.66e7, 2000001: 7.7e4, 2000004: 3.9e4}
SMALL_GM = {2000001: 62.6284, 2000004: 17.2882844}   # Ceres (Park et al. 2016), Vesta (SBDB)
GM.update(SMALL_GM)
SMALL = {'-203': [2000004, 2000001]}               # Dawn: Vesta und Ceres als Bezugskörper
TARGETS = ['4']                                      # Vesta: Zielkörper von Dawn, sonst nicht in der App
NAME = {10: 'Sun', 199: 'Mercury', 299: 'Venus', 399: 'Earth', 499: 'Mars', 599: 'Jupiter', 699: 'Saturn', 799: 'Uranus', 899: 'Neptune'}
GRID0, GRID1 = 2441380.5, 2465423.5           # 1972-03-03 bis 2037-12-31 (00:00 TDB), Tagesraster
# Sonden: Horizons-Kennung, Name, Ende der Bahn (JD TDB, None = Datenende), danach: 'impact' (Absturz), 'end' (keine Bahn mehr),
# 'escape' (weiter nach Kepler um die Sonne), 'orbit' (weiter nach Kepler um den Bezugskörper)
PROBES = [
    ('-31', 'Voyager 1', None, 'escape'), ('-32', 'Voyager 2', None, 'escape'),
    ('-23', 'Pioneer 10', None, 'escape'), ('-24', 'Pioneer 11', None, 'escape'), ('-98', 'New Horizons', None, 'escape'),
    ('-61', 'Juno', None, 'end'),
    ('-82', 'Cassini', 2458011.997, 'impact'),          # 15.9.2017 11:55 UTC, Sturz in Saturn
    ('-77', 'Galileo', 2452904.290, 'impact'),          # 21.9.2003 18:57 UTC, Sturz in Jupiter
    ('-96', 'Parker Solar Probe', None, 'end'), ('-28', 'JUICE', None, 'end'), ('-159', 'Europa Clipper', None, 'end'),
    ('-49', 'Lucy', None, 'end'), ('-255', 'Psyche', None, 'end'),
    ('-226', 'Rosetta', 2457661.944, 'impact'),         # 30.9.2016 10:39 UTC, Landung auf 67P
    ('-203', 'Dawn', 2458423.5, 'orbit'),              # Funkkontakt endete am 31.10./1.11.2018; kreist weiter um Ceres
    ('-121', 'BepiColombo', None, 'orbit'), ('-64', 'OSIRIS-REx', None, 'end'),
]


def horizons(cmd, center, start, stop, step):
    key = f'{cmd}_{center}_{start}_{stop}_{step}'.replace(' ', '').replace(':', '')
    fn = os.path.join(CACHE, key + '.txt')
    if not os.path.exists(fn):
        q = {'format': 'text', 'COMMAND': f"'{cmd}'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': f"'{center}'", 'START_TIME': f"'{start}'",
             'STOP_TIME': f"'{stop}'", 'STEP_SIZE': f"'{step}'", 'VEC_TABLE': "'2'", 'REF_PLANE': "'FRAME'", 'REF_SYSTEM': "'ICRF'",
             'OUT_UNITS': "'KM-S'", 'CSV_FORMAT': "'YES'", 'VEC_LABELS': "'NO'", 'OBJ_DATA': "'NO'", 'TIME_TYPE': "'TDB'"}
        url = API + '?' + urllib.parse.urlencode(q)
        for k in range(5):
            try:
                txt = urllib.request.urlopen(url, timeout=180).read().decode()
                break
            except Exception as e:
                print('  Wiederholung', e); time.sleep(5 + 5 * k)
        else:
            raise RuntimeError('Horizons nicht erreichbar')
        open(fn, 'w').write(txt); time.sleep(0.5)
    txt = open(fn).read()
    if '$$SOE' not in txt:
        raise RuntimeError(f'Horizons {cmd}@{center}: ' + txt[-600:])
    rows = []
    for line in txt.split('$$SOE')[1].split('$$EOE')[0].strip().split('\n'):
        c = [x.strip() for x in line.split(',')]
        rows.append((float(c[0]), [float(c[2]), float(c[3]), float(c[4])], [float(c[5]), float(c[6]), float(c[7])]))
    return rows


def jd2cal(jd):
    z = int(jd + 0.5); f = jd + 0.5 - z
    a = z if z < 2299161 else z + 1 + int((z - 1867216.25) / 36524.25) - int(int((z - 1867216.25) / 36524.25) / 4)
    b = a + 1524; c = int((b - 122.1) / 365.25); d = int(365.25 * c); e = int((b - d) / 30.6001)
    day = b - d - int(30.6001 * e); mon = e - 1 if e < 14 else e - 13; yr = c - 4716 if mon > 2 else c - 4715
    s = round(f * 86400); hh, mm = s // 3600, (s % 3600) // 60
    return f'{yr:04d}-{mon:02d}-{day:02d} {hh:02d}:{mm:02d}'


def chunks(c, center, j0, j1, step_d, unit):
    """Horizons in Abschnitten zu höchstens 30000 Zeilen abfragen."""
    out, n = [], 30000 * step_d
    a = j0
    while a < j1 - 1e-9:
        b = min(j1, a + n)
        r = horizons(c, center, 'JD' + f'{a:.6f}', 'JD' + f'{b:.6f}', unit)
        if out and r and abs(r[0][0] - out[-1][0]) < 1e-6: r = r[1:]
        out += r; a = b
    return out


# ---------- Zweikörperproblem (universelle Variable), gleiche Rechnung wie in js/belts.js ----------
def stumpff(z):
    if z > 1e-8:
        s = math.sqrt(z); return (1 - math.cos(s)) / z, (s - math.sin(s)) / (s * s * s)
    if z < -1e-8:
        s = math.sqrt(-z); return (math.cosh(s) - 1) / (-z), (math.sinh(s) - s) / (s * s * s)
    return 0.5 - z / 24 + z * z / 720, 1 / 6 - z / 120 + z * z / 5040


def kepler(r0, v0, dt, mu):
    rn = math.sqrt(r0[0] ** 2 + r0[1] ** 2 + r0[2] ** 2); v2 = v0[0] ** 2 + v0[1] ** 2 + v0[2] ** 2
    rv = r0[0] * v0[0] + r0[1] * v0[1] + r0[2] * v0[2]; alpha = 2 / rn - v2 / mu; sm = math.sqrt(mu)
    if alpha > 1e-12:
        P = 2 * math.pi / math.sqrt(mu * alpha ** 3); dt = math.fmod(dt, P)
    x = sm * dt * (alpha if alpha > 1e-12 else 1 / rn)
    for _ in range(80):
        z = alpha * x * x; C, S = stumpff(z)
        F = rv / sm * x * x * C + (1 - alpha * rn) * x ** 3 * S + rn * x - sm * dt
        dF = rv / sm * x * (1 - z * S) + (1 - alpha * rn) * x * x * C + rn
        dx = F / dF
        if abs(dx) > 0.5 * abs(x) + 1e3: dx = math.copysign(0.5 * abs(x) + 1e3, dx)
        x -= dx
        if abs(dx) < 1e-10 * max(1.0, abs(x)): break
    z = alpha * x * x; C, S = stumpff(z)
    f = 1 - x * x / rn * C; g = dt - x ** 3 / sm * S
    r = [f * r0[i] + g * v0[i] for i in range(3)]; r1 = math.sqrt(sum(c * c for c in r))
    fd = sm / (r1 * rn) * (z * x * S - x); gd = 1 - x * x / r1 * C
    return r, [fd * r0[i] + gd * v0[i] for i in range(3)]


def dist(a, b): return math.sqrt(sum((a[i] - b[i]) ** 2 for i in range(3)))


def compress(seg, mu, tolf):
    """Stützstellen so wählen, dass Kepler ab der letzten behaltenen Stelle alle Proben innerhalb tolf(Ort) trifft."""
    keep = [0]; i = 0; j = 1
    while j < len(seg):
        t0, r0, v0 = seg[i]
        r, _ = kepler(r0, v0, (seg[j][0] - t0) * 86400, mu)
        if dist(r, seg[j][1]) > tolf(seg[j][1]):
            k = j - 1 if j - 1 > i else j
            keep.append(k); i = k; j = k + 1
        else:
            j += 1
    if keep[-1] != len(seg) - 1: keep.append(len(seg) - 1)
    return [seg[k] for k in keep]


def hermite(rows, jd):
    """Planetenort (km) aus Tagesraster mit Ort und Geschwindigkeit (kubisch)."""
    k = min(max(0, int((jd - rows[0][0]))), len(rows) - 2)
    (t0, p0, v0), (t1, p1, v1) = rows[k], rows[k + 1]
    h = (t1 - t0) * 86400; s = (jd - t0) / (t1 - t0)
    h00, h10, h01, h11 = 2 * s ** 3 - 3 * s * s + 1, s ** 3 - 2 * s * s + s, -2 * s ** 3 + 3 * s * s, s ** 3 - s * s
    return [h00 * p0[i] + h10 * h * v0[i] + h01 * p1[i] + h11 * h * v1[i] for i in range(3)]


def simplify(pts, tolf):
    """Linie ausdünnen: Punkt behalten, wenn die übersprungenen Punkte weiter als tolf(Punkt) von der Sehne abliegen."""
    if len(pts) < 3: return pts
    keep = [0]; a = 0; k = 2
    while k < len(pts):
        A, B = pts[a][1], pts[k][1]; d = [B[i] - A[i] for i in range(3)]; dd = sum(x * x for x in d) or 1e-30
        ok = True
        for m in range(a + 1, k):
            P = pts[m][1]; u = max(0, min(1, sum((P[i] - A[i]) * d[i] for i in range(3)) / dd))
            if math.sqrt(sum((A[i] + u * d[i] - P[i]) ** 2 for i in range(3))) > tolf(P): ok = False; break
        if ok and k - a < 400: k += 1
        else: keep.append(k - 1); a = k - 1; k = a + 2
    keep.append(len(pts) - 1)
    return [pts[m] for m in keep]


def main():
    planets = {}
    for pid in NAME:
        if pid == 10: continue
        planets[pid] = chunks(str(pid), '500@10', GRID0, GRID1, 1, '1d')
        print('Planet', NAME[pid], len(planets[pid]))
    out = []
    for cid, name, jend, fate in PROBES:
        def rng(tag, a, b):
            fn = os.path.join(CACHE, f'range{tag}_{cid}.txt')
            if not os.path.exists(fn):
                open(fn, 'w').write(urllib.request.urlopen(API + '?' + urllib.parse.urlencode({'format': 'text', 'COMMAND': f"'{cid}'", 'EPHEM_TYPE': "'VECTORS'", 'CENTER': "'500@10'",
                    'START_TIME': f"'{a}'", 'STOP_TIME': f"'{b}'", 'STEP_SIZE': "'3650d'", 'OBJ_DATA': "'NO'"}), timeout=120).read().decode()); time.sleep(0.5)
            return open(fn).read()
        # Datenbereich: Beginn der Horizons-Daten (kurz nach dem Start) bis Missions- oder Datenende (höchstens Ende 2037)
        txt = rng('0', '1960-01-01', '1960-01-02') + rng('1', '2026-12-30', '2037-12-31')
        m0 = re.search(r'prior to A\.D\. (\d{4}-[A-Z]{3}-\d{2} \d{2}:\d{2}:\d{2})', txt)
        m1 = re.search(r'after A\.D\. (\d{4}-[A-Z]{3}-\d{2} \d{2}:\d{2}:\d{2})', txt)
        MON = {m: i + 1 for i, m in enumerate(['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'])}
        def cal2jd(s):
            y, mo, d = int(s[0:4]), MON[s[5:8]], int(s[9:11]); hh, mm, ss = int(s[12:14]), int(s[15:17]), int(s[18:20])
            a = (14 - mo) // 12; yy = y + 4800 - a; m = mo + 12 * a - 3
            return d + (153 * m + 2) // 5 + 365 * yy + yy // 4 - yy // 100 + yy // 400 - 32045 - 0.5 + (hh + mm / 60 + ss / 3600) / 24
        js = cal2jd(m0.group(1)) + 0.02
        je = min(cal2jd(m1.group(1)) - 0.02 if m1 else GRID1, GRID1)
        if jend: je = min(je, jend)
        d0 = math.ceil(js - 0.5) + 0.5
        daily = chunks(cid, '500@10', d0, math.floor(je - 0.5) + 0.5, 1, '1d')
        start = horizons(cid, '500@10', f'JD{js:.6f}', f'JD{js + 0.5:.6f}', '1h')
        endr = horizons(cid, '500@10', f'JD{je - 0.25:.6f}', f'JD{je:.6f}', '15m')
        hel = [r for r in start if r[0] < d0] + daily + [r for r in endr if r[0] > daily[-1][0]]
        # Bezugskörper: Planeten, für Dawn zusätzlich Vesta und Ceres (Tagesraster um die Sonne)
        cent = dict(planets)
        for sb in SMALL.get(cid, []):
            cent[sb] = chunks(str(sb), '500@10', d0, math.floor(je - 0.5) + 0.5, 1, '1d')
        # Nähe zu einem Körper: Abschnitte, in denen der Abstand (auch zwischen zwei Tagen) unter 2 Einflusssphären liegt
        wins = []
        for pid, rows in cent.items():
            t0r = rows[0][0]; rel = []
            for t, p, v in daily:
                k = int(round(t - t0r))
                if 0 <= k < len(rows): rel.append((t, [p[i] - rows[k][1][i] for i in range(3)]))
            inside = []
            for k in range(len(rel) - 1):
                a, b = rel[k][1], rel[k + 1][1]; d = [b[i] - a[i] for i in range(3)]; dd = sum(x * x for x in d)
                u = max(0, min(1, -sum(a[i] * d[i] for i in range(3)) / dd)) if dd > 0 else 0
                dm = math.sqrt(sum((a[i] + u * d[i]) ** 2 for i in range(3)))
                if dm < 2 * SOI[pid]: inside.append(k)
            if not inside: continue
            grp = [[inside[0], inside[0]]]
            for k in inside[1:]:
                if k <= grp[-1][1] + 2: grp[-1][1] = k
                else: grp.append([k, k])
            for a, b in grp:
                wins.append((pid, max(js, rel[a][0] - 1), min(je, rel[b + 1][0] + 1)))
        wins.sort(key=lambda w: w[1])
        # Zustände: um die Sonne außerhalb, um den Körper innerhalb der Abschnitte
        states, line, orbits = [], [], []
        cur, segs = js, []
        for pid, w0, w1 in wins:
            if w0 > cur: segs.append((10, cur, w0))
            segs.append((pid, max(w0, cur), w1)); cur = w1
        if cur < je: segs.append((10, cur, je))
        for c, t0, t1 in segs:
            if c == 10:
                seg = [(t, p, v) for t, p, v in hel if t0 <= t <= t1]
                if len(seg) < 2: continue
                tol = lambda r: max(2000.0, 3e-5 * math.sqrt(r[0] ** 2 + r[1] ** 2 + r[2] ** 2))
            else:
                L = t1 - t0
                if c in SMALL_GM: step, unit = 1 / 72, '20m'
                elif c == 199 or L < 25: step, unit = 1 / 144, '10m'
                else: step, unit = 1 / 24, '1h'
                seg = chunks(cid, f'500@{c}', t0, t1, step, unit)
                seg = [r for r in seg if math.sqrt(sum(x * x for x in r[1])) < 2 * SOI[c]]
                if len(seg) < 2: continue
                # gebunden (Umlaufbahn) oder Vorbeiflug? Anteil der Stellen mit negativer Bahnenergie
                mu = GM[c]; bound = sum(1 for t, r, v in seg if sum(x * x for x in v) / 2 - mu / math.sqrt(sum(x * x for x in r)) < 0) / len(seg)
                orbiter = bound > 0.5 and seg[-1][0] - seg[0][0] > 30
                if c in SMALL_GM: tol = lambda r: max(25.0, 4e-2 * math.sqrt(r[0] ** 2 + r[1] ** 2 + r[2] ** 2))
                else:
                    base, k = (20.0, 2e-3) if c == 199 else (300.0, 1e-3) if orbiter else (30.0, 2e-4)
                    tol = lambda r, base=base, k=k: max(base, k * math.sqrt(r[0] ** 2 + r[1] ** 2 + r[2] ** 2))
                if orbiter: orbits.append([round(seg[0][0], 4), round(seg[-1][0], 4), c])
            ks = compress(seg, GM[c], tol)
            states += [(t, c, p, v) for t, p, v in ks]
            # Linie zum Zeichnen: um die Sonne in km, nahe einem Körper relativ zu ihm (die App setzt ihren Ort ein)
            if c == 10:
                line += [(t, 10, p) for t, p, v in seg]
            elif not orbiter:
                mtol = 1000.0 if c in SMALL_GM else 50.0
                rel = simplify([(t, p) for t, p, v in seg], lambda P, mtol=mtol: max(mtol, 3e-3 * math.sqrt(sum(x * x for x in P))))
                line += [(t, c, p) for t, p in rel]
        states.sort(key=lambda s: s[0]); line.sort(key=lambda s: s[0])
        # Linie um die Sonne ausdünnen (Abschnitte nahe einem Körper sind schon ausgedünnt)
        pts, run = [], []
        def flush():
            if run: pts.extend((t, 10, p) for t, p in simplify(run, lambda P: max(5000.0, 1e-3 * math.sqrt(sum(x * x for x in P)))))
            run.clear()
        for t, c, p in line:
            if c == 10: run.append((t, p))
            else: flush(); pts.append((t, c, p))
        flush()
        S = [[round(t, 5), c] + [round(x) for x in p] + [round(x, 6) for x in v] for t, c, p, v in states]
        P = [[round(t, 2)] + [round(x / AU, 6) for x in p] if c == 10 else [round(t, 4), c] + [round(x / AU, 8) for x in p] for t, c, p in pts]
        o = {'id': cid, 'n': name, 'jd0': round(js, 4), 'jd1': round(je, 4), 'fate': fate, 's': S, 'p': P}
        if orbits: o['orb'] = orbits
        out.append(o)
        print(f'{name}: {jd2cal(js)} bis {jd2cal(je)}, {len(S)} Stützstellen, {len(P)} Linienpunkte, Umläufe {orbits}; nahe: ' +
              ', '.join(f'{NAME.get(w[0], w[0])} {jd2cal(w[1])[:10]}' for w in wins))
    # Zielkörper, die die App sonst nicht kennt (Bahnelemente aus der Small-Body Database)
    bodies = []
    for sb in TARGETS:
        fn = os.path.join(CACHE, f'sbdb_{sb}.json')
        if not os.path.exists(fn):
            open(fn, 'w').write(urllib.request.urlopen('https://ssd-api.jpl.nasa.gov/sbdb.api?' + urllib.parse.urlencode({'sstr': sb, 'full-prec': '1', 'phys-par': '1'}), timeout=120).read().decode())
        d = json.load(open(fn)); o = d['orbit']; el = {e['name']: float(e['value']) for e in o['elements'] if e['value'] is not None}
        bodies.append({'id': sb, 'full': d['object']['fullname'], 'epoch': float(o['epoch']), 'e': el['e'], 'q': el['q'], 'a': el['a'], 'i': el['i'], 'om': el['om'],
                       'w': el['w'], 'tp': el['tp'], 'ma': el['ma'], 'soln': o.get('soln_date')})
    fn = os.path.join(ROOT, 'data/probes.json')
    old = json.load(open(fn))
    json.dump({'src': 'NASA/JPL Horizons, Zustandsvektoren ICRF (Sonne bzw. Planet), Abruf 31.12.2026; dazwischen Zweikörperproblem',
               'probes': out, 'bodies': bodies, 'helio': old['helio']}, open(fn, 'w'), separators=(',', ':'), ensure_ascii=False)
    print('geschrieben', fn, os.path.getsize(fn), 'Byte')


if __name__ == '__main__':
    main()
