#!/usr/bin/env python3
"""Wikipedia-Artikel für die Röntgen-Galaxienhaufen (MCXC) in data/cosmos/clusters.json (Feld 'w').

Für jeden Haufen werden die Namen aus dem Katalog in Wikipedia-Titel übersetzt (A0085 → Abell 85, N0533 → NGC 533,
IC0115 → IC 115) und in der deutschen Wikipedia nachgeschlagen. Genommen wird der erste vorhandene Artikel, der keine
Begriffsklärung ist und eine englische Fassung hat: der Haufen selbst oder seine namensgebende Zentralgalaxie.
Ohne eigenen Artikel bleibt 'w' leer; die App verlinkt dann den Abell-Katalog bzw. den Artikel „Galaxienhaufen“.

Aufruf: python3 -I tools/cluster_wiki.py
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'billionSUNS-linkcheck/1.0 (static astronomy web app)'}


def candidates(name):
    out = []
    for part in [p.strip() for p in name.split(',')]:
        m = re.match(r'^A(\d{3,4})[A-Z]?$', part)
        if m: out.append(f'Abell {int(m.group(1))}'); continue
        m = re.match(r'^(?:NGC|N) ?0*(\d+)$', part)
        if m: out.append(f'NGC {int(m.group(1))}'); continue
        m = re.match(r'^IC ?0*(\d+)$', part)
        if m: out.append(f'IC {int(m.group(1))}'); continue
        m = re.match(r'^UGC ?0*(\d+)$', part)
        if m: out.append(f'UGC {int(m.group(1))}'); continue
        m = re.match(r'^AWM ?(\d+)$', part)
        if m: out.append(f'AWM {m.group(1)}'); continue
    return out


def query(titles):
    p = {'action': 'query', 'format': 'json', 'formatversion': '2', 'titles': '|'.join(titles), 'redirects': '1', 'prop': 'langlinks|pageprops',
         'lllang': 'en', 'lllimit': '500', 'ppprop': 'disambiguation'}
    for k in range(40):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request('https://de.wikipedia.org/w/api.php?' + urllib.parse.urlencode(p), headers=UA), timeout=60))
        except urllib.error.HTTPError as e:
            time.sleep(int(e.headers.get('retry-after') or 30) + 2)
        except Exception:
            time.sleep(10)
    raise RuntimeError('Wikipedia nicht erreichbar')


def main():
    fn = os.path.join(ROOT, 'data/cosmos/clusters.json'); d = json.load(open(fn))
    cand = {c['id']: candidates(c['n']) for c in d['cl']}
    titles = sorted({t for v in cand.values() for t in v}); ok = {}
    for i in range(0, len(titles), 50):
        ts = titles[i:i + 50]; j = query(ts)['query']
        norm = {n['from']: n['to'] for n in j.get('normalized', [])}; red = {n['from']: n['to'] for n in j.get('redirects', [])}
        pages = {p['title']: p for p in j['pages']}
        for t in ts:
            p = pages.get(red.get(norm.get(t, t), norm.get(t, t)), {})
            if not p.get('missing') and not p.get('invalid') and 'disambiguation' not in p.get('pageprops', {}) and p.get('langlinks'): ok[t] = p['title']
        time.sleep(3); print(i + len(ts), 'von', len(titles), file=sys.stderr)
    n = 0
    for c in d['cl']:
        w = next((ok[t] for t in cand[c['id']] if t in ok), None)
        if w: c['w'] = w; n += 1
        else: c.pop('w', None)
    json.dump(d, open(fn, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(n, 'von', len(d['cl']), 'Haufen mit eigenem Artikel bzw. Artikel der Zentralgalaxie')


if __name__ == '__main__':
    main()
