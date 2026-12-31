"""billionSUNS – „Ferne Station“ neu: d-phrygisch → G-Dur, 50 bpm ohne spürbaren Puls, etwa 8½ Minuten.

Eigener Kern: Eine verlassene Station ruft. Das Signal (reiner Ton, rechts, weit weg) kommt in unregelmäßigen Abständen,
dazwischen leise Mechanik, ein Metallophon als ferne Glocke und das Cello mit echten kleinen Melodien (−1 Halbton =
d-Moll-Pentatonik). In der Mitte verstummt das Signal. Dann antwortet links ein zweites, höheres, und die Harmonie
öffnet sich nach G-Dur: Rufe und Antworten greifen ineinander.
"""
import random

import numpy as np
from amb import Stueck
from cine import curve, hp, lp
from misch import grund, ping, schlag, setzen, wind
from misch5 import echo
from score import mel, voice_progression

TITEL, BPM = 'Ferne Station', 50
CELLO_AB, GLOCKE, STUMM, ANTWORT, HEIM, ENDE = 64, 144, 208, 272, 368, 416
FORM = ([('Dm', 32), ('Ebmaj7', 16), ('Dm', 16)] + [('Dm', 16), ('Ebmaj7', 16), ('Cm9', 16), ('Dm', 16), ('Ebmaj7', 16)]
        + [('Bbmaj7', 16), ('Gm9', 16), ('Ebmaj7', 16), ('Dsus4', 16)] + [('Dm', 32), ('Ebmaj7#11', 16), ('Dsus4', 16)]
        + [('Gadd9', 16), ('Cmaj7', 16), ('Em9', 16), ('Dsus4', 16), ('Gadd9', 16), ('Cmaj7', 16), ('Gadd9', 48)])
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (2.2, 9.0, 150)
CELLO_HALL = (.4, .5)
CELLO = [(70, 'vc_wist', 46, 0, 12.4, -1, -27.5, -.15), (88, 'vc_mel', 56, 0, 5.4, -1, -27.5, -.15), (110, 'vc_wist', 49, 0, 12, -1, -27.5, -.15), (128, 'vc_mel', 58, 0, 4.9, -1, -28, -.15),
         (177, 'vc_wist', 58, 0, 11, -1, -28, -.15), (216, 'vc_mel', 42, 0, 12, -1, -27.5, -.1), (242, 'vc_mel', 47, 0, 11.8, -1, -29, -.1),
         (283, 'vc_wist', 63, 0, 12, 1, -26.5, -.12), (305, 'vc_awe', 68, 0, 12.4, 1, -26, -.12), (331, 'vc_wist', 68, 0, 12, 1, -26, -.12), (354, 'vc_mel', 66, 0, 11.5, 1, -27, -.12),
         (381, 'vc_wist', 51, 0, 8.6, 1, -27.5, -.12)]
SPUR = dict(
    hauch=dict(z='feltpad', lu=-31, h1=.45, h2=.5, hp=60, kv=[(0, .3), (30, .8), (STUMM, .9), (STUMM + 20, .4), (ANTWORT, .5), (300, 1), (HEIM, .8), (ENDE, .5)],
               lp=[(0, 700), (GLOCKE, 1100), (STUMM, 500), (ANTWORT + 20, 1500), (ENDE, 700)]),
    glocke=dict(z='metall', lu=-34.5, pan=.18, h1=.5, h2=.7, hp=200, eq=[('shelf_hi', 3500, -7)], echo=(1.5, .5)),
    rauch=dict(z='vc_tasto', art='streich', lu=-32.5, pan=-.3, h1=.45, h2=.5, dunkel=1300, hell=4200,
               kv=[(30, 0), (46, .55), (62, .3), (82, .6), (GLOCKE, .5), (190, .75), (STUMM, .35), (250, .7), (ANTWORT, .5), (310, .8), (HEIM, .6), (ENDE - 6, 0)]),
    rauch2=dict(z='vc_tasto', art='streich', lu=-33.5, pan=.3, h1=.45, h2=.5, dunkel=1300, hell=4200,
                kv=[(78, 0), (94, .5), (GLOCKE, .5), (194, .7), (STUMM, .3), (ANTWORT, .4), (316, .8), (HEIM, .6), (ENDE - 8, 0)]),
    summ=dict(z='chor_mmm', art='streich', lu=-34, pan=.25, h1=.5, h2=.8, dunkel=1800, hell=5000,
              kv=[(GLOCKE - 2, 0), (GLOCKE + 14, .6), (STUMM - 8, .8), (STUMM + 6, 0), (ANTWORT + 14, 0), (ANTWORT + 36, .7), (350, .95), (HEIM + 20, 0)]),
    ferne=dict(z='css', art='streich', lu=-33.5, pan=-.05, h1=.5, h2=.6, dunkel=1300, hell=4200,
               kv=[(ANTWORT, 0), (ANTWORT + 20, .5), (350, .9), (HEIM, .6), (ENDE - 10, 0)]),
    mech=dict(z='tap', lu=-38, pan=-.5, h1=.4, h2=.35, hp=260, echo=(.75, .35)),
    mech2=dict(z='knock', lu=-36, pan=.45, h1=.35, h2=.5, lp=[(0, 700), (ENDE, 700)]),
    glas=dict(z='glas', lu=-40, pan=-.35, h1=.4, h2=.85, lp=[(0, 3600), (ENDE, 3600)], echo=(1.25, .55)))
# Rufe (Schlag): unregelmäßig, vor der Stille immer seltener; Antworten ab ANTWORT
RUFE = [5, 16.5, 25, 40.5, 52, 60.5, 84, 101.5, 122, 141, 156.5, 173, 190.5, 203]
RUFE2 = [263, 278.5, 296, 319, 342, 366, 393]
ANTW = [270.5, 282, 299.5, 322.5, 346, 370, 397.5]


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('station', TITEL, BPM)
    rnd = random.Random(5)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b != ANTWORT else None)[0]
        s.akk.append((b, d, prev))
        for t in range(0, d, 16):
            for q, k in enumerate(prev):                       # Klavierfläche: Töne tropfen nacheinander herein
                s.ton('hauch', b + t + q * rnd.uniform(.5, 1.1), k, 15 - q, rnd.uniform(.4, .55))
            s.ton('hauch', b + t, {'Dm': 38, 'Ebmaj7': 39, 'Cm9': 36, 'Bbmaj7': 46, 'Gm9': 43, 'Dsus4': 38, 'Ebmaj7#11': 39, 'Gadd9': 43, 'Cmaj7': 36, 'Em9': 40}[sym], 15, .5)
    L = {b: (v, d) for b, d, v in s.akk}
    s.stimme('rauch', [(b, v[0], d) for b, (v, d) in L.items() if b >= 32], ein=4)
    s.stimme('rauch2', [(b + 2, v[2], d) for b, (v, d) in L.items() if b >= 80], ein=4)
    def glocke(text, b, v=.5, tr=0):
        for a, k, d, _ in mel(text)[0]:
            s.ton('glocke', b + a + rnd.uniform(-.06, .1), k + tr, d, v * rnd.uniform(.85, 1.08))
    glocke('a4:3 bb4:1 a4:6', 46, .4)
    glocke('d5:2 a4:1 bb4:7', 100, .42)
    glocke('d5:4 c5:2 bb4:2 | a4:8 | d5:4 bb4:2 a4:2 | g4:8 | g4:4 bb4:2 d5:2 | c5:6 a4:2 | g4:8', GLOCKE + 2, .5)
    glocke('a4:3 bb4:1 a4:2 g4:4', STUMM + 22, .32)
    glocke('d5:3 e5:1 d5:2 b4:2 | g4:8 | c5:4 e5:2 g5:2 | d5:6 b4:2 | b4:4 d5:2 e5:2 | f#5:8 | a4:4 d5:4', 290, .45)
    glocke('g5:3 f#5:1 e5:2 d5:10 | b4:3 d5:1 g4:8', 348, .42)
    glocke('d5:3 e5:1 d5:2 b4:8', 400, .34)
    s.stimme('summ', s.text('d5:16 | bb4:16 | g4:16 | a4:16', GLOCKE) + s.text('g4:16 | b4:16 | a4:16 | b4:16 | g4:16 | b4:24', ANTWORT + 16), ein=4)
    s.stimme('ferne', s.text('d5:16 | e5:16 | g5:16 | a5:16 | b5:16 | g5:16 | d5:16 | b4:26', ANTWORT), ein=4)
    b = 3.0
    while b < ENDE - 30:                                       # Mechanik in kleinen Grüppchen
        still = STUMM - 6 < b < STUMM + 40
        if not still and rnd.random() < (.5 if b < ANTWORT else .3):
            for i in range(rnd.choice([1, 2, 3, 3, 5])):
                s.ton('mech', b + i * rnd.choice([.25, .25, .375]), rnd.choice([48, 52, 55, 59, 64, 67]), .2, rnd.uniform(.25, .7))
        if not still and rnd.random() < .28:
            s.ton('mech2', b + 1.5, rnd.choice([50, 53, 57]), .4, rnd.uniform(.35, .6))
        if rnd.random() < .22:
            s.ton('glas', b + 2.7, rnd.choice([48, 52, 57, 59]), 1, rnd.uniform(.3, .6))
        b += rnd.uniform(3.5, 7.5)
    s.length = ENDE
    return s


def extra(n, spb):
    from cine import S
    r = random.Random(3)
    ruf, antw = (np.zeros((n, 2), np.float32) for _ in range(2))
    A5, D5, D6, H5, G5 = 880, 587.33, 1174.66, 987.77, 783.99
    for i, b in enumerate(RUFE + RUFE2):
        g = (1 if b < 150 else .75 if b < STUMM else .9) * r.uniform(.8, 1)
        t = b * spb
        setzen(ruf, ping(A5, 5), t, g * .9, .55)
        setzen(ruf, ping(A5, 5), t + .42, g * .6, .55)
        if b > 170 and b < STUMM and i % 2:                    # Signal bricht ab
            continue
        setzen(ruf, ping(D5 if b < 280 or b > 390 else D6 / 1, 6), t + 1.26, g, .5)
    for b in ANTW:
        for j, (f, dt) in enumerate(((D6, 0), (H5, .42), (G5, 1.26))):
            setzen(antw, ping(f, 6), b * spb + dt, (.45 if b < 275 else .8) * (1 - .1 * j), -.6)
    ruf, antw = lp(ruf, 2600), lp(antw, 3000)
    ruf = ruf + echo(ruf, 2.1, .5, 5)
    antw = antw + echo(antw, 2.1, .5, 5)
    g = grund(n, [(73.416, .5), (36.708, .4), (110.0, .1)])
    h = grund(n, [(97.999, .4), (48.999, .5), (146.83, .1)], 9)
    k1 = curve(n, [(0, .25), (16, .8), (STUMM * spb, 1), ((STUMM + 30) * spb, .6), (262 * spb, .7), (274 * spb, 0)])
    k2 = curve(n, [(0, 0), (268 * spb, 0), (286 * spb, .8), (HEIM * spb, .8), (ENDE * spb, 0)])
    luft = hp(wind(n, [(0, 420), (200, 600), (300, 420), (500, 500)], [(0, .5), (100, .8), (STUMM * spb, 1.1), (290 * spb, .6), (ENDE * spb, .3), (ENDE * spb + 10, 0)], 7), 200)
    b = np.zeros((n, 2), np.float32)
    for t, q in ((0, .05), (CELLO_AB, .06), (GLOCKE, .07), (STUMM, .12), (ANTWORT, .10), (336, .07)):
        setzen(b, schlag(60, 49 if t >= ANTWORT else 36.7, 8), t * spb, q)
    return dict(RUF=(ruf * .062, .3, .8), ANTWORT=(antw * .062, .3, .8), GRUND=(g * k1[:, None] * .02 + h * k2[:, None] * .02, 0, 0),
                LUFT=(luft * .045, .2, .2), SCHLAG=(b, .15, .5))
