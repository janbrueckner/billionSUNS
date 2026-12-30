#!/usr/bin/env python3
"""Baut data/tex/cmb.jpg aus der Planck-PR3-Karte der Hintergrundstrahlung (CDS HiPS CDS/P/PLANCK/R3/CMB).

FITS holen (galaktisch, CAR, 2048×1024, Mitte = galaktisches Zentrum):
  https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS/P/PLANCK/R3/CMB&width=2048&height=1024
      &projection=CAR&coordsys=galactic&fov=360&ra=266.404996&dec=-28.936172&format=fits
Aufruf: python3 -I tools/cosmos_cmb.py <cmb.fits> data/tex/cmb.jpg

Farbskala im App-Schema (dunkel in der Mitte, divergierend): kälter = Türkis, wärmer = Bernstein, ±300 µK.
Spalte 0 = l = +180°, l nimmt nach rechts ab; oberste Zeile = b = +90°. Glättung σ = 0,5°.
"""
import sys
import numpy as np
from astropy.io import fits
from scipy.ndimage import gaussian_filter
from PIL import Image

# Stützstellen: −300 µK … 0 … +300 µK
STOPS = [(-1.0, '#d2f8fc'), (-0.6, '#46d6e6'), (0.0, '#14262e'), (0.6, '#ffb547'), (1.0, '#fff2d6')]


def hex2rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def main(src, dst):
    h = fits.open(src)[0]
    d = np.nan_to_num(h.data.astype(float))
    assert h.header['CDELT1'] < 0 and h.header['CTYPE1'].startswith('GLON')
    px = abs(h.header['CDELT2'])
    d = gaussian_filter(d, 0.5 / px, mode=('nearest', 'wrap'))
    t = np.clip(d * 1e6 / 300.0, -1, 1)
    xs = np.array([s[0] for s in STOPS]); cs = np.array([hex2rgb(s[1]) for s in STOPS])
    rgb = np.stack([np.interp(t, xs, cs[:, k]) for k in range(3)], -1)
    img = np.flipud(rgb).clip(0, 255).astype(np.uint8)      # FITS-Zeile 0 = b = −90°
    Image.fromarray(img).save(dst, quality=88, optimize=True)
    print(dst, img.shape, f'σ = {np.std(d) * 1e6:.0f} µK')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
