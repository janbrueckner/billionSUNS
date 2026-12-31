#!/usr/bin/env python3
"""Mondkarten für planet3d/solar: Ergänzung der nie fotografierten Gebiete.

Quellen (gemeinfrei, NASA/JPL bzw. USGS; als HiPS bei CDS Straßburg), geholt mit
  https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=<ID>&width=1024&height=512&fov=360&projection=CAR&ra=180&dec=0&format=jpg
  Mimas CDS/P/Mimas/Cassini-PIA17214 · Tethys CDS/P/Tethys/Cassini-PIA18439 · Dione CDS/P/Dione/Cassini-PIA12577
  Rhea CDS/P/Rhea/Cassini-PIA12803 · Iapetus CDS/P/Iapetus/Cassini-PIA18436 · Miranda, Ariel, Umbriel, Titania, Oberon
  CDS/P/<Name>/Voyager · Triton CDS/P/Triton/Voyager2-600m · Charon CDS/P/Charon/NewHorizon-PIA19866
Voyager 2 sah von den Uranusmonden nur die Südhalbkugel, von Triton und Charon fehlt ebenfalls ein Teil. Diese Gebiete
werden hier ergänzt: großräumige Helligkeit aus dem bekannten Teil fortgesetzt (Mehrskalen-Interpolation), dazu
fraktales Feindetail in der Stärke des bekannten Teils. Die App weist darauf hin, dass das ergänzt ist.
Aufruf (im Ordner mit den geholten <name>.jpg): python3 -I tools/moon_maps.py <name> …
"""
import os
import sys, numpy as np
from PIL import Image
def blur(a, s):
    n0, n1 = a.shape[:2]; k0 = np.fft.fftfreq(n0)[:, None]; k1 = np.fft.fftfreq(n1)[None, :]
    g = np.exp(-2 * (np.pi * s) ** 2 * (k0 ** 2 + k1 ** 2))
    if a.ndim == 3: return np.stack([np.real(np.fft.ifft2(np.fft.fft2(a[..., c]) * g)) for c in range(a.shape[2])], -1)
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))
rng = np.random.default_rng(5); info = {}
for k in sys.argv[1:]:
    a = np.asarray(Image.open(f'{k}.jpg').convert('RGB')).astype(float) / 255
    m0 = (a.max(2) > 0.012).astype(float)
    if m0.mean() > 0.98: m = m0 * 0 + 1
    else: m = np.clip(blur(m0, 3) * 1.6 - 0.75, 0, 1)   # Rand (Terminator der Mosaike) wegnehmen
    frac = 1 - m.mean(); info[k] = round(float(frac), 3)
    if frac > 0.01:
        L = (a * m[..., None]).sum((0, 1)) / m.sum() * np.ones_like(a)
        for s in [160, 80, 40, 20, 10]:
            bm = blur(m, s); Ls = blur(a * m[..., None], s) / np.maximum(bm, 1e-4)[..., None]
            w = np.clip(bm / 0.3, 0, 1)[..., None]; L = L * (1 - w) + Ls * w
        # Oberflächendetail: fraktales Rauschen mit der Feinstruktur-Stärke des bekannten Teils
        hp = (a - blur(a, 3)).mean(2); sd = np.sqrt((hp ** 2 * m).sum() / m.sum())
        n0, n1 = m.shape; k0 = np.fft.fftfreq(n0)[:, None]; k1 = np.fft.fftfreq(n1)[None, :]; kk = np.hypot(k0, k1); kk[0, 0] = 1
        f = (rng.normal(size=(n0, n1)) + 1j * rng.normal(size=(n0, n1))) * kk ** -1.1; f[0, 0] = 0
        nz = np.real(np.fft.ifft2(f)); nz = (nz - blur(nz, 30)) ; nz /= nz.std()
        Hf = (sd * 1.1 * nz)[..., None]
        fill = L + Hf
        w = np.minimum(np.clip(blur(m, 3), 0, 1), m)[..., None]
        a = a * w + fill * (1 - w)
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'tex', f'{k}.jpg'), quality=88)
print(info)
