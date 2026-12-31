"""billionSUNS – „Pulsar“: f-Moll, 83,97 bpm, gut 8 Minuten. Das rein elektronische Stück, ohne eine einzige Aufnahme.

Eigener Kern: Der hellste Radiopulsar am Nordhimmel, PSR B0329+54, dreht sich alle 0,7145 Sekunden einmal. Genau das ist hier der
Grundschlag. Seinen Puls hört man am Anfang allein: ein kurzes Rauschen mit schwachem Vor- und Nachläufer, wie im Radioteleskop. Daraus
wachsen Bass, zwei Sequenzen (7 und 5 Sechzehntel gegen den Vierertakt), Flächen und künstliche Stimmen. In der Mitte setzt der Puls aus
(STILLE). Am Ende wird er langsamer, wie jeder Pulsar, der Energie verliert.
"""
import random
from multiprocessing import Pool

import numpy as np
from amb import Stueck
from cine import S, curve, eq, hp, loud, lp, smooth
from elektro import adsr, band, bauch, flaeche, glocke, hz, korn, leitton, osz, zupf
from misch import schlag, setzen, wind
from misch5 import db, echo
from score import chord, mel, voice_progression

TITEL, BPM = 'Pulsar', 60 / .714520
SEQ, BASS, VOLL, STILLE, WIEDER, WEIT, AUS, ENDE = 48, 96, 160, 288, 352, 416, 544, 640
FORM = [(x, 16) for x in ('Fm9', 'Fm9', 'Dbmaj7', 'Fm9', 'Dbmaj7', 'Bbm9')] \
    + [(x, 16) for x in ('Fm9', 'Dbmaj7', 'Bbm9', 'Csus4')] \
    + [(x, 16) for x in ('Fm9', 'Abadd9', 'Dbmaj7', 'Eb6', 'Fm9', 'Bbm9', 'Dbmaj7', 'Csus4')] \
    + [(x, 16) for x in ('Gbmaj7#11', 'Gbmaj7#11', 'Bbm9', 'Csus4')] \
    + [(x, 16) for x in ('Fm9', 'Dbmaj7', 'Bbm9', 'Eb6')] \
    + [(x, 16) for x in ('Abadd9', 'Eb/G', 'Fm9', 'Dbmaj7', 'Abadd9', 'Eb/G', 'Dbmaj7', 'Dbmaj7')] \
    + [(x, 16) for x in ('Fm9', 'Dbmaj7', 'Fm9', 'Dbmaj7')] + [('Fm9', 32)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (1.6, 7.0, 180)
ABRISS = [(STILLE - .9, STILLE)]
SPUR, CELLO = {}, []


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('pulsar', TITEL, BPM)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b not in (STILLE, WIEDER) else None)[0]
        s.akk.append((b, d, prev))
    s.length = ENDE
    return s


def umlaeufe():
    """Zeitpunkte (in Schlägen) aller Pulse; ab ENDE − 48 dreht er sich langsamer"""
    out, b, d = [], 0.0, 1.0
    while b < ENDE + 6:
        out.append(b)
        if b >= ENDE - 48:
            d *= 1.035
        b += d
    return out


def kv(n, spb, pts):
    return curve(n, [(b * spb, v) for b, v in pts])[:, None]


def schicht(a):
    name, n, spb = a
    s, rnd = build(), random.Random(hash(name) % 1000 if False else sum(map(ord, name)))
    y = np.zeros((n, 2), np.float32)
    t = np.arange(n) / 44100
    if name == 'RADIO':                                      # der Pulsar selbst: Vorläufer, Hauptpuls, Nachläufer
        bank = [[korn(620, 1.5, .018, i), korn(780, 1.7, .03, i + 50), korn(560, 1.5, .022, i + 90)] for i in range(12)]
        r = np.random.default_rng(5)
        for b in umlaeufe():
            if STILLE - .5 <= b < WIEDER - 32:
                continue
            m = bank[r.integers(12)]
            g = r.uniform(.6, 1.15)                          # echte Pulse schwanken von Umlauf zu Umlauf
            for x, dt, q in zip(m, (-.022, 0, .026), (.22, 1, .4)):
                setzen(y, x, max(0, b * spb + dt), g * q * r.uniform(.7, 1.2), r.uniform(-.15, .15))
        y = y + echo(y, 1.5 * spb, .42, 5)
        rausch = lp(hp(np.random.default_rng(2).standard_normal((n, 2)).astype(np.float32), 500), 1500) * (.7 + .3 * np.sin(2 * np.pi * t / 11.3))[:, None].astype(np.float32)
        y = y + rausch * .02 * kv(n, spb, [(0, 1.4), (BASS, .5), (STILLE - 2, .3), (STILLE + 4, 1.6), (WIEDER, .4), (ENDE, 1.2)])
        return y * kv(n, spb, [(0, 1), (SEQ, .9), (VOLL, .45), (STILLE, .5), (STILLE + 32, 1), (WIEDER + 8, .5), (AUS, .5), (ENDE - 60, 1), (ENDE, 1)]), -34, .35, .6
    if name == 'TIEFPULS':
        x, z = bauch(98, 43.65), bauch(80, 41, .6, .1, 3)
        for b in umlaeufe():
            i = int(round(b))
            if b < 16 or STILLE - .5 <= b < WIEDER or b > ENDE - 8:
                continue
            stark = i % 4 == 0 or (i % 4 == 2 and VOLL <= b)
            if stark:
                setzen(y, x, b * spb, 1 if i % 4 == 0 else .8)
                if i % 16 == 8 and VOLL <= b < AUS:
                    setzen(y, z, (b + 1.75) * spb, .45)
            elif b < BASS or b > AUS + 32:
                setzen(y, z, b * spb, .35)
        return y * kv(n, spb, [(16, .22), (SEQ, .4), (BASS, .5), (VOLL - 4, .6), (VOLL, .9), (STILLE, .95), (WIEDER, .6), (WEIT - 2, .75), (WEIT, 1), (AUS, .85), (AUS + 40, .5), (ENDE, .2)]), -32, .04, .05
    if name == 'BASS':
        for b0, d, sym in AKK:
            if b0 < BASS or STILLE <= b0 < WIEDER or b0 >= AUS + 32:
                continue
            k = next(q for q in range(29, 41) if q % 12 == chord(sym)[2])
            for t0 in range(0, d, 8):
                for q, L, o, v in ((0, 2.4, 0, 1), (2.75, 1, 0, .7), (4.5, 1.2, 0, .8), (6, .7, 12, .5), (7, .8, 7 if (k + 7) % 12 in chord(sym)[1] else 0, .6)):
                    if b0 < VOLL and q in (6, 7):
                        continue
                    m = S(L * spb + .4)
                    u = np.arange(m) / 44100
                    auf = float(np.interp(b0 + t0, [BASS, VOLL, STILLE, WIEDER, WEIT, AUS], [180, 420, 520, 260, 620, 220]))
                    c = auf * (.7 + 1.5 * np.exp(-u / .16))
                    f = hz(k + o)
                    w = (.8 * osz(f, c, 'saege', .6, .2) + .5 * osz(f * 1.004, c, 'puls', .4, .6)) * .7 + 1.0 * np.sin(2 * np.pi * f * u)
                    setzen(y, (w * adsr(m, .006, .5, .55, .08, L * spb))[:, None].astype(np.float32) * np.ones((1, 2), np.float32), (b0 + t0 + q) * spb, v)
        return eq(band(y, 1.6), 'peak', 220, -2, .9) * kv(n, spb, [(BASS, .4), (VOLL - 8, .6), (VOLL, .85), (STILLE - 4, 1), (WIEDER, .5), (WEIT - 4, .7), (WEIT, 1), (AUS, .7), (AUS + 32, .4)]), -30, .05, .04
    if name in ('LAUF7', 'LAUF5'):
        sieben = name == 'LAUF7'
        zelle = [0, None, 2, 3, None, 1, 4] if sieben else [5, None, 3, None, 4]
        a, e = (SEQ, ENDE - 40) if sieben else (VOLL, AUS + 32)
        for q in range(a * 4, e * 4):
            b = q / 4
            z = zelle[q % len(zelle)]
            if z is None or STILLE - 1 <= b < STILLE + (24 if sieben else 64):
                continue
            if rnd.random() < float(np.interp(b, [SEQ, SEQ + 40, AUS, ENDE - 40], [.55, .05, .05, .75])):
                continue
            v = s.lage(b)
            k = [v[0], v[1], v[2], v[3], v[1] + 12, v[2] + 12][z]
            auf = float(np.interp(b, [SEQ, BASS, VOLL, STILLE - 8, STILLE, WIEDER, WEIT, 500, AUS, ENDE - 40], [350, 600, 1000, 2100, 420, 800, 1500, 2600, 1300, 320]))
            auf *= 1 + .35 * np.sin(2 * np.pi * b / 37)
            c = float(STUFE[np.argmin(np.abs(np.log(STUFE / auf)))])
            x = zupf(k + (0 if sieben else 12), c, 2.0 if q % 4 == 0 else 1.1, .55 if sieben else .4, .9, 'saege' if sieben else 'puls')
            setzen(y, x, b * spb + rnd.uniform(0, .006), (1 if q % len(zelle) == 0 else .68) * rnd.uniform(.85, 1.05), .3 * np.sin(b / 5) if sieben else -.35 + .2 * np.sin(b / 3))
        y = y + echo(y, .75 * spb, .4 if sieben else .5, 5)
        return y * kv(n, spb, [(SEQ, .15), (SEQ + 32, .7), (VOLL, .9), (STILLE - 2, 1), (STILLE + 20, .3), (WIEDER, .6), (WEIT, 1), (AUS, .9), (ENDE - 44, .25)]), -29.5 if sieben else -32, .35, .4
    if name in ('FLAECHE', 'STIMMEN'):
        st = name == 'STIMMEN'
        for i, (b, d, v) in enumerate(s.akk):
            if st and not (STILLE - 32 <= b < WIEDER + 16 or WEIT <= b < AUS + 32):
                continue
            if not st and b < 32:
                continue
            m = S(d * spb + 5)
            u = b + np.arange(m) / 44100 / spb
            if st:
                fc = np.interp(u, [STILLE - 32, STILLE, WIEDER, WEIT, AUS], [900, 2600, 1800, 3200, 1500])
                for j, k in enumerate((v[1], v[2], v[3])):
                    form = 'uoao'[(i + j) % 4]
                    setzen(y, flaeche(k + (12 if j == 2 and b >= WEIT else 0), d * spb, fc, form, 5, 14, i, 2.2, 2.5, .1), b * spb, .8, (-.4, .4, 0)[j])
            else:
                fc = np.interp(u, [0, SEQ, BASS, VOLL, STILLE - 4, STILLE, WIEDER, WEIT, 500, AUS, ENDE], [240, 380, 520, 800, 1500, 340, 560, 1400, 2300, 900, 260])
                fc = fc * (1 + .3 * np.sin(2 * np.pi * u / 23))
                for j, k in enumerate(v):
                    setzen(y, flaeche(k, d * spb, fc, 'saege', 5, 12, i, 2.0, 2.5, .35), b * spb, (.8, 1, 1, .9)[j], (-.6, .6, -.3, .3)[j])
        if st:
            y = hp(y, 180)
            return y * kv(n, spb, [(STILLE - 32, .3), (STILLE - 4, .8), (STILLE + 4, 1), (WIEDER, .8), (WIEDER + 20, 0), (WEIT - 4, 0), (WEIT + 12, .8), (500, 1), (AUS, .7), (AUS + 40, 0)]), -30.5, .4, .7
        return eq(hp(y, 90), 'peak', 1600, 3, .6) * kv(n, spb, [(32, 0), (BASS, .7), (VOLL, .8), (STILLE - 2, 1), (STILLE, .7), (WIEDER, .7), (WEIT, 1), (AUS, .8), (ENDE - 10, .5), (ENDE, 0)]), -29.5, .3, .35
    if name == 'GESANG':                                     # gleitender Sinus-Dreieck-Ton, sehr weit hinten
        q = []
        for b0, txt in ((VOLL + 32, 'r:4 c5:4 eb5:4 c5:3 bb4:1 | ab4:12 f4:4 | g4:8 bb4:8 | c5:14'), (STILLE + 6, 'f5:10 db5:6 | bb4:12 r:4 | c5:10 db5:6 | c5:14'),
                        (WEIT + 1, 'c5:6 eb5:6 ab5:4 | g5:10 eb5:6 | f5:6 g5:2 ab5:4 c6:4 | ab5:10 f5:6'), (WEIT + 65, 'c6:8 bb5:4 ab5:4 | g5:8 bb5:8 | ab5:6 f5:6 eb5:4 | f5:14'),
                        (AUS + 34, 'c5:8 ab4:8 | f4:14')):
            q += [(b0 + b, k, d * .96, .8) for b, k, d, _ in mel(txt)[0]]
        y = leitton(q, n, spb, 1500)
        y = y + echo(y, 1.5 * spb, .4, 5)
        return y, -31, .4, .8
    if name == 'GLOCKEN':
        b = 26.0
        while b < ENDE - 6:
            v = s.lage(b)
            dicht = 1.0 if STILLE <= b < WIEDER or b < SEQ else .55
            if rnd.random() < dicht:
                for i in range(rnd.choice([1, 1, 2, 3])):
                    k = rnd.choice(v) + rnd.choice([12, 24])
                    setzen(y, glocke(k, 3.5, rnd.uniform(.5, 1.8), rnd.choice([3.5, 2.0, 5.02])), (b + i * .75) * spb, rnd.uniform(.35, .9), rnd.uniform(-.8, .8))
            b += rnd.choice([3.25, 4.5, 5.75, 7])
        y = y + echo(y, 1.25 * spb, .5, 6)
        return lp(y, 7000), -36.5, .4, .8
    if name == 'STAUB':                                      # Zischeln und Knistern statt Schlagzeug
        hut = [korn(7000, 1.5, .012 + .004 * (i % 3), 200 + i) for i in range(8)]
        lang = [korn(7500, 1.6, .05, 300 + i) for i in range(4)]
        knack = [korn(f, 1.25, .004, 400 + i) for i, f in enumerate((1800, 2600, 3900, 5200, 1200))]
        for q in range(BASS * 4, (AUS + 24) * 4):
            b = q / 4
            if STILLE - 1 <= b < WIEDER + 16:
                continue
            voll = b >= VOLL
            if q % 4 == 2:
                setzen(y, lang[q // 4 % 4], b * spb, .5 if voll else .25, .15)
            elif voll and rnd.random() < .7:
                setzen(y, hut[q % 8], b * spb + (.012 if q % 2 else 0), (.42 if q % 2 == 0 else .28) * rnd.uniform(.6, 1.1), rnd.uniform(-.5, .5))
            if rnd.random() < .1:
                for i in range(rnd.choice([1, 2, 4])):
                    setzen(y, rnd.choice(knack), (b + i * .125) * spb, rnd.uniform(.5, 1.3), rnd.uniform(-.9, .9))
            if voll and q % 32 == 28 and rnd.random() < .6:   # kurzer Stotterer vor der neuen Zeile
                for i in range(6):
                    setzen(y, hut[i], (b + i / 12) * spb, .2 + .08 * i, -.6 + .24 * i)
        return y * kv(n, spb, [(BASS, .3), (VOLL, .8), (STILLE, 1), (WIEDER, .5), (WEIT, 1), (AUS, .7), (AUS + 24, 0)]), -35.5, .2, .12
    if name == 'SOG':                                        # Rauschen saugt in die neuen Abschnitte
        w = wind(n, [(0, 500), (n / 44100, 500)], [(0, 1), (n / 44100, 1)], 9)
        hell = wind(n, [(0, 2600), (n / 44100, 2600)], [(0, 1), (n / 44100, 1)], 11)
        pts = [(0, 0)]
        for b in (VOLL, STILLE, WIEDER, WEIT, AUS):
            pts += [(b - 14, 0), (b - .6, 1), (b, .0)]
        y = (w * .6 + hell * .7) * kv(n, spb, pts + [(ENDE, 0)])
        for b, f, q in ((BASS, 43.65, .5), (VOLL, 43.65, .8), (STILLE, 46.25, 1.3), (WIEDER, 43.65, .8), (WEIT, 51.9, 1), (AUS, 43.65, .7)):
            setzen(y, schlag(80, f, 8), b * spb, q * .35)
        return y, -33, .25, .5


STUFE = np.geomspace(250, 4500, 14)
SCHICHTEN = ('FLAECHE', 'STIMMEN', 'RADIO', 'TIEFPULS', 'BASS', 'LAUF7', 'LAUF5', 'GESANG', 'GLOCKEN', 'STAUB', 'SOG')


def extra(n, spb):
    t = np.arange(n) / 44100 / spb
    p = np.concatenate([[b for b in umlaeufe() if 16 <= b < STILLE - 1 or b >= WIEDER], [1e9]])     # Flächen und Bass weichen dem Puls
    seit = t - np.concatenate([[-9], p])[np.searchsorted(p, t, side='right')]
    duck = (1 - .42 * np.exp(-np.maximum(seit, 0) / .28) * curve(n, [(0, 0), (BASS * spb, .3), (VOLL * spb, 1), (AUS * spb, .8), (ENDE * spb, 0)]))
    duck = smooth(duck, .008)[:, None].astype(np.float32)
    out = {}
    with Pool(5) as pool:
        for name, (y, lu, h1, h2) in zip(SCHICHTEN, pool.imap(schicht, [(k, n, spb) for k in SCHICHTEN])):
            y = y * db(lu - loud(y))
            out[name] = (y * duck if name in ('FLAECHE', 'STIMMEN', 'BASS', 'LAUF7') else y, h1, h2)
    return out
