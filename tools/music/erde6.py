"""billionSUNS – „Erde“ Fassung 6: gebundene, gedämpfte Streicher; stille Befreiung; Schluss löst sich auf.

  python3 erde6.py <midi-ordner>      schreibt <midi-ordner>/erde6 (ergänzt erde5_vorn, siehe misch6.py)
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from amb import Stueck  # noqa: E402
from erde5 import TEILE  # noqa: E402
from pieces import ERDE  # noqa: E402
from score import bass_line, key_pcs, mel, stagger, voice_progression  # noqa: E402

R0 = 160 + 64 + 1.82             # Befreiung (nach dem Atemzug)
R1, R2, CODA, SCHLUSS = R0 + 32, R0 + 64, R0 + 96, R0 + 128
ENDE = SCHLUSS + 16
RUECK = 420
SCHALE_A = 2 ** (124 / 1200)     # Schale: As −24 ct → A
R = ('A major', ['A', 'E/G#', 'F#m7', 'D', 'A/C#', 'Bm7', 'D', 'E'], [4] * 8)
SPAET = [(R0, R), (R1, R), (R2, ('A major', ['Dmaj7', 'A/C#', 'Bm9', 'Esus4'], [8] * 4)),
         (CODA, ('A major', ['Aadd9', 'Dmaj7#11', 'Aadd9', 'Dmaj7#11'], [8] * 4)), (SCHLUSS, ('A major', ['Aadd9'], [16]))]


def build():
    s = Stueck('erde6', 'Erde', 84)
    rnd = random.Random(8)
    prev = pb = None
    baesse, mitte, hoch = [], [], []
    for t, (key, syms, durs) in [(i * 32, x) for i, x in enumerate(TEILE)] + SPAET:
        if t == R0:
            prev = None
        voc = voice_progression(syms, 4, start=prev)
        prev = voc[-1]
        bl = bass_line(syms, durs, key_pcs(key), start=pb, passing=False)
        pb = bl[-1][1]
        b = t
        for v, d in zip(voc, durs):
            s.akk.append((b, d, v))
            b += d
        if t < 64:
            continue
        ln = stagger(voc, durs, [0, 1, .5, 1.5])
        if t >= 96:
            mitte += [(t + x, k, d) for x, k, d in ln[1]]
        if t < CODA:
            hoch += [(t + x, k, d) for x, k, d in ln[2]]
        baesse += [(t + x, k + 12 if k + 12 <= 52 else k, d) for x, k, d in bl]
        # Bass: 3-3-2 statt durchgehender Achtel; ab dem Nachklang nur noch liegende Töne
        if 96 <= t < R2:
            for x, k, d in bl:
                for f in ([0, 1.5, 3] if t != R1 else [0, 1.5, 2.5, 3]):
                    s.ton('bass', t + x + f, k, .42, .62 if f == 0 else .44)
        elif t >= R2 and t < SCHLUSS:
            for x, k, d in bl:
                s.ton('bass', t + x, k, d - .3, .4)
        if t >= R0:
            for x, k, d in bl:
                s.ton('aggro', t + x, k + 12 if k + 12 < 52 else k, d - .1, .5)
            b = t
            for v, d in zip(voc, durs):
                for k in v:
                    s.ton('pad', b, k, d, .5)
                b += d

    # ---------------- Streicher ----------------
    s.stimme('tief', baesse, ein=.9)
    s.stimme('mitte', mitte, ein=1.1)
    s.stimme('hoch', hoch, ein=1.1)
    g = lambda x, b, tr=0: s.text(x, b, tr)
    vorn = 'g4:1 d5:3 | b4:3 a4:1 | g4:2 b4:2 | e5:4 | d5:1 g5:3 | e5:4 | e5:4 | f#5:4'
    seite = 'b4:3 e4:1 | e5:4 | d5:3 g4:1 | a4:4 | b4:3 e4:1 | g5:4 | e5:3 a4:1 | f#4:4'
    geige = [n for n in g(vorn, 64) if n[0] >= 80] + g(vorn, 96, 12) + g(seite, 128)
    # Befreiung: das Klavier trägt das Thema, die Geigen antworten; dann singen sie es einmal schlicht
    geige += g('r:16 | e5:4 | d5:4 | f#5:4 | g#5:4', R0)
    geige += g('a4:1 e5:3 | c#5:3 b4:1 | a4:2 c#5:2 | f#5:4 | e5:1 a5:3 | f#5:4 | f#5:4 | g#5:4', R1)
    geige += g('a5:12 | g#5:4 | f#5:8', R2)
    s.stimme('geige', geige, ein=.55)
    s.stimme('cello', g('c#4:4 | b3:4 | a3:4 | f#3:2 a3:2 | e4:4 | d4:4 | a3:4 | b3:4', R1)
             + g('f#3:6 a3:2 | e4:8 | d4:6 c#4:2 | b3:8', R2) + g('a3:8 | c#4:8', CODA), ein=.7)
    s.stimme('schimmer', g('e6:12 | e6:12 | e6:8', R1) + g('e6:8', R2), ein=2.5)

    # ---------------- Klavier ----------------
    def klavier(x, b, tr, v):
        for a, k, d, w in mel(x)[0]:
            s.ton('felt', b + a + rnd.uniform(-.03, .05), k + tr, d, v * rnd.uniform(.85, 1.05))
    klavier(ERDE, R0, 2, .6)
    klavier('r:16 | r:2 c#5:1 e5:1 | r:4 | r:2 f#5:2 | r:4', R1, 0, .42)
    klavier('r:4 a4:1 e5:3 | r:8 | r:2 d5:1 c#5:3 r:2 | r:4 b4:4', R2, 0, .5)
    klavier('a4:1 e5:7 | r:4 g#4:4 | a4:1 e5:5 c#5:2 | r:8', CODA, 0, .46)
    klavier('a4:1.2 e5:8', SCHLUSS + 2, 0, .4)

    # ---------------- Muster vom Anfang kehren zurück und dünnen aus ----------------
    s.seq('metall', R0 + 8, R2, [0, None, 1, 2, None, 3, None], [2, 4, 3, 5], (.34, .46), rnd)
    s.seq('metall', R2, SCHLUSS + 6, [0, None, 1, 2, None, 3, None], [2, 4, 3, 5], (.42, .28), rnd,
          dichte=lambda b: max(.18, .95 - (b - R2) / 75))
    s.seq('arp', R1, CODA, [0, 1, None, 2, None], [1, 3, 2, 3], (.4, .25), rnd, dichte=lambda b: 1 if b < R2 else .6)
    b = R0 + 16
    while b < CODA + 16:
        if rnd.random() < (.8 if b < R2 else .4):
            s.ton('tap', b, rnd.choice([48, 52, 59, 64, 67, 55]), .2, rnd.uniform(.3, .65))
        b += .75
    for bar in range(16):
        s.ton('knock', R0 + bar * 4, 57, .3, .6)
        if bar >= 8:
            s.ton('knock', R0 + bar * 4 + 2.5, 50, .3, .38)
    for x in (R0 + 14, R0 + 45.5, R2 + 11, CODA + 5.25, CODA + 21, SCHLUSS + 5):
        s.ton('glas', x, rnd.choice([48, 52, 57, 59]), 1, rnd.uniform(.4, .65))
    for x, k in ((R0, 76), (R2, 74), (CODA, 76), (SCHLUSS, 74)):
        s.ton('schale', x * SCHALE_A, k, 6, .55)
    for ziel, v in ((R0, .6), (R1, .5), (R2, .55), (CODA, .5), (SCHLUSS, .55)):
        for k in s.lage(ziel)[1:]:
            s.ton('rueck', RUECK - ziel, k, 5, v)
    s.length = ENDE
    return s


if __name__ == '__main__':
    st = build()
    for k, v in st.sichern(os.path.join(sys.argv[1], 'erde6')).items():
        print(f"  {k:12s} {v['notes']:4d} Töne  {v['range']}")
