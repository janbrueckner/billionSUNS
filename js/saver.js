// Bildschirmschoner „Reise“: sehr langsame Fahrten durch Kosmos, Sonnensystem, Planetensysteme,
// Teleskopaufnahmen und den Himmel am Standort. Alles an echten Orten zu echten Zeiten,
// Bewegung durch Kamera und Zeitraffer. Aufnahmen und Kamerawege werden zufällig gezogen,
// so dass sich kein Bild wiederholt. Die Ansichten selbst stellt app.js über `env` bereit.
import * as THREE from 'three';
import { Frame, raDecToVec, vecToAltAz, dirName } from './astro.js';
import { tl, EN, LOC, moonName } from './i18n.js';
import { DeepImage, DEPTH as DEPTH_HINT } from './deepimage.js';

const D2R = Math.PI / 180, AU = 149597870.7, LY_KPC = 3261.56;
const FADE = 2600;                     // Überblendung über Schwarz (ms), nur am Anfang und wenn kein Standbild möglich ist
const XFADE = 2800;                    // Überblendung vom Standbild der letzten Einstellung (ms)
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const sgn = () => (Math.random() < 0.5 ? -1 : 1);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpLog = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);       // weich an beiden Enden
const clamp01 = t => Math.max(0, Math.min(1, t));
const de = (x, d = 0) => x.toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtD = d => d.toLocaleString(LOC, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const lightTime = km => { const s = km / 299792.458; return s < 90 ? de(s, 1) + ' s' : s < 5400 ? de(s / 60, 0) + ' min' : de(s / 3600, 1) + ' h'; };
const rateText = x => x >= 86400 ? tl(`Zeitraffer ${de(x / 86400, x < 864000 ? 1 : 0)} Tage/s`, `time-lapse ${de(x / 86400, x < 864000 ? 1 : 0)} days/s`) : tl(`Zeitraffer ${de(x, 0)}×`, `time-lapse ${de(x, 0)}×`);

// Ziehen ohne Zurücklegen: erst wenn alles einmal dran war, wird neu gemischt
class Bag {
  constructor(items) { this.items = items; this.q = []; this.last = null; }
  next() {
    if (!this.q.length) {
      this.q = this.items.slice().sort(() => Math.random() - 0.5);
      if (this.q.length > 1 && this.q[0] === this.last) this.q.push(this.q.shift());
    }
    return (this.last = this.q.shift());
  }
}

// ---------- Kamera: Umlauf um ein Ziel mit Achse „up“ ----------
const REF = new THREE.Vector3();
function orbitPos(out, T, up, az, el, d, ref) {
  const e1 = REF.copy(ref).addScaledVector(up, -ref.dot(up));
  if (e1.lengthSq() < 1e-8) e1.set(1, 0, 0).addScaledVector(up, -up.x);
  e1.normalize();
  const e2 = new THREE.Vector3().crossVectors(up, e1);
  const ce = Math.cos(el);
  return out.copy(T).addScaledVector(e1, ce * Math.cos(az) * d).addScaledVector(e2, ce * Math.sin(az) * d).addScaledVector(up, Math.sin(el) * d);
}
// Kameraweg für eine Einstellung: Drehung, Höhe und Abstand gleiten gemeinsam, die Kamera ist immer in Bewegung.
// Dazu einmal je Einstellung eine Zoomfahrt: entweder fährt die Kamera irgendwann deutlich heran, oder sie beginnt
// nah und zieht sich zurück (zoom). Zeitpunkt und Stärke sind zufällig.
function zoomEvent(o = {}) {
  const inward = o.inward ?? Math.random() < 0.6, f = o.f ?? rnd(0.45, 0.62);
  const t0 = inward ? rnd(0.22, 0.5) : rnd(0.12, 0.4), len = rnd(0.2, 0.3);
  const [a, b] = inward ? [1, f] : [f, 1];
  return t => lerpLog(a, b, smooth(clamp01((t - t0) / len)));
}
function path(dur, o) {
  const az0 = o.az ?? rnd(0, Math.PI * 2), daz = (o.daz ?? rnd(0.3, 0.6)) * 1.35 * sgn();
  const el0 = o.el0 * D2R, el1 = (o.el1 ?? o.el0) * D2R;
  const zoom = o.push === 1 ? (() => 1) : zoomEvent();
  return t => ({ az: az0 + daz * t, el: lerp(el0, el1, smooth(t)), d: lerpLog(o.d0, o.d1, t) * zoom(t) });
}

// Zusätzliches Heranfahren gegen Ende, mit Wahrscheinlichkeit p
function pushIn(p) {
  const k = Math.random() < p ? rnd(0.5, 0.7) : 1, t0 = rnd(0.86, 0.9);
  return t => lerpLog(1, k, smooth(clamp01((t - t0) / (1 - t0))));
}

// ---------- Teleskopaufnahmen (J2000, Grad) ----------
// fov: Bildfeld in Grad. dist: nur wo gut belegt.
const IMAGES = [
  { n: 'Andromedagalaxie · M31', ra: 10.6847, dec: 41.2690, fov: 3.4, dist: 'rund 2,5 Mio. Lichtjahre', k: 'Galaxie' },
  { n: 'Dreiecksgalaxie · M33', ra: 23.4621, dec: 30.6599, fov: 1.1, dist: 'rund 2,7 Mio. Lichtjahre', k: 'Galaxie' },
  { n: 'Whirlpool-Galaxie · M51', ra: 202.4696, dec: 47.1952, fov: 0.24, k: 'Galaxie' },
  { n: 'Bodes Galaxie · M81 und Zigarrengalaxie · M82', ra: 148.93, dec: 69.37, fov: 1.0, dist: 'rund 12 Mio. Lichtjahre', k: 'Galaxienpaar' },
  { n: 'Zigarrengalaxie · M82', ra: 148.9685, dec: 69.6797, fov: 0.16, dist: 'rund 12 Mio. Lichtjahre', k: 'Galaxie' },
  { n: 'Sombrerogalaxie · M104', ra: 189.9976, dec: -11.6231, fov: 0.16, k: 'Galaxie' },
  { n: 'Feuerradgalaxie · M101', ra: 210.8024, dec: 54.3488, fov: 0.42, dist: 'rund 21 Mio. Lichtjahre', k: 'Galaxie' },
  { n: 'Sculptor-Galaxie · NGC 253', ra: 11.888, dec: -25.2883, fov: 0.6, k: 'Galaxie' },
  { n: 'Centaurus A · NGC 5128', ra: 201.3651, dec: -43.0191, fov: 0.42, k: 'Radiogalaxie' },
  { n: 'M87 im Virgo-Haufen', ra: 187.7059, dec: 12.3911, fov: 0.5, dist: 'rund 53 Mio. Lichtjahre', k: 'Riesengalaxie' },
  { n: 'Stephans Quintett', ra: 339.0125, dec: 33.9600, fov: 0.07, k: 'Galaxiengruppe' },
  { n: 'Große Magellansche Wolke', ra: 80.8942, dec: -69.7561, fov: 9, dist: 'rund 160 000 Lichtjahre', k: 'Begleitgalaxie' },
  { n: 'Tarantelnebel', ra: 84.6766, dec: -69.1009, fov: 0.6, dist: 'rund 160 000 Lichtjahre', k: 'Sternentstehung' },
  { n: 'Orionnebel · M42', ra: 83.8221, dec: -5.3911, fov: 1.2, dist: 'rund 1350 Lichtjahre', k: 'Sternentstehung' },
  { n: 'Pferdekopf- und Flammennebel', ra: 85.30, dec: -2.20, fov: 1.5, dist: 'rund 1400 Lichtjahre', k: 'Dunkelwolke' },
  { n: 'Plejaden · M45', ra: 56.75, dec: 24.1167, fov: 2.2, dist: 'rund 440 Lichtjahre', k: 'Sternhaufen' },
  { n: 'Krebsnebel · M1', ra: 83.6331, dec: 22.0145, fov: 0.12, dist: 'rund 6500 Lichtjahre', k: 'Supernova-Überrest' },
  { n: 'Adlernebel · M16', ra: 274.70, dec: -13.80, fov: 0.9, dist: 'rund 7000 Lichtjahre', k: 'Sternentstehung' },
  { n: 'Säulen der Schöpfung · M16', ra: 274.7125, dec: -13.8333, fov: 0.05, dist: 'rund 7000 Lichtjahre', k: 'Sternentstehung' },
  { n: 'Lagunennebel · M8', ra: 270.925, dec: -24.38, fov: 1.2, k: 'Sternentstehung' },
  { n: 'Trifidnebel · M20', ra: 270.6208, dec: -23.0333, fov: 0.5, k: 'Sternentstehung' },
  { n: 'Carinanebel', ra: 161.265, dec: -59.8667, fov: 2.6, dist: 'rund 7500 Lichtjahre', k: 'Sternentstehung' },
  { n: 'Rosettennebel', ra: 98.0, dec: 5.0, fov: 1.6, k: 'Sternentstehung' },
  { n: 'Nordamerikanebel', ra: 314.75, dec: 44.33, fov: 3.4, k: 'Emissionsnebel' },
  { n: 'Herznebel', ra: 38.2, dec: 61.45, fov: 1.6, k: 'Emissionsnebel' },
  { n: 'Cirrusnebel', ra: 312.75, dec: 30.7, fov: 3.6, k: 'Supernova-Überrest' },
  { n: 'Ringnebel · M57', ra: 283.3963, dec: 33.0292, fov: 0.06, k: 'Planetarischer Nebel' },
  { n: 'Hantelnebel · M27', ra: 299.9017, dec: 22.7211, fov: 0.26, k: 'Planetarischer Nebel' },
  { n: 'Helixnebel', ra: 337.4108, dec: -20.8372, fov: 0.45, dist: 'rund 650 Lichtjahre', k: 'Planetarischer Nebel' },
  { n: 'Südlicher Ringnebel · NGC 3132', ra: 151.7571, dec: -40.4364, fov: 0.03, k: 'Planetarischer Nebel' },
  { n: 'Herkuleshaufen · M13', ra: 250.4235, dec: 36.4613, fov: 0.32, dist: 'rund 22 000 Lichtjahre', k: 'Kugelsternhaufen' },
  { n: 'Omega Centauri', ra: 201.6970, dec: -47.4795, fov: 0.8, dist: 'rund 17 000 Lichtjahre', k: 'Kugelsternhaufen' },
  { n: '47 Tucanae', ra: 6.0236, dec: -72.0813, fov: 0.7, dist: 'rund 15 000 Lichtjahre', k: 'Kugelsternhaufen' },
  // Weitwinkel: die Milchstraße als Band (Mellinger-Panorama)
  { n: 'Zentrum der Milchstraße · Schütze', ra: 266.405, dec: -28.936, fov: 48, dist: 'rund 26 000 Lichtjahre', k: 'Milchstraße' },
  { n: 'Milchstraße im Schwan', ra: 305.0, dec: 40.0, fov: 42, k: 'Milchstraße' },
  { n: 'Milchstraße bei Kiel des Schiffs und Kreuz des Südens', ra: 175.0, dec: -60.0, fov: 46, k: 'Milchstraße' },
  { n: 'Orion und Wintermilchstraße', ra: 86.0, dec: 2.0, fov: 40, k: 'Milchstraße' },
  { n: 'Milchstraße in Kassiopeia und Perseus', ra: 30.0, dec: 60.0, fov: 44, k: 'Milchstraße' },
  { n: 'Rho Ophiuchi und Antares', ra: 247.0, dec: -25.0, fov: 22, k: 'Milchstraße' },
];
// Pressebilder aus dem NASA-Bildarchiv (images.nasa.gov), nur hochauflösende Originale: aus der Originaldatei
// verkleinert auf höchstens das Doppelte von 1920 × 1080 (data/photos, siehe tools/photos.py). NASA-Material ist
// gemeinfrei; Hubble-Bilder sind gemeinsame Veröffentlichungen von NASA und ESA. Diese Bilder darf auch die Sendung zeigen.
// tags: Hinweise, die im Lauf der Einstellung in Rot direkt am Objekt erscheinen, mit einer Linie dorthin.
// x, y: Lage im Bild (Anteil von Breite und Höhe), h: Überschrift, t: Text
const HST = 'NASA, ESA, STScI (Hubble)';
const T = (x, y, hde, hen, tde, ten) => ({ x, y, h: tl(hde, hen), t: tl(tde, ten) });
// Nur Hinweise mit exakten, belegten Angaben (Quelle: die Bildbeschreibungen der NASA im Bildarchiv bzw. die Pressemitteilungen
// zum Bild); Bilder ohne solche Angaben zeigen keine Hinweise.
const PHOTOS = [
  { f: 'hst-e000842', n: 'Säulen der Schöpfung im Infrarot · M16', k: 'Sternentstehung · Hubble', c: HST, ra: 274.7125, dec: -13.8333, dist: 'rund 7000 Lichtjahre',
    // NASA 2015: „The towering pillars are about 5 light-years tall“
    tags: [T(.37, .40, 'Säule aus Gas und Staub', 'Pillar of gas and dust', 'Rund 5 Lichtjahre hoch', 'About 5 light-years tall')] },
  { f: 'hst-e002076', n: 'Mystic Mountain im Carinanebel', k: 'Sternentstehung · Hubble', c: HST, ra: 161.0, dec: -59.9, dist: 'rund 7500 Lichtjahre',
    tags: [T(.56, .12, 'Jet HH 902', 'Jet HH 902', 'Ein neugeborener Stern stößt Gas mit Hunderten Kilometern pro Sekunde aus', 'A newborn star ejects gas at hundreds of miles per second'),
      T(.45, .33, 'Säule', 'Pillar', 'Rund 3 Lichtjahre hoch, aus kaltem Gas und Staub', 'About 3 light-years tall, made of cold gas and dust')] },
  { f: 'hst-e001955', n: 'Im Herzen des Lagunennebels · M8', k: 'Sternentstehung · Hubble', c: HST, ra: 270.925, dec: -24.38,
    tags: [T(.25, .45, 'Lagunennebel · M8', 'Lagoon Nebula · M8', 'Sternentstehungsgebiet, über 100 Lichtjahre groß, 4000 bis 5000 Lichtjahre entfernt', 'A star-forming region over 100 light-years across, 4,000 to 5,000 light-years away')] },
  { f: 'pia14415', n: 'Tarantelnebel', k: 'Große Magellansche Wolke · Hubble, Chandra, Spitzer', c: 'NASA, ESA, CXC, JPL-Caltech, STScI', ra: 84.6766, dec: -69.1009, dist: 'rund 160 000 Lichtjahre',
    tags: [T(.28, .44, '30 Doradus', '30 Doradus', 'Eines der größten Sternentstehungsgebiete nahe der Milchstraße', 'One of the largest star-forming regions close to the Milky Way'),
      T(.45, .83, 'Röntgenlicht · Chandra', 'X-rays · Chandra', 'Blau: Gas mit Millionen Grad, aufgeheizt von Sternwinden und Supernovae', 'Blue: gas at millions of degrees, heated by stellar winds and supernovae')] },
  { f: 'hst-e002039', n: 'Blasen und junge Sterne · N11', k: 'Große Magellansche Wolke · Hubble', c: HST, ra: 74.2, dec: -66.4, dist: 'rund 160 000 Lichtjahre',
    tags: [T(.53, .28, 'N11', 'N11', 'Über 1000 Lichtjahre groß, das zweitgrößte Sternentstehungsgebiet der Großen Magellanschen Wolke', 'Over 1,000 light-years across, the second-largest star-forming region in the Large Magellanic Cloud'),
      T(.69, .84, 'Drei Generationen', 'Three generations', 'Drei Sterngenerationen nacheinander, jede weiter außen, haben die Gasschalen geformt', 'Three successive generations of stars, each farther out, blew these shells of gas')] },
  { f: 'hst-e002154', n: 'Balkenspiralgalaxie NGC 1300', k: 'Galaxie · Hubble', c: HST, ra: 49.9208, dec: -19.4111,
    tags: [T(.49, .46, 'Kern', 'Core', 'Darin eine eigene Spirale, rund 3300 Lichtjahre groß', 'Inside: its own spiral, about 3,300 light-years across')] },
  { f: 'pia25433', n: 'Adlernebel im Infrarot · M16', k: 'Sternentstehung · WISE', c: 'NASA, JPL-Caltech (WISE)', ra: 274.70, dec: -13.80, dist: 'rund 5700 Lichtjahre' },
  { f: 'hst-e000117', n: 'Spiralgalaxie NGC 1448', k: 'Galaxie · Hubble', c: HST, ra: 56.133, dec: -44.644, dist: 'rund 50 Mio. Lichtjahre' },
  { f: 'pia15226', n: 'Sombrerogalaxie · M104', k: 'Galaxie · Hubble', c: 'NASA, STScI, AURA (Hubble)', ra: 189.9976, dec: -11.6231,
    tags: [T(.29, .52, 'Staubring', 'Dust ring', 'Wir sehen ihn nur 6° über seiner Ebene', 'We see it from just 6° above its plane'),
      T(.50, .47, 'Zentrum', 'Core', 'Ein Schwarzes Loch von rund einer Milliarde Sonnenmassen', 'A black hole of about a billion solar masses')] },
  { f: 'pia03606', n: 'Krebsnebel · M1', k: 'Supernova-Überrest · Hubble', c: 'NASA, ESA, JPL, Arizona State Univ. (Hubble)', ra: 83.6331, dec: 22.0145, dist: 'rund 6500 Lichtjahre',
    tags: [T(.50, .50, 'Pulsar', 'Pulsar', 'Ein Neutronenstern, der sich 30-mal pro Sekunde dreht', 'A neutron star spinning 30 times a second'),
      T(.18, .68, 'Fäden', 'Filaments', 'Gas der Sternexplosion, die im Jahr 1054 am Himmel erschien', 'Gas from the star explosion seen in the sky in 1054'),
      T(.62, .36, 'Blaues Leuchten', 'Blue glow', 'Elektronen, fast lichtschnell, auf Spiralbahnen um Magnetfeldlinien', 'Electrons at nearly the speed of light, spiraling around magnetic field lines')] },
  { f: 'hst-e000158', n: 'Spiralgalaxie NGC 3274', k: 'Galaxie · Hubble', c: HST, ra: 158.07, dec: 27.67, dist: 'über 20 Mio. Lichtjahre',
    tags: [T(.50, .47, 'NGC 3274', 'NGC 3274', 'Entdeckt 1783 von Wilhelm Herschel', 'Discovered by William Herschel in 1783'),
      T(.905, .085, 'PGC 213714', 'PGC 213714', 'Eine Galaxie, viel weiter entfernt als NGC 3274', 'A galaxy much farther away than NGC 3274')] },
  { f: 'hst-e000097', n: 'NGC 4302 und NGC 4298', k: 'Spiralgalaxien · Hubble', c: HST, ra: 185.43, dec: 14.60,
    tags: [T(.25, .50, 'NGC 4302', 'NGC 4302', 'Neigung 90°: genau von der Kante gesehen', 'Inclination 90°: seen exactly edge-on'),
      T(.75, .36, 'NGC 4298', 'NGC 4298', 'Neigung 70°', 'Inclination 70°')] },
  { f: 'hst-e001033', n: 'Galaxienhaufen SDSS J1531+3414', k: 'Gravitationslinse · Hubble', c: HST, ra: 232.79, dec: 34.24,
    tags: [T(.585, .30, 'Gravitationslinse', 'Gravitational lens', 'Blaue Bögen: Licht ferner Galaxien, von der Schwerkraft verbogen', 'Blue arcs: light from distant galaxies, bent by gravity'),
      T(.51, .37, 'Perlenkette', 'String of pearls', '100 000 Lichtjahre lang, junge Sternhaufen im Abstand von je 3000 Lichtjahren', '100,000 light-years long, young star clusters spaced 3,000 light-years apart')] },
  { f: 'pia01322', n: 'Im Herzen des Orionnebels', k: 'Sternentstehung · Spitzer und Hubble', c: 'NASA, JPL-Caltech, STScI', ra: 83.8221, dec: -5.3911, dist: 'rund 1500 Lichtjahre',
    tags: [T(.43, .44, 'Trapez · θ¹ Orionis', 'Trapezium · θ¹ Orionis', 'Vier junge, massereiche Sterne bringen den Nebel zum Leuchten', 'Four young, massive stars light up the nebula')] },
  { f: 'hst-e002063', n: 'Sternentstehungsgebiet NGC 2467', k: 'Sternentstehung · Hubble', c: HST, ra: 118.17, dec: -26.40,
    tags: [T(.432, .277, 'Stern', 'Star', 'Von diesem einen Stern stammt der größte Teil der Strahlung, die den Nebel leuchten lässt', 'Most of the radiation lighting up the nebula comes from this single star')] },
  { f: 'pia13448', n: 'Flammennebel und Pferdekopf', k: 'Orion-Molekülwolke · WISE', c: 'NASA, JPL-Caltech, UCLA (WISE)', ra: 85.30, dec: -2.20 },
  { f: 'pia18905', n: 'Pferdekopfnebel im Infrarot', k: 'Dunkelwolke · Spitzer', c: 'NASA, JPL-Caltech (Spitzer)', ra: 85.2458, dec: -2.4583, dist: 'rund 1400 Lichtjahre' },
];
// Parallaxen der hellsten Sterne (mas, Fehler): Hipparcos-Neubearbeitung (van Leeuwen 2007, VizieR I/311), Alpha Centauri
// A und B nach Kervella et al. 2016. Sterne mit mehr als 10 % Fehler (Beteigeuze, Antares, Deneb) fehlen.
const PLX = { 32349: [379.21, 1.58], 30438: [10.55, .56], 69673: [88.83, .54], 71683: [747.17, .61], 71681: [747.17, .61], 91262: [130.23, .36], 24608: [76.20, .46],
  24436: [3.78, .34], 37279: [284.56, 1.26], 7588: [23.39, .57], 68702: [8.32, .50], 97649: [194.95, .57], 60718: [10.13, .50], 21421: [48.94, .77], 65474: [13.06, .70],
  37826: [96.54, .27], 113368: [129.81, .47], 62434: [11.71, .98], 49669: [41.13, .35], 33579: [8.05, .14], 36850: [64.12, 3.75], 61084: [36.83, .18] };

// Englische Fassung der Bildtexte (Titel n, Art k, Zusatzangaben more); Entfernungen werden umgerechnet
const SV_EN = {
  'Andromedagalaxie · M31': 'Andromeda Galaxy · M31', 'Dreiecksgalaxie · M33': 'Triangulum Galaxy · M33', 'Whirlpool-Galaxie · M51': 'Whirlpool Galaxy · M51',
  'Bodes Galaxie · M81 und Zigarrengalaxie · M82': 'Bode’s Galaxy · M81 and Cigar Galaxy · M82', 'Zigarrengalaxie · M82': 'Cigar Galaxy · M82', 'Sombrerogalaxie · M104': 'Sombrero Galaxy · M104',
  'Feuerradgalaxie · M101': 'Pinwheel Galaxy · M101', 'Sculptor-Galaxie · NGC 253': 'Sculptor Galaxy · NGC 253', 'M87 im Virgo-Haufen': 'M87 in the Virgo Cluster', 'Stephans Quintett': 'Stephan’s Quintet',
  'Große Magellansche Wolke': 'Large Magellanic Cloud', 'Tarantelnebel': 'Tarantula Nebula', 'Orionnebel · M42': 'Orion Nebula · M42', 'Pferdekopf- und Flammennebel': 'Horsehead and Flame Nebulae',
  'Plejaden · M45': 'Pleiades · M45', 'Krebsnebel · M1': 'Crab Nebula · M1', 'Adlernebel · M16': 'Eagle Nebula · M16', 'Säulen der Schöpfung · M16': 'Pillars of Creation · M16',
  'Lagunennebel · M8': 'Lagoon Nebula · M8', 'Trifidnebel · M20': 'Trifid Nebula · M20', 'Carinanebel': 'Carina Nebula', 'Rosettennebel': 'Rosette Nebula', 'Nordamerikanebel': 'North America Nebula',
  'Herznebel': 'Heart Nebula', 'Cirrusnebel': 'Veil Nebula', 'Ringnebel · M57': 'Ring Nebula · M57', 'Hantelnebel · M27': 'Dumbbell Nebula · M27', 'Helixnebel': 'Helix Nebula',
  'Südlicher Ringnebel · NGC 3132': 'Southern Ring Nebula · NGC 3132', 'Herkuleshaufen · M13': 'Hercules Cluster · M13',
  'Zentrum der Milchstraße · Schütze': 'Center of the Milky Way · Sagittarius', 'Milchstraße im Schwan': 'Milky Way in Cygnus', 'Milchstraße bei Kiel des Schiffs und Kreuz des Südens': 'Milky Way near Carina and the Southern Cross',
  'Orion und Wintermilchstraße': 'Orion and the winter Milky Way', 'Milchstraße in Kassiopeia und Perseus': 'Milky Way in Cassiopeia and Perseus', 'Rho Ophiuchi und Antares': 'Rho Ophiuchi and Antares',
  'Galaxie': 'Galaxy', 'Galaxienpaar': 'Galaxy pair', 'Radiogalaxie': 'Radio galaxy', 'Riesengalaxie': 'Giant galaxy', 'Galaxiengruppe': 'Galaxy group', 'Begleitgalaxie': 'Satellite galaxy',
  'Sternentstehung': 'Star formation', 'Dunkelwolke': 'Dark cloud', 'Sternhaufen': 'Star cluster', 'Supernova-Überrest': 'Supernova remnant', 'Emissionsnebel': 'Emission nebula',
  'Planetarischer Nebel': 'Planetary nebula', 'Kugelsternhaufen': 'Globular cluster', 'Milchstraße': 'Milky Way',
  'Säulen der Schöpfung im Infrarot · M16': 'Pillars of Creation in infrared · M16', 'Sternentstehung · Hubble': 'Star formation · Hubble', 'Adlernebel · Sternbild Schlange': 'Eagle Nebula · constellation Serpens',
  'Infrarotlicht durchdringt den Staub': 'Infrared light penetrates the dust', 'Mystic Mountain im Carinanebel': 'Mystic Mountain in the Carina Nebula', 'Säule aus kaltem Gas und Staub': 'Pillar of cold gas and dust',
  'Sternbild Kiel des Schiffs': 'Constellation Carina', 'Aufnahme zum 20. Jahrestag von Hubble · 2010': 'Image for Hubble’s 20th anniversary · 2010', 'Im Herzen des Lagunennebels · M8': 'In the heart of the Lagoon Nebula · M8',
  'Junge heiße Sterne formen Gas und Staub': 'Young hot stars sculpt gas and dust', 'Sternbild Schütze': 'Constellation Sagittarius', 'Große Magellansche Wolke · Hubble, Chandra, Spitzer': 'Large Magellanic Cloud · Hubble, Chandra, Spitzer',
  'Röntgenlicht · Chandra': 'X-rays · Chandra', 'Sichtbares Licht · Hubble': 'Visible light · Hubble', 'Sternbild Schwertfisch': 'Constellation Dorado', 'Blasen und junge Sterne · N11': 'Bubbles and young stars · N11',
  'Große Magellansche Wolke · Hubble': 'Large Magellanic Cloud · Hubble', 'Sternentstehungsgebiet LHA 120-N 11': 'Star-forming region LHA 120-N 11', 'Eine der größten Hubble-Aufnahmen eines Sternentstehungsgebiets': 'One of Hubble’s largest images of a star-forming region',
  'Begleitgalaxie der Milchstraße': 'Satellite galaxy of the Milky Way', 'Balkenspiralgalaxie NGC 1300': 'Barred spiral galaxy NGC 1300', 'Galaxie · Hubble': 'Galaxy · Hubble', 'Balken aus Sternen mit zwei großen Spiralarmen': 'Bar of stars with two large spiral arms',
  'Sternbild Eridanus': 'Constellation Eridanus', 'Adlernebel im Infrarot · M16': 'Eagle Nebula in infrared · M16', 'Sternentstehung · WISE': 'Star formation · WISE', 'Die ganze Wolke um die Säulen der Schöpfung': 'The whole cloud around the Pillars of Creation',
  'Sternbild Schlange': 'Constellation Serpens', 'Spiralgalaxie NGC 1448': 'Spiral galaxy NGC 1448', 'Spiralgalaxie fast von der Kante gesehen': 'Spiral galaxy seen almost edge-on', 'Sternbild Pendeluhr': 'Constellation Horologium',
  'Am Südrand des Virgo-Galaxienhaufens': 'At the southern edge of the Virgo Cluster', 'Staubband vor dem hellen Zentrum': 'Dust lane in front of the bright center', 'Sternbild Jungfrau': 'Constellation Virgo',
  'Supernova-Überrest · Hubble': 'Supernova remnant · Hubble', 'Überrest der Supernova von 1054': 'Remnant of the supernova of 1054', 'Zusammengesetzt aus 24 Einzelaufnahmen': 'Assembled from 24 individual exposures', 'Sternbild Stier': 'Constellation Taurus',
  'Spiralgalaxie NGC 3274': 'Spiral galaxy NGC 3274', 'Fünf Filter von Ultraviolett bis Infrarot': 'Five filters from ultraviolet to infrared', 'Entdeckt 1783 von Wilhelm Herschel': 'Discovered in 1783 by William Herschel', 'Sternbild Löwe': 'Constellation Leo',
  'NGC 4302 und NGC 4298': 'NGC 4302 and NGC 4298', 'Spiralgalaxien · Hubble': 'Spiral galaxies · Hubble', 'NGC 4302 genau von der Kante': 'NGC 4302 exactly edge-on', 'NGC 4298 um 70° geneigt': 'NGC 4298 tilted by 70°',
  'Aufnahme zum 27. Jahrestag von Hubble · 2017': 'Image for Hubble’s 27th anniversary · 2017', 'Galaxienhaufen SDSS J1531+3414': 'Galaxy cluster SDSS J1531+3414', 'Gravitationslinse · Hubble': 'Gravitational lens · Hubble',
  'Blaue Bögen: verzerrte Galaxien weit dahinter': 'Blue arcs: distorted galaxies far behind', 'Kette junger Sternhaufen um zwei elliptische Galaxien': 'Chain of young star clusters around two elliptical galaxies', 'Sternbild Nördliche Krone': 'Constellation Corona Borealis',
  'Im Herzen des Orionnebels': 'In the heart of the Orion Nebula', 'Sternentstehung · Spitzer und Hubble': 'Star formation · Spitzer and Hubble', 'Infrarot · Spitzer': 'Infrared · Spitzer', 'Sternbild Orion': 'Constellation Orion',
  'Sternentstehungsgebiet NGC 2467': 'Star-forming region NGC 2467', 'Staubwolken vor leuchtendem Gas': 'Dust clouds in front of glowing gas', 'Heiße junge blaue Sterne': 'Hot young blue stars', 'Sternbild Achterdeck des Schiffs': 'Constellation Puppis',
  'Flammennebel und Pferdekopf': 'Flame Nebula and Horsehead', 'Orion-Molekülwolke · WISE': 'Orion molecular cloud · WISE', 'Flammennebel, Pferdekopfnebel und NGC 2023': 'Flame Nebula, Horsehead Nebula and NGC 2023',
  'Teil der Orion-Molekülwolke': 'Part of the Orion molecular cloud', 'Pferdekopfnebel im Infrarot': 'Horsehead Nebula in infrared', 'Dunkelwolke · Spitzer': 'Dark cloud · Spitzer', 'Spitzer-Weltraumteleskop · 2014': 'Spitzer Space Telescope · 2014',
};
const svEn = s => {
  if (!EN || s == null) return s;
  if (SV_EN[s]) return SV_EN[s];
  const m = /^(rund|über) ([\d ,]+) (Mio\. )?Lichtjahre$/.exec(s);
  if (m) return `${m[1] === 'rund' ? 'about' : 'over'} ${m[2].replace(/ /g, ',').replace(/,(\d)$/, '.$1').replace(/(\d),(\d)\b(?!\d)/, '$1.$2')} ${m[3] ? 'million ' : ''}light-years`;
  return s;
};
if (EN) for (const o of [...IMAGES, ...PHOTOS]) { o.n = svEn(o.n); o.k = svEn(o.k); o.dist = svEn(o.dist); if (o.more) o.more = o.more.map(svEn); }
const PHOTO_DIR = new URL('../data/photos/', import.meta.url);
// Reihenfolge der Ebenen: feinste zuerst
// Pan-STARRS, SDSS und Legacy zeigen Sättigungsflecken und Kachelkanten: für ruhige Bilder nur Webb, Hubble, DSS2 und Mellinger
const LAYER_ORDER = ['jwst', 'hstepo', 'dss2', 'mellinger'];
// Bildnachweis je Ebene. Die Himmelsaufnahmen erscheinen nur in der App, nicht in der Sendung: DSS2 ist nur
// nicht-kommerziell freigegeben, das Mellinger-Panorama urheberrechtlich geschützt, und die Webb-/Hubble-Ebenen des CDS
// sind Mosaike aus vielen Pressebildern über Bodenaufnahmen.
const CREDIT = { jwst: 'NASA, ESA, CSA, STScI (Webb)', hstepo: 'NASA, ESA, STScI (Hubble)', dss2: 'DSS2 · STScI, Caltech, UKSTU/AAO', mellinger: 'Axel Mellinger' };


export class Saver {
  constructor(env) {
    this.env = env; this.active = false; this.token = 0;
    this.el = document.getElementById('saver');
    this.fadeEl = this.el.querySelector('.svFade');
    this.imgBox = this.el.querySelector('.svImg');
    this.cap = this.el.querySelector('.svCap');
    this.hint = this.el.querySelector('.svHint');
    this.tagsEl = this.el.querySelector('.svTags');
    this.loadEl = this.el.querySelector('.svLoad');
    // Überblendung: das letzte Bild einer Einstellung bleibt als Standbild stehen, treibt langsam weiter und löst sich dann
    // über der nächsten auf; dazu läuft eine türkise Abtastlinie über den Schirm
    this.snap = document.createElement('canvas'); this.snap.className = 'svSnap'; this.imgBox.after(this.snap);
    this.sweep = document.createElement('div'); this.sweep.className = 'svSweep'; this.snap.after(this.sweep);
    // In der Sendung nur Pressebilder (photo), in der App zusätzlich lagerichtige Himmelsaufnahmen (image)
    // Nur frei verwendbare, hochauflösende Bilder (NASA, ESA): in App und Sendung dieselben Teleskopbilder
    this.types = new Bag(['photo', 'cosmos', 'planet', 'photo', 'galaxy', 'solar', 'photo', 'cosmosTrip', 'planet', 'photo', 'galaxy', 'sky']);
    this.bags = {
      cosmos: new Bag(['mwTop', 'mwEdge', 'mwLow', 'sun', 'sgra', 'arms', 'exo', 'magellan', 'lg', 'groups', 'lv', 'virgo', 'lan', 'web', 'univ']),
      trip: new Bag([['sun', 'mw'], ['exoall', 'mw'], ['mw', 'lg'], ['lg', 'lv'], ['lv', 'vsc'], ['vsc', 'lan'], ['lan', 'web'], ['web', 'univ'], ['sun', 'lg']]),
      planet: new Bag(['Jupiter', 'Saturn', 'Jupiter', 'Saturn', 'Mars', 'Uranus', 'Neptune', 'Pluto', 'Moon', 'Mercury', 'Venus']),
      planetMode: new Bag(['system', 'close', 'moon', 'system', 'moon']),
      // Erde und Mond sind aus der Ferne fast nur Schwarz mit Linien: in der Sendung weglassen
      solar: new Bag(env.stream ? ['inner', 'outer'] : ['inner', 'outer', 'earthMoon', 'inner', 'outer']),
      // Sendung: nur Aufnahmen mit freien Rechten (Webb, Hubble); die passen zu kleinen Bildfeldern
      image: new Bag(IMAGES),
      photo: new Bag(PHOTOS),
    };
    this.coverCache = new Map();
    // Maus, Taste oder Berührung beenden die Reise nicht, sondern blenden oben rechts Player und X ein
    this.ctl = this.el.querySelector('.svCtl');
    this.onKey = e => { e.stopPropagation(); if (e.key === 'Tab' && !this.el.classList.contains('ctl')) e.preventDefault(); this.wake(); };
    this.onMove = e => {
      if (e.pointerType !== 'mouse') return;
      const m = this.m0; this.m0 = [e.clientX, e.clientY];
      if (m && Math.hypot(e.clientX - m[0], e.clientY - m[1]) > 3) this.wake();
    };
    this.onDown = e => { if (this.ctl.contains(e.target)) { this.wake(); return; } e.preventDefault(); e.stopPropagation(); this.wake(); };
    const q = c => this.ctl.querySelector(c), M = () => this.env.music;
    q('.svClose').onclick = () => this.stop();
    q('.svPrev').onclick = () => { M() && M().prev(); this.wake(); };
    q('.svNext').onclick = () => { M() && M().next(); this.wake(); };
    q('.svHum').onclick = () => { M() && M().hum(); this.song(); this.wake(); };
    this.ctl.addEventListener('pointerenter', () => { this.overCtl = true; this.wake(); });
    this.ctl.addEventListener('pointerleave', () => { this.overCtl = false; this.wake(); });
    this.onVis = () => { if (this.active && document.visibilityState === 'visible') this.lock(); };
    this.onFs = () => { if (this.active && this.fs && !document.fullscreenElement && !document.webkitFullscreenElement) { this.fs = false; } };
  }

  // ---------- Start und Ende ----------
  start() {
    if (this.active) return;
    this.active = true; const tok = ++this.token;
    this.m0 = null; this.overCtl = false; this.startT = performance.now(); this.sleep();
    this.tagEnd(true); this.loadEl.classList.add('on');
    document.body.classList.add('saver');
    this.el.hidden = false; this.fadeEl.style.transition = 'none'; this.fadeEl.style.opacity = 1;
    this.cap.classList.remove('on'); this.imgBox.innerHTML = '';
    this.el.classList.toggle('stream', !!this.env.stream);
    if (!this.env.stream) {
      // Sendebetrieb (?stream): läuft ohne Ende, Eingaben beenden nichts
      this.hint.textContent = matchMedia('(hover: none)').matches ? tl('Tippen zeigt die Bedienung · ✕ beendet die Reise', 'Tap to show the controls · ✕ ends the journey')
        : tl('Maus bewegen oder Taste drücken zeigt die Bedienung · ✕ beendet die Reise', 'Move the mouse or press a key to show the controls · ✕ ends the journey');
      this.hint.classList.add('on'); setTimeout(() => this.hint.classList.remove('on'), 4500);
      this.labels();
      addEventListener('keydown', this.onKey, true);
      this.el.addEventListener('pointermove', this.onMove);
      this.el.addEventListener('pointerdown', this.onDown, true);
      document.addEventListener('visibilitychange', this.onVis);
      this.fullscreen(true); this.lock();
    }
    // nach dem Vollbild-Wechsel ändert sich die Größe: kurz warten
    setTimeout(() => { if (tok === this.token) this.cycle(tok); }, 400);
    const loop = () => { if (!this.active || tok !== this.token) return; this.frame(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  stop() {
    if (!this.active) return;
    this.active = false; this.token++;
    if (this.gls) { for (const [r, g] of this.gls) if (g.k !== 1) r.setPixelRatio(g.base); this.gls = null; this.gl = null; }
    this.lastF = 0;
    removeEventListener('keydown', this.onKey, true);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerdown', this.onDown, true);
    this.sleep();
    document.removeEventListener('visibilitychange', this.onVis);
    if (this.cur && this.cur.leave) try { this.cur.leave(); } catch { /* egal */ }
    this.cur = null;
    this.env.sky(null);
    if (this.wl) { this.wl.release().catch(() => {}); this.wl = null; }
    this.fullscreen(false);
    this.snap.style.transition = 'none'; this.snap.style.opacity = 0; this.sweep.classList.remove('go');
    this.el.hidden = true; this.imgBox.innerHTML = ''; this.tagEnd(true); this.loadEl.classList.remove('on');
    if (this.deep) this.deep.free();
    document.body.classList.remove('saver');
    this.env.done();
  }
  // ---------- Bedienung: Player und X ----------
  wake() {
    if (!this.active || this.env.stream) return;
    if (!this.el.classList.contains('ctl')) { this.el.classList.add('ctl'); this.song(); }
    clearTimeout(this.ctlT);
    this.ctlT = setTimeout(() => { const a = document.activeElement; if (this.overCtl || (this.ctl.contains(a) && a.matches(':focus-visible'))) this.wake(); else this.sleep(); }, 3500);
  }
  sleep() {
    clearTimeout(this.ctlT); this.el.classList.remove('ctl');
    if (this.ctl.contains(document.activeElement)) document.activeElement.blur();
  }
  labels() {
    const set = (c, t) => { const b = this.ctl.querySelector(c); b.title = t; b.setAttribute('aria-label', t); };
    set('.svPrev', tl('Voriges Stück', 'Previous track')); set('.svNext', tl('Nächstes Stück', 'Next track'));
    set('.svHum', tl('Hintergrundrauschen an/aus', 'Background hum on/off')); set('.svClose', tl('Reise beenden', 'End the journey'));
  }
  // Anzeige des Players; st = Zustand der Musik (music.state()), sonst neu abfragen
  song(st) {
    const m = this.env.music; if (!m) return;
    st = st || m.get();
    const t = !st.on ? tl('Ton aus', 'Sound off') : st.kind === 'piece' ? st.title
      : st.kind === 'rest' ? (st.hum ? tl('Ruhephase · Rauschen', 'Quiet phase · hum') : tl('Ruhephase', 'Quiet phase'))
      : st.kind === 'hum' ? (st.hum ? tl('Schiffsbrummen', 'Ship’s hum') : tl('Stille', 'Silence')) : tl('Gleich: nächstes Stück', 'Next track shortly');
    this.ctl.querySelector('.svSong').textContent = t;
    const h = this.ctl.querySelector('.svHum'); h.classList.toggle('on', st.hum !== false); h.setAttribute('aria-pressed', st.hum !== false);
  }
  async lock() {
    try { if ('wakeLock' in navigator && !this.wl) { this.wl = await navigator.wakeLock.request('screen'); this.wl.addEventListener('release', () => { this.wl = null; }); } } catch { this.wl = null; }
  }
  fullscreen(on) {
    const d = document, el = d.documentElement;
    try {
      if (on) {
        if (d.fullscreenElement || d.webkitFullscreenElement) return;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req && (d.fullscreenEnabled || d.webkitFullscreenEnabled)) { const p = req.call(el); this.fs = true; if (p && p.catch) p.catch(() => { this.fs = false; }); }
      } else if (this.fs) {
        this.fs = false;
        const ex = d.exitFullscreen || d.webkitExitFullscreen;
        if (ex && (d.fullscreenElement || d.webkitFullscreenElement)) { const p = ex.call(d); if (p && p.catch) p.catch(() => {}); }
      }
    } catch { this.fs = false; }
  }
  wait(ms, tok) { return new Promise(r => { const t0 = performance.now(); const f = () => (tok !== this.token || performance.now() - t0 >= ms) ? r() : setTimeout(f, 100); f(); }); }
  fade(black) {
    this.fadeEl.style.transition = `opacity ${FADE}ms ease-in-out`;
    this.fadeEl.style.opacity = black ? 1 : 0;
  }

  // Standbild des aktuellen Bildes auf die Überblend-Fläche; false, wenn das nicht geht (dann über Schwarz)
  grab(s) {
    try {
      const k = Math.min(1.5, devicePixelRatio || 1), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k), c = this.snap;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      const put = el => { const r = el && el.getBoundingClientRect(); if (!r || !r.width) return false; g.drawImage(el, r.left * k, r.top * k, r.width * k, r.height * k); return true; };
      let ok = false;
      // WebGL-Flächen behalten ihr Bild nicht: unmittelbar vor dem Abgreifen neu zeichnen
      if (s.type === 'sky') ok = put(document.getElementById('sky'));
      else if (s.type === 'photo' && this.deep && this.imgBox.contains(this.deep.canvas)) { const el = (performance.now() - s.t0) / 1000; s.tick(clamp01(el / s.dur), el); ok = put(this.deep.canvas); }
      else if (this.glView && this.glView.renderer) { const v = this.glView; v.renderer.render(v.sys ? v.sys.scene : v.scene, v.camera); ok = put(v.renderer.domElement); }
      if (!ok) return false;
      c.style.transition = 'none'; c.style.opacity = 1; c.style.transform = 'none'; void c.offsetWidth;
      c.style.transition = 'transform 14s linear'; c.style.transform = 'scale(1.06)';
      return true;
    } catch (e) { console.warn('Reise:', e); return false; }
  }
  reveal() {
    const c = this.snap, e = 'cubic-bezier(.45,0,.2,1)';
    c.style.transition = `opacity ${XFADE}ms ${e}, transform ${XFADE}ms ${e}`; c.style.opacity = 0; c.style.transform = 'scale(1.18)';
    this.sweep.classList.remove('go'); void this.sweep.offsetWidth; this.sweep.classList.add('go');
  }

  // ---------- Ablauf ----------
  async cycle(tok) {
    // Immer mit einem Teleskopbild beginnen: liegt bei der App, ist schnell geladen und sofort prächtig
    let shot = await Promise.resolve().then(() => this.make('photo', tok)).catch(() => null) || await this.nextShot(tok), first = true, snapped = false;
    while (tok === this.token) {
      let ok = false;
      try { ok = await shot.enter(); } catch (e) { console.error(e); ok = false; }
      if (tok !== this.token) return;
      if (!ok) { shot = await this.nextShot(tok, shot.type); continue; }
      this.cur = shot; shot.t0 = performance.now(); this.frame();
      // Erst aufblenden, wenn die Einstellung flüssig läuft: Shader übersetzen und Texturen hochladen geschieht noch im
      // Schwarzen (sonst steht das Bild beim Aufblenden bis zu 1,5 s still). Die Uhr der Einstellung startet danach neu.
      await this.settle(tok); if (tok !== this.token) return;
      shot.t0 = performance.now(); this.frame();
      this.loadEl.classList.remove('on');
      if (snapped) this.reveal(); else this.fade(false);
      this.showCap(shot, first); first = false; this.tagReset();
      const nextP = this.nextShot(tok, shot.type);
      await this.wait(shot.dur * 1000 - XFADE - 600, tok);
      if (tok !== this.token) return;
      this.tagEnd(); this.tagStop = true; this.cap.classList.remove('on');
      await this.wait(600, tok);
      if (tok !== this.token) return;
      snapped = this.grab(shot);
      if (!snapped) { this.fade(true); await this.wait(FADE + 100, tok); }
      if (tok !== this.token) return;
      if (shot.leave) shot.leave();
      this.cur = null; this.glView = null;
      shot = await nextP;
    }
  }
  async nextShot(tok, avoid) {
    for (let i = 0; i < 12; i++) {
      let type = this.types.next();
      const fam = t => ({ cosmosTrip: 'cosmos', galaxy: 'cosmos', photo: 'image' })[t] || t;
      if (fam(type) === fam(avoid)) type = this.types.next();
      if (fam(type) === fam(avoid)) type = this.types.next();
      try {
        const s = await this.make(type, tok);
        if (s) return s;
      } catch (e) { console.warn('Reise:', e); }
      if (tok !== this.token) break;
    }
    return this.make('cosmos', tok);
  }
  make(type, tok) {
    switch (type) {
      case 'cosmos': return this.cosmosShot(this.bags.cosmos.next());
      case 'cosmosTrip': return this.tripShot(this.bags.trip.next());
      case 'galaxy': return this.galaxyShot();
      case 'planet': return this.planetShot(this.bags.planet.next(), this.bags.planetMode.next());
      case 'solar': return this.solarShot(this.bags.solar.next());
      case 'image': return this.env.stream ? null : this.imageShot(this.bags.image.next(), tok);
      case 'photo': return this.photoShot(this.bags.photo.next(), tok);
      case 'sky': return this.skyShot();
    }
    return null;
  }
  // Wartet, bis drei Bilder hintereinander unter 30 ms kamen (höchstens 2,5 s)
  settle(tok) {
    return new Promise(res => {
      const t0 = performance.now(); let last = t0, ok = 0;
      const f = t => {
        if (tok !== this.token) return res();
        ok = t - last < 30 ? ok + 1 : 0; last = t;
        if (ok >= 3 || t - t0 > 2500) res(); else requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
  }
  // Auflösung der aktiven 3D-Ansicht an die Grafikleistung anpassen: lieber etwas weicher als ruckelnd
  useGL(r, view) {
    if (!r) return;
    this.glView = view || null;
    if (!this.gls) this.gls = new Map();
    if (!this.gls.has(r)) this.gls.set(r, { base: r.getPixelRatio(), k: 1 });
    this.gl = r; this.glAcc = 0; this.glN = 0; this.glT = performance.now() + 1500;
  }
  adapt(dt) {
    const r = this.gl, g = r && this.gls.get(r); if (!g || !this.cur || this.cur.type === 'photo' || this.cur.type === 'sky') return;
    if (dt > 250) return;   // Hänger (z. B. Tab im Hintergrund) nicht mitzählen
    this.glAcc += dt; this.glN++;
    const t = performance.now(); if (t < this.glT || this.glN < 30) return;
    const avg = this.glAcc / this.glN; this.glAcc = 0; this.glN = 0; this.glT = t + 2000;
    // Jeder Wechsel legt den Bildpuffer neu an und kostet selbst einen Moment: schnell herunter, nur selten und
    // mit viel Reserve wieder hinauf, damit es nicht hin- und herpendelt
    const min = Math.min(g.base, Math.max(0.6, g.base * 0.5));
    let k = g.k;
    if (avg > 21 && g.base * k > min + 1e-3) { k = Math.max(min / g.base, k * 0.8); g.upT = t + 20000; }
    else if (avg < 13 && k < 1 && t > (g.upT || 0)) { k = Math.min(1, k * 1.12); g.upT = t + 20000; }
    if (k !== g.k) { g.k = k; r.setPixelRatio(g.base * k); }
  }
  frame() {
    const now = performance.now(); if (this.lastF) this.adapt(now - this.lastF); this.lastF = now;
    const s = this.cur; if (!s || !s.tick) return;
    const el = (performance.now() - s.t0) / 1000;
    try { s.tick(clamp01(el / s.dur), el); } catch (e) { if (!this.tickErr) { this.tickErr = true; console.error(e); } }
    const t = performance.now();
    if (s.data && t - (this.capT || 0) > 500) { this.capT = t; const v = s.data(); if (v !== this.capData) { this.capData = v; this.cap.querySelector('.svData').textContent = v; } }
    try { this.tagTick(s); } catch (e) { if (!this.tagErr) { this.tagErr = true; console.error(e); } }
  }
  showCap(s, first) {
    const c = this.cap;
    c.querySelector('.svKick').textContent = s.kicker;
    c.querySelector('.svTitle').textContent = s.title;
    this.capData = s.data ? s.data() : ''; c.querySelector('.svData').textContent = this.capData;
    // Lage wechselt mit jeder Einstellung (schont OLED-Bildschirme)
    this.corner = first ? 0 : (this.corner + 1 + Math.floor(Math.random() * 2)) % 3;
    c.dataset.pos = ['bl', 'br', 'tl'][this.corner];
    c.style.setProperty('--dx', Math.round(rnd(0, 26)) + 'px'); c.style.setProperty('--dy', Math.round(rnd(0, 18)) + 'px');
    setTimeout(() => { if (this.cur === s) c.classList.add('on'); }, 2200);
  }

  // ---------- Hinweise im Bild ----------
  // Rot leuchtende Hinweise direkt am Objekt: Fadenkreuz, Linie, Text. Einer nach dem anderen, sie wandern mit der Kamera.
  // shot.tags() liefert Kandidaten { key, h, t, s, pos: () => [x, y] in CSS-Pixeln oder null }
  tagReset() { this.tagEnd(true); this.tagSeen = new Set(); this.tagAt = performance.now() + rnd(6000, 8000); this.tagStop = false; }
  tagTick(s) {
    const now = performance.now(), T = this.tagCur;
    if (T) {
      let p = null; try { p = T.it.pos(); } catch { p = null; }
      if (!p || now > T.until || !this.tagFree(p, 0.03)) { this.tagEnd(); this.tagAt = now + rnd(1200, 2000); }
      else this.tagPlace(T, p);
      return;
    }
    if (!this.tagSeen || this.tagStop || !s.tags || now < this.tagAt || (now - s.t0) / 1000 > s.dur - 9) return;
    this.tagAt = now + 700;
    let list = []; try { list = s.tags() || []; } catch (e) { list = []; }
    for (const it of list) {
      if (!it || this.tagSeen.has(it.key) || !(it.s || (it.t && it.h && s.type === 'photo'))) continue;
      const p = it.pos(); if (!p || !this.tagFree(p, 0.12)) continue;
      this.tagSeen.add(it.key); this.tagShow(it, p); return;
    }
  }
  // liegt der Punkt im Bild, mit Rand, und nicht unter der Bildunterschrift oder der Senderkennung?
  tagFree([x, y], m) {
    const W = innerWidth, H = innerHeight;
    if (!(x > W * m && x < W * (1 - m) && y > H * m && y < H * (1 - m))) return false;
    for (const el of [this.cap, this.el.querySelector('.svBrand'), this.ctl]) {
      const r = el && el.getBoundingClientRect(); if (!r || !r.width) continue;
      if (x > r.left - 30 && x < r.right + 30 && y > r.top - 30 && y < r.bottom + 30) return false;
    }
    return true;
  }
  tagShow(it, p) {
    const W = innerWidth, H = innerHeight, sc = Math.max(0.8, Math.min(1.6, Math.min(W, H * 1.6) / 900));
    const el = document.createElement('div'); el.className = 'svTag';
    // Linie zur Bildmitte hin; reicht der Platz für den Text nicht, zur anderen Seite
    let dx = p[0] < W / 2 ? 1 : -1; const dy = p[1] > H * 0.45 ? -1 : 1;
    const L1 = Math.round(rnd(46, 70) * sc), gap = 8 * sc, edge = 14;
    const room = d => d > 0 ? W - (p[0] + L1 + gap) - edge : p[0] - L1 - gap - edge;
    // Zielerfassung: vier Winkel fahren gedreht von außen zusammen, ein Strichring dreht sich langsam, Mittelpunkt
    const B = 15 * sc, L = 6 * sc, br = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `M${a * B} ${b * (B - L)}V${b * B}H${a * (B - L)}`).join('');
    el.innerHTML = `<svg class="svTagG" width="1" height="1"><g class="br"><path d="${br}"/></g><circle class="ring" r="${10 * sc}"/><path class="tk" d="M${-22 * sc} 0H${-18 * sc}M${18 * sc} 0H${22 * sc}M0 ${-22 * sc}V${-18 * sc}M0 ${18 * sc}V${22 * sc}"/><circle class="c" r="${1.8 * sc}"/><path class="ln"/></svg>
      <div class="svTagL"><span class="h">${esc(it.h || '')}</span><b>${esc(it.t || '')}</b>${it.s ? `<span class="s">${esc(it.s)}</span>` : ''}</div>`;
    this.tagsEl.appendChild(el);
    const lab = el.querySelector('.svTagL');
    const want = Math.min(lab.offsetWidth, parseFloat(getComputedStyle(lab).maxWidth) || 1e9);
    if (room(dx) < Math.min(want, 220) && room(-dx) > room(dx)) dx = -dx;
    lab.style.maxWidth = Math.max(120, Math.min(want, room(dx))) + 'px';
    lab.style.textAlign = dx > 0 ? 'left' : 'right'; lab.style.alignItems = dx > 0 ? 'flex-start' : 'flex-end';
    // Breite des Textes selbst (bei Umbruch: die längste Zeile), für die Linie darunter
    const rg = document.createRange(); let w = 0;
    for (const ch of lab.children) { rg.selectNodeContents(ch); w = Math.max(w, rg.getBoundingClientRect().width); }
    const h = lab.offsetHeight, ex = dx * L1, ey = dy * L1;
    const r0 = 13 * sc, x2 = ex + dx * (w + gap + 6 * sc);
    const ln = el.querySelector('.ln'), d = `M${dx * r0 * 0.7071} ${dy * r0 * 0.7071}L${ex} ${ey}H${x2}`;
    ln.setAttribute('d', d);
    const len = (L1 - r0 * 0.7071) * Math.SQRT2 + Math.abs(x2 - ex);
    ln.style.strokeDasharray = len; ln.style.strokeDashoffset = len;
    const lw = lab.offsetWidth;
    lab.style.left = (dx > 0 ? ex + gap : ex - gap - lw) + 'px'; lab.style.top = (ey - h - 5 * sc) + 'px';
    lab.style.width = lw + 'px'; lab.style.height = h + 'px';
    // Text wird nach der Linie „entschlüsselt“: Zeichen rauschen durch, bis sie von links nach rechts einrasten
    [...lab.children].forEach((ch, i) => scramble(ch, ch.textContent, 1050 + i * 260, i === 2 ? 900 : 560));
    const T = this.tagCur = { it, el, until: performance.now() + rnd(8500, 10000) };
    this.tagPlace(T, p);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  }
  tagPlace(T, p) { T.el.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,0)`; }
  tagEnd(now) {
    const T = this.tagCur; this.tagCur = null;
    if (now) { if (this.tagsEl) this.tagsEl.innerHTML = ''; return; }
    if (T) { T.el.classList.add('off'); setTimeout(() => T.el.remove(), 900); }
  }

  // ---------- Kosmos ----------
  async cosmosShot(kind) {
    const D = {
      mwTop: { id: 'mw', el0: rnd(38, 62), el1: rnd(50, 78), m0: rnd(1.0, 1.35), m1: rnd(0.75, 1.0), t: tl('Die Milchstraße von oben', 'The Milky Way from above'), k: tl('Unsere Galaxie', 'Our galaxy') },
      mwEdge: { id: 'mw', el0: rnd(2, 6), el1: rnd(6, 12), m0: rnd(0.75, 0.95), m1: rnd(0.95, 1.2), t: tl('Die Milchstraße von der Seite', 'The Milky Way from the side'), k: tl('Unsere Galaxie', 'Our galaxy') },
      mwLow: { id: 'mw', el0: rnd(14, 22), el1: rnd(22, 34), m0: rnd(0.45, 0.6), m1: rnd(0.65, 0.9), t: tl('Über der Scheibe der Milchstraße', 'Above the disk of the Milky Way'), k: tl('Unsere Galaxie', 'Our galaxy') },
      sun: { id: 'sun', el0: rnd(18, 40), el1: rnd(30, 55), m0: rnd(0.55, 0.8), m1: rnd(0.3, 0.45), t: tl('Die Nachbarschaft der Sonne', 'The Sun’s neighborhood'), k: tl('Milchstraße · Orion-Arm', 'Milky Way · Orion Arm') },
      sgra: { id: 'sgra', el0: rnd(15, 35), el1: rnd(25, 50), m0: rnd(1.6, 2.4), m1: rnd(0.9, 1.3), t: tl('Das Zentrum der Milchstraße', 'The center of the Milky Way'), k: 'Sagittarius A*' },
      arms: { id: pick(['arm:per', 'arm:sgr', 'arm:sct', 'arm:norma', 'arm:local', 'arm:out']), el0: rnd(25, 45), el1: rnd(35, 60), m0: rnd(1.1, 1.5), m1: rnd(0.8, 1.05), k: tl('Spiralarm der Milchstraße', 'Spiral arm of the Milky Way') },
      exo: { id: 'exoall', el0: rnd(10, 25), el1: rnd(20, 40), m0: rnd(1.1, 1.6), m1: rnd(0.7, 1.0), t: tl('Sterne mit bekannten Planeten', 'Stars with known planets'), k: tl('Exoplaneten · NASA-Archiv', 'Exoplanets · NASA archive') },
      magellan: { id: 'lmc', el0: rnd(-35, -15), el1: rnd(-20, -5), m0: rnd(9, 14), m1: rnd(6, 9), t: tl('Die Magellanschen Wolken', 'The Magellanic Clouds'), k: tl('Begleitgalaxien der Milchstraße', 'Satellite galaxies of the Milky Way') },
      lg: { id: 'lg', el0: rnd(10, 30), el1: rnd(20, 45), m0: rnd(1.0, 1.4), m1: rnd(0.7, 0.95), t: tl('Die Lokale Gruppe', 'The Local Group'), k: tl('Milchstraße, Andromeda und rund 100 Begleiter', 'Milky Way, Andromeda and about 100 companions') },
      groups: { id: pick(['grp:M81-Gruppe', 'grp:Centaurus-A-Gruppe', 'grp:Sculptor-Gruppe', 'grp:Leo-I-Gruppe']), el0: rnd(15, 35), el1: rnd(20, 45), m0: rnd(1.1, 1.5), m1: rnd(0.8, 1.0), k: 'Galaxiengruppe' },
      lv: { id: 'lv', el0: rnd(10, 30), el1: rnd(20, 45), m0: rnd(0.9, 1.3), m1: rnd(0.6, 0.9), t: tl('Das Lokale Volumen', 'The Local Volume'), k: tl('Galaxien im Umkreis von 36 Mio. Lichtjahren', 'Galaxies within 36 million light-years') },
      virgo: { id: 'vsc', el0: rnd(10, 30), el1: rnd(15, 40), m0: rnd(1.0, 1.3), m1: rnd(0.7, 0.9), k: tl('Superhaufen', 'Supercluster') },
      lan: { id: 'lan', el0: rnd(10, 30), el1: rnd(15, 40), m0: rnd(1.0, 1.3), m1: rnd(0.75, 0.95), k: tl('Superhaufen', 'Supercluster') },
      web: { id: 'web', el0: rnd(5, 25), el1: rnd(10, 35), m0: rnd(0.8, 1.0), m1: rnd(0.45, 0.65), t: tl('Das kosmische Netz', 'The cosmic web'), k: '2MASS Redshift Survey' },
      univ: { id: 'univ', el0: rnd(5, 25), el1: rnd(10, 35), m0: rnd(1.2, 1.5), m1: rnd(0.9, 1.1), k: tl('Hintergrundstrahlung · Planck', 'Cosmic microwave background · Planck') },
    }[kind];
    const dur = rnd(44, 58);
    let v, P, o;
    const sh = {
      type: 'cosmos', dur, kicker: D.k, title: D.t || '',
      enter: async () => {
        v = await this.env.cosmos(); if (!v || !v.byId.has(D.id)) return false; this.useGL(v.renderer, v);
        o = v.byId.get(D.id); if (!D.t) sh.title = o.name;
        v.focus(D.id, { instant: true }); v.fly = null; v.controls.minDistance = 1e-6;
        const base = v.fitDist(o.view);
        P = path(dur, { el0: D.el0, el1: D.el1, d0: base * D.m0, d1: base * D.m1 });
        this.cosUp = o.up === 'sg' ? SG_N : GAL_N;
        return true;
      },
      tick: t => { const p = P(t); this.cosPose(v, new THREE.Vector3(...o.pos), this.cosUp, p); },
      data: () => this.cosData(v, o),
      tags: () => this.cosTags(v, o),
    };
    return sh;
  }
  // Einzelne Galaxie als 3D-Modell: Start im Blick von der Erde aus, dann langsam darum herum
  async galaxyShot() {
    const dur = rnd(48, 62);
    let v, o, P, face, up;
    const sh = {
      type: 'galaxy', dur, kicker: '', title: '',
      enter: async () => {
        v = await this.env.cosmos(); if (!v || !v.models || !v.models.length) return false; this.useGL(v.renderer, v);
        if (!this.bags.galaxy) this.bags.galaxy = new Bag(v.models.map(m => m.id));
        o = v.byId.get(this.bags.galaxy.next()); if (!o || !o.model) return false;
        sh.title = o.name; sh.kicker = o.id === 'lmc' || o.id === 'smc' ? tl('Begleitgalaxie der Milchstraße', 'Satellite galaxy of the Milky Way') : tl('Galaxie · 3D-Modell', 'Galaxy · 3D model');
        this.title(sh.title);
        v.focus(o.id, { instant: true }); v.fly = null; v.controls.minDistance = 1e-6;
        face = o.model.face.clone().normalize(); up = GAL_N.clone();
        if (Math.abs(face.dot(up)) > 0.9) up = SG_N.clone();
        const el0 = Math.asin(face.dot(up)) / D2R, base = v.fitDist(o.view);
        P = path(dur, { az: 0, daz: rnd(0.35, 0.75), el0, el1: el0 + rnd(-18, 18), d0: base * rnd(1.15, 1.4), d1: base * rnd(0.7, 0.9) });
        return true;
      },
      tick: t => this.cosPose(v, new THREE.Vector3(...o.pos), up, P(t), face),
      data: () => this.cosData(v, o),
      tags: () => this.cosTags(v, o),
    };
    return sh;
  }
  // Fahrt von einer Größenordnung in die nächste: hier sieht man die Objekte vorbeiziehen
  async tripShot([a, b]) {
    if (Math.random() < 0.4) [a, b] = [b, a];
    const dur = rnd(70, 85);
    let v, A, B, P, d0, d1, hump, upA, upB;
    const zoomT = pushIn(0.6);
    const sh = {
      type: 'cosmosTrip', dur, kicker: tl('Reise durch die Größenordnungen', 'Journey through the scales'), title: '',
      enter: async () => {
        v = await this.env.cosmos(); if (!v || !v.byId.has(a) || !v.byId.has(b)) return false; this.useGL(v.renderer, v);
        A = v.byId.get(a); B = v.byId.get(b);
        sh.title = `${A.name} → ${B.name}`; this.title(sh.title);
        v.focus(a, { instant: true }); v.fly = null; v.controls.minDistance = 1e-6;
        d0 = v.fitDist(A.view) * rnd(0.9, 1.2); d1 = v.fitDist(B.view) * rnd(0.8, 1.0);
        const L = new THREE.Vector3(...A.pos).distanceTo(new THREE.Vector3(...B.pos));
        hump = Math.max(0, Math.log(L * 1.2 / Math.max(d0, d1)));
        upA = A.up === 'sg' ? SG_N : GAL_N; upB = B.up === 'sg' ? SG_N : GAL_N;
        P = path(dur, { el0: rnd(18, 35), el1: rnd(25, 50), d0: 1, d1: 1, daz: rnd(0.35, 0.7), push: 1 });
        this.switched = false;
        return true;
      },
      tick: t => {
        const f = smooth(clamp01((t - 0.12) / 0.76));
        if (!this.switched && f > 0.5) { this.switched = true; v.focus(b, { instant: true }); v.fly = null; v.controls.minDistance = 1e-6; }
        const T = new THREE.Vector3(...A.pos).lerp(new THREE.Vector3(...B.pos), f);
        const d = Math.exp(lerp(Math.log(d0), Math.log(d1), f) + hump * Math.sin(Math.PI * f));
        const up = upA === upB ? upA : slerp(upA, upB, f);
        const p = P(t); p.d = d * zoomT(t);
        this.cosPose(v, T, up, p);
      },
      data: () => this.cosData(v, null),
      tags: () => this.cosTags(v, null, [A, B]),
    };
    return sh;
  }
  cosPose(v, T, up, p, ref = COS_REF) {
    const cam = v.camera, c = v.controls;
    v.fly = null; c.target.copy(T); orbitPos(cam.position, T, up, p.az, p.el, p.d, ref);
    cam.up.copy(up);
  }
  cosData(v, o) {
    if (!v) return '';
    const cam = v.camera, d = cam.position.distanceTo(v.controls.target), dSun = cam.position.distanceTo(new THREE.Vector3(-8.275, 0, 0.0208));
    const parts = [tl(`Kamera ${this.env.distUnit(d)} vom Ziel`, `camera ${this.env.distUnit(d)} from target`), tl(`${this.env.lyText(dSun).replace('Lichtjahre', 'Lj')} von der Sonne`, `${this.env.lyText(dSun).replace('light-years', 'ly')} from the Sun`)];
    if (o && o.kind !== 'sun' && o.kind !== 'mw' && o.kind !== 'univ') {
      const ds = Math.hypot(o.pos[0] + 8.275, o.pos[1], o.pos[2] - 0.0208);
      if (ds > 0.5) parts.push(tl(`Licht von dort: ${this.env.lyText(ds).replace('Lichtjahre', 'Jahre')} unterwegs`, `light from there: ${this.env.lyText(ds).replace('light-years', 'years')} in transit`));
    }
    return parts.join(' · ');
  }

  // ---------- Planet mit Monden ----------
  async planetShot(id, mode) {
    const RATE = { Jupiter: 600, Saturn: 700, Uranus: 900, Neptune: 1200, Mars: 300, Pluto: 3000, Moon: 3600, Mercury: 6000, Venus: 6000 };
    if (['Moon', 'Mercury', 'Venus', 'Mars'].includes(id) && mode === 'moon') mode = 'close';
    const rate = RATE[id] * rnd(0.8, 1.25), dur = rnd(44, 58);
    let o, P, t0, moon, up, ref;
    const sh = {
      type: 'planet', dur, kicker: '', title: '',
      enter: async () => {
        o = await this.env.orrery(id); if (!o) return false;
        const sys = o.sys, view = o.view; this.useGL(view.renderer, view);
        t0 = this.env.now().getTime();
        o.prep(new Date(t0));
        view.fly = null; view.follow = null; view.controls.minDistance = 1e-4; view.userMoved = true;
        up = new THREE.Vector3(...sys.axes.Z).normalize();
        ref = new THREE.Vector3(...sys.sunDir).normalize();             // Richtung zur Sonne: Kamera auf der Tagseite
        const name = this.env.bodyName(id);
        const moons = sys.moonList.slice().sort((a, b) => b.r - a.r);
        const big = moons.filter(m => m.r > 200).slice(0, 4);    // kleine Monde sind nur als Kugel modelliert
        if (mode === 'moon' && big.length) {
          moon = pick(big);
          sh.kicker = tl(`Mond des ${id === 'Pluto' ? 'Pluto' : name}`, `Moon of ${name}`); sh.title = moonName(moon.name);
          const sr = moon.r / sys.def.r * sys.boost;
          P = path(dur, { az: rnd(-0.6, 0.6), daz: rnd(0.25, 0.5), el0: rnd(4, 14), el1: rnd(10, 22), d0: sr * rnd(9, 13), d1: sr * rnd(5, 8) });
        } else if (mode === 'close') {
          sh.kicker = moons.length ? 'Planet' : id === 'Moon' ? tl('Mond der Erde', 'Earth’s moon') : 'Planet'; sh.title = name;
          P = path(dur, { az: rnd(-1.1, 1.1), el0: rnd(-12, 18), el1: rnd(5, 30), d0: rnd(6.5, 8), d1: rnd(4.4, 5.2), daz: rnd(0.3, 0.6) });
        } else {
          sh.kicker = moons.length ? tl(`${moons.length} Monde im Modell`, `${moons.length} moons in the model`) : 'Planet'; sh.title = name + (moons.length ? tl(' und seine Monde', ' and its moons') : '');
          const base = view.viewPose('earth').dist;
          P = path(dur, { az: rnd(-1.2, 1.2), el0: rnd(-8, 25), el1: rnd(10, 40), d0: base * rnd(1.0, 1.25), d1: base * rnd(0.65, 0.85) });
        }
        if (id === 'Moon') { sh.kicker = tl('Mond der Erde', 'Earth’s moon'); sh.title = name; }
        this.title(sh.title);
        return true;
      },
      tick: (t, el) => {
        const sys = o.sys, view = o.view, cam = view.camera;
        o.prep(new Date(t0 + el * 1000 * rate));
        const p = P(t);
        let T = new THREE.Vector3();
        let ax = up, r = ref;
        if (moon) {
          const m = sys.moonList.find(x => x.name === moon.name); if (m) T = m.p.clone();
          // Kamera außen und zur Sonne hin: Mond beleuchtet, Planet im Hintergrund
          r = T.clone().normalize().multiplyScalar(0.7).add(ref).normalize();
          ax = up;
        }
        view.fly = null; view.follow = null;
        view.controls.target.copy(T); orbitPos(cam.position, T, ax, p.az, p.el, p.d, r); cam.up.copy(up);
      },
      data: () => {
        if (!o) return '';
        const sys = o.sys, d = new Date(sys.time ? sys.time.date : Date.now()), parts = [];
        if (sys.distKm) parts.push(`${tl('Entfernung zur Erde', 'distance from Earth')} ${sys.distKm < 1e7 ? Math.round(sys.distKm).toLocaleString(LOC) + ' km' : de(sys.distKm / AU, 2) + tl(' AE', ' AU')}`, `${tl('Licht', 'light')} ${lightTime(sys.distKm)}`);
        parts.push(fmtD(d), rateText(rate));
        return parts.join(' · ');
      },
      tags: () => o && this.orTags(o, moon, id),
    };
    return sh;
  }

  // ---------- Sonnensystem ----------
  async solarShot(kind) {
    const dur = rnd(46, 60);
    let v, P, t0, rate, sunRef = null;
    const sh = {
      type: 'solar', dur, kicker: tl('Sonnensystem', 'Solar System'), title: '',
      enter: async () => {
        v = await this.env.solar(); if (!v) return false; this.useGL(v.renderer, v);
        t0 = this.env.now().getTime(); v.setTime(new Date(t0));
        v.controls.minDistance = 1e-9; v.overview = kind !== 'earthMoon';
        if (kind === 'inner') {
          sh.title = tl('Die inneren Planeten', 'The inner planets'); rate = rnd(1.5, 3.5) * 86400;
          v.focus('Sun', { instant: true }); P = path(dur, { el0: rnd(20, 45), el1: rnd(35, 65), d0: v.fitDist(rnd(2.2, 2.8)), d1: v.fitDist(rnd(1.5, 1.9)) });
        } else if (kind === 'outer') {
          sh.title = tl('Die äußeren Planeten', 'The outer planets'); rate = rnd(50, 110) * 86400;
          v.focus('Sun', { instant: true }); P = path(dur, { el0: rnd(25, 50), el1: rnd(35, 70), d0: v.fitDist(rnd(30, 38)), d1: v.fitDist(rnd(12, 20)) });
        } else if (kind === 'earthMoon') {
          sh.title = tl('Erde und Mond', 'Earth and Moon'); rate = rnd(0.35, 0.6) * 86400;
          const e = v.byId.get('Earth'); v.focus('Earth', { instant: true });
          sunRef = new THREE.Vector3(...e.pos).negate().normalize();
          P = path(dur, { az: rnd(-0.9, 0.9), el0: rnd(15, 35), el1: rnd(25, 50), d0: e.rA * rnd(170, 220), d1: e.rA * rnd(110, 140) });
        }
        this.title(sh.title); v.fly = null;
        return true;
      },
      tick: (t, el) => {
        v.setTime(new Date(t0 + el * 1000 * rate));
        const p = P(t), cam = v.camera;
        orbitPos(cam.position, new THREE.Vector3(), ECL_N, p.az, p.el, p.d, sunRef || SOL_REF);
        cam.up.copy(ECL_N);
      },
      data: () => {
        if (!v) return '';
        const fo = v.byId.get(v.focusId), dist = v.camera.position.length();
        const km = dist * AU, cam = dist < 0.02 ? `${Math.round(km).toLocaleString(LOC)} km` : `${de(dist, dist < 1 ? 3 : 1)} ${tl('AE', 'AU')}`;
        return [`${tl('Fokus', 'focus')} ${fo ? fo.name : ''}`, `${tl('Kamera', 'camera')} ${cam}`, fmtD(v.date || new Date()), rateText(rate)].join(' · ');
      },
      tags: () => v && this.solTags(v),
    };
    return sh;
  }

  // ---------- Himmel am Standort ----------
  async skyShot() {
    const loc = this.env.loc();
    // Ist es gerade hell, zeigt die Reise den Himmel der kommenden Nacht
    let t = this.env.now().getTime(), night = false;
    for (let i = 0; i < 100; i++) {
      const f = new Frame(new Date(t), loc.lat, loc.lon), sun = f.bodies()[0];
      if (sun.alt < -16) { night = true; break; }
      t += 15 * 60000;
    }
    if (!night) return null;     // Polarsommer: keine dunkle Nacht
    const dur = rnd(44, 56), rate = rnd(30, 50), az0 = rnd(0, 360), daz = rnd(20, 34) * sgn();
    const alt0 = rnd(15, 35), alt1 = rnd(25, 55), fov0 = rnd(95, 120), fov1 = Math.random() < 0.4 ? rnd(38, 52) : rnd(65, 85);
    const t0 = t, live = Math.abs(t0 - this.env.now().getTime()) < 60000;
    const state = { time: new Date(t0), view: { az: az0, alt: alt0, fov: fov0 } };
    return {
      type: 'sky', dur, kicker: (this.env.stream ? tl('Himmel über Mitteldeutschland', 'Sky over London') : tl('Himmel über deinem Standort', 'Sky above your location')) + (live ? tl(' · jetzt', ' · now') : tl(' · kommende Nacht', ' · coming night')),
      title: tl(`Blick nach ${dirLong(dirName(az0 + daz / 2))}`, `Looking ${dirLong(dirName(az0 + daz / 2))}`),
      enter: async () => { this.env.sky(state); return true; },
      tick: (q, el) => {
        state.time = new Date(t0 + el * 1000 * rate);
        state.view.az = ((az0 + daz * q) % 360 + 360) % 360; state.view.alt = lerp(alt0, alt1, smooth(q)); state.view.fov = lerp(fov0, fov1, smooth(q));
      },
      leave: () => this.env.sky(null),
      tags: () => this.skyTags(state),
      data: () => `${de(Math.abs(loc.lat), 2)}° ${loc.lat >= 0 ? 'N' : 'S'} ${de(Math.abs(loc.lon), 2)}° ${loc.lon >= 0 ? tl('O', 'E') : 'W'} · ${fmtD(state.time)} · ${rateText(rate)}`,
    };
  }

  // ---------- Teleskopaufnahme ----------
  async layersFor(it) {
    const S = this.env.sources, by = id => S.find(s => s.id === id);
    if (it.fov > 25) return [by('mellinger')];
    let ids = this.coverCache.get(it.n);
    if (ids === undefined) {
      try {
        const u = new URL('https://alasky.cds.unistra.fr/MocServer/query');
        u.search = new URLSearchParams({ RA: it.ra.toFixed(5), DEC: it.dec.toFixed(5), SR: Math.max(0.002, Math.min(0.5, it.fov / 8)).toFixed(4), dataproduct_type: 'image', fmt: 'json', get: 'id' }).toString();
        const r = await fetch(u); const j = await r.json();
        ids = new Set((Array.isArray(j) ? j : []).map(x => typeof x === 'string' ? x : (x.ID || x.id || '')).map(x => x.replace(/^ivo:\/\//, '')));
      } catch { ids = null; }
      this.coverCache.set(it.n, ids);
    }
    const out = [];
    for (const id of LAYER_ORDER) {
      const s = by(id); if (!s || id === 'mellinger') continue;
      if (s.dec && it.dec < s.dec) continue;
      if (it.fov > (s.maxFov ?? 200)) continue;
      if (!s.allSky && !(ids && ids.has(s.hips))) continue;
      out.push(s); if (s.allSky) break;
    }
    if (!out.some(s => s.allSky)) out.push(by('dss2'));
    return out;
  }
  async imageShot(it, tok) {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    const k = Math.min(1, 2048 / (Math.max(W, H) * dpr * 1.25));
    const w = Math.round(W * dpr * 1.25 * k), h = Math.round(H * dpr * 1.25 * k);
    // Bildfeld so, dass das Objekt auf der kürzeren Seite Platz hat
    const fovW = it.fov * 1.25 * Math.max(1, W / H);
    let layer = null, img = null;
    for (const L of await this.layersFor(it)) {
      if (tok !== this.token) return null;
      // nur hochauflösend: kein Bild, das feiner abgerufen wird, als die Aufnahme Bildpunkte hat
      if (L.res && fovW * 3600 / w < L.res * 0.8) continue;
      const im = new Image(); im.decoding = 'async'; im.alt = ''; im.crossOrigin = 'anonymous';
      const url = this.env.hipsUrl(L.hips, it.ra, it.dec, fovW, w, h, L.allSky ? 'jpg' : 'png');
      const ok = await new Promise(r => { const tm = setTimeout(() => r(false), 25000); im.onload = () => { clearTimeout(tm); r(true); }; im.onerror = () => { clearTimeout(tm); r(false); }; im.src = url; });
      if (!ok) continue;
      try { await im.decode(); } catch { /* geladen */ }
      // Teilaufnahmen (Webb, Hubble …) sind außerhalb ihres Ausschnitts durchsichtig: nur fast vollständige nehmen
      if (!L.allSky && !filled(im)) continue;
      layer = L; img = im; break;
    }
    if (!img || tok !== this.token) return null;
    return this.kenBurns(img, rnd(38, 52), it.k, it.n,
      () => [it.dist, `${tl('Aufnahme', 'image')} ${CREDIT[layer.id] || layer.name}`, `${tl('Bildfeld', 'field')} ${fovText(it.fov)}`, this.altText(it.ra, it.dec)].filter(Boolean).join(' · '), 'image');
  }
  async photoShot(it, tok) {
    // räumlich (WebGL, Ebenen aus tools/parallax.py); sonst als flaches Bild
    if (this.deep === undefined) { try { this.deep = DeepImage.ok() ? new DeepImage() : null; } catch (e) { console.warn(e); this.deep = null; } }
    if (this.deep) {
      try { return await this.deepShot(it, tok); } catch (e) { console.warn('Reise, Bild mit Tiefe:', e); }
      if (tok !== this.token) return null;
    }
    const img = new Image(); img.decoding = 'async'; img.alt = '';
    const ok = await new Promise(r => { const tm = setTimeout(() => r(false), 45000); img.onload = () => { clearTimeout(tm); r(true); }; img.onerror = () => { clearTimeout(tm); r(false); }; img.src = new URL(it.f + '.jpg', PHOTO_DIR).href; });
    if (!ok || tok !== this.token) return null;
    try { await img.decode(); } catch { /* geladen */ }
    return this.kenBurns(img, rnd(36, 46), it.k, it.n, () => this.photoData(it), 'photo');
  }
  photoData(it) {
    const parts = [it.dist, `${tl('Bild', 'image')} ${it.c}`];
    if (it.ra != null) parts.push(this.altText(it.ra, it.dec));
    return parts.filter(Boolean).join(' · ');
  }
  // Flug durch ein Teleskopbild mit Tiefe: die Kamera gleitet immer seitlich und dreht sich leicht; einmal fährt sie
  // tief hinein (meist auf ein Objekt mit Hinweis zu) oder beginnt nah und zieht sich zurück
  async deepShot(it, tok) {
    const set = await DeepImage.fetch(new URL(it.f, PHOTO_DIR).href);
    if (tok !== this.token) return null;
    const D = this.deep, dur = rnd(36, 46), tags = it.tags || [];
    const target = tags.length && Math.random() < 0.8 ? pick(tags) : null;
    const order = target ? [target, ...tags.filter(g => g !== target)] : tags.slice();
    let cam = null, P = null;
    return {
      type: 'photo', dur, kicker: it.k, title: it.n, data: () => this.photoData(it),
      enter: async () => {
        this.env.sky(null); this.env.blank();
        this.imgBox.innerHTML = ''; this.imgBox.appendChild(D.canvas);
        D.upload(set);
        const k = D.cover(0.95), A = innerWidth / innerHeight;
        // stärkste Annäherung: höchstens so weit, dass ein Bildpunkt nicht größer als knapp 2 Gerätepixel wird
        const zMax = 1 - 1 / Math.max(1.2, Math.min(1.55, D.density / 0.6));
        const zEv = zMax * rnd(0.75, 1), inward = Math.random() < 0.6;
        const t0 = inward ? rnd(0.2, 0.45) : rnd(0.1, 0.35), len = rnd(0.25, 0.35);
        const r0 = rnd(-1.6, 1.6) * D2R, r1 = r0 + rnd(1.2, 2.6) * D2R * sgn();
        const ang = rnd(0, Math.PI * 2), drift = rnd(0.07, 0.12) * k * A;
        const X0 = [rnd(-0.05, 0.05) * k * A, rnd(-0.05, 0.05) * k], X1 = [X0[0] + Math.cos(ang) * drift, X0[1] + Math.sin(ang) * drift * 0.6];
        // Ziel im Bildschirm-System (vor der Drehung)
        const Tx = target ? (target.x - 0.5) * D.W : rnd(-0.12, 0.12) * D.W, Ty = target ? (target.y - 0.5) * D.H : rnd(-0.12, 0.12) * D.H;
        P = t => {
          const e = smooth(clamp01((t - t0) / len)), ez = inward ? e : 1 - e;
          const roll = lerp(r0, r1, smooth(t));
          const c = Math.cos(roll), s = Math.sin(roll), z = 1 - 0.5 * DEPTH_HINT;
          const tq = [(c * Tx + s * Ty) * z * 0.9, (-s * Tx + c * Ty) * z * 0.9];
          const dx = lerp(X0[0], X1[0], t), dy = lerp(X0[1], X1[1], t);
          return D.clampX({ k, roll, zc: 0.05 * t + zEv * ez, X: [lerp(dx, tq[0], ez), lerp(dy, tq[1], ez)] });
        };
        cam = P(0); D.draw(cam);
        return true;
      },
      tick: t => { cam = P(t); D.draw(cam); },
      tags: () => order.map((g, i) => ({ key: 'p' + i, h: g.h, t: g.t, pos: () => cam ? D.project(cam, g.x * D.W, g.y * D.H, D.zAt(g.x, g.y)) : null })),
      leave: () => { D.free(); this.imgBox.innerHTML = ''; },
    };
  }
  // Langsames Zoomen und Verschieben über ein Standbild, leicht gedreht. Gezoomt wird nur so weit, wie das Bild
  // Bildpunkte hat (keine Vergrößerung über die Auflösung hinaus); ab und zu fährt die Kamera tief hinein.
  kenBurns(img, dur, kicker, title, data, type) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth * dpr, H = innerHeight * dpr;
    const cover = Math.max(W / (img.naturalWidth || W), H / (img.naturalHeight || H));
    const maxS = Math.max(1.04, Math.min(2.1, 1 / cover));
    const deep = maxS > 1.45 && Math.random() < 0.4;
    const s0 = rnd(1.0, 1.04), s1 = deep ? rnd(Math.max(1.3, maxS * 0.75), maxS) : Math.min(maxS, rnd(1.14, 1.26));
    const zoomIn = deep || Math.random() < 0.7;
    const [a, b] = zoomIn ? [s0, s1] : [s1, s0];
    const m = s => (s - 1) / 2 * 100 * 0.8;
    // tiefes Hineinzoomen: näher zur Bildmitte, nicht an den Rand
    const x0 = rnd(-m(a), m(a)) * (deep ? 0.3 : 1), y0 = rnd(-m(a), m(a)) * (deep ? 0.3 : 1);
    const x1 = rnd(-m(b), m(b)) * (deep ? 0.55 : 1), y1 = rnd(-m(b), m(b)) * (deep ? 0.55 : 1);
    const r0 = rnd(-1, 1), r1 = r0 + rnd(-1.2, 1.2);
    return {
      type, dur, kicker, title,
      enter: async () => {
        this.env.sky(null); this.env.blank();
        this.imgBox.innerHTML = ''; this.imgBox.appendChild(img);
        img.style.transition = 'none';
        img.style.transform = `translate(${x0}%,${y0}%) scale(${a}) rotate(${r0}deg)`;
        void img.offsetWidth;
        img.style.transition = `transform ${dur}s ${deep ? 'cubic-bezier(.45,0,.4,1)' : 'linear'}`;
        img.style.transform = `translate(${x1}%,${y1}%) scale(${b}) rotate(${r1}deg)`;
        return true;
      },
      leave: () => { this.imgBox.innerHTML = ''; },
      data,
    };
  }
  altText(ra, dec) {
    const loc = this.env.loc(), f = new Frame(new Date(), loc.lat, loc.lon), aa = vecToAltAz(f.eqjToEnu(raDecToVec(ra, dec)));
    return aa.alt > 0 ? tl(`jetzt ${Math.round(aa.alt)}° über dem Horizont im ${dirLong(dirName(aa.az))}`, `now ${Math.round(aa.alt)}° above the horizon in the ${dirLong(dirName(aa.az))}`) : tl('jetzt unter dem Horizont', 'now below the horizon');
  }
  title(t) { this.cap.querySelector('.svTitle').textContent = t; }

  // ---------- Was ist gerade im Bild? (Hinweise am Objekt) ----------
  // Kosmos: das Ziel der Einstellung und benannte Objekte im Bildausschnitt, die groß genug erscheinen
  cosTags(v, o, ex = []) {
    if (!v) return null;
    const cam = v.camera, cp = cam.position, el = v.renderer.domElement, out = [];
    const sunD = q => Math.hypot(q.pos[0] + 8.275, q.pos[1], q.pos[2] - 0.0208);
    const item = (q, prio) => ({ key: q.id, prio, h: KIND[q.kind] ? tl(...KIND[q.kind]) : '', t: q.name,
      s: sunD(q) > 0.05 ? tl(`${this.env.lyText(sunD(q))} von der Sonne`, `${this.env.lyText(sunD(q))} from the Sun`) : '',
      pos: () => toScreen(cam, el, TMP2.set(q.pos[0], q.pos[1], q.pos[2])) });
    const main = [o, ...ex].filter(q => q && q.name && q.kind !== 'univ');
    main.forEach(q => out.push(item(q, 1e9)));
    const skip = new Set(main.map(q => q.id));
    for (const q of v.objs) {
      if (skip.has(q.id) || !q.name || !COS_KINDS.has(q.kind) || CODE_NAME.test(q.name)) continue;
      const P = TMP.set(q.pos[0], q.pos[1], q.pos[2]), d = P.distanceTo(cp);
      if (d < q.r * 1.6) continue;                       // Kamera steckt darin
      const ang = q.r / d;
      if (ang > 0.8 || (ang < 0.004 && (q.prio || 0) < 95)) continue;
      if (!inView(cam, P, 0.75)) continue;
      out.push(item(q, (q.prio || 0) + 14 * Math.log10(ang + 1e-9)));
    }
    return out.sort((a, b) => b.prio - a.prio).slice(0, 8);
  }
  // Planet: der Planet selbst (Punkt am Rand der Kugel) und die sichtbaren Monde
  orTags(o, moon, id) {
    const sys = o.sys, view = o.view, cam = view.camera, cp = cam.position, el = view.renderer.domElement, out = [];
    const planetName = this.env.bodyName(id), km = x => Math.round(x).toLocaleString(LOC) + ' km';
    const rim = () => {
      const r = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
      return toScreen(cam, el, TMP2.copy(r).multiplyScalar(-0.55).addScaledVector(u, 0.45));
    };
    const pl = { key: 'planet', h: id === 'Moon' ? tl('Mond der Erde', 'Earth’s moon') : 'Planet', t: planetName, s: sys.def && sys.def.r ? tl(`Durchmesser ${km(sys.def.r * 2)}`, `${km(sys.def.r * 2)} across`) : '', pos: moon ? () => toScreen(cam, el, TMP2.set(0, 0, 0)) : rim };
    if (!moon) out.push(pl);
    for (const m of sys.moonList || []) {
      const isMain = moon && m.name === moon.name;
      if (!isMain && (!inView(cam, m.p, 0.8) || behindSphere(cp, m.p, 1))) continue;
      const dist = m.v ? Math.hypot(...m.v) : 0;
      out.push({ key: 'm:' + m.name, r: isMain ? 1e9 : m.r, h: tl(`Mond des ${planetName}`, `Moon of ${planetName}`), t: moonName(m.name),
        s: [m.r > 5 ? tl(`Durchmesser ${km(m.r * 2)}`, `${km(m.r * 2)} across`) : '', dist ? tl(`${km(dist)} vom ${planetName}`, `${km(dist)} from ${planetName}`) : ''].filter(Boolean).join(' · '),
        pos: () => { const q = sys.moonList.find(x => x.name === m.name); return q && !behindSphere(cam.position, q.p, 1) ? toScreen(cam, el, q.p) : null; } });
    }
    if (moon) out.push(pl);
    return out.sort((a, b) => (b.r || 0) - (a.r || 0));
  }
  // Sonnensystem: Planeten und Zwergplaneten im Bildausschnitt mit ihrem Abstand zur Sonne
  solTags(v) {
    const cam = v.camera, el = v.renderer.domElement, O = v.origin || [0, 0, 0], out = [];
    for (const q of v.objs) {
      const ok = q.kind === 'planet' || q.kind === 'dwarf' || (q.kind === 'minor' && q.cat === 'dwarf');
      if (!ok) continue;
      const P = new THREE.Vector3(q.pos[0] - O[0], q.pos[1] - O[1], q.pos[2] - O[2]);
      if (!inView(cam, P, 0.8)) continue;
      const au = Math.hypot(...q.pos);
      out.push({ key: q.id, prio: q.prio || 0, h: q.kind === 'planet' ? 'Planet' : tl('Zwergplanet', 'Dwarf planet'), t: q.name,
        s: tl(`${de(au, au < 10 ? 2 : 1)} AE von der Sonne · Licht braucht ${lightTime(au * AU)}`, `${de(au, au < 10 ? 2 : 1)} AU from the Sun · light takes ${lightTime(au * AU)}`),
        pos: () => { const O2 = v.origin || [0, 0, 0]; return toScreen(cam, el, TMP2.set(q.pos[0] - O2[0], q.pos[1] - O2[1], q.pos[2] - O2[2])); } });
    }
    return out.sort((a, b) => b.prio - a.prio);
  }
  // Himmel: Mond und Planeten über dem Horizont, dazu die hellsten Sterne im Bild
  skyTags(state) {
    if (!this.env.skyXY) return null;
    const loc = this.env.loc(), out = [];
    const f = new Frame(state.time, loc.lat, loc.lon);
    const yr = state.time.getFullYear();
    for (const b of f.bodies()) {
      if (b.id === 'Sun' || b.alt <= 0) continue;
      const id = b.id, km = b.dist * AU;
      // Abstand von der Erde zu diesem Zeitpunkt (Astronomy Engine) und die Laufzeit des Lichts
      out.push({ key: id, m: b.mag ?? 0, h: id === 'Moon' ? tl('Mond', 'Moon') : 'Planet', t: b.de,
        s: id === 'Moon' ? tl(`${Math.round(km).toLocaleString(LOC)} km von der Erde · Licht braucht ${lightTime(km)}`, `${Math.round(km).toLocaleString(LOC)} km from Earth · light takes ${lightTime(km)}`)
          : tl(`${de(b.dist, 2)} AE von der Erde · sein Licht braucht ${lightTime(km)}`, `${de(b.dist, 2)} AU from Earth · its light takes ${lightTime(km)}`),
        pos: () => { const g = new Frame(state.time, loc.lat, loc.lon).bodies().find(x => x.id === id); return g && g.alt > 0 ? this.env.skyXY(g.v) : null; } });
    }
    const cat = this.env.catalog && this.env.catalog();
    if (cat && cat.stars) {
      for (const x of cat.stars) {
        const P = PLX[x[6]];
        if (x[2] > 1.6 || !(x[4] || x[7]) || !P) continue;
        // Entfernung aus der Parallaxe; das Jahr, in dem das Licht losging, nur so genau, wie die Messung es hergibt
        const ly = 3261.56 / P[0], err = ly * P[1] / P[0];
        const lyS = ly < 20 ? de(ly, 1) : ly < 100 ? de(ly, 0) : ly < 1000 ? de(Math.round(ly / 10) * 10, 0) : de(Math.round(ly / 100) * 100, 0);
        const y0 = yr - ly, when = err < 1 ? tl(`ging ${Math.round(y0)} los`, `left in ${Math.round(y0)}`) : err < 30 ? tl(`ging um ${Math.round(y0 / 10) * 10} los`, `left around ${Math.round(y0 / 10) * 10}`) : '';
        out.push({ key: 's:' + (x[7] || x[4]), m: x[2], h: tl('Stern', 'Star'), t: EN ? (x[7] || x[4]) : x[4],
          s: tl(`${lyS} Lichtjahre entfernt`, `${lyS} light-years away`) + (when ? tl(` · sein Licht ${when}`, ` · its light ${when}`) : ''),
          pos: () => { const g = new Frame(state.time, loc.lat, loc.lon), e = g.eqjToEnu(raDecToVec(x[0], x[1])); return e[2] > 0.05 ? this.env.skyXY(e) : null; } });
      }
    }
    return out.sort((a, b) => a.m - b.m);
  }
}

// Text „entschlüsseln“: zuerst leer, dann rasten die Zeichen von links ein, davor laufen zufällige Zeichen
const GLYPH = '0123456789ABCDEFHKMNRSTXZ<>/=+#%';
function scramble(el, text, delay, dur) {
  el.textContent = '\u00a0'; let last = 0;
  const t0 = performance.now() + delay;
  const f = now => {
    if (!el.isConnected) return;
    const p = (now - t0) / dur;
    if (p < 0 || now - last < 40) { requestAnimationFrame(f); return; }
    last = now;
    if (p >= 1) { el.textContent = text; return; }
    const n = Math.floor(p * text.length); let out = text.slice(0, n);
    for (let i = n; i < Math.min(text.length, n + 5); i++) out += text[i] === ' ' ? ' ' : GLYPH[(Math.random() * GLYPH.length) | 0];
    el.textContent = out; requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
// Katalog-Kürzel wie „dw1120p1337“ nicht anzeigen
const CODE_NAME = /^dw\d|^[a-z]*\d{3,}[pm+-]\d{2,}/i;
const COS_KINDS = new Set(['gal', 'group', 'cluster', 'scl', 'arm', 'mw', 'sun', 'bh', 'gc']);
const TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3(), VS = new THREE.Vector3();
// Art der Objekte im Kosmos für die Hinweise
const KIND = { gal: ['Galaxie', 'Galaxy'], group: ['Galaxiengruppe', 'Galaxy group'], cluster: ['Galaxienhaufen', 'Galaxy cluster'], scl: ['Superhaufen', 'Supercluster'],
  arm: ['Spiralarm', 'Spiral arm'], mw: ['Unsere Galaxie', 'Our galaxy'], sun: ['Unser Stern', 'Our star'], bh: ['Schwarzes Loch', 'Black hole'], gc: ['Kugelsternhaufen', 'Globular cluster'], exo: ['Exoplaneten', 'Exoplanets'] };
// Weltpunkt → Bildschirm (CSS-Pixel), null hinter der Kamera
function toScreen(cam, el, P) {
  VS.copy(P).applyMatrix4(cam.matrixWorldInverse); if (VS.z >= 0) return null;
  VS.applyMatrix4(cam.projectionMatrix);
  const r = el.getBoundingClientRect();
  return [r.left + (VS.x + 1) / 2 * r.width, r.top + (1 - VS.y) / 2 * r.height];
}
// liegt der Punkt im Bildausschnitt (mit etwas Rand) und vor der Kamera?
function inView(cam, P, m = 0.88) {
  VS.copy(P).applyMatrix4(cam.matrixWorldInverse); if (VS.z >= 0) return false;
  VS.applyMatrix4(cam.projectionMatrix);
  return Math.abs(VS.x) < m && Math.abs(VS.y) < m;
}
// verdeckt eine Kugel (Mittelpunkt 0, Radius R) die Sicht von C nach P?
function behindSphere(C, P, R) {
  const dx = P.x - C.x, dy = P.y - C.y, dz = P.z - C.z, L2 = dx * dx + dy * dy + dz * dz;
  const t = Math.max(0, Math.min(1, -(C.x * dx + C.y * dy + C.z * dz) / L2));
  const x = C.x + dx * t, y = C.y + dy * t, z = C.z + dz * t;
  return t > 0 && t < 1 && x * x + y * y + z * z < R * R;
}
const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const GAL_N = new THREE.Vector3(0, 0, 1);
const lb = (l, b) => new THREE.Vector3(Math.cos(b * D2R) * Math.cos(l * D2R), Math.cos(b * D2R) * Math.sin(l * D2R), Math.sin(b * D2R));
const SG_N = lb(47.37, 6.32);
const COS_REF = new THREE.Vector3().crossVectors(GAL_N, SG_N).normalize();     // steht senkrecht auf beiden Achsen
const EPS = 23.4392911 * D2R;
const ECL_N = new THREE.Vector3(0, -Math.sin(EPS), Math.cos(EPS));
const SOL_REF = new THREE.Vector3(1, 0, 0);
function slerp(a, b, t) { const q = new THREE.Quaternion().setFromUnitVectors(a, b); return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, t)).normalize(); }
const DIR_LONG = EN ? { N: 'north', NE: 'northeast', E: 'east', SE: 'southeast', S: 'south', SW: 'southwest', W: 'west', NW: 'northwest' } : { N: 'Norden', NO: 'Nordosten', O: 'Osten', SO: 'Südosten', S: 'Süden', SW: 'Südwesten', W: 'Westen', NW: 'Nordwesten' };
const dirLong = d => DIR_LONG[d] || d;
const fovText = f => f >= 1 ? de(f, f < 10 ? 1 : 0) + '°' : de(f * 60, f * 60 < 10 ? 1 : 0) + '′';
// Anteil deckender Bildpunkte im inneren Bildbereich
function filled(img) {
  try {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40;
    const x = c.getContext('2d'), W = img.naturalWidth, H = img.naturalHeight;
    x.drawImage(img, W * 0.1, H * 0.1, W * 0.8, H * 0.8, 0, 0, 40, 40);
    const d = x.getImageData(0, 0, 40, 40).data; let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
    return n / 1600 > 0.97;
  } catch { return false; }
}
export { LY_KPC };
