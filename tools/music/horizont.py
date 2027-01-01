"""billionSUNS – „Ereignishorizont“: d-dorisch → D-Dur, Schlag = 1 Sekunde, etwa 9 Minuten.

Eigener Kern: Jemand fällt in ein Schwarzes Loch und ruft. Draußen kommt derselbe Dreitonruf jedes Mal langsamer, später
und dunkler an (Zeitdehnung und Rotverschiebung), der letzte friert ein. Die Scheibe aus Materie kreist dagegen immer
schneller und sinkt dabei nach innen. Der Bass fällt das ganze Stück lang und kommt doch nie unten an (Shepard-Bass),
dazu gleitet der Shepard-Ton rückwärts, also endlos abwärts. Hinter dem Horizont (312) läuft alles rückwärts: derselbe
Ruf, dieselben Glocken. Kein Riss an der Grenze, denn wer fällt, merkt dort nichts.
Klänge fast nur aus Acoustic Shadows (Lea Bertucci), dazu Marimba, Filzklavier und Klangschale.
"""
import random

import numpy as np
from amb import Stueck
from cine import S, curve
from misch import schlag, setzen
from scipy.signal import resample_poly
from score import chord
from sfz import SR

TITEL, BPM = 'Ereignishorizont', 60
HORIZONT, DANACH, ENDE = 312, 450, 540
AKK = [(0, 62, 'Dm9'), (62, 32, 'A/C#'), (94, 34, 'Am7/C'), (128, 36, 'G/B'), (164, 38, 'Bbmaj7'), (202, 60, 'Asus4'),
       (262, 14, 'Dm9'), (276, 12, 'A/C#'), (288, 10, 'Am7/C'), (298, 7, 'G/B'), (305, 7, 'Bbmaj7'),      # der Fall wird schneller
       (312, 60, 'Bbmaj9'), (372, 44, 'F/A'), (416, 34, 'Gm9'), (450, 90, 'Dadd9')]
FALL = [38, 37, 36, 35, 34, 33, 26, 25, 24, 23, 22, 22, 21, 19, 14]          # Basslinie, fällt immer weiter
# Bass und drei Oberstimmen. Northern Sky klingt ab Taste 47 eine Oktave tiefer als gespielt, die Oberstimmen stehen daher hoch.
LAGE = {'Dm9': (38, [62, 69, 76]), 'A/C#': (37, [64, 69, 76]), 'Am7/C': (36, [67, 72, 76]), 'G/B': (47, [67, 71, 74]), 'Bbmaj7': (46, [65, 70, 74]),
        'Asus4': (45, [64, 69, 74]), 'Bbmaj9': (46, [65, 69, 74]), 'F/A': (45, [65, 69, 72]), 'Gm9': (43, [67, 70, 74]), 'Dadd9': (38, [66, 69, 76])}
# Rufe: (Beginn, Abstand der Töne, Töne) – jeder Abstand etwa 1,25-mal so lang wie der vorige
RUFE = [(40, 4.5, (76, 74, 69)), (66, 5.4, (76, 73, 69)), (98, 6.8, (76, 72, 67)), (132, 8.4, (74, 71, 67)), (169, 10, (74, 69, 65)), (213, 12.5, (74, 69, 64))]
LETZTER = (457, 16, (76, 74, 69))
INNEN = [(316, 370, (65, 69, 74), 10.5), (374, 414, (65, 69, 72), 8.5), (418, 449, (67, 70, 74), 6.5)]     # (von, bis, Töne in Hörreihenfolge, Abstand), rückwärts
RAUM = (3.0, 11.5, 130)
CELLO = []

TRP, POS, LANG, KURZ = 'Trumpet', 'Tenor_Trombone', '_Decay_Swell_with_Room_Sound_(Long)', '_Decay_Swell_with_Room_Sound_(Short)'
SPUR = dict(
    flaeche=dict(z='Granular_Northern_Sky', lu=-25, h1=.25, h2=.4, hp=70, eq=[('peak', 300, -2.5)], kv=[(0, 0), (16, .8), (60, 1), (262, 1.05), (306, 1.25), (320, .8), (372, 1), (450, 1.05), (510, .8), (ENDE, .5)]),
    tief=dict(z='Granular_Northern_Sky', lu=-29.5, h1=.2, h2=.2, hp=36, eq=[('shelf_lo', 110, -7)], kv=[(0, 0), (10, .9), (300, 1.15), (318, .8), (450, 1), (ENDE, .6)]),
    dunkel=dict(z='Granular_Dark_Dream', lu=-29.5, pan=-.1, h1=.3, h2=.5, hp=90, kv=[(24, 0), (50, .5), (196, .6), (226, .75), (306, 1.1), (322, .7), (410, .9), (452, 0)]),
    schimmer=dict(z='Granular_Jasmine', lu=-32.5, pan=.12, h1=.35, h2=.6, hp=220, cent=13, kv=[(58, 0), (80, .6), (200, .8), (262, .5), (310, .35), (330, .9), (416, 1), (470, 1), (ENDE, .4)]),
    ruf=dict(z=TRP + LANG, lu=-24, pan=-.12, h1=.35, h2=.7, hp=170, kv=[(0, 1), (160, 1), (262, 1.1), (450, 1.3), (497, 1.1), (515, .8), (530, .45), (ENDE, .1)], stand=[(491.5, 495.5, ENDE)],
             lp=[(0, 6500), (62, 6000), (96, 4600), (130, 3400), (168, 2500), (212, 1800), (262, 1400), (440, 2400), (472, 1700), (494, 1300), (512, 800), (532, 480)]),
    innen=dict(z=TRP + LANG, lu=-27, pan=.1, h1=.35, h2=.75, hp=170, lp=[(0, 4200), (416, 5200), (ENDE, 5200)], umkehr=[(a, b) for a, b, _, _ in INNEN]),
    posaune=dict(z=POS + KURZ, lu=-31, pan=.25, h1=.35, h2=.6, hp=80, lp=[(0, 2600), (240, 1400), (ENDE, 900)]),
    atem=dict(z=POS + '_Harmon_Mute_Variations', lu=-37, pan=-.4, h1=.35, h2=.45, hp=100, kv=[(0, 0), (8, 1), (120, .5), (310, .5), (320, 1), (448, .8), (ENDE, .6)]),
    sog=dict(z=POS + '_Shepard_Tone', lu=-31, h1=.3, h2=.55, hp=90, kv=[(146, 0), (196, .45), (262, .75), (306, 1.1), (316, .45), (400, .28), (446, 0)],
             lp=[(0, 900), (146, 900), (306, 3000), (330, 1300), (ENDE, 800)], umkehr=[(140, 316), (316, 448)]),
    scheibe=dict(z='arp', lu=-29.5, h1=.4, h2=.35, hp=60, kreis=(19, .85, 0), kv=[(0, 4.6), (120, 3.7), (200, 2.3), (260, 1.45), (300, 1.2), (311, .5), (313, 0), (460, 0), (461, 5), (ENDE, 4)],
                 lp=[(0, 3600), (200, 2600), (290, 1500), (312, 650), (455, 650), (460, 3000), (ENDE, 2000)]),
    scheibe2=dict(z='felt', lu=-32.5, h1=.4, h2=.4, hp=50, kreis=(31, .7, .5), kv=[(0, 2.6), (200, 1.6), (290, 1.4), (311, .5), (313, 0), (460, 0), (461, 2.4), (ENDE, 2)]),
    hauch=dict(z='feltpad', lu=-32, pan=.08, h1=.45, h2=.6, hp=70, kv=[(0, .8), (60, .5), (200, 0), (314, 0), (326, .9), (450, 1), (ENDE, .7)]),
    glocken=dict(z='Percussion_Flock_of_Bells', lu=-34, pan=.35, h1=.35, h2=.8, hp=250, cent=70, umkehr=[(318, 340), (352, 372), (392, 416)]),
    triangel=dict(z='Percussion_Triangle_Decay_Swell', lu=-40, pan=-.5, h1=.35, h2=.7, hp=900, cent=38),
    becken=dict(z='Percussion_Cymbal_Swell', lu=-35, h1=.3, h2=.6, hp=250),
    schale=dict(z='bowl', lu=-35, h1=.3, h2=.7, cent=-576))


def gestimmt(s, name, b, k, d, v):
    """Umstimmen (cent) dehnt die Datei, deshalb Zeiten vorher mit demselben Faktor schreiben."""
    r = 2 ** (SPUR[name]['cent'] / 1200)
    s.ton(name, b * r, k, d * r, v)


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def naechster(m, pcs):
    return min(range(30, 100), key=lambda k: (k % 12 not in pcs, abs(k - m), k))


def build():
    s = Stueck('horizont', TITEL, BPM)
    rnd = random.Random(9)
    for b, d, sym in AKK:
        bass, oben = LAGE[sym]
        s.akk.append((b, d, [bass] + oben))
        ue = min(1.6, d * .15)
        s.ton('tief', max(0, b - ue / 2), bass, d + ue * .8, .6)
        for k in oben:
            s.ton('flaeche', max(0, b - ue / 2 + rnd.uniform(0, .6)), k, d + ue * .8, .6)
    for b, d, k in ((28, 66, 57), (94, 34, 55), (128, 36, 59), (164, 38, 58), (202, 60, 57), (262, 50, 57), (262, 14, 62), (288, 24, 55), (312, 60, 58), (312, 60, 65), (372, 44, 57), (372, 44, 65), (416, 36, 55), (416, 36, 62)):
        s.ton('dunkel', b, k, d + 1.5, .55)
    # Jasmine klingt immer eine Quinte höher mit
    for b, d, k in ((58, 36, 69), (94, 34, 72), (128, 36, 67), (164, 38, 65), (202, 60, 69), (262, 14, 69), (276, 12, 69), (288, 10, 72), (298, 7, 67), (305, 7, 65),
                    (312, 60, 65), (340, 32, 74), (372, 44, 72), (416, 34, 67), (432, 18, 74), (450, 86, 69), (478, 58, 74)):
        gestimmt(s, 'schimmer', b, k, d + 1, .5)
    # Rufe: jeder Ton klingt in den nächsten hinein
    for b, ab, toene in RUFE:
        for i, k in enumerate(toene):
            s.ton('ruf', b + i * ab, k, ab * 1.1 + 2.5, .62 - i * .08)
    b, ab, toene = LETZTER
    for i, k in enumerate(toene):
        s.ton('ruf', b + i * ab, k, ab * 1.2 + 2 if i < 2 else ENDE - 3 - b - i * ab, .6 - i * .08)
    # hinter dem Horizont: dieselben Rufe rückwärts (die Datei wird im Abschnitt umgedreht, also gespiegelt geschrieben)
    for a, e, toene, ab in INNEN:
        t_ende = e - 3.5
        for i, k in enumerate(reversed(toene)):
            ton_ende = t_ende - i * ab                       # hier soll der Ton (sein Ansatz) hörbar enden
            s.ton('innen', a + (e - ton_ende), k, ab * 1.1 + 2, .55)
    for b, d, k in ((186, 14, 53), (234, 24, 52), (290, 14, 45), (432, 16, 43), (494, 30, 50)):
        s.ton('posaune', b, k, d, .5)
    for b, d, k in ((0, 60, 45), (64, 26, 45), (316, 54, 46), (373, 42, 45), (417, 31, 43), (452, 76, 50)):
        s.ton('atem', b, k, d, .6)
    for a, e in SPUR['sog']['umkehr']:
        b = a + 2
        while b < e - 12:
            s.ton('sog', b, (50, 62)[int(b / 38) % 2], min(44, e - b - 6), .7)
            b += 38
    # Scheibe: kreist immer schneller und sinkt nach innen
    b, i = 70.0, 0
    muster = (9, 4, 0, 5, -3)
    while b < HORIZONT - .1:
        u = (b - 70) / (HORIZONT - 70)
        pcs = chord(akkord(b + .05))[1]
        mitte = 77 - 22 * u ** 1.3
        k = naechster(mitte + muster[i % 5], pcs)
        v = (.34 + .2 * u) * (1.15 if i % 5 == 0 else .85)
        s.ton('scheibe', b + rnd.uniform(-.015, .02), k, 1.2, v * rnd.uniform(.85, 1.1))
        if i % 5 == 0:
            s.ton('scheibe2', b + .02, naechster(mitte - 14, pcs), 3.5, .3 + .15 * u)
        b += 1 / (.42 * (6.4 / .42) ** u)
        i += 1
    # danach kreist sie wieder ganz langsam, weit weg
    for b, k, t in ((462, 78, 0), (466.5, 74, 0), (471.5, 69, 62), (481, 81, 0), (486, 76, 0), (491.5, 69, 57), (502, 78, 0), (508, 74, 0), (515, 69, 62), (526, 76, 50)):
        s.ton('scheibe', b, k, 2, .36)
        if t:
            s.ton('scheibe2', b + .03, t, 8, .3)
    for b, d, _ in AKK:                                      # Filzfläche: am Anfang, hinter dem Horizont und am Schluss
        if b < 62 or b >= 312:
            sym, x = akkord(b + .1), b + 2
            while x < b + d - 10:
                for j, k in enumerate(rnd.sample(LAGE[sym][1], 3)):
                    s.ton('hauch', x + j * rnd.uniform(1.2, 2.2), k - (0 if j == 2 else 12), 10, rnd.uniform(.34, .48))
                x += rnd.choice((15, 17, 19))
    for b, d in ((5, 12), (80, 12), (146, 12), (250, 11), (452, 12), (512, 12)):
        gestimmt(s, 'glocken', b, 48, d, .45)
    for a, e in SPUR['glocken']['umkehr']:
        gestimmt(s, 'glocken', a + 2, 48, 12, .45)
    for b in (22, 112, 196, 342, 402, 476):
        gestimmt(s, 'triangel', b, 48, 11, .5)
    for b in (255.5, 305.2, 443.2):
        s.ton('becken', b, 48, 10, .5)
    for b in (0, 126, 262, HORIZONT, DANACH, 524):
        gestimmt(s, 'schale', b, 74, 12, .5)
    # liegenbleibende Töne verschmelzen, sonst schneidet das Ende des alten den neuen ab; die Scheibe kürzt stattdessen
    for name, t in s.tracks.items():
        letzte, neu = {}, []
        for b, k, d, v in sorted(t.notes):
            a = letzte.get(k)
            if a and a[0] + a[2] > b - .05:
                if name in ('scheibe', 'scheibe2'):
                    a[2] = max(.05, b - a[0] - .03)
                else:
                    a[2] = max(a[2], b + d - a[0])
                    continue
            letzte[k] = [b, k, d, v]
            neu.append(letzte[k])
        t.notes[:] = [tuple(q) for q in neu]
    s.length = ENDE
    return s


def extra(n, spb):
    # Shepard-Bass: dieselbe Linie in mehreren Oktaven, laut ist immer nur die Mitte; fällt dauernd und bleibt doch tief
    q = 12
    m = n // q + 2
    t = np.arange(m) * q / SR
    px, py = [0], [FALL[0]]
    for (b, d, _), a, z in zip(AKK[1:], FALL, FALL[1:]):
        g = min(4, d * .5)
        px += [b - g * .6, b + g * .4]
        py += [a, z]
    p = np.interp(t, px, py)
    y = np.zeros((m, 2))
    r = np.random.default_rng(5)
    for k in range(-1, 5):
        h = p + 12 * k
        w = np.exp(-((h - 35.5) / 6.5) ** 2)
        f = 440 * 2 ** ((h - 69) / 12)
        for c in (0, 1):
            for det in (-.06, .08):
                y[:, c] += w * np.sin(2 * np.pi * np.cumsum(f + det * (1 + .3 * c)) * q / SR + r.uniform(0, 6))
    g = resample_poly(y, q, 1, axis=0)[:n].astype(np.float32)
    g *= curve(n, [(0, 0), (12, .6), (200, .8), (300, 1.1), (316, .7), (450, .8), (520, .6), (ENDE, 0)])[:, None] * np.float32(.022)
    s = np.zeros((n, 2), np.float32)
    for b, f, a in ((0, 36.7, .07), (62, 34.6, .06), (128, 30.9 * 2, .06), (202, 55, .07), (262, 36.7, .1), (288, 32.7, .1), (305, 58.3, .1), (HORIZONT, 29.1 * 2, .15), (DANACH, 36.7, .11)):
        setzen(s, schlag(f * 1.5, f, 9), b, a)
    return dict(GRUND=(g, 0, 0), SCHLAG=(s, .15, .6))
