# billionSUNS

Web-App (PWA) für iPhone, iPad, Mac und PC: der aktuelle Himmel an deinem Standort, AR-Modus, Zeitreise, Nachtmodus,
LiDAR-Umgebung und öffentliche Teleskopaufnahmen.

## Funktionen
- **Himmelskarte**: rund 5000 Sterne bis 6,5 mag, 88 Sternbilder (deutsche Namen), 110 Messier-Objekte, Sonne, Mond (mit Phase) und Planeten.
  Ziehen = schwenken, Zwei-Finger/Mausrad = zoomen, Antippen = Infos. Suche oben.
- **AR**: Gerät gen Himmel halten (iPhone/iPad, Android). Abweichungen über „Kompass-Korrektur“ in den Einstellungen ausgleichen.
- **Zeitreise**: Zeit oben rechts antippen. ±12 h, Datum frei wählbar, Zeitraffer.
- **Nachtmodus**: rote Darstellung.
- **Menüs (☰)**: Filter am Himmel und Ebenen in Sonnensystem, Kosmos und Planeten-3D mit Zähler, Leuchtleiste (ein Segment je Ebene in ihrer Farbe)
  und „Alle an / Alle aus“; Einstellungen wie „Monde 5× vergrößert“ oder „3D-Modell beim Antippen“ stehen gesondert und zählen nicht mit.
- **Umgebung (LiDAR)**: Scan mit einer LiDAR-App erstellen (z. B. Polycam, 3d Scanner App), als **GLB, OBJ oder PLY** exportieren
  und unter *Quellen → Umgebung* importieren. Die App vereinfacht den Scan zu glatten Silhouetten, zeigt ihn in 3D
  (Draufsicht oder Ich-Perspektive mit Sternen und Planeten) und blendet die Umgebung als Horizontlinie in die Himmelskarte ein.
  Objekte hinter Hindernissen werden als „verdeckt“ gemeldet. Nordrichtung des Scans mit dem Regler ausrichten,
  Beobachtungsplatz per „Standort im Scan setzen“ festlegen. Der Scan bleibt nur auf diesem Gerät gespeichert.
- **Teleskopaufnahmen**: Antippen eines Objekts lädt Bilder aus den eingeschalteten Quellen; „Teleskop“ öffnet einen zoombaren Ganzhimmel-Viewer.
  Archivaufnahmen: NASA-Bildersuche, gefiltert auf Treffer, die das Objekt nennen; dazu ausgewählte Aufnahmen aus dem Hubble-Messier-Katalog
  und Einzelseiten von NASA Science mit Bildnennung (`data/archive.json` aus `tools/archive_curated.py`, ohne Aufnahmen Dritter).
- **Erde und Satelliten**: Erdmodell mit Tag-Nacht-Grenze, Stadtlichtern (NASA Black Marble 2016), Relief und Meeresglanz
  (`tools/earth_maps.py`). Dazu ISS, Tiangong, Hubble, Chandra, Fermi, Terra, Landsat 9, NOAA 21 und GOES 19 an ihrer momentanen Position:
  Bahnelemente von CelesTrak (Vorrat in `data/sats.json` aus `tools/sats_fetch.py`, in der App höchstens alle 6 h frisch, nach der
  CelesTrak-Nutzungsregel), Lage nach SGP4 (`vendor/satellite.js`), eigene 3D-Modelle aus veröffentlichten Maßen mit Solarflügeln
  zur Sonne und Erdschatten, im Erdmodell und im Sonnensystem (Chip „ISS“). Antippen fliegt hin und folgt dem Satelliten.
- **Entdecken**: NASA-Bild des Tages, Mars-Rover, Erde (EPIC), freie Archivsuche.
- **Wikipedia**: jedes Objekt verlinkt einen Artikel, der in der App gelesen wird (deutsch bzw. englisch). Für Titel, die nicht
  direkt passen (Begriffsklärungen wie „Vega“, Katalognamen, fehlende Artikel), führt `data/wikimap.json` zum richtigen Artikel:
  über Bayer-Namen, Katalognummern oder die Zentralgalaxie eines Haufens, sonst zum englischen Artikel oder, wenn es keinen
  eigenen gibt, zum allgemeinen (Zwerggalaxie, Galaxienhaufen …) mit Hinweis. Erzeugt und gegen beide Wikipedias geprüft mit
  `tools/wiki_map.py` aus der Objektliste der App (`window.wikiAudit()` mit `?debug`).
- **Kosmos**: 3D-Flug von der Sonne über die Milchstraße, Lokale Gruppe und Lokales Volumen zu Virgo-Haufen, Großem Attraktor,
  Laniakea, kosmischem Netz und Hintergrundstrahlung; Laniakea, Virgo- und Hydra-Centaurus-Superhaufen und die Nachbar-Einzugsgebiete als eigene 3D-Modelle mit Strömungslinien (`tools/cosmos_basins.py`: 2MRS-Dichte nach Leuchtkraft, Zone hinter der Milchstraße aufgefüllt, Potential und Strömung nach linearer Theorie, Becken als Wasserscheiden → `data/cosmos/struct.*`); alle bestätigten Exoplaneten mit Entfernung als Punkte, im Filter abschaltbar. 36 Sterne und die Sonne als eigene 3D-Modelle in echter Größe (`js/stars.js`, wiederverwendbar), vom Weißen Zwerg Sirius B bis zu den Roten Überriesen VY Canis Majoris und WOH G64; Sterne über 100 Sonnenradien neonorange beschriftet (Hervorhebung zum Auffinden); um die Sonne die Planetenbahnen (Ekliptik). Antippen fokussiert, Doppeltippen ins Leere geht eine Ebene höher.
  Hintergrund: dunkler Verlauf (Gestaltung) und feiner Schimmer fernster Galaxien jenseits der Kataloge – zufällig gesetzt, nicht an echten Orten, je Raumwinkel gleich dicht, Helligkeiten grob nach Galaxienzählungen (viele schwache, wenige helle); von innerhalb der Milchstraße nach einem vereinfachten Kosekansgesetz gedämpft (A_B ≈ 0,15 mag / |sin b|, Zone of Avoidance).
  Milchstraße als Modell nach Messungen (Spiralarme Reid et al. 2019, Balken Wegg & Gerhard 2013, R0 GRAVITY 2021);
  Galaxien bis ~12 Mpc mit gemessenen Entfernungen aus der Local Volume Database (Pace 2025);
  60 große Galaxien (Magellansche Wolken, Andromeda, M33, M51, M81, Sombrero, NGC 4631 …) als eigene 3D-Modelle: selbst berechnete
  Scheibentexturen (Licht, HII-Gebiete, Staub; `tools/galaxy_tex.mjs` + `tools/galaxy_tex.py` → `data/cosmos/gal/`), im Shader als
  Volumen mit Staubabsorption und analytischem Bulge gerendert; Form, D25, Achsenverhältnis und Positionswinkel aus RC3
  (`tools/cosmos_galmod.py` → `data/cosmos/galmod.json`), keine Fremdbilder.
  **Alle übrigen Galaxien als prozedurale 3D-Scheiben** (`js/galimp.js`, instanziert, ein Zeichenaufruf): Sehstrahl durch eine dicke
  Schicht alter Sterne mit Staub und eine dünne Schicht junger Sterne (Spiralarme, Balken, HII-Gebiete, Sternentstehungsausbrüche),
  Bulge bzw. Elliptische als analytisch integrierte Gaußsumme. Parameter: nahe Galaxien aus RC3, Updated Nearby Galaxy Catalog
  (Karachentsev et al. 2013: Typ, Holmberg-Durchmesser, Achsenverhältnis, Flächenhelligkeit, Hα/FUV) und LVDB
  (`tools/cosmos_galx.py` → `data/cosmos/galx.json`); die 43 000 2MRS-Galaxien mit Typ, Achsenverhältnis und K-Ausdehnung aus 2MRS
  und Lagewinkel aus dem 2MASS Extended Source Catalog. Nachgebildet (nicht gemessen): Lage der Arme und HII-Gebiete, Balkenphase,
  fehlende Typen (statistisch) und fehlende Lagewinkel. Aus der Nähe lösen sich Zwerge der LVDB in einzelne Sterne auf.
  **Galaxienhaufen**: alle 497 Röntgenhaufen des MCXC (Piffaretti et al. 2011) bis z = 0,08 mit Masse, Radius und Leuchtkraft;
  heißes Gas als β-Modell (Falschfarbe, abschaltbar); 2MRS-Mitglieder aus dem Rotverschiebungs- in den Ortsraum gesetzt (NFW-Tiefe);
  Virgo mit 1137 Mitgliedern des VCC (Binggeli et al. 1985), Fornax mit 564 Zwergen der Fornax Deep Survey (Venhola et al. 2018);
  in den übrigen Haufen lichtschwache Mitglieder bis M_K ≈ −18,7 (Handy ≈ −21,2) nach Lin et al. 2004 (Anzahl, NFW c = 3),
  Schechter-Funktion mit steilerem Zwergen-Ende (zurückhaltend α ≈ −1,4; gemessen −1,6 bis −2,5, Popesso et al. 2005/2006) und
  Morphologie-Dichte-Beziehung nachgebildet; Intracluster-Licht als β-Modell (Kern 0,15 r500, Abfall wie im gestapelten Profil
  von Zibetti et al. 2005, Form nachgebildet). Galaxien unter einem Pixel erscheinen als Punkt mit ihrem Gesamtlicht in ihrer Farbe. Kosmisches Netz aus dem 2MASS Redshift Survey (Huchra et al. 2012) im Rotverschiebungsraum (H0 = 70, Ωm = 0,3);
  Hintergrundstrahlung: Planck PR3. Daten erzeugen mit `tools/cosmos_lv.py`, `tools/cosmos_galx.py` und `tools/cosmos_lss.py`
  (Kataloge von VizieR: J/ApJS/199/26, J/AJ/145/101, VII/155, VII/233, J/A+A/534/A109, J/AJ/90/1681, J/A+A/620/A165).
- **Sonnen**: Größenvergleich durch Zoomen (`js/suns.js`). Alle 37 Sternmodelle aus `js/stars.js` liegen im richtigen Größenverhältnis um einen gemeinsamen Mittelpunkt, kleinere davor. Start ist die Sonne; herauszoomen lässt den nächstgrößeren Stern hinter dem aktuellen erscheinen, bis zu WOH G64 (rund 1540 Sonnenradien), hineinzoomen führt bis zum Weißen Zwerg Sirius B. Als Kugel erscheint nur der aktuelle Stern; beim Herauszoomen löst er sich in seinen nachgezogenen Umriss auf (Expanse-Zielmarkierung), die kleineren bleiben als verblassende Ringe stehen, die Sonne als goldener Bezugsring bzw. Zielmarke. Abgeplattete Sterne (Altair, Regulus, Achernar, Alnilam) haben einen elliptischen Umriss. Ringe, Leitlinien und Fokuswinkel zeichnet ein Shader im selben Bild wie die Sterne, nur in schmalen Bändern um die Linien; die Namen stehen in einer festen Spalte rechts, größter oben, hochkant auf dem Handy unter dem Stern als Treppe mit senkrechten Fall-Linien. Die Darstellung läuft unter der Symbolleiste weiter. Dazu Maßstab, Kenndaten (Radius, Volumen in Sonnen, „an Stelle der Sonne“) und ein Rundflug. Die Anordnung zeigt nur die Größe, nicht die Lage im All; Drehung und Zellbewegung sind gestaltet und beschleunigt.
- **Sonnensystem – Gürtel und Heliosphäre**: rund 96.000 Kleinkörper mit echten Bahnelementen der NASA/JPL Small-Body Database
  (Hauptgürtel H < 15 mit Kirkwoodlücken und Hildas, alle 17.010 Jupiter-Trojaner, Zentauren, alle bekannten transneptunischen
  Objekte, erdnahe Asteroiden H < 19; `tools/solar_belts.py` → `data/belts.bin`); die Grafikkarte löst für jeden Punkt die
  Kepler-Gleichung, alles bewegt sich mit der Zeitreise. Kuipergürtel zusätzlich mit nachgebildeten klassischen Objekten
  (Bahnformen der bekannten, Lage zufällig). Heliosphäre: Termination Shock und Heliopause durch die vier Voyager-Durchgänge
  gelegt (Stone et al. 2005, 2008, 2013, 2019), Anströmrichtung nach IBEX (McComas et al. 2015), Heliopause als stromlinienförmiger
  Halbkörper (Strömungsmodell), Schweif nachgebildet.
  17 Raumsonden: Voyager 1 und 2, Pioneer 10 und 11, New Horizons, Juno, Cassini (mit Huygens), Galileo, Parker Solar Probe,
  JUICE, Europa Clipper, Lucy, Psyche, Rosetta (mit Philae), Dawn, BepiColombo und OSIRIS-REx. Bahnen aus Zustandsvektoren von
  JPL Horizons, dazwischen nach Kepler gerechnet, nahe Planeten, Ceres und Vesta relativ zu ihnen, Umlaufphasen als momentane
  Bahn um den Körper (`tools/probes.py` → `data/probes.json`); die übrigen Sonden zeigen die Spur der letzten 150 Tage.
  Selbst gebaute 3D-Modelle nach den veröffentlichten Maßen (`js/probes3d.js`, Hauptantenne zur Erde, Solarflügel zur Sonne,
  Licht aus Richtung Sonne, abgetrennte Landesonden verschwinden zum Trennzeitpunkt); „Modell“ und „Bahn“ im Infofeld wechseln
  zwischen Nahansicht und ganzer Flugbahn. Beschriftungen sind in allen Ansichten antippbar.
- **Monde und Kleinkörper**: Karten von Mimas, Tethys, Dione, Rhea, Iapetus (Cassini), Miranda, Ariel, Umbriel, Titania, Oberon,
  Triton (Voyager 2) und Charon (New Horizons), gemeinfrei über CDS-HiPS; nie fotografierte Gebiete ergänzt (`tools/moon_maps.py`).
  Phobos, Deimos, Amalthea, Hyperion, Proteus, Haumea, Arrokoth, ʻOumuamua u. a. als nachgebildete Körper mit gemessenen Achsen,
  Kratern und Farben (`js/bodies.js`); ihre Oberflächen liegen vorab berechnet in `data/tex/proc/` (`node tools/bake_bodies.cjs`).
  Das Sonnensystem zeigt beim Öffnen mittig eine Ladeanzeige; Shader und Texturen werden dabei schon vorbereitet, damit es beim Fliegen nicht hakt.
- **Ton und Musik**: Player oben rechts in allen Ansichten (in der Reise neben dem X; auf schmalen Bildschirmen ein Notensymbol, die Zeile klappt darunter auf):
  Musik abspielen/anhalten, Stück zurück/vor, Titel. Die Stücke sind eigene ruhige, filmische Klanglandschaften in wechselnder Reihenfolge.
  Das Hintergrundrauschen (tiefes Schiffsbrummen, live mit Web Audio erzeugt) ist kein Stück: Es hat einen eigenen Knopf im Player und läuft
  unabhängig von der Musik. Ruhephasen zwischen den Stücken gibt es nur noch auf Wunsch; Ablauf und Lautstärke unter „Quellen“ → Musik.
  „Drift“ ist ein 20 Minuten langes Ambient-Stück (`tools/music/drift.py`, `misch_drift.py`), „Erde“ ein ruhiges Hybrid-Stück mit Solo-Cello (`erde5.py`, `erde6.py`, `cello.py`, `misch6.py`).
  Zwölf weitere Stücke haben gleichnamige Dateien in `tools/music` und werden mit `misch.py` gemischt. In „Sternwarte“ spielt der Sternkatalog der App den Himmel
  über Berlin in der Silvesternacht 2026 (`sternwarte.py`). „Pulsar“ ist rein elektronisch, mit eigenem Synthesizer (`pulsar.py`, `elektro.py`). Lautheit −18 LUFS.

## Quellen (in der App ein- und ausschaltbar)
NASA Image and Video Library (inkl. Hubble, Webb, Chandra, Spitzer) · Durchmusterungen über HiPS/CDS Straßburg:
DSS2, SDSS DR9, Pan-STARRS DR1 (Univ. Hawaii), 2MASS (UMass/IPAC), AllWISE, Mellinger-Panorama (Central Michigan Univ.),
H-alpha (Finkbeiner), Fermi · NASA APOD · NASA EPIC.

Ohne eigenen NASA-Schlüssel gilt das Limit des Demo-Schlüssels. Ein kostenloser Schlüssel von api.nasa.gov lässt sich in den Einstellungen eintragen.

## Veröffentlichen mit GitHub Pages
1. Inhalt dieses Ordners in ein GitHub-Repository legen.
2. *Settings → Pages → Build and deployment*: „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.
3. Die Adresse `https://<name>.github.io/<repo>/` auf allen Geräten öffnen und zum Homescreen bzw. Dock hinzufügen
   (Safari: Teilen → „Zum Home-Bildschirm“; Chrome/Edge: Installieren-Symbol in der Adressleiste). Schritt für Schritt je Gerät: `install.html` (https://janbrueckner.github.io/billionSUNS/install.html).

Standort und Lagesensoren funktionieren nur über HTTPS. Das bietet GitHub Pages automatisch.

## Lokal testen
`python3 -m http.server 8000` im Ordner starten und `http://localhost:8000` öffnen.

## Lizenzen
Sterndaten: d3-celestial / HYG (BSD-3). Astronomy Engine (MIT), three.js (MIT), satellite.js (MIT, SGP4), alle in `vendor/`. Satelliten-Bahnelemente: CelesTrak (Daten der US Space Force).
Schriften: Barlow Condensed und JetBrains Mono (SIL Open Font License 1.1), in `vendor/fonts/`. Bahndaten der Kleinkörper: NASA/JPL Small-Body Database.
Aladin Lite (CDS, GPLv3) wird zur Laufzeit vom CDS geladen.
Musik: Komposition, Partitur und Klangbearbeitung eigene Arbeit. Klänge: BBC Symphony Orchestra Discover, Spitfire Originals und LABS (Spitfire Audio), in allen Stücken außer „Drift“, „Erde“ und „Pulsar“ außerdem „Lea Bertucci – Acoustic Shadows“ (SA Recordings, Spitfire Audio). „Pulsar“ kommt ganz ohne Aufnahmen aus.
Kosmos-Daten: Local Volume Database v1.1.3 (A. Pace, OJAp 2025), 2MRS (Huchra et al. 2012), UNGC (Karachentsev et al. 2013), RC3 (de Vaucouleurs et al. 1991), 2MASS XSC (Skrutskie et al. 2006), MCXC (Piffaretti et al. 2011), VCC (Binggeli et al. 1985), FDS (Venhola et al. 2018), alle über VizieR, Planck PR3 CMB (ESA/Planck, über CDS HiPS; `tools/cosmos_cmb.py`: Graustufen linear in ΔT, auf der Kugel gleichmäßig mit σ = 0,25° geglättet, Falschfarben erst im Shader), bestätigte Exoplaneten aus dem NASA Exoplanet Archive (Tabelle pscomppars, Stand 30.12.2026, `tools/cosmos_exo.py`). Sternmodelle (`js/stars.js`): Radius, Temperatur, Spektraltyp, Leuchtkraft, Masse, Abplattung und Lage aus den Infoboxen der [englischsprachigen Wikipedia](https://en.wikipedia.org/wiki/List_of_largest_stars) (Stand 1.1.2027, dort mit Primärquellen), Entfernung aus der Parallaxe; Farbe aus der Temperatur (Schwarzkörper, CIE 1931, Sättigung verstärkt), Randverdunklung linear nach Temperatur (grob nach Claret 2000), Konvektionszellen nach der Druckskalenhöhe, Schwerkraftverdunklung schneller Rotatoren (von Zeipel 1924). Oberflächenmuster, Flecken, Leuchtschein, Korona und Gashüllen sind gestaltet, keine Aufnahmen. Eigenheiten einzelner Riesen nach Beobachtungen nachempfunden: wenige riesige Zellen (Beteigeuze; R Doradus, Vlemmings et al. 2024), Staubtorus um WOH G64 (Ohnaka et al. 2024), Staubschwaden vor RW Cephei und VY Canis Majoris; der Kohlenstoffstern La Superba ist röter als nach der Temperatur (C₂- und CN-Banden schlucken Blau); eine Korona nur bei Zwergen und wärmeren Riesen, nicht bei kühlen Riesen wie Arktur (Trennlinie, Linsky & Haisch 1979). Bei pulsierenden Riesen schwankt der Radius stark; WOH G64 ist umstritten (Muñoz-Sanchez et al. 2024 gegenüber Van Loon & Ohnaka 2026).
