// Sprache der App: Deutsch oder Englisch.
// Wahl in den Einstellungen (localStorage 'lang': 'de' | 'en' | 'auto'); automatisch nach Gerätesprache.
// tl(de, en) wählt den Text; die Seite lädt beim Umschalten neu, deshalb genügt eine Auswertung beim Laden.
let pref = 'auto';
try { pref = localStorage.getItem('lang') || 'auto'; } catch (e) { /* privat */ }
const urlLang = new URLSearchParams(location.search).get('lang');
if (urlLang === 'de' || urlLang === 'en') pref = urlLang;
export const LANG_PREF = pref;
export const LANG = pref === 'de' || pref === 'en' ? pref : (/^de\b/i.test(navigator.language || '') ? 'de' : 'en');
export const EN = LANG === 'en';
// Zahlen, Datum und Uhrzeit: US-Geräte bekommen 12-Stunden-Uhr und Monat/Tag, alle anderen englischen Geräte britisches Format
export const LOC = EN ? (/^en-US\b/i.test(navigator.language || '') ? 'en-US' : 'en-GB') : 'de-DE';
export const tl = (de, en) => (EN ? en : de);
export function setLang(v) { try { localStorage.setItem('lang', v); } catch (e) { /* privat */ } }
document.documentElement.lang = LANG;

// Wikipedia der gewählten Sprache
export const WIKI_HOST = LANG + '.wikipedia.org';

// Statische Texte in index.html: deutsch im Markup, hier die englische Fassung.
// Gilt für Textknoten (Text ohne Leerraum am Rand) und die Attribute title, aria-label, placeholder.
const HTML_EN = {
  'Sternenkarte': 'Star map',
  'Ton an': 'Sound on', 'Ton aus': 'Sound off',
  'Standort': 'Location', 'Standort …': 'Location …',
  'Suchen: Mars, Orionnebel, Wega …': 'Search: Mars, Vega …',
  'Zeitreise': 'Time travel', 'Jetzt': 'Now',
  'billionSUNS als Programm installieren': 'Install billionSUNS as an app', 'Installieren': 'Install',
  'Fixiert · wischen & zoomen · tippen löst': 'Locked · swipe & zoom · tap to release',
  'Filter': 'Filter', 'Hineinzoomen': 'Zoom in', 'Herauszoomen': 'Zoom out', 'Nachführung: Bild am Himmel festhalten': 'Tracking: hold the image fixed on the sky',
  'Bedienelemente aus-/einblenden': 'Hide/show controls', 'Bedienelemente aus- oder einblenden': 'Hide or show controls',
  'Details': 'Details',
  '−1 T': '−1 d', '+1 T': '+1 d', 'Zeit verschieben': 'Shift time',
  'Zeitraffer': 'Time-lapse', '▶ Zeitraffer': '▶ Time-lapse', 'Geschwindigkeit': 'Speed',
  'Himmel': 'Sky', 'AR-Modus': 'AR mode', 'Sonnensystem': 'Solar System', 'Kosmos': 'Cosmos',
  'Umgebung (LiDAR)': 'Surroundings (LiDAR)', 'Umgebung': 'Surroundings',
  'Teleskop-Ansicht': 'Telescope view', 'Teleskop': 'Telescope', 'Entdecken': 'Explore',
  'Reise durchs All (Bildschirmschoner)': 'Journey through space (screen saver)', 'Reise': 'Journey',
  'Nachtmodus': 'Night mode', 'Rot': 'Red', 'Musik': 'Music',
  'Einstellungen & Quellen': 'Settings & sources', 'Quellen': 'Settings',
  'Schließen': 'Close', 'Mehr ▾': 'More ▾',
  'Zentrieren': 'Center', '3D-Modell': '3D model', 'Teleskop-Viewer': 'Telescope viewer', 'Wikipedia': 'Wikipedia',
  'Aufnahmen': 'Images',
  'Von der Erde': 'From Earth', 'Von oben': 'From above', 'Nah': 'Close-up',
  'Anzeige-Optionen': 'Display options', 'Bahnen': 'Orbits', 'Namen': 'Names', 'Monde 5× vergrößert': 'Moons enlarged 5×', 'Satelliten': 'Satellites',
  'Bahnen der Planeten': 'Planet orbits', 'Bahnen der Monde': 'Moon orbits', 'Monde': 'Moons',
  'Zwergplaneten & Kleinkörper': 'Dwarf planets & small bodies', 'Asteroiden- & Kuipergürtel': 'Asteroid & Kuiper belts',
  'Heliosphäre & Raumsonden': 'Heliosphere & space probes',
  'Milchstraße (Modell)': 'Milky Way (model)', 'Spiralarme (Messung)': 'Spiral arms (measured)', 'Kugelsternhaufen': 'Globular clusters',
  'Exoplaneten (NASA)': 'Exoplanets (NASA)', 'Sterne (Auswahl)': 'Stars (selection)', 'Sonnen': 'Suns', 'Sonnen: Größenvergleich': 'Suns: size comparison', 'Größer (herauszoomen)': 'Larger (zoom out)', 'Kleiner (hineinzoomen)': 'Smaller (zoom in)', 'Rundflug': 'Tour', 'Galaxien bis 12 Mpc': 'Galaxies within 12 Mpc', 'Kosmisches Netz (2MRS)': 'Cosmic web (2MRS)',
  'Gruppen, Haufen, Superhaufen': 'Groups, clusters, superclusters', 'Haufengas (Röntgen)': 'Cluster gas (X-ray)', 'Einzugsgebiete, Strömung': 'Basins of attraction, flow',
  'Maßstabsringe': 'Scale rings', 'Hintergrundstrahlung': 'Cosmic microwave background', 'Alle Ebenen an': 'All layers on', 'Darstellung': 'Display',
  'Zurück': 'Back', 'Webseite': 'Web page', 'Lade Seite …': 'Loading page …', 'Alle einblenden': 'Show all',
  'Bild des Tages': 'Picture of the Day', 'Mars-Rover': 'Mars rovers', 'Erde (EPIC)': 'Earth (EPIC)', 'Archivsuche': 'Archive search',
  'z. B. Saturn, Carina Nebula, Webb': 'e.g. Saturn, Carina Nebula, Webb', 'Suchen': 'Search',
  'Wähle, welche öffentlich zugänglichen Archive die App nutzen soll. Die Auswahl wird auf diesem Gerät gespeichert.':
    'Choose which public archives the app should use. Your choice is saved on this device.',
  'NASA-API-Schlüssel': 'NASA API key',
  '(optional, sonst gilt das Limit des Demo-Schlüssels; kostenlos auf api.nasa.gov)': '(optional; otherwise the demo key’s limit applies; free at api.nasa.gov)',
  'Breite': 'Latitude', 'Länge': 'Longitude', 'Aktuelle Position verwenden': 'Use current position', 'Übernehmen': 'Apply',
  'Anzeige': 'Display', 'Teleskop-Modus beim Heranzoomen': 'Telescope mode when zooming in',
  'Ab etwa 20° Bildfeld blendet die App echte Teleskopaufnahmen der Himmelsregion ein und zeigt Aufnahmen des Objekts in der Bildmitte.':
    'Below a field of view of about 20°, the app overlays real telescope images of the sky region and shows images of the object in the center.',
  'Teleskop-Ebene': 'Telescope layer', 'Automatisch (beste verfügbare)': 'Automatic (best available)',
  'Grenzgröße Sterne': 'Limiting star magnitude', 'Kompass-Korrektur im AR-Modus': 'Compass correction in AR mode',
  'Fünfzehn eigene ruhige Stücke als filmische Klanglandschaften: Filzklavier, Cello, ferne Trompeten und Posaunen und Frauenchor über ruhigen elektronischen Flächen, meist aus Aufnahmen echter Instrumente. „Drift“ ist ein 20 Minuten langes Ambient-Stück mit Klangschale, Metallophon, Filzklavier und Frauenchor; „Erde“ verbindet dieselbe Klangwelt mit gedämpften Streichern und Solo-Cello. In „Ferne Station“ ruft ein einsames Funksignal, „Heliopause“ bewegt sich in langen Wellen aus Sonnenwind, „Dämmerung auf Europa“ ist ein einziger Sonnenaufgang über Eis, „Erdlicht“ ein kleines Lied für Klavier und Cello, und in „Weißer Zwerg“ kehrt dieselbe Basslinie immer wieder. „Lichtminuten“ dauert so lange wie das Licht von der Sonne zur Erde: Nach 3:13 Minuten erreicht es Merkur, nach 6:01 Venus und nach 8:19 die Erde. In „Langsamer Orbit“ hat jede Stimme ihre eigene Umlaufbahn, „Kleine Welt“ umrundet einen winzigen Planeten, jede Runde dauert genau eine Minute und führt vom Morgen durch die Nacht bis zum Abend, und in „Leuchtfeuer“ streicht alle zehn Sekunden ein Lichtkegel aus fernen Bläsern vorbei. In „Sternwarte“ spielen echte Sterne die Melodie: Es erklingt der Himmel über Berlin in der Silvesternacht 2026, rote Riesen wie Beteigeuze als ferne Bläser und Sirius kurz nach Mitternacht als Höhepunkt. „Pulsar“ ist rein elektronisch, sein Grundschlag ist die Drehung des Pulsars B0329+54 (einmal alle 0,71 Sekunden). In „Ereignishorizont“ fällt ein Ruf in ein Schwarzes Loch: Draußen kommt er jedes Mal langsamer und dunkler an, bis der letzte Ton stehen bleibt. „Resonanz“ ist ein kreisendes Klavierstück: Die Hände spielen drei gegen zwei, so wie Neptun dreimal um die Sonne läuft, während Pluto zwei Runden schafft. Darunter kann leise ein tiefes Hintergrundrauschen laufen (Schiffsbrummen, live erzeugt); es ist kein eigenes Stück und wird nur mit seinem Knopf im Player an- und ausgeschaltet. Musik und Rauschen steuerst du mit dem Player oben rechts. Die Stücke werden beim Abspielen geladen (je etwa 5 bis 10 MB, „Drift“ 21 MB). Tippe auf ein Stück, um es sofort zu hören. Klänge: BBC Symphony Orchestra Discover, Spitfire Originals und LABS (Spitfire Audio), in allen Stücken außer „Drift“, „Erde“ und „Pulsar“ außerdem „Lea Bertucci – Acoustic Shadows“ (SA Recordings, Spitfire Audio). „Pulsar“ kommt ganz ohne Aufnahmen aus.':
    'Fifteen original calm pieces as cinematic soundscapes: felt piano, cello, distant trumpets and trombones and women’s choir over calm electronic textures, mostly from recordings of real instruments. “Drift” is a 20-minute ambient piece with singing bowl, metallophone, felt piano and women’s choir; “Earth” blends the same sound world with muted strings and solo cello. In “Distant Station” a lonely radio signal calls, “Heliopause” moves in long waves of solar wind, “Dawn on Europa” is a single sunrise over ice, “Earthshine” a small song for piano and cello, and in “White Dwarf” the same bass line keeps returning. “Light Minutes” lasts as long as light takes from the Sun to Earth: it reaches Mercury after 3:13 minutes, Venus after 6:01 and Earth after 8:19. In “Slow Orbit” every voice has its own orbit, “Small World” circles a tiny planet, each lap lasting exactly one minute and leading from morning through the night to evening, and in “Beacon” a beam of light made of distant brass sweeps past every ten seconds. In “Observatory” real stars play the melody: you hear the sky over Berlin on New Year’s Eve 2026, with red giants such as Betelgeuse as distant brass and Sirius shortly after midnight as the high point. “Pulsar” is purely electronic, its beat is the rotation of pulsar B0329+54 (once every 0.71 seconds). In “Event Horizon” a call falls into a black hole: outside it arrives slower and darker each time, until the last note stands still. “Resonance” is a circling piano piece: the hands play three against two, just as Neptune orbits the Sun three times while Pluto completes two laps. Underneath, a quiet, deep background hum can play (a ship’s hum, generated live); it is not a track of its own and is switched on and off only with its button in the player. Control music and hum with the player at the top right. Pieces load while playing (about 5 to 10 MB each, “Drift” 21 MB). Tap a piece to hear it right away. Sounds: BBC Symphony Orchestra Discover, Spitfire Originals and LABS (Spitfire Audio), in all pieces except “Drift”, “Earth” and “Pulsar” also “Lea Bertucci – Acoustic Shadows” (SA Recordings, Spitfire Audio). “Pulsar” uses no recordings at all.',
  'Musik abspielen': 'Play music', 'Voriges Stück': 'Previous track', 'Musik aus': 'Music off', 'Hintergrundrauschen an/aus': 'Background hum on/off',
  'Musik starten': 'Start music', 'Nächstes Stück': 'Next piece', 'Ablauf': 'Playback',
  'Mit Ruhephasen': 'With quiet phases', 'Ohne Ruhephasen': 'Without quiet phases', 'Lautstärke': 'Volume',
  'Scanne die Umgebung einmal mit einer LiDAR-Scan-App (z. B. Polycam oder 3d Scanner App) und exportiere sie als GLB, OBJ oder PLY. Stell dich beim Scannen-Start an den Beobachtungsplatz.':
    'Scan your surroundings once with a LiDAR scanning app (e.g. Polycam or 3d Scanner App) and export it as GLB, OBJ or PLY. Stand at your observing spot when you start the scan.',
  'Scan importieren': 'Import scan', 'Hochachse': 'Up axis', 'Z (PLY, manche Apps)': 'Z (PLY, some apps)',
  'Einheit': 'Unit', 'Meter': 'Meters', 'Zentimeter': 'Centimeters', 'Millimeter': 'Millimeters',
  'Nordrichtung des Scans': 'North direction of the scan', 'Augenhöhe': 'Eye height', 'Scan entfernen': 'Remove scan',
  'Über': 'About',
  'Sterndaten: Yale/HYG über d3-celestial (BSD-Lizenz). Positionen von Sonne, Mond und Planeten: Astronomy Engine (MIT). 3D: three.js (MIT). Teleskop-Viewer: Aladin Lite (CDS Straßburg). Bilder: jeweils angegebene Quelle; NASA-Bilder sind in der Regel gemeinfrei, Rechte Dritter sind beim Bild vermerkt.':
    'Star data: Yale/HYG via d3-celestial (BSD license). Positions of Sun, Moon and planets: Astronomy Engine (MIT). 3D: three.js (MIT). Telescope viewer: Aladin Lite (CDS Strasbourg). Images: source as stated; NASA images are generally in the public domain, third-party rights are noted with the image.',
  'Himmelsdurchmusterung': 'Sky survey',
  'Ich-Perspektive': 'First person', 'Standort im Scan setzen': 'Set location in scan', 'Zur Himmelskarte': 'To sky map',
  'Reise wird vorbereitet': 'Preparing the journey',
  'Sprache · Language': 'Language · Sprache', 'Automatisch (Gerätesprache)': 'Automatic (device language)',
};
export function translateDom(root = document.body) {
  if (!EN) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const s = n.nodeValue.trim(); if (!s) continue;
    const e = HTML_EN[s.replace(/\s+/g, ' ')];
    if (e) n.nodeValue = n.nodeValue.replace(s, e);
  }
  for (const el of root.querySelectorAll('[title],[aria-label],[placeholder]'))
    for (const a of ['title', 'aria-label', 'placeholder']) { const v = el.getAttribute(a); if (v && HTML_EN[v]) el.setAttribute(a, HTML_EN[v]); }
  const d = document.querySelector('meta[name=description]');
  if (d) d.content = 'The current night sky at your location with AR mode, time travel, LiDAR surroundings and public telescope images.';
}

// Namen im Katalog: auf Englisch englische Namen anzeigen (Feld 'de' bzw. Index 4 ist der Anzeigename),
// die deutschen bleiben für Suche und Wikipedia erhalten (wde bzw. Index 8).
export function localizeCatalog(c) {
  if (!EN) return c;
  for (const s of c.stars) { s[8] = s[4]; if (s[7]) s[4] = s[7]; }
  for (const k of c.cons) { k.wde = k.de; k.de = k.la; }
  for (const d of c.dso) { d.wde = d.de; d.de = d.en || ''; }
  return c;
}

// Monde: intern deutsche Namen (Schlüssel für Texte und Bahndaten), angezeigt in der App-Sprache
const MOON_EN = { Ganymed: 'Ganymede', Kallisto: 'Callisto', Mond: 'Moon' };
export const moonName = n => (EN && MOON_EN[n]) || n;
// Kleinkörper aus data/minor.json: Anzeigename 'de' in der App-Sprache, deutscher Name bleibt in 'wde'
export function localizeMinor(list) { if (EN) for (const o of list) { o.wde = o.de; o.de = o.en || o.de; } return list; }
