#!/usr/bin/env python3
"""Asteroidengürtel, Trojaner, Zentauren, Kuipergürtel und erdnahe Asteroiden für die Sonnensystem-Ansicht,
dazu die Bahnen der Raumsonden am Rand der Heliosphäre.

Quellen:
  NASA/JPL Small-Body Database Query API (ssd-api.jpl.nasa.gov/sbdb_query.api), oskulierende Bahnelemente:
    Hauptgürtel (MBA, OMB) H < 15, innerer Hauptgürtel (IMB) H < 17, Jupiter-Trojaner (TJN), Zentauren (CEN),
    transneptunische Objekte (TNO) vollständig, erdnahe Asteroiden (APO, AMO, ATE) H < 19.
    Abruf je Klasse: fields=pdes,a,e,i,om,w,ma,epoch,H,class&sb-class=<K>&sb-cdata={"AND":["H|LT|<h>"]}
  NASA/JPL Horizons (ssd.jpl.nasa.gov/api/horizons.api): Ortsvektoren der Sonden (ICRF, Sonne als Zentrum),
    Voyager 1 (-31), Voyager 2 (-32), Pioneer 10 (-23), Pioneer 11 (-24), New Horizons (-98), alle 10 Tage.

Aufruf: python3 -I tools/solar_belts.py <ordner mit MBA.json, IMB.json, … und probes_raw.json>
Ausgabe: data/belts.bin, data/belts.json, data/probes.json

belts.bin je Objekt 14 Byte: Uint16 × 6 (log a, e, i, Ω, ω, M; s. belts.json 'q'), danach Uint8 (H + 2) × 10,
Uint8 Klasse (0 Hauptgürtel, 1 Hilda, 2 Trojaner, 3 Zentaur, 4 TNO, 5 erdnah), zuerst alle Uint16, dann alle Uint8.
Reihenfolge: TNO, Zentauren, Trojaner, erdnahe, dann Hauptgürtel nach H (die hellsten zuerst; kleine Geräte zeichnen nur den Anfang).
"""
import json, math, os, struct, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LA0, LA1 = math.log10(0.3), math.log10(3000.0)
K = 0.9856076686   # mittlere Bewegung (°/Tag) bei a = 1 AE


def load(d, cls):
    p = os.path.join(d, cls + '.json')
    if not os.path.exists(p): return []
    j = json.load(open(p)); f = j['fields']; return [dict(zip(f, r)) for r in j['data']]


def main(d):
    rows = {c: load(d, c) for c in ('MBA', 'IMB', 'OMB', 'TJN', 'CEN', 'TNO', 'APO', 'AMO', 'ATE')}
    epochs = sorted({float(r['epoch']) for v in rows.values() for r in v}); E0 = max(set(epochs), key=lambda e: sum(1 for v in rows.values() for r in v if float(r['epoch']) == e))
    def code(c, a, e, i):
        if c in ('MBA', 'IMB', 'OMB'): return 1 if (3.7 < a < 4.2 and e < 0.3 and i < 20) else 0
        return {'TJN': 2, 'CEN': 3, 'TNO': 4}.get(c, 5)
    objs = []
    for c, v in rows.items():
        for r in v:
            try:
                a, e, i, om, w, ma, ep, H = (float(r[k]) for k in ('a', 'e', 'i', 'om', 'w', 'ma', 'epoch', 'H'))
            except (TypeError, ValueError): continue
            if not (0 <= e < 1) or a <= 0.3 or a > 3000: continue
            ma = (ma + K / a ** 1.5 * (E0 - ep)) % 360   # auf die gemeinsame Epoche (Zweikörperbahn)
            objs.append((code(c, a, e, i), H, a, e, i, om % 360, w % 360, ma))
    order = {4: 0, 3: 1, 2: 2, 5: 3, 1: 4, 0: 4}
    objs.sort(key=lambda o: (order[o[0]], o[1] if order[o[0]] == 4 else 0))
    u16, u8a, u8b = bytearray(), bytearray(), bytearray()
    q = lambda x, lo, hi: max(0, min(65535, int(round((x - lo) / (hi - lo) * 65535))))
    for (cl, H, a, e, i, om, w, ma) in objs:
        u16 += struct.pack('<6H', q(math.log10(a), LA0, LA1), q(e, 0, 1), q(i, 0, 180), q(om, 0, 360), q(w, 0, 360), q(ma, 0, 360))
        u8a.append(max(0, min(255, int(round((H + 2) * 10))))); u8b.append(cl)
    data = bytes(u16) + bytes(u8a) + bytes(u8b)
    open(os.path.join(ROOT, 'data/belts.bin'), 'wb').write(data)
    cnt = {k: sum(1 for o in objs if o[0] == v) for k, v in (('main', 0), ('hilda', 1), ('trojan', 2), ('centaur', 3), ('tno', 4), ('neo', 5))}
    meta = {'src': 'NASA/JPL Small-Body Database (Bahnelemente, Abruf 31.12.2026)', 'n': len(objs), 'epoch': E0, 'la': [LA0, LA1], 'count': cnt}
    json.dump(meta, open(os.path.join(ROOT, 'data/belts.json'), 'w'), separators=(',', ':'))
    print(len(objs), 'Objekte,', len(data), 'Byte; Epoche', E0, cnt)
    # Sonden: Bahn vereinfacht (Punkte, an denen die Richtung merklich dreht), letzter Punkt mit Geschwindigkeit
    P = json.load(open(os.path.join(d, 'probes_raw.json'))); out = []
    for pid, p in P.items():
        jd, pts = p['jd'], p['p']; keep = [0]
        for k in range(1, len(pts) - 1):
            a, b, c = pts[keep[-1]], pts[k], pts[k + 1]
            u = [b[j] - a[j] for j in range(3)]; v = [c[j] - b[j] for j in range(3)]
            nu, nv = math.sqrt(sum(x * x for x in u)), math.sqrt(sum(x * x for x in v))
            if nu < 1e-9 or nv < 1e-9: continue
            cosang = sum(u[j] * v[j] for j in range(3)) / nu / nv
            r = math.sqrt(sum(x * x for x in b))
            if cosang < math.cos(math.radians(0.6)) or nu > max(1.5, r * 0.03): keep.append(k)
        keep.append(len(pts) - 1)
        out.append({'id': pid, 'n': p['n'], 'jd': [round(jd[k], 1) for k in keep], 'p': [[round(x, 4) for x in pts[k]] for k in keep], 'v': [round(x, 7) for x in p['v']]})
        print(p['n'], len(keep), 'Punkte')
    # Heliosphäre: Form durch die vier Durchgänge der Voyager-Sonden gelegt
    #   Termination Shock: Voyager 1 am 16.12.2004 (Stone et al. 2005), Voyager 2 am 30.8.2007 (Stone et al. 2008)
    #   Heliopause: Voyager 1 am 25.8.2012 (Stone et al. 2013), Voyager 2 am 5.11.2018 (Stone et al. 2019)
    #   Anströmrichtung des interstellaren Gases (Nase): ekliptikal λ = 255,7°, β = 5,1° (IBEX, McComas et al. 2015)
    def at(pid, jd):
        J, X = P[pid]['jd'], P[pid]['p']
        k = max(i for i in range(len(J)) if J[i] <= jd); t = (jd - J[k]) / (J[k + 1] - J[k])
        return [X[k][j] + (X[k + 1][j] - X[k][j]) * t for j in range(3)]
    eps = math.radians(23.4392911); lam, bet = math.radians(255.7), math.radians(5.1)
    ne = [math.cos(bet) * math.cos(lam), math.cos(bet) * math.sin(lam), math.sin(bet)]
    nose = [ne[0], ne[1] * math.cos(eps) - ne[2] * math.sin(eps), ne[1] * math.sin(eps) + ne[2] * math.cos(eps)]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3)); nrm = lambda a: [x / math.sqrt(dot(a, a)) for x in a]
    X = {k: at(pid, jd) for k, (pid, jd) in {'ts1': ('-31', 2453355.5), 'ts2': ('-32', 2454342.5), 'hp1': ('-31', 2456164.5), 'hp2': ('-32', 2458427.5)}.items()}
    d1, d2 = nrm(X['hp1']), nrm(X['hp2']); diff = [d1[i] - d2[i] for i in range(3)]
    bvec = nrm([diff[i] - dot(diff, nose) * nose[i] for i in range(3)])
    shapes = {'hp': lambda c: math.sqrt(2 / (1 + c)), 'ts': lambda c: 1 + 1.3 * ((1 - c) / 2) ** 2}
    helio = {'nose': [round(x, 6) for x in nose], 'b': [round(x, 6) for x in bvec], 'cross': {k: [round(x, 3) for x in v] for k, v in X.items()}}
    for sname, f in shapes.items():
        u1, u2 = X[sname + '1'], X[sname + '2']; r1, r2 = math.sqrt(dot(u1, u1)), math.sqrt(dot(u2, u2)); u1, u2 = nrm(u1), nrm(u2)
        A1, A2 = r1 / f(dot(u1, nose)), r2 / f(dot(u2, nose)); s1, s2 = dot(u1, bvec), dot(u2, bvec)
        R0k = (A1 - A2) / (s1 - s2); R0 = A1 - R0k * s1
        helio[sname] = {'R0': round(R0, 2), 'k': round(R0k / R0, 4), 'r': [round(r1, 1), round(r2, 1)], 'ang': [round(math.degrees(math.acos(dot(u1, nose))), 1), round(math.degrees(math.acos(dot(u2, nose))), 1)]}
    print('Heliosphäre', helio)
    json.dump({'src': 'NASA/JPL Horizons, Ortsvektoren ICRF (Sonne), Abruf 31.12.2026; danach geradlinig fortgesetzt', 'probes': out, 'helio': helio},
              open(os.path.join(ROOT, 'data/probes.json'), 'w'), separators=(',', ':'), ensure_ascii=False)


if __name__ == '__main__':
    main(sys.argv[1])
