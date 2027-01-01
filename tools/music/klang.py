"""billionSUNS – Klangbaukasten für die zweiten Fassungen (ab 1.1.2027): nur ausgemessene, hochwertige Klänge.

Filzklavier (upclose/felt), Cinematic Pads, Acoustic Shadows (Go Easy, Dark Dream, ferne Trompete/Posaune), Chor.
sp('name', …) liefert eine Spur-Beschreibung für misch.py, Klang ist ein Stueck mit passenden Spielweisen.
"""
import math
import random

import numpy as np
from amb import Stueck
from cine import curve, hp
from misch import grund, wind
from score import chord, mel
from welt import GIPFEL as _G, POS, TRP

EASY = 'Granular_Go_Easy'
SCHNELL = ('Trumpet_Decay_Swell', 'Tenor_Trombone_Decay_Swell')      # Gipfel nach 3 s, alle Tasten; rauer als TRP/POS, daher mit lp
BASIS = dict(
    nah=dict(z='upclose', lu=-22.5, pan=-.05, h1=.26, h2=.18, hp=36, eq=[('shelf_lo', 170, -3.5), ('peak', 260, -3, .8), ('shelf_hi', 900, 4), ('shelf_hi', 2600, 2.5)]),
    weit=dict(z='felt', lu=-27, pan=.08, h1=.5, h2=.5, hp=90, eq=[('shelf_lo', 200, -3), ('shelf_hi', 1200, 4)]),
    zurueck=dict(z='upclose', lu=-29, h1=.4, h2=.6, hp=90),
    herz=dict(z=EASY, lu=-26.5, h1=.14, h2=.06, hp=36, cent=-18),
    muster=dict(z=EASY, lu=-27, pan=-.22, h1=.3, h2=.22, hp=80, cent=-18, eq=[('shelf_hi', 500, 3)]),
    halcyon=dict(z='Halcyon_Strings', lu=-27, pan=-.06, h1=.3, h2=.4, hp=70, eq=[('shelf_lo', 200, -3), ('shelf_hi', 900, 3)]),
    wald=dict(z='Woodland_Wind', lu=-27, pan=.1, h1=.3, h2=.45, hp=100, eq=[('shelf_hi', 1500, 2)]),
    himmel=dict(z='Celestial_Stops', lu=-31, h1=.35, h2=.6, hp=250),
    berg=dict(z='Mountaintop_Wind', lu=-28, pan=.05, h1=.3, h2=.45, hp=90),
    schiff=dict(z='Windswept_Vessel', lu=-27, h1=.15, h2=.15, hp=34),
    rohr=dict(z='Slow_Reeds', lu=-27, pan=-.1, h1=.35, h2=.5, hp=80),
    strand=dict(z='Volcanic_Beaches', lu=-28, pan=.05, h1=.3, h2=.45, hp=80),
    beben=dict(z='Trembling_Tension', lu=-30, h1=.35, h2=.5, hp=80),
    traum=dict(z='Granular_Dark_Dream', lu=-28, pan=-.05, h1=.3, h2=.4, hp=80, eq=[('shelf_lo', 200, -3), ('shelf_hi', 900, 3)]),
    trompete=dict(z=TRP, lu=-27, pan=-.22, h1=.4, h2=.65, hp=160),
    posaune=dict(z=POS, lu=-28, pan=.25, h1=.4, h2=.55, hp=70),
    summ=dict(z='chor_mmm', lu=-31, pan=-.12, h1=.45, h2=.7, hp=140),
    chor=dict(z='chor_ahh', lu=-30, pan=.08, h1=.45, h2=.75, hp=180))
FLIESST = {v['z'] for k, v in BASIS.items() if k not in ('nah', 'weit', 'zurueck', 'herz', 'muster', 'trompete', 'posaune')}


def sp(name, **kw):
    return dict(BASIS[name], **kw)


def karte(form):
    """[(Akkord, Dauer)] → [(Beginn, Dauer, Akkord)]"""
    out, b = [], 0
    for s, d in form:
        out.append((b, d, s))
        b += d
    return out


def finde(akk, b):
    return next(s for x, d, s in reversed(akk) if x <= max(0, min(b, akk[-1][0] + akk[-1][1] - .1)))


class Klang(Stueck):
    def __init__(self, pid, titel, bpm, spur, akk, seed=1):
        super().__init__(pid, titel, bpm)
        self.spur, self.karte, self.rnd, self.sp = spur, akk, random.Random(seed), 60 / bpm

    def rest(self, b):
        """Schläge bis zum nächsten Akkordwechsel"""
        return next((x + d - b for x, d, _ in self.karte if x <= b + .05 < x + d), 99)

    def kl(self, b, k, v, d=5.0, fern=.8, nah='nah', weit='weit'):
        """Filzklavier: naher und ferner Flügel zugleich, der Ton endet mit dem Akkord"""
        b = max(0, b + self.rnd.gauss(0, .011) / self.sp)
        v *= self.rnd.uniform(.92, 1.07)
        d = max(.4, min(d, self.rest(b) + .25))
        self.ton(nah, b, k, d, v)
        if fern:
            self.ton(weit, b + .01, k, d + .5, v * fern)

    def melodie(self, text, b0, v=.45, okt=0, bogen=32, **kw):
        """Gesang: jede Phrase schwillt und fällt; okt > 0 verdoppelt lange Töne eine Oktave höher"""
        for a, k, d, _ in mel(text)[0]:
            w = v * (.88 + .18 * math.sin(math.pi * ((a % bogen) + .5) / bogen)) * (1.04 if a % 4 == 0 else .95)
            self.kl(b0 + a + .02, k, w, d * 1.1 + .3, 1, **kw)
            if okt and d >= 2:
                self.kl(b0 + a + .05, k + 12 if k < 76 else k - 12, w * okt, d * 1.1, 1, **kw)

    def gesang(self, name, text, b0, v=.55, vor=.35, nach=.35):
        """Chor: eine Stimme, Töne überlappen leicht"""
        for a, k, d, _ in mel(text)[0]:
            self.lang(name, b0 + a, d, [k], v, vor, nach)

    def easy(self, name, b, k, d, v):
        """Go Easy: nur saubere Tasten (41–61), Zeiten für die Umstimmung gestreckt"""
        while k > 61:
            k -= 12
        while k < 41:
            k += 12
        r = 2 ** (self.spur[name]['cent'] / 1200)
        self.ton(name, max(0, b) * r, k, d * r, v)

    def lang(self, name, b, d, ks, v=.6, vor=.7, nach=.7):
        """Fläche: setzt vor (s) früher ein, damit sie auf dem Schlag da ist"""
        for k in ks:
            self.ton(name, max(0, b - vor / self.sp), k, d + (vor + nach) / self.sp, v)

    def blas(self, name, b, k, v=.55, nach=2.2):
        """Ferner Bläser: auf Schlag b am stärksten"""
        g = 3.5 if self.spur[name]['z'] in SCHNELL else _G['ruf' if name.startswith('trompete') else 'pos'][k]
        t = b - (g - .5) / self.sp
        if t >= 0:
            self.ton(name, t, k, min(g + nach, 12.5) / self.sp, v)

    def rueck(self, name='zurueck'):
        """In jedem umkehr-Abschnitt ein Akkord, der rückwärts in den nächsten zieht"""
        for a, e in self.spur[name]['umkehr']:
            vor, ziel = (set(chord(finde(self.karte, x))[1]) for x in (max(0, e - .5), e + .1))
            ks = [k for k in range(50, 82) if k % 12 in (vor & ziel or ziel)]
            for j, k in enumerate(ks[::2][:5]):
                self.ton(name, a + .05 + j * .06, k, max(.8, e - a - .7), .72)

    def fertig(self, ende):
        for name, t in self.tracks.items():
            stamm = name if name in self.spur else name[:-2]
            if self.spur[stamm].get('art') == 'streich':
                continue
            fl, letzte, neu = self.spur[stamm]['z'] in FLIESST, {}, []
            for b, k, d, v in sorted(t.notes):
                a = letzte.get(k)
                if a and a[0] + a[2] > b - .03:
                    if fl:
                        a[2] = max(a[2], b + d - a[0])
                        continue
                    if b - a[0] < .08:
                        a[2], a[3] = max(a[2], d), max(a[3], v)
                        continue
                    a[2] = max(.05, b - a[0] - .025)
                letzte[k] = [b, k, d, v]
                neu.append(letzte[k])
            t.notes[:] = [tuple(x) for x in neu]
        self.length = ende
        return self


def bassgrund(n, spb, akk, bass, verlauf, pegel=.015):
    """Kaum hörbarer Sinus unter dem Basston jedes Akkords. bass: Akkord → MIDI-Ton"""
    y = np.zeros((n, 2), np.float32)
    for m in {bass(a) for _, _, a in akk}:
        f = 440 * 2 ** ((m + (12 if m < 36 else 0) - 69) / 12)
        pts = [(0, 0)]
        for b, d, a in akk:
            if bass(a) == m:
                pts += [(max(pts[-1][0] + .01, b * spb - .1), 0), (b * spb + .9, 1), (max(b * spb + 1, (b + d) * spb - .3), 1), ((b + d) * spb + .6, 0)]
        y += grund(n, [(f, .5), (f / 2 if f > 75 else 2 * f, .2)], int(f)) * curve(n, pts + [(n / 44100 + 9, 0)])[:, None]
    return y * curve(n, [(b * spb, v) for b, v in verlauf])[:, None] * np.float32(pegel)


def luft(n, spb, lage, staerke, db, seed=5, tief=180):
    """Atem im Raum: gefiltertes Rauschen mit mittlerer Lautheit db"""
    w = hp(wind(n, [(b * spb, f) for b, f in lage], [(b * spb, v) for b, v in staerke], seed), tief)
    return w * np.float32(10 ** (db / 20) / (np.sqrt((w ** 2).mean()) + 1e-9))


def basston(a, lo=36):
    return next(k for k in range(lo, lo + 12) if k % 12 == chord(a)[2])


def akkordtoene(a, lo, hi):
    return [k for k in range(lo, hi + 1) if k % 12 in chord(a)[1]]
