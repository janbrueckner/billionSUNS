#!/usr/bin/env python3
"""Wikipedia-Zuordnung für alle Objekte der App → data/wikimap.json.

Die App nennt Artikel mit deutschen Titeln. Nicht jeder davon ist ein Artikel: manche fehlen, manche sind
Begriffsklärungen (Vega, Capella …), manche haben keine englische Fassung. Dieses Werkzeug prüft jeden Titel in der
deutschen und der englischen Wikipedia und sucht für Problemfälle den besten Artikel:
  Sterne: „Name (Stern)“, Bayer-/Flamsteed-Name lateinisch (Alpha Lyrae), englischer Name, HIP-Nummer;
  Galaxien, Kugelsternhaufen, Exoplaneten-Sterne: Katalognamen in Wikipedia-Schreibweise (NGC4631 → NGC 4631,
  ESO 273-014 → ESO 273-14, GJ 887 → Gliese 887); Galaxienhaufen: Abell-Nummer, sonst die namensgebende Zentralgalaxie;
  Messier-Objekte: „Messier 7“.
Ausgabe: {"t": {Titel der App: [deutsch, englisch]}} nur für Titel, die die App nicht direkt (deutscher Artikel und
dessen Sprachverknüpfung) auflösen kann. „en:Titel“ im deutschen Feld heißt: nur die englische Wikipedia hat einen
eigenen Artikel. Gibt es nirgends einen, steht mit „~“ der allgemeine Artikel da (~Zwerggalaxie, ~Galaxienhaufen …).

Eingabe: die Ausgabe von window.wikiAudit() der App (mit ?debug), auf Deutsch und Englisch, als JSON-Dateien.
Aufruf: python3 -I tools/wiki_map.py audit_de.json audit_en.json [--cache datei.json]   (Zwischenspeicher; daneben datei.json.review.tsv
zum Durchsehen aller umgeleiteten Titel)
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'billionSUNS-linkcheck/1.0 (static astronomy web app)'}
GEN = dict(x.split(':') for x in (
    'And:Andromedae Ant:Antliae Aps:Apodis Aqr:Aquarii Aql:Aquilae Ara:Arae Ari:Arietis Aur:Aurigae Boo:Bootis Cae:Caeli '
    'Cam:Camelopardalis Cnc:Cancri CVn:Canum_Venaticorum CMa:Canis_Majoris CMi:Canis_Minoris Cap:Capricorni Car:Carinae '
    'Cas:Cassiopeiae Cen:Centauri Cep:Cephei Cet:Ceti Cha:Chamaeleontis Cir:Circini Col:Columbae Com:Comae_Berenices '
    'CrA:Coronae_Australis CrB:Coronae_Borealis Crv:Corvi Crt:Crateris Cru:Crucis Cyg:Cygni Del:Delphini Dor:Doradus '
    'Dra:Draconis Equ:Equulei Eri:Eridani For:Fornacis Gem:Geminorum Gru:Gruis Her:Herculis Hor:Horologii Hya:Hydrae '
    'Hyi:Hydri Ind:Indi Lac:Lacertae Leo:Leonis LMi:Leonis_Minoris Lep:Leporis Lib:Librae Lup:Lupi Lyn:Lyncis Lyr:Lyrae '
    'Men:Mensae Mic:Microscopii Mon:Monocerotis Mus:Muscae Nor:Normae Oct:Octantis Oph:Ophiuchi Ori:Orionis Pav:Pavonis '
    'Peg:Pegasi Per:Persei Phe:Phoenicis Pic:Pictoris Psc:Piscium PsA:Piscis_Austrini Pup:Puppis Pyx:Pyxidis Ret:Reticuli '
    'Sge:Sagittae Sgr:Sagittarii Sco:Scorpii Scl:Sculptoris Sct:Scuti Ser:Serpentis Sex:Sextantis Tau:Tauri Tel:Telescopii '
    'Tri:Trianguli TrA:Trianguli_Australis Tuc:Tucanae UMa:Ursae_Majoris UMi:Ursae_Minoris Vel:Velorum Vir:Virginis '
    'Vol:Volantis Vul:Vulpeculae').split())
GEN = {k: v.replace('_', ' ') for k, v in GEN.items()}
GREEK_DE = dict(zip('αβγδεζηθικλμνξοπρστυφχψω', 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda My Ny Xi Omikron Pi Rho Sigma Tau Ypsilon Phi Chi Psi Omega'.split()))
GREEK_EN = dict(zip('αβγδεζηθικλμνξοπρστυφχψω', 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho Sigma Tau Upsilon Phi Chi Psi Omega'.split()))
SUP = str.maketrans('¹²³⁴⁵⁶⁷⁸⁹⁰', '1234567890')


def norm(t):
    return re.sub(r'\s+', ' ', t.replace('\u2005', ' ').replace('\u00a0', ' ')).strip()


def bayer(b, greek):
    """'α1 Cen' → ['Alpha Centauri', 'Alpha1 Centauri'], '61 Cyg' → ['61 Cygni']"""
    if not b: return []
    m = re.match(r'^([α-ω])\s*([0-9¹²³⁴⁵⁶⁷⁸⁹]*)\s+([A-Za-z]{3})$', b.translate(SUP))
    if m and m.group(3) in GEN:
        g, n, c = greek[m.group(1)], m.group(2), GEN[m.group(3)]
        return [f'{g} {c}', f'{g}{n} {c}', f'{g}-{n} {c}'] if n else [f'{g} {c}']
    m = re.match(r'^(\d+)\s+([A-Za-z]{3})$', b)
    return [f'{m.group(1)} {GEN[m.group(2)]}'] if m and m.group(2) in GEN else []


def desig(s):
    """Katalognamen in der Schreibweise der Wikipedia"""
    s = norm(s); out = []
    m = re.match(r'^(NGC|IC|UGC|UGCA|PGC|DDO|Mrk|KUG|VV|Arp|Holmberg|Ho|AM|BH|ESO|Pal|Terzan|Ton|Djorg|Djorgovski|FSR|Lynga|Liller|HP)[ _]*([0-9]+)(?:[-–]0*([0-9]+))?([A-Za-z]?)$', s, re.I)
    if m:
        cat = {'ngc': 'NGC', 'ic': 'IC', 'ugc': 'UGC', 'ugca': 'UGCA', 'pgc': 'PGC', 'ddo': 'DDO', 'mrk': 'Markarian', 'eso': 'ESO', 'pal': 'Palomar',
               'djorg': 'Djorgovski', 'ho': 'Holmberg'}.get(m.group(1).lower(), m.group(1))
        a = int(m.group(2)); b = m.group(3); x = m.group(4) or ''
        out.append(f'{cat} {a}-{int(b)}{x}' if b else f'{cat} {a}{x}')
        if b: out.append(f'{cat} {m.group(2)}-{b.zfill(3)}{x}')
        if cat == 'Markarian': out.append(f'Mrk {a}')
    m = re.match(r'^(?:GJ|Gl|Gliese)\s*([0-9.]+)\s*([A-C])?$', s)
    if m: out += [f'Gliese {m.group(1)}', f'Gliese {m.group(1)} {m.group(2)}' if m.group(2) else None, f'GJ {m.group(1)}']
    return [x for x in out if x]


def key_desig(k):
    """LVDB-Schlüssel 'ngc_4631', 'eso_273-014' → Katalogname"""
    m = re.match(r'^([a-z]+)_([0-9]+(?:-[0-9]+)?[a-z]?)$', k or '')
    return desig(f'{m.group(1)} {m.group(2)}') if m else []


def cluster_names(n):
    out = []
    for part in [p.strip() for p in (n or '').split(',')]:
        m = re.match(r'^A(\d{3,4})[A-Z]?$', part)
        if m: out.append(f'Abell {int(m.group(1))}'); continue
        m = re.match(r'^(?:NGC|N) ?0*(\d+)$', part)
        if m: out.append(f'NGC {int(m.group(1))}'); continue
        out += desig(part)
    return out


def general(kind, name, hint):
    if kind == 'star': return 'Stern', 'Star'
    if kind == 'con': return 'Sternbild', 'Constellation'
    if kind == 'probe': return 'Raumsonde', 'Space probe'
    if kind == 'gc': return 'Kugelsternhaufen', 'Globular cluster'
    if kind == 'cluster': return ('Abell-Katalog', 'Abell catalogue') if re.match(r'^Abell \d', name) else ('Galaxienhaufen', 'Galaxy cluster')
    if kind in ('exo', 'exoall'): return 'Exoplanet', 'Exoplanet'
    if kind == 'gal':
        mv, t = (hint or {}).get('mv'), (hint or {}).get('t') or ''
        return ('Galaxie', 'Galaxy') if (mv is not None and mv < -18.5) or re.match(r'^S|^E[0-9]|^cD', t) else ('Zwerggalaxie', 'Dwarf galaxy')
    if kind == 'moon': return 'Natürlicher Satellit', 'Natural satellite'
    if kind == 'dso': return 'Deep-Sky-Objekt', 'Deep-sky object'
    if kind in ('group', 'region'): return 'Galaxiengruppe', 'Galaxy group'
    return 'Astronomisches Objekt', 'Astronomical object'


def candidates(kind, names, title, hint):
    t = norm(title); de = [t]; en = []; name = names[0]; enn = names[-1]
    hint = hint or {}
    word = t in CON_LAT   # Zwerggalaxien und Haufen wie „Cetus“, „Pyxis“ heißen wie ihr Sternbild
    if kind == 'star':
        # Bayer-/Flamsteed-Namen zuerst: die leiten sicher auf den Stern um (der Eigenname kann ein Schiff, ein Mythos … sein)
        e = hint.get('e') or t
        de = bayer(hint.get('b'), GREEK_DE) + [t, f'{t} (Stern)'] + ([f'HIP {hint["h"]}'] if hint.get('h') else [])
        en += bayer(hint.get('b'), GREEK_EN) + [f'{e} (star)', e] + ([f'HIP {hint["h"]}'] if hint.get('h') else [])
    elif kind == 'con':
        en += [f'{enn} (constellation)', enn]   # deutsch sonst über die Sprachverknüpfung des englischen Artikels
    elif kind == 'probe':
        de.append(re.sub(r' \(.*\)$', '', t)); en += [f'{enn} (spacecraft)', f'{enn} (space probe)', enn] if ' ' not in enn else [enn]
    elif kind == 'dso':
        m = re.match(r'^M(\d+)$', hint.get('id') or '')
        if m: de.append(f'Messier {m.group(1)}'); en.append(f'Messier {m.group(1)}')
    elif kind == 'cluster':
        c = cluster_names(hint.get('n')) + desig(t)
        if t.startswith('RXC '): c.append(t)
        de += c; en += c
    elif kind in ('gal', 'gc', 'exo'):
        c = desig(t) + key_desig(hint.get('id')) + desig(name)
        if kind == 'exo':
            m = re.match(r'^(.+?)\s+[A-C]$', t)
            if m: c += [m.group(1)] + desig(m.group(1))
        if word:
            # nie das gleichnamige Sternbild: nur ausdrückliche Formen
            de = ([f'{t}-Zwerggalaxie', f'{t} (Zwerggalaxie)', f'{t} (Galaxie)'] if kind == 'gal' else [f'{t} (Kugelsternhaufen)', f'{t} (Sternhaufen)']) + c
            en = ([f'{t} Dwarf', f'{t} Dwarf Galaxy', f'{t} Dwarf Spheroidal Galaxy', f'{t} Dwarf Irregular Galaxy', f'{t} (dwarf galaxy)', f'{t} (galaxy)']
                  if kind == 'gal' else [f'{t} (globular cluster)', f'{t} Globular Cluster', f'{t} globular cluster', f'{t} (star cluster)']) + c
        else:
            de += c; en += [t] + c + ([enn] if enn != t else [])
            if kind == 'gc' and not re.match(r'^(NGC|IC|Messier) ', t): en += [f'{t} (globular cluster)']
    else:
        en += [name]
    seen = set()
    uniq = lambda xs: [x for x in xs if x and '|' not in x and not (x in seen or seen.add(x))]
    d = uniq(de); seen.clear(); return d, uniq(en)


CACHE = {}


def check(lang, titles):
    """Titel → (Endtitel, Begriffsklärung, englische Sprachverknüpfung) oder None"""
    todo = sorted({t for t in titles if (lang, t) not in CACHE})
    for i in range(0, len(todo), 50):
        ts = todo[i:i + 50]
        p = {'action': 'query', 'format': 'json', 'formatversion': '2', 'titles': '|'.join(ts), 'redirects': '1', 'prop': 'pageprops',
             'ppprop': 'disambiguation'}
        if lang == 'de': p.update(prop='pageprops|langlinks', lllang='en', lllimit='max')
        for k in range(60):
            try:
                j = json.load(urllib.request.urlopen(urllib.request.Request(f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(p), headers=UA), timeout=60))
                break
            except urllib.error.HTTPError as e:
                time.sleep(int(e.headers.get('retry-after') or 20) + 2)
            except Exception:
                time.sleep(8)
        else:
            raise RuntimeError('Wikipedia nicht erreichbar')
        q = j['query']; nm = {n['from']: n['to'] for n in q.get('normalized', [])}; rd = {n['from']: n['to'] for n in q.get('redirects', [])}
        pages = {pg['title']: pg for pg in q.get('pages', [])}
        for t in ts:
            a = nm.get(t, t); a = rd.get(a, a); pg = pages.get(a)
            CACHE[(lang, t)] = None if not pg or pg.get('missing') or pg.get('invalid') else \
                (pg['title'], 'disambiguation' in pg.get('pageprops', {}), (pg.get('langlinks') or [{}])[0].get('title'))
        print(lang, i + len(ts), 'von', len(todo), file=sys.stderr)
        time.sleep(1.5)


def check_ll(titles):
    """englischer Titel → Titel der deutschen Sprachverknüpfung (oder None)"""
    todo = sorted({t for t in titles if t and ('enll', t) not in CACHE})
    for i in range(0, len(todo), 50):
        ts = todo[i:i + 50]
        p = {'action': 'query', 'format': 'json', 'formatversion': '2', 'titles': '|'.join(ts), 'prop': 'langlinks', 'lllang': 'de', 'lllimit': 'max'}
        for k in range(60):
            try:
                j = json.load(urllib.request.urlopen(urllib.request.Request('https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode(p), headers=UA), timeout=60)); break
            except urllib.error.HTTPError as e: time.sleep(int(e.headers.get('retry-after') or 20) + 2)
            except Exception: time.sleep(8)
        else: raise RuntimeError('Wikipedia nicht erreichbar')
        q = j['query']; nm = {n['from']: n['to'] for n in q.get('normalized', [])}; pages = {pg['title']: pg for pg in q.get('pages', [])}
        for t in ts:
            pg = pages.get(nm.get(t, t)) or {}
            CACHE[('enll', t)] = ((pg.get('langlinks') or [{}])[0].get('title'), False, None) if pg.get('langlinks') else None
        time.sleep(1.5)


def ll(t):
    r = CACHE.get(('enll', t)); return r[0] if r else None


CON_LAT, CON_PAGES = set(GEN.values()) | {'Bootes'}, set()


def good(lang, t, kind=None):
    r = CACHE.get((lang, t))
    if not r or r[1]: return None
    # ein Stern, eine Galaxie … darf nicht beim Sternbild landen
    if kind and kind != 'con' and (r[0] in CON_PAGES or re.search(r'\((Sternbild|constellation)\)$', r[0])): return None
    return r


CACHE_FN = None


def main():
    global CACHE_FN
    args = sys.argv[1:]; rows = []
    if '--cache' in args:
        i = args.index('--cache'); CACHE_FN = args[i + 1]; del args[i:i + 2]
        if os.path.exists(CACHE_FN): CACHE.update({(a, b): (tuple(v) if v else None) for a, b, v in json.load(open(CACHE_FN))})
    for fn in args: rows += json.load(open(fn))
    items = {}
    for r in rows:
        view, kind, name, title = r[:4]; hint = r[4] if len(r) > 4 else None
        if not title or kind == 'error': title = name
        it = items.setdefault(title, [kind, [], hint])
        if name not in it[1]: it[1].append(name)   # deutscher Name zuerst, englischer zuletzt
    for v in items.values():
        if v[0] == 'con': CON_LAT.add(v[1][-1])
    cand = {t: candidates(v[0], v[1], t, v[2]) for t, v in items.items()}
    check('de', [x for d, e in cand.values() for x in d] + [x for v in items.values() for x in general(v[0], v[1][0], v[2])[:1]])
    # englische Kandidaten: Sprachverknüpfung des gewählten deutschen Artikels zuerst
    pick = lambda lang, t, xs: next((good(lang, x, items[t][0]) for x in xs if good(lang, x, items[t][0])), None)
    order = sorted(cand, key=lambda t: items[t][0] != 'con')   # Sternbilder zuerst, damit ihre Seiten bekannt sind
    dsel = {}
    for t in order:
        dsel[t] = pick('de', t, cand[t][0])
        if items[t][0] == 'con' and dsel[t]: CON_PAGES.add(dsel[t][0])
    check('en', [x for t, (d, e) in cand.items() for x in ([dsel[t][2]] if dsel[t] and dsel[t][2] else []) + e] +
          [x for v in items.values() for x in general(v[0], v[1][0], v[2])[1:]])
    esel = {}
    for t in order:
        d, e = cand[t]
        el = [dsel[t][2]] if dsel[t] and dsel[t][2] and items[t][0] != 'con' else []
        esel[t] = next((good('en', x, items[t][0])[0] for x in el + e if good('en', x, items[t][0])), None)
        if items[t][0] == 'con' and esel[t]: CON_PAGES.add(esel[t])
    # ohne passenden deutschen Titel: die deutsche Sprachverknüpfung des englischen Artikels
    need = [esel[t] for t in cand if esel[t] and (items[t][0] == 'con' or not dsel[t])]
    check_ll(need); check('de', [ll(x) for x in need if ll(x)])
    for t in cand:
        if esel[t] and (items[t][0] == 'con' or not dsel[t]):
            x = ll(esel[t]); g = good('de', x, items[t][0]) if x else None
            if items[t][0] == 'con': dsel[t] = good('de', norm(t)) or g
            elif g: dsel[t] = g
    out, stat = {}, {'de': 0, 'en_only': 0, 'general_de': 0, 'en': 0, 'general_en': 0}
    review = []
    for t, (kind, names, hint) in items.items():
        name = names[0]
        d, e = cand[t]; gd, ge = general(kind, name, hint); ds = dsel[t]
        es = esel[t]
        if ds: dt = ds[0]; stat['de'] += 1
        elif es: dt = 'en:' + es; stat['en_only'] += 1
        else: dt = '~' + gd; stat['general_de'] += 1
        if es: stat['en'] += 1
        else: stat['general_en'] += 1
        et = es or '~' + ge
        # direkt auflösbar: deutscher Titel ist ein Artikel, und dessen Sprachverknüpfung ist der englische
        direct = good('de', norm(t)); dl = direct[2] if direct else None
        if not (direct and direct[0] == dt and dl and good('en', dl) and good('en', dl)[0] == et and norm(t) == t):
            out[t] = [dt, et]
        if dt != norm(t) or et.lower() != (names[-1] or '').lower(): review.append(f'{kind}\t{t}\t{dt}\t{et}')
    json.dump({'src': 'de.wikipedia.org und en.wikipedia.org, geprüft am ' + time.strftime('%d.%m.%Y'), 't': dict(sorted(out.items()))},
              open(os.path.join(ROOT, 'data/wikimap.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    print(len(items), 'Titel;', len(out), 'Einträge in data/wikimap.json;', stat)
    if CACHE_FN:
        json.dump([[k[0], k[1], v] for k, v in CACHE.items()], open(CACHE_FN, 'w'), ensure_ascii=False)
        open(CACHE_FN + '.review.tsv', 'w').write('\n'.join(sorted(review)) + '\n')


if __name__ == '__main__':
    main()
