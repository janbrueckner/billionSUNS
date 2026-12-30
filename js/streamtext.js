// billionSUNS – Texte des Livestreams. Zahlen werden aus dem Katalog berechnet; feste Aussagen stehen unten einzeln.
// Jede Seite ist kurz genug, um sie nebenbei zu lesen.
const LY = 3261.56;
const MW_LY = 90000, MW_STARS = 5e10;     // sichtbarer Durchmesser (obere Angabe, siehe cosmostext.js); Sternmasse 5 ± 1 · 10¹⁰ (Bland-Hawthorn & Gerhard 2016)
const nf = (x, d = 0) => x.toLocaleString('de-DE', { maximumFractionDigits: d });
export function big(x) {   // 2 gültige Stellen in Worten
  const r = v => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / p) * p; };
  x = x >= 1e5 ? r(x) : x;
  if (x >= 1e12) return nf(x / 1e12, x < 1e13 ? 1 : 0) + ' Billionen';
  if (x >= 1e9) return nf(x / 1e9, x < 1e10 ? 1 : 0) + ' Milliarden';
  if (x >= 1e6) return nf(x / 1e6, x < 1e7 ? 1 : 0) + ' Millionen';
  return nf(r(x));
}
export const shuffle = (a, R = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- vorhandene Texte in Seiten teilen ----------
const ABBR = /\b(Mio|Mrd|Tsd|rd|bzw|ca|al|z|B|Abb|Tab|St|Nr|Jh|usw|u|a|d|h)\.$/;
export function sentences(t) {
  const out = []; let cur = '', depth = 0;
  for (const w of t.split(' ')) {
    cur += (cur ? ' ' : '') + w;
    depth += (w.match(/\(/g) || []).length - (w.match(/\)/g) || []).length;
    if (depth <= 0 && /[.!?][“”"]?$/.test(w) && !ABBR.test(w)) { out.push(cur); cur = ''; depth = 0; }
  }
  if (cur) out.push(cur);
  return out;
}
export function pages(t, max = 230) {
  const out = [];
  for (const s of sentences(t.replace(/ \((?:laut )?Wikipedia\)/g, ''))) {
    if (/Antippen|Tippen|gestrichelt/.test(s)) continue;
    if (out.length && out[out.length - 1].length + s.length < max) out[out.length - 1] += ' ' + s; else out.push(s);
  }
  return out;
}

// ---------- Typ ----------
export function typeName(g, ty) {
  const n = { ell: 'Elliptische Galaxie', len: 'Linsenförmige Galaxie', irr: 'Irreguläre Galaxie', dsph: 'Zwerg-Sphäroidalgalaxie', disc: 'Galaxie', dwarf: 'Zwerggalaxie' }[ty.cls] || (ty.bar ? 'Balkenspiralgalaxie' : 'Spiralgalaxie');
  return n + (g.h === 'mw' ? ' · Begleiter der Milchstraße' : g.h === 'm_031' ? ' · Begleiter von Andromeda' : g.g && !/^(Milchstraße|Andromeda)$/.test(g.g) ? ' · ' + g.g : '');
}
function typeText(ty) {
  if (!ty.known) return [];
  if (ty.cls === 'sp') {
    const a = [];
    if (/^(a|ab)$/.test(ty.stage)) a.push('Eine Spirale vom frühen Typ: eng gewickelte Arme um einen großen, hellen Zentralbereich.');
    else if (/^(b|bc)$/.test(ty.stage)) a.push('Eine Spirale vom mittleren Typ, weder besonders eng noch besonders weit gewickelt. In dieser Klasse wird auch die Milchstraße eingeordnet.');
    else a.push('Eine Spirale vom späten Typ: weit geöffnete Arme und nur ein kleiner Zentralbereich.');
    if (ty.bar) a.push('Durch das Zentrum zieht sich ein Balken aus Sternen – wie in unserer Milchstraße.');
    a.push('Blau leuchten in Spiralarmen vor allem junge, heiße Sterne. Sie leben nur kurz und sterben deshalb nahe dem Ort, an dem sie entstanden sind.');
    return a;
  }
  return { ell: ['Elliptische Galaxien bestehen überwiegend aus alten Sternen und enthalten meist wenig kaltes Gas. Neue Sterne entstehen hier kaum noch.'],
    len: ['Linsenförmige Galaxien haben eine Scheibe wie eine Spirale, aber keine Spiralarme.'],
    irr: ['Irreguläre Galaxien haben weder klare Spiralarme noch eine elliptische Form.'],
    dsph: ['Zwerg-Sphäroidalgalaxien sind lichtschwach und fast gasfrei. Gemessen an ihren wenigen Sternen enthalten sie sehr viel Dunkle Materie.'] }[ty.cls] || [];
}

// ---------- berechnete Seiten ----------
const EPOCHS = [[.0117, 'im Holozän, der heutigen Warmzeit'], [2.58, 'im Pleistozän, dem Eiszeitalter'], [5.333, 'im Pliozän, kurz vor dem Eiszeitalter'], [23.03, 'im Miozän, als sich weltweit Grasländer ausbreiteten'], [33.9, 'im Oligozän, als die Antarktis bereits vereist war'], [56, 'im Eozän, einer deutlich wärmeren Zeit als heute']];
export function lightPage(ly) {
  const my = ly / 1e6, e = EPOCHS.find(x => my <= x[0]);
  if (!e) return null;
  if (ly < 250000 && ly > 20000) return `Das Licht, das heute ankommt, war rund ${big(ly)} Jahre unterwegs. Als es losflog, lebte auf der Erde bereits der Homo sapiens.`;
  return `Das Licht, das heute ankommt, war rund ${big(ly)} Jahre unterwegs. Losgeflogen ist es ${e[1]}.`;
}
const THINGS = [['eine 1-Euro-Münze', .02325], ['eine CD', .12], ['ein Fußball', .22], ['ein Fahrradreifen', .7]];
const metres = m => m < 1 ? nf(Math.round(m * 100)) + ' Zentimeter' : m < 10 ? nf(m, 1) + ' Meter' : m < 1000 ? nf(m < 100 ? Math.round(m) : Math.round(m / 10) * 10) + ' Meter' : nf(m / 1000, 1) + ' Kilometer';
export function scalePage(name, ly, R = Math.random) {
  const [t, s] = THINGS[Math.floor(R() * THINGS.length)], d = ly / MW_LY * s;
  return d < .03 ? null : `Maßstab: Wäre die Milchstraße so groß wie ${t}, läge das Zentrum von „${name}“ rund ${metres(d)} entfernt.`;
}
export const voyagerPage = ly => `Voyager 1 entfernt sich mit rund 17 Kilometern pro Sekunde. In diesem Tempo würde die Reise hierher etwa ${big(ly * 299792.458 / 17)} Jahre dauern.`;
function sizePage(g) {
  if (!g.D) return null;
  const ly = g.D * LY, q = ly / MW_LY;
  const cmp = q > 1.25 ? `rund ${nf(q, 1)}-mal so viel wie der sichtbare Teil der Milchstraße` : q > .8 ? 'ähnlich viel wie der sichtbare Teil der Milchstraße' : q > .1 ? `etwa ${nf(q * 100 / 5) * 5} Prozent der Milchstraße` : 'ein kleiner Bruchteil der Milchstraße';
  return `Durchmesser: etwa ${big(ly)} Lichtjahre – ${cmp}.`;
}
function massPage(g) {
  if (!g.m) return null;
  const m = Math.pow(10, g.m), q = m / MW_STARS;
  const cmp = q > 1.4 ? `etwa ${nf(q, 1)}-mal so viel wie die Milchstraße` : q > .7 ? 'ähnlich viel wie die Milchstraße' : q > .02 ? `etwa ${nf(q * 100, q < .1 ? 0 : 0)} Prozent der Milchstraße` : `nur ein ${nf(Math.pow(10, Math.round(Math.log10(1 / q))))}stel der Milchstraße, der Größenordnung nach`;
  return `Alle Sterne hier zusammen wiegen etwa so viel wie ${big(m)} Sonnen – ${cmp}.`;
}
function velPage(g) {
  if (g.v == null || Math.abs(g.v) < 30) return null;
  return g.v < 0 ? `Ihr Licht ist ins Blaue verschoben: Der Abstand zu uns schrumpft um ${nf(-g.v)} Kilometer pro Sekunde. Einen Teil davon macht unsere eigene Bahn um das Zentrum der Milchstraße aus.`
    : `Ihr Licht ist ins Rote verschoben: Der Abstand zu uns wächst um ${nf(g.v)} Kilometer pro Sekunde.`;
}

// ---------- feste Zusatztexte ----------
export const EXTRA = {
  ngc_5194: ['An ihr erkannte Lord Rosse 1845 als Erster die Spiralform eines „Nebels“ – lange bevor klar war, dass es sich um eine fremde Galaxie handelt.', 'Direkt daneben steht der Begleiter NGC 5195. Beide Galaxien beeinflussen sich durch ihre Schwerkraft.'],
  ngc_4594: ['Der helle Zentralbereich und das dunkle Staubband davor erinnern an einen Hut – daher der Name Sombrero.'],
  ngc_5128: ['Centaurus A ist die nächste aktive Radiogalaxie. Aus der Umgebung ihres Schwarzen Lochs schießen gebündelte Teilchenstrahlen, sogenannte Jets.', 'Quer über die Galaxie zieht sich ein auffälliges Staubband. Es gilt als Überrest einer Galaxie, die sie verschluckt hat.'],
  m_082: ['Die Zigarrengalaxie ist eine Starburst-Galaxie: In ihrem Zentrum entstehen ungewöhnlich viele neue Sterne.'],
  m_081: ['Bodes Galaxie und die Zigarrengalaxie M82 sind Nachbarn. Beide stehen am Himmel so dicht zusammen, dass sie im Fernglas in ein Bildfeld passen.'],
  ngc_6946: ['Ihren Namen „Feuerwerksgalaxie“ trägt sie wegen ihrer vielen Supernovae: Seit 1917 wurden dort zehn beobachtet.'],
  ngc_4258: ['Um das Schwarze Loch von M106 kreist Gas mit natürlichen Mikrowellen-Lasern, sogenannten Masern. Daraus lässt sich die Entfernung geometrisch bestimmen.'],
  m_033: ['In der Dreiecksgalaxie liegt NGC 604, eines der größten bekannten Sternentstehungsgebiete der Lokalen Gruppe.'],
  lmc: ['In der Großen Magellanschen Wolke leuchtete 1987 die Supernova 1987A auf – die hellste seit Keplers Supernova von 1604.', 'Hier liegt der Tarantelnebel, das aktivste bekannte Sternentstehungsgebiet der Lokalen Gruppe.'],
  smc: ['An Sternen dieser Galaxie entdeckte Henrietta Swan Leavitt, wie Helligkeit und Pulsdauer der Cepheiden zusammenhängen. Bis heute werden so Entfernungen im All bestimmt.'],
  m_031: ['Edwin Hubble zeigte in den 1920er-Jahren an veränderlichen Sternen, dass Andromeda weit außerhalb der Milchstraße liegt. Damit war klar: Es gibt andere Galaxien.'],
  ngc_4826: ['Ein dunkles Staubband vor dem hellen Kern gibt ihr den Namen „Blackeye“. Ihr äußeres Gas dreht sich andersherum als das innere.'],
  circinus: ['Sie liegt nahe der Ebene der Milchstraße, verdeckt von Staub – deshalb wurde sie erst 1977 entdeckt.'],
  mw: ['Jeder einzelne Stern, den du mit bloßem Auge siehst, gehört zu dieser Galaxie.', 'Die Sonne braucht für einen Umlauf um das Zentrum rund 220 bis 250 Millionen Jahre.', 'Der Bogen, der nachts als Milchstraße am Himmel steht, ist diese Scheibe – von innen gesehen.'],
};

// ---------- Seitenauswahl ----------
// ctx: { ly, con (Sternbild), type, visits }
export function galaxyPages(o, ctx, base, R = Math.random) {
  const g = o.gal, own = [...(EXTRA[o.id] || []), ...(base ? pages(base) : [])], n = own.length;
  const start = ctx.visits || 0, first = own.map((_, i) => own[(i + start) % n]).slice(0, 2);
  const calc = shuffle([lightPage(ctx.ly), sizePage(g), massPage(g), velPage(g), scalePage(o.name, ctx.ly, R), voyagerPage(ctx.ly),
    ctx.con ? `Von der Erde aus gesehen steht sie im Sternbild ${ctx.con}.` : null].filter(Boolean), R);
  const ty = shuffle(typeText(ctx.type), R).slice(0, 1);
  return [...ty, ...first, ...calc].slice(0, Math.max(3, Math.min(4, 2 + n)));
}
export function anchorPages(o, ctx, base, R = Math.random) {
  const own = [...pages(base || ''), ...(EXTRA[o.id] || [])], n = own.length, start = (ctx.visits || 0) * 3;
  const out = []; if (ctx.recap) out.push(ctx.recap);
  for (let i = 0; i < Math.min(n, 4); i++) out.push(own[(i + start) % n]);
  if (o.gal) out.push(...shuffle([lightPage(ctx.ly), sizePage(o.gal), massPage(o.gal), scalePage(o.name, ctx.ly, R)].filter(Boolean), R).slice(0, 2));
  return out;
}
// Rückblick auf die letzten Ziele; items: [{ name, ly }]
export function recapPage(items, R = Math.random) {
  if (items.length < 3) return null;
  const far = items.reduce((a, b) => b.ly > a.ly ? b : a), near = items.reduce((a, b) => b.ly < a.ly ? b : a);
  const v = [`Einordnung: Seit dem letzten Halt waren wir bei ${items.length} Galaxien. Am weitesten weg lag „${far.name}“, rund ${big(far.ly)} Lichtjahre von uns.`,
    `Einordnung: Von den letzten ${items.length} Galaxien war „${near.name}“ mit rund ${big(near.ly)} Lichtjahren die nächste. Bis „${far.name}“ waren es rund ${big(far.ly)}.`,
    `Einordnung: Zuletzt haben wir ${items.slice(-3).map(x => '„' + x.name + '“').join(', ').replace(/, (?=[^,]*$)/, ' und ')} besucht. Hier siehst du, wo das im Großen liegt.`];
  return v[Math.floor(R() * v.length)];
}
