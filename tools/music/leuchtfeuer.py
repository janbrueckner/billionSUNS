"""billionSUNS – „Leuchtfeuer“, Fassung 2: g-Moll → B-Dur, 72 bpm, gut 7 Minuten. Der hoffnungsvolle Schluss der Sammlung.

Eigener Kern: Alle zehn Sekunden (zwölf Schläge) streicht ein Lichtkegel vorbei, abwechselnd von links nach rechts und zurück. Er
besteht aus echten Bläsern, die an- und wieder abschwellen, aus den Flächen von „Cinematic Pads“ und Rauschen. Dazwischen läuft ein weiches, kleines Muster
(Go Easy), das sich langsam verschiebt. Man ist weit draußen (FERN), kommt näher, verliert das Licht (NEBEL, nur Cello) und
erreicht den HAFEN: Dort singt das Cello die absteigende Linie d–c–b–g. Kein Metallophon, keine Gitarre, kein Tippen.
"""
import math
import random

import numpy as np
from amb import Stueck
from cine import curve, hp
from misch import grund, schlag, setzen, wind

TITEL, BPM, U = 'Leuchtfeuer', 72, 12                      # U = Schläge je Umlauf
SP = 60 / BPM
TREFF = 5                                                  # auf diesem Schlag des Umlaufs trifft das Licht
# Akkord: (Bass, Muster, Fläche, Trompeten, Posaune)
LAGE = {'Gm7': (43, [50, 53, 55, 58], [50, 55, 58, 65], (62, 70), 55), 'Ebmaj7': (39, [51, 55, 58, 50], [51, 55, 58, 62], (67, 70), 58),
        'Bbadd9': (46, [46, 53, 58, 60], [53, 58, 60, 62], (65, 70), 53), 'Fsus4': (41, [48, 53, 58, 60], [53, 58, 60, 65], (65, 72), 60),
        'Cm9': (36, [48, 51, 55, 58], [51, 55, 58, 62], (62, 67), 55), 'Dm7': (38, [50, 53, 57, 60], [50, 53, 57, 60], (65, 69), 57),
        'Bb/D': (38, [50, 53, 58, 46], [50, 53, 58, 65], (65, 70), 58), 'F/A': (45, [45, 53, 57, 60], [53, 57, 60, 65], (65, 72), 57),
        'Gbmaj7': (42, [49, 53, 58, 61], [49, 54, 58, 65], None, None), 'Ebm9': (39, [51, 54, 58, 61], [51, 54, 58, 61], None, None), 'Abadd9': (44, [48, 51, 56, 58], [51, 56, 60, 63], None, None)}
TEILE = [('fern', 'Gm7 Gm7 Ebmaj7 Ebmaj7 Gm7 Fsus4'), ('see', 'Gm7 Ebmaj7 Bbadd9 Fsus4 Gm7 Ebmaj7 Cm9 Dm7'), ('nah', 'Ebmaj7 Bb/D Cm9 Gm7 Ebmaj7 Bbadd9 F/A Gm7 Cm9 Fsus4'),
         ('nebel', 'Gbmaj7 Ebm9 Gbmaj7 Abadd9 Fsus4'), ('hafen', 'Bbadd9 F/A Gm7 Ebmaj7 Bb/D Ebmaj7 Cm9 Fsus4 Bbadd9 F/A Ebmaj7'), ('ruhe', 'Bbadd9 Ebmaj7 Bbadd9 Bbadd9')]
UML, AB = [], {}                                           # Umlauf: (Beginn, Akkord, Abschnitt)
for _n, _a in TEILE:
    AB[_n] = len(UML) * U
    UML += [((len(UML) + i) * U, a, _n) for i, a in enumerate(_a.split())]
FERN, SEE, NAH, NEBEL, HAFEN, RUHE = (AB[k] for k in ('fern', 'see', 'nah', 'nebel', 'hafen', 'ruhe'))
ENDE = len(UML) * U
AKK = []
for _b, _a, _ in UML:
    if AKK and AKK[-1][2] == _a:
        AKK[-1] = (AKK[-1][0], AKK[-1][1] + U, _a)
    else:
        AKK.append((_b, U, _a))
RAUM = (2.2, 7.5, 160)
CELLO_HALL = (.45, .4)
_c = lambda u, z, k, a, e, lu, v=.4: (u * U + v, z, k, a, e, 0, lu, -.08)
CELLO = [_c(8, 'vc_mel', 62, .7, 9.6, -28), _c(10, 'vc_awe', 67, 0, 9.6, -27), _c(12, 'vc_awe', 43, 0, 9.4, -27), _c(13, 'vc_wist', 57, 0, 9.3, -27),
         _c(14, 'vc_awe', 74, 0, 12, -25.5), _c(16, 'vc_wist', 62, 0, 11, -26), _c(18, 'vc_wist', 67, 0, 9.4, -25.5), _c(20, 'vc_awe', 72, 0, 9.6, -25.5), _c(21, 'vc_mel', 74, .5, 12, -25),
         _c(24, 'vc_wist', 42, 0, 10.6, -23, 3), _c(25, 'vc_mel', 46, .6, 8.4, -23.5, 4), _c(26, 'vc_mel', 78, .7, 11, -25.5, 3), _c(27, 'vc_mel', 44, 0, 10.1, -23.5, 2), _c(28, 'vc_awe', 48, 0, 8.6, -24.5, 1),
         _c(29, 'vc_awe', 74, 0, 9.8, -22.5), _c(30, 'vc_awe', 72, 0, 9.6, -22.5), _c(31, 'vc_awe', 70, 0, 9.8, -22.5), _c(32, 'vc_awe', 67, 0, 9.9, -22.5), _c(33, 'vc_mel', 74, .5, 12.2, -23),
         _c(36, 'vc_wist', 48, 0, 9.5, -25), _c(37, 'vc_wist', 74, 0, 9.8, -22), _c(38, 'vc_wist', 72, 0, 9.5, -22), _c(39, 'vc_wist', 67, 0, 9.3, -22.5),
         _c(41, 'vc_awe', 43, 0, 11, -26), _c(43, 'vc_awe', 46, 0, 9.1, -27)]


def hell(b):
    """wie hell und nah das Licht ist"""
    return float(np.interp(b, [0, SEE, NAH, NEBEL - 2, NEBEL, HAFEN - 6, HAFEN + 1, HAFEN + 8 * U, RUHE, ENDE - U, ENDE], [.4, .55, .72, .92, 0, .05, .9, 1, .8, .45, .25]))


def kegel(tief, breit=3.0):
    """Verlauf: je Umlauf einmal aufblenden, Spitze auf Schlag TREFF"""
    out = [(0, 0)]
    for b, _, _ in UML:
        g = hell(b + TREFF)
        out += [(b + .01, tief * g), (b + TREFF - breit, tief * g * 1.3), (b + TREFF - breit / 2, .5 * g), (b + TREFF, g), (b + TREFF + breit / 2, .6 * g), (b + TREFF + breit * 1.5, tief * g * 1.3)]
    return out + [(ENDE + 2, 0)]


KREIS = (2 * U, .95, -TREFF / (2 * U) % 1)                 # läuft in der Mitte durch, wenn das Licht trifft
TRP, POS = 'Trumpet_Decay_Swell', 'Tenor_Trombone_Decay_Swell'
GIPFEL = 3.0                                               # s, bis diese Bläser am stärksten sind (gemessen)
SPUR = dict(
    muster=dict(z='Granular_Go_Easy', lu=-26.5, pan=-.22, h1=.28, h2=.2, hp=70, cent=-18, echo=(.75, .36), eq=[('shelf_hi', 500, 3)],
                kv=[(SEE, 0), (SEE + 2 * U, .55), (NAH, .8), (NEBEL - 2, 1), (NEBEL + 8, .35), (HAFEN - U, .15), (HAFEN, .9), (RUHE - U, 1), (RUHE + 2 * U, .3), (RUHE + 3 * U, 0)]),
    gegen=dict(z='Granular_Go_Easy', lu=-28.5, pan=.3, h1=.32, h2=.25, hp=90, cent=-17, echo=(1, .3), eq=[('shelf_hi', 500, 3)],
               kv=[(NAH - 2 * U, 0), (NAH + U, .7), (NEBEL - 2, 1), (NEBEL + 4, 0), (HAFEN - 1, 0), (HAFEN + U, .9), (RUHE - U, .9), (RUHE + U, 0)]),
    herz=dict(z='Granular_Go_Easy', lu=-26, h1=.12, h2=.05, hp=36, cent=-18, kv=[(SEE - 1, 0), (SEE + U, .6), (NAH, .9), (NEBEL - 2, 1), (NEBEL + 2, 0), (HAFEN - 1, 0), (HAFEN, 1), (RUHE, .8), (ENDE - U, 0)]),
    strahl=dict(z='Woodland_Wind', lu=-20.5, h1=.3, h2=.4, hp=110, kv=kegel(.2, 4), kreis=KREIS, eq=[('shelf_hi', 1500, 2)], lp=[(0, 1500), (NAH, 4000), (NEBEL, 1500), (HAFEN, 8000), (RUHE, 4000), (ENDE, 1200)]),
    teppich=dict(z='Halcyon_Strings', lu=-28, pan=.06, h1=.3, h2=.4, hp=80, eq=[('shelf_lo', 200, -3), ('shelf_hi', 900, 3)], lp=[(0, 900), (SEE, 1500), (NAH, 3000), (NEBEL, 1600), (HAFEN, 6000), (RUHE, 2500), (ENDE, 900)],
                 kv=[(0, 0), (6, .75), (SEE, .7), (NAH, .8), (NEBEL, 1), (HAFEN, 1), (RUHE, .9), (ENDE - 4, .4), (ENDE + 1, 0)]),
    glanz=dict(z='Celestial_Stops', lu=-29, h1=.35, h2=.55, hp=300, kreis=KREIS, lp=[(0, 3000), (HAFEN, 7000), (RUHE, 4000), (ENDE, 1500)], kv=[(b, v if b >= NAH - 1 else 0) for b, v in kegel(.1, 3)]),
    tiefe=dict(z='Windswept_Vessel', lu=-31.5, h1=.15, h2=.15, hp=34, lp=[(0, 500), (HAFEN, 1100), (ENDE, 400)], kv=[(0, 0), (SEE - 6, 0), (SEE + 6, .7), (NEBEL, 1), (HAFEN, 1), (RUHE, .8), (ENDE - 4, .3), (ENDE + 1, 0)]),
    dunst=dict(z='Slow_Reeds', lu=-25.5, h1=.35, h2=.5, hp=90, pan=-.1, lp=[(NEBEL, 900), (HAFEN - 10, 1800)], kv=[(NEBEL - 4, 0), (NEBEL + 5, 1), (HAFEN - U, 1), (HAFEN + 2, 0)]),
    licht=dict(z=TRP, lu=-24, h1=.35, h2=.6, hp=160, kreis=KREIS, lp=[(0, 1100), (SEE, 1500), (NAH, 2400), (NEBEL, 3200), (HAFEN, 4200), (RUHE, 3000), (ENDE, 1200)], kv=[(b, hell(b + TREFF)) for b, _, _ in UML]),
    licht2=dict(z=POS, lu=-26, h1=.35, h2=.5, hp=90, kreis=KREIS, lp=[(0, 800), (NAH, 1800), (HAFEN, 2800), (ENDE, 900)], kv=[(b, hell(b + TREFF)) for b, _, _ in UML]),
    chor=dict(z='chor_ahh', lu=-27, h1=.45, h2=.75, hp=180, lp=[(0, 2500), (HAFEN + 4 * U, 4500), (ENDE, 2000)],
              kv=[(b, v if b >= NAH + 5 * U and not NEBEL <= b < HAFEN + 2 * U else 0) for b, v in kegel(.35, 4)]),
    nah=dict(z='upclose', lu=-24, pan=.1, h1=.3, h2=.3, hp=36, eq=[('shelf_lo', 170, -2), ('peak', 260, -3, .8), ('shelf_hi', 1000, 4)]),
    weit=dict(z='felt', lu=-27, pan=-.1, h1=.5, h2=.6, hp=80, eq=[('shelf_hi', 1200, 4)]),
    zurueck=dict(z='upclose', lu=-29, h1=.4, h2=.6, hp=90, kreis=KREIS, umkehr=[(b + TREFF - 5, b + TREFF) for b, _, n in UML if n in ('nah', 'hafen') or b in (4 * U, 5 * U, HAFEN - U)]))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('leuchtfeuer', TITEL, BPM)
    rnd = random.Random(72)
    s.akk = [(b, d, LAGE[a][2]) for b, d, a in AKK]

    def gestimmt(name, b, k, d, v):
        r = 2 ** (SPUR[name]['cent'] / 1200)
        s.ton(name, b * r, k, d * r, v)

    def kl(b, k, d, v, fern=1):
        b = max(0, b + rnd.uniform(-.01, .02))
        d = min(d, next(x + y for x, y, _ in AKK if x <= b + .05 < x + y) - b + .3)
        s.ton('nah', b, k, d, v * rnd.uniform(.93, 1.06))
        s.ton('weit', b + .01, k, d + .6, v * fern)
    for i, (b, a, teil) in enumerate(UML):
        bass, mu, fl, tr, po = LAGE[a]
        if tr:                                             # das Licht: Bläser sind genau beim Vorbeistreichen am stärksten
            t = b + TREFF - GIPFEL / SP
            for k in tr if teil != 'fern' else tr[:1]:
                s.ton('licht', t + rnd.uniform(-.05, .05), k, 7.5, .6)
            if teil != 'fern':
                s.ton('licht2', t, po, 7.5, .6)
            for j, k in enumerate((fl[1], fl[2], fl[3], fl[1] + 12)):          # im Abschnitt gespiegelt: klingt rückwärts
                if any(x <= b + TREFF - 2 < y for x, y in SPUR['zurueck']['umkehr']):
                    s.ton('zurueck', b + TREFF - 5 + .04 + j * .05, k, 4.2, .7)
        # Klavier: ein tiefer Ton zum Beginn, zwei bis drei Töne als Antwort, wenn das Licht durch ist
        if teil != 'fern':
            kl(b, bass if bass > 36 else bass + 12, 10, .36 if teil != 'hafen' else .46, .6)
            if teil == 'hafen' and bass >= 41:
                kl(b + .01, bass - 12, 10, .4, .4)
        o = sorted({k + 12 for k in fl})
        if teil in ('see', 'nah', 'hafen', 'ruhe') or i in (3, 5):
            v = {'fern': .36, 'see': .38, 'nah': .42, 'hafen': .5, 'ruhe': .38}[teil]
            fig = [((TREFF + 1, o[2]), (TREFF + 2.5, o[1])), ((TREFF + 1, o[3]), (TREFF + 2, o[2]), (TREFF + 4, o[1])), ((TREFF + 1.5, o[1]), (TREFF + 3, o[3]))][i % 3]
            for e, k in fig:
                kl(b + e, k, 5, v * (1 if e < TREFF + 2 else .88))
        elif teil == 'nebel' and i % 2 == 1:
            kl(b + 7, o[1], 5, .32)
        # Muster: kleine Zelle aus sieben Sechzehnteln, sie wandert gegen den Takt
        if teil != 'fern':
            zelle = [0, None, 2, None, 1, 3, None] if teil in ('see', 'nebel', 'ruhe') else [0, 2, None, 1, 3, None, 2]
            for q in range(U * 4):
                z = zelle[(i * U * 4 + q) % 7]
                if z is None or (teil in ('nebel', 'ruhe') and rnd.random() < .4):
                    continue
                w = .8 + .2 * math.cos(2 * math.pi * (q / 4 - TREFF) / U)       # das Licht hebt auch das Muster etwas an
                gestimmt('muster', b + q / 4 + rnd.uniform(-.008, .012), mu[z], .4, (.62 if q % 4 == 0 else .48) * w * rnd.uniform(.88, 1.08))
            if teil in ('nah', 'hafen') or b >= NAH - 2 * U and teil == 'see':
                for q in range(U * 2):                     # Gegenstimme in Achteln, Fünfergruppe
                    z = [3, None, 2, 3, None][(i * U * 2 + q) % 5]
                    if z is not None:
                        gestimmt('gegen', b + q / 2 + .25 + rnd.uniform(-.01, .01), mu[z], .4, .5 * rnd.uniform(.85, 1.1))
            hb = bass if bass >= 41 else bass + 12
            if teil != 'nebel':
                for q in ((0, 6) if teil != 'hafen' else (0, 3, 6, 9)):
                    gestimmt('herz', b + q, hb if q % 6 == 0 or hb > 46 else hb + 12, 1.2, .62 if q == 0 else .46)
    for b, d, a in AKK:
        for k in LAGE[a][2]:
            s.ton('teppich', max(0, b - .6), k, d + 1.3, .6)
            s.ton('strahl', max(0, b - .4), k, d + .9, .6)
        tb = LAGE[a][0]
        s.ton('tiefe', max(0, b - .5), tb if tb >= 41 else tb + 12, d + 1, .6)
        if NEBEL <= b < HAFEN:
            for k in LAGE[a][2][:3]:
                s.ton('dunst', b - .5, k, d + 1, .6)
        elif b >= NAH - 1:
            for k in LAGE[a][2][1:]:
                s.ton('glanz', b - .4, k + 12 if k < 62 else k, d + .8, .55)
        if b >= NAH + 4 * U and not NEBEL <= b < HAFEN:
            for k in LAGE[a][3]:
                s.ton('chor', b - .3, k if k < 72 else 65 if k - 7 not in LAGE[a][3] else k, d + .5, .55)
    for name in ('teppich', 'strahl', 'chor', 'glanz', 'tiefe', 'dunst'):             # liegenbleibende Töne verschmelzen
        t, letzte, neu = s.tracks[name], {}, []
        for b, k, d, v in sorted(t.notes):
            x = letzte.get(k)
            if x and x[0] + x[2] > b - .03:
                x[2] = max(x[2], b + d - x[0])
                continue
            letzte[k] = [b, k, d, v]
            neu.append(letzte[k])
        t.notes[:] = [tuple(x) for x in neu]
    s.length = ENDE
    return s


def extra(n, spb):
    w = hp(wind(n, [(0, 900), (NAH * spb, 1500), (NEBEL * spb, 500), (HAFEN * spb, 2000), (ENDE * spb, 700)], [(0, 1), (ENDE * spb, .9)], 21), 260)
    u = 2 * np.pi * (np.arange(n) / 44100 / spb / KREIS[0] + KREIS[2])
    p = (np.sin(u) * .9 + 1) * np.pi / 4
    w = w * curve(n, [(b * spb, v) for b, v in kegel(.04, 2.6)])[:, None] * np.stack([np.cos(p), np.sin(p)], 1).astype(np.float32)
    meer = wind(n, [(0, 420), (NEBEL * spb, 300), (HAFEN * spb, 500), (ENDE * spb, 380)], [(0, 0), (4, 1), (SEE * spb, .8), (NAH * spb, .5), (NEBEL * spb, .9), (HAFEN * spb, .4), (RUHE * spb, .8), (ENDE * spb, .9), (ENDE * spb + 7, 0)], 33)
    welle = .55 + .45 * np.sin(2 * np.pi * np.arange(n) / 44100 / 11.7) * np.sin(2 * np.pi * np.arange(n) / 44100 / 7.3 + 1)
    meer = meer * welle[:, None].astype(np.float32)
    meer *= np.float32(10 ** (-41 / 20) / (np.sqrt((meer ** 2).mean()) + 1e-9))
    w *= np.float32(10 ** (-37 / 20) / (np.sqrt((w ** 2).mean()) + 1e-9))
    g = np.zeros((n, 2), np.float32)
    for a in {x[2] for x in AKK}:
        f = 440 * 2 ** ((LAGE[a][0] - 69) / 12)
        pts = [(0, 0)]
        for b, d, x in AKK:
            if x == a:
                pts += [(max(pts[-1][0] + .01, b * spb - .1), 0), (b * spb + .8, 1), ((b + d) * spb - .3, 1), ((b + d) * spb + .5, 0)]
        g += grund(n, [(f, .5), (f / 2 if f > 75 else 2 * f, .18)], int(f)) * curve(n, pts + [(n / 44100 + 5, 0)])[:, None]
    g *= curve(n, [(0, 0), (8, .3), (SEE * spb, .5), (NAH * spb, .8), (NEBEL * spb, .6), (HAFEN * spb, 1.1), (RUHE * spb, .7), (ENDE * spb, 0)])[:, None] * np.float32(.02)
    s = np.zeros((n, 2), np.float32)
    for b, q in ((NAH, .08), (HAFEN, .13), (HAFEN + 4 * U, .08), (HAFEN + 8 * U, .11)):
        setzen(s, schlag(66, 46.2, 7), b * spb, q)
    return dict(KEGEL=(w, .25, .35), MEER=(meer, .05, .05), GRUND=(g, 0, 0), SCHLAG=(s, .15, .4))
