"""billionSUNS – „Dämmerung auf Europa“, Fassung 2: Es-Dur mit Mittelteil in H-Dur, 58 bpm, etwa 8½ Minuten.

Eigener Kern: ein einziger langer Sonnenaufgang über Eis. Über dem liegenden Es türmt sich nach und nach die Obertonreihe auf
(Es, B, Es, G, B, C, F), gespielt von Orgelpfeifen-Flächen und gestrichenem Wind. Darunter knackt das Eis: fallende Pfeiftöne, wie
sie in zugefrorenen Seen entstehen. Ein fernes Filzklavier taut: erst einzelne Tropfen, dann ein Rinnsal, in der Sonne ein Strömen.
Der Frauenchor kommt erst mit der Sonne (SONNE), danach bleibt nur Licht. Keine Harfe, keine Glocken, kein Schlagpuls.
"""
import random

import numpy as np
from cine import S, lp
from klang import Klang, bassgrund, basston, finde, luft, sp
from misch import schlag, setzen
from score import voice_progression

TITEL, BPM = 'Dämmerung auf Europa', 58
TROPFEN, BLAU, STEIGEN, SONNE, LICHT, ENDE = 96, 192, 256, 304, 432, 496
FORM = ([(s, 16) for s in ('Ebadd9', 'Ebadd9', 'Abmaj7', 'Ebadd9', 'Cm9', 'Abmaj7')]
        + [(s, 16) for s in ('Ebadd9', 'Gm7', 'Abmaj7', 'Bbsus4', 'Cm9', 'Abmaj7')]
        + [(s, 16) for s in ('Bmaj7#11', 'G#m7', 'Emaj7', 'F#sus4')]
        + [(s, 16) for s in ('Abmaj7', 'Fm9', 'Bbsus4')]
        + [(s, 16) for s in ('Ebadd9', 'Ebadd9/G', 'Abmaj7', 'Bbsus4', 'Cm9', 'Ebadd9/G', 'Abmaj7', 'Bbsus4')]
        + [('Ebadd9', 16), ('Abmaj7', 16), ('Ebadd9', 32)])
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (2.8, 10.0, 160)
CELLO_HALL = (.4, .55)
CELLO = [(32.4, 'vc_awe', 47, 0, 11.6, -3, -28.5, .1), (50, 'vc_wist', 44, 0, 12.3, -3, -28.5, .1), (66, 'vc_mel', 49, 5.8, 12, -3, -29, .1),
         (82, 'vc_wist', 53, 0, 12, -3, -28, .1), (114, 'vc_mel', 51, 0, 12, -3, -28.5, .1), (162, 'vc_mel', 66, 0, 11.6, -3, -28, .1),
         (274, 'vc_awe', 75, 0, 12.3, -3, -28, .1), (LICHT + 18, 'vc_mel', 63, 0, 6, -3, -29.5, .1), (LICHT + 34, 'vc_mel', 46, 0, 12, -3, -29.5, .1)]
CELLO = [(*c[:6], c[6] + 3, c[7]) for c in CELLO]
AUS = [(0, 1), (ENDE - 13, 1), (ENDE - 12.2, .55), (ENDE, .55)]      # der letzte Akkord verlischt
SPUR = dict(
    eis1=sp('himmel', lu=-29.5, pan=-.35, lp=[(0, 3000), (BLAU, 5000), (SONNE, 10000), (ENDE, 3500)], kv=[(0, 0), (20, .5), (TROPFEN, .65), (BLAU, .75), (STEIGEN, .6), (SONNE - 2, 1.05), (LICHT, .85), (ENDE - 8, .4), (ENDE + 1, 0)]),
    eis2=sp('wald', lu=-29.5, pan=.35, h2=.6, hp=250, lp=[(0, 3000), (BLAU, 4500), (SONNE, 10000), (ENDE, 3000)], kv=[(30, 0), (60, .5), (TROPFEN, .6), (BLAU, .8), (STEIGEN, .6), (SONNE - 2, 1.05), (LICHT, .8), (ENDE - 10, .4), (ENDE, 0)]),
    frost=sp('berg', lu=-28.5, lp=[(0, 1000), (BLAU, 2400), (STEIGEN, 1500), (SONNE, 6000), (ENDE, 1500)], kv=[(0, .3), (24, .7), (BLAU - 2, .7), (BLAU + 10, 1), (STEIGEN, .6), (SONNE - 2, 1), (LICHT, .8), (ENDE - 6, .4), (ENDE + 1, 0)]),
    grundeis=sp('schiff', lu=-30, lp=[(0, 300), (STEIGEN, 500), (SONNE, 1200), (ENDE, 350)], kv=[(0, .4), (20, .8), (BLAU, .7), (STEIGEN, .7), (SONNE - 2, 1.1), (LICHT, .8), (ENDE - 6, .3), (ENDE, 0)]),
    streicher=sp('halcyon', lu=-25.5, lp=[(TROPFEN, 1200), (STEIGEN, 1800), (SONNE, 7000), (LICHT, 3000), (ENDE, 1200)], kv=[(TROPFEN - 4, 0), (TROPFEN + 30, .5), (BLAU, .5), (STEIGEN, .5), (SONNE - 2, 1.1), (LICHT - 10, .9), (LICHT + 20, .5), (ENDE, 0)]),
    nah=sp('nah', lu=-23.5, kv=AUS), weit=sp('weit', lu=-26.5, h2=.65, kv=AUS),
    strom=dict(z='felt', lu=-27, pan=-.22, h1=.48, h2=.55, hp=130, eq=[('shelf_lo', 250, -3), ('shelf_hi', 1200, 3.5)], kv=[(0, .9), (STEIGEN, .8), (SONNE - 2, 1.05), (LICHT, .9), (ENDE, .8)]),
    strom2=sp('muster', lu=-28, pan=.3, kv=[(STEIGEN - 2, 0), (STEIGEN + 20, .5), (SONNE, 1), (LICHT - 20, .9), (LICHT, 0)]),
    trompete=sp('trompete', lu=-27), posaune=sp('posaune', lu=-27),
    chor=sp('chor', lu=-26.5, kv=[(SONNE - 18, 0), (SONNE - 2, .5), (SONNE + 12, .75), (SONNE + 64, 1.05), (LICHT - 16, .9), (LICHT + 4, .45), (LICHT + 16, 0)]),
    summ=sp('summ', lu=-30, kv=[(BLAU - 2, 0), (BLAU + 16, .7), (STEIGEN, .5), (SONNE, .9), (LICHT - 16, 1), (LICHT + 20, .5), (LICHT + 46, 0)]),
    zurueck=sp('zurueck', umkehr=[(91, TROPFEN), (139, 144), (BLAU - 6, BLAU), (STEIGEN - 6, STEIGEN), (SONNE - 7, SONNE), (363, 368), (LICHT - 5, LICHT)]))


def akkord(b):
    return finde(AKK, b)


def build():
    s = Klang('europa', TITEL, BPM, SPUR, AKK, 33)
    rnd, prev = s.rnd, None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b not in (BLAU, STEIGEN) else None)[0]
        s.akk.append((b, d, prev))
    # Obertonreihe über Es, danach Farbtöne: zwei Stimmen schichten sich
    o = lambda name, text, b0: s.gesang(name, text, b0, .55, 1.3, 1)
    o('eis1', 'bb4:32 | c5:16 | bb4:16 | g5:16 | c5:16 | bb4:16 | d5:16 | c5:16 | bb4:16 | d5:16 | c5:16', 0)
    o('eis1', 'd#5:16 | d#5:16 | b4:16 | c#5:16 | c5:16 | c5:16 | eb5:16', BLAU)
    o('eis1', 'bb4:16 | bb4:16 | c5:16 | bb4:16 | d5:16 | bb4:16 | c5:16 | bb4:16 | bb4:16 | c5:16 | bb4:30', SONNE)
    o('eis2', 'eb5:16 | eb5:16 | eb5:16 | f5:16 | f5:16 | f5:16 | eb5:16 | f5:16 | eb5:16 | g5:16', 32)
    o('eis2', 'f#5:16 | f#5:16 | g#5:16 | f#5:16 | g5:16 | ab5:16 | f5:16', BLAU)
    o('eis2', 'g5:16 | f5:16 | g5:16 | f5:16 | g5:16 | g5:16 | g5:16 | f5:16 | g5:16 | g5:16 | g5:28', SONNE)
    for i, (b, d, sym) in enumerate(AKK):
        v, t = s.akk[i][2], basston(sym)
        s.lang('grundeis', b, d, [t if t >= 41 else t + 12], vor=1.5, nach=1)
        s.lang('frost', b, d, v[1:3], .55, 1.4)
        if b >= TROPFEN:
            s.lang('streicher', b, d, v[:3] if b < SONNE else v, .55, 1.4)
        leiter = [v[0], v[1], v[2], v[3], v[1] + 12, v[2] + 12, v[3] + 12]
        tropf = lambda q, k, w, dd=5: s.ton('strom', b + q + rnd.uniform(-.03, .05), k, max(.4, min(dd, d - q + .3)), w * rnd.uniform(.86, 1.1))
        if 32 <= b < TROPFEN:                                # einzelne Tropfen
            q = rnd.uniform(3, 5)
            while q < d - 1:
                for j in range(rnd.choice([1, 1, 2, 3])):
                    tropf(q + j * .75, rnd.choice(leiter[2:]), .34)
                q += rnd.uniform(4, 7)
        elif TROPFEN <= b < BLAU:                            # Rinnsal: alle vier Schläge eine kleine Welle
            for t0 in range(0, d, 4):
                if t0 % 8 == 0:
                    s.kl(b + t0, t if t0 % 16 == 0 else t + 12, .33, 9, .6)
                for q, z in enumerate((1, 2, 3, 4) if t0 % 8 else (2, 3, 5)):
                    if rnd.random() < .85:
                        tropf(t0 + 1 + q * .5, leiter[z], .31 + .02 * q)
        elif BLAU <= b < STEIGEN:                            # H-Dur: große, seltene Akkordbrechungen
            for t0 in (0, 8):
                for q, k in enumerate([t, *leiter[:6]]):
                    s.kl(b + t0 + q * .42, k, .38 - .012 * q, 9 - q * .4)
        elif STEIGEN <= b < LICHT:                           # Strömen: Sextolen, Welle über vier Schläge
            welle, dichte = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1], .6 if b < STEIGEN + 16 else .85 if b < SONNE else .95
            for t0 in range(0, d, 4):
                if t0 % 8 == 0:
                    s.kl(b + t0, t, .42 if b >= SONNE else .34, 9, .6)
                    if b >= SONNE and t >= 40:
                        s.kl(b + t0 + .02, t - 12, .36, 9, .6)
                for q, z in enumerate(welle):
                    if rnd.random() < dichte:
                        tropf(t0 + q / 3, leiter[z], .29 + .07 * z / 6 + (.03 if b >= SONNE else 0), 2)
                    if q % 2 == 0 and rnd.random() < dichte:
                        s.easy('strom2', b + t0 + q / 3 + rnd.uniform(-.01, .02), leiter[z % 4], .5, .5 * rnd.uniform(.8, 1.1))
        elif b < ENDE - 16:                                  # Licht: wieder Tropfen
            for t0 in range(0, min(d, 20), 4):
                if t0 % 16 == 0:
                    s.kl(b + t0, t, .34, 12, .6)
                for q in range(2 if t0 % 8 else 3):
                    tropf(t0 + 1 + q * .75, leiter[(q * 2 + t0 // 4) % 6 + 1], .33 - .02 * q, 6)
    for q, k in enumerate((39, 46, 55, 58, 65, 70, 79)):
        s.kl(ENDE - 12 + q * .5, k, .27 - .006 * q, 12)
    s.melodie('bb4:6 c5:2 | eb5:8 | r:8 | g5:6 f5:2 | eb5:8 | r:8', TROPFEN + 64 - 16, .35, bogen=16)
    s.melodie('g5:12 f5:4 | bb5:16 | ab5:12 g5:4 | f5:16 | g5:12 bb5:4 | bb5:16 | c6:12 bb5:4 | bb5:16 | g5:14', SONNE, .47, .55)
    # Chorthema (altes Hauptthema, auf ein Viertel der Geschwindigkeit gedehnt)
    s.gesang('chor', 'bb4:8 c5:8', SONNE - 16)
    s.gesang('chor', 'bb4:8 eb5:4 f5:4 | g5:16 | ab5:8 g5:4 eb5:4 | f5:16 | g5:8 bb5:4 g5:4 | g5:16 | eb5:8 g5:4 eb5:4 | f5:12 eb5:4 | eb5:16', SONNE)
    s.gesang('summ', 'd#4:16 | f#4:16 | g#4:16 | f#4:16 | g4:16 | ab4:16 | bb4:16', BLAU, .5)
    s.gesang('summ', 'g4:16 | bb4:16 | c5:16 | bb4:16 | c5:16 | bb4:16 | ab4:16 | bb4:16 | g4:16 | eb4:16 | g4:16', SONNE, .5)
    for art, b, k in (('posaune', SONNE + 1, 58), ('trompete', SONNE + 1, 70), ('trompete', SONNE + 33, 67), ('posaune', SONNE + 34, 55), ('trompete', SONNE + 65, 67), ('posaune', SONNE + 66, 55),
                      ('trompete', SONNE + 81, 70), ('posaune', SONNE + 98, 58), ('trompete', SONNE + 97, 67), ('trompete', LICHT + 1, 70), ('trompete', LICHT + 33, 67)):
        s.blas(art, b, k, .6)
    s.rueck()
    return s.fertig(ENDE)


SR_ = 44100


def eis(f1, f0, dauer, seed):
    """Eisknall: hohe Töne kommen zuerst an, tiefe später – ein fallender Pfiff mit leisem Knacken."""
    m = S(2.5)
    t = np.arange(m) / SR_
    f = f0 + (f1 - f0) * np.exp(-t / dauer)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR_) * np.exp(-t / (dauer * 2.4)) * np.minimum(1, t / .002)
    k = np.random.default_rng(seed).standard_normal(m) * np.exp(-t / .006) * .5
    return lp((y + k)[:, None].astype(np.float32) * np.ones((1, 2), np.float32), 3200)


SR_ = 44100


def extra(n, spb):
    r = random.Random(8)
    e = np.zeros((n, 2), np.float32)
    t = 9.0
    while t < (SONNE - 12) * spb:
        for i in range(r.choice([1, 1, 2, 3])):
            setzen(e, eis(r.uniform(1500, 2500), r.uniform(150, 420), r.uniform(.06, .16), r.randrange(999)), t + i * r.uniform(.15, .7), r.uniform(.3, .9), r.uniform(-.8, .8))
        t += r.uniform(11, 24) if t < TROPFEN * spb else r.uniform(20, 38)
    g = bassgrund(n, spb, AKK, basston, [(0, .2), (16, .7), (BLAU, .7), (STEIGEN, .6), (SONNE - 2, 1), (SONNE, 1.15), (LICHT, .8), (ENDE - 2, 0)], .017)
    w = luft(n, spb, [(0, 700), (SONNE, 1500), (ENDE, 900)], [(0, .7), (TROPFEN, .9), (BLAU, .5), (SONNE - 2, 1.4), (SONNE + 6, .3), (ENDE, .4), (ENDE + 7, 0)], -43, 21, 350)
    b = np.zeros((n, 2), np.float32)
    for x, q, f in ((BLAU, .07, 30.9), (SONNE, .14, 38.9), (368, .07, 38.9)):
        setzen(b, schlag(62, f, 8), x * spb, q)
    return dict(EIS=(e * .11, .3, .9), GRUND=(g, 0, 0), WIND=(w, .2, .3), SCHLAG=(b, .15, .5))
