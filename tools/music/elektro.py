"""billionSUNS – eigener Synthesizer für rein elektronische Stücke. Keine Aufnahmen, keine Plugins, nur Rechnung.

Kern: Wellentabellen je Tonhöhe, für 40 Filterstellungen vorgerechnet (24 dB Tiefpass mit Resonanz, ohne Aliasing). Ein Ton wandert
beim Spielen stufenlos durch diese Tabellen, das ergibt die lebendige Filterfahrt analoger Geräte. Dazu Schwebung, Drift, FM-Glocken,
Formanten (künstliche Stimmen), Rauschkörner und sanfte Bandsättigung.
"""
from functools import lru_cache

import numpy as np
from cine import S, hp, lp, pan_g
from sfz import SR

TAB = 2048
STUFEN = np.geomspace(60, 15000, 40)
FORMANTEN = dict(u=[(320, 1, 90), (800, .35, 110), (2400, .05, 160)], o=[(450, 1, 100), (850, .5, 110), (2600, .07, 170)], a=[(750, 1, 130), (1200, .6, 140), (2700, .16, 200)],
                 i=[(300, 1, 80), (2100, .3, 170), (3000, .2, 200)])
hz = lambda k: 440 * 2 ** ((k - 69) / 12)


@lru_cache(400)
def tabelle(f, form, res):
    """[Filterstufe, Phase]: bandbegrenzte Welle mit Grundton f"""
    h = np.arange(1, max(2, int(min(96, 15000 / f))) + 1)
    if form == 'saege':
        a = 1 / h
    elif form == 'puls':                                    # schmale Rechteckwelle
        a = np.abs(np.sin(np.pi * h * .31)) / h
    elif form == 'dreieck':
        a = (h % 2) / h ** 2
    else:                                                   # Stimme: Obertöne nach Formanten gewichtet
        a = sum(g * np.exp(-.5 * ((h * f - m) / b) ** 2) for m, g, b in FORMANTEN[form]) + .02 / h
        a = a / h ** .3
    fh = h * f
    q = fh[None] / STUFEN[:, None]
    fl = 1 / np.sqrt(1 + q ** 8) * (1 + res * np.exp(-(np.log2(q) / .28) ** 2))
    ph = np.random.default_rng(int(f * 7)).uniform(0, .5, len(h)) if form in FORMANTEN else np.zeros(len(h))
    w = np.sin(2 * np.pi * (np.arange(TAB)[:, None] / TAB * h[None] + ph[None]))
    t = (fl * a[None]) @ w.T
    return np.concatenate([t, t[:, :1]], 1).astype(np.float32)


def osz(f, fc, form='saege', res=0.0, ph0=0.0, tief=None):
    """Schwingung mit Frequenzverlauf f (Hz, Zahl oder Reihe) und Filterverlauf fc (Hz, Reihe)"""
    n = len(fc)
    t = tabelle(round(float(np.max(f) if tief is None else tief), 2), form, res)
    ph = ph0 + (np.arange(n) * (f / SR) if np.isscalar(f) else np.cumsum(f) / SR)
    p = (ph % 1) * TAB
    i = p.astype(np.int32)
    u = (p - i).astype(np.float32)
    c = np.clip(np.log(fc / STUFEN[0]) / np.log(STUFEN[1] / STUFEN[0]), 0, len(STUFEN) - 1.001)
    j = c.astype(np.int32)
    v = (c - j).astype(np.float32)
    return (t[j, i] * (1 - u) + t[j, i + 1] * u) * (1 - v) + (t[j + 1, i] * (1 - u) + t[j + 1, i + 1] * u) * v


def adsr(n, a, ab, halt, aus, gate):
    """Hüllkurve in Sekunden; gate = Tastendauer"""
    t = np.arange(n) / SR
    e = np.where(t < a, .5 - .5 * np.cos(np.pi * t / max(a, 1e-4)), halt + (1 - halt) * np.exp(-(t - a) / ab))
    g = np.interp(gate, t, e)
    return np.where(t < gate, e, g * np.exp(-(t - gate) / aus)).astype(np.float32) * np.minimum(1, (n - np.arange(n)) / S(.01)).astype(np.float32)


@lru_cache(4000)
def zupf(k, fc, hell, dauer, res=.8, form='saege', schweb=5):
    """Sequenzer-Ton: zwei verstimmte Schwingungen, Filter öffnet sich kurz"""
    n = S(dauer)
    t = np.arange(n) / SR
    c = fc * (1 + hell * np.exp(-t / .09))
    e = np.minimum(1, t / .003) * np.exp(-t / (dauer * .28))
    f = hz(k)
    d = 2 ** (schweb / 1200)
    x = np.stack([osz(f * d, c, form, res, .1) + .6 * osz(f / d, c, form, res, .4), osz(f / d, c, form, res, .3) + .6 * osz(f * d, c, form, res, .7)], 1)
    x += .35 * np.sin(2 * np.pi * f / 2 * t)[:, None]       # Unteroktave gibt Körper
    return (x * e[:, None] * np.minimum(1, (n - np.arange(n)) / S(.02))[:, None]).astype(np.float32)


@lru_cache(2000)
def glocke(k, dauer=3.5, idx=1.6, verh=3.5):
    """FM-Glocke, weich, leicht unrein"""
    n = S(dauer)
    t = np.arange(n) / SR
    f = hz(k)
    out = []
    for d in (-1.2, 1.2):
        m = np.sin(2 * np.pi * f * verh * (1 + d * 3e-4) * t) * idx * np.exp(-t / .22)
        out.append(np.sin(2 * np.pi * (f + d * .25) * t + m) * np.exp(-t / (dauer * .24)) + .25 * np.sin(2 * np.pi * f * 2.003 * t) * np.exp(-t / .5))
    return (np.stack(out, 1) * np.minimum(1, t / .002)[:, None] * np.minimum(1, (n - np.arange(n)) / S(.2))[:, None]).astype(np.float32)


def flaeche(k, sek, fc, form='saege', stimmen=5, breit=11, seed=0, a=2.5, aus=2.5, res=.15):
    """Gehaltener Ton: mehrere Stimmen, jede driftet für sich. fc: Reihe (Hz) der Länge S(sek + aus * 2)"""
    r = np.random.default_rng(seed * 131 + k)
    n = S(sek + aus * 2)
    t = np.arange(n) / SR
    y = np.zeros((n, 2), np.float32)
    f = hz(k)
    for i in range(stimmen):
        u = (i / (stimmen - 1) * 2 - 1) if stimmen > 1 else 0
        cent = u * breit + 2.5 * np.sin(2 * np.pi * t * r.uniform(.07, .19) + r.uniform(0, 6))
        x = osz(f * 2 ** (cent / 1200), fc, form, res, r.uniform(), tief=f)
        y += x[:, None] * pan_g(u * .8 * (1 if i % 2 else -1))
    e = np.sin(np.pi / 2 * np.clip(t / a, 0, 1)) ** 2 * np.where(t < sek, 1, np.cos(np.pi / 2 * np.clip((t - sek) / (aus * 1.9), 0, 1)) ** 2)
    return y * (e / stimmen ** .5)[:, None].astype(np.float32)


def leitton(noten, n, spb, fc=1400, gleit=.09, form='dreieck'):
    """Einstimmige Melodie mit Gleiten und spätem Vibrato: [(Schlag, Ton, Dauer, Stärke)]"""
    f, g = np.full(n, hz(noten[0][1])), np.zeros(n)
    for b, k, d, v in noten:
        i, j = S(b * spb), min(n, S((b + d) * spb) + S(.6))
        f[i:] = hz(k)
        t = np.arange(j - i) / SR
        L = d * spb
        e = np.minimum(1, t / .14) * np.where(t < L, 1, np.exp(-(t - L) / .22)) * (.8 + .2 * np.sin(np.pi * np.clip(t / L, 0, 1)))
        g[i:j] = np.maximum(g[i:j], v * e)
    from cine import smooth
    lf = np.exp(smooth(np.log(f), gleit / 2))
    t = np.arange(n) / SR
    lf = lf * 2 ** (smooth((g > .05).astype(float), .5) * 7 * np.sin(2 * np.pi * 4.7 * t) / 1200)
    g = smooth(g, .02)
    c = fc * (.5 + 1.1 * g)
    top = float(lf.max())
    x = osz(lf, c, form, .1, 0, top) + .4 * osz(lf * 1.0035, c, 'saege', .1, .3, top) + .3 * osz(lf / 2, c, form, .1, .6, top)
    return (x * g)[:, None].astype(np.float32) * np.ones((1, 2), np.float32)


def bauch(f0=105, f1=43.65, dauer=.75, klick=.25, seed=0):
    """Weiche Basstrommel"""
    n = S(dauer)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .035)) / SR) * np.exp(-t / .21)
    r = lp(np.random.default_rng(seed).standard_normal((n, 1)).astype(np.float32), 1800)[:, 0] * np.exp(-t / .006) * klick
    return (np.tanh(1.5 * x + r) * np.minimum(1, t / .002) * np.minimum(1, (n - np.arange(n)) / S(.05)))[:, None].astype(np.float32) * np.ones((1, 2), np.float32)


def korn(f, breite, dauer, seed=0):
    """Rauschkorn um eine Frequenz: Radiopuls, Knistern, Zischeln"""
    n = S(dauer * 5)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed).standard_normal((n, 2)).astype(np.float32)
    x = lp(hp(r, max(30, f / breite)), min(20000, f * breite))
    return (x * (np.minimum(1, t / (dauer * .25)) * np.exp(-t / dauer) * np.minimum(1, (n - np.arange(n)) / S(.005)))[:, None]).astype(np.float32)


def band(x, druck=1.4):
    """Bandsättigung: rundet Spitzen, gibt Wärme"""
    p = np.sqrt((x ** 2).mean()) * 4 + 1e-9
    return (np.tanh(x / p * druck) / druck * p).astype(np.float32)
