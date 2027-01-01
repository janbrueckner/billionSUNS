"""billionSUNS – „Langsamer Orbit“, Fassung 2: E-lydisch, 60 bpm ohne Takt, etwa 9½ Minuten.

Eigener Kern: Jede Stimme ist ein Mond auf eigener Bahn. Sie spielt immer dieselben ein oder zwei Töne, aber jede mit anderer
Umlaufzeit (19, 23, 29, 31, 37, 41, 43 Schläge) und wandert dabei hörbar im Kreis. Dadurch begegnen sich die Töne immer neu, nichts
wiederholt sich genau. Drei Klaviere laufen im Verhältnis 1 : 2 : 4 wie die Jupitermonde Io, Europa und Ganymed. Nur der tiefe Ton
darunter wechselt ganz selten und färbt alles um. Keine Akkordfolge, kein Puls, keine Glocken, keine Gitarre.
"""
import numpy as np
from klang import Klang, bassgrund, finde, luft, sp
from misch import schlag, setzen
from score import kn

TITEL, BPM = 'Langsamer Orbit', 60
ENDE = 568
AKK = [(0, 160, 'Emaj9'), (160, 112, 'C#m7'), (272, 96, 'F#sus4'), (368, 80, 'Badd9'), (448, 120, 'Emaj9')]
TIEF = {0: 40, 160: 37, 272: 42, 368: 35, 448: 40}
RAUM = (3.0, 11.0, 140)
CELLO_HALL = (.45, .6)
CELLO = [(74, 'vc_wist', 58, 0, 11, -2, -29, .3), (127, 'vc_mel', 54, .4, 12, -2, -29, -.3), (190, 'vc_awe', 61, 0, 9.9, -2, -28.5, .3), (243, 'vc_mel', 68, .4, 10.4, 0, -29.5, -.3),
         (300, 'vc_awe', 66, .6, 12.4, 0, -28.5, .3), (347, 'vc_mel', 73, 1.4, 11, 0, -29.5, -.3), (398, 'vc_awe', 78, 0, 12.6, 0, -29.5, .3), (470, 'vc_awe', 70, 0, 12, -2, -29, -.3), (520, 'vc_mel', 42, 0, 7, -2, -29.5, .2)]
CELLO = [(*c[:6], c[6] + 2.5, c[7]) for c in CELLO]
# Monde: Name → Klang, Lautheit, Umlauf, erster Durchgang, Töne [(Versatz, Ton, Dauer)], Verlauf, Startwinkel
MONDE = dict(
    m1=('halcyon', -26.5, 23, 12, [(0, 'g#3', 13), (.5, 'e4', 11)], [(0, 0), (14, .7), (200, .8), (380, 1), (470, .8), (556, 0)], 0),
    m2=('summ', -30, 31, 46, [(0, 'b4', 12), (13, 'g#4', 10)], [(40, 0), (70, .7), (300, 1), (460, .9), (546, 0)], .3),
    m3=('wald', -27, 37, 30, [(0, 'd#5', 15), (1, 'g#4', 13)], [(24, 0), (60, .6), (280, .85), (400, 1.05), (480, .7), (550, 0)], .55),
    m4=('traum', -27, 29, 62, [(0, 'c#4', 14), (.6, 'f#4', 12)], [(56, 0), (90, .6), (300, .9), (440, 1), (540, 0)], .8),
    m5=('himmel', -29.5, 41, 90, [(0, 'g#5', 17), (19, 'f#5', 14)], [(84, 0), (130, .6), (330, .9), (450, 1), (556, 0)], .15),
    m6=('rohr', -28, 19, 272, [(0, 'f#4', 10)], [(266, 0), (300, .8), (420, 1), (484, 0)], .4),
    m7=('chor', -30, 43, 290, [(0, 'd#5', 14), (16, 'c#5', 15)], [(286, 0), (330, .7), (400, 1.05), (470, .6), (506, 0)], .65),
    m8=('trompete', -27, 47, 120, [(0, 'b4', 0)], [(0, .8), (380, 1), (ENDE, .7)], .1),
    m9=('posaune', -28, 53, 146, [(0, 'b3', 0)], [(0, .8), (380, 1), (ENDE, .7)], .6))
SPUR = {k: sp(z, lu=lu, kv=kv, kreis=(t * 2, .85, w)) for k, (z, lu, t, _, _, kv, w) in MONDE.items()}
SPUR.update(
    tief=sp('schiff', lu=-30, lp=[(0, 350), (368, 900), (ENDE, 300)], kv=[(0, 0), (20, .7), (272, .9), (400, 1.05), (470, .8), (ENDE - 4, 0)]),
    io=dict(z='felt', lu=-29, h1=.5, h2=.8, hp=200, eq=[('shelf_hi', 1200, 3)], kreis=(17, .9, 0), echo=(1.7, .4)),
    europa=sp('weit', lu=-27, h2=.7, kreis=(34, .8, .25), echo=(2.3, .35)),
    ganymed=sp('nah', lu=-23.5, h1=.35, h2=.4, kreis=(68, .5, .5)),
    zurueck=sp('zurueck', lu=-29, kreis=(47, .9, .4), umkehr=[(154, 160), (266, 272), (362, 368), (442, 448)]))


def akkord(b):
    return finde(AKK, b)


def build():
    s = Klang('orbit', TITEL, BPM, SPUR, AKK, 4)
    rnd = s.rnd
    for b, d, sym in AKK:
        s.akk.append((b, d, [TIEF[b]]))

    def passt(b, k):
        """Im H-Dur-Abschnitt wird E zu Dis; alle übrigen Töne gehören zur lydischen Leiter"""
        return k - 1 if akkord(b) == 'Badd9' and k % 12 == 4 else k
    for name, (z, _, t, b0, toene, kv, _) in MONDE.items():
        b, ende = b0, min(ENDE - 8, kv[-1][0])
        while b < ende:
            for v, k, d in toene:
                k = passt(b, kn(k))
                if z in ('trompete', 'posaune'):             # Bläser: ein Ton je Umlauf, wandert mit der Farbe
                    wahl = {'Emaj9': (71, 59), 'C#m7': (68, 56), 'F#sus4': (71, 54), 'Badd9': (66, 59)}[akkord(b)][z == 'posaune']
                    from klang import _G
                    g = _G['ruf' if z == 'trompete' else 'pos']
                    k = min(g, key=lambda q: abs(q - wahl))
                    s.ton(name, b, wahl, min(12, g[k] + 2.2), .6)
                elif b + v + 4 < ende:
                    s.lang(name, b + v, min(d, ende - b - v), [k], .6, .8, .8)
            b += t
    for b, d, _ in AKK:
        s.lang('tief', b, d, [TIEF[b] if TIEF[b] >= 41 else TIEF[b] + 12], vor=1.5, nach=1.5)
    for name, t, b0, ks in (('io', 8.5, 20, ('b5', 'f#5')), ('europa', 17, 20, ('g#4', 'e4')), ('ganymed', 34, 3, ('e3', 'b2'))):
        i, b = 0, b0
        while b < ENDE - 18:
            if not (name == 'io' and (b < 62 or i % 4 == 3)):
                k = passt(b, kn(ks[i % 2]))
                v = {'io': .33, 'europa': .38, 'ganymed': .4}[name]
                j = lambda: rnd.uniform(-.03, .05)
                s.ton(name, b + j(), k, min(t * .95, s.rest(b) + .3), v * rnd.uniform(.9, 1.1))
                if name == 'europa':
                    s.ton(name, b + .6 + j(), kn('b4'), t * .9, v * .8)
                    if b > 150:
                        s.ton(name, b + 1.4 + j(), kn('f#5' if i % 2 else 'd#5'), t * .8, v * .72)
                if name == 'ganymed':
                    s.ton(name, b + .25, k + 12, min(t, s.rest(b) + .3), v * .8)
                    s.ton(name, b + .02, TIEF[max(x for x in TIEF if x <= b)], t, v * .95)
                    if b > 60:                               # ein kleiner Aufstieg, jedes Mal anders lang
                        for q, h in enumerate(('f#4', 'g#4', 'b4', 'd#5', 'f#5')[:2 + i % 4]):
                            s.ton(name, b + 5 + q * 1.5 + j(), kn(h), t - 6, v * (.8 - .05 * q))
            i += 1
            b += t
    s.rueck()
    return s.fertig(ENDE)


def extra(n, spb):
    y = bassgrund(n, spb, AKK, lambda a: {'Emaj9': 40, 'C#m7': 37, 'F#sus4': 42, 'Badd9': 35}[a], [(0, .3), (40, .8), (380, 1.1), (470, .8), (ENDE - 2, 0)], .017)
    t = np.zeros((n, 2), np.float32)
    for b, f, q in ((160, 34.65, .07), (272, 46.25, .07), (368, 61.7, .08), (448, 41.2, .1)):
        setzen(t, schlag(60, f, 9), b, q)
    w = luft(n, spb, [(0, 600), (380, 1100), (ENDE, 500)], [(0, .7), (200, 1), (400, .7), (ENDE, .9), (ENDE + 7, 0)], -45)
    return dict(GRUND=(y, 0, 0), SCHLAG=(t, .15, .6), LUFT=(w, .1, .2))
