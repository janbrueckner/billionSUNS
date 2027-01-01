"""billionSUNS – „Sternwarte“, Fassung 2: a-Moll → C-Dur, 60 bpm, etwa 8¾ Minuten. Der echte Himmel spielt.

Eigener Kern: Jeder Ton ist ein Stern. Zwölf Stunden Himmel über Berlin in der Neujahrsnacht (31.12.2026 18:00 bis 1.1.2027 6:00 MEZ),
eine Stunde je 40 Schläge. Wenn ein Stern genau im Süden steht (oder zwischen Pol und Zenit durchgeht), erklingt er:
  Höhe über dem Horizont → Tonhöhe · Helligkeit → Lautstärke · Sternfarbe → Instrument
  weiß = nahes Filzklavier, blau = fernes Filzklavier mit Nachhall, gelb = Go Easy (weich und dunkel),
  rot = ferne Trompete oder Posaune, die genau beim Durchgang am stärksten ist; schwache Sterne = hauchleise, atmende Sinustöne.
Sirius steht kurz nach Mitternacht am höchsten, das ist der Höhepunkt. Keine Glocken, kein Metallophon, keine Gitarre.
Daten: js-Katalog der App (data/catalog.json).
"""
import json
import os
import random
from datetime import datetime, timedelta

import numpy as np
from cine import S, lp
from klang import _G, Klang, bassgrund, basston, finde, luft, sp
from misch import schlag, setzen
from misch5 import echo
from score import chord, voice_progression

TITEL, BPM = 'Sternwarte', 60
VOR, JE_STUNDE = 16, 40
BREITE, LAENGE = 52.52, 13.405
ABEND = datetime(2026, 12, 31, 17)                          # Weltzeit
ENDE = VOR + 12 * JE_STUNDE + 24


def sternzeit(dt):
    T = (dt - datetime(2000, 1, 1, 12)).total_seconds() / 86400
    return (280.46061837 + 360.98564736629 * T + LAENGE) % 360


def himmel(grenze):
    """[(Schlag, Höhe°, Helligkeit, Farbe, Name)] aller Sterne, die in der Nacht den Meridian überqueren"""
    a, tag = sternzeit(ABEND), 360.98564736629
    out = []
    for ra, dek, mag, bv, name, *_ in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/catalog.json')))['stars']:
        h = 90 - abs(BREITE - dek)
        std = ((ra - a) % 360) / tag * 24
        if mag <= grenze and std < 12 and h > 4:
            out.append((VOR + std * JE_STUNDE, h, mag, bv or 0, name or ''))
    return sorted(out)


STERNE = himmel(4.6)
WO = {q[4]: q[0] for q in STERNE if q[4]}
SIRIUS = WO['Sirius']                                       # Schlag 263
FORM = [('Am9', 32), ('Fmaj7', 24), ('Am9', 24), ('Dm9', 24), ('Fmaj7', 24), ('Am9', 24),             # bis 152
        ('Cadd9', 24), ('G/B', 16), ('Am9', 24), ('Fmaj7', 24), ('Gsus4', 22),                       # bis 262
        ('Cadd9', 25), ('Fmaj7', 24), ('Am9', 24), ('Em7', 24), ('Fmaj7', 24), ('Dm9', 24), ('Gsus4', 24), ('Cadd9', 24), ('Fmaj7', 24), ('Am9', 24), ('Cadd9', 17)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE and abs(SIRIUS - 263) < 1.5, (_b, ENDE, SIRIUS)
RAUM = (2.4, 8.0, 160)
CELLO_HALL = (.42, .45)
_c = lambda name, z, k, a, e, lu, dt=.6: (round(WO[name] + dt, 1), z, k, a, e, 0, lu, -.12)
CELLO = [_c('Hamal', 'vc_wist', 45, 0, 12, -28.5), _c('Aldebaran', 'vc_awe', 62, 0, 9, -28), _c('Capella', 'vc_wist', 67, 0, 9.5, -27.5, 3), _c('Beteigeuze', 'vc_mel', 69, 0, 12, -27),
         _c('Sirius', 'vc_awe', 72, 0, 9.8, -26), _c('Prokyon', 'vc_awe', 76, 0, 8, -26.5), _c('Pollux', 'vc_mel', 72, 1.5, 12, -27.5, 11), _c('Alphard', 'vc_awe', 48, 0, 8.8, -28.5), _c('Regulus', 'vc_wist', 62, 0, 12, -28),
         _c('Dubhe', 'vc_wist', 69, 0, 7.8, -28.5)]
CELLO = [(*c[:6], c[6] + 2.5, c[7]) for c in CELLO]
MITTERNACHT = VOR + 6 * JE_STUNDE
SPUR = dict(
    nah=sp('nah', lu=-22.5), weit=sp('weit', lu=-27.5),
    blau=dict(z='felt', lu=-28.5, pan=.32, h1=.5, h2=.75, hp=200, eq=[('shelf_hi', 1200, 3)], echo=(2, .34),
              kv=[(0, 2.4), (MITTERNACHT, 2), (SIRIUS, 1), (330, 1.2), (400, 2), (450, 1.1), (ENDE, 1)]),      # das Filzklavier ist oben von Natur aus 15 dB leiser
    gelb=sp('muster', lu=-27.5, pan=-.34, h1=.4, h2=.4, echo=(3, .3)),
    trompete=sp('trompete', lu=-25.5), posaune=sp('posaune', lu=-26.5),
    nacht=sp('berg', lu=-28, lp=[(0, 900), (150, 1800), (SIRIUS - 4, 2600), (SIRIUS, 6000), (370, 2600), (ENDE, 900)], kv=[(0, 0), (14, .6), (150, .7), (MITTERNACHT - 2, .8), (MITTERNACHT + 2, .35), (SIRIUS, 1.1), (340, .9), (440, .6), (ENDE - 8, .4), (ENDE + 1, 0)]),
    boden=sp('halcyon', lu=-27.5, kv=[(0, 0), (20, .5), (150, .8), (MITTERNACHT - 2, .8), (MITTERNACHT + 2, .3), (SIRIUS, 1.1), (340, .9), (430, .6), (ENDE - 8, .4), (ENDE + 1, 0)]),
    milch=sp('himmel', lu=-28.5, kreis=(80, .5, 0), lp=[(0, 2500), (SIRIUS - 2, 4000), (SIRIUS + 4, 9000), (380, 3500), (ENDE, 1500)], kv=[(80, 0), (110, .45), (MITTERNACHT - 4, .7), (MITTERNACHT, .2), (SIRIUS, 1.1), (SIRIUS + 50, .8), (430, .35), (ENDE - 10, .2), (ENDE, 0)]),
    chor=sp('chor', lu=-28.5, kv=[(SIRIUS - 30, 0), (SIRIUS - 8, .3), (SIRIUS + 1, 1), (SIRIUS + 46, .85), (SIRIUS + 90, .5), (SIRIUS + 104, 0)]),
    summ=sp('summ', lu=-32, kv=[(150, 0), (174, .7), (MITTERNACHT - 4, .8), (MITTERNACHT, 0), (440, 0), (456, .7), (ENDE - 10, .5), (ENDE, 0)]),
    zurueck=sp('zurueck', umkehr=[(SIRIUS - 7, SIRIUS), (147, 152), (171, 176), (331, 336), (379, 384), (ENDE - 22, ENDE - 17)]))


def akkord(b):
    return finde(AKK, b)


def tonvorrat(b, lo, hi):
    """Akkordtöne plus die leiterfremd-freien Töne der C-Dur-Pentatonik, die nicht reiben"""
    _, pcs, _ = chord(akkord(b))
    frei = [p for p in (0, 2, 4, 7, 9) if not any((p - q) % 12 in (1, 11) for q in pcs)]
    erl = set(pcs) | set(frei)
    return [k for k in range(lo, hi + 1) if k % 12 in erl]


def hoehe(b, h, lo, hi):
    v = tonvorrat(b, lo, hi)
    return v[min(len(v) - 1, int((h / 90) ** .9 * len(v)))]


def build():
    s = Klang('sternwarte', TITEL, BPM, SPUR, AKK, 1)
    rnd, prev = s.rnd, None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev)[0]
        s.akk.append((b, d, prev))
    letzter, blech = {}, -99
    for b, h, mag, bv, name in STERNE:
        if mag > 3.75:
            continue
        v = min(.62, max(.27, .5 - .065 * mag))
        spur, lo, hi = ('blau', 57, 79) if bv < .02 else ('nah', 48, 86) if bv < .55 else ('gelb', 41, 61) if bv < 1.12 else ('rot', 46, 70)
        k = hoehe(b, h, lo, hi)
        if (spur, k) in letzter and b - letzter[spur, k] < .3:
            continue
        letzter[spur, k] = b
        if spur == 'rot' and b > 14 and b - blech > 5:      # rote Riesen: Akkordton, den der Bläser sauber trifft
            art = 'trompete' if k >= 57 else 'posaune'
            kand = [q for q in _G['ruf' if art == 'trompete' else 'pos'] if q % 12 in chord(akkord(b))[1] and q % 12 in chord(akkord(b - (5 if art == 'trompete' else 9)))[1]]
            if kand:
                s.blas(art, b, min(kand, key=lambda q: abs(q - k)), .5 + .2 * (mag < 1.5))
                blech = b
                s.kl(b + .1, k + 12, v * .8, 5)
                continue
        if spur in ('gelb', 'rot'):
            s.easy('gelb', b, k, 1.6, min(.75, v * 1.35))
            if mag < 2.6:
                s.kl(b + .03, k + 12, v * .8, 5)
        elif spur == 'nah':
            s.kl(b, k, v, 6)
        else:
            s.ton('blau', b, k, min(5, s.rest(b) + .5), max(.5, v * 1.3))
        if mag < 2.2:                                        # helle Sterne: Oktave klingt mit
            s.kl(b + .03, max(36, k - 24 if k >= 60 else k - 12), v * .85, 8)
        if mag < 1.3:                                        # die hellsten ziehen einen kleinen Bogen hinter sich her
            for i, q in enumerate(tonvorrat(b, k - 9 if k > 60 else 55, k + 14 if k > 60 else 76)[::2]):
                s.kl(b + .5 + i * .42, q, v * (.8 - .05 * i), 7)
    for i, k in enumerate((31, 43, 50, 55, 60, 67)):         # Mitternacht: ein tiefer Akkord, dann Stille bis Sirius
        s.kl(MITTERNACHT + i * .09, k, .42, 14)
    for i, k in enumerate((36, 43, 48, 55, 60, 64, 67, 72, 76, 79)):   # Sirius geht auf
        s.kl(SIRIUS + i * .16, k, .56 - .015 * i, 11)
    # Zwischen den Sternen singt das Klavier nur nach Sirius, langsam und hoch
    s.melodie('e5:4 g5:4 | c6:8 | b5:3 a5:5 | a5:4 c6:4 | e6:10 r:2 | e5:4 g5:4 | a5:8 | b5:4 c6:4 | e6:6', SIRIUS + 6, .4, .5)
    for i, (b, d, sym) in enumerate(AKK):
        v, t = s.akk[i][2], basston(sym)
        s.kl(b, t, .36, 12, .6)
        s.kl(b + 2, t + 12 if t < 41 else t + 7 if (t + 7) % 12 in chord(sym)[1] else t + 12, .28, 10, .6)
        s.lang('boden', b, d, [t + 12 if t < 41 else t, v[0], v[1]], vor=1)
        s.lang('nacht', b, d, v[1:], vor=1)
        if b >= 80:
            s.lang('milch', b, d, v[2:], .55, 1.2)
        if 150 <= b < MITTERNACHT - 20 or b >= 440:
            s.lang('summ', b, d, [v[1], v[2]], .5, .5)
    for b, k, d in ((SIRIUS - 1, 67, 24), (SIRIUS - 1, 72, 24), (287, 69, 24), (287, 72, 24), (311, 72, 24), (311, 76, 24), (335, 71, 24), (335, 67, 24)):
        s.ton('chor', b - .4, k, d + .8, .6)
    for b, k, art in ((SIRIUS + 1, 67, 'trompete'), (SIRIUS + 1, 48, 'posaune'), (288, 69, 'trompete'), (288, 60, 'posaune'), (312, 72, 'trompete'), (313, 57, 'posaune')):
        s.blas(art, b, k, .7)
    s.rueck()
    return s.fertig(ENDE)


def extra(n, spb):
    """Schwache Sterne: Sinustöne, die weich aufgehen und wieder verschwinden, breit verteilt"""
    r = random.Random(6)
    y = np.zeros((n, 2), np.float32)
    t = np.arange(S(3.6)) / 44100
    for b, h, mag, bv, _ in STERNE:
        if mag <= 3.75:
            continue
        f = 440 * 2 ** ((hoehe(b, h, 72, 98) - 69) / 12)
        x = np.sin(2 * np.pi * f * t + .25 * np.sin(2 * np.pi * 4.3 * t)) * np.sin(np.pi / 2 * np.minimum(1, t / .5)) ** 2 * np.exp(-np.maximum(0, t - .5) / .8) * np.minimum(1, (3.6 - t) / .4)
        setzen(y, x[:, None].astype(np.float32) * np.ones((1, 2), np.float32), max(0, b * spb - .5), 10 ** (-(mag - 3.75) * .5) * r.uniform(.6, 1) * (880 / max(880, f)) ** .6, r.uniform(-.85, .85))
    y = lp(y, 3200)
    y = y + echo(y, 1.5, .35, 3)
    g = bassgrund(n, spb, AKK, basston, [(0, .4), (120, .7), (MITTERNACHT - 2, .8), (MITTERNACHT + 3, .5), (SIRIUS, 1.2), (360, .7), (ENDE - 3, 0)])
    w = luft(n, spb, [(0, 500), (SIRIUS, 900), (ENDE, 400)], [(0, .6), (SIRIUS - 2, 1), (SIRIUS + 10, .3), (ENDE, .8), (ENDE + 5, 0)], -46)
    s = np.zeros((n, 2), np.float32)
    for b, q, f in ((MITTERNACHT, .09, 49), (SIRIUS, .15, 32.7)):
        setzen(s, schlag(60, f, 9), b * spb, q)
    return dict(FUNKELN=(y * .018, .4, .9), GRUND=(g, 0, 0), LUFT=(w, .1, .2), SCHLAG=(s, .15, .6))
