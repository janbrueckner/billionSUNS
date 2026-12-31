"""billionSUNS – „Erdlicht“ neu: G-Dur, 64 bpm, etwa 7 Minuten. Klein, nah, warm – ein Lied ohne Worte.

Eigener Kern: Filzklavier aus nächster Nähe spielt eine richtige Melodie mit Begleitung, frei im Tempo. Dazu Gitarre
und das Cello als zweite Stimme (+1 Halbton = G-Dur-Pentatonik). Kein Dauerton, keine Muster, kein Schlagen, kaum
Hall. Im Mittelteil kurz nach Es-Dur, nur Gitarre und Geigen-Obertöne. Das Erde-Motiv e–h–a–g steht im Moll-Teil.
"""
import math
import random

import numpy as np
from amb import Stueck
from cine import curve
from misch import grund
from score import chord, mel, voice_progression

TITEL, BPM = 'Erdlicht', 64
A, A2, MOLL, ES, WEITE, ZURUECK, SCHLUSS, ENDE = 32, 96, 160, 224, 272, 352, 416, 440
HA = [('Gadd9', 4), ('Bm/F#', 4), ('Em7', 4), ('Cadd9', 4), ('Am7', 4), ('Em/G', 4), ('Cadd9', 4), ('Dsus4', 4)]
HB = [('Gadd9', 4), ('Bm7', 4), ('Em7', 4), ('Cmaj7', 4), ('Am7', 4), ('G/B', 4), ('Cadd9', 4), ('D', 4)]
HE = [('Em', 4), ('Cmaj7', 4), ('G', 4), ('D/F#', 4), ('Em', 4), ('Am7', 4), ('Cmaj7', 4), ('Bm7', 4)]
HR = [('G', 4), ('D/F#', 4), ('Em7', 4), ('Cmaj7', 4), ('G/B', 4), ('Am7', 4), ('Cadd9', 4), ('Dsus4', 4)]
FORM = [('Gadd9', 8), ('Em7', 8), ('Cadd9', 8), ('Dsus4', 8)] + HA + HB + HA + HB + HE * 2 + [('Ebmaj7', 8), ('Cm9', 8), ('Abmaj7', 8), ('Bbsus4', 8), ('Am7', 8), ('Dsus4', 8)] \
    + HR * 2 + [('Cmaj7', 4), ('G/B', 4), ('Am7', 4), ('Dsus4', 4)] + HA + HB + [('Gadd9', 8), ('Cmaj7', 8), ('Gadd9', 8)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (1.9, 5.0, 180)
CELLO_HALL = (.4, .2)
CELLO = [(A2 + 16.5, 'vc_wist', 64, 5.4, 9.0, 0, -30, .22),                     # c'
         (A2 + 30, 'vc_awe', 65, 0, 4.9, 1, -28.5, .22), (A2 + 44, 'vc_wist', 71, 5.8, 11.4, 1, -29.5, .22), (A2 + 56, 'vc_wist', 53, 5.8, 12, 1, -28, .22),
         (MOLL + .3, 'vc_mel', 75, 6.2, 11.4, 0, -28.5, .2), (MOLL + 9, 'vc_mel', 61, 0, 4.7, 1, -28, .2), (MOLL + 16, 'vc_awe', 75, 0, 4.8, 1, -28.5, .2), (MOLL + 24.3, 'vc_mel', 64, 0, 4.4, 0, -29.5, .2),
         (MOLL + 32.3, 'vc_wist', 59, 9, 12.4, 1, -27.5, .2), (MOLL + 40.2, 'vc_awe', 53, 6, 9.9, 1, -27, .2), (MOLL + 56, 'vc_awe', 64, 0, 5, 0, -28, .2),
         (WEITE + .3, 'vc_awe', 70, 0, 7.4, 1, -26.5, .2), (WEITE + 12.4, 'vc_wist', 73, 5.9, 11.2, 1, -27, .2), (WEITE + 24, 'vc_awe', 77, 6, 11.4, 1, -28, .2),
         (WEITE + 32.3, 'vc_mel', 70, .6, 7.4, 1, -26, .2), (WEITE + 44.4, 'vc_mel', 68, .4, 6.6, 1, -26, .2), (WEITE + 56, 'vc_wist', 73, 0, 5.7, 1, -26.5, .2), (WEITE + 68, 'vc_mel', 73, 1.4, 8, 1, -28.5, .2),
         (ZURUECK + 32, 'vc_awe', 49, 0, 5, 1, -29.5, .2), (SCHLUSS + 1, 'vc_mel', 53, 0, 6.8, 1, -28.5, .2)]
CELLO = [(*c[:6], c[6] + 3, c[7]) for c in CELLO]          # zweite Stimme, soll neben dem Klavier bestehen
SPUR = dict(
    nah=dict(z='upclose', lu=-25.5, pan=-.06, h1=.22, h2=.1, hp=38, eq=[('peak', 260, -2.5, .8), ('shelf_hi', 2500, 2)]),
    raum=dict(z='felt', lu=-31, pan=.05, h1=.4, h2=.35, hp=70),
    gitarre=dict(z='gitarre', lu=-31, pan=.32, h1=.35, h2=.25, hp=90, eq=[('shelf_hi', 4500, -3)],
                 kv=[(A2 - 2, 1.3), (MOLL, 1.3), (ES - 6, .7), (WEITE - 6, .62), (WEITE + 24, 1.4), (ZURUECK, 1.4), (ENDE, 1.1)]),
    oben=dict(z='hviolin', art='streich', lu=-38, pan=-.3, h1=.5, h2=.6, dunkel=2600, hell=6000,
              kv=[(ES - 2, 0), (ES + 10, .7), (ES + 34, .8), (WEITE + 2, 0), (SCHLUSS - 2, 0), (SCHLUSS + 8, .55), (ENDE - 4, 0)]),
    warm=dict(z='csl', art='streich', lu=-33.5, pan=-.2, h1=.4, h2=.25, dunkel=900, hell=3000,
              kv=[(A2 + 28, 0), (A2 + 44, .4), (MOLL, .5), (ES - 6, .6), (ES + 2, 0), (WEITE - 14, 0), (WEITE + 4, .7), (WEITE + 40, .9), (ZURUECK - 6, .6), (ZURUECK + 6, 0)]),
    warm2=dict(z='csl', art='streich', lu=-34, pan=.12, h1=.4, h2=.25, dunkel=900, hell=3000,
               kv=[(MOLL, 0), (MOLL + 16, .5), (ES - 6, .6), (ES + 2, 0), (WEITE - 14, 0), (WEITE + 4, .7), (WEITE + 40, .9), (ZURUECK - 6, .6), (ZURUECK + 6, 0)]))

TA = 'b4:3 a4:1 | f#4:4 | g4:2 b4:2 | e5:4 | e5:2 d5:1 c5:1 | b4:4 | g4:2 a4:2 | a4:4'
TB = 'd5:3 e5:1 | d5:2 b4:2 | b4:3 g4:1 | g4:4 | c5:2 e5:2 | d5:2 b4:2 | e5:3 d5:1 | d5:4'
TA2 = 'b4:1.5 d5:.5 b4:1 a4:1 | f#4:4 | g4:1 a4:1 b4:2 | e5:4 | e5:1.5 f#5:.5 e5:1 c5:1 | b4:4 | g4:1.5 b4:.5 a4:2 | a4:4'
TE = 'e4:1 b4:1.5 a4:.5 g4:1 | g4:3 f#4:1 | d4:2 e4:2 | f#4:4 | e4:1 b4:1.5 a4:.5 g4:1 | g4:2 e4:1 g4:1 | a4:3 b4:1 | b4:4'
TE2 = 'e4:1 b4:1.5 a4:.5 g4:1 | g4:2 e5:2 | d5:3 b4:1 | a4:4 | g4:1 b4:1.5 a4:.5 g4:1 | c5:2 b4:1 a4:1 | g4:3 f#4:1 | f#4:4'
TR = 'g4:1 d5:1.5 c5:.5 b4:1 | b4:3 a4:1 | g4:2 b4:2 | e5:4 | d5:1 g5:1.5 f#5:.5 e5:1 | e5:2 c5:1 e5:1 | e5:3 d5:1 | d5:4'
TR2 = 'g4:1 d5:1.5 c5:.5 b4:1 | b4:1 d5:2 f#5:1 | g5:3 e5:1 | e5:4 | d5:1 g5:1.5 f#5:.5 e5:1 | e5:2 a5:1 g5:1 | g5:3 e5:1 | d5:4'
RUB = lambda b: .11 * math.sin(2 * math.pi * b / 16) + .07 * math.sin(2 * math.pi * b / 9.3 + 1)    # freies Tempo


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('erdlicht', TITEL, BPM)
    rnd = random.Random(12)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b % 32 else None)[0]
        s.akk.append((b, d, prev))

    def kl(b, k, d, v, fern=.75):
        b = max(0, b + RUB(b) + rnd.uniform(-.018, .022))
        v *= rnd.uniform(.9, 1.08)
        s.ton('nah', b, k, d, v)
        if fern:
            s.ton('raum', b + .01, k, d + .5, v * fern)

    def git(b, k, d, v):
        s.ton('gitarre', max(0, b + RUB(b) + rnd.uniform(-.02, .03)), k, d, v * rnd.uniform(.88, 1.08))

    def melodie(t, b0, v=.55, tr=0, oktave=False):
        toene = mel(t)[0]
        for i, (a, k, d, _) in enumerate(toene):
            takt = int(a // 4)
            bogen = .86 + .2 * math.sin(math.pi * min(1, ((a % 16) + 1) / 13))        # viertaktige Phrase schwillt und fällt
            kl(b0 + a + .015, k + tr, d * 1.05, v * bogen * (1.06 if a % 4 == 0 else .95) * (.9 if takt % 8 == 7 else 1))
            if oktave and d >= 1.5:
                kl(b0 + a + .03, k + tr + 12, d, v * .5, 1)

    def links(b0, b1, art, v=.36):
        for b, d, sym in AKK:
            if not b0 <= b < b1:
                continue
            _, pcs, bass = chord(sym)
            tief = next(k for k in range(36, 48) if k % 12 == bass)                    # C2–H2
            mitte = [k for k in range(tief + 7, 72) if k % 12 in pcs]
            m = [mitte[0], *[k for k in mitte if k >= tief + 14][:3]]
            if art == 'lose':                                                         # Bass, dann Dezime, dann Ruhe
                kl(b, tief, d, v * 1.05)
                kl(b + 1, m[1], d - 1, v * .72)
                kl(b + 2 + rnd.choice([0, .5]), m[2], d - 2, v * .62)
                if d > 4:
                    kl(b + 5, m[-1], 3, v * .5)
            elif art == 'achtel':
                for t in range(0, int(d), 4):
                    for q, k in enumerate((tief, m[0], m[1], m[2], m[-1], m[2], m[1], m[0])):
                        if q == 7 and rnd.random() < .4:
                            continue
                        kl(b + t + q * .5, k, 2.2 if q else 4, v * (1.05 if q == 0 else .66 if q % 2 else .74))
            elif art == 'akkord':
                for q, k in enumerate((tief, *m[1:])):
                    kl(b + q * .07, k, d, v * (.95 if q == 0 else .68))
    # Vorspiel: vier Akkorde, die sich suchen
    links(0, A, 'akkord', .36)
    for b, k in ((4, 74), (5.5, 71), (12, 76), (13, 74), (20, 79), (21.5, 76), (28, 74), (29, 69)):
        kl(b, k, 4, .36)
    links(A, A2, 'lose')
    melodie(TA, A)
    melodie(TB, A + 32, .57)
    links(A2, MOLL, 'achtel', .33)
    melodie(TA2, A2, .56)
    melodie(TB, A2 + 32, .6)
    links(MOLL, MOLL + 32, 'akkord', .36)
    links(MOLL + 32, ES, 'achtel', .34)
    melodie(TE, MOLL, .52)
    melodie(TE2, MOLL + 32, .57)
    links(WEITE, ZURUECK, 'achtel', .4)
    melodie(TR, WEITE, .62)
    melodie(TR2, WEITE + 32, .68, oktave=True)
    melodie('e5:4 | d5:3 b4:1 | c5:2 a4:2 | a4:4', WEITE + 64, .54)
    links(ZURUECK, SCHLUSS, 'lose', .33)
    melodie(TA, ZURUECK, .48)
    melodie('d5:3 e5:1 | d5:2 b4:2 | b4:3 g4:1 | g4:4 | c5:2 e5:2 | d5:4 | r:4 | a4:2 b4:2', ZURUECK + 32, .44)
    links(SCHLUSS, ENDE, 'akkord', .32)
    for b, k, v in ((SCHLUSS + 2, 79, .34), (SCHLUSS + 4, 78, .3), (SCHLUSS + 6, 74, .3), (SCHLUSS + 11, 76, .3), (SCHLUSS + 13, 74, .28), (SCHLUSS + 19, 71, .3), (SCHLUSS + 21, 79, .22)):
        kl(b, k, 6, v)
    # Gitarre: zuerst nur Antworten in den Pausen, in Es-Dur allein, danach mitlaufend
    for b, ks in ((A + 6.5, (71, 74)), (A + 14.5, (67, 72, 76)), (A + 22.5, (67, 71)), (A + 30, (69, 74, 79)), (A + 46.5, (71, 72)), (A + 62, (66, 69, 74))):
        for q, k in enumerate(ks):
            git(b + q * .5, k, 3, .4)
    for b, d, v in s.akk:
        if A2 <= b < MOLL:
            for q, k in ((1.5, v[1]), (2.5, v[2]), (3.5, v[3])):
                git(b + q, k, 2.5, .36)
        elif ES <= b < WEITE:
            for t in range(0, d, 4):
                w = [v[0], v[1], v[2], v[3], v[2] + 12 if t else v[3], v[3], v[2], v[1]]
                for q, k in enumerate(w):
                    if q == 5 and rnd.random() < .5:
                        continue
                    git(b + t + q * .5, k, 2.4, .5 if q == 0 else .4)
            git(b + .02, v[0] - 12, d, .45)
        elif WEITE + 32 <= b < ZURUECK:
            for q, k in ((.5, v[1]), (1.5, v[2]), (2.5, v[3]), (3.5, v[2])):
                git(b + q, k, 2, .36)
        elif ZURUECK + 32 <= b < SCHLUSS and b % 8 == 4:
            for q, k in ((1.5, v[2]), (2.5, v[3])):
                git(b + q, k, 3, .34)
    for q, k in enumerate((55, 62, 67, 71, 74, 81)):
        git(ENDE - 8 + q * .4, k, 9, .42)
    s.stimme('oben', s.text('g6:8 | eb6:8 | c6:8 | f6:8 | e6:8 | d6:8', ES) + s.text('d6:8 | e6:8 | d6:12', SCHLUSS), ein=3)
    lin = lambda a, e, st: [(b, v[st], d) for b, d, v in s.akk if a <= b < e]
    s.stimme('warm', lin(A2 + 32, ES, 0) + lin(WEITE - 16, ZURUECK, 0), ein=1.8)
    s.stimme('warm2', lin(MOLL, ES, 1) + lin(WEITE - 16, ZURUECK, 1), ein=1.8)
    s.length = ENDE
    return s


def extra(n, spb):
    g = grund(n, [(97.999, .4), (48.999, .3)])           # nur im weiten Teil ein Hauch Fundament
    k = curve(n, [(0, 0), (WEITE * spb, 0), ((WEITE + 12) * spb, 1), ((ZURUECK - 16) * spb, .8), (ZURUECK * spb, 0)])
    return dict(GRUND=(g * k[:, None] * .007, 0, 0))
