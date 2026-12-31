"""billionSUNS – „Lichtminuten“ neu: D-Dur → F-Dur → D-Dur, 72 bpm. Dauert so lange wie das Licht von der Sonne zur Erde.

Eigener Kern: 8 Minuten 19 Sekunden Lichtlaufzeit. Der Lichtblitz startet bei 0:00, erreicht bei 3:13 Merkur, bei 6:01
Venus und bei 8:19 die Erde. Eine gezupfte Figur (Pizzicato) wird von einem zweiten Instrument (Marimba) gespiegelt; je weiter das
Licht reist, desto später kommt der Spiegel zurück: erst ½ Schlag, am Ende 4 Schläge. Alles bewegt sich nach vorn.
"""
import random

import numpy as np
from amb import Stueck
from cine import curve
from misch import grund, schlag, setzen
from score import chord, voice_progression

ERDE, MERKUR, VENUS = 600, 232, 434
TITEL, BPM = 'Lichtminuten', ERDE / 499.0 * 60          # 600 Schläge = 499 Sekunden
ENDE = ERDE + 20
F1 = ['Dadd9', 'Dadd9', 'Gmaj7', 'Gmaj7', 'Bm7', 'Bm7', 'Gmaj7', 'Asus4']
F2 = ['Dadd9', 'A/C#', 'Bm7', 'Gmaj7', 'Dadd9/F#', 'Gmaj7', 'Em9', 'Asus4']
F3 = ['Fadd9', 'Fadd9', 'Dm7', 'Dm7', 'Bbmaj7', 'Bbmaj7', 'Gm9', 'Csus4']
F4 = ['Bm7', 'Gmaj7', 'Dadd9', 'A/C#', 'Bm7', 'Gmaj7', 'Em9', 'Asus4']
FORM = [(x, 8) for x in F1 + F1 + F2 + F2[:4] + ['Bbmaj7']] + [(x, 8) for x in F3 + F3 + ['Bbmaj7', 'Fadd9/A', 'Gm9', 'Bbmaj7', 'Csus4', 'Csus4', 'Em9', 'Asus4']] + [('Asus4', 10)] \
    + [('Dadd9', 6)] + [(x, 8) for x in F4 + F2 + ['Gmaj7', 'Em9', 'Gmaj7', 'Asus4']] + [('Dadd9', 20)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (1.7, 5.5, 160)
ABRISS = [(VENUS - 1.6, VENUS)]
CELLO_HALL = (.4, .35)
CELLO = [(98, 'vc_wist', 50, 0, 12, 0, -29, -.2), (135.6, 'vc_awe', 62, 0, 7, 0, -28, -.2), (150, 'vc_mel', 57, 1, 12, 0, -28, -.2), (178, 'vc_wist', 57, 0, 9.4, 0, -28, -.2),
         (MERKUR + .5, 'vc_awe', 57, 0, 9.7, 0, -27, -.2), (MERKUR + 34, 'vc_awe', 69, 0, 12, 0, -28, -.2), (MERKUR + 66, 'vc_wist', 62, 0, 12, 0, -27, -.2), (MERKUR + 98, 'vc_mel', 62, .8, 11, 0, -27, -.2),
         (MERKUR + 130, 'vc_awe', 74, 0, 12, 0, -27, -.2), (MERKUR + 162, 'vc_wist', 74, 0, 12, 0, -28, -.2),
         (VENUS + 6.5, 'vc_awe', 74, 0, 12, 0, -26.5, -.2), (VENUS + 38, 'vc_awe', 71, 0, 12, 0, -26.5, -.2), (VENUS + 77.6, 'vc_mel', 74, .5, 7.5, 0, -26, -.2), (VENUS + 87.6, 'vc_awe', 66, .6, 12, 0, -26, -.2),
         (VENUS + 118, 'vc_mel', 71, .2, 7.2, 0, -27, -.2), (ERDE + .4, 'vc_mel', 50, 1, 11.8, 0, -28.5, -.1)]
SPUR = dict(
    zupf=dict(z='pizz', lu=-29, pan=-.4, h1=.3, h2=.25, hp=90, eq=[('peak', 320, -3.5, .7), ('shelf_hi', 2500, 1.5)]),
    spiegel=dict(z='arp', lu=-31.5, pan=.45, h1=.4, h2=.4, hp=110, eq=[('peak', 350, -3, .7), ('shelf_hi', 3000, -1)],
                 kv=[(0, .5), (40, .8), (MERKUR, 1), (VENUS, 1), (VENUS + 60, 1.15), (ENDE, 1)]),
    funke=dict(z='metall', lu=-37, pan=.1, h1=.45, h2=.6, hp=300, eq=[('shelf_hi', 4000, -5)], echo=(1.5, .4)),
    fuss=dict(z='upclose', lu=-31, pan=0, h1=.25, h2=.15, hp=36, eq=[('peak', 280, -3, .8), ('shelf_hi', 3000, -1)]),
    fern=dict(z='css', art='streich', lu=-32, pan=.2, h1=.45, h2=.5, dunkel=1200, hell=4400,
              kv=[(60, 0), (100, .35), (MERKUR - 24, .5), (MERKUR - 2, .9), (MERKUR + 16, .5), (330, .6), (VENUS - 6, 1), (VENUS, .15), (VENUS + 50, .7), (ERDE - 4, 1), (ERDE + 6, .6), (ENDE, 0)]),
    warm=dict(z='csl', art='streich', lu=-32, pan=-.15, h1=.45, h2=.4, dunkel=900, hell=3400,
              kv=[(90, 0), (130, .5), (MERKUR - 2, .8), (MERKUR + 20, .5), (340, .7), (VENUS - 6, 1), (VENUS, .1), (VENUS + 40, .7), (ERDE - 4, 1), (ERDE + 10, .5), (ENDE, 0)]),
    stimme=dict(z='chor_mmm', art='streich', lu=-32.5, pan=.05, h1=.5, h2=.75, dunkel=2000, hell=6000,
                kv=[(MERKUR + 60, 0), (MERKUR + 90, .5), (VENUS - 8, .8), (VENUS, 0), (VENUS + 60, .2), (VENUS + 100, .8), (ERDE - 4, 1), (ERDE + 8, .6), (ENDE, 0)]))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def verzug(b):
    """Laufzeit des Spiegels in Schlägen: wächst mit der zurückgelegten Strecke"""
    return next(v for g, v in ((560, 4), (500, 3), (VENUS, 2.5), (350, 2), (MERKUR, 1.5), (128, 1), (-1, .5)) if b >= g)


def build():
    s = Stueck('lichtminuten', TITEL, BPM)
    rnd = random.Random(819)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b not in (MERKUR,) else None)[0]
        s.akk.append((b, d, prev))

    def leiter(b):
        v = s.lage(b)
        return [v[0], v[1], v[2], v[3], v[1] + 12, v[2] + 12]
    ZELLEN = [(0, None, 2, None, 1, None, None, 3, None, None), (0, 2, None, 1, None, 3, None, 2, None, None), (0, 2, 1, None, 3, 2, None, 4, 1, None),
              (0, 2, 3, 1, 4, None, 2, 3, None, 1), (3, 1, 4, 2, 5, None, 3, 2, 4, 1)]           # zehn Achtel gegen den Viererakkord
    for q in range(ERDE * 2):
        b = q / 2
        if VENUS - 2 <= b < VENUS + 6 or b < 6:
            continue
        stufe = 0 if b < 48 else 1 if b < 104 else 2 if b < MERKUR else 1 if b < MERKUR + 32 else 2 if b < 330 else 3 if b < VENUS else 1 if b < VENUS + 38 else 3 if b < 540 else 4
        i = ZELLEN[stufe][q % 10]
        if i is None:
            continue
        v = (.4 + .035 * stufe) * (1.12 if q % 10 == 0 else 1) * rnd.uniform(.85, 1.1)
        s.ton('zupf', b + rnd.uniform(-.012, .018), leiter(b)[i], .5, v)
        r = b + verzug(b)
        if r < ERDE and not VENUS - 2 <= r < VENUS + 6 and b > 12:
            k = leiter(r)[i]
            s.ton('spiegel', r + rnd.uniform(-.01, .02), k + (12 if k < 60 else 0), .5, v * .95)
        if stufe >= 2 and i >= 3 and rnd.random() < .16:
            s.ton('funke', b + .25, leiter(b)[i] + 12, 2, rnd.uniform(.3, .5))
    for b, d, sym in AKK:                                    # Filzklavier: Schritte nach vorn
        tief = next(k for k in range(36, 48) if k % 12 == chord(sym)[2])
        s.ton('fuss', b, tief, d, .46)
        if b >= 64 and d >= 6 and b < ERDE:
            for q in ((3, 7) if b < 128 else (1.5, 3, 5.5, 7) if not VENUS <= b < VENUS + 36 else (3,)):
                if q < d:
                    s.ton('fuss', b + q + rnd.uniform(-.01, .02), tief + (12 if q in (3, 7) else 7 if (tief + 7) % 12 in chord(sym)[1] else 12), 1.2, .32 * rnd.uniform(.85, 1.1))
    for b in (0, MERKUR, VENUS + 4, ERDE):                   # Ankunft: Akkord blitzt auf
        v = s.lage(b)
        for i, k in enumerate((v[0], v[2], v[3], v[1] + 12, v[3] + 12)):
            s.ton('funke', b + i * .13, k + 12, 6, .5 - .04 * i)
            s.ton('fuss', b + .02 + i * .05, k, 8, .4)
    lin = lambda a, e, st, o=0: [(b, v[st] + o, d) for b, d, v in s.akk if a <= b < e]
    s.stimme('warm', lin(88, ENDE, 0), ein=1.6)
    s.stimme('fern', lin(64, ENDE, 3), ein=2)
    s.stimme('stimme', lin(MERKUR + 64, VENUS - 2, 2) + lin(VENUS + 54, ENDE, 2, 0), ein=2.2)
    s.length = ENDE
    return s


def extra(n, spb):
    g = grund(n, [(73.416, .5), (36.708, .45), (146.83, .05)])
    f = grund(n, [(87.307, .5), (43.654, .45)], 5)
    M, V, E = MERKUR * spb, VENUS * spb, ERDE * spb
    kg = curve(n, [(0, .9), (30, .5), (M - 8, .8), (M, 0), (V - 1.5, 0), (V, .9), (V + 30, .6), (E, 1), (E + 14, 0)])
    kf = curve(n, [(0, 0), (M - 1, 0), (M + 1, .9), (V - 20, .7), (V - 12, 0)])
    b = np.zeros((n, 2), np.float32)
    for t, q, f1 in ((0, .15, 36.7), (M, .16, 43.65), (V, .16, 36.7), (E, .17, 36.7)):
        setzen(b, schlag(66, f1, 8), t, q)
    return dict(GRUND=(g * kg[:, None] * .014 + f * kf[:, None] * .013, 0, 0), SCHLAG=(b, .15, .5))
