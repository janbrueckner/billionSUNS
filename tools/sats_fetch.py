#!/usr/bin/env python3
"""Bahnelemente (GP/OMM) der Satelliten in der Erdansicht von CelesTrak → data/sats.json.

Die App lädt beim Öffnen der Erde selbst frische Elemente (höchstens alle 6 Stunden, siehe js/sats.js); diese Datei ist der
Vorrat für den Start ohne Netz. CelesTrak-Nutzungsregeln (celestrak.org/usage-policy.php): FORMAT=csv, nur einzelne Objekte,
bei jeder Antwort außer HTTP 200 sofort aufhören.
Aufruf: python3 -I tools/sats_fetch.py
"""
import csv, io, json, os, sys, time, urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'billionSUNS/1.0 (static astronomy web app)', 'Accept-Encoding': 'identity'}
IDS = [25544, 48274, 20580, 25867, 33053, 25994, 49260, 54234, 60133]   # Reihenfolge wie SATS in js/sats.js
NUM = {'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'EPHEMERIS_TYPE',
       'NORAD_CAT_ID', 'ELEMENT_SET_NO', 'REV_AT_EPOCH', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT'}

out = []
for n in IDS:
    url = f'https://celestrak.org/NORAD/elements/gp.php?CATNR={n}&FORMAT=CSV'
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        if r.status != 200: sys.exit(f'HTTP {r.status} für {n}: abgebrochen')
        rows = list(csv.DictReader(io.StringIO(r.read().decode())))
    if not rows: sys.exit(f'keine Elemente für {n}')
    out.append({k: (float(v) if k in NUM else v) for k, v in rows[0].items()})
    print(n, out[-1]['OBJECT_NAME'], out[-1]['EPOCH'])
    time.sleep(1.5)
doc = {'src': 'CelesTrak GP (celestrak.org), Daten des US Space Force 18th SDS', 'fetched': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'gp': out}
with open(os.path.join(ROOT, 'data', 'sats.json'), 'w') as f: json.dump(doc, f, separators=(',', ':'))
