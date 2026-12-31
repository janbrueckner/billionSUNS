// Bildschirmschoner „Reise“: sehr langsame Fahrten durch Kosmos, Sonnensystem, Planetensysteme,
// Teleskopaufnahmen und den Himmel am Standort. Alles an echten Orten zu echten Zeiten,
// Bewegung durch Kamera und Zeitraffer. Aufnahmen und Kamerawege werden zufällig gezogen,
// so dass sich kein Bild wiederholt. Die Ansichten selbst stellt app.js über `env` bereit.
import * as THREE from 'three';
import { Frame, raDecToVec, vecToAltAz, dirName } from './astro.js';
import { tl, EN, LOC, moonName } from './i18n.js';

const D2R = Math.PI / 180, AU = 149597870.7, LY_KPC = 3261.56;
const FADE = 2600;                     // Überblendung über Schwarz (ms)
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
// Kameraweg für eine Einstellung: Drehung, Höhe und Abstand gleiten gemeinsam
// Ab und zu (push) fährt die Kamera in der zweiten Hälfte zusätzlich langsam auf das Ziel zu
function path(dur, o) {
  const az0 = o.az ?? rnd(0, Math.PI * 2), daz = (o.daz ?? rnd(0.16, 0.42)) * sgn();
  const el0 = o.el0 * D2R, el1 = (o.el1 ?? o.el0) * D2R;
  const push = o.push ?? (Math.random() < 0.4 ? rnd(0.42, 0.62) : 1), p0 = rnd(0.35, 0.5);
  return t => ({ az: az0 + daz * t, el: lerp(el0, el1, smooth(t)), d: lerpLog(o.d0, o.d1, smooth(t)) * lerpLog(1, push, smooth(clamp01((t - p0) / (1 - p0)))) });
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
// more: Zusatzangaben, die einige Sekunden nach dem Titel in Rot erscheinen
const HST = 'NASA, ESA, STScI (Hubble)';
const PHOTOS = [
  { f: 'hst-e000842', n: 'Säulen der Schöpfung im Infrarot · M16', k: 'Sternentstehung · Hubble', c: HST, ra: 274.7125, dec: -13.8333, dist: 'rund 7000 Lichtjahre',
    more: ['Adlernebel · Sternbild Schlange', 'Infrarotlicht durchdringt den Staub', 'Hubble WFC3 · 2015'] },
  { f: 'hst-e002076', n: 'Mystic Mountain im Carinanebel', k: 'Sternentstehung · Hubble', c: HST, ra: 161.0, dec: -59.9, dist: 'rund 7500 Lichtjahre',
    more: ['Säule aus kaltem Gas und Staub', 'Sternbild Kiel des Schiffs', 'Aufnahme zum 20. Jahrestag von Hubble · 2010'] },
  { f: 'hst-e001955', n: 'Im Herzen des Lagunennebels · M8', k: 'Sternentstehung · Hubble', c: HST, ra: 270.925, dec: -24.38,
    more: ['Junge heiße Sterne formen Gas und Staub', 'Sternbild Schütze', 'Hubble ACS · 2010'] },
  { f: 'pia14415', n: 'Tarantelnebel', k: 'Große Magellansche Wolke · Hubble, Chandra, Spitzer', c: 'NASA, ESA, CXC, JPL-Caltech, STScI', ra: 84.6766, dec: -69.1009, dist: 'rund 160 000 Lichtjahre',
    more: ['Röntgenlicht · Chandra', 'Sichtbares Licht · Hubble', 'Infrarot · Spitzer', 'Sternbild Schwertfisch'] },
  { f: 'hst-e002039', n: 'Blasen und junge Sterne · N11', k: 'Große Magellansche Wolke · Hubble', c: HST, ra: 74.2, dec: -66.4, dist: 'rund 160 000 Lichtjahre',
    more: ['Sternentstehungsgebiet LHA 120-N 11', 'Eine der größten Hubble-Aufnahmen eines Sternentstehungsgebiets', 'Begleitgalaxie der Milchstraße'] },
  { f: 'hst-e002154', n: 'Balkenspiralgalaxie NGC 1300', k: 'Galaxie · Hubble', c: HST, ra: 49.9208, dec: -19.4111,
    more: ['Balken aus Sternen mit zwei großen Spiralarmen', 'Sternbild Eridanus'] },
  { f: 'pia25433', n: 'Adlernebel im Infrarot · M16', k: 'Sternentstehung · WISE', c: 'NASA, JPL-Caltech (WISE)', ra: 274.70, dec: -13.80, dist: 'rund 5700 Lichtjahre',
    more: ['Die ganze Wolke um die Säulen der Schöpfung', 'Sternbild Schlange', 'Wide-field Infrared Survey Explorer'] },
  { f: 'hst-e000117', n: 'Spiralgalaxie NGC 1448', k: 'Galaxie · Hubble', c: HST, ra: 56.133, dec: -44.644, dist: 'rund 50 Mio. Lichtjahre',
    more: ['Spiralgalaxie fast von der Kante gesehen', 'Sternbild Pendeluhr', 'Hubble WFC3'] },
  { f: 'pia15226', n: 'Sombrerogalaxie · M104', k: 'Galaxie · Hubble', c: 'NASA, STScI, AURA (Hubble)', ra: 189.9976, dec: -11.6231,
    more: ['Am Südrand des Virgo-Galaxienhaufens', 'Staubband vor dem hellen Zentrum', 'Sternbild Jungfrau'] },
  { f: 'pia03606', n: 'Krebsnebel · M1', k: 'Supernova-Überrest · Hubble', c: 'NASA, ESA, JPL, Arizona State Univ. (Hubble)', ra: 83.6331, dec: 22.0145, dist: 'rund 6500 Lichtjahre',
    more: ['Überrest der Supernova von 1054', 'Zusammengesetzt aus 24 Einzelaufnahmen', 'Sternbild Stier'] },
  { f: 'hst-e000158', n: 'Spiralgalaxie NGC 3274', k: 'Galaxie · Hubble', c: HST, ra: 158.07, dec: 27.67, dist: 'über 20 Mio. Lichtjahre',
    more: ['Fünf Filter von Ultraviolett bis Infrarot', 'Entdeckt 1783 von Wilhelm Herschel', 'Sternbild Löwe'] },
  { f: 'hst-e000097', n: 'NGC 4302 und NGC 4298', k: 'Spiralgalaxien · Hubble', c: HST, ra: 185.43, dec: 14.60,
    more: ['NGC 4302 genau von der Kante', 'NGC 4298 um 70° geneigt', 'Aufnahme zum 27. Jahrestag von Hubble · 2017'] },
  { f: 'hst-e001033', n: 'Galaxienhaufen SDSS J1531+3414', k: 'Gravitationslinse · Hubble', c: HST, ra: 232.79, dec: 34.24,
    more: ['Blaue Bögen: verzerrte Galaxien weit dahinter', 'Kette junger Sternhaufen um zwei elliptische Galaxien', 'Sternbild Nördliche Krone'] },
  { f: 'pia01322', n: 'Im Herzen des Orionnebels', k: 'Sternentstehung · Spitzer und Hubble', c: 'NASA, JPL-Caltech, STScI', ra: 83.8221, dec: -5.3911, dist: 'rund 1500 Lichtjahre',
    more: ['Infrarot · Spitzer', 'Sichtbares Licht · Hubble', 'Sternbild Orion'] },
  { f: 'hst-e002063', n: 'Sternentstehungsgebiet NGC 2467', k: 'Sternentstehung · Hubble', c: HST, ra: 118.17, dec: -26.40,
    more: ['Staubwolken vor leuchtendem Gas', 'Heiße junge blaue Sterne', 'Sternbild Achterdeck des Schiffs'] },
  { f: 'pia13448', n: 'Flammennebel und Pferdekopf', k: 'Orion-Molekülwolke · WISE', c: 'NASA, JPL-Caltech, UCLA (WISE)', ra: 85.30, dec: -2.20,
    more: ['Flammennebel, Pferdekopfnebel und NGC 2023', 'Teil der Orion-Molekülwolke', 'Sternbild Orion'] },
  { f: 'pia18905', n: 'Pferdekopfnebel im Infrarot', k: 'Dunkelwolke · Spitzer', c: 'NASA, JPL-Caltech (Spitzer)', ra: 85.2458, dec: -2.4583, dist: 'rund 1400 Lichtjahre',
    more: ['Spitzer-Weltraumteleskop · 2014', 'Sternbild Orion'] },
];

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
    // In der Sendung nur Pressebilder (photo), in der App zusätzlich lagerichtige Himmelsaufnahmen (image)
    this.types = new Bag(env.stream ? ['cosmos', 'planet', 'photo', 'galaxy', 'solar', 'cosmosTrip', 'photo', 'planet', 'galaxy', 'sky']
      : ['cosmos', 'planet', 'image', 'galaxy', 'solar', 'cosmosTrip', 'photo', 'planet', 'galaxy', 'sky', 'image']);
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
    this.onKey = e => { if (e.key === 'Tab') return; this.stop(); };
    this.onMove = e => {
      if (e.pointerType !== 'mouse') return;
      if (!this.m0) { this.m0 = [e.clientX, e.clientY]; return; }
      if (Math.hypot(e.clientX - this.m0[0], e.clientY - this.m0[1]) > 40) this.stop();
    };
    this.onDown = e => { e.preventDefault(); e.stopPropagation(); this.stopAfterUp = true; };
    this.onUp = e => { if (this.stopAfterUp) { e.preventDefault(); e.stopPropagation(); this.stopAfterUp = false; this.stop(); } };
    this.onVis = () => { if (this.active && document.visibilityState === 'visible') this.lock(); };
    this.onFs = () => { if (this.active && this.fs && !document.fullscreenElement && !document.webkitFullscreenElement) { this.fs = false; } };
  }

  // ---------- Start und Ende ----------
  start() {
    if (this.active) return;
    this.active = true; const tok = ++this.token;
    this.m0 = null; this.stopAfterUp = false;
    document.body.classList.add('saver');
    this.el.hidden = false; this.fadeEl.style.transition = 'none'; this.fadeEl.style.opacity = 1;
    this.cap.classList.remove('on'); this.imgBox.innerHTML = '';
    this.el.classList.toggle('stream', !!this.env.stream);
    if (!this.env.stream) {
      // Sendebetrieb (?stream): läuft ohne Ende, Eingaben beenden nichts
      this.hint.classList.add('on'); setTimeout(() => this.hint.classList.remove('on'), 4500);
      addEventListener('keydown', this.onKey, true);
      this.el.addEventListener('pointermove', this.onMove);
      this.el.addEventListener('pointerdown', this.onDown, true);
      addEventListener('pointerup', this.onUp, true);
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
    removeEventListener('keydown', this.onKey, true);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerdown', this.onDown, true);
    removeEventListener('pointerup', this.onUp, true);
    document.removeEventListener('visibilitychange', this.onVis);
    if (this.cur && this.cur.leave) try { this.cur.leave(); } catch { /* egal */ }
    this.cur = null;
    this.env.sky(null);
    if (this.wl) { this.wl.release().catch(() => {}); this.wl = null; }
    this.fullscreen(false);
    this.el.hidden = true; this.imgBox.innerHTML = '';
    document.body.classList.remove('saver');
    this.env.done();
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

  // ---------- Ablauf ----------
  async cycle(tok) {
    // Sendung: mit einem Teleskopbild beginnen – wer zuschaltet, soll sofort etwas Prächtiges sehen
    let shot = (this.env.stream && await Promise.resolve().then(() => this.make('photo', tok)).catch(() => null)) || await this.nextShot(tok), first = true;
    while (tok === this.token) {
      let ok = false;
      try { ok = await shot.enter(); } catch (e) { console.error(e); ok = false; }
      if (tok !== this.token) return;
      if (!ok) { shot = await this.nextShot(tok, shot.type); continue; }
      this.cur = shot; shot.t0 = performance.now(); this.frame();
      // Bild erst nach zwei gezeichneten Bildern aufblenden
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      this.fade(false); this.showCap(shot, first); first = false;
      const nextP = this.nextShot(tok, shot.type);
      await this.wait(shot.dur * 1000 - FADE - 600, tok);
      if (tok !== this.token) return;
      this.hideMore(); this.cap.classList.remove('on');
      await this.wait(600, tok);
      this.fade(true);
      await this.wait(FADE + 100, tok);
      if (tok !== this.token) return;
      if (shot.leave) shot.leave();
      this.cur = null;
      shot = await nextP;
    }
  }
  async nextShot(tok, avoid) {
    for (let i = 0; i < 12; i++) {
      let type = this.types.next();
      const fam = t => ({ cosmosTrip: 'cosmos', galaxy: 'cosmos', photo: 'image' })[t] || t;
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
  frame() {
    const s = this.cur; if (!s || !s.tick) return;
    const el = (performance.now() - s.t0) / 1000;
    try { s.tick(clamp01(el / s.dur), el); } catch (e) { if (!this.tickErr) { this.tickErr = true; console.error(e); } }
    const t = performance.now();
    if (s.data && t - (this.capT || 0) > 500) { this.capT = t; const v = s.data(); if (v !== this.capData) { this.capData = v; this.cap.querySelector('.svData').textContent = v; } }
    if (this.moreOn && t - (this.moreT || 0) > 4000) { this.moreT = t; this.fillMore(s); }
  }
  // Zusatzangaben in Rot: was gerade im Bild ist (Monde, Galaxien, Planeten, Sterne) oder Daten zur Aufnahme
  fillMore(s) {
    let m = null;
    try { m = s.more && s.more(); } catch (e) { m = null; }
    const items = m && m.items ? m.items.filter(Boolean).slice(0, 6) : [];
    const box = this.cap.querySelector('.svMore'), key = items.length ? m.h + '|' + items.join('|') : '';
    if (key === this.moreKey) return;
    this.moreKey = key;
    if (!items.length) return;          // einmal gezeigt, bleibt es ruhig stehen
    box.querySelector('.svMoreH').textContent = m.h;
    box.querySelector('.svMoreL').innerHTML = items.map(x => `<li>${esc(x)}</li>`).join('');
    box.classList.add('on');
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
    // nach einigen Sekunden: Zusatzangaben
    const box = c.querySelector('.svMore'); box.classList.remove('on'); this.moreOn = false; this.moreKey = null;
    setTimeout(() => { if (this.cur === s) { this.moreOn = true; this.moreT = performance.now(); this.fillMore(s); } }, 2200 + rnd(7000, 9500));
  }
  hideMore() { this.moreOn = false; this.moreKey = null; this.cap.querySelector('.svMore').classList.remove('on'); }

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
    const dur = rnd(55, 75);
    let v, P, o;
    const sh = {
      type: 'cosmos', dur, kicker: D.k, title: D.t || '',
      enter: async () => {
        v = await this.env.cosmos(); if (!v || !v.byId.has(D.id)) return false;
        o = v.byId.get(D.id); if (!D.t) sh.title = o.name;
        v.focus(D.id, { instant: true }); v.fly = null; v.controls.minDistance = 1e-6;
        const base = v.fitDist(o.view);
        P = path(dur, { el0: D.el0, el1: D.el1, d0: base * D.m0, d1: base * D.m1 });
        this.cosUp = o.up === 'sg' ? SG_N : GAL_N;
        return true;
      },
      tick: t => { const p = P(t); this.cosPose(v, new THREE.Vector3(...o.pos), this.cosUp, p); },
      data: () => this.cosData(v, o),
      more: () => this.cosMore(v, o),
    };
    return sh;
  }
  // Einzelne Galaxie als 3D-Modell: Start im Blick von der Erde aus, dann langsam darum herum
  async galaxyShot() {
    const dur = rnd(60, 80);
    let v, o, P, face, up;
    const sh = {
      type: 'galaxy', dur, kicker: '', title: '',
      enter: async () => {
        v = await this.env.cosmos(); if (!v || !v.models || !v.models.length) return false;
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
      more: () => this.cosMore(v, o),
    };
    return sh;
  }
  // Fahrt von einer Größenordnung in die nächste: hier sieht man die Objekte vorbeiziehen
  async tripShot([a, b]) {
    if (Math.random() < 0.4) [a, b] = [b, a];
    const dur = rnd(80, 100);
    let v, A, B, P, d0, d1, hump, upA, upB;
    const zoomT = pushIn(0.6);
    const sh = {
      type: 'cosmosTrip', dur, kicker: tl('Reise durch die Größenordnungen', 'Journey through the scales'), title: '',
      enter: async () => {
        v = await this.env.cosmos(); if (!v || !v.byId.has(a) || !v.byId.has(b)) return false;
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
      more: () => this.cosMore(v, null, [A, B]),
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
    const rate = RATE[id] * rnd(0.8, 1.25), dur = rnd(55, 75);
    let o, P, t0, moon, up, ref;
    const sh = {
      type: 'planet', dur, kicker: '', title: '',
      enter: async () => {
        o = await this.env.orrery(id); if (!o) return false;
        const sys = o.sys, view = o.view;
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
      more: () => o && this.orMore(o, moon, this.env.bodyName(id)),
    };
    return sh;
  }

  // ---------- Sonnensystem ----------
  async solarShot(kind) {
    const dur = rnd(60, 80);
    let v, P, t0, rate, sunRef = null;
    const sh = {
      type: 'solar', dur, kicker: tl('Sonnensystem', 'Solar System'), title: '',
      enter: async () => {
        v = await this.env.solar(); if (!v) return false;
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
      more: () => v && this.solMore(v),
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
    const dur = rnd(55, 70), rate = rnd(30, 50), az0 = rnd(0, 360), daz = rnd(10, 22) * sgn();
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
      more: () => this.skyMore(state),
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
    const img = new Image(); img.decoding = 'async'; img.alt = '';
    const ok = await new Promise(r => { const tm = setTimeout(() => r(false), 45000); img.onload = () => { clearTimeout(tm); r(true); }; img.onerror = () => { clearTimeout(tm); r(false); }; img.src = new URL(it.f + '.jpg', PHOTO_DIR).href; });
    if (!ok || tok !== this.token) return null;
    try { await img.decode(); } catch { /* geladen */ }
    const sh = this.kenBurns(img, rnd(38, 50), it.k, it.n, () => {
      const parts = [it.dist, `${tl('Bild', 'image')} ${it.c}`];
      if (it.ra != null) parts.push(this.altText(it.ra, it.dec));
      return parts.filter(Boolean).join(' · ');
    }, 'photo');
    if (it.more) sh.more = () => ({ h: tl('Daten', 'Data'), items: it.more });
    return sh;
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

  // ---------- Was ist gerade im Bild? ----------
  // Kosmos: benannte Objekte im Bildausschnitt, die groß genug erscheinen; wichtige und große zuerst
  cosMore(v, o, ex = []) {
    if (!v) return null;
    const cam = v.camera, cp = cam.position, skip = new Set([o, ...ex].filter(Boolean).map(x => x.id)), out = [];
    for (const q of v.objs) {
      if (skip.has(q.id) || !q.name || !COS_KINDS.has(q.kind) || CODE_NAME.test(q.name)) continue;
      const P = TMP.set(q.pos[0], q.pos[1], q.pos[2]), d = P.distanceTo(cp);
      if (d < q.r * 1.6) continue;                       // Kamera steckt darin
      const ang = q.r / d;
      if (ang > 0.8 || (ang < 0.004 && (q.prio || 0) < 95)) continue;
      if (!inView(cam, P)) continue;
      out.push({ n: q.name, s: (q.prio || 0) + 14 * Math.log10(ang + 1e-9) });
    }
    return { h: tl('Im Bild', 'In view'), items: [...new Set(out.sort((a, b) => b.s - a.s).map(x => x.n))].slice(0, 5) };
  }
  // Planet: sichtbare Monde (nicht hinter dem Planeten), im Mond-Modus auch der Planet
  orMore(o, moon, planetName) {
    const sys = o.sys, cam = o.view.camera, cp = cam.position, out = [];
    if (moon && inView(cam, TMP.set(0, 0, 0))) out.push({ n: planetName, r: Infinity });
    for (const m of sys.moonList || []) {
      if (moon && m.name === moon.name) continue;
      if (!inView(cam, m.p) || behindSphere(cp, m.p, 1)) continue;
      out.push({ n: moonName(m.name), r: m.r });
    }
    out.sort((a, b) => b.r - a.r);
    const items = out.slice(0, 5).map(x => x.n);
    // im Mond-Modus ohne Nachbarn: Daten zum Mond
    if (moon && !items.length) {
      const m = (sys.moonList || []).find(x => x.name === moon.name);
      const km = m && m.v ? Math.hypot(...m.v) : 0;
      return { h: moonName(moon.name), items: [`${tl('Durchmesser', 'Diameter')} ${Math.round(moon.r * 2).toLocaleString(LOC)} km`, km && tl(`Abstand zum ${planetName} ${Math.round(km).toLocaleString(LOC)} km`, `Distance from ${planetName} ${Math.round(km).toLocaleString(LOC)} km`)] };
    }
    if (out.length > 6) items.push(tl(`und ${out.length - 5} weitere Monde`, `and ${out.length - 5} more moons`));
    else if (out.length === 6) items.push(out[5].n);
    return { h: tl('Im Bild', 'In view'), items };
  }
  // Sonnensystem: Planeten, Zwergplaneten und nahe Monde im Bildausschnitt
  solMore(v) {
    const cam = v.camera, cp = cam.position, O = v.origin || [0, 0, 0], out = [];
    for (const q of v.objs) {
      if (q.id === v.focusId) continue;
      const ok = q.kind === 'planet' || q.kind === 'dwarf' || q.kind === 'sun' || (q.kind === 'minor' && q.cat === 'dwarf') || q.kind === 'moon';
      if (!ok) continue;
      const P = TMP.set(q.pos[0] - O[0], q.pos[1] - O[1], q.pos[2] - O[2]);
      if (q.kind === 'moon' && P.distanceTo(cp) > 0.03) continue;
      if (!inView(cam, P)) continue;
      out.push(q);
    }
    return { h: tl('Im Bild', 'In view'), items: out.sort((a, b) => (b.prio || 0) - (a.prio || 0)).slice(0, 6).map(q => q.name) };
  }
  // Himmel: Mond und Planeten über dem Horizont, dazu die hellsten Sterne im Bild
  skyMore(state) {
    if (!this.env.skyProj) return null;
    const loc = this.env.loc(), f = new Frame(state.time, loc.lat, loc.lon), out = [];
    for (const b of f.bodies()) if (b.id !== 'Sun' && b.alt > 0 && this.env.skyProj(b.v)) out.push(b.de);
    const cat = this.env.catalog && this.env.catalog();
    if (cat && cat.stars) {
      const st = [];
      for (const x of cat.stars) {
        if (x[2] > 1.6 || !x[4]) continue;
        const v = f.eqjToEnu(raDecToVec(x[0], x[1])); if (v[2] <= 0.02) continue;
        if (this.env.skyProj(v)) st.push(x);
      }
      st.sort((a, b) => a[2] - b[2]).slice(0, Math.max(0, 6 - out.length)).forEach(x => out.push(x[4]));
    }
    return { h: tl('Im Bild', 'In view'), items: out };
  }
}

// Katalog-Kürzel wie „dw1120p1337“ nicht anzeigen
const CODE_NAME = /^dw\d|^[a-z]*\d{3,}[pm+-]\d{2,}/i;
const COS_KINDS = new Set(['gal', 'group', 'cluster', 'scl', 'arm', 'mw', 'sun', 'bh', 'gc']);
const TMP = new THREE.Vector3(), VS = new THREE.Vector3();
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
