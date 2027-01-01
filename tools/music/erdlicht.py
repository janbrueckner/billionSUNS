"""billionSUNS – „Erdlicht“, Fassung 2: G-Dur, 64 bpm, etwa 7 Minuten. Klein, nah, warm – ein Lied ohne Worte.

Eigener Kern: Filzklavier aus nächster Nähe spielt eine richtige Melodie mit Begleitung, frei im Tempo, wie allein im Zimmer.
Das Cello singt die zweite Stimme (+1 Halbton = G-Dur-Pentatonik). Im Mittelteil kurz nach Es-Dur, da ist das Klavier ganz allein.
Nur im weiten Teil geht dahinter ein Himmel auf: weiche Streicherfläche, ein Hauch Chor, einmal eine ferne Trompete.
Keine Gitarre, kein Muster, kein Schlag, kaum Hall.
"""
import math

import numpy as np
from klang import Klang, akkordtoene, bassgrund, basston, finde, luft, sp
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
CELLO = [(*c[:6], c[6] + 3.5, c[7]) for c in CELLO]          # zweite Stimme, soll neben dem Klavier bestehen
SPUR = dict(
    nah=sp('nah', lu=-20.5, h1=.24, h2=.1, lp=[(0, 7000), (A2, 9000), (WEITE, 12000), (ZURUECK, 8000), (ENDE, 5500)]),
    weit=sp('weit', lu=-28, h1=.42, h2=.32),
    warm=sp('halcyon', lu=-27, lp=[(0, 900), (MOLL, 2200), (WEITE + 30, 6000), (ZURUECK, 1800), (ENDE, 900)],
            kv=[(A2 - 4, 0), (A2 + 24, .5), (MOLL, .65), (ES - 8, .8), (ES, 0), (WEITE - 16, 0), (WEITE + 2, .8), (WEITE + 40, 1.1), (ZURUECK - 4, .7), (ZURUECK + 12, .3), (SCHLUSS, .5), (ENDE - 4, .3), (ENDE + 1, 0)]),
    wald=sp('wald', lu=-28.5, kv=[(WEITE - 12, 0), (WEITE + 4, .6), (WEITE + 36, 1.1), (ZURUECK - 8, .7), (ZURUECK + 6, 0)], lp=[(WEITE, 2500), (WEITE + 40, 7000), (ZURUECK, 2500)]),
    oben=sp('himmel', lu=-32, kv=[(ES, 0), (ES + 12, .5), (WEITE - 4, .4), (WEITE + 36, 1), (ZURUECK, 0), (SCHLUSS - 4, 0), (SCHLUSS + 8, .6), (ENDE - 2, 0)]),
    summ=sp('summ', lu=-32, kv=[(WEITE + 26, 0), (WEITE + 40, 1), (ZURUECK - 8, .8), (ZURUECK + 2, 0)]),
    trompete=sp('trompete', lu=-28), posaune=sp('posaune', lu=-29))

TA = 'b4:3 a4:1 | f#4:4 | g4:2 b4:2 | e5:4 | e5:2 d5:1 c5:1 | b4:4 | g4:2 a4:2 | a4:4'
TB = 'd5:3 e5:1 | d5:2 b4:2 | b4:3 g4:1 | g4:4 | c5:2 e5:2 | d5:2 b4:2 | e5:3 d5:1 | d5:4'
TA2 = 'b4:1.5 d5:.5 b4:1 a4:1 | f#4:4 | g4:1 a4:1 b4:2 | e5:4 | e5:1.5 f#5:.5 e5:1 c5:1 | b4:4 | g4:1.5 b4:.5 a4:2 | a4:4'
TE = 'e4:1 b4:1.5 a4:.5 g4:1 | g4:3 f#4:1 | d4:2 e4:2 | f#4:4 | e4:1 b4:1.5 a4:.5 g4:1 | g4:2 e4:1 g4:1 | a4:3 b4:1 | b4:4'
TE2 = 'e4:1 b4:1.5 a4:.5 g4:1 | g4:2 e5:2 | d5:3 b4:1 | a4:4 | g4:1 b4:1.5 a4:.5 g4:1 | c5:2 b4:1 a4:1 | g4:3 f#4:1 | f#4:4'
TR = 'g4:1 d5:1.5 c5:.5 b4:1 | b4:3 a4:1 | g4:2 b4:2 | e5:4 | d5:1 g5:1.5 f#5:.5 e5:1 | e5:2 c5:1 e5:1 | e5:3 d5:1 | d5:4'
TR2 = 'g4:1 d5:1.5 c5:.5 b4:1 | b4:1 d5:2 f#5:1 | g5:3 e5:1 | e5:4 | d5:1 g5:1.5 f#5:.5 e5:1 | e5:2 a5:1 g5:1 | g5:3 e5:1 | d5:4'
RUB = lambda b: .11 * math.sin(2 * math.pi * b / 16) + .07 * math.sin(2 * math.pi * b / 9.3 + 1)    # freies Tempo


TS = 'g5:3 f5:1 d5:4 | eb5:3 d5:1 g4:4 | c5:3 eb5:1 g5:4 | f5:6 eb5:2 | e5:3 g5:1 c5:4 | d5:4 a4:4'


def akkord(b):
    return finde(AKK, b)


def build():
    s = Klang('erdlicht', TITEL, BPM, SPUR, AKK, 12)
    rnd, prev = s.rnd, None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b % 32 else None)[0]
        s.akk.append((b, d, prev))

    def kl(b, k, d, v, fern=.75):
        s.kl(b + RUB(b), k, v, d, fern)

    def melodie(t, b0, v=.47, okt=0):
        for a, k, d, _ in mel(t)[0]:
            bogen = .86 + .2 * math.sin(math.pi * min(1, ((a % 16) + 1) / 13))        # viertaktige Phrase schwillt und fällt
            w = v * bogen * (1.05 if a % 4 == 0 else .95) * (.9 if a % 32 >= 28 else 1)
            kl(b0 + a + .015, k, d * 1.08, w, .9)
            if okt and d >= 1.5:
                kl(b0 + a + .05, k + 12, d, w * okt, 1)

    def links(b0, b1, art, v=.33):
        for b, d, sym in AKK:
            if not b0 <= b < b1:
                continue
            tief = basston(sym)
            m = [akkordtoene(sym, tief + 7, 71)[0], *[k for k in akkordtoene(sym, tief + 14, 71)][:3]]
            if art == 'lose':                                                         # Bass, dann Dezime, dann Ruhe
                kl(b, tief, d, v * 1.08)
                kl(b + 1, m[1], d - 1, v * .82)
                kl(b + 2 + rnd.choice([0, .5]), m[2], d - 2, v * .74)
            elif art == 'wiege':                                                      # Viertel und Achtel, atmet in der Mitte
                for t in range(0, int(d), 4):
                    fig = ((0, tief), (.5, m[0]), (1, m[1]), (2, m[2]), (2.5, m[1]), (3, m[0])) if (b + t) % 8 else ((0, tief), (1, m[1]), (1.5, m[2]), (2.5, m[-1]), (3, m[1]))
                    for q, k in fig:
                        if q == 3 and rnd.random() < .35:
                            continue
                        kl(b + t + q, k, 3 if q else 4, v * (1.08 if q == 0 else .8 if q % 1 == 0 else .74))
            elif art == 'akkord':
                for q, k in enumerate((tief, *m[1:])):
                    kl(b + q * .11, k, d, v * (1 if q == 0 else .8))
            elif art == 'weit':                                                       # Es-Dur: große Lage, jeder Ton für sich
                for q, k in enumerate((tief, tief + 7 if (tief + 7) % 12 in chord(sym)[1] else tief + 12, m[1], m[2], m[-1])):
                    kl(b + q * 1.0 + (2 if q == 4 else 0), k, d - q, v * (1.05 - .07 * q))
    # Vorspiel: vier Akkorde, die sich suchen
    links(0, A, 'akkord', .34)
    for b, k in ((4, 74), (5.5, 71), (12, 76), (13, 74), (20, 79), (21.5, 76), (28, 74), (29, 69)):
        kl(b, k, 4, .36)
    links(A, A2, 'lose')
    melodie(TA, A, .45)
    melodie(TB, A + 32, .47)
    for b, ks in ((A + 6.5, (71, 74)), (A + 14.5, (67, 72)), (A + 22.5, (67, 71)), (A + 30, (69, 74, 79)), (A + 62, (66, 69, 74))):    # kleine Antworten in den Pausen
        for q, k in enumerate(ks):
            kl(b + q * .5, k, 3, .29)
    links(A2, MOLL, 'wiege', .32)
    melodie(TA2, A2, .47)
    melodie(TB, A2 + 32, .5)
    links(MOLL, MOLL + 32, 'akkord', .34)
    links(MOLL + 32, ES, 'wiege', .33)
    melodie(TE, MOLL, .44)
    melodie(TE2, MOLL + 32, .48)
    links(ES, WEITE, 'weit', .33)
    melodie(TS, ES, .4)
    links(WEITE, ZURUECK, 'wiege', .38)
    for b, d, sym in AKK:                                                             # weiter Teil: tiefe Oktaven
        if WEITE <= b < ZURUECK and basston(sym) >= 40:
            kl(b + .02, basston(sym) - 12, d, .34)
    melodie(TR, WEITE, .52)
    melodie(TR2, WEITE + 32, .58, .6)
    melodie('e5:4 | d5:3 b4:1 | c5:2 a4:2 | a4:4', WEITE + 64, .45)
    links(ZURUECK, SCHLUSS, 'lose', .31)
    melodie(TA, ZURUECK, .41)
    melodie('d5:3 e5:1 | d5:2 b4:2 | b4:3 g4:1 | g4:4 | c5:2 e5:2 | d5:4 | r:4 | a4:2 b4:2', ZURUECK + 32, .38)
    links(SCHLUSS, ENDE, 'akkord', .31)
    for b, k, v in ((SCHLUSS + 2, 79, .34), (SCHLUSS + 4, 78, .3), (SCHLUSS + 6, 74, .3), (SCHLUSS + 11, 76, .3), (SCHLUSS + 13, 74, .28), (SCHLUSS + 19, 71, .3), (SCHLUSS + 21, 79, .25)):
        kl(b, k, 6, v)
    for b, d, v in s.akk:
        if A2 <= b < ES or b >= WEITE - 16:
            s.lang('warm', b, d, v[:3], .55, .9)
        if WEITE - 16 <= b < ZURUECK:
            s.lang('wald', b, d, v[2:], .55, 1)
        if ES <= b < ZURUECK or b >= SCHLUSS:
            s.lang('oben', b, d, v[3:], .5, 1.3)
        if WEITE + 24 <= b < ZURUECK:
            s.lang('summ', b, d, [v[1], v[2]], .5, .4)
    for art, b, k in (('posaune', WEITE, 55), ('trompete', WEITE + 32, 67), ('posaune', WEITE + 32, 55), ('trompete', WEITE + 48, 67), ('trompete', WEITE + 64, 67), ('posaune', WEITE + 64, 48)):
        s.blas(art, b + 1, k, .55)
    return s.fertig(ENDE)


def extra(n, spb):
    g = bassgrund(n, spb, AKK, basston, [(0, 0), (WEITE - 4, 0), (WEITE + 10, .8), (ZURUECK - 12, .7), (ZURUECK, 0), (ENDE, 0)], .012)
    w = luft(n, spb, [(0, 500), (WEITE, 900), (ENDE, 450)], [(0, .8), (ES, 1), (WEITE, .5), (ENDE, .9), (ENDE + 6, 0)], -49)
    return dict(GRUND=(g, 0, 0), LUFT=(w, .05, .05))
