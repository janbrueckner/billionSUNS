#!/usr/bin/env python3
"""Baut data/tex/cmb.jpg aus der Planck-PR3-Karte der Hintergrundstrahlung (CDS HiPS CDS/P/PLANCK/R3/CMB,
ESA and the Planck Collaboration, Planck 2018 results I, A&A 641, A1).

FITS holen (galaktisch, CAR, 2048×1024, Mitte = galaktisches Zentrum):
  https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS/P/PLANCK/R3/CMB&width=2048&height=1024
      &projection=CAR&coordsys=galactic&fov=360&ra=266.404996&dec=-28.936172&format=fits
Aufruf: python3 -I tools/cosmos_cmb.py <cmb.fits> data/tex/cmb.jpg

Ausgabe: Graustufen, linear in der Temperaturabweichung, 128 = 0 µK, 0 / 255 = −/+ SCALE µK (darüber gekappt:
nur Reste in der Milchstraßenebene und Punktquellen). Die Farben legt der Shader in js/cosmos.js fest.
Spalte 0 = l = +180°, l nimmt nach rechts ab; oberste Zeile = b = +90°.
Glättung σ = 0,25° auf der Kugel: in Breite fest, in Länge je Zeile mit 1/cos b verbreitert (gleicher Winkel
überall, auch nahe den Polen).
"""
import sys
import numpy as np
from astropy.io import fits
from scipy.ndimage import gaussian_filter1d
from PIL import Image

SCALE = 450.0   # µK
SIGMA = 0.25    # Grad


def main(src, dst):
    h = fits.open(src)[0]
    d = np.nan_to_num(h.data.astype(float)) * 1e6
    assert h.header['CDELT1'] < 0 and h.header['CTYPE1'].startswith('GLON')
    px = abs(h.header['CDELT2'])
    ny = d.shape[0]
    d = gaussian_filter1d(d, SIGMA / px, axis=0, mode='nearest')
    b = (np.arange(ny) + 0.5 - ny / 2) * px
    for j in range(ny):
        s = SIGMA / px / max(np.cos(np.radians(b[j])), 1e-3)
        if s > d.shape[1] / 4:
            d[j] = d[j].mean()
        else:
            d[j] = gaussian_filter1d(d[j], s, mode='wrap')
    t = np.clip(d / SCALE, -1, 1)
    img = np.flipud(np.round(127.5 + 127.5 * t)).astype(np.uint8)      # FITS-Zeile 0 = b = −90°
    Image.fromarray(img, 'L').save(dst, quality=90, optimize=True)
    print(dst, img.shape, f'σ = {np.std(d):.0f} µK, gekappt {np.mean(np.abs(d) > SCALE) * 100:.2f} %')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
