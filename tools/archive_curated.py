#!/usr/bin/env python3
"""Ausgewählte Archivaufnahmen für Objekte, die die NASA-Bildersuche (images-api) nicht oder falsch findet.

Quelle: NASA Science (science.nasa.gov), Bilder auf assets.science.nasa.gov:
- Hubble-Messier-Katalog: je Messier-Objekt das Hubble-Hauptbild der Seite (og:image) mit seiner Bildnennung
- Einzelseiten (z. B. Sirius A/B von Hubble und Chandra)
Bilder der NASA sind nach den NASA-Richtlinien frei nutzbar; Bilder von ESA/Hubble stehen unter CC BY 4.0 – die
Bildnennung wird deshalb mitgespeichert und in der App gezeigt. Aufnahmen Dritter (Amateurfotos, Sternkarten) werden
nicht übernommen. Ergebnis: data/archive.json
"""
import json, re, sys, time, html, urllib.request, datetime

UA = 'billionSUNS/1.0 (static astronomy web app)'
CAT = 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/'
EXTRA = [   # (Schlüssel in der App, Seite, Teleskop)
    ('star:Sirius', 'https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/', 'Hubble'),
    ('star:Sirius', 'https://science.nasa.gov/image-article/apod-2000-october-06-x-rays-from-sirius-b/', 'Chandra'),
]
# Bildnennungen, die auf Aufnahmen oder Bearbeitungen Dritter hinweisen (Amateurfotos, Bodenaufnahmen, Sternkarten): nicht übernehmen
THIRD = re.compile(r'Stellarium|used with permission|courtesy of (?!NASA)|Amateur|Hartnett|Gendler|GaBany|De Martin|Sloan|\bDSS\b|Digitized Sky', re.I)

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        if r.status != 200: sys.exit(f'HTTP {r.status} {url}')
        return r.read().decode('utf-8', 'replace')

def text(s):
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s)).replace('\xa0', ' ')).strip()
    t = re.sub(r'\s+([,;:.)])', r'\1', t); t = re.sub(r'\(\s+', '(', t)
    return re.sub(r'^(Image )?[Cc]redits?:\s*', '', t)

def page(url):
    """Bilder der Seite mit ihrer Bildnennung: [(Bild-URL, Nennung, Bildunterschrift)], dazu der Seitentitel."""
    h = get(url)
    tt = re.search(r'<meta property="og:title" content="([^"]+)"', h)
    title = html.unescape(tt.group(1)).replace(' - NASA Science', '').strip() if tt else ''
    body, out = h[h.find('<body'):], []
    # Inhaltsbilder: auf jedes Bild folgt (vor dem nächsten Bild) seine Nennung
    for m in re.finditer(r'<img[^>]+src="([^"]+)"', body):
        j = m.end(); k = body.find('<img', j); seg = body[j:k if k > 0 else j + 8000]
        c = re.search(r'class="hds-credits[^"]*"[^>]*>(.*?)</div>', seg, re.S)
        if not c: continue
        cap = re.search(r'class="hds-caption-text[^"]*"[^>]*>(.*?)</div>', seg, re.S)
        out.append((html.unescape(m.group(1)).split('?')[0], text(c.group(1)), text(cap.group(1)) if cap else ''))
    if not out:   # Bildseiten: Hauptbild (og:image) mit der Nennung aus der Tabelle
        og = re.search(r'<meta property="og:image" content="([^"]+)"', h)
        m = re.search(r'>\s*Credit\s*</th>\s*<td[^>]*>(.*?)</td>', h, re.S) or re.search(r'>\s*Credit\s*</span>\s*</div>\s*<div[^>]*>(.*?)</div>', h, re.S)
        if og and m: out.append((html.unescape(og.group(1)).split('?')[0], text(m.group(1)), ''))
    seen, res = set(), []
    for src, cr, cap in out:
        if src in seen: continue
        seen.add(src); res.append({'img': src, 'credit': cr, 'caption': cap})
    return title, res

def telescope(cr, cap, default):
    t = cr + ' ' + cap
    if re.search(r'\bCXC\b|Chandra', t): return 'Chandra'
    if re.search(r'JWST|\bWebb\b', t): return 'Webb'
    if re.search(r'Spitzer', t): return 'Spitzer'
    return default

def main():
    out = {}
    idx = get(CAT)
    pages = sorted(set(re.findall(r'href="(' + re.escape(CAT) + r'messier-(\d+)/?)"', idx)), key=lambda x: int(x[1]))
    todo = [(f'M{int(n)}', u, 'Hubble') for u, n in pages] + EXTRA
    for key, url, tel in todo:
        time.sleep(1.0)
        try: title, imgs = page(url)
        except Exception as e: print('Fehler', key, e); continue
        n = 0
        for p in imgs:
            ok_host = p['img'].startswith('https://assets.science.nasa.gov/') or p['img'].startswith('https://science.nasa.gov/wp-content/uploads/')
            if not ok_host or not p['credit'] or THIRD.search(p['credit']) or re.search(r'\.(gif|svg)$', p['img'], re.I) or not re.search(r'NASA|ESA', p['credit']):
                print('  übersprungen', key, p['credit'][:80], p['img'][-40:]); continue
            if 'assets.science.nasa.gov' in p['img']:
                base = p['img'].replace('/content/dam/science/', '/dynamicimage/assets/science/'); th, lg = base + '?w=480&h=480&fit=clip', base + '?w=2048&h=2048&fit=clip'
            else: th, lg = p['img'] + '?w=480', p['img'] + '?w=2048'   # Bildserver von WordPress (verkleinert auf Anfrage)
            t = title if n == 0 or not p['caption'] else (p['caption'][:90].rsplit(' ', 1)[0] + ' …' if len(p['caption']) > 90 else p['caption'])
            out.setdefault(key, []).append({'thumb': th, 'large': lg, 'title': t, 'credit': p['credit'], 'link': url, 'tel': telescope(p['credit'], p['caption'], tel)})
            n += 1
            print(key, out[key][-1]['tel'], t[:50], '|', p['credit'][:70])
            if n >= 3: break
    json.dump({'src': 'NASA Science (science.nasa.gov): Hubble-Messier-Katalog und Bildseiten', 'fetched': datetime.date.today().isoformat(), 'items': out},
              open('data/archive.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'Objekte')

if __name__ == '__main__': main()
