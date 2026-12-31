"""billionSUNS – „Leuchtfeuer“ neu: g-Moll → B-Dur, 76 bpm, gut 7 Minuten. Der hoffnungsvolle Schluss der Sammlung.

Eigener Kern: Alle acht Schläge streicht ein Lichtkegel vorbei: Flächen, Rauschen und Chor schwellen auf einer Seite an, blenden in der Mitte auf
und verschwinden auf der anderen, der nächste kommt zurück. Man hört das Leuchtfeuer erst weit entfernt, dann kommt man näher, der Kegel wird heller. Dazwischen
läuft eine gedämpfte Gitarre mit punktiertem Echo, darunter ein weicher Puls. Kurz vor dem Ziel (NEBEL) ist das Licht weg.
"""
import random

import numpy as np
from amb import Stueck
from cine import S, curve, hp
from misch import grund, schlag, setzen, wind
from score import chord, voice_progression

TITEL, BPM = 'Leuchtfeuer', 76
GIT, PULS, NAH, NEBEL, HAFEN, RUHE, ENDE = 32, 96, 224, 320, 368, 496, 544
M1 = ['Gm7', 'Ebmaj7', 'Bbadd9', 'Fsus4']
M2 = ['Gm7', 'Ebmaj7', 'Cm9', 'Dm7', 'Ebmaj7', 'Bb/D', 'Cm9', 'Fsus4']
D1 = ['Bbadd9', 'Ebmaj7', 'Gm7', 'F', 'Bb/D', 'Ebmaj7', 'Cm9', 'Fsus4']
N1 = ['Gbmaj7', 'Ebm9', 'Gbmaj7', 'Ebm9', 'Abadd9', 'Fsus4']
FORM = [(x, 8) for x in ['Gm7'] * 2 + ['Ebmaj7'] * 2 + M1 * 2 + M2 * 2 + D1 + D1[:4] + N1 + D1 * 2 + ['Ebmaj7', 'Bb/D', 'Cm9', 'Ebmaj7']] + [('Bbadd9', 16)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (2.0, 7.0, 170)
CELLO_HALL = (.4, .4)
CELLO = [(66, 'vc_mel', 55, 1.6, 10.6, 0, -28.5, -.1), (112.4, 'vc_wist', 55, 0, 11, 0, -28, -.1), (144.4, 'vc_awe', 67, 0, 12, 0, -27.5, -.1), (176.4, 'vc_wist', 62, 0, 12, 0, -28, -.1), (208.4, 'vc_mel', 67, 1, 6, 0, -28, -.1),
         (NAH + .4, 'vc_awe', 74, 0, 12, 0, -27, -.1), (NAH + 32.4, 'vc_wist', 74, 0, 12, 0, -26.5, -.1), (NAH + 64.4, 'vc_mel', 62, .6, 11.4, 0, -27, -.1),
         (NEBEL + 8.4, 'vc_wist', 46, 0, 6, 0, -28.5, -.1),
         (HAFEN + 1, 'vc_awe', 70, 0, 12.2, 0, -26, -.1), (HAFEN + 17, 'vc_mel', 74, .4, 9, 0, -26.5, -.1), (HAFEN + 33, 'vc_wist', 74, 0, 12, 0, -26, -.1), (HAFEN + 65, 'vc_awe', 74, 0, 12.2, 0, -25.5, -.1), (HAFEN + 81, 'vc_mel', 67, 1, 6, 0, -26, -.1), (HAFEN + 97, 'vc_mel', 62, .6, 11.4, 0, -27, -.1),
         (RUHE + 33, 'vc_awe', 46, 0, 9.2, 0, -28.5, -.1)]


def kegel(tief, spitze, a=0, e=544, breit=2.6):
    """Verlauf: je acht Schläge einmal aufblenden, Spitze auf Schlag 4 des Umlaufs"""
    out = []
    for b in range(0, 544, 8):
        g = spitze(b)
        out += [(b, tief * g), (b + 4 - breit / 2, .55 * g + tief * g * .4), (b + 4, g), (b + 4 + breit, tief * g * 1.3)]
    return [(b, v if a <= b < e else 0) for b, v in out]


HELL = lambda b: float(np.interp(b, [0, 32, 96, 224, NEBEL - 8, NEBEL, HAFEN - 8, HAFEN, HAFEN + 64, RUHE, ENDE - 16, ENDE], [1, .95, .8, .85, .95, .08, .2, .95, 1, .85, .8, .7]))
SPUR = dict(
    gitarre=dict(z='gitarre', lu=-30.5, pan=-.2, h1=.25, h2=.2, hp=85, echo=(.75, .42), lp=[(0, 900), (GIT, 1200), (PULS, 2200), (NAH, 3200), (NEBEL, 900), (HAFEN, 3200), (ENDE, 1400)]),
    strahl=dict(z='pad', lu=-14, h1=.3, h2=.35, kv=kegel(.12, HELL), kreis=(16, 1, .75), lp=[(0, 1500), (PULS, 1800), (NAH, 2600), (NEBEL, 500), (HAFEN, 3200), (ENDE, 900)]),
    strahl2=dict(z='css', art='streich', lu=-28.5, h1=.45, h2=.6, dunkel=1100, hell=5200, kv=kegel(.3, HELL, PULS), kreis=(16, 1, .75)),
    grundton=dict(z='csl', art='streich', lu=-31.5, pan=.1, h1=.4, h2=.35, dunkel=900, hell=3600,
                  kv=[(PULS + 20, 0), (PULS + 50, .5), (NAH, .8), (NEBEL - 4, .9), (NEBEL + 2, .35), (HAFEN - 4, .6), (HAFEN + 4, 1), (RUHE, .7), (ENDE - 6, 0)]),
    chor=dict(z='chor_ahh', art='streich', lu=-28.5, h1=.5, h2=.75, dunkel=2000, hell=7000,
              kv=kegel(.35, lambda b: HELL(b) if NAH + 28 <= b < NEBEL or HAFEN + 28 <= b < RUHE + 16 else 0), kreis=(16, .5, .75)),
    puls=dict(z='knock', lu=-33, pan=0, h1=.2, h2=.15, lp=[(0, 700), (ENDE, 700)]),
    tipp=dict(z='tap', lu=-40, pan=.4, h1=.3, h2=.2, hp=300),
    licht=dict(z='metall', lu=-36, pan=.3, h1=.45, h2=.6, hp=300, eq=[('shelf_hi', 4500, -5)], echo=(.75, .45)),
    bass=dict(z='upclose', lu=-30, pan=0, h1=.2, h2=.12, hp=34, eq=[('shelf_hi', 2500, -5)]))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('leuchtfeuer', TITEL, BPM)
    rnd = random.Random(76)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b not in (NEBEL, HAFEN) else None)[0]
        s.akk.append((b, d, prev))
        for k in prev:
            s.ton('strahl', b, k, d + .4, .5)
        r, pcs, bs = chord(sym)
        tief = next(k for k in range(34, 46) if k % 12 == bs)
        if b >= PULS:
            s.ton('bass', b, tief, d, .5)
            if not NEBEL <= b < HAFEN and b < RUHE:
                for q in ((3, 4.5, 6) if b >= NAH else (4.5,)):
                    s.ton('bass', b + q, tief + 12 if q != 4.5 else tief, 1.3, .36)
        if b % 16 == 8 and b >= PULS - 32 and not NEBEL <= b < HAFEN - 16 and b < ENDE - 16:     # Lichtpunkte, wenn der Kegel trifft
            for i, z in enumerate((3, 2, 3)):
                s.ton('licht', b + 4 + i * .75, prev[z] + 12, 2, .5 - .09 * i)
    FIG = [(0, None, None, 2, None, None, 1, None, 3, None, None, 2, None, None, 1, None),
           (0, None, 2, 3, None, 1, 2, None, 3, None, 4, 2, None, 3, 1, None),
           (0, 2, 3, None, 4, 2, 3, 1, 0, 2, 4, None, 5, 3, 2, 1)]
    for q in range(GIT * 4, (ENDE - 24) * 4):                # Gitarre: Sechzehntel, das Echo füllt die Lücken
        b = q / 4
        st = 0 if b < PULS else 1 if b < NAH + 32 else 2
        if NEBEL <= b < HAFEN or b >= RUHE:
            st = 0
        z = FIG[st][q % 16]
        if z is None or (st == 0 and rnd.random() < .12):
            continue
        v = s.lage(b)
        k = [v[0], v[1], v[2], v[3], v[1] + 12, v[2] + 12][z]
        s.ton('gitarre', b + rnd.uniform(-.012, .018), k, .3 if st else .7, (.52 if q % 16 == 0 else .4 if q % 4 == 0 else .33) * rnd.uniform(.86, 1.1))
    for b in range(PULS, RUHE):                              # weicher Puls: eins und drei-und
        if NEBEL <= b < HAFEN:
            continue
        if b % 4 == 0 or (b % 4 == 2 and b >= PULS + 64):
            s.ton('puls', b, 50, .4, .62 if b % 4 == 0 else .42)
        if b >= PULS + 64:
            for q, p in ((.5, .8), (.75, .3), (1.25, .2)):
                if rnd.random() < p:
                    s.ton('tipp', b + q, rnd.choice([52, 55, 59, 64]), .2, rnd.uniform(.3, .55))
    lin = lambda a, e, st, o=0: [(b, v[st] + o, d) for b, d, v in s.akk if a <= b < e]
    s.stimme('strahl2', lin(PULS, ENDE, 3), ein=1.4)
    s.stimme('grundton', lin(PULS + 16, ENDE, 1), ein=1.6)
    s.stimme('chor', s.text('d5:8 | c5:8 | d5:8 | bb4:8', NAH + 32) + s.text('d5:8 | d5:8 | d5:8 | c5:8', NAH + 64)
             + s.text('f5:8 | g5:8 | g5:8 | f5:8 | d5:8 | d5:8 | d5:8 | c5:8 | f5:8 | g5:8 | f5:8 | f5:8 | f5:8 | g5:8 | g5:8 | f5:8 | d5:8 | d5:8', HAFEN), ein=1.8)
    s.length = ENDE
    return s


def extra(n, spb):
    h = curve(n, [(b * spb, max(0, min(1.2, v))) for b, v in kegel(.03, HELL, breit=2) + [(552, 0)]])
    w = hp(wind(n, [(0, 900), (PULS * spb, 1000), (NAH * spb, 1300), (HAFEN * spb, 1700), (ENDE * spb, 600)], [(0, 1), (ENDE * spb, .8)], 21), 250)
    u = 2 * np.pi * (np.arange(n) / 44100 / spb / 16 + .75)
    p = (np.sin(u) * .85 + 1) * np.pi / 4
    w = w * h[:, None] * np.stack([np.cos(p), np.sin(p)], 1).astype(np.float32)
    g = np.zeros((n, 2), np.float32)
    F = {'G': 48.999, 'E': 38.891, 'B': 58.27, 'F': 43.654, 'C': 65.406, 'D': 36.708, 'A': 51.913}
    for f in set(F.values()):
        x = grund(n, [(f, .5), (2 * f, .1)], int(f))
        for b, d, sym in AKK:
            q = F['D'] if sym == 'Bb/D' else 46.249 if sym == 'Gbmaj7' else F[sym[0]]
            if q == f:
                g += x * curve(n, [(0, 0), (max(0, b * spb - .3), 0), (b * spb + .3, 1), ((b + d) * spb - .4, 1), ((b + d) * spb + .2, 0)])[:, None]
        if f == F['E']:
            y = grund(n, [(46.249, .5), (92.5, .1)], 8)
            for b, d, sym in AKK:
                if sym == 'Gbmaj7':
                    g += y * curve(n, [(0, 0), (b * spb - .3, 0), (b * spb + .5, 1), ((b + d) * spb - .4, 1), ((b + d) * spb + .3, 0)])[:, None]
    g *= curve(n, [(0, .2), (PULS * spb - 1, .3), (PULS * spb, .8), (NAH * spb, 1), (NEBEL * spb, .5), (HAFEN * spb, 1.1), (RUHE * spb, .7), (ENDE * spb, 0)])[:, None]
    s = np.zeros((n, 2), np.float32)
    for b, q, f in ((PULS, .07, 49), (NAH, .13, 58.27), (NEBEL, .15, 46.25), (HAFEN, .18, 58.27), (HAFEN + 64, .11, 58.27), (ENDE - 16, .10, 58.27)):
        setzen(s, schlag(70, f, 7), b * spb, q)
    return dict(KEGEL=(w * .4, .2, .3), GRUND=(g * .015, 0, 0), SCHLAG=(s, .15, .5))
