# billionSUNS – Dauersendung auf YouTube

`index.html?stream&lang=en` startet die Reise sofort und ohne Ende, auf Englisch (Zielgruppe USA/Großbritannien; `lang=de` für Deutsch): keine Bedienelemente, Senderkennung oben rechts,
Ton an. Als Teleskopbilder zeigt die Sendung nur ausgewählte, hochauflösende Pressebilder von Hubble, Spitzer, WISE
und Chandra aus dem NASA-Bildarchiv (images.nasa.gov, gemeinfrei), als Kopie in `data/photos` (`tools/photos.py`). Die lagerichtigen Himmelsaufnahmen (DSS2, Mellinger, CDS-Mosaike) bleiben in der App,
weil ihre Rechte eine öffentliche Sendung nicht sicher abdecken.

## Weg A: eigener Rechner mit OBS Studio (Windows, Mac) – empfohlen
Stand OBS Studio 32.1. Die deutschen Menünamen sind sinngemäß übersetzt und können je nach Version leicht abweichen.

**1. YouTube vorbereiten**
- Kanal „billionSUNS“ anlegen und Livestreaming freischalten (Telefonbestätigung; die Freischaltung kann bis zu 24 Stunden dauern).
- Titel und Beschreibung der Sendung aus `BESCHREIBUNG.txt` übernehmen (die englische Fassung oben; auch die Kanalbeschreibung auf Englisch).

**2. OBS einrichten – mit den fertigen Dateien aus `obs/`**
- OBS Studio installieren (obsproject.com), einmal starten, den Assistenten überspringen.
- Profil → Importieren → Ordner `obs/profil-billionSUNS` wählen, dann Profil „billionSUNS“ auswählen.
  Enthält: YouTube – RTMPS, CBR 6000 kbit/s, Keyframe 2 s, 1920×1080 bei 30 Bildern/s, Audio 160 kbit/s, automatisches Neuverbinden.
- Szenensammlung → Importieren → `obs/billionSUNS-Szenen.json`, dann „billionSUNS“ auswählen.
  Enthält die Browserquelle mit `?stream&lang=en`, Ton über OBS, läuft auch unsichtbar weiter.
- Einstellungen → Stream: „Konto verbinden“ oder Streamschlüssel aus YouTube Studio eintragen. Das ist der einzige Wert, den die Dateien nicht enthalten.

**3. Ton prüfen**
- Bewegt sich im Audiomixer nichts: Rechtsklick auf die Quelle → „Interagieren“ und einmal ins Bild klicken.

**4. Rechner wach halten**
- Windows 11: Einstellungen → System → Energie und Akku → Timeouts für Bildschirm und Standby
  (englisch „Screen, sleep, & hibernate timeouts“): Standby auf „Nie“, der Bildschirm darf ausgehen.
- Mac: Systemeinstellungen → Energie → „Automatischen Ruhezustand verhindern, wenn der Bildschirm ausgeschaltet ist“
  (MacBook: Batterie → Optionen, gilt nur am Netzteil).
- OBS nicht minimieren und nicht hinter anderen Fenstern laufen lassen: Browserquellen können dann ruckeln.

**5. Starten**
- Doppelklick auf `obs/start-windows.bat` bzw. `obs/start-mac.command`: verhindert den Standby und startet OBS direkt mit der Sendung.
  Oder in OBS „Streaming starten“. In YouTube Studio prüfen, ob das Bild ankommt.

## Weg B: Linux-Server (läuft ohne eigenen Rechner)
Ubuntu oder Debian, x86-64, mindestens 4 vCPU und 4 GB RAM (ohne Grafikkarte zeichnet die CPU).
```
sudo ./stream.sh install
OUT=probe.mp4 SECS=60 ./stream.sh            # Probelauf in eine Datei
YT_KEY=xxxx-xxxx-xxxx-xxxx-xxxx ./stream.sh  # senden
```
Der Browser wird alle 23 Stunden neu gestartet; die Sendung setzt nach wenigen Sekunden wieder ein.
Als Dienst dauerhaft: mit `systemd` oder in `tmux` starten.

## Beschreibungstext / Bildnachweise
Siehe `BESCHREIBUNG.txt` – in die Beschreibung der Sendung kopieren. Die Namensnennungen sind Pflicht
(CC BY 4.0 für ESA/Webb und ESA/Hubble, CC BY 3.0 für den Salamander-Flügel).
