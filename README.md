# billionSUNS

Web-App (PWA) für iPhone, iPad, Mac und PC: aktueller Sternenhimmel an deinem Standort, AR-Modus, Zeitreise, Nachtmodus,
LiDAR-Umgebung und öffentliche Teleskopaufnahmen.

## Funktionen
- **Himmelskarte**: rund 5000 Sterne bis 6,5 mag, 88 Sternbilder (deutsche Namen), 110 Messier-Objekte, Sonne, Mond (mit Phase) und Planeten.
  Ziehen = schwenken, Zwei-Finger/Mausrad = zoomen, Antippen = Infos. Suche oben.
- **AR**: Gerät gen Himmel halten (iPhone/iPad, Android). Abweichungen über „Kompass-Korrektur“ in den Einstellungen ausgleichen.
- **Zeitreise**: Zeit oben rechts antippen. ±12 h, Datum frei wählbar, Zeitraffer.
- **Nachtmodus**: rote Darstellung.
- **Umgebung (LiDAR)**: Scan mit einer LiDAR-App erstellen (z. B. Polycam, 3d Scanner App), als **GLB, OBJ oder PLY** exportieren
  und unter *Quellen → Umgebung* importieren. Die App vereinfacht den Scan zu glatten Silhouetten, zeigt ihn in 3D
  (Draufsicht oder Ich-Perspektive mit Sternenhimmel) und blendet die Umgebung als Horizontlinie in die Himmelskarte ein.
  Objekte hinter Hindernissen werden als „verdeckt“ gemeldet. Nordrichtung des Scans mit dem Regler ausrichten,
  Beobachtungsplatz per „Standort im Scan setzen“ festlegen. Der Scan bleibt nur auf diesem Gerät gespeichert.
- **Teleskopaufnahmen**: Antippen eines Objekts lädt Bilder aus den eingeschalteten Quellen; „Teleskop“ öffnet einen zoombaren Ganzhimmel-Viewer.
- **Entdecken**: NASA-Bild des Tages, Mars-Rover, Erde (EPIC), freie Archivsuche.
- **Kosmos**: 3D-Flug von der Sonne über die Milchstraße, Lokale Gruppe und Lokales Volumen zu Virgo-Haufen, Großem Attraktor,
  Laniakea, kosmischem Netz und Hintergrundstrahlung; alle bestätigten Exoplaneten mit Entfernung als Punkte, im Filter abschaltbar. Antippen fokussiert, Doppeltippen ins Leere geht eine Ebene höher.
  Milchstraße als Modell nach Messungen (Spiralarme Reid et al. 2019, Balken Wegg & Gerhard 2013, R0 GRAVITY 2021);
  Galaxien bis ~12 Mpc mit gemessenen Entfernungen aus der Local Volume Database (Pace 2025);
  kosmisches Netz aus dem 2MASS Redshift Survey (Huchra et al. 2012) im Rotverschiebungsraum (H0 = 70, Ωm = 0,3);
  Hintergrundstrahlung: Planck PR3. Daten erzeugen mit `tools/cosmos_lv.py` und `tools/cosmos_lss.py`.
- **Musik** (Notensymbol in der Leiste): sechs eigene ruhige Stücke für Orchester und Chor, nacheinander in wechselnder Reihenfolge;
  dazwischen Ruhephasen mit tiefem Schiffsbrummen (live mit Web Audio erzeugt). Ablauf und Lautstärke unter „Quellen“ → Musik.
  Die Stücke liegen als MP3 in `music/` und werden mit `tools/music/render.py` aus der Partitur und den Proben von
  Sonatina Symphonic Orchestra gerendert (Hall, Lautheit −18 LUFS).

## Livestream (YouTube)
`stream.html` fliegt ohne Bedienung endlos von Galaxie zu Galaxie und spielt die Musik der App. Nach je fünf Galaxien folgt eine Einordnung:
abwechselnd die Milchstraße und ein anderes wichtiges Ziel (Andromeda, Virgo-Haufen, Laniakea, kosmisches Netz …).
Galaxien erscheinen als Punktmodell nach Katalogtyp und -größe, nicht als Aufnahme; das steht auch im Bild.

Optionen: `?musik=mix|music|hum` · `&vol=0.7` · `&halt=5` (Galaxien je Einordnung) · `&tempo=1` · `&start=m_031` · `&neustart=6` (Stunden bis zum planmäßigen Neuladen).

**OBS einrichten**
1. Quelle „Browser“ anlegen: Adresse `https://<name>.github.io/<repo>/stream.html`, 1920 × 1080, eigene Bildrate 30.
   „Audio über OBS steuern“ aus lassen: Der Ton läuft dann über das Desktop-Audio. „Quelle herunterfahren, wenn nicht sichtbar“ ebenfalls aus.
2. Ausgabe: H.264, CBR, 14000 kbit/s, Keyframe-Intervall 2 s, Audio AAC 128 kbit/s, 44,1 kHz.
3. Unter „Stream“ das YouTube-Konto verbinden oder den Stream-Schlüssel eintragen. Der Schlüssel gehört nie in dieses Repository.
4. `tools/livestream-start.cmd` startet OBS mit laufendem Stream und startet es neu, falls es beendet wurde.

**In die YouTube-Beschreibung gehören** (Quellen und Lizenzen):
„Musik: billionSUNS, eigene Kompositionen. Klänge aus Sonatina Symphonic Orchestra (Mattias Westlund / Peter Eastman), Creative Commons Sampling Plus 1.0 (https://creativecommons.org/licenses/sampling+/1.0/), neu arrangiert und gerendert.
Daten: Local Volume Database (Pace 2025), 2MASS Redshift Survey (Huchra et al. 2012), ESA/Planck Collaboration, NASA Exoplanet Archive. Texte teils nach Wikipedia.
Galaxien im Bild sind Modelle, keine Aufnahmen.“

## Quellen (in der App ein- und ausschaltbar)
NASA Image and Video Library (inkl. Hubble, Webb, Chandra, Spitzer) · Durchmusterungen über HiPS/CDS Straßburg:
DSS2, SDSS DR9, Pan-STARRS DR1 (Univ. Hawaii), 2MASS (UMass/IPAC), AllWISE, Mellinger-Panorama (Central Michigan Univ.),
H-alpha (Finkbeiner), Fermi · NASA APOD · NASA EPIC.

Ohne eigenen NASA-Schlüssel gilt das Limit des Demo-Schlüssels. Ein kostenloser Schlüssel von api.nasa.gov lässt sich in den Einstellungen eintragen.

## Veröffentlichen mit GitHub Pages
1. Inhalt dieses Ordners in ein GitHub-Repository legen.
2. *Settings → Pages → Build and deployment*: „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.
3. Die Adresse `https://<name>.github.io/<repo>/` auf allen Geräten öffnen und zum Homescreen bzw. Dock hinzufügen
   (Safari: Teilen → „Zum Home-Bildschirm“; Chrome/Edge: Installieren-Symbol in der Adressleiste).

Standort und Lagesensoren funktionieren nur über HTTPS. Das bietet GitHub Pages automatisch.

## Lokal testen
`python3 -m http.server 8000` im Ordner starten und `http://localhost:8000` öffnen.

## Lizenzen
Sterndaten: d3-celestial / HYG (BSD-3). Astronomy Engine (MIT), three.js (MIT), beide in `vendor/`.
Schriften: Barlow Condensed und JetBrains Mono (SIL Open Font License 1.1), in `vendor/fonts/`. Bahndaten der Kleinkörper: NASA/JPL Small-Body Database.
Aladin Lite (CDS, GPLv3) wird zur Laufzeit vom CDS geladen.
Musik: Komposition und Partitur eigene Arbeit; Klänge aus [Sonatina Symphonic Orchestra](https://github.com/peastman/sso)
(Mattias Westlund, weiterentwickelt im Repository peastman/sso), Lizenz [Creative Commons Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/).
Kosmos-Daten: Local Volume Database v1.1.3 (A. Pace, OJAp 2025), 2MRS (Huchra et al. 2012, über VizieR), Planck PR3 CMB (ESA/Planck, über CDS HiPS), bestätigte Exoplaneten aus dem NASA Exoplanet Archive (Tabelle pscomppars, Stand 30.12.2026, `tools/cosmos_exo.py`).
