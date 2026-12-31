"""billionSUNS – „Drift“ (Arbeitstitel): 20 Minuten Cinematic Ambient mit Minimal-Einschlag, D-Dur/lydisch, 84 bpm.

  python3 drift.py <midi-ordner>      schreibt <midi-ordner>/drift

Vier Muster ungleicher Länge (7, 5, 9 und 3 Sechzehntel) laufen über Akkorden von je 16 Schlägen. Ihre Dichte
schwankt langsam und unabhängig voneinander, dadurch wiederholt sich nichts genau. Maßstab sind die ersten
20 Sekunden von „Erde“: dunkler Grund, Schale, Metallophon in 7, Rückwärts-Klavier alle 8 Schläge, kein Puls. Drei Einschnitte:
BRUCH (alles bricht ab, B-lydisch), LICHT (Steigerung, Öffnung nach E), STILLE (Muster verstummen, nur der Chor singt).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from amb import Stueck  # noqa: E402
from score import bass_line, mel, voice_progression  # noqa: E402

PULS, BRUCH, RUECKKEHR, LICHT, EBBE, STILLE, HEIM, ENDE = 256, 512, 800, 1056, 1216, 1440, 1504, 1680
RUECK = 1720
SCHALE_D = 2 ** (-576 / 1200)    # Schale: As −24 ct → D
D, G, H, E = 'Dadd9', 'Gmaj7#11', 'Bm9', 'Em9'
B, GM, ES = 'Bbmaj7#11', 'Gm9', 'Ebmaj7#11'
FORM = ([D, D, G, G, H, H, G, G] * 2 + [H, G, D, 'Asus4'] * 4
        + [B, B, GM, GM, ES, ES, B, B, GM, GM, ES, ES, 'Dm9', 'Dm9', B, B, 'Asus4', 'Asus4']
        + [H, G, D, E] * 3 + [E, G, 'Asus4', 'Bsus4']
        + ['Eadd9', 'Amaj7#11', 'C#m9', 'Amaj7#11'] * 2 + ['F#m9', 'Asus4']
        + [D, G, H, G] * 3 + [E, G] + [B, ES, GM, 'Asus4'] + [D, G, H, G, D, D, G, D, D, D, D])
MOTIV = {'dur': ['f#5:3 e5:1 a4:6', 'a4:1 e5:7', 'b4:2 a4:1 f#4:6', 'd5:1 e5:2 a5:7', 'e5:3 d5:1 b4:7'],
         'moll': ['f5:3 d5:1 a4:7', 'a4:1 d5:7', 'g4:2 a4:1 d5:7', 'c5:3 a4:1 g4:8'],
         'hell': ['g#5:3 f#5:1 b4:6', 'b4:1 f#5:7', 'e5:1 f#5:2 b5:7']}


def build():
    s = Stueck('drift', 'Drift', 84)
    rnd = random.Random(21)
    assert len(FORM) * 16 == ENDE, len(FORM) * 16
    prev = None
    for i, sym in enumerate(FORM):
        v = voice_progression([sym], 4, start=prev)[0]
        prev = v if (i + 1) % 16 else None       # ab und zu neu ansetzen, damit die Lage nicht wandert
        s.akk.append((i * 16, 16, v))
    bl = bass_line(FORM, [16] * len(FORM), [], passing=False)
    drin = lambda b, *z: any(x <= b < y for x, y in z)
    welle = lambda b, p, ph: .5 + .5 * math.sin(2 * math.pi * (b / p + ph))

    # ---------------- Grund ----------------
    for i, (b, k, d) in enumerate(bl):
        tief = k + 12 if k + 12 < 50 else k
        s.ton('aggro', b, tief, d - .1, .5)
        if i % 4 == 2:
            s.ton('aggro', b + 8, tief + 7, d - 8, .35)
        for q in s.akk[i][2]:
            s.ton('pad', b, q, d, .5)
        if drin(b, (PULS + 64, BRUCH - 16), (EBBE, EBBE + 96)):
            s.ton('bass', b, k, 1.2, .42)             # nur angedeutet
        elif drin(b, (RUECKKEHR + 64, EBBE)):
            dicht = drin(b, (LICHT - 128, LICHT + 128))
            for t in range(0, 16, 4):
                for f in ([0, 1.5, 3] if dicht else [0, 2.5] if t % 8 == 0 else [1.5]):
                    s.ton('bass', b + t + f, k, .42, .6 if f == 0 else .42)

    # ---------------- Muster ----------------
    aus = lambda b: drin(b, (BRUCH - 2, BRUCH + 48), (LICHT - 1.5, LICHT), (STILLE, STILLE + 56))
    def dichte7(b):
        if aus(b):
            return 0
        if b < PULS:
            return min(.95, .5 + b / 60) if b < 40 else .7 + .25 * welle(b, 130, .2)
        if b < RUECKKEHR and b >= BRUCH:
            return .25 + .2 * welle(b, 90, 0)
        if b >= HEIM:
            return max(.12, .85 - (b - HEIM) / 190)
        return .62 + .38 * welle(b, 210, .1)
    s.seq('metall', 6, ENDE - 14, [0, None, 1, 2, None, 3, None], [2, 4, 3, 5], (.42, .42), rnd, dichte=dichte7)

    def dichte5(b):
        if aus(b) or not drin(b, (PULS + 32, BRUCH), (RUECKKEHR, STILLE - 48)):
            return 0
        return .25 + .6 * welle(b, 290, .6) if not drin(b, (LICHT - 96, LICHT + 128)) else 1
    s.seq('arp', PULS, HEIM + 96, [0, 1, None, 2, None], [1, 3, 2, 3], (.5, .5), rnd, dichte=dichte5)

    def dichte9(b):          # drittes Muster, hoch und fern: nur in der zweiten Hälfte
        return 0 if aus(b) or not drin(b, (RUECKKEHR + 96, STILLE - 64)) else .8 * welle(b, 170, .3) + .2
    s.seq('metall2', RUECKKEHR, STILLE, [0, None, None, 1, None, 2, None, None, 3], [5, 3, 4, 2], (.34, .34), rnd, tief=74, dichte=dichte9)

    b = 64.0
    while b < HEIM + 100:
        p = 0 if aus(b) or drin(b, (BRUCH, RUECKKEHR - 64)) else .3 if b < PULS else .15 + .4 * welle(b, 150, .8)
        if rnd.random() < p:
            s.ton('tap', b, rnd.choice([48, 52, 59, 64, 67, 55]), .2, rnd.uniform(.3, .7))
            if rnd.random() < .2:
                s.ton('tap', b + .25, rnd.choice([52, 59, 64]), .2, rnd.uniform(.25, .4))
        b += .75
    for bar in range(ENDE // 4):
        b = bar * 4
        if drin(b, (RUECKKEHR + 64, EBBE)) and not aus(b):
            s.ton('knock', b, 57, .3, .62)
            if b % 8 or drin(b, (LICHT - 96, LICHT + 128)):
                s.ton('knock', b + 2.5, 50, .3, .4)
        elif drin(b, (PULS + 64, BRUCH - 16), (BRUCH + 96, RUECKKEHR), (EBBE, STILLE - 32)) and bar % 4 == 0:
            s.ton('knock', b, 50, .3, .45)              # ferner Herzschlag
            s.ton('knock', b + .75, 50, .3, .3)

    # ---------------- Klavier: seltene, immer andere Einwürfe ----------------
    def klavier(x, b, v, tr=0):
        for a, k, d, _ in mel(x)[0]:
            s.ton('felt', b + a + rnd.uniform(-.04, .07), k + tr, d, v * rnd.uniform(.85, 1.05))
    b, letzt = 136, None
    while b < ENDE - 24:
        art = 'moll' if drin(b, (BRUCH, RUECKKEHR), (STILLE, HEIM)) else 'hell' if drin(b, (LICHT, EBBE)) else 'dur'
        if not drin(b, (BRUCH - 12, BRUCH + 14), (LICHT - 40, LICHT + 2), (STILLE - 8, STILLE + 20)):
            m = rnd.choice([i for i in range(len(MOTIV[art])) if i != letzt])
            letzt = m
            klavier(MOTIV[art][m], b, rnd.uniform(.42, .58), rnd.choice([0, 0, 0, -12]))
        b += rnd.choice([16, 24, 24, 32] if drin(b, (BRUCH, RUECKKEHR), (EBBE, ENDE)) else [24, 32, 32, 40])
    klavier('f5:6 d5:2 a4:8', BRUCH + 14, .5)
    klavier('d5:2 a5:9', STILLE + 24, .42)
    klavier('f#5:3 e5:1 a4:9', ENDE - 22, .38)
    for i in range(24):                                 # Steigerung: ein Ton, der immer wiederkehrt
        s.ton('felt', LICHT - 32 + i * 1.25, 71, 1.2, .25 + .4 * i / 24)

    # ---------------- Farben ----------------
    for b in range(24, ENDE - 10, 37):
        if not aus(b):
            s.ton('glas', b + rnd.choice([0, .25, .5, 1.75]), rnd.choice([48, 52, 57, 59]), 1, rnd.uniform(.35, .65))
    s.ton('glas', BRUCH + 9, 52, 1, .7)
    s.ton('glas', STILLE + 5, 48, 1, .6)
    for b in (0, 16, 64, 112, 160, 208, PULS, 320, 384, 448, RUECKKEHR, 928, EBBE, EBBE + 128, HEIM, HEIM + 64, HEIM + 128):
        s.ton('schale', b * SCHALE_D, rnd.choice([74, 76]), 6, .55)
    # Rückwärts-Klavier: der Atem des Stücks, alle 8 Schläge, mit Pausen
    for z in range(8, ENDE - 16, 8):
        gross = z in (BRUCH, LICHT, STILLE)
        if not gross and (drin(z, (BRUCH, BRUCH + 32), (STILLE, STILLE + 32)) or rnd.random() < (.12 if z < PULS else .3)):
            continue
        for k in s.lage(z - 1 if gross else z)[1:]:
            s.ton('rueck', RUECK - z, k, 7 if gross else 5, .75 if gross else rnd.uniform(.42, .6))

    # ---------------- Wenige Streicher: nur an den drei Einschnitten ----------------
    t = s.text
    s.stimme('schimmer', t('d6:32 | c6:32', 640) + t('d6:16 | a5:16', 736) + t('b5:16 | d6:16 | d6:16 | e6:14.5', LICHT - 64)
             + t('b6:32 | g#6:32 | b6:32 | f#6:32', LICHT) + t('d6:24', STILLE + 40), ein=6)
    s.stimme('weite', t('g4:16 | b4:16 | d5:16 | e5:14.5', LICHT - 64) + t('b4:16 e5:16 g#4:16 e5:16 b4:16 e5:16 g#4:16 e5:16', LICHT), ein=5)
    # Chor (Sopran/Alt): singt in der Stille die Melodie und kehrt am Ende noch einmal zurück. Die tiefen
    # Chorklänge (chm, cha) verklingen nach 1–2 Sekunden und taugen nicht für lange Töne.
    s.stimme('chora', t('d5:6 f5:2 c5:8 | bb4:6 a4:2 g4:8 | g4:4 bb4:4 d5:8 | e5:8 d5:8', STILLE)
             + t('f#5:16 | e5:16 | d5:24', ENDE - 64), ein=1.6)
    s.stimme('choru', t('f4:16 | g4:16 | f4:16 | e4:16', STILLE) + t('a4:16 | f#4:16 | f#4:24', ENDE - 64), ein=3)
    s.stimme('chorv', t('d4:16 | eb4:16 | d4:16 | a3:16', STILLE), ein=3)
    s.length = ENDE
    return s


if __name__ == '__main__':
    st = build()
    for k, v in st.sichern(os.path.join(sys.argv[1], 'drift')).items():
        print(f"  {k:12s} {v['notes']:4d} Töne  {v['range']}")
