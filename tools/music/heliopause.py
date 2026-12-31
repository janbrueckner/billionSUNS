"""billionSUNS – „Heliopause“ neu: c-Moll → Es-Dur, Schlag = 1 Sekunde, etwa 9 Minuten.

Eigener Kern: kein Muster, kein Klavier, keine Melodieinstrumente im Takt. Alles bewegt sich in 24-Sekunden-Wellen aus
Sonnenwind (Rauschen), Orgelpunkt C und rauschig gestrichenen Bögen. Das Cello spielt eine kleine Terz tiefer, dadurch
groß und dunkel. Die Wellen werden enger und höher bis zur Grenze (336), dort reißt alles ab. Dahinter: Es-Dur, Weite.
"""
import numpy as np
from amb import Stueck
from cine import S, hp
from misch import grund, schlag, setzen, wind
from score import voice_progression

TITEL, BPM = 'Heliopause', 60
STURM, GRENZE, DAHINTER, HEIM, ENDE = 264, 336, 344, 472, 544
FORM = ([('Cm', 24), ('Abmaj7', 24), ('Cm', 24)] + [('Cm', 24), ('Abmaj7', 24), ('Fm9', 24), ('Gsus4', 24)]
        + [('Abmaj7', 24), ('Ebmaj7', 24), ('Fm9', 24), ('Gsus4', 24)] + [('Cm', 16), ('Dbmaj7', 16), ('Fm9', 16), ('Gsus4', 32)]
        + [('Ebadd9', 16), ('Ebadd9/G', 16), ('Abmaj7', 16), ('Bbsus4', 16)] * 2 + [('Abmaj7', 16), ('Ebadd9', 16), ('Cm9', 16), ('Ebadd9', 24)])
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
WELLEN = [0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 280, 296, 308, 318]
SCHLAEGE = [(72, .10), (120, .10), (168, .13), (216, .14), (264, .17), (280, .15), (296, .17), (308, .15), (317, .16), (324, .15), (330, .17), (DAHINTER, .22), (408, .15), (HEIM, .10)]
RAUM = (3.4, 11.0, 90)
ABRISS = [(GRENZE - .1, DAHINTER)]
CELLO_HALL = (.4, .55)
#        Schlag  Klang  Taste  s von–bis  Halbtöne  LUFS  Pan
CELLO = [(77, 'vc_awe', 46, 0, 12.4, -3, -28.5, .1), (101, 'vc_wist', 42, 0, 11, -3, -28, .1), (125, 'vc_awe', 56, 0, 12.4, -3, -27.5, .1),
         (149, 'vc_awe', 51, 0, 12.6, -3, -27, .1), (172, 'vc_wist', 56, 0, 12.8, -3, -26.5, .1), (196, 'vc_awe', 58, 0, 12.4, -3, -26.5, .05),
         (220, 'vc_awe', 63, 0, 12.4, -3, -26, .1), (243, 'vc_wist', 61, 0, 9.4, -3, -25.5, .1),
         (HEIM + 3, 'vc_wist', 66, 0, 12.6, -3, -28, .05), (HEIM + 21, 'vc_wist', 70, 0, 12.2, -3, -29, .05), (HEIM + 47, 'vc_awe', 54, 0, 12.8, -3, -28.5, .05)]
SPUR = dict(
    aggro=dict(z='aggro', lu=-28.5, h1=.2, h2=.3, hp=34, eq=[('shelf_lo', 75, -4)],
               kv=[(0, 0), (20, .7), (168, .85), (STURM, 1), (GRENZE - 2, 1.5), (GRENZE, 0), (DAHINTER, .5), (HEIM, .35), (ENDE, 0)],
               lp=[p for i, w in enumerate(WELLEN) for p in ((w, 170 + 9 * i), (w + (WELLEN + [GRENZE])[i + 1] * .55 - w * .55, 330 + 45 * i + (900 if w >= STURM else 0)))]
               + [(GRENZE - 1, 2600), (DAHINTER, 300), (ENDE, 170)]),
    pad=dict(z='pad', lu=-31, h1=.4, h2=.5, kv=[(0, 0), (60, .3), (STURM, .5), (GRENZE - 1, 1), (GRENZE, 0), (DAHINTER, .7), (400, 1), (HEIM, .8), (ENDE, 0)],
             lp=[(0, 420), (STURM, 700), (GRENZE - 1, 2000), (DAHINTER, 1100), (440, 1900), (ENDE, 420)]),
    schale=dict(z='bowl', lu=-35, pan=-.1, h1=.3, h2=.6, cent=-776),
    tiefe=dict(z='vc_frozen', art='streich', lu=-30, h1=.35, h2=.4, dunkel=700, hell=2600,
               kv=[p for w in range(48, 264, 24) for p in ((w, .35), (w + 13, .8))] + [(264, .6), (GRENZE - 2, 1.1), (GRENZE, 0), (DAHINTER + 4, .7), (HEIM, .6), (ENDE, 0)]),
    rauch=dict(z='vc_tasto', art='streich', lu=-31, pan=-.25, h1=.45, h2=.6, dunkel=1600, hell=5200,
               kv=[p for w in range(72, 264, 24) for p in ((w, .3), (w + 13, .85))] + [(264, .6), (GRENZE - 2, 1.1), (GRENZE, 0), (DAHINTER + 6, .55), (HEIM + 10, .6), (ENDE - 6, 0)]),
    rauch2=dict(z='vc_tasto', art='streich', lu=-32, pan=.3, h1=.45, h2=.6, dunkel=1600, hell=5200,
                kv=[p for w in range(96, 264, 24) for p in ((w + 4, .3), (w + 17, .8))] + [(268, .6), (GRENZE - 2, 1.1), (GRENZE, 0), (DAHINTER + 6, .55), (HEIM + 10, .6), (ENDE - 6, 0)]),
    ferne=dict(z='css', art='streich', lu=-33, pan=.12, h1=.5, h2=.8,
               kv=[(166, 0), (184, .5), (212, .3), (240, .65), (262, .4), (GRENZE - 2, 1.1), (GRENZE, 0), (DAHINTER, .2), (DAHINTER + 28, .8), (HEIM, .6), (ENDE - 4, 0)]),
    choru=dict(z='chor_mmm', art='streich', lu=-32.5, pan=-.2, h1=.5, h2=.7, dunkel=2200, hell=6500,
               kv=[(214, 0), (232, .5), (262, .6), (GRENZE - 2, 1.1), (GRENZE, 0), (DAHINTER, .3), (DAHINTER + 24, .8), (HEIM, .6), (HEIM + 24, 0)]),
    chora=dict(z='chor_ahh', art='streich', lu=-29.5, pan=.06, h1=.5, h2=.75, dunkel=2200, hell=6500,
               kv=[(DAHINTER - 2, 0), (DAHINTER + 10, .55), (DAHINTER + 70, .95), (HEIM - 6, .8), (HEIM + 6, 0)]))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('heliopause', TITEL, BPM)
    prev = None
    lagen = []
    for b, d, sym in AKK:
        v = voice_progression([sym], 4, start=prev)[0]
        prev = v
        lagen.append((b, d, v))
        s.akk.append((b, d, v))
    bass = {'Cm': 36, 'Abmaj7': 44, 'Fm9': 41, 'Gsus4': 43, 'Ebmaj7': 39, 'Dbmaj7': 37, 'Ebadd9': 39, 'Ebadd9/G': 43, 'Bbsus4': 46, 'Cm9': 36}
    for b, d, sym in AKK:
        d = min(d, GRENZE - b) if b < GRENZE else d
        s.ton('aggro', b, bass[sym], d - .1, .5)
        for k in next(v for x, _, v in lagen if x == b):
            s.ton('pad', b, k, d, .5)
    vor = lambda a, e: [(b, min(d, GRENZE - b) if b < GRENZE else d, v, sym) for (b, d, v), (_, _, sym) in zip(lagen, AKK) if a <= b < e]
    s.stimme('tiefe', [(b, bass[sym], d) for b, d, v, sym in vor(48, ENDE)], ein=5)
    s.stimme('rauch', [(b, v[0], d) for b, d, v, _ in vor(72, ENDE)], ein=5)
    s.stimme('rauch2', [(b + 4, v[1], d if b + 4 + d < GRENZE or b > GRENZE else d - 4) for b, d, v, _ in vor(96, ENDE)], ein=5)
    s.stimme('ferne', s.text('g5:24 | bb5:24 | ab5:24 | g5:24 | c6:16 | ab5:16 | c6:16 | d6:24', 168)
             + s.text('bb5:16 | g5:16 | c6:16 | bb5:16 | g5:16 | bb5:16 | ab5:16 | f5:16 | eb5:16 | g5:16 | g5:16 | bb5:20', DAHINTER), ein=6)
    s.stimme('choru', s.text('c5:24 | bb4:24 | g4:16 | ab4:16 | c5:16 | c5:24', 216)
             + s.text('g4:16 | g4:16 | g4:16 | f4:16 | bb4:16 | g4:16 | eb4:16 | f4:16 | eb4:20', DAHINTER), ein=5)
    s.stimme('chora', s.text('bb4:12 c5:4 | eb5:16 | c5:12 eb5:4 | f5:16 | g5:12 f5:4 | eb5:16 | c5:8 eb5:8 | bb4:16', DAHINTER), ein=2.2)
    for w in WELLEN[:12] + [DAHINTER, 376, 408, 440, HEIM, HEIM + 32, HEIM + 48]:
        s.ton('schale', w * 2 ** (-776 / 1200), 74, 8, .55)
    s.length = ENDE
    return s


def extra(n, spb):
    lage, st = [(0, 300)], [(0, 0), (6, .5)]
    for w, e in zip(WELLEN, WELLEN[1:] + [GRENZE]):
        hoch = w + (e - w) * .55
        lage += [(w + .1, 280 + w * 1.2), (hoch, 700 + w * 5)]
        st += [(w + 6.1 if w == 0 else w, .3 + w / 900), (hoch, .55 + w / 420)]
    lage += [(GRENZE - .3, 3200), (DAHINTER, 500), (430, 900), (ENDE, 250)]
    st += [(GRENZE - .3, 1.15), (GRENZE - .1, 0), (DAHINTER + 6, .12), (HEIM, .3), (ENDE - 20, .45), (ENDE + 10, 0)]
    w = hp(wind(n, lage, st, 4), 160) * .18
    g = np.zeros((n, 2), np.float32)
    i = S(GRENZE)
    g[:i] = grund(i, [(32.703, .5), (65.406, .5), (98.0, .12)])
    j = S(DAHINTER)
    g[j:] = grund(n - j, [(38.891, .5), (77.782, .5), (116.54, .16)], 5)
    from cine import curve
    g *= curve(n, [(0, 0), (14, .7), (STURM, 1), (GRENZE - 1, 1.2), (GRENZE, 0), (DAHINTER, 0), (DAHINTER + 5, 1), (HEIM, .8), (ENDE - 8, .4), (ENDE + 6, 0)])[:, None] * .03
    b = np.zeros((n, 2), np.float32)
    for t, k in SCHLAEGE:
        setzen(b, schlag(66, 38.9 if t >= DAHINTER else 32.7, 8), t, k)
    return dict(WIND=(w, .3, .45), GRUND=(g, 0, 0), SCHLAG=(b, .15, .5))
