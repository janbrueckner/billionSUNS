#!/usr/bin/env python3
"""Schritt 2 der Galaxientexturen: belichtet die Teilchen aus tools/galaxy_tex.mjs zu einer Scheibentextur.

Ausgabe: data/cosmos/gal/<k>.webp (RGB) und <k>_d.webp (Staub). RGB = Licht der Scheibe (Scheibe, Arme, Balken, Ringe, HII-Gebiete) in
Draufsicht, gamma-kodiert bis LMAX; Staubbild = (optische Tiefe / 2)^0,7. Der Bulge und der Körper elliptischer
Galaxien sind nicht enthalten, die App rechnet sie analytisch im Shader. Bildbereich: u, v ∈ [−1,2 R25, +1,2 R25].
Alles ist selbst erzeugt (keine Fremdbilder): Teilchen nach js/galaxies.js, dazu fraktales Rauschen für die
fleckige Struktur der Arme und gefiederte Staubfilamente, Weichzeichnung für das unaufgelöste Sternlicht.
Aufruf: python3 -I tools/galaxy_tex.py <teilchenordner> [schlüssel …]
"""
import json
import zlib
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E = 1.2
LMAX = 4.0
HUGE = {'lmc', 'smc', 'm_031'}   # am Himmel am größten: 2048 px, sonst 1024 px


def fbm(n, beta, seed):
    """Fraktales Rauschen mit Leistungsspektrum ∝ k^−β, auf [0, 1] normiert."""
    rng = np.random.default_rng(seed)
    kx = np.fft.fftfreq(n)[:, None]; ky = np.fft.fftfreq(n)[None, :]
    k = np.hypot(kx, ky); k[0, 0] = 1
    f = (rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n))) * k ** (-beta / 2); f[0, 0] = 0
    a = np.real(np.fft.ifft2(f)); a -= a.min(); return a / a.max()


def blur(a, s):
    """Gauß-Weichzeichnung über FFT (periodisch; der Rand ist ohnehin dunkel)."""
    if s < 0.3: return a
    n = a.shape[0]; k = np.fft.fftfreq(n)
    g = np.exp(-2 * (np.pi * s) ** 2 * (k[:, None] ** 2 + k[None, :] ** 2))
    if a.ndim == 3: return np.stack([np.real(np.fft.ifft2(np.fft.fft2(a[..., c]) * g)) for c in range(a.shape[2])], -1)
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def splat(n, u, v, w):
    """Bilineares Eintragen; u, v in R25-Einheiten, w: (N,) oder (N, C)."""
    x = (u / E * 0.5 + 0.5) * n - 0.5; y = (0.5 - v / E * 0.5) * n - 0.5
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    shape = (n, n) + w.shape[1:]; g = np.zeros(shape)
    for dx, dy, ww in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        xi, yi = x0 + dx, y0 + dy; ok = (xi >= 0) & (xi < n) & (yi >= 0) & (yi < n)
        np.add.at(g, (yi[ok], xi[ok]), (w[ok].T * ww[ok]).T if w.ndim > 1 else w[ok] * ww[ok])
    return g


def sample(a, x, y):
    """Bilineares Abtasten von a an Pixelkoordinaten x, y."""
    n = a.shape[0]; x = np.clip(x, 0, n - 1.001); y = np.clip(y, 0, n - 1.001); x0 = x.astype(int); y0 = y.astype(int); fx = x - x0; fy = y - y0
    return a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x0 + 1] * fx * (1 - fy) + a[y0 + 1, x0] * (1 - fx) * fy + a[y0 + 1, x0 + 1] * fx * fy


def render(src, k):
    meta = json.load(open(f'{src}/{k}.json')); raw = open(f'{src}/{k}.bin', 'rb').read()
    ns, nd = np.frombuffer(raw[:8], np.uint32)
    if ns + nd == 0: return None   # reine Elliptische: nur analytischer Körper, keine Textur
    S = np.frombuffer(raw[8:8 + ns * 24], np.float32).reshape(-1, 6)
    D = np.frombuffer(raw[8 + ns * 24:], np.float32).reshape(-1, 4)
    n = 2048 if k in HUGE else 1024; seed = zlib.crc32(k.encode()); rng = np.random.default_rng(seed)
    u, v, col, typ = S[:, 0], S[:, 1], S[:, 2:5].astype(float), S[:, 5]
    sel = lambda m: (u[m], v[m], col[m])
    old = splat(n, *sel(typ == 0))
    ym = (typ == 1) | (typ == 4); yu, yv, yc = sel(ym)
    # junge Sterne: Helligkeit je Teilchen stark gestreut (wenige helle Sternhaufen, viele schwache)
    yw = rng.pareto(2.2, len(yu)) + 1; yw /= yw.mean()
    yng = splat(n, yu, yv, yc * yw[:, None])
    hu, hv, hc = sel(typ == 2)
    # HII-Gebiete: Hα-rosa, Leuchtkraftfunktion dN/dL ∝ L^−2 (Kennicutt, Edgar & Hodge 1989)
    hw = rng.pareto(1.0, len(hu)) + 1; hw = np.minimum(hw, 400); hw /= hw.mean()
    hc = 0.55 * hc + 0.45 * np.array([1.0, 0.42, 0.62]) * hc.mean(1, keepdims=True) * 1.4
    hii = splat(n, hu, hv, hc * hw[:, None])
    # fleckige Struktur: Sternentstehung folgt einem fraktalen Muster (Elmegreen & Elmegreen); zwei Skalen
    n1 = 0.5 * fbm(n, 2.8, seed) + 0.5 * fbm(n, 1.5, seed + 1); n1 = (n1 - n1.min()) / (n1.max() - n1.min()); n1 = n1[..., None]
    px = n / 1024
    yng = blur(yng, 0.9 * px) * (0.2 + 1.6 * n1 ** 2)
    # unaufgelöstes Licht der alten Sterne: glatt; junge Sterne mit Lichthof; HII-Gebiete als Knoten mit Hof
    L = 1.0 * blur(old, 3.5 * px) + 0.6 * blur(old, 14 * px)
    L += 0.55 * yng + 0.35 * blur(yng, 3 * px) + 0.25 * blur(yng, 12 * px)
    L += 0.9 * blur(hii, 0.8 * px) + 0.5 * blur(hii, 3 * px)
    # Staub: schmale, gefiederte Bänder (gefaltetes Rauschen auf zwei Skalen)
    tau = np.zeros((n, n))
    if nd:
        tau = splat(n, D[:, 0], D[:, 1], D[:, 2].astype(float)); tau = blur(tau, 1.6 * px)
        rid = 1 - np.abs(2 * fbm(n, 2.0, seed + 3) - 1); rid2 = 1 - np.abs(2 * fbm(n, 2.6, seed + 4) - 1)
        tau *= 0.15 + 1.4 * rid ** 4 + 0.6 * rid2 ** 2
        # Staubbänder liegen an der Innenseite der Arme (Stoßfront der Dichtewelle, Roberts 1969): Staubbild um 3 % nach innen verschoben
        yy, xx = np.mgrid[0:n, 0:n].astype(float); c = (n - 1) / 2
        tau = sample(tau, c + (xx - c) * 1.03, c + (yy - c) * 1.03)
        p = np.percentile(tau[tau > tau.max() * 1e-3], 99.3) if (tau > 0).any() else 1
        tau = np.clip(tau / p * 1.2, 0, 2)
    # Normierung am geglätteten Licht (99,5 %), damit helle Knoten die Scheibe nicht abdunkeln; weicher Rand
    lum = blur(L.mean(2), 0.01 * n); p = np.percentile(lum, 99.7); L = L / p if p > 0 else L * 0
    yy, xx = np.mgrid[0:n, 0:n]; r = np.hypot((xx + 0.5) / n * 2 - 1, (yy + 0.5) / n * 2 - 1) * E
    win = np.clip((E * 0.97 - r) / (E * 0.3), 0, 1); win = win * win * (3 - 2 * win)
    L *= win[..., None]; tau *= win
    m = L.mean(2, keepdims=True); L = np.clip(m + 1.45 * (L - m), 0, None)   # Farbsättigung wie in Farbaufnahmen
    rgb = np.clip(L / LMAX, 0, 1) ** (1 / 2.2)         # Gamma-Kodierung bis LMAX (in der App als sRGB dekodiert, × LMAX)
    # getrennte Dateien: Browser verwerfen beim Dekodieren die Farbe unter Alpha = 0
    os.makedirs(os.path.join(ROOT, 'data/cosmos/gal'), exist_ok=True)
    Image.fromarray((rgb * 255 + 0.5).astype(np.uint8), 'RGB').save(os.path.join(ROOT, f'data/cosmos/gal/{k}.webp'), quality=90, method=6)
    dpath = os.path.join(ROOT, f'data/cosmos/gal/{k}_d.webp')
    if nd: Image.fromarray((np.clip(tau / 2, 0, 1) ** 0.7 * 255 + 0.5).astype(np.uint8), 'L').save(dpath, quality=90, method=6)
    elif os.path.exists(dpath): os.remove(dpath)
    return {'k': k, 'n': n, 'Lt': round(float(np.clip(L, 0, LMAX).mean(2).sum() * (2 * E / n) ** 2), 4), 'tau': bool(nd)}


def main():
    src = sys.argv[1]; keys = sys.argv[2:] or sorted(f[:-5] for f in os.listdir(src) if f.endswith('.json'))
    path = os.path.join(ROOT, 'data/cosmos/galtex.json')
    meta = json.load(open(path)) if os.path.exists(path) else {}
    for k in keys:
        r = render(src, k)
        if r is None: meta.pop(k, None); continue
        meta[k] = {x: r[x] for x in ('n', 'Lt', 'tau')}; print(r)
    json.dump({'E': E, 'Lmax': LMAX, **{k: meta[k] for k in sorted(meta) if k not in ('E', 'Lmax')}}, open(path, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
