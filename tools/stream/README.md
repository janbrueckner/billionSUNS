# billionSUNS – Dauersendung auf YouTube

`index.html?stream` startet die Reise sofort und ohne Ende: keine Bedienelemente, Senderkennung oben rechts,
Ton an. Als Teleskopbilder zeigt die Sendung nur ausgewählte Webb- und Hubble-Pressebilder aus dem NASA-Bildarchiv
(images.nasa.gov, gemeinfrei). Die lagerichtigen Himmelsaufnahmen (DSS2, Mellinger, CDS-Mosaike) bleiben in der App,
weil ihre Rechte eine öffentliche Sendung nicht sicher abdecken.

## Weg A: eigener Rechner mit OBS Studio (Windows, Mac)
1. OBS Studio installieren (obsproject.com).
2. Quelle hinzufügen → Browser. URL `https://janbrueckner.github.io/sternenhimmel/?stream`, Breite 1920, Höhe 1080,
   „Audio über OBS steuern“ an.
3. Einstellungen → Stream: Dienst YouTube, Streamschlüssel aus YouTube Studio eintragen.
4. Einstellungen → Ausgabe: 6000 kbit/s, Keyframe-Intervall 2 s. Video: 1920×1080, 30 Bilder/s.
5. „Streaming starten“. Der Rechner muss dafür dauerhaft laufen und darf nicht in den Ruhezustand gehen.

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
