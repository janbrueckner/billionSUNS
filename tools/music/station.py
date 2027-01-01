"""billionSUNS – „Ferne Station“, Fassung 2: d-phrygisch → G-Dur, 50 bpm ohne spürbaren Puls, etwa 8½ Minuten.

Eigener Kern: Eine verlassene Station ruft. Das Signal (reiner Ton, rechts, weit weg) kommt in unregelmäßigen Abständen,
dazwischen nur Leere: trübe Rohre, ein Beben im Rumpf, einzelne Klaviertöne. Das Cello spielt echte kleine Melodien
(−1 Halbton = d-Moll-Pentatonik). Ab GLOCKE sucht eine ferne Posaune im Dunkeln, dann verstummt das Signal.
Schließlich antwortet links ein zweites, höheres, und mit ihm eine Trompete: Die Harmonie öffnet sich nach G-Dur.
Kein Metallophon, kein Klopfen, kein Glas.
"""
import numpy as np
from cine import curve, lp
from klang import Klang, bassgrund, basston, finde, luft, sp
from misch import ping, schlag, setzen
from misch5 import echo
from score import voice_progression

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
CELLO = [(*c[:6], c[6] + 3, c[7]) for c in CELLO]      # das Cello ist die Hauptstimme
SPUR = dict(
    leere=sp('rohr', lu=-26.5, kv=[(0, .5), (20, .9), (GLOCKE, .8), (STUMM - 4, 1), (STUMM + 8, .5), (ANTWORT - 4, .6), (ANTWORT + 6, 0)], lp=[(0, 700), (GLOCKE, 1500), (STUMM, 900), (ANTWORT, 1500)]),
    beben=sp('beben', lu=-30, kreis=(90, .6, .2), kv=[(0, 0), (30, .7), (CELLO_AB, .5), (GLOCKE - 4, .9), (GLOCKE + 20, .5), (STUMM - 6, 1.1), (STUMM + 4, .2), (STUMM + 30, .8), (ANTWORT - 8, .6), (ANTWORT + 4, 0)]),
    rumpf=sp('schiff', lu=-31, lp=[(0, 300), (STUMM, 450), (ANTWORT + 30, 900), (ENDE, 300)], kv=[(0, .3), (20, .8), (STUMM, 1), (ANTWORT, .5), (ANTWORT + 24, 1), (HEIM, .8), (ENDE - 8, .3), (ENDE, 0)]),
    weite=sp('wald', lu=-25.5, lp=[(0, 1500), (ANTWORT, 1500), (ANTWORT + 30, 5000), (HEIM - 10, 8000), (ENDE, 1800)], kv=[(ANTWORT - 6, 0), (ANTWORT + 10, .6), (336, .9), (HEIM - 6, 1.1), (HEIM + 16, .7), (ENDE - 6, .4), (ENDE + 1, 0)]),
    himmel=sp('himmel', lu=-29, kv=[(ANTWORT + 10, 0), (ANTWORT + 30, .6), (HEIM - 8, 1), (HEIM + 10, .7), (ENDE - 8, .4), (ENDE, 0)], lp=[(ANTWORT, 3000), (HEIM, 8000), (ENDE, 2500)]),
    traum=sp('traum', lu=-27, lp=[(0, 900), (GLOCKE, 1800), (STUMM, 700), (ANTWORT + 20, 3500), (ENDE, 1000)], kv=[(0, .4), (30, .7), (STUMM, .9), (STUMM + 12, .35), (ANTWORT, .5), (300, .9), (ENDE - 8, .5), (ENDE, 0)]),
    nah=sp('nah', lu=-23), weit=sp('weit', lu=-26, h1=.55, h2=.75),
    trompete=sp('trompete', lu=-25, h2=.8), posaune=sp('posaune', lu=-26, h2=.75),
    summ=sp('summ', lu=-30.5, kv=[(GLOCKE - 2, 0), (GLOCKE + 14, .6), (STUMM - 8, .9), (STUMM, 0), (ANTWORT + 14, 0), (ANTWORT + 36, .8), (HEIM - 8, 1), (HEIM + 30, 0)]),
    zurueck=sp('zurueck', lu=-28, umkehr=[(59, 64), (91, 96), (GLOCKE - 5, GLOCKE), (203, STUMM), (ANTWORT - 6, ANTWORT), (331, 336), (363, HEIM)]))
# Rufe (Schlag): unregelmäßig, vor der Stille immer seltener; Antworten ab ANTWORT
RUFE = [5, 16.5, 25, 40.5, 52, 60.5, 84, 101.5, 122, 141, 156.5, 173, 190.5, 203]
RUFE2 = [263, 278.5, 296, 319, 342, 366, 393]
ANTW = [270.5, 282, 299.5, 322.5, 346, 370, 397.5]



def akkord(b):
    return finde(AKK, b)


def build():
    s = Klang('station', TITEL, BPM, SPUR, AKK, 5)
    prev = None
    for i, (b, d, sym) in enumerate(AKK):
        prev = v = voice_progression([sym], 4, start=prev if b != ANTWORT else None)[0]
        s.akk.append((b, d, v))
        t = basston(sym)
        s.lang('rumpf', b, d, [t if t >= 41 else t + 12], vor=1.2)
        s.lang('traum', b, d, [v[0], v[2]], .55, 1.2)
        if b < ANTWORT:
            s.lang('leere', b, d, [v[0], v[1]], vor=1.4)
            s.lang('beben', b, d, [v[2], v[3]], .55, 1.8)
        else:
            s.lang('weite', b, d, v[1:], vor=1.2)
            s.lang('himmel', b, d, v[2:], .5, 1.4)
        if GLOCKE <= b < STUMM or ANTWORT + 16 <= b:
            s.lang('summ', b, d, [v[1], v[2]], .55, .4)
        for q in range(0, d, 16):                            # tiefe Oktave, alle 16 Schläge, wie ein fernes Atmen
            s.kl(b + q, t, .34 if b < ANTWORT else .4, 14, .7)
            s.kl(b + q + .1, t + 12, .26, 14, .7)
    m = lambda text, b0, v, **kw: s.melodie(text, b0, v, bogen=16, **kw)
    m('a5:3 bb5:1 a5:10', 44, .32)                           # Klavier: kleine, suchende Motive in den Pausen des Cellos
    m('d5:2 a4:1 bb4:9', 100, .33)
    m('d5:4 c5:2 bb4:2 | a4:8 | d5:4 bb4:2 a4:2 | g4:8 | g4:4 bb4:2 d5:2 | c5:6 a4:2 | g4:8', GLOCKE + 2, .38)
    m('a4:3 bb4:1 a4:2 g4:8', STUMM + 22, .28)
    m('a4:3 d5:9', STUMM + 50, .28)
    m('d5:3 e5:1 d5:2 b4:2 | g4:8 | b4:4 e5:2 g5:2 | e5:6 d5:2 | a4:4 d5:2 e5:2 | a5:4 g5:4 | b4:4 d5:4', 290, .4, okt=.45)
    m('g5:3 f#5:1 e5:2 d5:10 | b4:3 d5:1 g5:8', 348, .42, okt=.5)
    m('d5:3 e5:1 d5:2 b4:10', 380, .36)
    m('d5:3 b4:1 g4:12', 400, .3)
    for i, k in enumerate((31, 43, 50, 59, 62, 69)):
        s.kl(HEIM + i * .12, k, .42, 14)
    for b, k in ((97, 53), (128, 50), (150, 58), (166, 55), (181, 58), (198, 57), (238, 57)):      # Posaune sucht im Dunkeln
        s.blas('posaune', b, k, .6)
    for b, k in ((153, 65), (170, 70), (185, 67)):
        s.blas('trompete', b, k, .45)
    for b, k in ((284, 67), (301, 64), (317, 67), (333, 69), (349, 67), (365, 67), (378, 62), (398, 67)):   # Trompete antwortet
        s.blas('trompete', b, k, .6)
    for b, k in ((294, 55), (324, 55), (344, 55), (372, 50)):
        s.blas('posaune', b, k, .6)
    s.rueck()
    return s.fertig(ENDE)


def extra(n, spb):
    import random
    r = random.Random(3)
    ruf, antw = (np.zeros((n, 2), np.float32) for _ in range(2))
    A5, D5, D6, H5, G5 = 880, 587.33, 1174.66, 987.77, 783.99
    for i, b in enumerate(RUFE + RUFE2):
        g = (1 if b < 150 else .75 if b < STUMM else .9) * r.uniform(.8, 1)
        t = b * spb
        setzen(ruf, ping(A5, 5, .12), t, g * .8, .55)
        if b > 170 and b < STUMM and i % 2:                  # Signal bricht ab
            continue
        setzen(ruf, ping(D5, 6, .12), t + 1.26, g, .5)
    for b in ANTW:
        for j, (f, dt) in enumerate(((D6, 0), (H5, .84), (G5, 1.68))):
            setzen(antw, ping(f, 6, .1), b * spb + dt, (.4 if b < 275 else .7) * (1 - .1 * j), -.6)
    ruf, antw = lp(ruf, 1800), lp(antw, 2200)
    ruf = ruf + echo(ruf, 2.1, .5, 5)
    antw = antw + echo(antw, 2.1, .5, 5)
    g = bassgrund(n, spb, AKK, basston, [(0, .3), (14, .8), (STUMM, 1), (STUMM + 24, .6), (ANTWORT + 12, .9), (HEIM, .9), (ENDE - 4, 0)], .018)
    w = luft(n, spb, [(0, 420), (160, 600), (STUMM, 380), (ANTWORT + 20, 800), (ENDE, 400)], [(0, .7), (90, .8), (STUMM, 1.3), (ANTWORT, .8), (ANTWORT + 30, .35), (ENDE, .4), (ENDE + 7, 0)], -41, 7)
    b = np.zeros((n, 2), np.float32)
    for t, q in ((CELLO_AB, .05), (STUMM, .09), (ANTWORT, .09), (336, .06), (HEIM, .07)):
        setzen(b, schlag(60, 49 if t >= ANTWORT else 36.7, 8), t * spb, q)
    return dict(RUF=(ruf * .045, .3, .9), ANTWORT=(antw * .045, .3, .9), GRUND=(g, 0, 0), LUFT=(w, .2, .2), SCHLAG=(b, .15, .5))
