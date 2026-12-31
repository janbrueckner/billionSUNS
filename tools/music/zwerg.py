"""billionSUNS – „Weißer Zwerg“ neu: Passacaglia, h-Moll → D-Dur, 3/4, 66 bpm, etwa 7½ Minuten.

Eigener Kern: dieselbe Basslinie (H A G Fis E G A Fis, 8 × 2 Takte) läuft zehnmal. Jede Runde kommt eine Stimme dazu:
Harfe allein – Walzerbewegung – Cello – tiefer Streicherchoral – Geigenlied – Summchor und zweites Cello. In Runde 7
fehlt der Bass, nur Chor und hohe Streicher schweben. Danach dieselbe Linie, die jetzt in D-Dur ankommt.
"""
import random

import numpy as np
from amb import Stueck
from cine import curve
from misch import grund, schlag, setzen
from score import mel, voice_progression

TITEL, BPM = 'Weißer Zwerg', 66
R = 48                                   # Schläge je Runde
MOLL = ['Bm', 'D/A', 'Gmaj7', 'D/F#', 'Em9', 'Gmaj7', 'Aadd9', 'F#sus4']
DUR = ['Bm7', 'D/A', 'Gadd9', 'D/F#', 'Em9', 'Gmaj7', 'Asus4', 'Dadd9']
BASS = [47, 45, 43, 42, 40, 43, 45, 42]
BASS_D = [47, 45, 43, 42, 40, 43, 45, 38]
STILL, HELL, ENDE = 6 * R, 7 * R, 10 * R + 12
AKK = [(r * R + i * 6, 6, (MOLL if r < 7 else DUR)[i]) for r in range(10) for i in range(8)] + [(10 * R, 12, 'Dadd9')]
RAUM = (2.6, 6.5, 140)
ABRISS = [(STILL - 1.5, STILL)]
CELLO_HALL = (.35, .3)
CELLO = [  # Runde 3: Cello allein über der Harfe
         (2 * R + .5, 'vc_wist', 54, 0, 8.9, 0, -27.5, .15), (2 * R + 12.5, 'vc_wist', 50, 0, 10.5, 0, -27.5, .15), (2 * R + 24.5, 'vc_awe', 52, 0, 9.8, 0, -27, .15), (2 * R + 36.5, 'vc_awe', 57, 0, 9.6, 0, -27, .15),
         (3 * R + .5, 'vc_wist', 62, 0, 12, 0, -27, .15), (3 * R + 24.5, 'vc_wist', 67, 0, 9.5, 0, -27, .15), (3 * R + 36.5, 'vc_mel', 64, 0, 4.6, 0, -28, .15),
         (4 * R + 12.5, 'vc_awe', 50, 0, 10.6, 0, -28, .15), (4 * R + 36.5, 'vc_awe', 45, 0, 7, 0, -28, .15),
         # Runde 6: zwei Celli
         (5 * R + .5, 'vc_awe', 66, 0, 12.4, 0, -26, .22), (5 * R + 12.5, 'vc_awe', 71, 0, 9, 0, -26, .22), (5 * R + 24.5, 'vc_awe', 67, 0, 10.4, 0, -25.5, .22), (5 * R + 36.5, 'vc_awe', 69, 0, 6.2, 0, -25.5, .22),
         (5 * R + 6, 'vc_awe', 57, 0, 6.4, 0, -28.5, -.25), (5 * R + 18.5, 'vc_wist', 54, 0, 5.5, 0, -28.5, -.25), (5 * R + 30.5, 'vc_mel', 50, .8, 5.6, 0, -28.5, -.25),
         # Dur: das Cello steigt über alles
         (8 * R + .5, 'vc_awe', 74, 0, 12, 0, -26.5, .12), (8 * R + 13, 'vc_awe', 71, 0, 11, 0, -26.5, .12), (8 * R + 24.5, 'vc_mel', 71, 0, 7.4, 0, -26.5, .12), (8 * R + 42.5, 'vc_wist', 66, 0, 6, 0, -27, .12),
         (9 * R + 12.5, 'vc_wist', 62, 0, 12, 0, -28, .12), (9 * R + 36, 'vc_awe', 57, 0, 5.8, 0, -29, .12), (9 * R + 42.5, 'vc_wist', 54, 0, 8.9, 0, -28.5, .12)]
_dur = [(HELL - 2, 0), (HELL + 12, .7), (8 * R, .95), (9 * R, .6), (9 * R + 36, .3), (ENDE - 6, 0)]
SPUR = dict(
    harfe=dict(z='harp', lu=-29, pan=-.12, h1=.4, h2=.3, hp=55, eq=[('shelf_hi', 3500, -3)],
               kv=[(0, .9), (4 * R, 1), (STILL - 2, 1), (HELL, .85), (9 * R, .9), (ENDE, .8)]),
    harfe2=dict(z='harp', lu=-34, pan=.3, h1=.45, h2=.45, hp=140, eq=[('shelf_hi', 3500, -4)], echo=(1.5, .4)),
    pad=dict(z='pad', lu=-34, h1=.4, h2=.35, kv=[(0, 0), (R, .4), (5 * R, 1), (STILL, .3), (HELL, .7), (8 * R, 1.2), (9 * R, .7), (ENDE, 0)],
             lp=[(0, 450), (5 * R, 1200), (STILL, 500), (HELL, 1000), (8 * R + 30, 2200), (ENDE, 500)]),
    choral=dict(z='csl', art='streich', lu=-30.5, pan=-.15, h1=.4, h2=.3, dunkel=1100, hell=3600,
                kv=[(3 * R - 2, 0), (3 * R + 12, .45), (4 * R, .6), (5 * R, .7), (STILL - 6, 1), (STILL - 1.5, .9), (STILL, 0)] + _dur),
    choral2=dict(z='csl', art='streich', lu=-31, pan=.18, h1=.4, h2=.3, dunkel=1100, hell=3600,
                 kv=[(3 * R + 10, 0), (3 * R + 24, .45), (4 * R, .6), (5 * R, .7), (STILL - 6, 1), (STILL - 1.5, .9), (STILL, 0)] + _dur),
    lied=dict(z='css', art='streich', lu=-29.5, pan=-.08, h1=.45, h2=.4, dunkel=1500, hell=4600,
              kv=[(4 * R - 2, 0), (4 * R + 6, .55), (5 * R, .7), (STILL - 6, 1), (STILL - 1.5, .85), (STILL, .35), (HELL - 8, .5), (HELL + 4, .65), (8 * R, .95), (8 * R + 36, .8), (9 * R, .5), (9 * R + 14, 0)]),
    summ=dict(z='chor_mmm', art='streich', lu=-30, pan=.2, h1=.5, h2=.5, dunkel=2200, hell=6500,
              kv=[(5 * R - 2, 0), (5 * R + 12, .6), (STILL - 4, .9), (STILL, .7), (STILL + 24, .95), (HELL, .6), (8 * R, .8), (9 * R, .6), (9 * R + 26, 0)]),
    licht=dict(z='chor_ahh', art='streich', lu=-29.5, pan=-.1, h1=.5, h2=.6, dunkel=2200, hell=6500,
               kv=[(STILL - 2, 0), (STILL + 10, .6), (HELL - 6, .8), (HELL + 3, 0), (8 * R - 2, 0), (8 * R + 10, .75), (9 * R - 6, .7), (9 * R + 4, 0)]))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('zwerg', TITEL, BPM)
    s.meter = 3
    rnd = random.Random(9)
    prev, lagen = None, []
    for i, (b, d, sym) in enumerate(AKK):
        prev = voice_progression([sym], 4, start=prev if i % 16 else None)[0]
        lagen.append(prev)
        s.akk.append((b, d, prev))
        for k in prev[:3]:
            s.ton('pad', b, k, d, .5)
    zupf = lambda b, k, v, d=5: s.ton('harfe', b + rnd.uniform(-.02, .04), k, d, v * rnd.uniform(.88, 1.06))
    for i, (b, d, _) in enumerate(AKK):
        r, j, v = i // 8, i % 8, lagen[i]
        if r == 6:                                     # Runde ohne Bass
            continue
        bas = (BASS if r < 7 else BASS_D)[j] if r < 10 else 38
        zupf(b, bas, .62 if r else .5, 6)
        if r in (0, 1, 9, 10):
            zupf(b + .06, bas + 12, .32, 6)
        else:
            zupf(b + .04, bas - 12 if bas - 12 >= 28 else bas + 12, .4, 6)
        if r == 0 and j % 2:                            # ein einzelner Ton antwortet
            zupf(b + 3, v[2], .34)
        if r == 10:
            for q, k in enumerate((50, 57, 62, 66, 69, 76)):
                zupf(b + .35 * q + .3, k, .42 - .03 * q, 9)
        elif r in (1, 2, 9):                            # Walzer: 2 und 3
            for t, ks in ((1, v[:2]), (2, v[1:3]), (4, v[:2]), (5, v[2:3])):
                if r == 9 and t in (2, 5) and j > 3:
                    continue
                for q, k in enumerate(ks):
                    zupf(b + t + q * .05, k, .33 if t < 3 else .28, 3)
        elif r:                                         # gebrochene Achtel, Welle über zwei Takte
            zelle = [0, 1, 2, 3, 2, 1, 0, 2, 3, 2, 1] if r % 2 else [1, 2, 3, 2, 1, 0, 1, 3, 2, 3, 1]
            for q, z in enumerate(zelle):
                if r in (3, 7) and q % 4 == 3:
                    continue
                zupf(b + .5 + q * .5, v[z], (.24 + .1 * (z == 3)) * (1.15 if r in (5, 8) else 1), 2.5)
        if r in (4, 5, 7, 8) and j % 2 == 1:            # hohe Tropfen
            for q, k in enumerate((v[3] + 12, v[2] + 12, v[1] + 12)[:rnd.choice([2, 3])]):
                s.ton('harfe2', b + 3 + q * .75 + rnd.uniform(-.02, .03), k, 3, .36 - .05 * q)
    teil = lambda r0, r1, st: [(b, lagen[i][st], d) for i, (b, d, _) in enumerate(AKK) if r0 * R <= b < r1 * R]
    kurz = lambda t: [(b, k, d if b + d < STILL or b >= STILL else d - 1.5) for b, k, d in t]
    s.stimme('choral', kurz(teil(3, 6, 0)) + teil(7, 10, 0) + [(10 * R, lagen[-1][0], 6)], ein=1.6)
    s.stimme('choral2', kurz([(b + (3 if b % R else 0) * 0, k, d) for b, k, d in teil(3, 6, 1)]) + teil(7, 10, 1) + [(10 * R, lagen[-1][1], 6)], ein=1.6)
    moll = 'b4:4 d5:2 | a4:6 | g4:4 b4:2 | a4:6 | g4:4 f#4:2 | b4:6 | c#5:4 e5:2 | c#5:6'
    moll2 = 'd5:4 f#5:2 | e5:4 d5:2 | b4:6 | d5:4 f#5:2 | g5:4 f#5:2 | d5:6 | e5:4 a5:2 | f#5:4.5'
    dur = 'd5:6 | f#5:4 e5:2 | d5:6 | a5:6 | g5:4 f#5:2 | d5:6 | e5:4 d5:2 | f#5:6'
    dur2 = 'f#5:4 a5:2 | a5:6 | b5:4 a5:2 | f#5:6 | g5:4 b5:2 | b5:4 a5:2 | e5:4 d5:2 | f#5:6'
    s.stimme('lied', s.text(moll, 4 * R) + s.text(moll2, 5 * R) + s.text('f#5:12 | b5:12 | g5:12 | a5:6 f#5:6', STILL) + s.text(dur, HELL) + s.text(dur2, 8 * R)
             + s.text('f#5:6 | d5:6', 9 * R), ein=1.1)
    s.stimme('summ', s.text('d4:6 | f#4:6 | d4:6 | f#4:6 | g4:6 | f#4:6 | e4:6 | f#4:4.5', 5 * R) + s.text('d4:6 | f#4:6 | g4:6 | f#4:6 | g4:6 | f#4:6 | e4:6 | f#4:6', STILL)
             + s.text('d4:6 | f#4:6 | d4:6 | f#4:6 | g4:6 | f#4:6 | e4:6 | f#4:6', HELL) + s.text('f#4:6 | a4:6 | b4:6 | a4:6 | g4:6 | f#4:6 | e4:6 | f#4:6', 8 * R)
             + s.text('f#4:6 | f#4:6 | d4:6 | d4:6', 9 * R), ein=1.8)
    s.stimme('licht', s.text('b4:4 d5:2 | a4:6 | d5:4 b4:2 | a4:6 | b4:4 d5:2 | d5:6 | c#5:4 b4:2 | c#5:6', STILL)
             + s.text('d5:6 | d5:4 e5:2 | d5:6 | d5:4 f#5:2 | e5:6 | d5:4 b4:2 | d5:4 e5:2 | d5:6', 8 * R), ein=1.3)
    assert abs(mel(moll)[1] - R) < 1e-6
    s.length = ENDE
    return s


def extra(n, spb):
    from cine import S
    g = grund(n, [(61.735, .5), (30.868, .3)])       # H, nur in den ersten Runden
    k = curve(n, [(0, 0), (12 * spb, .6), (3 * R * spb, .9), (5 * R * spb, 1), ((STILL - 1.5) * spb, 1), (STILL * spb, 0)])
    d = grund(n, [(73.416, .5), (36.708, .3)], 8)
    k2 = curve(n, [(0, 0), (HELL * spb, 0), ((HELL + 6) * spb, .7), (8 * R * spb, 1), (9 * R * spb, .7), (ENDE * spb, 0)])
    b = np.zeros((n, 2), np.float32)
    for r, q in ((3, .06), (4, .08), (5, .11), (7, .13), (8, .13)):
        setzen(b, schlag(64, 36.7 if r > 6 else 30.9, 6), r * R * spb, q)
    for r in (4, 5, 8):                               # ganz leiser Pulsschlag auf jeder Zwei-Takt-Eins
        for i in range(1, 8):
            setzen(b, schlag(58, 41, 1.6), (r * R + i * 6) * spb, .035)
    return dict(GRUND=(g * k[:, None] * .013 + d * k2[:, None] * .013, 0, 0), SCHLAG=(b, .15, .35))
