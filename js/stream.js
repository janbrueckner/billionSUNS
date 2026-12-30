// billionSUNS – Livestream-Regie: fliegt ohne Bedienung endlos von Galaxie zu Galaxie,
// kehrt regelmäßig zu wichtigen Zielen zurück und ordnet ein. Nutzt Kosmos-Ansicht und Musik der App unverändert.
// Adresse: stream.html   Optionen: ?musik=mix|music|hum  &vol=0.7  &halt=5 (Galaxien je Einordnung)  &tempo=1  &start=m_031  &neustart=6 (Stunden)
import * as THREE from 'three';
import { CosmosView, SUN, galVec } from './cosmos.js';
import { COS_TEXT } from './cosmostext.js';
import { setOrbitUp, slerpDir } from './planet3d.js';
import { Music } from './music.js';
import { buildGalaxy, parseType } from './galmodel.js';
import { shuffle, galaxyPages, anchorPages, recapPage, typeName, big } from './streamtext.js';

const Q = new URLSearchParams(location.search), num = (k, d) => { const x = parseFloat(Q.get(k)); return Number.isFinite(x) && x > 0 ? x : d; };
const TEMPO = num('tempo', 1), PER_ANCHOR = Math.round(num('halt', 5)), RELOAD_H = num('neustart', 6);
const D2R = Math.PI / 180, LY = 3261.56, KEY = 'billionsuns.stream.v1', BASE_H = 640;
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const V3 = a => new THREE.Vector3(...a);

// Wichtige Ziele; die Milchstraße kommt bei jeder zweiten Einordnung
const ANCHORS = ['m_031', 'lg', 'lmc', 'sgra', 'grp:M81-Gruppe', 'lv', 'ngc_5128', 'virgo', 'fornax', 'vsc', 'norma', 'lan', 'perseus', 'coma', 'shapley', 'web', 'univ', 'exoall', 'grp:Sculptor-Gruppe', 'grp:Leo-I-Gruppe'];
const KIND = { bh: 'Schwarzes Loch', mw: 'Unsere Galaxie', group: 'Galaxiengruppe', cluster: 'Galaxienhaufen', scl: 'Superhaufen', web: 'Großräumige Struktur', univ: 'Grenze des Sichtbaren', region: 'Nachbarschaft', exoall: 'Planeten anderer Sterne' };

// ---------- Zustand (übersteht Neustarts) ----------
let st = { bag: [], anchors: [], n: 0, a: 0, trip: [], visits: {}, last: null };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.bag) && Array.isArray(s.trip)) st = { ...st, ...s }; } catch (e) { /* neu beginnen */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ohne Speicher weiter */ } };

// ---------- Kamera ----------
// Flugbahn nach van Wijk & Nuij (2003): gleichzeitig zoomen und schwenken, gleichmäßig wahrgenommenes Tempo über alle Größenordnungen
function flight(w0, w1, L, rho = 1.35) {
  const r2 = rho * rho;
  if (L < 1e-9 * Math.max(w0, w1) || L * r2 < 1e-6 * Math.min(w0, w1)) { const S = Math.log(w1 / w0) / rho; return { S: Math.abs(S), at: t => ({ u: t, w: w0 * Math.exp(rho * S * t) }) }; }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * L * L) / (2 * w0 * r2 * L), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * L * L) / (2 * w1 * r2 * L);
  const a0 = -Math.asinh(b0), a1 = -Math.asinh(b1), S = (a1 - a0) / rho, c0 = Math.cosh(a0), s0 = Math.sinh(a0);
  return { S, at: t => { const x = rho * S * t + a0; return { u: t >= 1 ? 1 : w0 / (r2 * L) * (c0 * Math.tanh(x) - s0), w: t >= 1 ? w1 : w0 * c0 / Math.cosh(x) }; } };
}
const smooth = t => t * t * (3 - 2 * t);

let view, cam, ctl, shot = null, lastFrame = performance.now(), models = [];
function frameFor(o) {   // Normale, Startrichtung und Abstand für ein Ziel
  const up = o.up === 'sg' ? view.sgN : new THREE.Vector3(0, 0, 1);
  const a = new THREE.Vector3(1, 0, 0).cross(up).normalize(), b = up.clone().cross(a);
  const small = o.gal || o.kind === 'mw', el = (small ? 24 + 30 * Math.random() : 20 + 22 * Math.random()) * D2R * (Math.random() < .25 ? -1 : 1);
  return { up, a, b, az: Math.random() * 2 * Math.PI, el, spin: (Math.random() < .5 ? -1 : 1) * (small ? 1.7 : 1.1) * D2R, d: view.fitDist(o.gal ? Math.max(o.r * 1.45, .35) : o.kind === 'mw' ? 17 : o.view * .86) };
}
const dirOf = (f, az, el) => f.a.clone().multiplyScalar(Math.cos(el) * Math.cos(az)).addScaledVector(f.b, Math.cos(el) * Math.sin(az)).addScaledVector(f.up, Math.sin(el));
function step() {
  const now = performance.now(); lastFrame = now;
  if (!shot) return;
  const s = shot;
  if (s.fly) {
    const t = Math.min(1, (now - s.t0) / s.dur), p = s.path.at(smooth(t));
    ctl.target.lerpVectors(s.T0, s.T1, p.u);
    decoTo = s.plain && t > .72 ? 0 : 1;
    const e = smooth(Math.min(1, t * 1.05)), up = slerpDir(s.up0, s.f.up, e);
    cam.up.copy(up);
    cam.position.copy(ctl.target).addScaledVector(slerpDir(s.dir0, s.dir1, e), p.w);
    if (t >= 1) { s.fly = false; s.t1 = now; ctl.target.copy(s.T1); setOrbitUp(ctl, s.f.up); s.done(); }
  } else {
    const x = (now - s.t1) / 1000 * TEMPO, ramp = x - 5 * (1 - Math.exp(-x / 5)), f = s.f;
    const el = f.el * (1 - .35 * (1 - Math.cos(Math.min(1, x / 150) * Math.PI)) / 2), z = 1 - .2 * (1 - Math.cos(Math.min(1, x / 100) * Math.PI)) / 2;
    cam.position.copy(ctl.target).addScaledVector(dirOf(f, f.az + f.spin * ramp, el), f.d * z);
  }
  decorate();
  // Modelle: einblenden, sobald die Galaxie groß genug erscheint
  for (const m of models) {
    const px = m.o.r * 2 / cam.position.distanceTo(m.points.position) * view.h / 2 / Math.tan(cam.fov * D2R / 2);
    const a = Math.min(1, Math.max(0, (px - 14) / 60)); m.mat.uniforms.uOpacity.value = a; m.points.visible = a > .01; m.px = px;
    dim(m, 1 - a);
  }
}
// Leuchtfleck der App ausblenden, während das Modell zu sehen ist
// Beschriftungen und Hilfslinien zurücknehmen, solange eine einzelne Galaxie im Bild steht
let deco = 1, decoTo = 1, decoSet = -1, decoT = 0;
function decorate() {
  const now = performance.now(), m = Math.min(.1, (now - decoT) / 1000) * TEMPO / 1.8; decoT = now;   // rund 2 s Überblendung
  deco += Math.max(-m, Math.min(m, decoTo - deco)); if (Math.abs(deco - decoSet) < .004) return; decoSet = deco;
  $('labels').style.opacity = deco.toFixed(3);
  for (const o of view.objs) if (o.ring && o.lineBase) o.ring.material.opacity = (o.id === view.focusId ? .95 : o.lineBase.a) * deco;
  for (const s of view.scaleRings) for (const l of s.g.children) l.material.opacity = .22 * deco;
  view.opts.rings = view.opts.scale = deco > .01;
}
function dim(m, k) { const A = view.gals.geometry.attributes.asize, v = m.size0 * Math.max(.04, k); if (Math.abs(A.array[m.i] - v) > m.size0 * .01) { A.array[m.i] = v; A.needsUpdate = true; } }
function addModel(o) {
  if (!o.gal || models.some(m => m.o === o)) return;
  const m = buildGalaxy(o, new THREE.Vector3(0, 0, 1)); m.o = o; m.i = view.lv.gal.indexOf(o.gal); m.size0 = view.gals.geometry.attributes.asize.array[m.i];
  view.scene.add(m.points); view.mats.push(m.mat); models.push(m);
}
function dropModels(keep) {
  for (const m of models.filter(m => m.o !== keep)) { dim(m, 1); view.scene.remove(m.points); view.mats.splice(view.mats.indexOf(m.mat), 1); m.dispose(); }
  models = models.filter(m => m.o === keep);
}
function flyTo(o) {
  return new Promise(done => {
    $('labels').classList.remove('there');
    const d0 = cam.position.distanceTo(ctl.target), T0 = ctl.target.clone(), T1 = V3(o.pos), f = frameFor(o);
    view.focus(o.id); view.fly = null;       // Hervorhebung der App nutzen, Kamera selbst führen
    ctl.minDistance = 1e-6;
    addModel(o);
    const path = flight(d0, f.d, T0.distanceTo(T1)), dur = Math.min(22, Math.max(9, 4 + path.S * 1.35)) * 1000 / TEMPO;
    decoSet = -1; shot = { fly: true, plain: !!o.gal, t0: performance.now(), dur, path, T0, T1, f, up0: cam.up.clone(), dir0: cam.position.clone().sub(T0).normalize(), dir1: dirOf(f, f.az, f.el), done };
  });
}

// ---------- Anzeige ----------
const show = (id, on) => $(id).classList.toggle('in', on);
const distLy = o => o.cl && o.cl.dMeas ? o.cl.dMeas * LY : Math.hypot(o.pos[0] - SUN[0], o.pos[1] - SUN[1], o.pos[2] - SUN[2]) * LY;
const EQ = [galVec(0, 0), galVec(90, 0), galVec(0, 90)];
let conName = {};
function constellation(o) {
  const g = [0, 1, 2].map(i => o.pos[i] - SUN[i]), L = Math.hypot(...g), e = EQ.map(c => (c[0] * g[0] + c[1] * g[1] + c[2] * g[2]) / L);
  try { const c = window.Astronomy.Constellation(((Math.atan2(e[1], e[0]) / D2R + 360) % 360) / 15, Math.asin(Math.max(-1, Math.min(1, e[2]))) / D2R); return conName[c.symbol] || null; } catch (x) { return null; }
}
function facts(o) {
  const ly = distLy(o), f = [], g = o.gal;
  if (o.id === 'mw') return [['Durchmesser', '82.000–90.000 Lichtjahre'], ['Sterne', '100 bis über 400 Milliarden'], ['Sonne – Zentrum', '27.000 Lichtjahre']];
  if (o.id === 'univ') return [['Radius', '≈ 46 Milliarden Lichtjahre'], ['Hintergrundstrahlung', '2,725 Kelvin']];
  if (o.id === 'web') return [['Galaxien im Bild', (o.n || 0).toLocaleString('de-DE')], ['Reichweite', '≈ ' + big(o.r * LY) + ' Lichtjahre']];
  if (o.id === 'exoall') return [['Systeme im Bild', view.exo ? view.exo.sys.length.toLocaleString('de-DE') : '–']];
  if (o.id === 'lv') return [['Galaxien im Katalog', String(o.members)], ['Reichweite', '≈ ' + big(12000 * LY) + ' Lichtjahre']];
  f.push([['lg', 'vsc', 'lan'].includes(o.id) || o.kind === 'group' ? 'Mitte entfernt' : 'Entfernung', big(ly) + ' Lichtjahre']);
  if (g && g.D) f.push(['Durchmesser', '≈ ' + big(g.D * LY) + ' Lichtjahre']);
  if (g && g.m) f.push(['Sternmasse', '≈ ' + big(Math.pow(10, g.m)) + ' Sonnen']);
  if (o.id === 'sgra') f.push(['Masse', '≈ 4,3 Millionen Sonnen']);
  if (o.members) f.push(['Galaxien im Katalog', String(o.members)]);
  if (o.kind === 'scl' && !o.cl) f.push(['Ausdehnung', '≈ ' + big(o.r * 2 * LY) + ' Lichtjahre']);
  return f;
}
function panel(o, anchor) {
  $('kick').textContent = o.gal ? typeName(o.gal, parseType(o.gal.t, o.gal.m)) : KIND[o.kind] || ''; $('name').textContent = o.name;
  $('panel').classList.toggle('anchor', !!anchor);
  $('facts').replaceChildren(...facts(o).map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  $('note').textContent = o.gal ? (parseType(o.gal.t, o.gal.m).known ? 'Galaxie im Bild: Modell nach Typ und Größe, keine Aufnahme' : 'Galaxie im Bild: neutrales Modell, Typ nicht im Katalog') + ' · Daten: Local Volume Database (Pace 2025)'
    : o.kind === 'mw' || o.kind === 'bh' ? 'Modell nach Messungen: Reid et al. 2019, Wegg & Gerhard 2013, GRAVITY 2021' : o.kind === 'exoall' ? 'Daten: NASA Exoplanet Archive' : o.kind === 'univ' ? 'Karte: Planck PR3 (ESA/Planck Collaboration)' : 'Daten: 2MASS Redshift Survey (Huchra et al. 2012), Local Volume Database (Pace 2025)';
  if (/Wikipedia/.test(COS_TEXT[o.id] || '')) $('note').textContent += ' · Text teils nach Wikipedia';
}
async function read(pages) {
  for (let i = 0; i < pages.length; i++) {
    $('text').textContent = pages[i]; show('text', true);
    await wait(Math.max(11, 4 + pages[i].length / 13) * 1000 / TEMPO);
    show('text', false); await wait(900 / TEMPO);
  }
}

// ---------- Programm ----------
let pool = [];
// Eine Runde: abwechselnd eine bekannte und eine weniger bekannte Galaxie; bekannte kehren so mehrmals je Runde wieder
function newBag() {
  const known = pool.filter(id => { const g = view.byId.get(id).gal; return g.w && g.t; }), rest = shuffle(pool.filter(id => !known.includes(id))), out = [];
  let k = [];
  for (const id of rest) { if (!k.length) k = shuffle(known); if (k[0] === st.last || out.slice(-12).includes(k[0])) k.push(k.shift()); out.push(k.shift(), id); }
  return out;
}
function nextTarget() {
  if (st.n >= PER_ANCHOR) {
    st.n = 0; st.a++;
    if (st.a % 2) return { id: 'mw', anchor: true };
    st.anchors = st.anchors.filter(id => view.byId.has(id));
    if (!st.anchors.length) st.anchors = shuffle(ANCHORS.filter(id => view.byId.has(id)));
    return { id: st.anchors.shift(), anchor: true };
  }
  st.bag = st.bag.filter(id => view.byId.has(id));
  if (!st.bag.length) st.bag = newBag();
  st.n++;
  return { id: st.bag.shift(), anchor: false };
}
async function visit(t) {
  const o = view.byId.get(t.id), ly = distLy(o), visits = st.visits[o.id] || 0;
  show('panel', false); show('next', true);
  $('nextName').textContent = o.name; $('nextDist').textContent = o.id === 'mw' ? 'zurück nach Hause' : ['univ', 'web', 'exoall', 'lv'].includes(o.id) ? '' : big(ly) + ' Lichtjahre';
  await flyTo(o);
  dropModels(o); $('labels').classList.add('there');
  show('next', false); panel(o, t.anchor); show('panel', true);
  await wait(1800 / TEMPO);
  const base = COS_TEXT[o.id], ctx = { ly, visits, con: o.gal ? constellation(o) : null, type: o.gal ? parseType(o.gal.t, o.gal.m) : null, recap: t.anchor ? recapPage(st.trip) : null };
  await read(t.anchor ? anchorPages(o, ctx, base) : galaxyPages(o, ctx, base));
  await wait(3500 / TEMPO);
  st.visits[o.id] = visits + 1; st.last = o.id;
  if (t.anchor) st.trip = []; else st.trip.push({ name: o.name, ly });
  save();
}

// ---------- Dauerbetrieb ----------
const born = performance.now();
async function refresh(why) {   // sauber neu laden: abblenden, Ton aus, Stand ist gespeichert
  console.info('Neustart:', why); document.body.classList.remove('live'); if (music) music.stop(); await wait(2500); location.reload();
}
async function online() { try { return (await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' })).ok; } catch (e) { return false; } }
function watchdog() {
  setInterval(() => {
    if (document.hidden) { lastFrame = performance.now(); return; }
    if (performance.now() - lastFrame > 30000) location.reload();
    if (music && music.on && music.c.state !== 'running') music.c.resume().catch(() => {});
  }, 5000);
  view.renderer.domElement.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 3000));
}

// ---------- Start ----------
let music = null;
function startMusic() {
  if (!Music.supported) return;
  music = new Music({ onState: s => { $('song').textContent = s.on ? s.title || '' : ''; show('music', !!(s.on && s.title)); } });
  music.vol = Math.min(1, num('vol', .7)); music.mode = ['mix', 'music', 'hum'].includes(Q.get('musik')) ? Q.get('musik') : 'mix';
  music.start();
  // Normale Browser geben Ton erst nach einem Klick frei; in der OBS-Browserquelle entfällt das
  const go = () => { music.start(); $('hint').hidden = true; };
  addEventListener('pointerdown', go); addEventListener('keydown', go);
  setTimeout(() => { if (music.c.state !== 'running') { $('hint').hidden = false; setTimeout(() => { $('hint').hidden = true; }, 15000); } }, 2500);
}
async function main() {
  // Szene in fester Grundhöhe rechnen und hochskalieren: Beschriftungen bleiben auch auf dem Handy lesbar
  const fit = () => { const k = innerHeight / BASE_H; $('stage').style.cssText = `width:${innerWidth / k}px;height:${BASE_H}px;transform:scale(${k})`; if (view) { view.renderer.setPixelRatio(k * devicePixelRatio); view.w = 0; view.resize(); offset(); } };
  const offset = () => cam && cam.setViewOffset(view.w, view.h, -view.w * .13, 0, view.w, view.h);   // Ziel rechts der Texttafel
  fit(); addEventListener('resize', fit);
  view = new CosmosView($('host'), $('labels')); cam = view.camera; ctl = view.controls; ctl.enabled = false; ctl.enableDamping = false;
  view.renderer.setPixelRatio(innerHeight / BASE_H * devicePixelRatio);
  view.tap = () => {};
  await view.init('./');
  view.setOpts({ mw: true, arms: true, gcs: true, exo: true, galaxies: true, web: true, rings: true, scale: true, cmb: true, labels: true });
  view.sgN = new THREE.Vector3(...[47.37, 6.32].map(x => x * D2R)); { const [l, b] = [47.37 * D2R, 6.32 * D2R]; view.sgN.set(Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)); }
  view.resize(); offset();
  try { for (const c of (await fetch('data/catalog.json').then(r => r.json())).cons) conName[c.id] = c.de; } catch (e) { /* ohne Sternbildnamen */ }
  // Ziele: benannte Galaxien und alle ab 10^8,5 Sonnenmassen in Sternen
  pool = view.lv.gal.filter(g => g.w || (g.m || 0) >= 8.5).map(g => g.k).filter(id => view.byId.has(id));
  const frame = view.frame; view.frame = function () { step(); frame.call(this); };
  view.onFrame = dist => { const t = performance.now(); if (t - (view.hudT || 0) < 200) return; view.hudT = t; $('cam').textContent = big(dist * LY) + ' Lichtjahre'; };
  $('count').textContent = (view.lv.gal.length + 1).toLocaleString('de-DE') + ' nahe Galaxien' + (view.lss ? ' · ' + view.lss.n.toLocaleString('de-DE') + ' im kosmischen Netz' : '');
  view.start(); watchdog(); startMusic();
  document.body.classList.add('live');
  if (Q.get('start') && view.byId.has(Q.get('start'))) await visit({ id: Q.get('start'), anchor: ANCHORS.includes(Q.get('start')) || Q.get('start') === 'mw' });
  for (;;) {
    if (performance.now() - born > RELOAD_H * 3600e3 && await online()) return refresh('planmäßig');
    await visit(nextTarget());
  }
}
window.__stream = { get st() { return st; }, get view() { return view; }, get music() { return music; }, get models() { return models; }, get shot() { return shot; } };
main().catch(e => { console.error(e); setTimeout(() => location.reload(), 15000); });
