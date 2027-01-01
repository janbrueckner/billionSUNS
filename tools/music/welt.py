"""billionSUNS – „Kleine Welt“, Fassung 2: F-Dur mit einer Nacht in Des-Dur, langsam wiegender 6/8-Takt, gut 6 Minuten.

Eigener Kern: ein Planet, den man in einer Minute umrundet. Jede Runde dauert genau 60 Sekunden und geht denselben Weg (16 Takte),
nur das Licht ändert sich: MORGEN, TAG, MITTAG, NACHT, HEIM, ABEND. Die Melodie spielt ein Filzklavier aus nächster Nähe, im Mittag
antwortet das Cello, in der Nacht ist das Cello allein (echte Phrase f–ges–as–des), auf dem Heimweg trägt ein ferner Bläserchoral.
Keine Glocken, keine Spieldose, nichts Gezupftes. Alle Zeiten in Sekunden (BPM = 60), das Tempo steckt in der Taktkarte.
"""
import math
import random

import numpy as np
from amb import Stueck
from cine import curve
from misch import grund, wind
from score import chord, kn

TITEL, BPM = 'Kleine Welt', 60
# Akkord: (Bass, Wiegetöne der linken Hand, Fläche)
LAGE = {'Fadd9': (41, [48, 57, 60], [53, 57, 60, 67]), 'C/E': (40, [48, 55, 64], [52, 55, 60, 67]), 'Dm7': (38, [45, 53, 60], [50, 57, 60, 65]),
        'Bbmaj7': (34, [46, 53, 62], [50, 53, 58, 69]), 'F/A': (45, [53, 60, 65], [53, 57, 60, 65]), 'Gm7': (43, [50, 58, 65], [50, 55, 58, 65]),
        'Bbm6': (34, [46, 53, 61], [53, 55, 58, 61]), 'Csus4': (36, [48, 55, 65], [55, 60, 65, 67]), 'C': (36, [48, 55, 64], [55, 60, 64, 67]),
        'Dbadd9': (37, [49, 56, 65], [53, 56, 61, 63]), 'Bbm7': (34, [46, 53, 61], [53, 56, 58, 61]), 'Gbmaj7': (42, [49, 58, 65], [49, 53, 58, 61]), 'Db/F': (41, [49, 56, 61], [53, 56, 61, 68])}
WEG = [x for x in ('Fadd9', 'C/E', 'Dm7', 'Bbmaj7', 'F/A', 'Gm7') for _ in (0, 1)] + ['Bbmaj7', 'Bbm6', 'Csus4', 'C']
DUNKEL = ['Dbadd9'] * 4 + ['Bbm7'] * 2 + ['Gbmaj7'] * 4 + ['Db/F'] * 2 + ['Bbm6'] * 2 + ['Csus4', 'C']
HEIM_ = ['Fadd9'] * 2 + ['C/E'] * 2 + ['Dm7'] * 2 + ['Bbmaj7'] * 2 + ['F/A'] * 2 + ['Bbm6'] * 2 + ['Fadd9'] * 6
RUNDEN = [('morgen', ['Fadd9'] * 4 + ['Bbmaj7'] * 4 + ['Dm7'] * 2 + ['Bbmaj7'] * 2 + ['Gm7'] * 2 + ['Csus4', 'C'], 60), ('tag', WEG, 60), ('mittag', WEG, 60),
          ('nacht', DUNKEL, 60), ('heim', WEG, 60), ('abend', HEIM_, 78)]
TAKTE, AB, _t = [], {}, 0.0                            # Takt: (Beginn, Dauer, Akkord, Runde, Nummer)
for _n, _akk, _s in RUNDEN:
    AB[_n] = _t
    _g = [1 - .035 * math.sin(math.pi * ((_i % 4) + .5) / 4) + (.05 if _i % 4 == 3 else 0) + (.045 * max(0, _i - 8) if _n == 'abend' else 0) for _i in range(len(_akk))]
    for _i, _a in enumerate(_akk):                     # jede vierte Eins kommt etwas später, die Runde bleibt auf die Sekunde genau
        _d = _s * _g[_i] / sum(_g)
        TAKTE.append((_t, _d, _a, _n, _i))
        _t += _d
MUSIK = _t
ENDE = math.ceil(_t + 7)
AKK = []
for _t0, _d, _a, *_ in TAKTE:
    if AKK and AKK[-1][2] == _a:
        AKK[-1] = (AKK[-1][0], AKK[-1][1] + _d, _a)
    else:
        AKK.append((_t0, _d, _a))
TAG, MI, NA, HE, AD = (AB[k] for k in ('tag', 'mittag', 'nacht', 'heim', 'abend'))
RAUM = (1.9, 5.5, 170)
CELLO_HALL = (.45, .3)
T = lambda n, i, e=0: next(x[0] + e / 6 * x[1] for x in TAKTE if x[3] == n and x[4] == i)
CELLO = [(T('mittag', 0) + .2, 'vc_mel', 69, 0, 7.4, 0, -25.5, .16), (T('mittag', 2) + .1, 'vc_awe', 67, 0, 7.6, 0, -25.5, .16), (T('mittag', 6) + .1, 'vc_awe', 74, 0, 7.4, 0, -25.5, .16),
         (T('mittag', 8) + .1, 'vc_wist', 72, 0, 5.4, 0, -26, .16), (T('mittag', 14), 'vc_wist', 60, 0, 7.4, 0, -25.5, .16),
         (T('nacht', 0) + 2, 'vc_wist', 65, 0, 10.9, 0, -22.5, .06), (T('nacht', 4) + .3, 'vc_awe', 58, 0, 7.4, 0, -24, .06), (T('nacht', 6) + 1.2, 'vc_wist', 77, 0, 11.8, 0, -23, .06), (T('nacht', 10) + .3, 'vc_awe', 61, 0, 8.5, 0, -24.5, .06),
         (T('heim', 4) + .1, 'vc_awe', 62, 0, 7.4, 0, -25.5, .16), (T('heim', 8) + .1, 'vc_awe', 69, 0, 7.5, 0, -24.5, .16), (T('heim', 12) + .1, 'vc_wist', 65, 0, 1.45, 0, -60, .16), (T('heim', 14), 'vc_wist', 67, 0, 7.4, 0, -25.5, .16),
         (T('abend', 12) + 1, 'vc_wist', 57, 0, 9.4, 0, -27, .16)]
CELLO = [c for c in CELLO if c[6] > -50]
TRP, POS = 'Trumpet_Decay_Swell_with_Room_Sound_(Long)', 'Tenor_Trombone_Decay_Swell_with_Room_Sound_(Short)'
# Bläser schwellen je nach Taste verschieden lang an (gemessen, s bis zum Höhepunkt)
GIPFEL = dict(ruf={57: 9, 58: 8.5, 60: 8, 62: 7.5, 64: 6, 65: 6, 67: 4.5, 69: 4, 70: 4, 72: 3.5}, pos={41: 8.5, 46: 11, 48: 11.2, 50: 11, 53: 11, 55: 11, 57: 9, 58: 8.5, 60: 8})
SPUR = dict(
    nah=dict(z='upclose', lu=-21, pan=-.05, h1=.24, h2=.12, hp=36, eq=[('shelf_lo', 170, -4), ('peak', 260, -3, .8), ('shelf_hi', 900, 4), ('shelf_hi', 2600, 4)], lp=[(0, 7000), (TAG, 9000), (NA, 6500), (HE, 9000), (HE + 30, 12000), (AD, 8000), (ENDE, 5000)]),
    weit=dict(z='felt', lu=-27, pan=.08, h1=.45, h2=.4, hp=90, eq=[('shelf_lo', 200, -3), ('shelf_hi', 1200, 5)]),
    zurueck=dict(z='upclose', lu=-29, pan=.1, h1=.4, h2=.6, hp=80, umkehr=[(6, 11), (TAG - 5, TAG), (NA - 4, NA), (T('nacht', 3), T('nacht', 4)), (T('nacht', 9), T('nacht', 10)), (HE - 5, HE), (AD - 4, AD)]),
    puls=dict(z='Granular_Go_Easy', lu=-27, h1=.15, h2=.06, hp=38, cent=-18, kv=[(0, .7), (TAG, .8), (MI, 1), (NA - 1, 1), (NA + 1, .55), (HE, 1), (AD, .9), (ENDE, .5)]),
    wiege=dict(z='Granular_Go_Easy', lu=-32, pan=.3, h1=.35, h2=.25, hp=120, cent=-17, kv=[(0, 1), (ENDE, 1)]),
    flaeche=dict(z='Granular_Dark_Dream', lu=-28, pan=-.08, h1=.25, h2=.35, hp=80, eq=[('shelf_lo', 200, -3), ('shelf_hi', 900, 3)], lp=[(0, 1400), (20, 2600), (TAG, 3500), (MI, 4500), (NA, 2400), (HE - 4, 3000), (HE + 30, 7000), (AD, 3500), (ENDE, 1400)],
                 kv=[(0, 0), (6, .7), (TAG, .55), (MI, .75), (NA, .9), (HE, .8), (HE + 32, 1.15), (HE + 52, 1), (AD, .5), (ENDE - 8, .5), (ENDE, 0)]),
    hauch=dict(z='feltpad', lu=-32, pan=.12, h1=.45, h2=.5, hp=90),
    chor=dict(z='chor_mmm', lu=-33, pan=-.15, h1=.4, h2=.6, hp=140, lp=[(0, 2200), (HE + 30, 3200), (ENDE, 1800)], kv=[(HE - 2, 0), (HE + 14, .6), (HE + 32, 1), (HE + 54, .9), (AD + 4, .5), (AD + 30, .6), (ENDE - 8, .5), (ENDE, 0)]),
    ruf=dict(z=TRP, lu=-27, pan=-.25, h1=.4, h2=.6, hp=160, lp=[(0, 1800), (HE, 2600), (HE + 34, 4200), (AD, 2000), (ENDE, 1600)], kv=[(0, .8), (MI, .8), (HE, .9), (HE + 30, 1.15), (AD, .8), (ENDE, .7)]),
    pos=dict(z=POS, lu=-28, pan=.28, h1=.4, h2=.5, hp=70, lp=[(0, 1600), (HE, 2200), (HE + 34, 3200), (ENDE, 1500)], kv=[(0, .8), (HE, .9), (HE + 30, 1.1), (AD, .8), (ENDE, .7)]),
    schimmer=dict(z='Granular_Jasmine', lu=-36, pan=.2, h1=.35, h2=.6, hp=250, cent=13, eq=[('shelf_hi', 1500, -8)]))
# Melodien in Achteln: ein Takt = 6
M1 = 'c5:2 a4:1 g4:3 | c5:6 | d5:2 c5:1 g4:3 | e5:6 | f5:3 e5:2 c5:1 | a4:6 | d5:3 c5:2 a4:1 | f4:6 | a4:2 c5:1 f5:3 | g5:4 f5:2 | f5:3 d5:3 | bb4:6 | a4:2 d5:1 f5:3 | f5:3 db5:3 | c5:6 | c5:3 g4:3'
M2 = 'r:6 | a5:2 g5:1 c5:3 | r:6 | c5:2 e5:1 g5:3 | f5:3 e5:2 c5:1 | a4:6 | r:3 f5:2 d5:1 | a5:6 | g5:2 f5:1 c5:3 | a4:6 | bb4:2 d5:1 f5:3 | g5:4 f5:2 | d5:6 | db5:4 f5:2 | g5:6 | r:6'
M3 = 'c5:2 a4:1 g4:3 | c5:3 g5:3 | g5:2 e5:1 d5:3 | e5:6 | f5:3 e5:2 c5:1 | a4:3 c5:3 | d5:3 f5:2 a5:1 | a5:6 | c5:2 f5:1 a5:3 | g5:4 f5:2 | f5:3 d5:3 | bb4:3 d5:3 | f5:2 a5:1 d5:3 | f5:3 db5:3 | c5:6 | c5:3 e5:3'
M4 = 'c5:2 a4:1 g4:3 | c5:6 | d5:2 c5:1 g4:3 | e5:6 | f5:3 e5:2 c5:1 | a4:6 | d5:3 c5:2 a4:1 | f4:6 | a4:2 c5:1 f5:3 | g5:6 | f5:3 db5:3 | bb4:6 | c5:6 | r:6 | c5:2 a4:1 g4:3 | r:6 | r:6 | r:6'


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, MUSIK - .1)))


def lies(text):
    b, out = 0, []
    for tok in text.replace('|', ' ').split():
        k, d = tok.split(':')
        if k != 'r':
            out.append((b, kn(k), float(d)))
        b += float(d)
    return out


def build():
    s = Stueck('welt', TITEL, BPM)
    rnd = random.Random(21)
    s.akk = [(b, d, LAGE[a][2]) for b, d, a in AKK]

    def wechsel(t):
        return next((b + d for b, d, _ in AKK if b <= t + .03 < b + d), ENDE)

    def kl(t, k, v, halt=4.0, fern=.8):
        t = max(0, t + rnd.gauss(0, .011))
        v *= rnd.uniform(.92, 1.07)
        d = max(.4, min(halt, wechsel(t) - t + .25))
        s.ton('nah', t, k, d, v)
        s.ton('weit', t + .01, k, d + .6, v * fern)

    def gestimmt(name, t, k, d, v):
        r = 2 ** (SPUR[name]['cent'] / 1200)
        s.ton(name, t * r, k, d * r, v)

    def melodie(text, runde, v, oktave=None):
        for a, k, d in lies(text):
            i, e = int(a // 6), a % 6
            j = min(len([x for x in TAKTE if x[3] == runde]) - 1, int((a + d) // 6))
            bogen = .9 + .16 * math.sin(math.pi * ((i % 8) + e / 6) / 8)
            t0 = T(runde, i, e)
            t1 = T(runde, j, (a + d) - 6 * j)
            w = v * bogen * (1.05 if e == 0 else .94)
            kl(t0 + .02, k, w, (t1 - t0) * 1.1 + .3, 1)
            if oktave and oktave(i) and d >= 3:
                kl(t0 + .045, k + 12 if k < 76 else k - 12, w * .62, (t1 - t0) * 1.1, 1)
    for t, d, a, runde, i in TAKTE:                    # linke Hand: wiegt, jeder zweite Takt leichter
        bass, w, _ = LAGE[a]
        e = d / 6
        neu = i == 0 or LAGE[a] is not LAGE[TAKTE[[x[0] for x in TAKTE].index(t) - 1][2]]
        if runde == 'morgen':
            if neu:
                kl(t, bass, .29, 9, .5)
                kl(t + .09, w[0], .28, 9, .6)
                if i:
                    kl(t + 2 * e, w[1], .3, 8)
        elif runde == 'nacht':
            if neu:
                kl(t, bass, .34, 10)
                kl(t + 3 * e, w[1], .28, 8)
            elif i % 2:
                kl(t + 3 * e, w[2], .27, 6)
        elif runde == 'abend' and i >= 12:
            if i == 12:
                for j, k in enumerate((29, 41, 48, 57)):
                    kl(t + j * .1, k, .36, 12)
            elif i == 16:
                for j, k in enumerate((41, 48, 55, 60)):
                    kl(t + j * .16, k, .3, 12)
        else:
            v = {'tag': .31, 'mittag': .32, 'heim': .36, 'abend': .29}[runde] + (.05 if runde == 'heim' and i >= 8 else 0)
            if neu:
                fig = ((0, bass, 1.05), (2, w[0], .84), (3, w[1], .9), (5, w[2], .78))
            else:
                fig = ((0, w[0], .88), (2, w[1], .78), (3, w[2], .9), (5, w[1], .74))
            for e_, k, g in fig:
                if e_ == 5 and (i % 4 == 3 or rnd.random() < .25):
                    continue
                kl(t + e_ * e, k, v * g, 3.4 if k != bass else 7, .6)
            if runde == 'heim' and i >= 8 and neu and bass >= 41:
                kl(t + .01, bass - 12, v * .8, 7)
    for i, e, k, v in ((2, 0, 72, .36), (2, 2, 69, .34), (2, 3, 67, .35), (6, 0, 72, .36), (6, 2, 69, .34), (6, 3, 65, .35), (8, 3, 72, .34), (9, 0, 77, .36), (11, 0, 74, .36), (11, 2, 72, .34), (11, 3, 69, .34), (13, 0, 70, .34), (14, 3, 67, .34)):
        kl(T('morgen', i, e), k, v + .06, 7, 1)
    melodie(M1, 'tag', .5)
    melodie(M2, 'mittag', .5)
    melodie(M3, 'heim', .6, oktave=lambda i: i >= 8)
    melodie(M4, 'abend', .45)
    for i, e, k in ((3, 3, 80), (5, 4, 77), (9, 4, 82), (11, 2, 80), (11, 4, 77), (13, 2, 77)):       # Nacht: wenige hohe Töne, wie Sterne
        kl(T('nacht', i, e), k, .32, 7, 1)
    for a, e in SPUR['zurueck']['umkehr']:             # rückwärts gespielter Akkord zieht in den nächsten hinein
        vor, ziel = (set(chord(akkord(x))[1]) for x in (max(0, e - 1), e + .1))
        _, w, fl = LAGE[akkord(e + .1)]
        for j, k in enumerate(k for k in sorted({*w, *(x + 12 for x in fl)}) if k % 12 in vor & ziel):
            s.ton('zurueck', a + .05 + j * .06, k, e - a - .8, .75)
    for t, d, a, runde, i in TAKTE:                    # Go Easy: weicher Herzschlag im Bass, darüber ein leises Echo der Wiege
        bass, w, _ = LAGE[a]
        b = bass if bass >= 38 and bass != 40 else bass + 12      # Go Easy: Taste 40 und alles ab 62 ist verstimmt
        if (runde == 'morgen' and i < 8) or (runde == 'abend' and i >= 12):
            continue
        gestimmt('puls', t, b, d * .45, .62)
        if runde != 'nacht' and runde != 'morgen':
            gestimmt('puls', t + d / 2, b + 12 if b < 42 else b, d * .4, .4)
        if runde in ('mittag', 'heim') or (runde == 'tag' and i >= 8):
            for e, k in ((1, w[1]), (4, w[2])) if i % 2 else ((1, w[2]), (4, w[1]), (5, w[2])):
                gestimmt('wiege', t + e * d / 6 + rnd.uniform(-.01, .02), k if k < 62 else k - 12, .5, .5 * rnd.uniform(.7, 1))
    for b, d, a in AKK:                                # Flächen
        for k in LAGE[a][2]:
            s.ton('flaeche', max(0, b - .5), k, d + 1.1, .6)
        if b < TAG or NA - .1 <= b < HE - .1 or b > AD - .1:
            for j, k in enumerate(LAGE[a][2][1:]):
                s.ton('hauch', b + .4 + j * min(1.2, d / 5), k, max(1.5, d - .8 - j * min(1.2, d / 5)), .42)
        if (NA - .1 <= b < HE - 8) or b > T('abend', 11):
            r, k = 2 ** (13 / 1200), {'Dbadd9': 61, 'Bbm7': 70, 'Gbmaj7': 66, 'Db/F': 61, 'Bbm6': 70, 'Fadd9': 65}[a]
            s.ton('schimmer', b * r, k, d * r, .5)
        if b > HE - 1:                                 # Chor summt nur zwei Töne
            o = LAGE[a][2]
            for k in (o[1] + 12 if o[1] < 55 else o[1], o[2] + (12 if o[2] < 60 else 0)):
                s.ton('chor', b - .2, k, d + .3, .5)
    # Bläserchoral: jeder Ton ist auf den Takt gesetzt, in dem er am stärksten sein soll
    def blas(name, runde, i, k, v, nach=2.2):
        g = GIPFEL[name][k]
        t = T(runde, i) - g + .6
        s.ton(name, max(0, t), k, min(g + nach, 12.5), v)
    for name, runde, i, k, v in (
            ('pos', 'morgen', 8, 53, .5), ('pos', 'tag', 8, 53, .5), ('ruf', 'tag', 12, 65, .5), ('pos', 'mittag', 0, 57, .55), ('ruf', 'mittag', 4, 69, .5), ('pos', 'mittag', 6, 53, .55), ('pos', 'mittag', 12, 58, .6), ('ruf', 'mittag', 12, 69, .5), ('ruf', 'mittag', 15, 67, .5),
            ('pos', 'heim', 0, 57, .6), ('ruf', 'heim', 0, 60, .5), ('pos', 'heim', 2, 55, .6), ('ruf', 'heim', 2, 67, .55), ('pos', 'heim', 4, 57, .6), ('ruf', 'heim', 4, 69, .55), ('pos', 'heim', 6, 53, .6), ('ruf', 'heim', 6, 65, .6),
            ('pos', 'heim', 8, 57, .7), ('ruf', 'heim', 8, 72, .7), ('ruf', 'heim', 8, 65, .6), ('pos', 'heim', 10, 55, .7), ('ruf', 'heim', 10, 67, .7), ('ruf', 'heim', 10, 62, .6), ('pos', 'heim', 12, 58, .7), ('ruf', 'heim', 12, 69, .7), ('pos', 'heim', 14, 48, .6), ('ruf', 'heim', 14, 67, .6),
            ('pos', 'abend', 6, 57, .45), ('pos', 'abend', 12, 53, .45), ('ruf', 'abend', 12, 60, .45)):
        blas(name, runde, i, k, v)
    for name, t in s.tracks.items():                   # gleiche Taste: am Klavier endet der alte Ton mit dem neuen, in Flächen verschmelzen sie
        letzte, neu = {}, []
        for b, k, d, v in sorted(t.notes):
            a = letzte.get(k)
            if a and a[0] + a[2] > b - .03:
                if name not in ('flaeche', 'schimmer', 'chor', 'ruf', 'pos'):
                    if b - a[0] < .06:
                        a[2], a[3] = max(a[2], d), max(a[3], v)
                        continue
                    a[2] = max(.05, b - a[0] - .025)
                elif name in ('ruf', 'pos'):
                    a[2] = max(.5, b - a[0] - .05)
                else:
                    a[2] = max(a[2], b + d - a[0])
                    continue
            letzte[k] = [b, k, d, v]
            neu.append(letzte[k])
        t.notes[:] = [tuple(x) for x in neu]
    s.length = ENDE
    return s


def extra(n, spb):
    y = np.zeros((n, 2), np.float32)
    for a in {x[2] for x in AKK}:
        m = LAGE[a][0]
        f = 440 * 2 ** ((m + (12 if m < 36 else 0) - 69) / 12)
        pts = [(0, 0)]
        for b, d, x in AKK:
            if x == a:
                pts += [(max(pts[-1][0] + .01, b - .1), 0), (b + .6, 1), (b + d - .3, 1), (b + d + .5, 0)]
        y += grund(n, [(f, .5), (f / 2, .2)], int(f)) * curve(n, pts + [(ENDE + 10, 0)])[:, None]
    y *= curve(n, [(0, 0), (8, .5), (TAG, .5), (MI, .7), (NA, .8), (HE, .7), (HE + 32, 1.1), (AD, .5), (MUSIK - 6, .4), (MUSIK, 0)])[:, None] * np.float32(.016)
    luft = wind(n, [(0, 700), (NA, 500), (NA + 30, 900), (HE, 600), (ENDE, 500)], [(0, .6), (TAG, .25), (NA - 2, .25), (NA + 10, 1), (HE - 4, .8), (HE + 6, .2), (AD, .3), (ENDE - 4, .5), (ENDE + 4, 0)], 5)
    luft *= np.float32(10 ** (-46 / 20) / (np.sqrt((luft ** 2).mean()) + 1e-9))
    return dict(GRUND=(y, 0, 0), LUFT=(luft, .1, .1))
