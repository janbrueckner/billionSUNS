"""billionSUNS – „Weißer Zwerg“, Fassung 2: Passacaglia, h-Moll → D-Dur, 3/4, 66 bpm, etwa 7½ Minuten.

Eigener Kern: dieselbe Basslinie (H A G Fis E G A Fis, 8 × 2 Takte) läuft zehnmal. Jede Runde kommt eine Stimme dazu: tiefes Klavier
allein – langsamer Walzer – Cello – Streicherfläche – Klavierlied mit dunklen Posaunen – zwei Celli und Summchor. In Runde 7 fehlt
der Bass, nur Chor und Himmel schweben. Danach dieselbe Linie, die jetzt in D-Dur ankommt. Keine Harfe, keine Konservenstreicher.
"""
import numpy as np
from klang import Klang, bassgrund, finde, luft, sp
from misch import schlag, setzen
from score import chord, voice_progression

TITEL, BPM = 'Weißer Zwerg', 66
R = 48                                   # Schläge je Runde
MOLL = ['Bm', 'D/A', 'Gmaj7', 'D/F#', 'Em9', 'Gmaj7', 'Aadd9', 'F#sus4']
DUR = ['Bm7', 'D/A', 'Gadd9', 'D/F#', 'Em9', 'Gmaj7', 'Asus4', 'Dadd9']
BASS = [47, 45, 43, 42, 40, 43, 45, 42]
BASS_D = [47, 45, 43, 42, 40, 43, 45, 38]
STILL, HELL, ENDE = 6 * R, 7 * R, 10 * R + 12
AKK = [(r * R + i * 6, 6, (MOLL if r < 7 else DUR)[i]) for r in range(10) for i in range(8)] + [(10 * R, 12, 'Dadd9')]
RAUM = (2.4, 7.0, 150)
ABRISS = [(STILL - 1.5, STILL)]
CELLO_HALL = (.35, .3)
CELLO = [  # Runde 3: Cello allein über der Harfe
         (2 * R + .5, 'vc_wist', 54, 0, 8.9, 0, -27.5, .15), (2 * R + 12.5, 'vc_wist', 50, 0, 10.5, 0, -27.5, .15), (2 * R + 24.5, 'vc_awe', 52, 0, 9.8, 0, -27, .15), (2 * R + 36.5, 'vc_awe', 57, 0, 9.6, 0, -27, .15),
         (3 * R + .5, 'vc_wist', 62, 0, 12, 0, -27, .15), (3 * R + 24.5, 'vc_wist', 67, 0, 9.5, 0, -27, .15), (3 * R + 36.5, 'vc_mel', 64, 0, 4.6, 0, -28, .15),
         (4 * R + 12.5, 'vc_awe', 50, 0, 10.6, 0, -28, .15), (4 * R + 36.5, 'vc_awe', 45, 0, 7, 0, -28, .15),
         # Runde 6: zwei Celli
         (5 * R + .5, 'vc_awe', 66, 0, 12.4, 0, -26, .22), (5 * R + 12.5, 'vc_awe', 71, 0, 9, 0, -26, .22), (5 * R + 24.5, 'vc_awe', 67, 0, 10.4, 0, -25.5, .22), (5 * R + 36.5, 'vc_awe', 69, 0, 6.2, 0, -25.5, .22),
         (5 * R + 6, 'vc_awe', 57, 0, 6.4, 0, -28.5, -.25), (5 * R + 18.5, 'vc_wist', 54, 0, 5.5, 0, -28.5, -.25), (5 * R + 30.5, 'vc_mel', 50, .8, 5.6, 0, -28.5, -.25),
         # Dur: das Cello steigt über alles
         (8 * R + .5, 'vc_awe', 74, 0, 12, 0, -26.5, .12), (8 * R + 13, 'vc_awe', 71, 0, 11, 0, -26.5, .12), (8 * R + 24.5, 'vc_mel', 71, 0, 7.4, 0, -26.5, .12), (8 * R + 42.5, 'vc_wist', 66, 0, 6, 0, -27, .12),
         (9 * R + 12.5, 'vc_wist', 62, 0, 12, 0, -28, .12), (9 * R + 36, 'vc_awe', 57, 0, 5.8, 0, -29, .12), (9 * R + 42.5, 'vc_wist', 54, 0, 8.9, 0, -28.5, .12)]
CELLO = [(*c[:6], c[6] + 2, c[7]) for c in CELLO]
AUS = [(0, 1), (10 * R - 1, 1), (10 * R - .1, .6), (ENDE, .6)]      # der letzte Akkord verlischt
SPUR = dict(
    nah=sp('nah', lu=-21.5, kv=AUS), weit=sp('weit', lu=-26.5, kv=AUS),
    fluss=dict(z='felt', lu=-28.5, pan=.28, h1=.42, h2=.45, hp=110, eq=[('shelf_lo', 250, -3), ('shelf_hi', 1200, 3)], kv=[(3 * R - 1, 0), (3 * R + 8, .7), (5 * R, 1), (STILL - 2, 1.1), (STILL, .7), (HELL, .9), (8 * R, 1.15), (9 * R, .8), (ENDE, .5)]),
    herz=sp('herz', lu=-26, kv=[(3 * R - 1, 0), (3 * R + 1, .6), (5 * R, 1), (STILL - 2, 1), (STILL - 1, 0), (HELL - 1, 0), (HELL, .8), (8 * R, 1.1), (9 * R, .7), (9 * R + 30, 0)]),
    choral=sp('halcyon', lu=-25.5, lp=[(0, 900), (4 * R, 1800), (STILL - 3, 4000), (HELL, 3000), (8 * R + 20, 8000), (9 * R + 20, 2500), (ENDE, 1000)],
              kv=[(R, 0), (2 * R, .35), (3 * R, .6), (5 * R, .85), (STILL - 3, 1.1), (STILL - 1, .9), (STILL, 0), (HELL - 4, 0), (HELL + 6, .7), (8 * R, 1.1), (9 * R, .7), (ENDE - 4, .35), (ENDE + 1, 0)]),
    wald=sp('wald', lu=-27.5, lp=[(4 * R, 2000), (STILL - 3, 5000), (HELL, 4000), (8 * R + 20, 9000), (ENDE, 2000)], kv=[(4 * R - 2, 0), (4 * R + 12, .5), (STILL - 3, 1), (STILL - 1, .8), (STILL, .2), (HELL, .6), (8 * R, 1.1), (9 * R, .6), (9 * R + 30, 0)]),
    himmel=sp('himmel', lu=-28.5, kreis=(R, .4, 0), kv=[(STILL - 1, 0), (STILL + 8, .9), (HELL - 4, 1), (HELL + 6, .5), (8 * R, .9), (9 * R, .5), (ENDE - 2, 0)], lp=[(STILL, 3500), (HELL, 6000), (ENDE, 3000)]),
    trompete=sp('trompete', lu=-26), posaune=sp('posaune', z='Tenor_Trombone_Decay_Swell', lu=-26.5, lp=[(0, 900), (5 * R, 1500), (8 * R, 2400), (ENDE, 1000)]),
    summ=sp('summ', lu=-28.5, kv=[(5 * R - 2, 0), (5 * R + 12, .7), (STILL - 3, 1), (STILL, .7), (STILL + 24, 1), (HELL, .6), (8 * R, .9), (9 * R, .6), (9 * R + 26, 0)]),
    chor=sp('chor', lu=-28, kv=[(STILL - 2, 0), (STILL + 8, .7), (HELL - 6, .95), (HELL + 3, 0), (8 * R - 2, 0), (8 * R + 10, .8), (9 * R - 6, .8), (9 * R + 6, 0)]),
    zurueck=sp('zurueck', umkehr=[(r * R - 6, r * R) for r in (1, 2, 4, 5, 7, 8)]))


def akkord(b):
    return finde(AKK, b)


def build():
    s = Klang('zwerg', TITEL, BPM, SPUR, AKK, 9)
    s.meter = 3
    rnd, prev, lagen = s.rnd, None, []
    for i, (b, d, sym) in enumerate(AKK):
        prev = voice_progression([sym], 4, start=prev if i % 16 else None)[0]
        lagen.append(prev)
        s.akk.append((b, d, prev))
    for i, (b, d, sym) in enumerate(AKK):
        r, j, v = i // 8, i % 8, lagen[i]
        bas = (BASS if r < 7 else BASS_D)[j] if r < 10 else 38
        if r >= 1:
            if r != 6:
                s.lang('choral', b, d, [v[0], v[1]] if r < 3 else v[:3], .55, .9)
        if r in (4, 5, 6, 7, 8, 9):
            s.lang('wald', b, d, v[2:], .55, 1)
        if r >= 6:
            s.lang('himmel', b, d, v[2:], .5, 1.3)
        if r == 6:                                      # Runde ohne Bass: einzelne hohe Töne
            s.kl(b + 1, v[3] + 12, .33, 6, 1)
            if j % 2:
                s.kl(b + 3, v[2] + 12, .3, 5, 1)
                s.kl(b + 4.5, v[1] + 12, .28, 4, 1)
            continue
        kraft = (.4, .38, .36, .37, .4, .44, 0, .4, .48, .36, .38)[r]
        s.kl(b, bas, kraft, 6.2, .6)                    # die Linie, immer dieselbe
        if bas - 12 >= 28 and r in (0, 4, 5, 7, 8):
            s.kl(b + .03, bas - 12, kraft * .85, 6.2, .6)
        if r == 0 and j % 2:                            # ein einzelner Ton antwortet
            s.kl(b + 3, v[2], .31, 3)
        if r == 10:
            for q, k in enumerate((50, 57, 62, 66, 69, 76)):
                s.kl(b + .4 * q + .3, k, .3 - .01 * q, 11)
        elif r in (1, 2, 7, 9):                         # Walzer: zwei und drei, sehr leise
            for t, ks in ((1, v[:2]), (2, v[1:3]), (4, v[:2]), (5, v[2:3])):
                if t == 5 and (j % 2 or r == 9) or r == 9 and j > 5:
                    continue
                for q, k in enumerate(ks):
                    s.kl(b + t + q * .04, k, .29 if t < 3 else .26, 2.2, .7)
        if r in (3, 4, 5, 8):                           # gebrochene Achtel auf dem fernen Flügel, Welle über zwei Takte
            zelle = [0, 1, 2, 3, 2, 1, 0, 2, 3, 2, 1] if r % 2 else [1, 2, 3, 2, 1, 0, 1, 3, 2, 3, 1]
            for q, z in enumerate(zelle):
                if r == 3 and q % 4 == 3:
                    continue
                s.ton('fluss', b + .5 + q * .5 + rnd.uniform(-.015, .025), v[z] + (12 if r == 8 and v[z] < 62 else 0), min(2.5, 5.9 - q * .5), (.33 + .04 * (z == 3)) * rnd.uniform(.88, 1.08))
        if r in (3, 4, 5, 7, 8, 9):
            for q in (0, 3) if r in (3, 7, 9) else (0, 2, 3, 5):
                s.easy('herz', b + q, bas, 1.1, {0: .62, 3: .5}.get(q, .38))
    moll = 'b4:4 d5:2 | a4:6 | g4:4 b4:2 | a4:6 | g4:4 f#4:2 | b4:6 | c#5:4 e5:2 | c#5:6'
    moll2 = 'd5:4 f#5:2 | e5:4 d5:2 | b4:6 | d5:4 f#5:2 | g5:4 f#5:2 | d5:6 | e5:4 a5:2 | f#5:4.5'
    dur = 'd5:6 | f#5:4 e5:2 | d5:6 | a5:6 | g5:4 f#5:2 | d5:6 | e5:4 d5:2 | f#5:6'
    dur2 = 'f#5:4 a5:2 | a5:6 | b5:4 a5:2 | f#5:6 | g5:4 b5:2 | b5:4 a5:2 | e5:4 d5:2 | f#5:6'
    s.melodie(moll, 4 * R, .46, bogen=24)
    s.melodie(moll2, 5 * R, .52, .55, bogen=24)
    s.melodie(dur, HELL, .46, bogen=24)
    s.melodie(dur2, 8 * R, .58, .65, bogen=24)
    s.melodie('f#5:6 | d5:6 | r:12 | g5:4 f#5:2 | d5:6 | e5:4 d5:2 | d5:6', 9 * R, .38, bogen=24)
    s.gesang('summ', 'd4:6 | f#4:6 | d4:6 | f#4:6 | g4:6 | f#4:6 | e4:6 | f#4:4.5', 5 * R)
    s.gesang('summ', 'd4:6 | f#4:6 | g4:6 | f#4:6 | g4:6 | f#4:6 | e4:6 | f#4:6', STILL)
    s.gesang('summ', 'd4:6 | f#4:6 | d4:6 | f#4:6 | g4:6 | f#4:6 | e4:6 | f#4:6', HELL)
    s.gesang('summ', 'f#4:6 | a4:6 | b4:6 | a4:6 | g4:6 | f#4:6 | e4:6 | f#4:6', 8 * R)
    s.gesang('summ', 'f#4:6 | f#4:6 | d4:6 | d4:6', 9 * R)
    s.gesang('chor', 'b4:4 d5:2 | a4:6 | d5:4 b4:2 | a4:6 | b4:4 d5:2 | d5:6 | c#5:4 b4:2 | c#5:6', STILL)
    s.gesang('chor', 'd5:6 | d5:4 e5:2 | d5:6 | d5:4 f#5:2 | e5:6 | d5:4 b4:2 | d5:4 e5:2 | d5:6', 8 * R)
    for r, j, art, k in ((3, 2, 'posaune', 55), (4, 0, 'posaune', 50), (4, 2, 'posaune', 50), (4, 5, 'posaune', 55), (5, 0, 'posaune', 50), (5, 2, 'posaune', 55), (5, 5, 'posaune', 55), (5, 2, 'trompete', 62), (5, 5, 'trompete', 62), (5, 7, 'trompete', 69),
                         (7, 1, 'posaune', 57), (7, 5, 'posaune', 55), (7, 7, 'trompete', 69), (8, 0, 'posaune', 50), (8, 1, 'trompete', 69), (8, 2, 'posaune', 55), (8, 3, 'trompete', 69), (8, 5, 'posaune', 55), (8, 5, 'trompete', 62), (8, 7, 'trompete', 69), (9, 7, 'trompete', 69), (9, 5, 'posaune', 55)):
        if k % 12 in chord(AKK[r * 8 + j][2])[1]:
            s.blas(art, r * R + j * 6 + (2.6 if art == 'posaune' else 1), k, .62, .9 if art == 'posaune' else 2.2)
    s.rueck()
    return s.fertig(ENDE)


def extra(n, spb):
    g = bassgrund(n, spb, AKK, lambda a: {'Bm': 47, 'Bm7': 47, 'D/A': 45, 'Gmaj7': 43, 'Gadd9': 43, 'D/F#': 42, 'Em9': 40, 'Aadd9': 45, 'Asus4': 45, 'F#sus4': 42, 'Dadd9': 38}[a],
                  [(0, .3), (2 * R, .6), (5 * R, 1), (STILL - 1.6, 1), (STILL - 1.5, 0), (HELL - .5, 0), (HELL + 1, .8), (8 * R, 1.1), (9 * R, .7), (ENDE - 2, 0)], .015)
    b = np.zeros((n, 2), np.float32)
    for r, q in ((4, .05), (5, .08), (7, .09), (8, .11)):
        setzen(b, schlag(64, 36.7 if r > 6 else 30.9, 6), r * R * spb, q)
    w = luft(n, spb, [(0, 400), (STILL, 1100), (HELL, 700), (ENDE, 400)], [(0, .8), (STILL - 2, .5), (STILL + 6, 1.3), (HELL, .4), (ENDE, .8), (ENDE + 6, 0)], -46)
    return dict(GRUND=(g, 0, 0), SCHLAG=(b, .15, .35), LUFT=(w, .1, .2))
