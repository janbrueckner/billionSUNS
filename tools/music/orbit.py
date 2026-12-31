"""billionSUNS – „Langsamer Orbit“ neu: E-lydisch, 60 bpm ohne Takt, etwa 9½ Minuten.

Eigener Kern: Jede Stimme ist ein Mond auf eigener Bahn. Sie spielt immer dieselben ein oder zwei Töne, aber jede mit anderer
Umlaufzeit (19, 23, 29, 31, 37, 41 Schläge) und wandert dabei hörbar im Kreis. Dadurch begegnen sich die Töne immer neu, nichts wiederholt
sich genau. Drei Glocken laufen im Verhältnis 1 : 2 : 4 wie die Jupitermonde Io, Europa und Ganymed. Nur der tiefe
Ton darunter wechselt ganz selten und färbt alles um. Keine Akkordfolge, keine Melodie, kein Puls.
"""
import random

import numpy as np
from amb import Stueck
from cine import curve
from misch import grund, schlag, setzen
from score import kn

TITEL, BPM = 'Langsamer Orbit', 60
ENDE = 568
AKK = [(0, 160, 'Emaj9'), (160, 112, 'C#m7'), (272, 96, 'F#sus4'), (368, 80, 'Badd9'), (448, 120, 'Emaj9')]
TIEF = {0: 40, 160: 37, 272: 42, 368: 35, 448: 40}
RAUM = (3.0, 11.0, 140)
CELLO_HALL = (.45, .6)
CELLO = [(74, 'vc_wist', 58, 0, 11, -2, -29, .3), (127, 'vc_mel', 54, .4, 12, -2, -29, -.3), (190, 'vc_awe', 61, 0, 9.9, -2, -28.5, .3), (243, 'vc_mel', 68, .4, 10.4, 0, -29.5, -.3),
         (300, 'vc_awe', 66, .6, 12.4, 0, -28.5, .3), (347, 'vc_mel', 73, 1.4, 11, 0, -29.5, -.3), (398, 'vc_awe', 78, 0, 12.6, 0, -29.5, .3), (470, 'vc_awe', 70, 0, 12, -2, -29, -.3), (520, 'vc_mel', 42, 0, 7, -2, -29.5, .2)]
# Monde: Name → Zustand, Lautheit, Umlauf, erster Durchgang, Töne [(Versatz, Ton, Dauer)], Verlauf, Startwinkel
MONDE = dict(
    m1=('csl', -31.5, 23, 12, [(0, 'g#3', 12)], [(10, 0), (30, .5), (200, .8), (380, 1), (470, .8), (545, 0)], 0),
    m2=('chor_mmm', -33, 31, 46, [(0, 'b4', 11), (12, 'g#4', 9)], [(40, 0), (70, .6), (300, 1), (460, .9), (540, 0)], .3),
    m3=('css', -34, 37, 66, [(0, 'd#5', 14)], [(60, 0), (90, .5), (280, .8), (400, 1), (480, .6), (540, 0)], .55),
    m4=('csl', -32.5, 29, 88, [(0, 'c#4', 13)], [(80, 0), (110, .5), (300, .9), (440, .9), (520, 0)], .8),
    m5=('hviolin', -39, 41, 105, [(0, 'g#5', 16), (18, 'f#5', 12)], [(100, 0), (140, .5), (330, .8), (450, .9), (550, 0)], .15),
    m6=('css', -35, 19, 280, [(0, 'f#4', 9)], [(275, 0), (310, .6), (420, .9), (480, 0)], .4),
    m7=('chor_ahh', -33.5, 43, 296, [(0, 'd#5', 13), (15, 'c#5', 14)], [(290, 0), (330, .6), (400, 1), (470, .5), (500, 0)], .65))
SPUR = {k: dict(z=z, art='streich', lu=lu, h1=.45, h2=.7, dunkel=1300, hell=5000, kv=kv, kreis=(t * 2, .85, w)) for k, (z, lu, t, _, _, kv, w) in MONDE.items()}
SPUR.update(
    tief=dict(z='vc_frozen', art='streich', lu=-31, h1=.35, h2=.35, dunkel=600, hell=2200, kv=[(0, 0), (24, .6), (160, .6), (272, .8), (400, 1), (470, .6), (555, 0)]),
    hauch=dict(z='feltpad', lu=-33, h1=.45, h2=.6, hp=60, kreis=(61, .6, .5), lp=[(0, 800), (272, 1600), (400, 2400), (ENDE, 700)]),
    io=dict(z='metall', lu=-36, h1=.5, h2=.8, hp=200, eq=[('shelf_hi', 3500, -7)], kreis=(17, .9, 0), echo=(1.7, .45)),
    europa=dict(z='gitarre', lu=-34, h1=.5, h2=.7, hp=80, eq=[('shelf_hi', 4000, -3)], kreis=(34, .8, .25), echo=(2.3, .45)),
    ganymed=dict(z='felt', lu=-33, h1=.45, h2=.6, hp=40, kreis=(68, .6, .5)),
    schale=dict(z='bowl', lu=-37, h1=.3, h2=.7, cent=-376, kreis=(97, .5, .1)))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('orbit', TITEL, BPM)
    rnd = random.Random(4)
    for b, d, sym in AKK:
        s.akk.append((b, d, [TIEF[b]]))
    def passt(b, k):
        """In den Abschnitten auf Fis und H wird Gis zu Ais, das färbt lydisch"""
        return k + 2 if akkord(b) in ('F#sus4',) and k % 12 == 9 else k
    for name, (_, _, t, b0, toene, kv, _) in MONDE.items():
        z, ende, b = [], kv[-1][0], b0
        while b < ende:
            for v, k, d in toene:
                if b + v + 4 < ende:
                    z.append((b + v, passt(b, kn(k)), min(d, ende - b - v)))
            b += t
        s.stimme(name, z, ein=4)
    s.stimme('tief', [(b, TIEF[b], d) for b, d, _ in AKK], ein=5)
    for name, t, b0, ks in (('io', 8.5, 20, ('b5', 'f#5')), ('europa', 17, 20, ('g#4', 'e4')), ('ganymed', 34, 20, ('e3', 'b2'))):
        i, b = 0, b0
        while b < ENDE - 22:
            if not (name == 'io' and (b < 88 or (i % 4 == 3))):
                s.ton(name, b + rnd.uniform(-.04, .06), kn(ks[i % 2]), t * .9, rnd.uniform(.38, .5))
                if name == 'europa':
                    s.ton(name, b + .55 + rnd.uniform(0, .1), kn(ks[i % 2]) + 7 if ks[i % 2] == 'e4' else kn('b4'), t * .8, rnd.uniform(.28, .38))
                if name == 'ganymed':
                    s.ton(name, b + .3, kn(ks[i % 2]) + 12, t * .9, .3)
            i += 1
            b += t
    b = 2.0
    while b < ENDE - 30:
        for i, k in enumerate(('e3', 'b3', 'f#4', 'g#4') if rnd.random() < .5 else ('e3', 'b3', 'c#4', 'f#4')):
            s.ton('hauch', b + i * rnd.uniform(1, 2.4), kn(k), 15, rnd.uniform(.35, .5))
        b += rnd.choice([21, 25, 27])
    for b in (0, 113, 226, 339, 452, 536):
        s.ton('schale', b, 60, 12, .45)
    s.length = ENDE
    return s


def extra(n, spb):
    y = np.zeros((n, 2), np.float32)
    F = {40: 82.407, 37: 69.296, 42: 92.499, 35: 61.735}
    for b, d, _ in AKK:
        f = F[TIEF[b]]
        g = grund(n, [(f, .5), (f / 2, .45)], int(f))
        y += g * curve(n, [(0, 0), (max(0, b - 5), 0), (b + 6, 1), (b + d - 5, 1), (b + d + 6 if b + d < ENDE else ENDE - 1, 0)])[:, None]
    t = np.zeros((n, 2), np.float32)
    for b, f, q in ((0, 41.2, .09), (160, 34.65, .1), (272, 46.25, .1), (368, 61.7, .1), (448, 41.2, .13)):
        setzen(t, schlag(60, f, 9), b, q)
    return dict(GRUND=(y * curve(n, [(0, .4), (60, .7), (380, 1), (ENDE, .6)])[:, None] * .016, 0, 0), SCHLAG=(t, .15, .6))
