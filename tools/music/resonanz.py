"""billionSUNS – „Resonanz“: b-Moll → Des-Dur, Filzklavier im Dreiertakt, etwa 7½ Minuten.

Eigener Kern: Pluto und Neptun kreisen im Verhältnis 3 : 2. So greifen die Hände ineinander: erst drei Töne gegen zwei, dann
vier gegen drei, in der Mitte Fünfergruppen, die sich über den Takt schieben (wie die Resonanzkette bei TRAPPIST-1). Wenig
Material, das sich langsam verschiebt: Minimalismus, aber eigene Akkordfolgen und eigene Melodie. Zwei starke Momente wachsen aus
Dichte, Oktaven und Höhen; danach ist jeweils nur noch das Klavier da. Um das Klavier Klänge aus Acoustic Shadows.
Alle Zeiten in Sekunden (BPM = 60), das Tempo steckt in der Taktkarte.
"""
import math
import random

import numpy as np
from amb import Stueck
from cine import curve
from misch import grund, schlag, setzen
from score import chord, mel

TITEL, BPM = 'Resonanz', 60
# Akkord: (rechte Hand tief → hoch, linke Hand Grundton/Quinte, Fläche: Bass + drei Oberstimmen, klingen eine Oktave tiefer)
LAGE = {'Bbm': ([65, 70, 73, 77], [46, 53], 46, [65, 70, 77]), 'Gbmaj7': ([66, 70, 73, 77], [42, 49], 42, [66, 70, 77]), 'Db/F': ([65, 68, 73, 77], [41, 49], 41, [65, 68, 73]),
        'Ebm7': ([66, 70, 73, 78], [39, 46], 39, [66, 70, 73]), 'Ab': ([63, 68, 72, 75], [44, 51], 44, [63, 68, 72]), 'Bbm/Ab': ([65, 70, 73, 77], [44, 53], 44, [65, 70, 73]),
        'F': ([65, 69, 72, 77], [41, 48], 41, [65, 69, 72]), 'Dbadd9': ([65, 68, 75, 80], [37, 44], 37, [65, 68, 75]), 'Ab/C': ([63, 68, 75, 80], [36, 44], 36, [63, 68, 75]),
        'Bbm7': ([65, 68, 73, 77], [46, 53], 46, [65, 68, 73])}
L1 = ['Bbm', 'Bbm', 'Gbmaj7', 'Gbmaj7', 'Db/F', 'Db/F', 'Ebm7', 'Ab']
L2 = ['Bbm', 'Bbm', 'Bbm/Ab', 'Bbm/Ab', 'Gbmaj7', 'Gbmaj7', 'F', 'F']
LD = ['Dbadd9', 'Dbadd9', 'Ab/C', 'Ab/C', 'Bbm7', 'Bbm7', 'Gbmaj7', 'Gbmaj7']
M1 = 'f5:4 c5:2 | db5:4 f5:2 | eb5:3 ab4:3 | bb4:2 db5:1 c5:3'
M2 = 'bb4:2 c5:1 db5:3 | f5:3 eb5:3 | db5:3 bb4:3 | c5:3 a4:3'
M3 = 'f5:2 gb5:1 f5:3 | ab5:3 f5:3 | f5:3 db5:3 | c5:4 a4:2'
MD = 'ab5:4 f5:2 | eb5:6 | f5:3 db5:3 | bb4:4 db5:2'
ME = 'ab5:3 bb5:1 ab5:2 | eb5:4 f5:2 | f5:3 ab5:3 | bb5:3 f5:3'
# Abschnitt: (Name, Akkorde, Tempo Anfang, Tempo Ende, Satz, Stärke Anfang, Stärke Ende, Melodie je 8 Takte)
TEILE = [('ruhe', L1, 54, 56, 'einzeln', .27, .33, [None]),
         ('drei', L1 * 2, 61, 63, 'drei2', .27, .38, [None, M1]),
         ('vier', L1 * 2, 64, 66, 'vier3', .28, .42, [None, M1]),
         ('wachs', L2, 66, 67, 'vier3', .42, .62, [M2]),
         ('kraft', L2, 67, 64, 'voll', .74, .84, [M3]),
         ('halt', ['Gbmaj7', 'Gbmaj7'], 50, 50, 'stille', .3, .3, [None]),
         ('weit', LD, 52, 54, 'einzeln', .28, .33, [None]),
         ('warm', LD * 2, 60, 62, 'drei2', .3, .42, [MD, MD]),
         ('fuenf', L1 + L1[:7], 64, 66, 'fuenf', .28, .42, [None, None]),
         ('steigt', L2 * 2, 66, 69, 'vier3', .36, .72, [M2, M3]),
         ('gross', L2 + LD, 69, 66, 'voll', .84, .95, [M3, ME]),
         ('allein', L1, 58, 56, 'drei2', .34, .32, [M1]),
         ('schluss', LD + ['Dbadd9', 'Gbmaj7', 'Dbadd9', 'Dbadd9'], 52, 40, 'einzeln', .36, .27, [None, None])]
TAKTE, AB, _t = [], {}, 0.0                            # Takt: (Beginn, Dauer, Akkord, Satz, Stärke, Abschnitt, Nummer im Abschnitt)
for _n, _akk, _q0, _q1, _satz, _v0, _v1, _m in TEILE:
    AB[_n] = _t
    for _i, _a in enumerate(_akk):
        _u = _i / max(1, len(_akk) - 1)
        _q = _q0 + (_q1 - _q0) * _u
        if _i % 8 == 7:
            _q *= .95                                  # am Ende jeder Runde einen Atemzug langsamer
        if _i == len(_akk) - 1 and _n not in ('wachs', 'steigt'):
            _q *= .88
        _d = 180 / _q
        TAKTE.append((_t, _d, _a, _satz, _v0 + (_v1 - _v0) * _u, _n, _i))
        _t += _d
MUSIK = _t
ENDE = math.ceil(_t + 8)
AKK = []
for _t0, _d, _a, *_ in TAKTE:
    if AKK and AKK[-1][2] == _a:
        AKK[-1] = (AKK[-1][0], AKK[-1][1] + _d, _a)
    else:
        AKK.append((_t0, _d, _a))
K1, H1, W1, WA, FU, ST, GR, AL, SC = (AB[k] for k in ('kraft', 'halt', 'weit', 'warm', 'fuenf', 'steigt', 'gross', 'allein', 'schluss'))
# Flächen: Dark Dream, sauber gestimmt. Northern Sky liegt je nach Taste bis 77 Cent daneben und reibt am Klavier.
RAUM = (2.2, 7.5, 150)
CELLO = []
TRP, POS = 'Trumpet_Decay_Swell_with_Room_Sound_(Long)', 'Tenor_Trombone_Decay_Swell_with_Room_Sound_(Short)'
_hell = [(0, 2600), (AB['vier'], 3000), (AB['wachs'], 3600), (K1, 9000), (H1 - .5, 9000), (H1 + .5, 2600), (WA, 3200), (FU, 3000), (ST, 3600), (GR, 11000), (AL - .5, 11000), (AL + .3, 2300), (ENDE, 1900)]
SPUR = dict(
    nah=dict(z='upclose', lu=-20.5, pan=-.04, h1=.2, h2=.13, hp=36, eq=[('peak', 260, -3, .8), ('shelf_hi', 2200, 3)], lp=_hell),
    weit=dict(z='felt', lu=-27, pan=.06, h1=.45, h2=.45, hp=45, eq=[('shelf_hi', 2500, 3)], lp=_hell),
    kraft=dict(z='upclose', lu=-21.5, pan=.05, h1=.3, h2=.25, hp=32, eq=[('peak', 300, -2, .8), ('shelf_hi', 1800, 6)]),
    zurueck=dict(z='upclose', lu=-27, h1=.4, h2=.6, hp=60, umkehr=[(H1 - 8.5, H1 - 8.4), (K1 - 6, K1), (W1 - 6, W1), (ST - 5, ST), (GR - 7, GR), (SC - 5, SC)]),
    hauch=dict(z='feltpad', lu=-31, h1=.45, h2=.5, hp=70, kv=[(0, .9), (AB['drei'], .5), (AB['vier'], .6), (K1, 1), (H1, 1), (WA, .8), (ST, .7), (GR, 1.1), (AL - 1, 1), (AL, 0), (SC - 1, 0), (SC + 4, .9), (ENDE, .6)]),
    flaeche=dict(z='Granular_Dark_Dream', lu=-27.5, pan=-.05, h1=.25, h2=.4, hp=70, eq=[('peak', 300, -2.5)],
                 kv=[(AB['vier'] - 3, 0), (AB['vier'] + 20, .3), (AB['wachs'], .5), (K1, 1.05), (H1 - 1, 1.1), (H1 + 3, .45), (WA, .35), (FU, .3), (ST, .5), (GR, 1.1), (AL - 1, 1.2), (AL + 2.5, 0), (SC, 0), (SC + 10, .35), (ENDE - 5, .2), (ENDE, 0)]),
    tief=dict(z='Granular_Dark_Dream', lu=-28.5, h1=.15, h2=.15, hp=32, kv=[(AB['wachs'] - 2, 0), (K1, .9), (H1 - 1, .9), (H1 + 4, .2), (ST, .2), (GR, 1.1), (AL - 1, 1.1), (AL + 2, 0), (ENDE, 0)]),
    schimmer=dict(z='Granular_Jasmine', lu=-31, pan=.12, h1=.35, h2=.6, hp=250, cent=13, eq=[('shelf_hi', 1500, -7)], kv=[(K1 - 4, 0), (K1, .8), (H1, .9), (W1 + 6, .5), (WA + 20, .4), (ST, .3), (GR, 1), (GR + 22, 1.3), (AL - 1, 1.2), (AL + 2.5, 0), (SC, 0), (SC + 8, .5), (ENDE, .2)]),
    ruf=dict(z=TRP, lu=-26.5, pan=-.2, h1=.35, h2=.7, hp=170, lp=[(0, 2600), (K1, 6000), (H1, 5000), (WA, 3000), (ST, 3000), (GR, 7500), (AL, 2500), (ENDE, 1800)],
             kv=[(0, .6), (K1 - 2, .7), (K1, 1.1), (H1, .8), (WA, .75), (ST, .7), (GR, 1.3), (AL - 1, 1.3), (AL + 1, .7), (ENDE, .6)]),
    posaune=dict(z=POS, lu=-28, pan=.25, h1=.35, h2=.5, hp=60, lp=[(0, 2500), (GR, 4000), (ENDE, 2000)]),
    glocken=dict(z='Percussion_Flock_of_Bells', lu=-34, pan=.35, h1=.35, h2=.8, hp=250, cent=-30),
    triangel=dict(z='Percussion_Triangle_Decay_Swell', lu=-40, pan=-.5, h1=.35, h2=.7, hp=900, cent=-62),
    becken=dict(z='Percussion_Cymbal_Swell', lu=-31, h1=.3, h2=.55, hp=220))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, MUSIK - .1)))


def build():
    s = Stueck('resonanz', TITEL, BPM)
    rnd = random.Random(32)
    s.akk = [(b, d, LAGE[a][0]) for b, d, a in AKK]

    def wechsel(t):
        """Ende des Akkords, in dem t liegt: so lange hält das Pedal"""
        return next(b + d for b, d, _ in AKK if b <= t + .02 < b + d + 1e-6) if t < MUSIK - .05 else t + 6

    def kl(t, k, v, halt=3.0, spur='nah', fern=0):
        t = max(0, t + rnd.gauss(0, .006))
        v *= rnd.uniform(.93, 1.06)
        d = max(.25, min(halt, wechsel(t) - t + .12))
        s.ton(spur, t, k, d, v)
        if fern:
            s.ton('weit', t + .008, k, d + .4, v * fern)

    def gestimmt(name, t, k, d, v):
        r = 2 ** (SPUR[name]['cent'] / 1200)
        s.ton(name, t * r, k, d * r, v)

    for t, d, a, satz, v, teil, i in TAKTE:
        rh, lh, _, _ = LAGE[a]
        q = d / 12                                     # Sechzehntel
        neu = i == 0 or TAKTE[[x[0] for x in TAKTE].index(t) - 1][2] != a
        welle = 1 + .07 * math.sin(2 * math.pi * ((i % 4) + .5) / 4 - 1)
        v *= welle
        if satz == 'einzeln':
            if neu:
                for j, k in enumerate((lh[0], lh[1], rh[0], rh[2])):
                    kl(t + j * .11, k, v * (1.05 if j == 0 else .8), 9, fern=.9)
                kl(t + q * 6, rh[3], v * .95, 7, fern=.9)
            else:
                kl(t + q * 2, rh[1], v * .78, 6, fern=.9)
                kl(t + q * 6, rh[2] if i % 4 == 1 else rh[3], v * .85, 6, fern=.9)
                if teil != 'schluss' or i < 7:
                    kl(t + q * 9, rh[1] + 12 if a != 'F' else rh[2], v * .7, 5, fern=.9)
        elif satz == 'drei2':                          # rechts drei Töne, links zwei: 3 : 2
            for j in range(6):
                kl(t + j * q * 2, rh[j % 3], v * (1 if j % 3 == 0 else .8), 2.4, fern=.5 if j % 3 == 0 else 0)
            for j in range(3):
                kl(t + j * q * 4, lh[(i * 3 + j) % 2], v * (.98 if (i * 3 + j) % 2 == 0 else .76), 3.5)
        elif satz == 'vier3':                          # rechts Dreiergruppen in Sechzehnteln, links Achtelpaare: 4 : 3
            for j in range(12):
                kl(t + j * q, rh[(2, 0, 1)[j % 3]], v * (.98 if j % 3 == 0 else .7), 1.3, fern=.45 if j % 6 == 0 else 0)
            for j in range(6):
                kl(t + j * q * 2, lh[j % 2], v * (.95 if j % 2 == 0 else .68), 2.2)
            if neu:
                kl(t, lh[0] - 12 if lh[0] >= 41 else lh[0], v * .8, 6)
        elif satz == 'fuenf':                          # Fünfergruppen laufen über die Taktgrenzen, links bleibt es bei drei
            for j in range(12):
                p = (i * 12 + j) % 5
                kl(t + j * q, rh[(0, 2, 1, 3, 1)[p]], v * (1.06 if p == 3 else .9 if p == 0 else .68), 1.3, fern=.6 if p == 3 else 0)
            for j in range(3):
                kl(t + j * q * 4, lh[j % 2], v * (.95 if j == 0 else .7), 3)
        elif satz == 'voll':
            for j in range(12):
                kl(t + j * q, rh[(3, 1, 2)[j % 3]], v * (.86 if j % 3 == 0 else .66), 1.1, fern=.6 if j % 3 == 0 else 0)
            for j in range(6):
                kl(t + j * q * 2, (lh[0], lh[1], lh[0] + 12)[j % 3], v * (.92 if j % 3 == 0 else .74), 1.8)
            tief = lh[0] - 12 if lh[0] >= 40 else lh[0]
            kl(t, tief, v * (1.1 if neu else .9), 4, 'kraft')
            kl(t + .012, tief + 12, v * (1 if neu else .8), 4, 'kraft')
            if neu:
                for j, k in enumerate(rh[:3]):
                    kl(t + .02 + j * .012, k, v * .85, 3, 'kraft')
    # Melodie: liegt über den Mustern, in den starken Momenten in Oktaven
    def melodie(text, takte, v, oktave):
        # ein notierter Melodietakt hat sechs Schläge: zwei Takte, ein Akkord
        def ort(x):
            j = min(len(takte) - 1, int(x // 3))
            return takte[j][0] + (x - 3 * j) / 3 * takte[j][1], takte[j][4]
        for a, k, dd, _ in mel(text)[0]:
            e = a + dd
            an = [a] + ([x for x in range(3, 24, 3) if a < x < e] if oktave else [])   # starke Momente: auf jeder Eins neu angeschlagen
            for x, bis in zip(an, an[1:] + [e]):
                (t, st), lang = ort(x), (ort(bis)[0] - ort(x)[0]) * 1.03
                w = v(st) * (1 if x == a else .85)
                kl(t + .012, k, w, lang, 'nah', .9)
                if oktave:
                    kl(t + .018, k, w, lang, 'kraft')
                    kl(t + .024, k + 12 if k < 80 else k - 12, w * .85, lang, 'kraft', .8)
    for n, akk, *_, mm in TEILE:
        tt = [x for x in TAKTE if x[5] == n]
        for i, m in enumerate(mm):
            if m:
                melodie(m, tt[i * 8:i * 8 + 8], (lambda v: min(1, v * 1.28 + .06)), n in ('kraft', 'gross'))
    # Rückwärts-Klavier: der Akkord, in den es hineinzieht (im Abschnitt gespiegelt geschrieben)
    for a, e in SPUR['zurueck']['umkehr'][1:]:
        vor, ziel = (set(chord(akkord(x))[1]) for x in (e - 1, e + .1))
        rh, lh, _, _ = LAGE[akkord(e + .1)]              # nur Töne, die auch in den Akkord davor passen
        for j, k in enumerate(k for k in (lh[0], lh[1], *rh, rh[1] + 12, rh[2] + 12) if k % 12 in vor & ziel):
            s.ton('zurueck', a + .05 + j * .05, k, e - a - 1, .8)
    # Flächen und Bläser
    for b, d, a in AKK:
        _, _, bass, oben = LAGE[a]
        if b + d > AB['vier'] - 1:
            if K1 - 24 < b + d and not W1 + 2 < b < ST - 2 and not b > AL - .1:
                s.ton('tief', max(0, b - .2), bass, d + .9, .6)
            if not AL - .1 <= b < SC - .1:
                for k in oben:
                    s.ton('flaeche', max(0, b - .5), k - 12, d + 1.2, .6)
            if b > K1 - 6 and not AL - .1 <= b < SC - .1:
                r = 2 ** (13 / 1200)                   # Jasmine klingt als Quinte mit: Grundton oder Terz mit leitereigener Quinte
                k = {'Bbm': 70, 'Gbmaj7': 66, 'Db/F': 73, 'Ebm7': 70, 'Ab': 68, 'Bbm/Ab': 70, 'F': 65, 'Dbadd9': 73, 'Ab/C': 68, 'Bbm7': 70}[a]
                s.ton('schimmer', (b - .3) * r, k, (d + .8) * r, .55)
        if b < AB['vier'] or b > H1 - 1:
            if not AL - .1 <= b < SC - .1:
                for j, k in enumerate(oben):
                    s.ton('hauch', b + .5 + j * min(1.3, d / 5), k - 12 * (j < 2), max(1.5, d - .7 - j * min(1.3, d / 5)), .42)
    T = lambda n, i: next(x[0] for x in TAKTE if x[5] == n and x[6] == i)
    # Trompete: schwillt erst nach 2–3 s an, daher früher angesetzt
    for n, i, k, d, v in (('vier', 8, 65, 8, .5), ('vier', 12, 68, 8, .5), ('wachs', 0, 65, 8, .55), ('wachs', 4, 66, 8, .6),
                          ('kraft', 0, 70, 7, .9), ('kraft', 2, 73, 7, .9), ('kraft', 4, 73, 7, .9), ('kraft', 6, 72, 7, .9),
                          ('weit', 0, 68, 9, .6), ('weit', 2, 63, 9, .6), ('weit', 4, 65, 9, .6), ('weit', 6, 70, 9, .55), ('warm', 8, 68, 8, .5), ('warm', 12, 65, 8, .5),
                          ('steigt', 0, 65, 7, .55), ('steigt', 4, 66, 7, .6), ('steigt', 8, 70, 7, .7), ('steigt', 10, 72, 7, .7), ('steigt', 12, 73, 7, .8), ('steigt', 14, 72, 7, .85),
                          ('gross', 0, 77, 7, 1), ('gross', 2, 75, 7, 1), ('gross', 4, 73, 7, 1), ('gross', 6, 72, 7, 1), ('gross', 8, 80, 8, 1), ('gross', 10, 75, 8, 1), ('gross', 12, 77, 8, 1), ('gross', 14, 73, 8, 1),
                          ('schluss', 2, 68, 9, .5), ('schluss', 6, 65, 9, .5), ('schluss', 10, 68, 12, .45)):
        s.ton('ruf', T(n, i) - (2.2 if n in ('kraft', 'gross', 'steigt') else 1), k, d, v)
    for a, e, k in ((T('wachs', 2), K1 + 1, 53), (K1 + 5, H1 + .5, 53), (T('steigt', 11), GR + 1, 53), (T('gross', 4), T('gross', 8) + 1, 53), (T('gross', 9), T('gross', 14), 56)):
        s.ton('posaune', e - 14, k, 14, .8)
    for t in (K1 - 6.8, GR - 6.8, T('gross', 8) - 6.8):
        s.ton('becken', t, 48, 10, .7)
    for t in (3, AB['drei'] - 1, AB['vier'], H1, W1 + 12, FU, SC, MUSIK - 9):
        gestimmt('glocken', t, 48, 11, .45)
    for t in (14, AB['vier'] + 20, W1 - 2, WA + 24, FU + 18, SC + 14):
        gestimmt('triangel', t, 48, 11, .5)
    # gleiche Taste: am Klavier endet der alte Ton mit dem neuen Anschlag, in Flächen verschmelzen beide
    for name, t in s.tracks.items():
        letzte, neu = {}, []
        for b, k, d, v in sorted(t.notes):
            a = letzte.get(k)
            if a and a[0] + a[2] > b - .03:
                if name in ('nah', 'weit', 'kraft', 'hauch', 'zurueck'):
                    if b - a[0] < .05:                 # Melodie und Muster treffen sich: der stärkere Anschlag zählt
                        a[2], a[3] = max(a[2], d), max(a[3], v)
                        continue
                    a[2] = max(.05, b - a[0] - .025)
                else:
                    a[2] = max(a[2], b + d - a[0])
                    continue
            letzte[k] = [b, k, d, v]
            neu.append(letzte[k])
        t.notes[:] = [tuple(x) for x in neu]
    s.length = ENDE
    return s


def extra(n, spb):
    F = {k: 440 * 2 ** ((v[2] - 69) / 12) for k, v in LAGE.items()}
    y = np.zeros((n, 2), np.float32)
    for a in {x[2] for x in AKK}:
        f = F[a] if F[a] < 90 else F[a] / 2
        pts = [(0, 0)]
        for b, d, x in AKK:
            if x == a:
                pts += [(max(pts[-1][0] + .01, b - .1), 0), (b + .5, 1), (b + d - .3, 1), (b + d + .5, 0)]
        y += grund(n, [(f, .5), (f / 2 if f > 60 else f * 2, .25)], int(f)) * curve(n, pts + [(ENDE + 10, 0)])[:, None]
    y *= curve(n, [(0, 0), (AB['vier'], .2), (AB['wachs'], .5), (K1, 1.2), (H1, 1), (H1 + 4, .3), (ST, .4), (GR, 1.4), (AL - .5, 1.4), (AL + 1, 0), (SC, 0), (SC + 8, .4), (ENDE, 0)])[:, None] * np.float32(.022)
    s = np.zeros((n, 2), np.float32)
    for t, d, a, satz, v, teil, i in TAKTE:
        if satz == 'voll' and i % 2 == 0:
            f = F[a] if F[a] < 62 else F[a] / 2
            setzen(s, schlag(f * 1.7, f, 6), t, (.17 if teil == 'gross' else .13) * (1.25 if i % 8 == 0 else .8))
    return dict(GRUND=(y, 0, 0), SCHLAG=(s, .2, .35))
