#!/usr/bin/env python3
"""Karten der Erde für js/earth.js (gemeinfrei, NASA):
  Tag     data/tex/earth.jpg        NASA Blue Marble Next Generation mit Relief und Meeresboden, als HiPS bei CDS:
                                    hips2fits?hips=CDS/P/Earth/BlueMarble&width=4096&height=2048&fov=360&projection=CAR&ra=180&dec=0&format=jpg
  Nacht   data/tex/earth_night.jpg  NASA Earth Observatory, Black Marble 2016 (Suomi NPP/VIIRS), 3 km:
                                    https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg
                                    Nur die Stadtlichter: das bläuliche Mondlicht der Vorlage wird abgezogen.
  Höhe    data/tex/earth_topo.jpg   R: Relief für die Beleuchtung (Höhe an Land), G: Wasser (Meer und Seen unter 0 m, ohne Eis),
                                    aus CDS/P/Earth/DEM/elevation (…&format=fits) und der Tageskarte.
Alle Karten beginnen links bei 0° Länge (wie die App), Norden oben.
Aufruf: python3 -I tools/earth_maps.py <bm_4096.jpg> <BlackMarble_2016_3km.jpg> <elev.fits>
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX = os.path.join(ROOT, 'data/tex')


def read_fits(fn):
    raw = open(fn, 'rb').read(); i = 0; cards = {}
    while True:
        c = raw[i:i + 80].decode('ascii'); i += 80
        if '=' in c[:10]: cards[c[:8].strip()] = c[10:].split('/')[0].strip()
        if c.startswith('END'): break
    hl = ((i + 2879) // 2880) * 2880; bp = int(cards['BITPIX']); n1, n2 = int(cards['NAXIS1']), int(cards['NAXIS2'])
    a = np.frombuffer(raw[hl:hl + n1 * n2 * abs(bp) // 8], {-32: '>f4', 16: '>i2', 32: '>i4', -64: '>f8'}[bp]).reshape(n2, n1).astype(np.float32)
    return (a * float(cards.get('BSCALE', 1)) + float(cards.get('BZERO', 0)))[::-1]      # FITS: erste Zeile unten


def main(day_fn, night_fn, elev_fn):
    day = Image.open(day_fn).convert('RGB'); W, H = day.size
    day.save(os.path.join(TEX, 'earth.jpg'), quality=90, optimize=True)
    d = np.asarray(day).astype(np.float32) / 255
    # Stadtlichter (Vorlage −180…180° → 0…360°)
    n = np.asarray(Image.open(night_fn).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    n = np.roll(n, W // 2, axis=1)
    lights = np.clip(((n[..., 0] + n[..., 1]) / 2 - 0.8 * n[..., 2] - 0.01) / 0.75, 0, 1) ** 0.9
    Image.fromarray((lights * 255).astype(np.uint8)).save(os.path.join(TEX, 'earth_night.jpg'), quality=88, optimize=True)
    # Relief und Wasser (halbe Auflösung genügt)
    el = np.nan_to_num(read_fits(elev_fn)); el[el < -20000] = 0
    el = np.asarray(Image.fromarray(el).resize((W // 2, H // 2), Image.BILINEAR))
    ds = np.asarray(Image.fromarray((d * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.BILINEAR)).astype(np.float32) / 255
    ice = ds.min(2) > 0.55
    water = ((el <= 0) & ~ice).astype(np.float32)
    relief = np.sqrt(np.clip(el, 0, 6500) / 6500)
    relief = np.asarray(Image.fromarray((relief * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255   # weiche Küstenkante
    topo = np.stack([relief, water, np.zeros_like(relief)], -1)
    Image.fromarray((topo * 255).astype(np.uint8)).save(os.path.join(TEX, 'earth_topo.jpg'), quality=90, optimize=True)
    for f in ('earth.jpg', 'earth_night.jpg', 'earth_topo.jpg'):
        print(f, os.path.getsize(os.path.join(TEX, f)), 'Bytes')


if __name__ == '__main__':
    main(*sys.argv[1:4])
