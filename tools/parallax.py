#!/usr/bin/env python3
"""Ebenen für die räumliche Darstellung der Teleskopbilder (Reise und Sendung, js/deepimage.js).

Zerlegt jedes Bild in data/photos/<name>.jpg in
  <name>-bg.jpg   Nebel und Galaxien ohne Sterne
  <name>-st.jpg   nur die Sterne, auf Schwarz (Original = bg + st, Addition)
  <name>-d.jpg    Tiefenkarte, klein und weich: hell = nah (helle Gaswolken treten nach vorn)
Beim langsamen Kameraflug liegen die Sterne vor dem Nebel und verschieben sich stärker: das Bild wirkt räumlich.
Ruht die Kamera, sieht man genau das Originalbild.

Sterne erkennt das Werkzeug als kleine, runde Lichtpunkte (heller als ihr Ring im Abstand von einigen Bildpunkten);
feine Gasfäden bleiben im Nebel. Benötigt nur numpy und Pillow.
Aufruf: python3 tools/parallax.py [name …]   (ohne Angabe: alle Bilder in data/photos)
"""
import glob, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None
DIR = os.path.join(os.path.dirname(__file__), '..', 'data', 'photos')


def box(a, w, axis):
    """gleitender Mittelwert der Breite w (ungerade) entlang einer Achse, Ränder gespiegelt"""
    h = w // 2
    p = [(0, 0)] * a.ndim; p[axis] = (h + 1, h)
    c = np.cumsum(np.pad(a, p, mode='reflect'), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    return ((np.take(c, range(w, w + n), axis=axis) - np.take(c, range(0, n), axis=axis)) / w).astype(np.float32)


def blur(a, r):
    """Näherung einer Gauß-Weichzeichnung (Radius r ≈ Standardabweichung): dreimal gleitender Mittelwert je Achse."""
    if r < 0.5: return a
    w = max(1, int(np.sqrt(4 * r * r + 1)) | 1)
    for _ in range(3):
        a = box(box(a, w, 0), w, 1)
    return a


def shifted_max(a, r):
    """Maximum über die Nachbarschaft (2r+1)² – für die Suche nach lokalen Maxima."""
    im = Image.fromarray(a.astype(np.float32), 'F')
    return np.asarray(im.filter(ImageFilter.MaxFilter(2 * r + 1)), dtype=np.float32)


def ring_low(a, r):
    """zweitkleinster von 8 Werten auf einem Ring vom Radius r: Beugungsstrahlen treffen höchstens 4 davon"""
    d = int(round(r * 0.7071))
    st = np.stack([np.roll(np.roll(a, dy, 0), dx, 1) for dy, dx in [(-r, 0), (r, 0), (0, -r), (0, r), (-d, -d), (-d, d), (d, -d), (d, d)]])
    st.sort(axis=0)
    return st[1]


def split(path):
    name = os.path.splitext(os.path.basename(path))[0]
    im = Image.open(path).convert('RGB')
    W, H = im.size
    img = np.asarray(im, dtype=np.float32) / 255.0
    L = img @ np.float32([0.299, 0.587, 0.114])
    s = max(1.0, max(W, H) / 3840)                      # Maßstab: Bildpunkte bei 3840 Breite
    # Nebel ohne Sterne grob schätzen: Minimum, dann Maximum (öffnet kleine helle Punkte weg), dann weich
    # auf einem Viertel der Auflösung, mit einem Fenster größer als die größten Sternscheibchen samt Halo
    q4 = Image.fromarray(np.uint8(np.clip(L * 255, 0, 255))).resize((max(1, W // 4), max(1, H // 4)), Image.BOX)
    k = int(round(10 * s)) * 2 + 1
    base = q4.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.GaussianBlur(2 * s)).resize((W, H), Image.BILINEAR)
    base = np.asarray(base, dtype=np.float32) / 255
    res = np.clip(L - base, 0, None)
    # Rauschen des Rests
    noise = 1.4826 * np.median(np.abs(res - np.median(res))) + 1e-4
    thr = min(0.12, max(6 * noise, 0.03))           # dichte Sternfelder täuschen sonst starkes Rauschen vor
    # Sterne: lokales Maximum, deutlich über dem Rauschen, und rund (Ring im Abstand 4 s deutlich dunkler)
    peak = (res >= shifted_max(res, int(2 * s) + 1)) & (res > thr)
    # nur Sterne, die sich klar von ihrer Umgebung abheben: in Spiralarmen und Sternhaufen gehören die
    # Lichtpunkte zur Galaxie selbst und bleiben im Hintergrund
    peak &= res > 1.1 * base + thr
    # rund: der Ring um den Stern ist deutlich dunkler. Der kleinste solche Ring gibt die Größe des Sternscheibchens
    # samt Halo; ohne dunklen Ring (Gasfäden, Kanten) ist es kein Stern
    rad = np.zeros(res.shape, np.float32)
    for rr in [3, 5, 8, 12, 18, 26, 36]:
        r = int(round(rr * s))
        sel = peak & (rad == 0)
        if not sel.any(): break
        rad[sel & (ring_low(res, r) < 0.4 * res)] = r
    ys, xs = np.nonzero(peak & (rad > 0))
    rs = rad[ys, xs]
    # Maske: Kreis je Stern (Beugungsstrahlen bleiben weitgehend im Hintergrund)
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
    for y, x, r in zip(ys, xs, rs):
        r = r * (2.8 if r >= 36 * s else 1.2) + s          # sehr helle Sterne: großer Halo
        d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    # Beugungsstrahlen heller Sterne (Hubble: vier, über Kreuz) mit in die Sternebene nehmen, sonst bleiben sie als
    # Geisterbild im Nebel zurück, wenn sich der Stern verschiebt. Richtung aus den hellsten Sternen schätzen.
    big = [(y, x, r) for y, x, r in zip(ys, xs, rs) if r >= 12 * s]
    big.sort(key=lambda t: -t[2])
    if len(big) >= 3:
        angs = np.radians(np.arange(0, 180, 3)); prof = np.zeros(len(angs))
        for y, x, r in big[:40]:
            for i, a in enumerate(angs):
                for sgn in (1, -1):
                    for f in np.linspace(1.6, 4.0, 7):
                        yy, xx = int(y + sgn * np.sin(a) * f * r), int(x + sgn * np.cos(a) * f * r)
                        if 0 <= yy < H and 0 <= xx < W: prof[i] += res[yy, xx]
        n = len(angs); both = prof + np.roll(prof, -n // 2)
        i = int(np.argmax(both))
        if both[i] > 1.6 * np.median(both):
            for y, x, r in big:
                L = min(420 * s, r * 7); w = max(2 * s, r * 0.28)
                for a in (angs[i], angs[i] + np.pi / 2):
                    dx, dy = np.cos(a) * L, np.sin(a) * L
                    d.line([x - dx, y - dy, x + dx, y + dy], fill=255, width=int(round(w)))
            print(f'  Beugungsstrahlen bei {np.degrees(angs[i]):.0f}° und {np.degrees(angs[i]) + 90:.0f}°, {len(big)} helle Sterne')
    m = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.2 * s)), dtype=np.float32) / 255
    # Hintergrund unter den Sternen: normierte Weichzeichnung aus der Umgebung (füllt die Löcher)
    keep = 1 - m
    # von fein nach grob: große Löcher (helle Sterne) füllt die gröbere Stufe
    fill = np.zeros_like(img); got = np.zeros(m.shape, np.float32)
    for r in [5 * s, 14 * s, 36 * s, 90 * s]:
        num = blur(img * keep[..., None], r); den = blur(keep, r)
        w = np.clip(den / 0.25, 0, 1) * (1 - got)
        fill += num / np.maximum(den, 1e-4)[..., None] * w[..., None]; got += w
    fill += blur(img, 90 * s) * (1 - got)[..., None]
    fill = np.minimum(fill, img)                          # nie heller als das Original
    bg = img * keep[..., None] + fill * m[..., None]
    st = np.clip(img - bg, 0, 1)
    bg = img - st                                         # exakt: bg + st = Original
    # Tiefenkarte aus der Helligkeit des Nebels, stark geglättet
    small = Image.fromarray(np.uint8(np.clip(bg * 255, 0, 255))).resize((512, max(1, round(512 * H / W))), Image.LANCZOS)
    dl = np.asarray(small.convert('L'), dtype=np.float32) / 255
    dl = blur(dl, 10)
    lo, hi = np.percentile(dl, 3), np.percentile(dl, 99.5)
    dl = np.clip((dl - lo) / (hi - lo + 1e-6), 0, 1) ** 0.8
    q = dict(quality=88, optimize=True, progressive=True)
    Image.fromarray(np.uint8(np.clip(bg * 255 + 0.5, 0, 255))).save(os.path.join(DIR, name + '-bg.jpg'), 'JPEG', **q)
    Image.fromarray(np.uint8(np.clip(st * 255 + 0.5, 0, 255))).save(os.path.join(DIR, name + '-st.jpg'), 'JPEG', quality=90, optimize=True)
    Image.fromarray(np.uint8(dl * 255)).save(os.path.join(DIR, name + '-d.jpg'), 'JPEG', quality=90)
    print(f'{name}: {W}×{H}, {len(ys)} Sterne, Anteil Sternlicht {st.sum() / max(img.sum(), 1e-6) * 100:.1f} %')


if __name__ == '__main__':
    names = sys.argv[1:]
    files = [os.path.join(DIR, n + '.jpg') for n in names] if names else \
        [f for f in sorted(glob.glob(os.path.join(DIR, '*.jpg'))) if not f.endswith(('-bg.jpg', '-st.jpg', '-d.jpg'))]
    for f in files: split(f)
