"""billionSUNS – „Lichtminuten“, Fassung 2: D-Dur → F-Dur → D-Dur, 72 bpm. Dauert so lange wie das Licht von der Sonne zur Erde.

Eigener Kern: 8 Minuten 19 Sekunden Lichtlaufzeit. Start bei 0:00, Merkur bei 3:13, Venus bei 6:01, Erde bei 8:19. Ein weiches
Laufmuster (Go Easy, Zehnergruppen gegen den Vierertakt) wird von einem fernen Filzklavier gespiegelt; je weiter das Licht reist,
desto später kommt der Spiegel zurück: erst ½ Schlag, am Ende 4 Schläge. Darüber singt ein nahes Filzklavier eine weite Melodie.
Nichts Gezupftes, keine Marimba, kein Metallophon.
"""
import numpy as np
from cine import curve
from klang import Klang, akkordtoene, bassgrund, basston, finde, sp
from misch import schlag, setzen
from score import voice_progression

ERDE, MERKUR, VENUS = 600, 232, 434
TITEL, BPM = 'Lichtminuten', ERDE / 499.0 * 60          # 600 Schläge = 499 Sekunden
ENDE = ERDE + 20
F1 = ['Dadd9', 'Dadd9', 'Gmaj7', 'Gmaj7', 'Bm7', 'Bm7', 'Gmaj7', 'Asus4']
F2 = ['Dadd9', 'A/C#', 'Bm7', 'Gmaj7', 'Dadd9/F#', 'Gmaj7', 'Em9', 'Asus4']
F3 = ['Fadd9', 'Fadd9', 'Dm7', 'Dm7', 'Bbmaj7', 'Bbmaj7', 'Gm9', 'Csus4']
F4 = ['Bm7', 'Gmaj7', 'Dadd9', 'A/C#', 'Bm7', 'Gmaj7', 'Em9', 'Asus4']
FORM = [(x, 8) for x in F1 + F1 + F2 + F2[:4] + ['Bbmaj7']] + [(x, 8) for x in F3 + F3 + ['Bbmaj7', 'Fadd9/A', 'Gm9', 'Bbmaj7', 'Csus4', 'Csus4', 'Em9', 'Asus4']] + [('Asus4', 10)] \
    + [('Dadd9', 6)] + [(x, 8) for x in F4 + F2 + ['Gmaj7', 'Em9', 'Gmaj7', 'Asus4']] + [('Dadd9', 20)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (1.7, 5.5, 160)
ABRISS = [(VENUS - 1.6, VENUS)]
CELLO_HALL = (.4, .35)
CELLO = [(98, 'vc_wist', 50, 0, 12, 0, -27, -.2), (136.2, 'vc_awe', 52, 0, 8, 0, -26, -.2), (150, 'vc_mel', 57, 1, 12, 0, -26, -.2), (178, 'vc_wist', 57, 0, 9.4, 0, -26, -.2),
         (MERKUR + .5, 'vc_awe', 57, 0, 9.7, 0, -25.5, -.2), (MERKUR + 34, 'vc_awe', 69, 0, 12, 0, -26, -.2), (MERKUR + 66, 'vc_wist', 62, 0, 12, 0, -25.5, -.2), (MERKUR + 98, 'vc_mel', 62, .8, 11, 0, -27, -.2),
         (MERKUR + 130, 'vc_awe', 74, 0, 12, 0, -25.5, -.2), (MERKUR + 162, 'vc_wist', 74, 0, 12, 0, -26, -.2),
         (VENUS + 6.5, 'vc_awe', 74, 0, 12, 0, -26.5, -.2), (VENUS + 38, 'vc_awe', 71, 0, 12, 0, -26.5, -.2), (VENUS + 78.2, 'vc_awe', 69, 0, 8, 0, -26, -.2), (VENUS + 87.6, 'vc_awe', 66, .6, 12, 0, -26, -.2),
         (VENUS + 118, 'vc_mel', 71, .2, 7.2, 0, -27, -.2), (ERDE + .4, 'vc_mel', 50, 1, 11.8, 0, -28.5, -.1)]
AUF = [(0, .5), (6, .62), (20, 1)]                         # leiser Beginn
SPUR = dict(
    lauf=sp('muster', lu=-25.5, pan=-.38, kv=[(0, .8), (MERKUR, 1), (VENUS, 1), (ERDE, 1)]),
    spiegel=dict(z='felt', lu=-27, pan=.42, h1=.45, h2=.5, hp=120, eq=[('shelf_lo', 250, -3), ('shelf_hi', 1200, 3)], kv=[(0, .5), (40, .8), (MERKUR, 1), (VENUS + 60, 1.15), (ENDE, 1)]),
    nah=sp('nah', lu=-21.5, kv=AUF), weit=sp('weit', lu=-27, kv=AUF),
    herz=sp('herz', lu=-26.5, kv=[(0, 0), (48, 0), (80, .7), (VENUS - 2, 1), (VENUS, 0), (VENUS + 36, 0), (VENUS + 60, .9), (ERDE - 2, 1), (ERDE, 0)]),
    weite=sp('wald', lu=-26, kv=[(0, .5), (40, .45), (100, .6), (MERKUR - 2, .9), (MERKUR + 30, .65), (VENUS - 4, 1.1), (VENUS, .3), (VENUS + 50, .7), (ERDE - 4, 1.15), (ERDE + 8, .8), (ENDE + 1, 0)],
             lp=[(0, 2200), (MERKUR, 4500), (VENUS - 4, 6500), (VENUS + 4, 2500), (ERDE, 9000), (ENDE, 2500)]),
    warm=sp('halcyon', lu=-27, kv=[(0, 0), (60, .3), (130, .7), (MERKUR, .8), (VENUS - 4, 1), (VENUS, .2), (VENUS + 40, .8), (ERDE, 1), (ENDE + 1, 0)]),
    glanz=sp('himmel', lu=-29, kv=[(0, .6), (MERKUR - 9, .6), (MERKUR - 5, 1), (ENDE, 1)], lp=[(0, 4000), (ERDE, 9000), (ENDE, 3000)]),
    trompete=sp('trompete', lu=-27), posaune=sp('posaune', lu=-28),
    summ=sp('summ', lu=-31, kv=[(MERKUR + 60, 0), (MERKUR + 90, .6), (VENUS - 4, 1), (VENUS, 0), (VENUS + 60, .3), (VENUS + 100, .9), (ERDE, 1.1), (ENDE, 0)]),
    zurueck=sp('zurueck', umkehr=[(MERKUR - 5, MERKUR), (VENUS - 7, VENUS - 1.6), (ERDE - 5, ERDE), (123, 128), (355, 360), (499, 504)]))
LIED = [(64, .42, 0, 'f#5:6 e5:2 | d5:8 | d5:4 b4:4 | r:4 f#5:4 | f#5:6 e5:2 | d5:8 | b4:4 d5:4 | e5:8'),
        (128, .46, 0, 'a5:6 f#5:2 | e5:8 | f#5:4 d5:4 | d5:8 | a5:6 b5:2 | b5:8 | g5:4 f#5:4 | e5:8'),
        (192, .46, 0, 'f#5:6 a5:2 | a5:8 | f#5:4 d5:4 | b5:8 | a5:6 f5:2'),
        (MERKUR, .45, 0, 'a5:6 g5:2 | c5:8 | a5:4 f5:4 | d5:8 | d5:4 f5:4 | a5:8 | g5:4 bb5:4 | g5:8'),
        (MERKUR + 64, .5, .5, 'c6:6 a5:2 | g5:8 | f5:4 a5:4 | c6:8 | d6:6 c6:2 | a5:8 | bb5:4 g5:4 | f5:4 g5:4'),
        (MERKUR + 128, .46, 0, 'f5:8 | c5:8 | d5:6 f5:2 | f5:8 | g5:4 f5:4 | g5:8 | g5:4 f#5:4 | e5:8'),
        (VENUS + 6, .42, 0, 'f#5:4 d5:4 | b5:8 | a5:4 f#5:4 | e5:8 | d5:4 f#5:4 | g5:4 b5:4 | b5:4 g5:4 | a5:8'),
        (VENUS + 70, .54, .6, 'f#5:4 a5:4 | e5:4 c#6:4 | b5:4 f#5:4 | d6:8 | a5:4 d6:4 | d6:4 b5:4 | g5:4 b5:4 | a5:8'),
        (VENUS + 134, .5, .5, 'b5:8 | g5:8 | d5:6 f#5:2 | e5:8'), (ERDE, .42, 0, 'f#5:8 e5:2 d5:9')]


def akkord(b):
    return finde(AKK, b)


def verzug(b):
    """Laufzeit des Spiegels in Schlägen: wächst mit der zurückgelegten Strecke"""
    return next(v for g, v in ((560, 4), (500, 3), (VENUS, 2.5), (350, 2), (MERKUR, 1.5), (128, 1), (-1, .5)) if b >= g)


ZELLEN = [(0, None, 2, None, 1, None, None, 3, None, None), (0, 2, None, 1, None, 3, None, 2, None, None), (0, 2, 1, None, 3, 2, None, 4, 1, None),
          (0, 2, 3, 1, 4, None, 2, 3, None, 1), (3, 1, 4, 2, 5, None, 3, 2, 4, 1)]           # zehn Achtel gegen den Viererakkord


def build():
    s = Klang('lichtminuten', TITEL, BPM, SPUR, AKK, 819)
    rnd, prev = s.rnd, None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b != MERKUR else None)[0]
        s.akk.append((b, d, prev))

    def leiter(b, lo):
        v = akkordtoene(akkord(b), lo, lo + 24)
        return [v[min(i, len(v) - 1)] for i in range(6)]
    for q in range(ERDE * 2):
        b = q / 2
        if VENUS - 2 <= b < VENUS + 6 or b < 6:
            continue
        stufe = 0 if b < 48 else 1 if b < 104 else 2 if b < MERKUR else 1 if b < MERKUR + 32 else 2 if b < 330 else 3 if b < VENUS else 1 if b < VENUS + 38 else 3 if b < 540 else 4
        i = ZELLEN[stufe][q % 10]
        if i is None:
            continue
        v = (.5 + .04 * stufe) * (1.12 if q % 10 == 0 else .95) * rnd.uniform(.85, 1.1)
        s.easy('lauf', b + rnd.uniform(-.012, .018), min(61, leiter(b, 46)[i]), .45, v)
        r = b + verzug(b)
        if r < ERDE and not VENUS - 2 <= r < VENUS + 6 and b > 12:
            s.ton('spiegel', r + rnd.uniform(-.01, .02), leiter(r, 60)[i], 1.4, .34 * rnd.uniform(.8, 1.08) * (1.1 if q % 10 == 0 else 1))
    for i, (b, d, sym) in enumerate(AKK):
        t, v = basston(sym), s.akk[i][2]
        gross = b in (0, MERKUR, VENUS, ERDE)
        s.kl(b, t, .33 if b == 0 else .46 if gross else .36, d, .5)
        if b >= 64 and not gross:
            s.kl(b + 2, t + 12 if (t + 7) % 12 not in [k % 12 for k in v] else t + 7, .28, d - 2, .5)
            if b >= 128:
                s.kl(b + 5, v[0] if v[0] > t + 8 else v[1], .27, 3, .5)
        if 48 <= b < ERDE and not VENUS - 2 <= b < VENUS + 36:
            for q in (0, 3, 5.5) if b >= 128 else (0, 5):
                if q < d:
                    s.easy('herz', b + q, t, 1, .6 if q == 0 else .44)
        s.lang('weite', b, d, v[1:])
        s.lang('warm', b, d, [t + 12 if t + 12 < v[0] else v[0], v[0], v[1]])
        if MERKUR + 56 <= b < VENUS - 2 or b >= VENUS + 54:
            s.lang('summ', b, d, [v[2], v[1]], .55, .4)
    for b in (0, MERKUR, VENUS + 6, ERDE):                   # Ankunft: Der Akkord geht auf wie Licht, kein Schlag, keine Glocke
        v = s.lage(b)
        s.lang('glanz', b, 14, [v[1], v[2], v[3]], .6, 1.6)
        for j, k in enumerate((v[0], v[1], v[2], v[3], v[1] + 12)):
            s.kl(b + .05 + j * (.12 if b else .4), k, (.42 if b else .31) - .02 * j, 10)
    for b in (360, 480, 536, 568):
        s.lang('glanz', b, 12, s.lage(b)[2:], .5, 1.6)
    for b0, v, okt, text in LIED:
        s.melodie(text, b0, v, okt)
    for b, k in ((MERKUR + 1, 69), (MERKUR + 32, 65), (MERKUR + 64, 72), (MERKUR + 96, 69), (VENUS - 8, 69), (VENUS + 7, 66), (VENUS + 30, 69), (VENUS + 70, 69), (VENUS + 102, 66), (VENUS + 134, 71), (ERDE, 69)):
        if k in (65, 69, 70, 72, 67):
            s.blas('trompete', b + 1, k, .55)
    for b, k in ((MERKUR + 1, 53), (MERKUR + 48, 50), (MERKUR + 80, 50), (MERKUR + 112, 55), (VENUS - 8, 57), (VENUS + 30, 57), (VENUS + 78, 57), (VENUS + 102, 57), (ERDE, 57)):
        s.blas('posaune', b + 1, k, .6)
    s.rueck()
    return s.fertig(ENDE)


def extra(n, spb):
    b = np.zeros((n, 2), np.float32)
    for t, q, f1 in ((0, .09, 36.7), (MERKUR, .12, 43.65), (VENUS, .12, 36.7), (ERDE, .13, 36.7)):
        setzen(b, schlag(66, f1, 8), t * spb, q)
    g = bassgrund(n, spb, AKK, basston, [(0, .9), (30, .5), (MERKUR - 8, .9), (VENUS - 2, .8), (VENUS - 1.5, 0), (VENUS, .9), (ERDE, 1), (ENDE - 3, 0)])
    return dict(GRUND=(g, 0, 0), SCHLAG=(b, .15, .5))
