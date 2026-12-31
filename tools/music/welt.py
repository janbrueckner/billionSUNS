"""billionSUNS – „Kleine Welt“ neu: F-Dur, wiegender 6/8-Takt, 56 bpm (punktierte Viertel), gut 6 Minuten.

Eigener Kern: das heitere, kleine Stück der Sammlung. Ein Planet, den man in einer Minute umrundet: Gitarre mit Wiegenfigur,
gezupfte Streicher als Bass, ein Metallophon als Spieldose mit der Melodie und Fingertippen auf Holz. Das Cello singt nur zweimal.
In der Mitte (NACHT) dreht sich die Welt auf die Schattenseite: Des-Dur, die Spieldose läuft langsamer und halb so dicht.
"""
import random

import numpy as np
from amb import Stueck
from cine import curve
from misch import grund
from score import chord, kn, voice_progression

TITEL, BPM = 'Kleine Welt', 56
E = 1 / 3                                                  # ein Achtel
A, B, A2, NACHT, TAG, FEST, SCHLUSS, ENDE = 16, 80, 112, 176, 224, 288, 320, 352
HA = ['Fadd9', 'C/E', 'Dm7', 'Bbmaj7', 'F/A', 'Gm7', 'Bbmaj7', 'Csus4']
HB = ['Dm7', 'Am7', 'Bbmaj7', 'F/A', 'Gm7', 'Dm7', 'Bbmaj7', 'Csus4']
HN = ['Dbmaj7', 'Bbm7', 'Gbmaj7', 'Absus4', 'Dbmaj7', 'Csus4']
FORM = [(x, 4) for x in ('Fadd9', 'Bbmaj7', 'Fadd9', 'Csus4')] + [(x, 4) for x in HA * 2] + [(x, 4) for x in HB] + [(x, 4) for x in HA * 2] + [(x, 8) for x in HN] \
    + [(x, 4) for x in HA * 2] + [(x, 4) for x in HB] + [(x, 4) for x in ('Fadd9', 'Bbmaj7', 'Fadd9', 'Bbmaj7')] + [('Fadd9', 16)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (1.5, 4.5, 190)
CELLO_HALL = (.4, .2)
CELLO = [(B + .3, 'vc_awe', 69, 0, 8, 0, -27.5, .2), (B + 9, 'vc_awe', 62, 0, 7.6, 0, -27.5, .2), (B + 17.5, 'vc_mel', 74, .5, 7.5, 0, -28, .2),
         (FEST + .3, 'vc_awe', 74, 0, 7.6, 0, -26.5, .2), (FEST + 9, 'vc_mel', 69, 0, 7.6, 0, -26.5, .2), (FEST + 17.5, 'vc_awe', 67, 0, 7.8, 0, -27, .2),
         (NACHT + 33, 'vc_wist', 65, 5, 10.6, 0, -29, .2), (SCHLUSS + 17, 'vc_wist', 57, 0, 9.4, 0, -29.5, .2)]
SPUR = dict(
    gitarre=dict(z='gitarre', lu=-28.5, pan=-.28, h1=.3, h2=.12, hp=75, eq=[('shelf_hi', 4500, -1)], kv=[(0, 1), (NACHT, 1), (NACHT + 6, .7), (TAG - 4, .7), (TAG, 1), (ENDE, .9)]),
    dose=dict(z='metall', lu=-27.5, pan=.22, h1=.4, h2=.35, hp=250, eq=[('shelf_hi', 5000, -3)], echo=(1, .22)),
    holz=dict(z='arp', lu=-32.5, pan=.42, h1=.35, h2=.25, hp=110),
    bass=dict(z='pizz', lu=-30.5, pan=.02, h1=.25, h2=.1, hp=45),
    tipp=dict(z='tap', lu=-39, pan=-.45, h1=.3, h2=.12, hp=200),
    klopf=dict(z='knock', lu=-37, pan=.3, h1=.25, h2=.1, lp=[(0, 1400), (ENDE, 1400)]),
    oben=dict(z='hviolin', art='streich', lu=-38, pan=.35, h1=.45, h2=.5, dunkel=2600, hell=7000,
              kv=[(B - 2, 0), (B + 8, .6), (A2 - 2, .3), (A2 + 34, .5), (NACHT, .4), (NACHT + 10, 1), (TAG - 4, .8), (TAG + 6, .3), (FEST, .8), (SCHLUSS, .6), (ENDE - 4, 0)]),
    warm=dict(z='csl', art='streich', lu=-31.5, pan=-.1, h1=.4, h2=.25, dunkel=1000, hell=3800,
              kv=[(B - 4, 0), (B + 4, .6), (A2 + 4, .3), (NACHT - 6, .6), (NACHT + 6, .8), (TAG, .4), (FEST - 2, .9), (SCHLUSS - 4, .9), (SCHLUSS + 10, .4), (ENDE - 4, 0)]),
    warm2=dict(z='csl', art='streich', lu=-32.5, pan=.15, h1=.4, h2=.25, dunkel=1000, hell=3800,
               kv=[(A2 + 30, 0), (NACHT - 6, .5), (NACHT + 6, .7), (TAG, .3), (FEST - 2, .8), (SCHLUSS - 4, .8), (SCHLUSS + 8, 0)]))
# Melodien in Achteln: Ton:Länge
MA = 'c5:3 a4:2 c5:1 g4:6 | f5:3 e5:2 c5:1 d5:6 | c5:2 f5:1 a5:3 g5:2 f5:1 d5:3 | d5:3 f5:2 d5:1 c5:6'
MA2 = 'c5:3 a4:2 c5:1 g5:6 | a5:3 g5:2 e5:1 f5:6 | f5:2 g5:1 a5:3 bb5:2 a5:1 g5:3 | f5:3 d5:2 f5:1 g5:6'
MB = 'a5:3 f5:3 e5:4 c5:2 | d5:3 f5:3 c5:6 | bb4:2 d5:1 g5:3 f5:4 a5:2 | f5:3 d5:3 g5:6'
MN = 'f5:6 ab5:6 | f5:9 db5:3 | bb5:6 f5:6 | eb5:12 | f5:6 c6:6 | g5:12'


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def lies(text):
    b, out = 0, []
    for tok in text.replace('|', ' ').split():
        k, d = tok.split(':')
        out.append((b, kn(k), int(d)))
        b += int(d)
    return out


def build():
    s = Stueck('welt', TITEL, BPM)
    rnd = random.Random(7)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b not in (A, NACHT, TAG) else None)[0]
        s.akk.append((b, d, prev))

    def ton(name, b, k, d, v, sp=.018):
        s.ton(name, b + rnd.uniform(-sp, sp * 1.4), k, d, v * rnd.uniform(.86, 1.1))

    def dose(text, b0, v=.5, dehn=1, tr=0, doppel=False):
        for a, k, d in lies(text):
            ton('dose', b0 + a * E * dehn, k + tr, d * E * dehn, v * (1.1 if a % 6 == 0 else .92))
            if doppel:
                ton('holz', b0 + a * E * dehn, k + tr - 12, d * E, v * .8)
    for b, d, v in s.akk:                                    # Gitarre: Wiegenfigur, sechs Achtel, jede zweite etwas anders
        nacht = NACHT <= b < TAG
        for t in range(0, d, 2):
            if b >= SCHLUSS + 16 and t > 2:
                break
            fig = [0, 2, 3, 1, 3, 2] if (b + t) % 4 == 0 else [0, 1, 3, 2, 3, 1]
            if nacht:
                fig = [0, None, 2, 3, None, 1]
            for i, z in enumerate(fig):
                if z is None or (i == 5 and rnd.random() < .25) or (b < 8 and i in (1, 4)):
                    continue
                ton('gitarre', b + t + i * E, v[z], 1.4, .5 if i == 0 else .42 if i == 3 else .34)
    for b, d, sym in AKK:                                    # gezupfter Bass: eins und das vorletzte Achtel
        if not A + 32 <= b < SCHLUSS + 16:
            continue
        r, pcs, bs = chord(sym)
        t = next(k for k in range(36, 48) if k % 12 == bs)
        for q in range(0, d, 2):
            ton('bass', b + q, t if q % 4 == 0 else t + 12 if t < 41 else t, .8, .6)
            if not NACHT <= b < TAG:
                ton('bass', b + q + 1 + E * (1 if q % 4 else 2), next((k for k in range(t + 5, t + 13) if k % 12 in pcs), t), .5, .4)
    dose(MA, A, .44)
    dose(MA2, A + 32, .5)
    dose(MB, B, .46, tr=0)
    dose(MA, A2, .5, doppel=True)
    dose(MA2, A2 + 32, .52, doppel=True)
    dose(MN, NACHT, .42, dehn=2)
    dose(MA, TAG, .44)
    dose(MA2, TAG + 32, .54, doppel=True)
    dose(MB, FEST, .54, doppel=True)
    dose('c5:3 a4:2 c5:1 f5:6 | d5:3 bb4:2 d5:1 c5:6', SCHLUSS, .42)
    dose('c5:4 a4:4 c5:4 f5:12 | a5:6 c6:18', SCHLUSS + 8, .36)
    for b, d, v in s.akk:                                    # Marimba: kleine Gegenbewegung in den freien Achteln
        if (A2 + 32 <= b < NACHT) or (TAG + 32 <= b < SCHLUSS) or B <= b < A2:
            for t in range(0, d):
                for i in (1, 2):
                    if rnd.random() < (.75 if i == 2 else .4):
                        ton('holz', b + t + i * E, v[(t + i) % 4] + 12, .4, .34)
    for b in range(A2, SCHLUSS):                             # Fingertippen
        if NACHT - 2 <= b < TAG + 16:
            continue
        for i, p in ((0, .5), (1, .3), (2, .9), ) if b % 2 else ((1, .55), (2, .7)):
            if rnd.random() < p:
                ton('tipp', b + i * E, rnd.choice([52, 55, 59, 64]), .2, .6 if i == 2 else .38)
        if b % 2 == 0:
            ton('klopf', b, 50, .4, .5)
    s.stimme('oben', s.text('a5:8 | f5:8 | g5:8 | g5:8', B) + s.text('c6:16 | d6:16', A2 + 32) + s.text('ab5:8 | f5:8 | bb5:8 | ab5:8 | c6:8 | g5:8', NACHT)
             + s.text('c6:8 | c6:8 | d6:8 | g5:8', TAG + 32) + s.text('a5:8 | c6:8 | d6:8 | g5:8 | c6:8 | d6:8 | c6:14', FEST), ein=2)
    lin = lambda a, e, st: [(b, v[st], d) for b, d, v in s.akk if a <= b < e]
    s.stimme('warm', lin(B, ENDE, 0), ein=1)
    s.stimme('warm2', lin(A2 + 32, SCHLUSS + 16, 1), ein=1)
    s.length = ENDE
    return s


def extra(n, spb):
    g = grund(n, [(69.296, .5), (34.648, .3)])              # nur auf der Nachtseite
    k = curve(n, [(0, 0), (NACHT * spb - 1, 0), (NACHT * spb + 5, 1), ((NACHT + 7) * spb, .8), ((NACHT + 9) * spb, 0), ((NACHT + 31) * spb, 0), ((NACHT + 34) * spb, .8), ((NACHT + 38) * spb, .7), ((NACHT + 40) * spb, 0)])
    return dict(GRUND=(g * k[:, None] * .010, 0, 0))
