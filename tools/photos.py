#!/usr/bin/env python3
"""Teleskopbilder für Reise und Sendung (data/photos) aus den Originaldateien des NASA-Bildarchivs.

Lädt je Bild die Originaldatei (~orig) von images.nasa.gov, wandelt nach sRGB und verkleinert nur so weit,
dass das Bild höchstens das Doppelte von 1920 × 1080 abdeckt (genug Reserve für langsames Hineinzoomen).
Aufgenommen werden nur Bilder, die 1920 × 1080 mindestens 1,5-fach abdecken.
Danach: python3 tools/parallax.py (Ebenen für die räumliche Darstellung).
Aufruf: python3 tools/photos.py
"""
import io, os, urllib.request
from PIL import Image, ImageCms

Image.MAX_IMAGE_PIXELS = None
IDS = ['GSFC_20171208_Archive_e000842', 'GSFC_20171208_Archive_e002076', 'GSFC_20171208_Archive_e001955', 'PIA14415',
       'GSFC_20171208_Archive_e002039', 'GSFC_20171208_Archive_e002154', 'PIA25433', 'GSFC_20171208_Archive_e000117',
       'PIA15226', 'PIA03606', 'GSFC_20171208_Archive_e000158', 'GSFC_20171208_Archive_e000097',
       'GSFC_20171208_Archive_e001033', 'PIA01322', 'GSFC_20171208_Archive_e002063', 'PIA13448', 'PIA18905']
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'photos')

for nid in IDS:
    raw = urllib.request.urlopen(f'https://images-assets.nasa.gov/image/{nid}/{nid}~orig.jpg', timeout=120).read()
    im = Image.open(io.BytesIO(raw))
    icc = im.info.get('icc_profile')
    im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'), outputMode='RGB') if icc else im.convert('RGB')
    w, h = im.size
    r = min(w / 1920, h / 1080)
    if r < 1.5:
        print('zu klein, ausgelassen:', nid, im.size); continue
    k = min(1, 2.0 / r)
    if k < 1: im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
    name = nid.replace('GSFC_20171208_Archive_', 'hst-').lower()
    im.save(os.path.join(OUT, name + '.jpg'), 'JPEG', quality=87, optimize=True, progressive=True)
    print(name, im.size)
