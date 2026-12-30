# billionSUNS – Dauersendung auf YouTube

`index.html?stream` startet die Reise sofort und ohne Ende: keine Bedienelemente, Senderkennung oben rechts,
Ton an. Als Teleskopbilder zeigt die Sendung nur ausgewählte Webb- und Hubble-Pressebilder aus dem NASA-Bildarchiv
(images.nasa.gov, gemeinfrei). Die lagerichtigen Himmelsaufnahmen (DSS2, Mellinger, CDS-Mosaike) bleiben in der App,
weil ihre Rechte eine öffentliche Sendung nicht sicher abdecken.

## Weg A: eigener Rechner mit OBS Studio (Windows, Mac) – empfohlen
Stand OBS Studio 32.1. Die deutschen Menünamen sind sinngemäß übersetzt und können je nach Version leicht abweichen.

**1. YouTube vorbereiten**
- Kanal „billionSUNS“ anlegen und Livestreaming freischalten (Telefonbestätigung; die Freischaltung kann bis zu 24 Stunden dauern).
- Titel und Beschreibung der Sendung aus `BESCHREIBUNG.txt` übernehmen.

**2. OBS einrichten**
- Einstellungen → Stream: Dienst „YouTube – RTMPS“, dann „Konto verbinden“ oder Streamschlüssel aus YouTube Studio eintragen.
- Einstellungen → Ausgabe (Modus „Erweitert“) → Streaming: Bitrate 6000 kbit/s, Bitratenregelung CBR, Keyframe-Intervall 2 s
  (YouTube: höchstens 4 s). Audio-Bitrate 160 kbit/s.
- Einstellungen → Video: Basis- und Ausgabeauflösung 1920×1080, 30 Bilder/s.

**3. Quelle anlegen**
- Szene → Quellen → „+“ → Browser.
- URL `https://janbrueckner.github.io/sternenhimmel/?stream`, Breite 1920, Höhe 1080.
- „Audio über OBS steuern“ einschalten. „Quelle herunterfahren, wenn nicht sichtbar“ ausschalten.
- Kein Ton im Audiomixer? Rechtsklick auf die Quelle → „Interagieren“ und einmal ins Bild klicken: das startet den Ton.

**4. Rechner wach halten**
- Windows 11: Einstellungen → System → Energie und Akku → Timeouts für Bildschirm und Standby
  (englisch „Screen, sleep, & hibernate timeouts“): Standby auf „Nie“, der Bildschirm darf ausgehen.
- Mac: Systemeinstellungen → Energie → „Automatischen Ruhezustand verhindern, wenn der Bildschirm ausgeschaltet ist“
  (MacBook: Batterie → Optionen, gilt nur am Netzteil).
- OBS nicht minimieren und nicht hinter anderen Fenstern laufen lassen: Browserquellen können dann ruckeln.

**5. Starten**
- „Streaming starten“. In YouTube Studio prüfen, ob das Bild ankommt.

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
