// Kurze Erklärtexte und Wikipedia-Artikel (deutschsprachige Wikipedia)

import { EN, tl, WIKI_HOST } from './i18n.js';

const BODY_TEXT_DE = {
  Sun: 'Unser Stern: eine Kugel aus heißem Plasma, rund 109-mal so groß wie die Erde, mit etwa 99,8 % der Masse des Sonnensystems. Nie ohne geprüften Sonnenfilter direkt hineinsehen – auch nicht mit Fernglas oder Teleskop.',
  Earth: 'Unser Heimatplanet, der dritte von der Sonne und der einzige bekannte Ort mit Leben. Rund 71 % der Oberfläche sind von Ozeanen bedeckt; ein Umlauf um die Sonne dauert ein Jahr.',
  Moon: 'Der einzige natürliche Begleiter der Erde, im Mittel 384.400 km entfernt. Durch die gebundene Rotation zeigt er uns immer dieselbe Seite; Krater und die dunklen Mare-Ebenen sieht man schon im Fernglas. Am eindrucksvollsten ist die Schattengrenze zwischen Tag und Nacht.',
  Mercury: 'Der kleinste und sonnennächste Planet, ein Umlauf dauert 88 Tage. Am Himmel entfernt er sich nie mehr als etwa 28° von der Sonne – daher nur kurz in der Abend- oder Morgendämmerung tief am Horizont zu sehen.',
  Venus: 'Fast so groß wie die Erde, aber unter einer dichten Kohlendioxid-Atmosphäre mit Schwefelsäurewolken verborgen; am Boden herrschen rund 460 °C. Nach Sonne und Mond das hellste Objekt am Himmel. Im Fernglas oder Teleskop zeigt sie Phasen wie der Mond.',
  Mars: 'Der rote Planet, etwa halb so groß wie die Erde. Eisenoxid färbt die Oberfläche; er hat Polkappen, den Riesenvulkan Olympus Mons und das Grabensystem Valles Marineris. Etwa alle 26 Monate steht er in Opposition zur Sonne und ist dann besonders hell.',
  Jupiter: 'Der größte Planet, ein Gasriese mit mehr als doppelt so viel Masse wie alle anderen Planeten zusammen. Im Teleskop sieht man Wolkenbänder und den Großen Roten Fleck, die vier Galileischen Monde schon im Fernglas – ihre Stellung ändert sich von Stunde zu Stunde.',
  Saturn: 'Der Ringplanet. Die Ringe bestehen aus Eis- und Gesteinsbrocken, spannen rund 270.000 km auf und sind dabei größtenteils nur einige zehn Meter dick. Schon ein kleines Teleskop zeigt sie; Titan ist als heller Punkt daneben zu erkennen.',
  Uranus: 'Ein Eisriese, dessen Rotationsachse um rund 98° gekippt ist – er rollt gewissermaßen auf seiner Bahn um die Sonne. Mit etwa 5,7 mag an der Grenze des mit bloßem Auge Sichtbaren; im Teleskop ein kleines grünblaues Scheibchen.',
  Neptune: 'Der äußerste Planet, ein Eisriese rund 30-mal so weit von der Sonne entfernt wie die Erde; ein Umlauf dauert 165 Jahre. Mit knapp 8 mag nur mit Fernglas oder Teleskop zu sehen.',
  Pluto: 'Zwergplanet im Kuipergürtel, kleiner als der Erdmond. Die Sonde New Horizons zeigte 2015 eine herzförmige Ebene aus Stickstoffeis (Sputnik Planitia). Mit rund 14–15 mag nur in größeren Teleskopen sichtbar.',
  'minor:1': 'Größtes Objekt im Asteroidengürtel und kleinster Zwergplanet, knapp 950 km groß. Die Sonde Dawn kartierte Ceres 2015–2018, darunter helle Salzablagerungen im Krater Occator.',
  'minor:4': 'Vesta ist mit 525 km Durchmesser der zweitgrößte Körper im Asteroidengürtel und der hellste Asteroid am Himmel. Am Südpol liegt der Einschlagkrater Rheasilvia, 505 km groß; Bruchstücke von dort fallen als Meteoriten auf die Erde. Die Sonde Dawn umkreiste Vesta von Juli 2011 bis September 2012.',
  'minor:136199': 'Zwergplanet, fast so groß wie Pluto und etwas massereicher. Ihre Entdeckung 2005 führte 2006 zur heutigen Definition des Begriffs „Planet". Sie hat einen Mond, Dysnomia.',
  'minor:136108': 'Länglicher Zwergplanet, der sich in knapp 4 Stunden einmal dreht. Er besitzt einen Ring und zwei Monde, Hiʻiaka und Namaka.',
  'minor:136472': 'Zwergplanet im Kuipergürtel, nach Pluto eines der hellsten Objekte dort; er hat einen kleinen Mond.',
  'minor:90377': 'Eines der fernsten bekannten Objekte im Sonnensystem: Die stark gestreckte Bahn reicht bis rund 900 AE hinaus, ein Umlauf dauert über 11.000 Jahre.',
  'minor:50000': 'Großes Kuipergürtel-Objekt mit dem Mond Weywot und einem Ring, der überraschend weit außerhalb der Roche-Grenze liegt.',
  'minor:225088': 'Eines der größten Objekte jenseits von Neptun, auffällig rötlich, mit dem Mond Xiangliu.',
  'minor:90482': 'Kuipergürtel-Objekt in derselben 2:3-Resonanz mit Neptun wie Pluto – steht aber stets auf der gegenüberliegenden Seite seiner Bahn. Mond: Vanth.',
  'minor:308933': 'Einer der Körper mit den extremsten bekannten Bahnen: Er kommt der Sonne bis auf 24 AE nahe – innerhalb der Neptunbahn – und entfernt sich bis auf rund 1600 AE. Ein Umlauf dauert über 20.000 Jahre. Entdeckt 2006 in Daten des Sloan Digital Sky Survey; er könnte aus der inneren Oortschen Wolke stammen (Becker et al. 2008). Sein Durchmesser ist nur geschätzt, rund 100 km.',
  'minor:486958': 'Ein urtümlicher Körper aus zwei verschmolzenen Teilen. New Horizons flog am 1. Januar 2019 vorbei – das fernste Objekt, das je eine Sonde besucht hat.',
  'minor:1I': 'Der erste bekannte Besucher aus einem anderen Sternsystem, 2017 entdeckt. Auf einer hyperbolischen Bahn verlässt er das Sonnensystem für immer.',
  'minor:2I': 'Der erste bekannte interstellare Komet, 2019 entdeckt; er fliegt auf einer hyperbolischen Bahn wieder hinaus.',
  'minor:3I': 'Der dritte bekannte interstellare Besucher, ein Komet, entdeckt 2025. Seinen sonnennächsten Punkt erreichte er Ende Oktober 2025.',
};

const MOON_TEXT_DE = {
  Phobos: 'Der größere Marsmond, etwa 22 km groß. Er umrundet Mars in 7,7 Stunden – schneller, als Mars sich dreht – und nähert sich langsam; in einigen zehn Millionen Jahren wird er zerbrechen oder einschlagen.',
  Deimos: 'Der kleinere, äußere Marsmond, etwa 12 km groß, ein Umlauf dauert gut 30 Stunden.',
  Amalthea: 'Rötlicher, unregelmäßig geformter Mond (etwa 250 km lang), der Jupiter innerhalb der Bahn von Io umkreist.',
  Io: 'Der vulkanisch aktivste Körper im Sonnensystem: Jupiters Gezeitenkräfte heizen sein Inneres, Hunderte Vulkane fördern Schwefel und Lava.',
  Europa: 'Eismond mit einem globalen Salzwasserozean unter der Eiskruste – einer der aussichtsreichsten Orte für die Suche nach Leben außerhalb der Erde.',
  Ganymed: 'Der größte Mond im Sonnensystem, größer als der Planet Merkur, und der einzige Mond mit eigenem Magnetfeld.',
  Kallisto: 'Der äußerste Galileische Mond mit einer der am dichtesten verkraterten Oberflächen im Sonnensystem.',
  Mimas: 'Kleiner Eismond mit dem riesigen Krater Herschel, der fast ein Drittel seines Durchmessers einnimmt.',
  Enceladus: 'Kleiner, sehr heller Eismond: Am Südpol schießen Wasserfontänen aus einem unterirdischen Ozean ins All und speisen Saturns E-Ring.',
  Tethys: 'Eismond mit dem großen Einschlagkrater Odysseus und dem langen Grabensystem Ithaca Chasma.',
  Dione: 'Eismond mit hellen Eisklippen; auf seiner Bahn laufen zwei kleine Trojaner-Monde mit.',
  Rhea: 'Saturns zweitgrößter Mond, ein stark verkraterter Körper aus Eis und Gestein.',
  Titan: 'Saturns größter Mond und der einzige Mond mit dichter Atmosphäre. Unter dem orangen Dunst liegen Seen aus flüssigem Methan und Ethan.',
  Hyperion: 'Unregelmäßig geformter, schwammartig aussehender Mond, der chaotisch taumelt.',
  Iapetus: 'Zweifarbiger Mond: eine Hälfte fast schwarz, die andere hell wie Schnee, dazu ein markanter Wall entlang des Äquators.',
  Miranda: 'Kleinster der großen Uranusmonde mit bizarr zusammengestückelter Oberfläche und Steilwänden von bis zu rund 20 km Höhe (Verona Rupes).',
  Ariel: 'Der hellste der großen Uranusmonde, mit vergleichsweise junger Oberfläche und langen Grabenbrüchen.',
  Umbriel: 'Der dunkelste der großen Uranusmonde, alt und stark verkratert.',
  Titania: 'Der größte Uranusmond, durchzogen von riesigen Canyons und Bruchsystemen.',
  Oberon: 'Der äußerste große Uranusmond, alt und dicht verkratert.',
  Triton: 'Neptuns großer Mond läuft rückläufig um – vermutlich ein eingefangenes Kuipergürtel-Objekt. Voyager 2 beobachtete 1989 Fontänen aus Stickstoff.',
  Proteus: 'Neptuns zweitgrößter Mond, dunkel und kantig – nahezu so groß, wie ein Körper sein kann, ohne sich durch die eigene Schwerkraft zur Kugel zu runden.',
  Charon: 'Plutos großer Begleiter, halb so groß wie Pluto. Beide sind gebunden und zeigen einander stets dieselbe Seite.',
};

const BODY_TEXT_EN = {
  Sun: 'Our star: a sphere of hot plasma about 109 times the size of Earth, holding about 99.8 % of the Solar System’s mass. Never look directly at it without a certified solar filter – not even with binoculars or a telescope.',
  Earth: 'Our home planet, the third from the Sun and the only known place with life. About 71 % of the surface is covered by oceans; one orbit around the Sun takes a year.',
  Moon: 'Earth’s only natural satellite, on average 384,400 km away. Because of its tidally locked rotation it always shows us the same side; craters and the dark maria are visible even in binoculars. Most striking is the terminator between day and night.',
  Mercury: 'The smallest planet and the closest to the Sun; one orbit takes 88 days. In the sky it never strays more than about 28° from the Sun – so it is only briefly visible low on the horizon in evening or morning twilight.',
  Venus: 'Almost as large as Earth, but hidden beneath a dense carbon dioxide atmosphere with sulfuric acid clouds; the surface is around 460 °C. After the Sun and Moon the brightest object in the sky. In binoculars or a telescope it shows phases like the Moon.',
  Mars: 'The red planet, about half the size of Earth. Iron oxide colors its surface; it has polar caps, the giant volcano Olympus Mons and the canyon system Valles Marineris. About every 26 months it is at opposition and then especially bright.',
  Jupiter: 'The largest planet, a gas giant with more than twice the mass of all the other planets combined. A telescope shows cloud bands and the Great Red Spot; the four Galilean moons are visible even in binoculars – their positions change from hour to hour.',
  Saturn: 'The ringed planet. The rings consist of chunks of ice and rock, span around 270,000 km and are mostly only a few tens of meters thick. Even a small telescope shows them; Titan can be seen as a bright dot beside the planet.',
  Uranus: 'An ice giant whose rotation axis is tilted by about 98° – it more or less rolls along its orbit around the Sun. At about magnitude 5.7 it is at the limit of naked-eye visibility; in a telescope a small green-blue disk.',
  Neptune: 'The outermost planet, an ice giant about 30 times farther from the Sun than Earth; one orbit takes 165 years. At just under magnitude 8 it can only be seen with binoculars or a telescope.',
  Pluto: 'A dwarf planet in the Kuiper belt, smaller than Earth’s Moon. In 2015 the New Horizons probe revealed a heart-shaped plain of nitrogen ice (Sputnik Planitia). At around magnitude 14–15 it is visible only in larger telescopes.',
  'minor:1': 'The largest object in the asteroid belt and the smallest dwarf planet, just under 950 km across. The Dawn probe mapped Ceres in 2015–2018, including bright salt deposits in the crater Occator.',
  'minor:4': 'At 525 km across, Vesta is the second-largest body in the asteroid belt and the brightest asteroid in the sky. At its south pole lies the 505 km impact crater Rheasilvia; fragments from there fall to Earth as meteorites. The Dawn probe orbited Vesta from July 2011 to September 2012.',
  'minor:136199': 'A dwarf planet almost as large as Pluto and slightly more massive. Its discovery in 2005 led to today’s definition of the term “planet” in 2006. It has one moon, Dysnomia.',
  'minor:136108': 'An elongated dwarf planet that rotates once in just under 4 hours. It has a ring and two moons, Hiʻiaka and Namaka.',
  'minor:136472': 'A dwarf planet in the Kuiper belt, one of the brightest objects there after Pluto; it has a small moon.',
  'minor:90377': 'One of the most distant known objects in the Solar System: its highly elongated orbit reaches out to about 900 AU, and one orbit takes more than 11,000 years.',
  'minor:50000': 'A large Kuiper belt object with the moon Weywot and a ring that lies surprisingly far outside the Roche limit.',
  'minor:225088': 'One of the largest objects beyond Neptune, strikingly reddish, with the moon Xiangliu.',
  'minor:90482': 'A Kuiper belt object in the same 2:3 resonance with Neptune as Pluto – but always on the opposite side of its orbit. Moon: Vanth.',
  'minor:308933': 'One of the bodies with the most extreme known orbits: it comes within 24 AU of the Sun – inside Neptune’s orbit – and recedes to about 1,600 AU. One orbit takes more than 20,000 years. Discovered in 2006 in Sloan Digital Sky Survey data; it may come from the inner Oort cloud (Becker et al. 2008). Its diameter is only estimated, about 100 km.',
  'minor:486958': 'A primordial body made of two merged lobes. New Horizons flew past on 1 January 2019 – the most distant object ever visited by a probe.',
  'minor:1I': 'The first known visitor from another star system, discovered in 2017. On a hyperbolic trajectory it is leaving the Solar System forever.',
  'minor:2I': 'The first known interstellar comet, discovered in 2019; it is flying back out on a hyperbolic trajectory.',
  'minor:3I': 'The third known interstellar visitor, a comet discovered in 2025. It reached its closest point to the Sun at the end of October 2025.',
};
export const BODY_TEXT = EN ? BODY_TEXT_EN : BODY_TEXT_DE;

const MOON_TEXT_EN = {
  Phobos: 'The larger moon of Mars, about 22 km across. It circles Mars in 7.7 hours – faster than Mars rotates – and is slowly spiraling inward; in some tens of millions of years it will break apart or crash.',
  Deimos: 'The smaller, outer moon of Mars, about 12 km across; one orbit takes just over 30 hours.',
  Amalthea: 'A reddish, irregularly shaped moon (about 250 km long) that orbits Jupiter inside the orbit of Io.',
  Io: 'The most volcanically active body in the Solar System: Jupiter’s tidal forces heat its interior, and hundreds of volcanoes spew sulfur and lava.',
  Europa: 'An ice moon with a global saltwater ocean beneath its ice crust – one of the most promising places to search for life beyond Earth.',
  Ganymed: 'The largest moon in the Solar System, larger than the planet Mercury, and the only moon with its own magnetic field.',
  Kallisto: 'The outermost Galilean moon, with one of the most heavily cratered surfaces in the Solar System.',
  Mimas: 'A small ice moon with the huge crater Herschel, which spans almost a third of its diameter.',
  Enceladus: 'A small, very bright ice moon: at its south pole, jets of water shoot into space from a subsurface ocean and feed Saturn’s E ring.',
  Tethys: 'An ice moon with the large impact crater Odysseus and the long canyon system Ithaca Chasma.',
  Dione: 'An ice moon with bright ice cliffs; two small Trojan moons share its orbit.',
  Rhea: 'Saturn’s second-largest moon, a heavily cratered body of ice and rock.',
  Titan: 'Saturn’s largest moon and the only moon with a dense atmosphere. Beneath the orange haze lie lakes of liquid methane and ethane.',
  Hyperion: 'An irregularly shaped, sponge-like moon that tumbles chaotically.',
  Iapetus: 'A two-toned moon: one half almost black, the other as bright as snow, plus a striking ridge along the equator.',
  Miranda: 'The smallest of the large moons of Uranus, with a bizarre patchwork surface and cliffs up to about 20 km high (Verona Rupes).',
  Ariel: 'The brightest of the large moons of Uranus, with a comparatively young surface and long rift valleys.',
  Umbriel: 'The darkest of the large moons of Uranus, old and heavily cratered.',
  Titania: 'The largest moon of Uranus, crossed by huge canyons and fault systems.',
  Oberon: 'The outermost large moon of Uranus, old and densely cratered.',
  Triton: 'Neptune’s large moon orbits backwards – probably a captured Kuiper belt object. In 1989 Voyager 2 observed nitrogen geysers.',
  Proteus: 'Neptune’s second-largest moon, dark and angular – almost as large as a body can be without being pulled into a sphere by its own gravity.',
  Charon: 'Pluto’s large companion, half the size of Pluto. Both are tidally locked and always show each other the same side.',
};
export const MOON_TEXT = EN ? MOON_TEXT_EN : MOON_TEXT_DE;

// Umlaufzeiten der Galileischen Monde (Tage); übrige aus den Bahndaten
export const GALILEAN_PERIOD = { Io: 1.769138, Europa: 3.551181, Ganymed: 7.154553, Kallisto: 16.689017 };

const WIKI_BODY = {
  Sun: 'Sonne', Earth: 'Erde', Moon: 'Mond', Mercury: 'Merkur (Planet)', Venus: 'Venus (Planet)', Mars: 'Mars (Planet)', Jupiter: 'Jupiter (Planet)',
  Saturn: 'Saturn (Planet)', Uranus: 'Uranus (Planet)', Neptune: 'Neptun (Planet)', Pluto: 'Pluto',
  'minor:1': '(1) Ceres', 'minor:4': '(4) Vesta', 'minor:136199': '(136199) Eris', 'minor:136108': '(136108) Haumea', 'minor:136472': '(136472) Makemake',
  'minor:90377': '(90377) Sedna', 'minor:50000': '(50000) Quaoar', 'minor:225088': '(225088) Gonggong', 'minor:90482': '(90482) Orcus',
  'minor:308933': '(308933) 2006 SQ372', 'minor:486958': '(486958) Arrokoth', 'minor:1I': '1I/ʻOumuamua', 'minor:2I': '2I/Borisov', 'minor:3I': '3I/ATLAS',
};
// Suchbegriff bzw. Artikelname; der Leser in wiki.js fällt auf die Volltextsuche zurück
const wiki = q => q;
export const moonWiki = name => `${name} (Mond)`;
export const wikiUrl = (title, host = WIKI_HOST) => 'https://' + host + '/wiki/' + encodeURIComponent(title.replace(/ /g, '_'));

export function wikiLink(o) {
  if (o.kind === 'body') return wiki(WIKI_BODY[o.id] || o.wde || o.label);
  if (o.kind === 'dso') { const d = (o.wde || o.label).match(/^(.*) \((M\d+|LMC|SMC)\)$/); return wiki(d ? d[1] : `Messier ${o.id.slice(1)}`); }
  if (o.kind === 'con') return wiki(`${o.wde || o.label} (Sternbild)`);
  if (o.kind === 'star') return wiki(o.wde || o.label);
  return wiki(o.label);
}

const DSO_TEXT_DE = {
  gc: 'Ein Kugelsternhaufen: eine dichte Kugel aus Hunderttausenden sehr alter Sterne im Halo der Milchstraße. Im Teleskop löst sich der Rand in einzelne Sterne auf.',
  oc: 'Ein offener Sternhaufen: eine Gruppe junger Sterne, die gemeinsam aus einer Gaswolke entstanden sind und sich im Lauf der Zeit zerstreuen. Oft schon im Fernglas schön.',
  pn: 'Ein planetarischer Nebel: die abgestoßene Gashülle eines sterbenden sonnenähnlichen Sterns, angeregt vom heißen Kern, der als Weißer Zwerg zurückbleibt.',
  snr: 'Ein Supernova-Überrest: die sich ausdehnende Trümmerwolke eines explodierten Sterns.',
  sfr: 'Ein Sternentstehungsgebiet: eine Gas- und Staubwolke, in der gerade neue Sterne entstehen; junge heiße Sterne bringen das Gas zum Leuchten.',
  rn: 'Ein Reflexionsnebel: Staub, der das Licht naher Sterne streut und deshalb meist bläulich erscheint.',
  en: 'Ein Emissionsnebel: Wasserstoffgas, das von heißen jungen Sternen zum Leuchten angeregt wird.',
  bn: 'Ein Gasnebel in der Milchstraße.',
  pos: 'Eine Sterngruppe oder ein Sternfeld – Sterne, die am Himmel nah beieinander stehen.',
  s: 'Eine Spiralgalaxie: ein eigenes Sternsystem aus Milliarden Sternen weit außerhalb der Milchstraße. Das Licht, das du siehst, war Millionen Jahre unterwegs.',
  e: 'Eine elliptische Galaxie: ein ovales Sternsystem aus überwiegend alten Sternen weit außerhalb der Milchstraße. Das Licht war Millionen Jahre unterwegs.',
  i: 'Eine irreguläre Galaxie ohne klare Spiral- oder Ellipsenform, weit außerhalb der Milchstraße.',
};

const DSO_TEXT_EN = {
  gc: 'A globular cluster: a dense ball of hundreds of thousands of very old stars in the halo of the Milky Way. In a telescope the edge resolves into individual stars.',
  oc: 'An open cluster: a group of young stars that formed together from a gas cloud and disperse over time. Often beautiful even in binoculars.',
  pn: 'A planetary nebula: the ejected gas shell of a dying Sun-like star, excited by the hot core that remains as a white dwarf.',
  snr: 'A supernova remnant: the expanding debris cloud of an exploded star.',
  sfr: 'A star-forming region: a cloud of gas and dust in which new stars are being born; young hot stars make the gas glow.',
  rn: 'A reflection nebula: dust that scatters the light of nearby stars and therefore usually looks bluish.',
  en: 'An emission nebula: hydrogen gas made to glow by hot young stars.',
  bn: 'A gas nebula in the Milky Way.',
  pos: 'A star group or star field – stars that appear close together in the sky.',
  s: 'A spiral galaxy: a separate star system of billions of stars far beyond the Milky Way. The light you see has been traveling for millions of years.',
  e: 'An elliptical galaxy: an oval star system of mostly old stars far beyond the Milky Way. The light has been traveling for millions of years.',
  i: 'An irregular galaxy without a clear spiral or elliptical shape, far beyond the Milky Way.',
};
const DSO_TEXT = EN ? DSO_TEXT_EN : DSO_TEXT_DE;

function starColor(bv) {
  if (bv == null) return '';
  if (bv < 0) return tl('ein heißer, bläulich-weißer Stern', 'a hot, bluish-white star');
  if (bv < 0.3) return tl('ein weißer Stern', 'a white star');
  if (bv < 0.6) return tl('ein gelblich-weißer Stern', 'a yellowish-white star');
  if (bv < 1.0) return tl('ein gelber Stern, ähnlich unserer Sonne', 'a yellow star, similar to our Sun');
  if (bv < 1.4) return tl('ein orangefarbener, eher kühler Stern', 'an orange, rather cool star');
  return tl('ein rötlicher, kühler Stern – oft ein Roter Riese', 'a reddish, cool star – often a red giant');
}

export function describe(o, conName) {
  if (o.kind === 'body') return BODY_TEXT[o.id] || '';
  if (o.kind === 'dso') return DSO_TEXT[o.dtype] || '';
  if (o.kind === 'star') {
    const c = starColor(o.bv), eye = o.mag < 6 ? tl('mit bloßem Auge sichtbar', 'visible to the naked eye') : tl('nur mit Fernglas oder Teleskop sichtbar', 'visible only with binoculars or a telescope');
    return tl(`${o.label} ist ${c || 'ein Stern'}${conName ? ' im Sternbild ' + conName : ''}, ${eye}. Die Farbe verrät die Oberflächentemperatur: Blau ist heißer, Rot kühler.`,
      `${o.label} is ${c || 'a star'}${conName ? ' in the constellation ' + conName : ''}, ${eye}. The color reveals the surface temperature: blue is hotter, red is cooler.`);
  }
  if (o.kind === 'con') return tl(`Eines der 88 von der Internationalen Astronomischen Union festgelegten Sternbilder (lateinisch ${o.la}). Die Sterne darin stehen nur von der Erde aus gesehen beieinander, ihre Entfernungen sind sehr verschieden.`,
    `One of the 88 constellations defined by the International Astronomical Union (genitive ${o.gen}). Its stars only appear close together as seen from Earth; their distances differ greatly.`);
  return '';
}
