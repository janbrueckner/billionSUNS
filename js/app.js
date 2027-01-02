import { tl, EN, LOC, LANG, LANG_PREF, setLang, translateDom, localizeCatalog, localizeMinor, moonName } from './i18n.js';
import { cityNear, cityFromTimezone } from './places.js';
import { Frame, PLANETS, moonInfo, riseSet, observeWindow, constellationAt, raDecToVec, altAzToVec, vecToAltAz, dirName } from './astro.js';
import { SkyView, DSO_DE } from './sky.js';
import { frameable, SRC_WIKI, nasaDetail, translateDe, zoomable } from './links.js';
import { describe, wikiLink, moonWiki, wikiUrl, BODY_TEXT, MOON_TEXT } from './texts.js';
import { getPosition, Orientation } from './sensors.js';
import { SOURCES, esc, hips2fits, nasaSearch, apod, epic, archiveImages, comOk } from './sources.js';
import { minorPositions } from './minor.js';
import { computeTrack } from './track.js';
import { CATS, CAT, dsoCat } from './categories.js';
import { Music, PIECES } from './music.js';

const $ = id => document.getElementById(id);
// Sendebetrieb für die Dauersendung: index.html?stream startet die Reise sofort und ohne Ende (tools/stream)
const STREAM = new URLSearchParams(location.search).has('stream');
export const APP_VERSION = '1.66.1';

// ---------- Einstellungen ----------
const DEFAULTS = {
  lat: null, lon: null, opts: { lines: true, names: true, dso: true, planets: true, grid: false, equator: false },
  magLimit: 5.2, compassOffset: 0, sources: Object.fromEntries(SOURCES.map(s => [s.id, s.on])), nasaKey: '',
  night: false, track: true, music: { v: 3, sound: false, on: true, vol: .7, mode: 'music', hum: true }, open3d: true, or: { orbits: true, labels: true, boost: false, sats: true }, sol: { orbits: true, moonOrbits: true, moons: true, minor: true, belts: true, helio: true, labels: true, sats: true }, suns: { infoOpen: false }, cos: { mw: true, arms: true, gcs: true, exo: true, stars: true, galaxies: true, web: true, rings: true, flow: true, xray: true, scale: true, cmb: true, labels: true }, filter: Object.fromEntries(CATS.map(c => [c.id, true])), autoScope: true, scopeLayer: 'auto', scan: { upAxis: 'y', unit: 1, north: 0, eye: 1.6, origin: null }, horizon: null,
};
let S;
// Einstellungen unter dem App-Namen; bis v1.30.1 lagen sie unter dem früheren Projektnamen und werden einmal übernommen
const STORE = 'billionSUNS', OLD_STORE = 'sternenhimmel';
try { const old = localStorage.getItem(OLD_STORE); if (old != null) { if (localStorage.getItem(STORE) == null) localStorage.setItem(STORE, old); localStorage.removeItem(OLD_STORE); } } catch (e) { /* privat */ }
try { S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE) || '{}') }; } catch (e) { S = { ...DEFAULTS }; }
S.opts = { ...DEFAULTS.opts, ...S.opts }; S.filter = { ...DEFAULTS.filter, ...S.filter }; S.sources = { ...DEFAULTS.sources, ...S.sources }; S.scan = { ...DEFAULTS.scan, ...S.scan }; S.cos = { ...DEFAULTS.cos, ...S.cos }; S.suns = { ...DEFAULTS.suns, ...S.suns }; S.sol = { ...DEFAULTS.sol, ...S.sol }; S.or = { ...DEFAULTS.or, ...S.or }; // Bis v1.16: ein Schalter für alles, Modus 'hum' = nur Brummen. Seit v1.17: Ton (mit Brummen) und Musikstücke getrennt.
if (S.music.v !== 2 && S.music.v !== 3) S.music = { ...DEFAULTS.music, vol: S.music.vol ?? DEFAULTS.music.vol, on: S.music.mode !== 'hum' };
// v3: Das Rauschen ist kein Stück mehr – Ruhephasen (nur Rauschen zwischen den Stücken) sind nicht mehr voreingestellt
if (S.music.v === 2) S.music = { ...S.music, v: 3, mode: 'music' };
S.music = { ...DEFAULTS.music, ...S.music };
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* privat */ } };

let catalog, minorList = [], sky, frame, bodies = [], moon = { fraction: 0.5 };
let live = true, simTime = new Date(), playing = false, lastTick = performance.now();
let dirty = true, selected = null, orient = null, arOn = false;
let scene = null, scanRaw = null, scanAn = null, placeMode = false;

// Installieren als Programm (Edge/Chrome auf Windows, macOS, Android): Knopf nur, wenn der Browser es anbietet.
// Früh registrieren, weil das Ereignis schon beim Laden der Seite kommen kann.
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('btnInstall').hidden = false; });
window.addEventListener('appinstalled', () => { installEvt = null; $('btnInstall').hidden = true; toast(tl('billionSUNS ist installiert und startet jetzt wie ein Programm, auch über das Startmenü.', 'billionSUNS is installed and now starts like an app, also from the Start menu.'), 6000); });
// iPhone/iPad (Safari kennt kein beforeinstallprompt): Knopf zeigt, wie man die App auf den Home-Bildschirm legt
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('btnInstall').onclick = async () => {
  const e = installEvt;
  if (!e) { location.href = 'install.html'; return; }   // iPhone/iPad: Seite mit den Schritten für dieses Gerät
  installEvt = null; $('btnInstall').hidden = true;
  try { await e.prompt(); } catch { /* bereits angezeigt */ }
};
function toast(msg, ms = 3500) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ms);
}
const fmtTime = d => d ? d.toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }) : '–';
const fmtDate = d => d.toLocaleString(LOC, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const fmtNum = (x, d = 1) => x.toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
const now = () => live ? new Date() : simTime;

// ---------- Start ----------
async function init() {
  translateDom();
  // Chip-Zeilen der 3D-Ansichten: rechts ausblenden, solange weitere Chips folgen
  for (const id of ['solChips', 'cosChips']) {
    const el = $(id), upd = () => el.classList.toggle('end', el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
    el.addEventListener('scroll', upd, { passive: true });
    new ResizeObserver(upd).observe(el); new MutationObserver(upd).observe(el, { childList: true });
  }
  if (S.night) document.body.classList.add('night');
  const r = await fetch('data/catalog.json'); catalog = localizeCatalog(await r.json());
  try { minorList = localizeMinor((await (await fetch('data/minor.json')).json()).objects); } catch (e) { minorList = []; }
  sky = new SkyView($('sky'), catalog);
  if (S.horizon) sky.horizon = Float32Array.from(S.horizon);
  // Sendung: deutsche Fassung über Mitteldeutschland, englische über London (Zuschauer vor allem in Großbritannien und den USA)
  if (STREAM) { if (EN) { S.lat = 51.51; S.lon = -0.13; } else { S.lat = 51.16; S.lon = 10.45; } S.night = false; document.body.classList.remove('night'); }
  else if (S.lat == null) {
    // bis die Ortung antwortet (oder wenn sie nicht erlaubt wird): Stadt zur Zeitzone des Geräts, sonst Mitte Deutschlands
    const g = cityFromTimezone(EN); fallbackCity = g ? g.name : null;
    if (g) { S.lat = g.lat; S.lon = g.lon; } else { S.lat = 51.16; S.lon = 10.45; }
    locate(true);
  }
  $('ver').textContent = 'billionSUNS v' + APP_VERSION; $('verAbout').textContent = 'billionSUNS · ' + tl('Version ', 'version ') + APP_VERSION;
  updateLocLabel(); recompute();
  bindSky(); bindUI(); buildSettings(); buildSearch();
  requestAnimationFrame(loop);
  setInterval(() => { if (live) { recompute(); } }, 1000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Neue Version übernimmt: einmal neu laden, damit Seite und Skripte zusammenpassen
    let had = !!navigator.serviceWorker.controller, done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } had = true; });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  }
  restoreScan();
  if (!STREAM && IOS && !standalone()) $('btnInstall').hidden = false;
  if (!STREAM) welcome();
  if (STREAM) {
    setTimeout(() => { startSaver(); soundOn(true); }, 3000);   // Sendung immer mit Ton
    // Erlaubt der Browser (z. B. die OBS-Browserquelle) keinen Ton ohne Bedienung: ein Klick über „Interagieren“ startet ihn neu
    addEventListener('pointerdown', () => { if (music && music.c && music.c.state !== 'running') { music.stop(); setTimeout(() => soundOn(true), 300); } }, true);
  }
}

// Begrüßung beim ersten Start: in drei Zeilen, was man hier sieht und tun kann
function welcome() {
  try { if (localStorage.getItem('welcomed')) return; } catch (e) { return; }
  const d = document.createElement('div'); d.id = 'welcome';
  d.innerHTML = `<div class="wcard"><h2>${tl('Willkommen bei billionSUNS', 'Welcome to billionSUNS')}</h2>
    <ul><li>${tl('Das ist der Himmel über dir – genau jetzt.', 'This is the sky above you – right now.')}</li>
    <li>${tl('Wischen zum Umsehen, mit zwei Fingern zoomen, Stern oder Planet antippen.', 'Swipe to look around, pinch to zoom, tap any star or planet.')}</li>
    <li>${tl('Musik und Hintergrundrauschen: Player oben rechts.', 'Music and background hum: player at the top right.')}</li></ul>
    <div class="row"><button class="accent" data-w="journey">▶ ${tl('Reise durchs All starten', 'Start the space journey')}</button><button data-w="sky">${tl('Himmel erkunden', 'Explore the sky')}</button></div></div>`;
  document.body.appendChild(d);
  d.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    try { localStorage.setItem('welcomed', '1'); } catch (er) { /* privat */ }
    d.remove(); if (b.dataset.w === 'journey') { if (!(music && music.on)) soundOn(true); startSaver(); }
  };
}
let fallbackCity = null;
async function locate(silent) {
  try {
    const p = await getPosition();
    S.lat = +p.lat.toFixed(4); S.lon = +p.lon.toFixed(4); save(); updateLocLabel(); recompute();
    if (!silent) toast(tl('Standort aktualisiert.', 'Location updated.'));
  } catch (e) {
    const where = fallbackCity ? tl(`Der Himmel wird für ${fallbackCity} gezeigt (nach deiner Zeitzone).`, `Showing the sky over ${fallbackCity} (from your time zone).`)
      : tl('Es wird die Mitte Deutschlands verwendet.', 'Using the center of Germany.');
    toast(e.message + (silent ? ' ' + where + tl(' Ändern: Ortssymbol oben links antippen.', ' To change it, tap the location pin at the top left.') : ''), 7000);
  }
}
function updateLocLabel() {
  const coord = `${fmtNum(Math.abs(S.lat), 2)}° ${S.lat >= 0 ? 'N' : 'S'}, ${fmtNum(Math.abs(S.lon), 2)}° ${S.lon >= 0 ? tl('O', 'E') : 'W'}`;
  const city = cityNear(S.lat, S.lon, EN);
  $('locLabel').textContent = city || coord; $('btnLoc').title = city ? `${city} · ${coord}` : tl('Standort', 'Location');
  $('latIn').value = S.lat; $('lonIn').value = S.lon;
}

function recompute() {
  const tm = now();
  frame = new Frame(tm, S.lat, S.lon);
  bodies = [...frame.bodies(), ...minorPositions(minorList, frame)];
  moon = moonInfo(tm);
  if (selected) { refreshSelected(); updateTrack(); }
  const sun = bodies[0];
  const phase = sun.alt > 0 ? tl('Tag', 'Day') : sun.alt > -6 ? tl('Bürgerliche Dämmerung', 'Civil twilight') : sun.alt > -12 ? tl('Nautische Dämmerung', 'Nautical twilight') : sun.alt > -18 ? tl('Astronomische Dämmerung', 'Astronomical twilight') : tl('Astronomische Nacht', 'Astronomical night');
  $('sunInfo').textContent = `${phase} · ${tl('Mond', 'Moon')}: ${moon.name} (${Math.round(moon.fraction * 100)} %)`;
  $('timeLabel').textContent = live ? tl('Jetzt', 'Now') : fmtDate(tm);
  applyHold();
  if (scene && !$('scene3d').hidden) scene.setSky(frame, catalog, bodies.filter(b => S.filter[b.cat] !== false));
  dirty = true;
}

function loop(ts) {
  const dt = (ts - lastTick) / 1000; lastTick = ts;
  if (playing) { simTime = new Date(simTime.getTime() + dt * 1000 * +$('playSpeed').value); recompute(); syncTimeInputs(); }
  if (saverSky) drawSaverSky();
  else if (dirty && !$('sky').hidden) {
    const sa = S.autoScope ? Math.max(0, Math.min(1, (25 - sky.view.fov) / 13)) : 0;
    if (!sky.uiRects) sky.uiRects = uiObstacles;
    sky.draw(frame, bodies, { ...S.opts, planetImgs: planetLayers(), track: S.track, filter: S.filter, magLimit: S.magLimit, moonFraction: moon.fraction, scopeAlpha: sa * 0.95, reticle: sa });
    gapColor(bodies[0].alt);
    const c = sky.centerDir();
    $('dirLabel').textContent = tl(`Blick ${dirName(c.az)} ${Math.round(c.az)}° · Höhe ${Math.round(c.alt)}° · Feld ${fmtFov(sky.view.fov)}`, `View ${dirName(c.az)} ${Math.round(c.az)}° · Alt ${Math.round(c.alt)}° · Field ${fmtFov(sky.view.fov)}`);
    dirty = false;
  }
  requestAnimationFrame(loop);
}

// ---------- Bedienung der Karte ----------
function bindSky() {
  const cv = $('sky'), ptrs = new Map();
  let drag = null, pinch = null;
  window.addEventListener('resize', () => { fixIosGap(); sky.resize(); dirty = true; });
  fixIosGap();
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, az: sky.view.az, alt: sky.view.alt, basis: sky.basis, hold, moved: false };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), fov: sky.view.fov }; drag = null; }
  });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()]; setFov(pinch.fov * pinch.d / Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])));
    } else if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      if (drag.moved && hold && drag.hold) {
        // Nachgeführtes Bild verschieben: Drehung in Himmelskoordinaten, damit die Nachführung weiterläuft
        const k = sky.view.fov / Math.min(sky.W, sky.H) * Math.PI / 180;
        hold = panBasis(drag.hold, dx * k, dy * k); applyHold();
      } else if (drag.moved && !arOn) {
        const k = sky.view.fov / Math.min(sky.W, sky.H);
        sky.view.az = ((drag.az - dx * k) % 360 + 360) % 360;
        sky.view.alt = Math.max(-89, Math.min(89, drag.alt + dy * k));
        dirty = true;
      } else if (drag.moved && arOn && frozen && drag.basis) {
        // Fixiertes Bild frei verschieben: Blickrichtung um Bildschirmachsen drehen
        const k = sky.view.fov / Math.min(sky.W, sky.H) * Math.PI / 180;
        sky.basis = panBasis(drag.basis, dx * k, dy * k); dirty = true;
      }
    }
  });
  const up = e => {
    if (drag && !drag.moved && ptrs.size === 1) {
      const r = cv.getBoundingClientRect(); const o = sky.pick(e.clientX - r.left, e.clientY - r.top);
      if (arOn) { if (frozen && o) tapSelect(o); else setFrozen(!frozen); }
      else if (o) tapSelect(o); else if (!$('info').hidden) closeSheet('info'); else toggleClean();
    }
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) drag = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); setFov(sky.view.fov * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) return;
    const k = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
    if (k && hold) { const a = sky.view.fov / 60 * Math.PI / 180; hold = panBasis(hold, -k[0] * a, k[1] * a); applyHold(); }
    else if (k && !arOn) { sky.view.az = (sky.view.az + k[0] * sky.view.fov / 60 + 360) % 360; sky.view.alt = Math.max(-89, Math.min(89, sky.view.alt + k[1] * sky.view.fov / 60)); dirty = true; }
    if (e.key === '+') setFov(sky.view.fov / 1.25); if (e.key === '-') setFov(sky.view.fov * 1.25);
    if (e.key === 'Escape') { if (!$('web').hidden) return closeWeb(); if (!$('wiki').hidden) return closeWiki(); if (!$('orrery').hidden) return closeOrrery(); if (!$('solar').hidden) return closeSolar(); if (!$('cosmos').hidden) return closeCosmos(); if (!$('suns').hidden) return closeSuns(); ['info', 'explore', 'settings', 'filter', 'lightbox'].forEach(closeSheet); }
  });
}
let minFov = 0.05;
function setFov(f) {
  const lo = S.autoScope ? minFov : 0.3;
  if (f < lo && sky.view.fov <= lo * 1.02) toast(tl('Höchste verfügbare Auflösung für diese Himmelsregion erreicht.', 'Highest available resolution for this sky region reached.'), 2200);
  sky.view.fov = Math.max(lo, Math.min(200, f)); if (orient) orient.fov = sky.view.fov; dirty = true; updateStatus(); scopeTick();
}
// Vergrößerung relativ zum bloßen Auge (60° Bildfeld = 1×)
const fmtMag = fov => { const m = 60 / fov; return (m < 10 ? fmtNum(m, 1) : Math.round(m).toLocaleString(LOC)) + '×'; };
const fmtFov = f => f >= 1 ? fmtNum(f, f < 10 ? 1 : 0) + '°' : f * 60 >= 1 ? fmtNum(f * 60, f * 60 < 10 ? 1 : 0) + '′' : Math.round(f * 3600) + '″';

function panBasis({ f, r, u }, a, b) {
  const mix = (p, q, c, s) => p.map((x, i) => x * c + q[i] * s);
  // waagerecht: Bild folgt dem Finger
  const ca = Math.cos(a), sa = Math.sin(a);
  let f1 = mix(f, r, ca, -sa), r1 = mix(r, f, ca, sa);
  // senkrecht
  const cb = Math.cos(b), sb = Math.sin(b);
  const f2 = mix(f1, u, cb, sb), u2 = mix(u, f1, cb, -sb);
  return { f: f2, r: r1, u: u2 };
}
// ---------- Fixieren per Antippen (AR) ----------
// ---------- Nachführung: Bild am Himmel festhalten ----------
// Die Karte steht sonst fest in Himmelsrichtung (Azimut/Höhe); durch die Erddrehung wandert der Himmel
// beim starken Zoom sichtbar durchs Bild (bis 15″ je Sekunde). Mit Nachführung bleiben Blickrichtung und
// Bildlage in Himmelskoordinaten (J2000) fest – wie bei einer nachgeführten Montierung.
let hold = null;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function applyHold() {
  if (!hold || !frame || saverSky) return;
  const f = frame.eqjToEnu(hold.f), u = frame.eqjToEnu(hold.u);
  sky.basis = { f, r: cross(f, u), u }; dirty = true;
}
function setHold(on) {
  if (on) {
    const b = sky.getBasis(); hold = { f: frame.enuToEqj(b.f), r: frame.enuToEqj(b.r), u: frame.enuToEqj(b.u) };
    if (arOn && !frozen) setFrozen(true);
    applyHold();
    toast(tl('Nachführung an: Das Bild folgt dem Himmel und steht still.', 'Tracking on: the image follows the sky and stays still.'), 2600);
  } else if (hold) {
    hold = null;
    if (!arOn) { const c = sky.centerDir(); sky.basis = null; sky.view.az = c.az; sky.view.alt = Math.max(-89, Math.min(89, c.alt)); }
    dirty = true;
  }
  const btn = $('btnHold'); btn.classList.toggle('on', !!hold); btn.setAttribute('aria-pressed', hold ? 'true' : 'false');
  updateStatus();
}
let frozen = false;
function setFrozen(on) {
  frozen = on; if (orient) orient.frozen = on;
  if (!on && hold) setHold(false);
  document.body.classList.toggle('frozen', on);
  if (!on && orient && orient.basis) sky.basis = orient.basis;
  dirty = true; updateStatus();
}

// ---------- Statusanzeige: Teleskop, Laden, Vergrößerung ----------
const scopeState = { layer: null, loading: false, msg: '' };
function updateStatus() {
  if (!sky) return;
  const el = $('scopeStatus'), fov = sky.view.fov;
  const inScope = S.autoScope && fov <= 25 && !$('sky').hidden;
  if (!arOn && !inScope) { el.hidden = true; $('btnHold').hidden = !hold; $('freezeChip').hidden = !frozen && !hold; return; }
  let line1 = '';
  if (inScope) {
    const L = scopeState.layer;
    if (scopeState.loading) line1 = `<span class="spin"></span>${tl('Lade Aufnahme', 'Loading image')}${L ? ': ' + esc(L.name) : ''} …`;
    else if (scopeState.msg) line1 = esc(scopeState.msg);
    else if (L) line1 = `${tl('Teleskop', 'Telescope')}: <b>${esc(L.name)}</b> <span class="muted">· ${esc(L.org)}</span>`;
  }
  const line2 = `${tl('Vergrößerung', 'Magnification')} <b>${fmtMag(fov)}</b> · ${tl('Feld', 'Field')} ${fmtFov(fov)}`;
  el.innerHTML = (line1 ? `<div class="l1">${line1}</div>` : '') + `<div>${line2}</div>`;
  el.hidden = false;
  $('freezeChip').hidden = !frozen && !hold;
  $('freezeChip').textContent = hold ? tl('Nachgeführt · wischen & zoomen · tippen löst', 'Tracking · swipe & zoom · tap to release')
    : tl('Fixiert · wischen & zoomen · tippen löst', 'Locked · swipe & zoom · tap to release');
  $('btnHold').hidden = !hold && !arOn && !inScope;
}

// ---------- Teleskop-Modus (automatisch beim Heranzoomen) ----------
const angDist = (ra1, de1, ra2, de2) => { const a = raDecToVec(ra1, de1), b = raDecToVec(ra2, de2); return Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180 / Math.PI; };
let scopeReq = 0, pendingOv = null, lastCenter = null, stableSince = 0, cardKey = null;
const nasaCache = new Map();
// Archivsuche: für Körper des Sonnensystems gezielt nach Missionen
const MISSIONS = {
  Sun: [['Sun SDO', 'SDO'], ['Sun SOHO', 'SOHO'], ['Parker Solar Probe Sun', 'Parker']],
  Moon: [['Moon Lunar Reconnaissance Orbiter', 'LRO'], ['Moon Apollo', 'Apollo'], ['Moon Artemis', 'Artemis']],
  Mercury: [['Mercury MESSENGER', 'MESSENGER'], ['Mercury BepiColombo', 'Bepi']],
  Venus: [['Venus Magellan', 'Magellan'], ['Venus Akatsuki', 'Akatsuki'], ['Venus Parker', 'Parker']],
  Mars: [['Mars Perseverance', 'Perseverance'], ['Mars HiRISE', 'MRO'], ['Mars Curiosity', 'Curiosity'], ['Mars Hubble', 'Hubble']],
  Jupiter: [['Jupiter Juno', 'Juno'], ['Jupiter Webb', 'Webb'], ['Jupiter Hubble', 'Hubble'], ['Jupiter Voyager', 'Voyager']],
  Saturn: [['Saturn Cassini', 'Cassini'], ['Saturn Webb', 'Webb'], ['Saturn Hubble', 'Hubble']],
  Uranus: [['Uranus Webb', 'Webb'], ['Uranus Voyager 2', 'Voyager'], ['Uranus Hubble', 'Hubble']],
  Neptune: [['Neptune Webb', 'Webb'], ['Neptune Voyager 2', 'Voyager'], ['Neptune Hubble', 'Hubble']],
  Pluto: [['Pluto New Horizons', 'New Horizons']],
  'minor:1': [['Ceres Dawn', 'Dawn']], 'minor:486958': [['Arrokoth New Horizons', 'New Horizons']],
  'minor:3I': [['3I/ATLAS', 'Hubble']], 'minor:2I': [['comet 2I Borisov', 'Hubble']], 'minor:1I': [['Oumuamua', 'NASA']],
};
const GREEK = { α: 'Alpha', β: 'Beta', γ: 'Gamma', δ: 'Delta', ε: 'Epsilon', ζ: 'Zeta', η: 'Eta', θ: 'Theta', ι: 'Iota', κ: 'Kappa', λ: 'Lambda', μ: 'Mu',
  ν: 'Nu', ξ: 'Xi', ο: 'Omicron', π: 'Pi', ρ: 'Rho', σ: 'Sigma', τ: 'Tau', υ: 'Upsilon', φ: 'Phi', χ: 'Chi', ψ: 'Psi', ω: 'Omega' };
// 'α Lyr' → 'Alpha Lyrae', '61 Cyg' → '61 Cygni'
function bayerLatin(b) {
  const m = (b || '').match(/^([α-ω]|\d+)\S*\s+(\w{3})$/), c = m && catalog.cons.find(x => x.id === m[2]);
  return c ? `${GREEK[m[1]] || m[1]} ${c.gen}` : null;
}
// Namen und Suchbegriffe für die Archivsuche (Treffer zählen nur, wenn einer der Namen darin vorkommt, js/sources.js)
function archivePlan(d) {
  const on = SOURCES.filter(s => s.kind === 'search' && S.sources[s.id]);
  if (!on.length) return null;
  const al = [], add = x => { if (x && !al.includes(x)) al.push(x); };
  let queries;
  if (d.kind === 'body') { add(d.en); queries = (MISSIONS[d.id] || [[d.en]]).map(m => m[0]); }
  else {
    if (d.kind === 'dso') { const c = catalog.dso.find(x => x.id === d.id); add(c.en); add('Messier ' + c.id.slice(1)); add(c.ngc); add(c.id); }
    else if (d.kind === 'star') { const s = catalog.stars[d.idx]; add(s[7]); add(bayerLatin(s[5])); }
    else if (d.kind === 'con') add(d.la);
    else add(d.en);
    if (!al.length) return null;
    queries = al.slice(0, 3);
    for (const s of on) if (s.suffix) queries.push(`${al[0]} ${s.suffix}`);
  }
  const key = d.kind === 'dso' ? d.id : d.kind === 'star' && catalog.stars[d.idx][7] ? 'star:' + catalog.stars[d.idx][7] : null;
  return { aliases: al, queries: [...new Set(queries)], con: d.kind === 'con', on: new Set(on.map(s => s.id)), key };
}
// Abdeckung hochauflösender Aufnahmen über den MocServer des CDS abfragen
let cover = null, coverReq = null;
async function checkCoverage(rd, fov) {
  if (coverReq || (cover && angDist(rd.ra, rd.dec, cover.ra, cover.dec) < Math.max(0.02, fov * 0.3))) return;
  const q = { ra: rd.ra, dec: rd.dec };
  coverReq = (async () => {
    try {
      const u = new URL('https://alasky.cds.unistra.fr/MocServer/query');
      u.search = new URLSearchParams({ RA: q.ra.toFixed(5), DEC: q.dec.toFixed(5), SR: Math.max(0.002, Math.min(0.5, fov / 6)).toFixed(4), dataproduct_type: 'image', fmt: 'json', get: 'id' }).toString();
      const r = await fetch(u); if (!r.ok) throw new Error();
      const j = await r.json();
      const ids = new Set((Array.isArray(j) ? j : []).map(x => typeof x === 'string' ? x : (x.ID || x.id || '')).map(x => x.replace(/^ivo:\/\//, '')));
      cover = { ...q, ids };
    } catch (e) { cover = { ...q, ids: null }; }
    coverReq = null; scopeTick();
  })();
}
function candidates(rd, fov) {
  const on = SOURCES.filter(s => s.kind === 'survey' && srcOn(s));
  const ids = cover && angDist(rd.ra, rd.dec, cover.ra, cover.dec) < Math.max(0.3, fov * 2) ? cover.ids : null;
  return on.filter(s => {
    if (s.dec && rd.dec < s.dec) return false;
    if (s.allSky) return true;
    return ids ? ids.has(s.hips) : false; // Teilabdeckung nur mit bestätigter Abdeckung
  });
}
function pickLayer(rd, fov) {
  const by = id => SOURCES.find(s => s.id === id);
  if (S.scopeLayer !== 'auto' && by(S.scopeLayer) && (!S.comOnly || comOk(by(S.scopeLayer)))) return { layer: by(S.scopeLayer), best: by(S.scopeLayer) };
  const c = candidates(rd, fov).sort((a, b) => (a.pref ?? 99) - (b.pref ?? 99));
  const fb = by(S.comOnly ? 'gaia' : 'dss2');
  const best = c.reduce((m, s) => (!m || s.res < m.res ? s : m), null) || fb;
  const layer = c.find(s => fov <= (s.maxFov ?? 200) && fov >= (s.minF ?? 0)) || fb;
  return { layer, best };
}
function scopeTick() {
  if (!sky || !frame) return;
  const card = $('scopeCard');
  const fov = sky.view.fov;
  if (!S.autoScope || $('sky').hidden || fov > 25) { card.hidden = true; cardKey = null; updateStatus(); return; }
  const rd = frame.enuToRaDec(sky.getBasis().f);
  const t = performance.now();
  if (!lastCenter || angDist(rd.ra, rd.dec, lastCenter.ra, lastCenter.dec) > fov * 0.25) stableSince = t;
  lastCenter = rd;
  if (fov <= 4) checkCoverage(rd, fov);
  const { layer, best } = pickLayer(rd, fov);
  // tiefster sinnvoller Zoom: zweifache Überabtastung der feinsten verfügbaren Aufnahme
  minFov = Math.max(0.004, (best.res || 1) * Math.min(sky.W, sky.H) * 0.5 / 3600);
  // Planeten/Mond: so weit hineinzoomen, bis die Scheibe gut 60 % des Bildes füllt
  for (const b of bodies) {
    if (!hasModel(b.id)) continue;
    const R = { Mercury: 2439.7, Venus: 6051.8, Mars: 3396.2, Jupiter: 71492, Saturn: 136775, Uranus: 25559, Neptune: 24764, Pluto: 1188.3, Moon: 1737.4, 'minor:1': 482 }[b.id];
    const angR = Math.atan(R / (b.dist * 149597870.7)) * 180 / Math.PI;
    if (angDist(rd.ra, rd.dec, b.ra, b.dec) < Math.max(fov * 0.4, angR * 3)) minFov = Math.min(minFov, Math.max(0.0003, angR * 2 / 0.62));
  }
  const diag = Math.hypot(sky.W, sky.H) / Math.min(sky.W, sky.H);
  const needFov = fov * diag * 1.08;
  const ov = sky.overlay;
  const stale = !ov || ov.layer !== layer.id || angDist(rd.ra, rd.dec, ov.ra, ov.dec) > needFov * 0.18 || needFov / ov.fov > 1.15 || needFov / ov.fov < 0.5;
  // Eine Anfrage nach der anderen: laufende Ladevorgänge werden nicht abgebrochen,
  // damit auch bei unruhiger Hand und starkem Zoom immer ein Bild ankommt.
  const busy = pendingOv && t - pendingOv.t < 8000;
  if (!scopeState.loading) { scopeState.layer = ov ? SOURCES.find(s => s.id === ov.layer) : layer; }
  if (stale && !busy && (frozen || t - stableSince > 250 || !ov)) {
    pendingOv = { t };
    const id = ++scopeReq, size = Math.max(600, Math.min(1400, Math.round(Math.hypot(sky.W, sky.H) * Math.min(2, sky.dpr))));
    const img = new Image();
    scopeState.loading = true; scopeState.msg = ''; scopeState.layer = layer;
    img.onload = () => { if (id !== scopeReq) return; pendingOv = null;
      // Teilaufnahmen (Webb, Hubble …) liegen über der letzten Ganzhimmel-Aufnahme
      const prev = sky.overlay;
      sky.base = layer.allSky ? null : (prev && SOURCES.find(s => s.id === prev.layer)?.allSky ? prev : sky.base);
      sky.overlay = { img, ra: rd.ra, dec: rd.dec, fov: needFov, layer: layer.id }; dirty = true;
      scopeState.loading = false; scopeState.layer = layer; updateStatus(); };
    img.onerror = () => { if (id !== scopeReq) return; pendingOv = null; scopeState.loading = false;
      scopeState.msg = `${layer.name}: ${tl('keine Aufnahme dieser Region', 'no image of this region')}`; updateStatus(); };
    img.src = hips2fits(layer.hips, rd.ra, rd.dec, needFov, size, layer.allSky ? 'jpg' : 'png');
  }
  updateStatus();
  // Objekt in der Bildmitte
  const o = sky.centerObject();
  const key = o ? (o.kind + (o.id ?? o.idx)) : 'region';
  card.hidden = false;
  if (key === cardKey) return;
  cardKey = key;
  const strip = $('scStrip'); strip.innerHTML = ''; strip._items = [];
  if (!o) {
    $('scTitle').textContent = tl('Himmelsregion', 'Sky region'); $('scSub').textContent = ` · RA ${raStr(rd.ra)} / ${tl('Dek.', 'Dec')} ${decStr(rd.dec)}`;
    $('scMore').hidden = true; strip.hidden = true; return;
  }
  const d = objData(o); $('scMore').hidden = false; strip.hidden = false;
  $('scTitle').textContent = d.label; $('scSub').textContent = ` · ${d.type}, ${tl('Höhe', 'alt.')} ${Math.round(d.alt)}°`;
  $('scMore').onclick = () => select(o, false);
  const plan = archivePlan({ ...d, kind: o.kind, id: o.id });
  if (!plan) { strip.innerHTML = tl('<p class="muted small">Keine Bildarchive eingeschaltet.</p>', '<p class="muted small">No image archives switched on.</p>'); return; }
  strip.innerHTML = tl('<div class="loading"><span class="spin"></span>Lade Archivaufnahmen …</div>', '<div class="loading"><span class="spin"></span>Loading archive images …</div>');
  if (!nasaCache.has(key)) nasaCache.set(key, archiveImages(plan).then(r => r.items).catch(() => []));
  nasaCache.get(key).then(items => {
    if (cardKey !== key) return;
    if (!items.length) { strip.innerHTML = tl('<p class="muted small">Keine Archivaufnahmen gefunden.</p>', '<p class="muted small">No archive images found.</p>'); return; }
    renderGallery(strip, items);
  });
}
setInterval(scopeTick, 300);

// ---------- Objekte ----------
function objData(o) {
  if (o.kind === 'body') {
    const b = bodies.find(x => x.id === o.id);
    return { ...o, label: b.de, wde: b.wde ?? b.de, en: b.minor ? b.en : b.id === 'Moon' ? 'Moon' : b.id === 'Sun' ? 'Sun' : b.id, type: b.type, cat: b.cat, minor: b.minor, full: b.full, sunDist: b.sunDist, soln: b.soln,
      ra: b.ra, dec: b.dec, v: b.v, alt: b.alt, az: b.az, mag: b.mag, dist: b.dist };
  }
  if (o.kind === 'star') {
    const s = catalog.stars[o.idx]; const v = frame.eqjToEnu(raDecToVec(s[0], s[1])); const h = vecToAltAz(v);
    return { ...o, cat: 'star', label: s[4] || s[5] || 'HIP ' + s[6], wde: s[8] ?? s[4], en: s[7] || s[5] || 'HIP ' + s[6], type: tl('Stern', 'Star'), ra: s[0], dec: s[1], v, ...h, mag: s[2], bv: s[3], desig: s[5], hip: s[6] };
  }
  if (o.kind === 'dso') {
    const d = catalog.dso.find(x => x.id === o.id); const v = frame.eqjToEnu(raDecToVec(d.pos[0], d.pos[1])); const h = vecToAltAz(v);
    return { ...o, cat: dsoCat(d.type), label: d.de ? `${d.de} (${d.id})` : d.id, wde: (d.wde ?? d.de) ? `${d.wde ?? d.de} (${d.id})` : d.id, en: d.en ? (/^M\d/.test(d.id) ? `${d.id} ${d.en}` : d.en) : `Messier ${d.id.slice(1)}`, type: DSO_DE[d.type] || tl('Deep-Sky-Objekt', 'Deep-sky object'),
      ra: d.pos[0], dec: d.pos[1], v, ...h, mag: d.mag, dim: d.dim, ngc: d.ngc, dtype: d.type };
  }
  if (o.kind === 'con') {
    const c = catalog.cons.find(x => x.id === o.id); const v = frame.eqjToEnu(raDecToVec(c.pos[0], c.pos[1])); const h = vecToAltAz(v);
    return { ...o, label: c.de, wde: c.wde ?? c.de, en: c.la + ' constellation', type: tl('Sternbild', 'Constellation'), ra: c.pos[0], dec: c.pos[1], v, ...h, la: c.la, gen: c.gen };
  }
}
function refreshSelected() { const d = objData(selected.ref); Object.assign(selected, d); sky.selected = selected; }

function tapSelect(o) {
  select(o, false);
  if (S.open3d && o.kind === 'body' && hasModel(o.id)) openOrrery(o.id);
}
function select(o, center) {
  selected = { ref: o, ...objData(o) }; sky.selected = selected; sky.track = null; updateTrack(); dirty = true;
  if (center && !arOn) { sky.view.az = selected.az; sky.view.alt = Math.max(-89, Math.min(89, selected.alt)); if (hold) { sky.basis = null; setHold(true); } if (o.kind === 'dso') setFov(Math.min(sky.view.fov, 40)); }
  showInfo();
}

const raStr = ra => { const h = ra / 15; return `${Math.floor(h)} h ${fmtNum((h % 1) * 60, 1)} min`; };
const decStr = d => `${d < 0 ? '−' : '+'}${Math.floor(Math.abs(d))}° ${Math.round((Math.abs(d) % 1) * 60)}′`;

function showInfo() {
  const o = selected; openSheet('info'); setInfoExpanded(false);
  $('infoTitle').textContent = o.label;
  const con = constellationAt(o.ra, o.dec);
  const conObj = catalog.cons.find(c => c.id === con);
  const cc = CAT[o.cat];
  $('infoSub').innerHTML = (cc ? `<span class="catdot" style="background:${cc.color}"></span>${esc(cc.group)} · ` : '') +
    esc([o.type, o.kind !== 'con' && conObj ? tl('im Sternbild ', 'in ') + conObj.de : '', o.desig, o.ngc, o.minor ? o.full : ''].filter(Boolean).join(' · '));
  const facts = [];
  const hz = sky.horizonAlt(o.az);
  const above = tl('über dem Horizont', 'above the horizon');
  let vis = o.alt > 0 ? above : tl('unter dem Horizont', 'below the horizon');
  if (o.alt > 0 && sky.horizon && o.alt < hz) vis = tl(`verdeckt durch Umgebung (frei ab ${Math.round(hz)}° Höhe)`, `hidden by surroundings (clear above ${Math.round(hz)}°)`);
  facts.push([tl('Position', 'Position'), `${dirName(o.az)} ${Math.round(o.az)}°, ${tl('Höhe', 'alt.')} ${fmtNum(o.alt, 1)}°` + (o.alt > 0 && vis === above ? '' : ' · ' + vis)]);
  const obsT = observeText(o); if (obsT) facts.push([tl('Beobachtbar', 'Observable'), obsT]);
  if (o.mag != null && o.kind !== 'con') facts.push([tl('Helligkeit', 'Brightness'), fmtNum(o.mag, 1) + ' mag']);
  if (o.minor) facts.push([tl('Abstand zur Sonne', 'Distance from Sun'), fmtNum(o.sunDist, 2) + ' ' + tl('AE', 'AU')], [tl('Bahndaten', 'Orbit data'), tl('NASA/JPL Small-Body Database, Lösung vom ', 'NASA/JPL Small-Body Database, solution of ') + (o.soln || '').slice(0, 10)]);
  if (o.minor && o.mag > 14) facts.push([tl('Hinweis', 'Note'), o.cat === 'visitor' ? tl('Längst wieder weit draußen – nur noch die berechnete Position, für Teleskope unsichtbar.', 'Long gone far out again – only the computed position, invisible to telescopes.') : tl('Nur mit großen Teleskopen sichtbar.', 'Visible only with large telescopes.')]);
  if (o.kind === 'body' && o.dist) facts.push([tl('Entfernung', 'Distance'), o.id === 'Moon' ? Math.round(o.dist * 149597870.7).toLocaleString(LOC) + ' km' : fmtNum(o.dist, 3) + tl(' AE (', ' AU (') + fmtNum(o.dist * 8.317, 1) + tl(' Lichtminuten)', ' light minutes)')]);
  if (o.id === 'Moon') facts.push(['Phase', `${moon.name}, ${Math.round(moon.fraction * 100)} % ${tl('beleuchtet', 'illuminated')}`]);
  if (o.dim) facts.push([tl('Ausdehnung', 'Size'), o.dim + '′']);
  facts.push([tl('RA / Dek. (J2000)', 'RA / Dec (J2000)'), `${raStr(o.ra)} / ${decStr(o.dec)}`]);
  if (o.kind !== 'con') {
    try {
      const rs = riseSet(o, now(), S.lat, S.lon);
      if (!rs.rise && !rs.set) facts.push([tl('Auf-/Untergang', 'Rise/set'), rs.transitAlt > 0 ? tl('zirkumpolar (geht nie unter)', 'circumpolar (never sets)') : tl('geht heute nicht auf', 'does not rise today')]);
      else facts.push([tl('Aufgang', 'Rise'), rs.rise ? fmtWhen(rs.rise) : '–'], [tl('Untergang', 'Set'), rs.set ? fmtWhen(rs.set) : '–']);
      if (rs.transit) facts.push([tl('Höchststand', 'Transit'), `${fmtWhen(rs.transit)} (${Math.round(rs.transitAlt)}°)`]);
    } catch (e) { /* ignorieren */ }
  }
  $('infoFacts').innerHTML = facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  $('btnInfo3D').hidden = !(o.kind === 'body' && hasModel(o.id));
  $('infoText').textContent = describe(o, conObj ? conObj.de : '');
  loadGallery(o);
}

let galleryToken = 0;
async function loadGallery(o) {
  const tok = ++galleryToken, g = $('gallery'), note = $('galleryNote');
  g.innerHTML = ''; note.textContent = '';
  const items = [];
  // Durchmusterungen (nur für feste Himmelsobjekte)
  if (o.kind !== 'body') {
    const base = o.kind === 'dso' ? Math.max(0.15, Math.min(4, (parseFloat(o.dim) || 10) * 2.2 / 60)) : o.kind === 'con' ? 30 : 0.35;
    for (const s of SOURCES.filter(s => s.kind === 'survey' && s.allSky && srcOn(s))) {
      const fov = ['mellinger', 'fermi', 'halpha', 'gaia'].includes(s.id) ? Math.max(base, 3) : Math.min(base, 10);
      if (o.kind === 'con' && !['mellinger', 'halpha', 'fermi', 'wise', 'gaia'].includes(s.id)) continue;
      items.push({ thumb: hips2fits(s.hips, o.ra, o.dec, fov, 300), large: hips2fits(s.hips, o.ra, o.dec, fov, 1000), title: s.name,
        desc: `${s.desc} ${tl('Bildfeld', 'Field of view')} ${fmtNum(fov, 2)}°. ${s.org}.`, credit: s.org, link: s.url, src: s.name, srcId: s.id, survey: s.hips });
    }
  }
  renderGallery(g, items);
  const plan = archivePlan({ ...o, id: o.ref ? o.ref.id : o.id });
  if (!plan && !items.length) { note.textContent = tl('Alle Bildquellen sind ausgeschaltet (Einstellungen unter „Quellen").', 'All image sources are switched off (settings under “Sources”).'); return; }
  const loading = document.createElement('div'); loading.className = 'loading'; loading.textContent = tl('Lade Aufnahmen aus den Archiven …', 'Loading images from the archives …'); g.after(loading);
  let errors = 0;
  if (plan) { const r = await archiveImages(plan); if (tok !== galleryToken) return; errors = r.errors; items.push(...r.items); renderGallery(g, items); }
  loading.remove();
  if (tok !== galleryToken) return;
  if (!items.length) note.textContent = tl('Keine Aufnahmen gefunden.', 'No images found.');
  if (errors) note.textContent += tl(` ${errors} Quelle(n) nicht erreichbar – bist du online?`, ` ${errors} source(s) unreachable – are you online?`);
}
function renderGallery(g, items) {
  g.innerHTML = items.map((it, i) => `<figure data-i="${i}"><img loading="lazy" src="${esc(it.thumb)}" alt="${esc(it.title)}">${it.tag ? `<span class="tag">${esc(it.tag)}</span>` : ''}<figcaption><b>${esc(it.src || '')}</b> ${esc(it.src === it.title ? '' : it.title)}</figcaption></figure>`).join('');
  g._items = items;
  g.querySelectorAll('img').forEach(img => img.addEventListener('error', () => { img.closest('figure').remove(); }, { once: true }));
}
let lbReset = null, lbTok = 0;
function srcLinks(id, url) {
  const w = SRC_WIKI[id], parts = [];
  if (w) parts.push(`<a data-wiki="${esc(w)}" role="link">Wikipedia</a>`);
  if (url && frameable(url)) parts.push(`<a data-web="${esc(url)}" role="link">Website</a>`);
  return parts.join(' · ');
}
function lbCaption(it, extra = '') {
  const desc = (it.desc || '').replace(/<[^>]*>/g, '');
  const more = it.nasaId ? `<button id="lbDetail">${tl('Details &amp; volle Auflösung', 'Details &amp; full resolution')}</button>` :
    it.srcId ? srcLinks(it.srcId, it.link) : it.link && frameable(it.link) ? `<a data-web="${esc(it.link)}" role="link">Website</a>` : '';
  $('lbCap').innerHTML = `<b>${esc(it.title || '')}</b>${it.date ? ' · ' + esc(it.date) : ''}<br>${esc(desc)}${extra}<br>
    ${tl('Quelle', 'Source')}: ${esc(it.credit || it.src || '')}${more ? ' · ' + more : ''}`;
  const b = $('lbDetail'); if (b) b.onclick = () => lbNasaDetail(it);
}
function openLightbox(it) {
  const img = $('lbImg'); lbTok++;
  if (!lbReset) lbReset = zoomable(img);
  lbReset(); img.src = it.large || it.thumb; img.alt = it.title || '';
  img.onerror = () => { if (img.src !== it.thumb) img.src = it.thumb; };
  lbCaption(it);
  $('lightbox').hidden = false;
}
async function lbNasaDetail(it) {
  const tok = lbTok, b = $('lbDetail'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span> ' + tl('Lade …', 'Loading …'); }
  try {
    const d = await nasaDetail(it.nasaId); if (tok !== lbTok) return;
    const m = d.meta, kw = (m.keywords || []).slice(0, 12).join(', ');
    const facts = [[tl('Datum', 'Date'), (m.date_created || '').slice(0, 10)], [tl('Zentrum', 'Center'), m.center], [tl('Urheber', 'Creator'), m.photographer || m.secondary_creator], [tl('Schlagworte', 'Keywords'), kw], ['NASA ID', m.nasa_id]]
      .filter(f => f[1]).map(([k, v]) => `<span class="muted">${k}:</span> ${esc(v)}`).join('<br>');
    lbCaption({ ...it, nasaId: '', title: m.title || it.title, desc: m.description || it.desc, credit: m.photographer || m.secondary_creator || it.credit },
      `<br><span class="small">${facts}</span>` + (d.full ? `<br><button id="lbFull">${tl('Volle Auflösung laden', 'Load full resolution')}</button> <span class="muted small">${tl('Bild mit zwei Fingern zoomen, Doppeltipp vergrößert.', 'Pinch to zoom, double-tap to enlarge.')}</span>` : ''));
    if (d.view) $('lbImg').src = d.view;
    $('lbCap').scrollTop = 0;
    const f = $('lbFull'); if (f) f.onclick = () => { f.disabled = true; f.innerHTML = '<span class="spin"></span> ' + tl('Lade volle Auflösung …', 'Loading full resolution …'); const im = $('lbImg'); im.onload = () => { f.textContent = tl('Volle Auflösung geladen', 'Full resolution loaded'); im.onload = null; }; im.src = d.full; };
  } catch (e) { if (b) { b.disabled = false; b.textContent = tl('Details nicht erreichbar – erneut versuchen', 'Details unavailable – try again'); } }
}
// Einbettbare Webseite in der App anzeigen
function openWeb(url, title) {
  if (!frameable(url)) return;
  const host = new URL(url).hostname;
  $('webTitle').textContent = title || host; $('webFoot').textContent = host;
  $('webLoading').hidden = false; $('web').hidden = false;
  const f = $('webFrame'); f.onload = () => { $('webLoading').hidden = true; }; f.src = url;
}
function closeWeb() { $('web').hidden = true; $('webFrame').src = 'about:blank'; }

// ---------- Suche ----------
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[’'`]/g, '').replace(/\s+/g, ' ');
let index = [];
// Volksnamen und englische Alltagsnamen, unter denen Nutzer suchen (Ziel: Sternbild, Objekt oder Stern)
const ALIAS = {
  con: { UMa: 'big dipper great bear plough plow grosser wagen', UMi: 'little dipper kleiner wagen', Ori: 'orions belt orion belt guertel des orion', Cas: 'w queen', Cyg: 'northern cross swan nordkreuz schwan' },
  dso: { M31: 'andromeda galaxy andromeda nebula', M45: 'seven sisters siebengestirn pleiades', M42: 'orion nebula', M44: 'beehive praesepe krippe', M104: 'sombrero', M51: 'whirlpool' },
  star: { Polaris: 'north star pole star polar star nordstern', Sirius: 'dog star hundsstern', Betelgeuse: 'beetlejuice' },
  body: { Mars: 'red planet roter planet', Venus: 'evening star morning star abendstern morgenstern', Moon: 'luna' },
};
function buildSearch() {
  const al = (k, id) => (ALIAS[k][id] || '');
  index = [
    ...bodies.map(p => ({ o: { kind: 'body', id: p.id }, name: p.de, extra: p.type, keys: norm(p.de + ' ' + (p.en || '') + ' ' + (p.wde || '') + ' ' + p.id + ' ' + (p.full || '') + ' ' + al('body', p.id)) })),
    ...catalog.cons.map(c => ({ o: { kind: 'con', id: c.id }, name: c.de, extra: tl('Sternbild', 'Constellation'), keys: norm(c.de + ' ' + c.la + ' ' + c.id + ' ' + (c.wde || '') + ' ' + al('con', c.id)) })),
    ...catalog.dso.map(d => ({ o: { kind: 'dso', id: d.id }, name: d.de ? `${d.de} (${d.id})` : d.id, extra: DSO_DE[d.type] || '', keys: norm(`${d.id} ${d.de} ${d.en} ${d.wde || ''} ${d.ngc} messier ${d.id.slice(1)} ${al('dso', d.id)}`) })),
    // Sterne mit Eigennamen, dazu alle mit Bayer-Buchstaben (z. B. „υ4 Eri“)
    ...catalog.stars.map((s, i) => s[4] || s[7] || /^[α-ω]/.test(s[5] || '') ? { o: { kind: 'star', idx: i }, name: s[4] || s[7] || s[5], extra: tl('Stern', 'Star') + (s[4] || s[7] ? ' ' + (s[5] || '') : ''), keys: norm(`${s[4] || ''} ${s[7] || ''} ${s[8] || ''} ${s[5]} ${al('star', s[7] || '')}`) } : null).filter(Boolean),
  ];
  const inp = $('search'), ul = $('searchResults');
  let hits = [];
  inp.addEventListener('input', () => {
    const q = norm(inp.value.trim());
    if (!q) { ul.hidden = true; return; }
    hits = index.filter(x => x.keys.includes(q)).sort((a, b) => (a.keys.startsWith(q) ? 0 : 1) - (b.keys.startsWith(q) ? 0 : 1)).slice(0, 8);
    ul.innerHTML = hits.map((h, i) => `<li data-i="${i}">${esc(h.name)}<small>${esc(h.extra)}</small></li>`).join('') || `<li class="muted">${tl('Nichts gefunden', 'No results')}</li>`;
    ul.hidden = false;
  });
  const choose = h => { if (!h) return; ul.hidden = true; inp.value = ''; inp.blur(); select(h.o, true); };
  ul.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) choose(hits[+li.dataset.i]); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') choose(hits[0]); if (e.key === 'Escape') ul.hidden = true; });
  inp.addEventListener('blur', () => setTimeout(() => (ul.hidden = true), 200));
}

// ---------- Panels ----------
function openSheet(id) {
  ['info', 'explore', 'settings', 'filter'].forEach(s => { if (s !== id) $(s).hidden = true; });
  $(id).hidden = false; syncDock();
}
function closeSheet(id) {
  $(id).hidden = true;
  if (id === 'info') { selected = null; sky.selected = null; sky.track = null; dirty = true; }
  syncDock();
}
const VIEWS = ['orrery', 'solar', 'cosmos', 'suns', 'scope'];
const anyView = () => VIEWS.some(v => !$(v).hidden);
function syncViews() {
  const open = VIEWS.filter(v => !$(v).hidden);
  document.body.classList.toggle('dock3d', open.length > 0);
  $('btnSky').classList.toggle('on', !open.length && $('scene3d').hidden);
  $('btnSolar').classList.toggle('on', open.includes('solar') || open.includes('orrery'));   // Planetenmodell gehört zum Sonnensystem
  $('btnCosmos').classList.toggle('on', open.includes('cosmos'));
  $('btnSuns').classList.toggle('on', open.includes('suns'));
  $('btnScope').classList.toggle('on', open.includes('scope'));
}
// alle Vollbild-Ansichten außer „keep“ schließen
function closeViews(keep) {
  if (keep !== 'orrery' && !$('orrery').hidden) closeOrrery();
  if (keep !== 'solar' && !$('solar').hidden) closeSolar();
  if (keep !== 'cosmos' && !$('cosmos').hidden) closeCosmos();
  if (keep !== 'suns' && !$('suns').hidden) closeSuns();
  if (keep !== 'scope' && !$('scope').hidden) closeScope();
}
// ---------- Ton und Musik ----------
// Player oben rechts (alle Ansichten, in der Reise neben dem X): Musik abspielen/anhalten, Stück zurück/vor, Titel.
// Das Hintergrundrauschen (Schiffsbrummen) ist kein Stück: es hat einen eigenen Knopf und läuft unabhängig von der Musik.
// S.music.on = Musik läuft, S.music.hum = Rauschen an, S.music.sound = Ton war an (startet mit der ersten Berührung wieder).
let music = null;
const PL_PLAY = '<svg viewBox="0 0 24 24"><path class="f" d="m7.5 5 11.5 7-11.5 7z"/></svg>';
const PL_PAUSE = '<svg viewBox="0 0 24 24"><path class="f" d="M6.5 5h3.8v14H6.5zm7.2 0h3.8v14h-3.8z"/></svg>';
const label = (el, t) => { el.title = t; el.setAttribute('aria-label', t); };
function playerTitle(st, playing) {
  if (!playing) return tl('Musik aus', 'Music off');
  if (st.kind === 'piece') return st.title;
  if (st.kind === 'rest') return tl('Ruhephase', 'Quiet phase');
  return tl('Gleich: nächstes Stück', 'Next track shortly');
}
function musicState(st) {
  const on = !!st.on, playing = on && S.music.on, hum = on && S.music.hum !== false;
  const P = $('player');
  P.classList.toggle('playing', playing); P.classList.toggle('off', !playing);
  $('plSong').textContent = playerTitle(st, playing);
  $('plNow').title = playing && st.kind === 'piece' ? st.title : '';
  $('plPlay').innerHTML = playing ? PL_PAUSE : PL_PLAY;
  label($('plPlay'), playing ? tl('Musik anhalten', 'Pause music') : tl('Musik abspielen', 'Play music'));
  $('plHum').classList.toggle('on', hum); $('plHum').setAttribute('aria-pressed', hum);
  label($('plHum'), hum ? tl('Hintergrundrauschen aus', 'Background hum off') : tl('Hintergrundrauschen an', 'Background hum on'));
  label($('plToggle'), playing && st.kind === 'piece' ? tl('Musik – ', 'Music – ') + st.title : tl('Musik', 'Music'));
  $('musToggle').textContent = playing ? tl('Musik anhalten', 'Pause music') : tl('Musik starten', 'Start music');
  $('musNext').disabled = !playing;
  for (const b of document.querySelectorAll('#musList button')) {
    const cur = playing && st.kind === 'piece' && st.id === b.dataset.id;
    b.classList.toggle('on', cur); b.setAttribute('aria-pressed', cur);
  }
  $('musNow').textContent = !on ? (S.music.sound && !music ? tl('Ton startet mit der ersten Berührung.', 'Sound starts with the first touch.') : tl('Ton aus.', 'Sound off.'))
    : !S.music.on ? tl('Musik aus, nur Hintergrundrauschen.', 'Music off, background hum only.') : st.kind === 'piece' ? tl(`Läuft: „${st.title}“`, `Playing: “${st.title}”`)
    : st.kind === 'rest' ? tl('Ruhephase bis zum nächsten Stück.', 'Quiet phase until the next piece.') : tl('Gleich folgt das nächste Stück.', 'The next piece follows shortly.');
}
function ensureMusic() {
  if (!Music.supported) { toast(tl('Dieser Browser kann keinen Ton erzeugen.', 'This browser cannot produce sound.')); return false; }
  if (!music) { music = new Music({ onState: musicState }); music.vol = S.music.vol; music.mode = S.music.mode; music.pieces = S.music.on; music.humOn = S.music.hum !== false; }
  return true;
}
function soundOn(on) {
  if (!ensureMusic()) return;
  if (on) music.start(); else music.stop();
  S.music.sound = on; save();
}
// Musik an/aus; das Rauschen bleibt, wie es ist (ist es aus, geht mit der Musik der ganze Ton aus)
function piecesOn(on) {
  if (!ensureMusic()) return;
  const wasOn = music.on;
  S.music.on = on; save();
  music.setPieces(on);
  if (on && !wasOn) { soundOn(true); if (music.state().kind !== 'piece') music.startPiece(); }
  if (!on && wasOn && !music.humOn) soundOn(false);
  if (on && !$('player').classList.contains('open') && matchMedia('(max-width: 719px)').matches) { const st = music.state(); if (st.kind === 'piece') toast(tl(`♪ „${st.title}“`, `♪ “${st.title}”`), 2500); }
}
function skipPiece(dir) {
  if (!ensureMusic()) return;
  S.music.on = true; S.music.sound = true; save();
  if (dir < 0) music.prev(); else music.next();
}
// Rauschen an/aus – nur mit diesem Knopf; die Musik bleibt dabei, wie sie ist
function humToggle() {
  if (!ensureMusic()) return;
  const hum = !(music.on && music.humOn);
  S.music.hum = hum; save();
  if (hum && !music.on) { S.music.on = false; save(); music.setPieces(false); music.setHum(true); soundOn(true); return; }
  music.setHum(hum);
  if (!hum && !S.music.on) soundOn(false);
}
// Schmale Bildschirme: der Player ist ein Notensymbol, die Bedienzeile klappt darunter auf
let plT = 0;
function playerOpen(on) {
  const P = $('player'); P.classList.toggle('open', on); $('plToggle').setAttribute('aria-expanded', on);
  clearTimeout(plT); if (on) plT = setTimeout(() => playerOpen(false), 6000);
}
function bindMusic() {
  const P = $('player'), keep = () => { if (P.classList.contains('open')) playerOpen(true); };
  $('plToggle').onclick = () => playerOpen(!P.classList.contains('open'));
  $('plPlay').onclick = () => { piecesOn(!(music && music.on && S.music.on)); keep(); };
  $('plPrev').onclick = () => { skipPiece(-1); keep(); };
  $('plNext').onclick = () => { skipPiece(1); keep(); };
  $('plHum').onclick = () => { humToggle(); keep(); };
  addEventListener('pointerdown', e => { if (P.classList.contains('open') && !P.contains(e.target)) playerOpen(false); }, true);
  $('musToggle').onclick = () => piecesOn(!(music && music.on && S.music.on));
  $('musNext').onclick = () => { if (!music || !music.on) return; music.next(); const st = music.state(); if (st.kind === 'piece') toast(tl(`♪ „${st.title}“`, `♪ “${st.title}”`), 2500); };
  const mmss = d => Math.floor(d / 60) + ':' + String(Math.round(d % 60)).padStart(2, '0');
  $('musList').innerHTML = PIECES.map(p => `<button data-id="${p.id}"><span>${p.title}</span><span class="muted">${mmss(p.dur)}</span></button>`).join('');
  $('musList').onclick = e => {
    const b = e.target.closest('button'); if (!b || !ensureMusic()) return;
    S.music.on = true; S.music.sound = true; save();
    music.play(b.dataset.id);
    toast(tl(`♪ „${PIECES.find(p => p.id === b.dataset.id).title}“`, `♪ “${PIECES.find(p => p.id === b.dataset.id).title}”`), 2500);
  };
  $('musMode').value = S.music.mode;
  $('musMode').onchange = e => { S.music.mode = e.target.value; save(); if (music) music.setMode(S.music.mode); };
  const vo = () => { $('musVolOut').textContent = Math.round(S.music.vol * 100) + ' %'; };
  $('musVol').value = S.music.vol; vo();
  $('musVol').oninput = e => { S.music.vol = +e.target.value; vo(); if (music) music.setVolume(S.music.vol); };
  $('musVol').onchange = save;
  label($('plPrev'), tl('Voriges Stück', 'Previous track')); label($('plNext'), tl('Nächstes Stück', 'Next track'));
  musicState({ on: false });
  // War der Ton an, startet er mit der ersten Bedienung (Browser erlauben Ton erst danach).
  if (S.music.sound) {
    const off = () => { removeEventListener('pointerup', go, true); removeEventListener('keydown', go, true); };
    const go = e => { off(); if (e.target.closest && e.target.closest('#player,#musToggle,#musList')) return; if (!(music && music.on)) soundOn(true); };
    addEventListener('pointerup', go, true); addEventListener('keydown', go, true);
  }
}

function syncDock() {
  $('btnExplore').classList.toggle('on', !$('explore').hidden);
  $('btnSettings').classList.toggle('on', !$('settings').hidden);
  $('btnMenu').classList.toggle('on', !$('filter').hidden); $('btnMenu').setAttribute('aria-expanded', !$('filter').hidden);
  $('btnAR').classList.toggle('on', arOn);
  $('btn3D').classList.toggle('on', !$('scene3d').hidden);
  $('btnNight').classList.toggle('on', S.night);
  $('btnTime').classList.toggle('on', !$('timebar').hidden);
}

function syncTimeInputs() {
  const t = now();
  const off = Math.round((t - Date.now()) / 60000);
  $('timeSlider').value = Math.max(-720, Math.min(720, off));
  const p = n => String(n).padStart(2, '0');
  $('dateInput').value = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}T${p(t.getHours())}:${p(t.getMinutes())}`;
}
function setTime(d) { live = false; simTime = d; recompute(); syncTimeInputs(); }

function bindUI() {
  document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) { if (c.dataset.close === 'wiki') return closeWiki(); if (c.dataset.close === 'web') return closeWeb(); if (c.dataset.close === 'orrery') return closeOrrery(); if (c.dataset.close === 'solar') return closeSolar(); if (c.dataset.close === 'cosmos') return closeCosmos(); if (c.dataset.close === 'suns') return closeSuns(); closeSheet(c.dataset.close); if (c.dataset.close === 'scope') closeScope(); } });
  $('btnLoc').onclick = () => locate(false);
  $('btnTime').onclick = () => { $('timebar').hidden = !$('timebar').hidden; syncTimeInputs(); syncDock(); };
  document.querySelectorAll('#timebar [data-step]').forEach(b => b.onclick = () => setTime(new Date(now().getTime() + +b.dataset.step * 1000)));
  $('timeSlider').oninput = e => setTime(new Date(Date.now() + +e.target.value * 60000));
  $('dateInput').onchange = e => { const d = new Date(e.target.value); if (!isNaN(d)) setTime(d); };
  $('btnNow').onclick = () => { live = true; playing = false; $('btnPlay').textContent = tl('▶ Zeitraffer', '▶ Time-lapse'); recompute(); syncTimeInputs(); };
  $('btnPlay').onclick = () => { if (live) { simTime = new Date(); live = false; } playing = !playing; $('btnPlay').textContent = playing ? '❚❚ Pause' : tl('▶ Zeitraffer', '▶ Time-lapse'); };

  $('btnNight').onclick = () => { S.night = !S.night; document.body.classList.toggle('night', S.night); save(); syncDock(); };
  $('btnClean').onclick = () => toggleClean();
  $('infoMore').onclick = () => setInfoExpanded($('info').classList.contains('peek'));
  $('info').querySelector('.grab').onclick = () => setInfoExpanded(true);
  if (document.fonts) document.fonts.ready.then(() => { dirty = true; });
  $('btnMenu').onclick = () => { $('filter').hidden = !$('filter').hidden; syncDock(); };
  $('sky').addEventListener('pointerdown', () => { if (!$('filter').hidden) { $('filter').hidden = true; syncDock(); } }, true);
  buildFilter();
  $('btnSettings').onclick = () => $('settings').hidden ? openSheet('settings') : closeSheet('settings');
  $('btnExplore').onclick = () => { if ($('explore').hidden) { openSheet('explore'); showTab(curTab); } else closeSheet('explore'); };
  // Ansichten wechseln, ohne sie erst zu schließen: die Leiste bleibt überall sichtbar
  $('btnSky').onclick = () => { closeViews(); if (!$('scene3d').hidden) close3D(); };
  $('btnAR').onclick = () => { if (anyView()) { closeViews(); if (!arOn) toggleAR(); } else toggleAR(); };
  $('btn3D').onclick = () => { if (anyView()) { closeViews(); if ($('scene3d').hidden) open3D(); } else $('scene3d').hidden ? open3D() : close3D(); };
  { const mo = new MutationObserver(syncViews); for (const v of [...VIEWS, 'scene3d']) mo.observe($(v), { attributes: true, attributeFilter: ['hidden'] }); syncViews(); }
  $('btnScene2D').onclick = close3D;
  $('btnScope').onclick = () => $('scope').hidden ? openScope(selected) : closeScope();
  $('btnInfoScope').onclick = () => openScope(selected);
  $('btnInfo3D').onclick = () => selected && openOrrery(selected.ref.id);
  $('btnWiki').onclick = () => selected && openWiki(wikiLink(selected), true, selected.label);
  $('wikiBack').onclick = () => { wikiHist.pop(); const q = wikiHist.pop(); if (q) openWiki(q, false); };
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-wiki]'); if (w) { e.preventDefault(); openWiki(w.dataset.wiki, !w.closest('#wikiBody')); return; }
    const x = e.target.closest('[data-web]'); if (x) { e.preventDefault(); openWeb(x.dataset.web, x.dataset.title || ''); }
  });
  bindOrrery(); bindSolar(); bindCosmos(); bindSuns(); bindMusic();
  $('btnSaver').onclick = () => startSaver();
// Reise-Modul im Leerlauf vorab laden: der erste Druck auf den Knopf reagiert dann sofort
(window.requestIdleCallback || (f => setTimeout(f, 4000)))(() => import('./saver.js').catch(() => {}), { timeout: 8000 });
  $('btnCosmos').onclick = () => $('cosmos').hidden ? openCosmos() : closeCosmos();
  $('btnSuns').onclick = () => $('suns').hidden ? openSuns() : closeSuns();
  $('btnSolar').onclick = () => $('solar').hidden ? openSolar(selected && selected.ref.kind === 'body' ? selected.ref.id : null) : closeSolar();
  $('freezeChip').onclick = () => { setHold(false); setFrozen(false); };
  $('btnHold').onclick = () => setHold(!hold);
  $('zIn').onclick = () => setFov(sky.view.fov / 1.6);
  $('zOut').onclick = () => setFov(sky.view.fov * 1.6);
  $('scStrip').addEventListener('click', e => { const f = e.target.closest('figure[data-i]'); if (f) openLightbox($('scStrip')._items[+f.dataset.i]); });
  $('btnCenter').onclick = () => { if (selected) { if (arOn) toast(tl('Im AR-Modus folgt die Karte dem Gerät – der gelbe Pfeil zeigt zum Objekt.', 'In AR mode the map follows the device – the yellow arrow points to the object.')); else select(selected.ref, true); } };

  for (const g of [$('gallery'), $('archiveResults'), $('tab-mars'), $('tab-earth')]) {
    g.addEventListener('click', e => { const f = e.target.closest('figure[data-i]'); const host = e.target.closest('.gallery'); if (f && host) openLightbox(host._items[+f.dataset.i]); });
  }
  $('lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') $('lightbox').hidden = true; });

  // Entdecken
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
  $('archiveForm').onsubmit = async e => {
    e.preventDefault(); const q = $('archiveQ').value.trim(); if (!q) return;
    const g = $('archiveResults'); g.innerHTML = `<div class="loading">${tl('Suche …', 'Searching …')}</div>`;
    try { const r = await nasaSearch(q); r.forEach(x => (x.src = 'NASA')); renderGallery(g, r); if (!r.length) g.innerHTML = `<p class="muted">${tl('Keine Treffer.', 'No results.')}</p>`; }
    catch (err) { g.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
  };
}

// ---------- Bildschirmschoner „Reise“ (js/saver.js) ----------
let saver = null, saverPrev = null, saverSky = null, saverBodies = null, saverBodiesT = 0;
// Himmel am Standort zu einer eigenen Zeit zeichnen, ohne Zeitreise und Auswahl zu verändern
function drawSaverSky() {
  const st = saverSky, f = new Frame(st.time, S.lat, S.lon);
  if (!saverBodies || Math.abs(st.time - saverBodiesT) > 120000) { saverBodies = f.bodies(); saverBodiesT = st.time.getTime(); }
  sky.basis = null; Object.assign(sky.view, st.view);
  sky.draw(f, saverBodies, { ...S.opts, names: false, dso: false, grid: false, equator: false, planetImgs: null, track: false, filter: S.filter,
    magLimit: Math.max(S.magLimit, 5.8), moonFraction: moonInfo(st.time).fraction, scopeAlpha: 0, reticle: 0 });
  gapColor(saverBodies[0].alt);
}
async function startSaver() {
  if (saver && saver.active) return;
  const { Saver } = await import('./saver.js');
  // Zustand merken, um nach der Reise dorthin zurückzukehren
  const v = VIEWS.find(x => !$(x).hidden);
  saverPrev = { view: v, orId: v === 'orrery' && orSys ? orSys.id : null, skyView: { ...sky.view }, clean: document.body.classList.contains('clean') };
  ['info', 'explore', 'settings', 'filter', 'wiki', 'web', 'lightbox'].forEach(id => { if ($(id)) $(id).hidden = true; });
  $('timebar').hidden = true; syncDock();
  if (arOn) await toggleAR();
  if (!$('scene3d').hidden) close3D();
  if (!saver) saver = new Saver({
    cosmos: async () => { if ($('cosmos').hidden) await openCosmos(); return $('cosmos').hidden ? null : cosmos; },
    solar: async () => { if ($('solar').hidden) await openSolar(); return $('solar').hidden ? null : solar; },
    orrery: async id => {
      await openOrrery(id); if ($('orrery').hidden || !orrery || !orSys) return null;
      const sys = orSys;
      return { view: orrery, sys, prep: d => { prepSystem(sys, d); orrery.show(sys, true); } };
    },
    sky: st => { if (st) { closeViews(); saverBodies = null; } saverSky = st; dirty = true; },
    blank: () => closeViews(),
    done: endSaver,
    stream: STREAM, now, loc: () => ({ lat: S.lat, lon: S.lon }),
    bodyName: id => (p3d && p3d.BODIES[id] ? p3d.BODIES[id].de : id),
    distUnit: x => cosMod.distUnit(x), lyText: x => cosMod.lyText(x),
    // Himmel der Reise: liegt eine Richtung (ENU) im Bild?
    skyProj: v => { const p = sky.b && sky.proj(v); return !!p && p[2] > -0.2 && sky.onScreen(p, -70); }, catalog: () => catalog,
    // … und wo auf dem Bildschirm (CSS-Pixel)?
    skyXY: v => { const p = sky.b && sky.proj(v); if (!p || p[2] <= -0.2 || !sky.onScreen(p, -70)) return null; const r = $('sky').getBoundingClientRect(); return [r.left + p[0], r.top + p[1]]; },
  });
  saver.start();
  // derselbe Player wie in allen Ansichten, in der Reise neben dem X (blendet sich mit der Bedienung ein und aus)
  playerOpen(false); $('saver').querySelector('.svCtl').prepend($('player'));
}
function endSaver() {
  document.body.insertBefore($('player'), $('top'));
  saverSky = null; const p = saverPrev || {}; saverPrev = null;
  if (p.skyView) Object.assign(sky.view, p.skyView);
  closeViews(); dirty = true; recompute();
  if (p.view === 'solar') openSolar();
  else if (p.view === 'cosmos') openCosmos();
  else if (p.view === 'suns') openSuns();
  else if (p.view === 'orrery' && p.orId) openOrrery(p.orId);
}

// ---------- Aufgeräumte Ansicht & kompakte Infokarte ----------
function toggleClean(on = !document.body.classList.contains('clean')) {
  document.body.classList.toggle('clean', on); $('btnClean').classList.toggle('on', on);
  if (on) { $('filter').hidden = true; syncDock(); }
}
function setInfoExpanded(on) {
  $('info').classList.toggle('peek', !on); $('infoMore').textContent = on ? tl('Weniger ▴', 'Less ▴') : tl('Mehr ▾', 'More ▾');
  $('infoMore').setAttribute('aria-expanded', on); if (!on) $('info').scrollTop = 0;
}

// iOS-Web-App mit transparenter Statusleiste: WebKit meldet den Viewport teils um die
// Statusleistenhöhe zu kurz (WebKit-Bugs 313800/237961). Den Streifen darunter in passender Farbe füllen.
let gapPx = 0, gapCol = '';
function fixIosGap() {
  let gap = 0;
  if (/iPhone|iPod/.test(navigator.userAgent) && standalone() && innerHeight > innerWidth) {
    gap = Math.round(Math.max(screen.width, screen.height) - innerHeight);
    if (gap < 8 || gap > 120) gap = 0;
  }
  gapPx = gap; gapCol = '';
  document.documentElement.style.setProperty('--gap-b', gap + 'px');
  document.documentElement.classList.toggle('iosgap', gap > 0);
}
function gapColor(sunAlt) {
  if (!gapPx) return;
  const info = $('info'), open = !info.hidden && innerWidth <= 700;
  const col = open || !$('timebar').hidden ? '#040d13' : sunAlt < -6 ? '#030b0f' : '#112730';
  if (col !== gapCol) { gapCol = col; document.documentElement.style.background = document.body.style.background = col; }
}

// Bedienelemente über der Karte: dort keine Beschriftungen platzieren
let uiCache = null, uiCacheT = 0;
function uiObstacles() {
  const t = performance.now(); if (uiCache && t - uiCacheT < 500) return uiCache;
  const c = $('sky').getBoundingClientRect();
  uiCache = ['top', 'hud', 'dock', 'zoomBtns', 'scopeStatus', 'freezeChip', 'scopeCard', 'info', 'timebar']
    .map(id => $(id)).filter(el => el && !el.hidden && el.getClientRects().length)
    .map(el => el.getBoundingClientRect()).filter(r => r.width && r.height)
    .map(r => [r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top]);
  uiCacheT = t; return uiCache;
}

// ---------- Wikipedia-Leser ----------
let wikiHist = [], wikiTok = 0;
function standalone() { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; }
async function openWiki(q, fresh, label) {
  if (fresh) wikiHist = [];
  const tok = ++wikiTok, body = $('wikiBody');
  $('wiki').hidden = false; $('wikiTitle').textContent = (EN && fresh && label) || q.replace(/^en:/, '');
  body.innerHTML = `<p class="muted"><span class="spin"></span> ${tl('Lade Wikipedia …', 'Loading Wikipedia …')}</p>`; $('wikiFoot').textContent = '';
  try {
    const { fetchArticle } = await import('./wiki.js');
    const a = await fetchArticle(q, fresh);
    if (tok !== wikiTok) return;
    const other = a.lang !== LANG, key = (other ? a.lang + ':' : '') + a.title;
    if (wikiHist[wikiHist.length - 1] !== key) wikiHist.push(key);
    $('wikiBack').hidden = wikiHist.length < 2;
    $('wikiTitle').textContent = a.title;
    body.innerHTML = ''; body.appendChild(a.node); body.scrollTop = 0;
    const url = wikiUrl(a.title, other ? a.lang + '.wikipedia.org' : undefined);
    $('wikiFoot').innerHTML = (a.general && fresh ? tl(`Zu „${esc(label || q)}“ gibt es keinen eigenen Wikipedia-Artikel, deshalb der allgemeine. `, `There is no Wikipedia article of its own on “${esc(label || q)}”, so here is the general one. `) : '') + (other ? tl(`Nur die englische Wikipedia hat einen eigenen Artikel. Text von dort, Artikel „${esc(a.title)}“, Lizenz CC BY-SA 4.0 · `, '') : tl(`Text aus der Wikipedia, Artikel „${esc(a.title)}“, Lizenz CC BY-SA 4.0 · `, `Text from Wikipedia, article “${esc(a.title)}”, license CC BY-SA 4.0 · `)) +
      (standalone() ? `<span class="mono">${esc(url.replace('https://', ''))}</span>` : `<a href="${esc(url)}" target="_blank" rel="noopener">Original</a>`);
  } catch (e) {
    if (tok !== wikiTok) return;
    body.innerHTML = tl(`<p>Wikipedia ist gerade nicht erreichbar${navigator.onLine === false ? ' (offline)' : ''}. Bitte später noch einmal versuchen.</p>`, `<p>Wikipedia is currently unreachable${navigator.onLine === false ? ' (offline)' : ''}. Please try again later.</p>`);
  }
}
function closeWiki() { $('wiki').hidden = true; wikiTok++; wikiHist = []; }

// ---------- 3D-Modell (Planet + Monde) ----------
const MODEL_IDS = new Set(['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Moon', 'minor:1']);
const hasModel = id => MODEL_IDS.has(id);
let p3d = null, p3dLoading = null, orrery = null, orSys = null, orOffset = 0, skyPR = null;
function ensure3D() {
  if (p3d) return Promise.resolve(p3d);
  if (!p3dLoading) p3dLoading = import('./planet3d.js').then(async m => { await m.loadMoons(); p3d = m; dirty = true; return m; });
  return p3dLoading;
}
function prepSystem(sys, date) {
  const b = bodies.find(x => x.id === sys.id);
  if (b && b.minor) sys.minorState = { ra: b.ra, dec: b.dec, dist: b.dist, h: b.h };
  return sys.update(date, frame.obs);
}
function applyOrOpts() {
  const o = S.or;
  orSys.showOrbits = o.orbits; orSys.setBoost(o.boost ? 5 : 1); orSys.showSats = o.sats !== false;
  $('orSatRow').hidden = orSys.id !== 'Earth';
  $('orLabels').hidden = !o.labels;
  document.querySelectorAll('#orMenu [data-oo]').forEach(x => { x.checked = !!o[x.dataset.oo]; });
}
async function openOrrery(id, moonName) {
  closeViews('orrery');
  let m;
  try { m = await ensure3D(); } catch (e) { toast(tl('3D-Modell konnte nicht geladen werden.', 'Could not load the 3D model.')); return; }
  $('orrery').hidden = false; $('orMenu').hidden = true;
  if (!orrery) { orrery = new m.Orrery($('orHost'), $('orLabels')); orrery.onPick = name => pickMoon(name); orrery.onEmptyDouble = () => pickMoon(null); }
  orSys = new m.SystemScene(id); orOffset = 0; $('orTime').value = 0;
  if (id === 'Earth') await attachSats(orSys);
  applyOrOpts();
  prepSystem(orSys, now()); renderOrInfo(); orrery.resize(); orrery.show(orSys);
  // Start in der Nahansicht: der Planet groß im Bild (aus Erdsicht wäre er nur ein Punkt auf einer Linie)
  document.querySelectorAll('#orTools [data-ov]').forEach(x => x.classList.toggle('on', x.dataset.ov === 'planet'));
  if (!moonName) orrery.view('planet');
  if (moonName) setTimeout(() => pickMoon(moonName), 350);
}
function closeOrrery() { $('orrery').hidden = true; if (orrery) orrery.stop(); clearInterval(satTimer); satTimer = 0; }
// Satelliten um die Erde (js/sats.js): Bahnelemente laden, die Szene rechnet ihre Lage Bild für Bild zur eingestellten Zeit
let satMod = null, satTimer = 0;
const D2R = Math.PI / 180;
async function attachSats(sys) {
  try {
    satMod = satMod || await import('./sats.js');
    const list = await satMod.loadSats(() => { if (orSys && orSys.id === 'Earth' && !$('orrery').hidden) orUpdate(false); });
    sys.setSats(list); sys.clock = () => new Date(now().getTime() + orOffset * 3600000);
    clearInterval(satTimer); satTimer = setInterval(satTick, 1000);
  } catch (e) { console.warn('Satelliten nicht geladen', e); }
}
// Werte des gewählten Satelliten (Höhe, Tempo, Ort) jede Sekunde auffrischen, ohne das Infoblatt neu aufzubauen
function satTick() {
  if ($('orrery').hidden || !orSys || !orSys.satList) return;
  const f = orSys.focus && orSys.satList.find(m => m.name === orSys.focus), el = $('satLive');
  if (f && el) el.innerHTML = satLiveHtml(f);
  document.querySelectorAll('#orInfo .mchip[data-moon^="sat:"] i').forEach(i => { const m = orSys.satList.find(x => x.name === i.parentElement.dataset.moon); if (m) i.textContent = satAlt(m); });
}
const satAlt = m => Math.round(satMod.geodetic(m.st.ecef).h).toLocaleString(LOC) + ' km';
function satLiveHtml(f) {
  const g = satMod.geodetic(f.st.ecef), la = g.lat / D2R, lo = g.lon / D2R;
  const sun = orSys.sunDir, pw = f.p, s = sun[0] * pw.x + sun[1] * pw.y + sun[2] * pw.z, perp = Math.sqrt(Math.max(0, pw.lengthSq() - s * s));
  const lit = s > 0 || perp > 1;   // im Erdschatten (Zylindernäherung)?
  return `${tl('Höhe', 'Altitude')} <b>${Math.round(g.h).toLocaleString(LOC)} km</b> · ${tl('Tempo', 'Speed')} <b>${fmtNum(f.st.speed, 2)} km/s</b> · ` +
    `${tl('über', 'above')} <b>${fmtNum(Math.abs(la), 1)}°${Math.abs(la) < 0.05 ? '' : la >= 0 ? ' N' : ' S'}, ${fmtNum(Math.abs(lo), 1)}° ${lo >= 0 ? tl('O', 'E') : 'W'}</b> · ${lit ? tl('in der Sonne', 'in sunlight') : tl('im Erdschatten', 'in Earth’s shadow')}`;
}
function orUpdate(reframe) {
  const d = new Date(now().getTime() + orOffset * 3600000);
  prepSystem(orSys, d); orrery.show(orSys, !reframe); renderOrInfo();
  if (reframe) { const v = document.querySelector('#orTools [data-ov].on'); orrery.view(v ? v.dataset.ov : 'earth'); }
}
// Tippen auf einen Mond: hinfliegen und folgen; nochmals tippen, Planet oder Doppeltippen ins Leere: zurück
function pickMoon(name) {
  if (!name || orSys.focus === name) { orSys.focus = null; orUpdate(false); orrery.focusPlanet(); }
  else { orSys.focus = name; orUpdate(false); orrery.focusMoon(name); }
}
const fmtWhen = d => {
  const n = now(), t = new Date(n); t.setDate(t.getDate() + 1);
  const day = d.toDateString() === n.toDateString() ? '' : d.toDateString() === t.toDateString() ? tl('morgen ', 'tomorrow ') : d.toLocaleDateString(LOC, { weekday: 'short' }) + ' ';
  return day + fmtTime(d);
};
// Wann ist ein Objekt beobachtbar? (mind. 10° hoch, Sonne mind. 6° unter dem Horizont)
function observeText(o) {
  if (o.id === 'Sun' || o.kind === 'con') return null;
  try {
    const w = observeWindow(o, now(), S.lat, S.lon);
    if (w.none) return w.reason === 'day' ? tl('nein – in den nächsten 24 h nur am Taghimmel', 'no – only in the daytime sky for the next 24 h') : tl('nein – in den nächsten 24 h nachts zu tief', 'no – too low at night for the next 24 h');
    return tl(`${w.now ? 'jetzt' : fmtWhen(w.start)} bis ${w.end ? fmtWhen(w.end) : 'über 24 h hinaus'} · am besten ${fmtWhen(w.maxAt)} (${Math.round(w.maxAlt)}° ${dirName(w.maxAz)})`,
      `${w.now ? 'now' : fmtWhen(w.start)} to ${w.end ? fmtWhen(w.end) : 'beyond 24 h'} · best ${fmtWhen(w.maxAt)} (${Math.round(w.maxAlt)}° ${dirName(w.maxAz)})`);
  } catch (e) { return null; }
}
function riseText(o) {
  try {
    const rs = riseSet(o, now(), S.lat, S.lon);
    if (!rs.rise && !rs.set) return rs.transitAlt > 0 ? tl('zirkumpolar – geht nie unter', 'circumpolar – never sets') : tl('geht heute nicht auf', 'does not rise today');
    return `${tl('Aufgang', 'Rise')} ${rs.rise ? fmtWhen(rs.rise) : '–'} · ${tl('Höchststand', 'Transit')} ${rs.transit ? fmtWhen(rs.transit) + ' (' + Math.round(rs.transitAlt) + '°)' : '–'} · ${tl('Untergang', 'Set')} ${rs.set ? fmtWhen(rs.set) : '–'}`;
  } catch (e) { return ''; }
}
function renderOrInfo() {
  const s = orSys, def = p3d.BODIES[s.id], d = new Date(now().getTime() + orOffset * 3600000);
  const b = bodies.find(x => x.id === s.id);
  const nM = s.moonList.filter(m => !m.sat).length, nS = s.moonList.length - nM;
  $('orTitle').textContent = `${def.de} · ${nS ? nS + tl(' Satelliten', ' satellites') : nM ? nM + (nM === 1 ? tl(' Mond', ' moon') : tl(' Monde', ' moons')) : tl('ohne Monde', 'no moons')} · ${fmtDate(d)}`;
  $('orTimeLbl').textContent = orOffset ? (orOffset > 0 ? '+' : '−') + fmtNum(Math.abs(orOffset), 2) + ' h' : tl('jetzt', 'now');
  const g = s.gdir;
  const st = m => {
    const along = g ? (m.v[0] * g[0] + m.v[1] * g[1] + m.v[2] * g[2]) / def.r : -1;
    const sep = Math.sqrt(Math.max(0, m.distR ** 2 - along ** 2));
    return sep < 1 ? (along < 0 ? tl('vor der Scheibe', 'in front of the disk') : tl('verdeckt', 'occulted')) : (along < 0 ? tl('davor', 'in front') : tl('dahinter', 'behind'));
  };
  const moons = s.moonList.slice().sort((a, b2) => a.distR - b2.distR);
  const chips = moons.map(m => m.sat ? `<button class="mchip${s.focus === m.name ? ' on' : ''}" data-moon="${esc(m.name)}"><b>${esc(m.label)}</b> <i>${satAlt(m)}</i></button>` : `<button class="mchip${s.focus === m.name ? ' on' : ''}" data-moon="${esc(m.name)}"><b>${esc(moonName(m.name))}</b> ${fmtNum(m.distR, 1)} R · ${st(m)}${m.approx ? ' ≈' : ''}</button>`).join('');
  const f = s.focus && moons.find(m => m.name === s.focus);
  const focusHtml = f && f.sat ? satFocusHtml(f) : f ? `<div class="orFocus"><h4>${esc(moonName(f.name))}</h4><p class="cosBody">${esc(MOON_TEXT[f.name] || '')}</p>
      <p class="muted small">${tl('Durchmesser', 'Diameter')} ${Math.round(f.r * 2).toLocaleString(LOC)} km · ${tl('Umlauf', 'Orbit')} ${f.period < 2 ? fmtNum(f.period * 24, 1) + ' h' : fmtNum(f.period, 2) + tl(' Tage', ' days')} · ${tl('Abstand', 'Distance')} ${Math.round(f.distR * def.r).toLocaleString(LOC)} km · ${st(f)}
      · <a data-wiki="${esc(moonWiki(f.name))}" role="link">Wikipedia</a></p><p class="muted small">${esc(moonSurface(f.name))}</p></div>` : '';
  const obsT = b ? observeText(b) : null, riseT = b ? riseText(b) : '';
  const anyApprox = s.moonList.some(m => m.approx), open = !!S.or.infoOpen;
  $('orInfo').classList.toggle('open', open);
  $('orInfo').innerHTML =
    `<div class="orHead" data-ci role="button" aria-expanded="${open}"><div class="orObs"><span class="k">${tl('Beobachtbar', 'Observable')}</span> <b>${esc(obsT || '–')}</b></div><b class="cosMore">${open ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    (chips ? `<div class="orMoons">${chips}</div>` : '') + focusHtml +
    `<div class="cosBody"><p class="orObs muted">${esc(riseT)}</p><p class="orText">${esc(BODY_TEXT[s.id] || '')} <a data-wiki="${esc(wikiLink({ kind: 'body', id: s.id, label: def.de }))}" role="link">Wikipedia</a></p>` +
    `<p class="muted small">${tl('Beobachtbar heißt: mindestens 10° über dem Horizont, Sonne mindestens 6° darunter. Oberfläche', 'Observable means: at least 10° above the horizon, Sun at least 6° below it. Surface')}: ${esc(tl(def.map, def.mapEn || def.map))}${def.tex ? tl(' (NASA, über CDS Straßburg)', ' (NASA, via CDS Strasbourg)') : ''}${def.map2 ? tl(def.map2[0], def.map2[1]) : ''}. ` +
    (s.moonList.length ? (s.id === 'Jupiter' ? tl('Io, Europa, Ganymed, Kallisto nach L1.2-Theorie; übrige Monde', 'Io, Europa, Ganymede, Callisto from L1.2 theory; other moons') : tl('Monde', 'Moons')) +
      tl(' aus JPL-Horizons-Bahndaten (Abweichung unter 0,3 % des Bahnradius', ' from JPL Horizons orbit data (error below 0.3 % of the orbit radius') + (anyApprox ? tl(', außerhalb 2026–2028 nur genähert', ', only approximate outside 2026–2028') : '') + tl('). Kleinstmonde nicht dargestellt. ', '). Smallest moons not shown. ') : '') +
    tl(`„Von der Erde“: Blickrichtung wie von der Erde, Pol des Planeten oben; Licht und Schatten nach dem Sonnenstand. Wischen dreht um die Achse, zwei Finger zoomen, Tippen auf einen Mond fliegt hin, Doppeltippen ins Leere zurück.`, `“From Earth”: viewing direction as seen from Earth, planet’s pole up; light and shadow from the Sun’s position. Swipe to rotate around the axis, pinch to zoom, tap a moon to fly there, double-tap empty space to return.`) + `</p></div>`;
}
// Infoblock eines Satelliten in der Erdansicht
// Herkunft der Lage (Alter der Bahnelemente zur gezeigten Zeit t) und Modell
function satSrc(s, t) {
  const age = (t - s.epoch.getTime()) / 864e5, ad = Math.round(Math.abs(age));
  const ageT = Math.abs(age) < 1 ? tl('weniger als einem Tag', 'less than a day') : ad === 1 ? tl('einem Tag', 'one day') : ad.toLocaleString(LOC) + tl(' Tagen', ' days');
  const src = s.src === 'live' ? tl('frisch von CelesTrak', 'fresh from CelesTrak') : tl('Vorrat der App', 'bundled with the app');
  return tl(`Lage aus Bahnelementen (CelesTrak, Daten der US Space Force; ${src}, Epoche ${age < 0 ? 'in' : 'vor'} ${ageT}) nach dem Bahnmodell SGP4; Abweichung meist unter wenigen Kilometern, mit dem Alter der Elemente wachsend. 3D-Modell selbst gebaut aus veröffentlichten Maßen, Kleinteile angenähert; Solarflügel zur Sonne gedreht.`,
    `Position from orbital elements (CelesTrak, US Space Force data; ${src}, epoch ${age < 0 ? 'in ' + ageT : ageT + ' ago'}) with the SGP4 orbit model; error usually below a few kilometers, growing with the age of the elements. 3D model built by us from published dimensions, small parts approximated; solar arrays turned toward the Sun.`);
}
const satRange = r => r.ecco > 0.01 ? `${Math.round(Math.max(0, r.altp * 6378.135)).toLocaleString(LOC)}–${Math.round(r.alta * 6378.135).toLocaleString(LOC)} km` : '';
const satPer = s => { const P = satMod.satPeriodMin(s); return P < 600 ? fmtNum(P, 1) + ' min' : fmtNum(P / 60, 1) + ' h'; };
function renderSolSat(o) {
  const s = o.sat, st = o.st, facts = [], open = !!S.sol.infoOpen;
  if (st) {
    const g = satMod.geodetic(st.ecef), la = g.lat / D2R, lo = g.lon / D2R;
    facts.push([tl('Höhe', 'Altitude'), Math.round(g.h).toLocaleString(LOC) + ' km'], [tl('Tempo', 'Speed'), fmtNum(st.speed, 2) + ' km/s'],
      [tl('Über', 'Above'), `${fmtNum(Math.abs(la), 1)}°${Math.abs(la) < 0.05 ? '' : la >= 0 ? ' N' : ' S'}, ${fmtNum(Math.abs(lo), 1)}° ${lo >= 0 ? tl('O', 'E') : 'W'}`],
      [tl('Licht', 'Light'), o.lit ? tl('in der Sonne', 'in sunlight') : tl('im Erdschatten', 'in Earth’s shadow')]);
  } else facts.push(['Status', tl('keine Bahndaten für diese Zeit', 'no orbital data for this time')]);
  facts.push([tl('Umlauf', 'Orbit'), satPer(s)], [tl('Bahnneigung', 'Inclination'), fmtNum(s.rec.inclo / D2R, 1) + '°']);
  if (satRange(s.rec)) facts.push([tl('Bahnhöhe', 'Orbit altitude'), satRange(s.rec)]);
  $('solInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${open}"><h4>${esc(o.name)}</h4><span>${esc(solType(o))}</span><b class="cosMore" data-sa="model" title="${tl('Im Modell der Erde', 'In the Earth model')}">${tl('Modell', 'Model')}</b><b class="cosMore">${open ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody"><p class="orText">${esc(satMod.satText(s))} <a data-wiki="${esc(satMod.satWiki(s))}" role="link">Wikipedia</a></p>` +
    `<p class="muted small">${esc(satSrc(s, solDate().getTime()))} ${tl('Wischen dreht, zwei Finger zoomen, Tippen fokussiert, Doppeltippen ins Leere zeigt die Übersicht.', 'Swipe to rotate, pinch to zoom, tap to focus, double-tap empty space for the overview.')}</p></div>`;
  $('solInfo').dataset.id = o.id; $('solInfo').classList.toggle('open', open);
}
function satFocusHtml(f) {
  const s = f.sat, r = s.rec;
  return `<div class="orFocus"><h4>${esc(f.label)} <span class="muted small">${esc(satMod.satType(s))}</span></h4><p class="cosBody">${esc(satMod.satText(s))}</p>
    <p class="small" id="satLive">${satLiveHtml(f)}</p>
    <p class="muted small">${tl('Umlauf', 'Orbit')} ${satPer(s)} · ${tl('Bahnneigung', 'Inclination')} ${fmtNum(r.inclo / D2R, 1)}°${satRange(r) ? ` · ${tl('Bahnhöhe', 'Orbit altitude')} ${satRange(r)}` : ''} · <a data-wiki="${esc(satMod.satWiki(s))}" role="link">Wikipedia</a></p>
    <p class="muted small">${esc(satSrc(s, now().getTime() + orOffset * 3600000))}</p></div>`;
}
// Herkunft der Oberfläche eines Mondes in der 3D-Ansicht
function moonSurface(n) {
  const T = p3d ? p3d.MOON_TEX : {}, F = p3d ? p3d.MOON_FILL : {}, Sh = p3d ? p3d.SHAPES : {};
  if (n === 'Titan') return tl('Oberfläche: Dunsthülle im sichtbaren Licht, darunter schwach die Cassini-Karte (ISS 938 nm; NASA, über CDS Straßburg).', 'Surface: haze layer in visible light, faintly the Cassini map beneath (ISS 938 nm; NASA, via CDS Strasbourg).');
  if (T[n]) return tl('Oberfläche: Missionskarte (NASA, über CDS Straßburg)', 'Surface: mission map (NASA, via CDS Strasbourg)') + (F[n] ? tl(`; nie fotografierte Gebiete (${Math.round(F[n] * 100)} %) sind ergänzt.`, `; never-photographed areas (${Math.round(F[n] * 100)} %) are filled in.`) : '.');
  if (Sh[n]) return tl('Form und Oberfläche nachgebildet: Ellipsoid mit gemessenen Achsen, Krater und Farbe nach Messungen (', 'Shape and surface modeled: ellipsoid with measured axes, craters and color from measurements (') + Sh[n].src + ').';
  return tl('Oberfläche nicht kartiert: einfarbige Kugel.', 'Surface not mapped: plain sphere.');
}
function bindOrrery() {
  $('orTools').onclick = e => {
    const b = e.target.closest('[data-ov]');
    if (b) { document.querySelectorAll('#orTools [data-ov]').forEach(x => x.classList.toggle('on', x === b)); orrery.view(b.dataset.ov); }
  };
  $('orMenuBtn').onclick = e => { e.stopPropagation(); $('orMenu').hidden = !$('orMenu').hidden; };
  $('orHost').addEventListener('pointerdown', () => { $('orMenu').hidden = true; });
  $('orMenu').onchange = e => {
    const k = e.target.dataset.oo; if (!k) return;
    S.or = { ...S.or, [k]: e.target.checked }; save(); applyOrOpts(); orUpdate(k !== 'labels');
  };
  menuKit($('orMenu'), { title: tl('Anzeige', 'Display'), btn: $('orMenuBtn'), commit: () => {
    const o = {}; $('orMenu').querySelectorAll('.tg[data-oo]:not([data-solo])').forEach(x => { if (!x.closest('.frow').hidden) o[x.dataset.oo] = x.checked; });
    S.or = { ...S.or, ...o }; save(); if (orSys) { applyOrOpts(); orUpdate(true); } } });
  $('orInfo').onclick = e => {
    const c = e.target.closest('[data-moon]'); if (c) return pickMoon(c.dataset.moon);
    if (e.target.closest('[data-ci]')) { S.or = { ...S.or, infoOpen: !S.or.infoOpen }; save(); renderOrInfo(); $('orInfo').scrollTop = 0; }
  };
  $('orTime').oninput = () => { orOffset = +$('orTime').value; orUpdate(false); };
  document.querySelectorAll('[data-ot]').forEach(b => b.onclick = () => { orOffset = Math.max(-72, Math.min(72, orOffset + +b.dataset.ot)); $('orTime').value = orOffset; orUpdate(false); });
}
// ---------- Sonnensystem ----------
let solMod = null, solar = null, solOffset = 0, solPlay = false, solLastT = 0, solInfoT = 0, solHudT = 0;
const SOL_CHIPS = EN ? [['overview', 'Overview'], ['Sun', 'Sun'], ['Mercury', 'Mercury'], ['Venus', 'Venus'], ['Earth', 'Earth'], ['Moon', 'Moon'], ['sat:25544', 'ISS'], ['Mars', 'Mars'], ['Jupiter', 'Jupiter'], ['Saturn', 'Saturn'], ['Uranus', 'Uranus'], ['Neptune', 'Neptune'], ['Pluto', 'Pluto']]
  : [['overview', 'Übersicht'], ['Sun', 'Sonne'], ['Mercury', 'Merkur'], ['Venus', 'Venus'], ['Earth', 'Erde'], ['Moon', 'Mond'], ['sat:25544', 'ISS'], ['Mars', 'Mars'], ['Jupiter', 'Jupiter'], ['Saturn', 'Saturn'], ['Uranus', 'Uranus'], ['Neptune', 'Neptun'], ['Pluto', 'Pluto']];
const solDays = v => Math.sign(v) * Math.pow(Math.abs(v) / 1000, 3) * 3650;   // Regler: fein um „jetzt“, ±10 Jahre am Rand
const solSlider = d => Math.sign(d) * Math.cbrt(Math.min(1, Math.abs(d) / 3650)) * 1000;
const solDate = () => new Date(now().getTime() + solOffset * 86400000);
let solLoading = null;
// Ladeanzeige mittig in der Ansicht: f = Anteil 0…1 (nur vorwärts), null blendet aus
function loadBox(id, title) {
  let F = 0;
  return (f, txt) => {
    const el = $(id); if (!el) return;
    if (f == null) { el.classList.add('done'); setTimeout(() => { if (el.classList.contains('done')) el.hidden = true; }, 450); F = 0; return; }
    if (el.hidden) { el.hidden = false; el.querySelector('.lbTitle').textContent = title; }
    el.classList.remove('done');
    F = Math.max(F, Math.min(1, f)); const p = Math.round(F * 100);
    el.querySelector('.lbBar i').style.width = p + '%'; el.querySelector('.lbPct').textContent = p + ' %'; el.setAttribute('aria-valuenow', p);
    if (txt) el.querySelector('.lbStep').textContent = txt;
  };
}
const solLoadUi = loadBox('solLoad', tl('Sonnensystem', 'Solar System')), cosLoadUi = loadBox('cosLoad', tl('Kosmos', 'Cosmos'));
function loadSolar() {
  if (!solLoading) solLoading = (async () => {
    solLoadUi(0.03, tl('Grafik-Engine', 'Graphics engine'));
    await ensure3D(); solLoadUi(0.22, tl('Sonnensystem-Modul', 'Solar System module'));
    const m = solMod || (solMod = await import('./solar.js'));
    const v = new m.SolarView($('solHost'), $('solLabels'), minorList, catalog);
    v.onFocus = o => { renderSolInfo(o); document.querySelectorAll('#solChips [data-sf]').forEach(b => b.classList.toggle('on', b.dataset.sf === o.id && !(o.id === 'Sun' && v.overview))); };
    v.onEmptyDouble = () => solOverview();
    v.onFrame = solTick;
    v.clock = solDate; v.onSatsFresh = () => { if (solar) { solar.setTime(solDate()); renderSolInfo(solar.byId.get(solar.focusId)); } };
    satMod = satMod || await import('./sats.js');
    buildSolChips();
    try { await v.init(solDate(), solLoadUi); } catch (e) { v.renderer.domElement.remove(); $('solLabels').innerHTML = ''; solLoadUi(null); throw e; }
    solLoadUi(null);
    solar = v; return v;
  })().catch(e => { solLoading = null; throw e; });
  return solLoading;
}
async function openSolar(focusId) {
  closeViews('solar');
  $('solar').hidden = false; $('solMenu').hidden = true; $('btnSolar').classList.add('on');
  const had = !!solar;
  try { await loadSolar(); } catch (e) { console.error(e); toast(tl('Sonnensystem konnte nicht geladen werden.', 'Could not load the Solar System.')); closeSolar(); return; }
  if ($('solar').hidden) return;   // inzwischen geschlossen
  if (had) solar.setTime(solDate());
  solar.setOpts(S.sol); syncSolMenu(); solTimeUi();
  if (focusId && solar.byId.has(focusId)) solar.focus(focusId);
  solar.start(); renderSolInfo(solar.byId.get(solar.focusId));
}
if (/[?&]debug\b/.test(location.search)) Object.assign(window, { openOrrery, openSolar, openCosmos, openSuns, getSolar: () => solar, getSky: () => sky, getSel: () => selected, getOrrery: () => orrery, pickMoon,
  selectByName: n => { const i = catalog.stars.findIndex(s => s[7] === n || s[4] === n); if (i >= 0) return select({ kind: 'star', idx: i }, true); if (catalog.dso.some(d => d.id === n)) return select({ kind: 'dso', id: n }, true); } });   // nur für Tests
// Test: zu jedem Objekt aller Ansichten den verlinkten Wikipedia-Artikel so auslesen, wie die Info-Tafel ihn zeigt
if (/[?&]debug\b/.test(location.search)) window.wikiAudit = async () => {
  const out = [], link = sel => { const a = document.querySelector(sel + ' [data-wiki]'); return a ? a.dataset.wiki : null; };
  catalog.stars.forEach((s, i) => { if (s[4] || s[8]) { const d = objData({ kind: 'star', idx: i }); out.push(['sky', 'star', d.label, wikiLink(d), { b: s[5], h: s[6], e: s[7] }]); } });
  for (const d of catalog.dso) { const x = objData({ kind: 'dso', id: d.id }); out.push(['sky', 'dso', x.label, wikiLink(x), { id: d.id }]); }
  for (const c of catalog.cons) { const x = objData({ kind: 'con', id: c.id }); out.push(['sky', 'con', x.label, wikiLink(x)]); }
  for (const b of bodies) { const x = objData({ kind: 'body', id: b.id }); out.push(['sky', 'body', x.label, wikiLink(x)]); }
  for (const id of ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']) { try { await openOrrery(id); for (const m of orSys.moonList) out.push(['orrery', 'moon', m.name, moonWiki(m.name)]); } catch (e) { out.push(['orrery', 'error', id, String(e)]); } }
  if (!solar) await openSolar();
  for (const o of solar.objs) { renderSolInfo(o); out.push(['solar', o.kind, o.name, link('#solInfo')]); }
  if (!cosmos) await openCosmos();
  for (const o of cosmos.objs) { o.kind && o.kind.startsWith('exo') ? renderExoInfo(o) : renderCosInfo(o); out.push(['cosmos', o.kind, o.name, link('#cosInfo'), { id: o.id, n: o.cl && o.cl.mcxc ? o.cl.mcxc.n : undefined, t: o.gal && o.gal.t, mv: o.gal && o.gal.mv }]); }
  return out;
};
function closeSolar() { $('solar').hidden = true; $('btnSolar').classList.remove('on'); solPlay = false; $('solPlay').classList.remove('on'); $('solPlay').textContent = '▶'; if (solar) solar.stop(); }
function solOverview() { solar.overview = true; solar.focus('Sun', { dist: solar.fitDist(32) }); }
function buildSolChips() {
  const minor = minorList.map(o => ['minor:' + o.id, o.de]);
  $('solChips').innerHTML = SOL_CHIPS.map(([id, n]) => `<button data-sf="${id}">${esc(n)}</button>`).join('') + '<span class="sep"></span>' +
    minor.map(([id, n]) => `<button data-sf="${esc(id)}">${esc(n)}</button>`).join('');
}
function syncSolMenu() { document.querySelectorAll('#solMenu [data-so]').forEach(x => { x.checked = !!S.sol[x.dataset.so]; }); }
function solTimeUi() {
  const d = solDate(), a = Math.abs(solOffset), sg = solOffset > 0 ? '+' : '−';
  $('solTitle').textContent = `${tl('Sonnensystem', 'Solar System')} · ${fmtDate(d)}${Math.abs(d.getFullYear() - now().getFullYear()) ? ' ' + d.getFullYear() : ''}`;
  $('solTimeLbl').textContent = a < 1 / 1440 ? tl('jetzt', 'now') : a < 1 ? sg + fmtNum(a * 24, 1) + ' h' : a < 400 ? sg + fmtNum(a, a < 10 ? 1 : 0) + tl(' T', ' d') : sg + fmtNum(a / 365.25, 1) + tl(' J', ' y');
  $('solTime').value = Math.round(solSlider(solOffset));
}
function solSetOffset(days) {
  solOffset = Math.max(-3650, Math.min(3650, days));
  if (!solar) { solTimeUi(); return; }
  solar.setTime(solDate()); solTimeUi();
  const t = performance.now(); if (t - solInfoT > 250) { solInfoT = t; renderSolInfo(solar.byId.get(solar.focusId)); }
}
// läuft in jedem Bild: Zeitraffer und Kopfzeile
function solTick(dist, fo) {
  const t = performance.now(), dt = Math.min(0.1, (t - (solLastT || t)) / 1000); solLastT = t;
  if (solPlay) {
    const rate = Math.max(0.04, Math.min(30, dist * 8));   // Tage pro Sekunde, nach Zoomstufe
    solSetOffset(solOffset + rate * dt);
    if (Math.abs(solOffset) >= 3650) { solPlay = false; $('solPlay').classList.remove('on'); $('solPlay').textContent = '▶'; }
  }
  if (fo && fo.kind === 'sat' && t - solInfoT > 1000) { solInfoT = t; renderSolInfo(fo); }
  if (t - solHudT > 150 && fo) {
    solHudT = t;
    const km = dist * 149597870.7;
    $('solHud').innerHTML = `${tl('Fokus', 'Focus')} <b>${esc(fo.name)}</b> · ${tl('Kamera', 'Camera')} ${km < 2 ? Math.round(km * 1000).toLocaleString(LOC) + ' m' : dist < 0.02 ? Math.round(km).toLocaleString(LOC) + ' km' : fmtNum(dist, dist < 1 ? 3 : 1) + tl(' AE', ' AU')}`;
  }
}
const solType = o => o.kind === 'sat' ? satMod.satType(o.sat) : o.kind === 'region' ? (o.id.startsWith('helio') ? tl('Grenze der Heliosphäre', 'Boundary of the heliosphere') : tl('Kleinkörpergürtel', 'Small-body belt')) : o.kind === 'probe' ? tl('Raumsonde', 'Space probe') : o.kind === 'sun' ? tl('Stern', 'Star') : o.kind === 'planet' ? 'Planet' : o.id === 'Pluto' ? tl('Zwergplanet', 'Dwarf planet') : o.id === 'Moon' ? tl('Mond der Erde', 'Earth’s moon')
  : o.kind === 'moon' ? tl(`${o.parent === 'Pluto' ? 'Pluto' : p3d.BODIES[o.parent].de}mond`, `Moon of ${o.parent === 'Pluto' ? 'Pluto' : p3d.BODIES[o.parent].de}`) : o.el0 && o.el0.tde ? tl(o.el0.tde, o.el0.ten) : (EN ? { dwarf: 'Dwarf planet', kbo: 'Kuiper belt object', visitor: 'Interstellar visitor', asteroid: 'Asteroid' } : { dwarf: 'Zwergplanet', asteroid: 'Asteroid', kbo: 'Kuipergürtel-Objekt', visitor: 'Interstellarer Besucher' })[o.cat] || '';
function renderSolInfo(o) {
  if (!o || !solar) return;
  if (o.kind === 'sat') return renderSolSat(o);
  if (o.kind === 'region' || o.kind === 'probe') return renderSolRegion(o);
  const f = solar.facts(o), kmFmt = x => Math.round(x).toLocaleString(LOC) + ' km';
  const au = x => fmtNum(x, x < 10 ? 3 : 1) + tl(' AE', ' AU');
  const lm = x => { const m = x * 499.004784 / 60; return m < 60 ? fmtNum(m, 1) + tl(' Lichtminuten', ' light minutes') : fmtNum(m / 60, 1) + tl(' Lichtstunden', ' light hours'); };
  const facts = [];
  if (o.kind !== 'sun') facts.push([tl('Abstand Sonne', 'From Sun'), au(f.sunD)]);
  if (o.id !== 'Earth') facts.push([tl('Abstand Erde', 'From Earth'), o.id === 'Moon' ? kmFmt(f.earthD * 149597870.7) : au(f.earthD) + ' · ' + lm(f.earthD)]);
  if (o.kind === 'moon' && o.id !== 'Moon') facts.push([`${tl('Abstand', 'From')} ${o.parent === 'Pluto' ? 'Pluto' : p3d.BODIES[o.parent].de}`, kmFmt(f.parentD)]);
  if (o.kind !== 'minor' || o.def || (o.el0 && o.el0.target)) facts.push([tl('Durchmesser', 'Diameter'), kmFmt(o.r * 2)]);
  const per = o.kind === 'moon' ? o.period : solMod.PERIOD[o.id];
  if (per) facts.push([tl('Umlauf', 'Orbit'), per < 2 ? fmtNum(per * 24, 1) + ' h' : per < 800 ? fmtNum(per, per < 100 ? 2 : 0) + tl(' Tage', ' days') : fmtNum(per / 365.25, 2) + tl(' Jahre', ' years')]);
  else if (o.el0) {
    const e = o.el0;
    if (e.e < 1) { const P = Math.pow(e.a ?? e.q / (1 - e.e), 1.5); facts.push([tl('Umlauf', 'Orbit'), fmtNum(P, P < 10 ? 2 : 0) + tl(' Jahre', ' years')]); }
    else facts.push([tl('Bahn', 'Orbit'), tl('offen – verlässt das Sonnensystem', 'open – leaving the Solar System')]);
  }
  const text = o.kind === 'moon' && o.id !== 'Moon' ? MOON_TEXT[o.key || o.name] : BODY_TEXT[o.id];
  const wiki = o.kind === 'moon' && o.id !== 'Moon' ? moonWiki(o.key || o.name) : wikiLink({ kind: 'body', id: o.id, label: o.wde || o.name });
  const inSky = bodies.some(b => b.id === o.id), modelId = o.kind === 'moon' ? (o.id === 'Moon' ? 'Moon' : o.parent) : o.id;
  const acts = [], open = !!S.sol.infoOpen;
  if (inSky) acts.push(`<b class="cosMore" data-sa="sky" title="${tl('Am Himmel zeigen', 'Show in the sky')}">${tl('Himmel', 'Sky')}</b>`);
  if (hasModel(modelId)) acts.push(`<b class="cosMore" data-sa="model" title="${o.kind === 'moon' && o.id !== 'Moon' ? tl('Im Planetenmodell', 'In the planet model') : tl('3D-Modell', '3D model')}">${tl('Modell', 'Model')}</b>`);
  const plain = (o.kind === 'minor' && !o.def) || (o.kind === 'moon' && !['Moon', 'Io', 'Europa', 'Ganymed', 'Kallisto', 'Enceladus'].includes((o.key || o.name).replace('moon:', '')));
  $('solInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${open}"><h4>${esc(o.name)}</h4><span>${esc(solType(o))}</span>${acts.join('')}<b class="cosMore">${open ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody">` + (text ? `<p class="orText">${esc(text)} <a data-wiki="${esc(wiki)}" role="link">Wikipedia</a></p>` : `<p class="orText"><a data-wiki="${esc(wiki)}" role="link">Wikipedia</a></p>`) +
    (plain ? `<p class="muted small">${tl('Oberfläche nicht kartiert: neutrale Kugel in ungefährer Größe.', 'Surface not mapped: neutral sphere of approximate size.')}</p>` : '') +
    `<p class="muted small">${tl('Orte berechnet mit Astronomy Engine, Monde aus JPL-Horizons-Bahndaten, Kleinkörper aus JPL-Bahnelementen; Größen und Abstände maßstäblich, Kreise markieren die Lage. Wischen dreht, zwei Finger zoomen, Tippen fokussiert, Doppeltippen ins Leere zeigt die Übersicht.', 'Positions computed with Astronomy Engine, moons from JPL Horizons orbit data, small bodies from JPL orbital elements; sizes and distances to scale, circles mark the positions. Swipe to rotate, pinch to zoom, tap to focus, double-tap empty space for the overview.')}</p></div>`;
  $('solInfo').dataset.id = o.id; $('solInfo').classList.toggle('open', open);
}
// Gürtel, Heliosphäre und Raumsonden (js/belts.js)
const SOL_REGION = {
  'belt:main': 'Zwischen Mars und Jupiter, etwa 2,1 bis 3,3 AE von der Sonne, kreisen über 1,5 Millionen bekannte Asteroiden. Zusammen haben sie nur rund 3 % der Masse des Mondes (Pitjeva & Pitjev 2018), allein Ceres macht fast 40 % davon aus. Wo die Umlaufzeit in einem einfachen Verhältnis zu der Jupiters steht, bleiben Lücken frei, die Kirkwoodlücken, etwa bei 2,5 und 2,8 AE. Die Hilda-Gruppe bei 4 AE läuft in der 3:2-Resonanz mit Jupiter und bildet ein Dreieck.',
  'belt:trojan': 'Zwei Schwärme von Asteroiden teilen sich die Bahn mit Jupiter: 60° vor ihm (Lagrange-Punkt L4) und 60° hinter ihm (L5). Dort heben sich die Anziehung von Sonne und Jupiter und die Fliehkraft auf. Die Sonde Lucy ist seit 2021 zu ihnen unterwegs.',
  'belt:kuiper': 'Jenseits der Neptunbahn, etwa 30 bis 50 AE von der Sonne, kreisen eisige Kleinkörper, Reste aus der Entstehung des Sonnensystems. Pluto und die Plutinos laufen in der 3:2-Resonanz mit Neptun bei 39,4 AE; die klassischen Objekte liegen zwischen etwa 42 und 48 AE. Weiter außen folgt die gestreute Scheibe mit stark exzentrischen Bahnen.',
  'helio:ts': 'Hier bremst der Sonnenwind von rund 400 km/s schlagartig auf Unterschallgeschwindigkeit ab und staut sich. Voyager 1 hat diese Stoßfront am 16. Dezember 2004 in 94 AE Abstand durchflogen, Voyager 2 am 30. August 2007 in 84 AE: Die Heliosphäre ist nicht rund.',
  'helio:hp': 'Die Heliopause trennt den Sonnenwind vom interstellaren Gas. Voyager 1 hat sie am 25. August 2012 in 121,6 AE durchquert, Voyager 2 am 5. November 2018 in 119 AE; beide fliegen seither im interstellaren Raum. Das interstellare Gas strömt aus Richtung des Schlangenträgers gegen die Heliosphäre; auf der Gegenseite zieht sie sich zu einem Schweif aus, dessen Länge und Form noch umstritten sind.',
  'probe:-31': 'Gestartet am 5. September 1977, Vorbeiflug an Jupiter (1979) und Saturn (1980). Seit 2012 das erste menschengemachte Objekt im interstellaren Raum und das am weitesten entfernte.',
  'probe:-32': 'Gestartet am 20. August 1977. Bis heute die einzige Sonde, die Uranus (1986) und Neptun (1989) besucht hat; seit November 2018 im interstellaren Raum.',
  'probe:-23': 'Gestartet am 3. März 1972, erste Sonde durch den Asteroidengürtel und an Jupiter (1973). Der Kontakt endete 2003; die Bahn ist hier weitergerechnet.',
  'probe:-24': 'Gestartet am 6. April 1973, flog an Jupiter (1974) und als erste Sonde an Saturn (1979) vorbei. Der Kontakt endete 1995; die Bahn ist hier weitergerechnet.',
  'probe:-98': 'Gestartet am 19. Januar 2006, flog am 14. Juli 2015 an Pluto und am 1. Januar 2019 an Arrokoth vorbei, dem fernsten je besuchten Körper.',
  'probe:-61': 'Gestartet am 5. August 2011, seit dem 5. Juli 2016 auf einer polaren Umlaufbahn um Jupiter – die erste Sonde, die Jupiter mit Solarstrom erforscht. Sie vermisst Schwere- und Magnetfeld und die tiefe Atmosphäre und flog an Ganymed, Europa und Io vorbei. Laut Wikipedia ist die Mission bis September 2028 verlängert; so weit reichen auch die Bahndaten von JPL.',
  'probe:-82': 'Gestartet am 15. Oktober 1997 mit der europäischen Landesonde Huygens, die am 14. Januar 2005 auf Titan aufsetzte. Cassini umkreiste Saturn vom 1. Juli 2004 bis zum 15. September 2017 und stürzte dann gezielt in den Planeten, damit sie keinen der Monde mit irdischen Keimen verunreinigt.',
  'probe:-77': 'Gestartet am 18. Oktober 1989 mit dem Space Shuttle Atlantis. Unterwegs flog sie an den Asteroiden Gaspra und Ida vorbei und entdeckte Idas Mond Dactyl. Im Dezember 1995 schwenkte sie in eine Umlaufbahn um Jupiter, ihre Eintrittssonde tauchte am 7. Dezember in die Atmosphäre. Die Hauptantenne öffnete sich nie ganz. Am 21. September 2003 stürzte Galileo gezielt in Jupiter.',
  'probe:-96': 'Gestartet am 12. August 2018. Sieben Vorbeiflüge an der Venus haben ihre Bahn so verkleinert, dass sie seit dem 24. Dezember 2024 bis auf 6,1 Millionen km an die Sonnenoberfläche herankommt, mit rund 690.000 km/h schneller als jedes andere von Menschen gebaute Objekt. Der Hitzeschild zeigt immer zur Sonne. Laut NASA ist die Mission bis 2029 verlängert.',
  'probe:-28': 'Die europäische Sonde startete am 14. April 2023. Nach Vorbeiflügen an Mond und Erde (August 2024), Venus (August 2025) und Erde (September 2026) folgt im Januar 2029 ein letzter an der Erde. Im Juli 2031 erreicht JUICE Jupiter und soll ab Dezember 2034 als erste Sonde einen Mond eines anderen Planeten umkreisen: Ganymed.',
  'probe:-159': 'Gestartet am 14. Oktober 2024, die größte Planetensonde der NASA. Nach einem Vorbeiflug am Mars (1. März 2025) holte sie sich am 3. Dezember 2026 an der Erde Schwung. Im April 2030 erreicht sie Jupiter und soll in 49 nahen Vorbeiflügen klären, ob der Ozean unter dem Eis von Europa Leben ermöglichen könnte.',
  'probe:-49': 'Gestartet am 16. Oktober 2021, die erste Sonde zu den Trojanern des Jupiter. Am 1. November 2023 flog sie an Dinkinesh vorbei und fand dessen Mond Selam, am 20. April 2025 an Donaldjohanson. Seit Ende Oktober 2026 ist sie im Schwarm vor Jupiter; im August 2027 folgt Eurybates, im März 2033 das Doppelsystem Patroclus–Menoetius.',
  'probe:-255': 'Gestartet am 13. Oktober 2023 zum Asteroiden (16) Psyche, der zu großen Teilen aus Metall bestehen könnte. Elektrische Triebwerke schieben die Sonde sanft und ausdauernd an; im Mai 2026 holte sie sich am Mars Schwung. Die Ankunft bei Psyche ist für 2029 geplant.',
  'probe:-226': 'Die europäische Sonde startete am 2. März 2004, flog an den Asteroiden Šteins (2008) und Lutetia (2010) vorbei und erreichte am 6. August 2014 den Kometen 67P/Tschurjumow-Gerassimenko. Ihr Lander Philae setzte am 12. November 2014 als erster auf einem Kometenkern auf. Am 30. September 2016 landete Rosetta selbst gezielt auf dem Kometen.',
  'probe:-203': 'Gestartet am 27. September 2007, mit Ionentriebwerken die erste Sonde, die zwei Himmelskörper nacheinander umkreiste: Vesta (Juli 2011 bis September 2012) und Ceres (ab 6. März 2015). Am 1. November 2018 erklärte die NASA die Mission für beendet, weil der Treibstoff für die Lageregelung aufgebraucht war; Dawn umkreist Ceres seither stumm.',
  'probe:-121': 'Gemeinsame Mission von ESA und JAXA, gestartet am 20. Oktober 2018. Nach neun Vorbeiflügen an Erde, Venus und Merkur schwenkte sie am 21. November 2026 in eine Umlaufbahn um Merkur ein; am 9. Dezember 2026 trennten sich der europäische Orbiter MPO und der japanische Mio. Gezeigt ist MPO, der bis März 2027 seine endgültige Bahn erreichen soll.',
  'probe:-64': 'Gestartet am 8. September 2016, umkreiste ab Dezember 2018 den Asteroiden Bennu und nahm am 20. Oktober 2020 eine Bodenprobe, deren Kapsel am 24. September 2023 in Utah landete. Als OSIRIS-APEX fliegt die Sonde weiter zum Asteroiden Apophis, der am 13. April 2029 sehr nah an der Erde vorbeizieht, und soll ihn danach aus der Nähe untersuchen.',
};
const SOL_REGION_EN = {
  'belt:main': 'Between Mars and Jupiter, about 2.1 to 3.3 AU from the Sun, more than 1.5 million known asteroids orbit. Together they have only about 3 % of the Moon’s mass (Pitjeva & Pitjev 2018), and Ceres alone accounts for almost 40 % of that. Where the orbital period is in a simple ratio to Jupiter’s, gaps stay empty – the Kirkwood gaps, for example at 2.5 and 2.8 AU. The Hilda group at 4 AU moves in a 3:2 resonance with Jupiter and forms a triangle.',
  'belt:trojan': 'Two swarms of asteroids share Jupiter’s orbit: 60° ahead of it (Lagrange point L4) and 60° behind it (L5). There, the pull of the Sun and Jupiter and the centrifugal force balance out. The Lucy probe has been on its way to them since 2021.',
  'belt:kuiper': 'Beyond Neptune’s orbit, about 30 to 50 AU from the Sun, icy small bodies orbit – leftovers from the formation of the Solar System. Pluto and the plutinos move in a 3:2 resonance with Neptune at 39.4 AU; the classical objects lie between about 42 and 48 AU. Farther out follows the scattered disk with highly eccentric orbits.',
  'helio:ts': 'Here the solar wind, moving at around 400 km/s, abruptly slows to subsonic speed and piles up. Voyager 1 crossed this shock front on 16 December 2004 at 94 AU, Voyager 2 on 30 August 2007 at 84 AU: the heliosphere is not round.',
  'helio:hp': 'The heliopause separates the solar wind from the interstellar gas. Voyager 1 crossed it on 25 August 2012 at 121.6 AU, Voyager 2 on 5 November 2018 at 119 AU; both have been flying through interstellar space ever since. The interstellar gas flows against the heliosphere from the direction of Ophiuchus; on the far side it stretches into a tail whose length and shape are still debated.',
  'probe:-31': 'Launched on 5 September 1977, flew past Jupiter (1979) and Saturn (1980). Since 2012 the first human-made object in interstellar space and the most distant one.',
  'probe:-32': 'Launched on 20 August 1977. Still the only probe to have visited Uranus (1986) and Neptune (1989); in interstellar space since November 2018.',
  'probe:-23': 'Launched on 3 March 1972, the first probe through the asteroid belt and past Jupiter (1973). Contact ended in 2003; the trajectory is extrapolated here.',
  'probe:-24': 'Launched on 6 April 1973, flew past Jupiter (1974) and, as the first probe, Saturn (1979). Contact ended in 1995; the trajectory is extrapolated here.',
  'probe:-98': 'Launched on 19 January 2006, flew past Pluto on 14 July 2015 and Arrokoth on 1 January 2019 – the most distant body ever visited.',
  'probe:-61': 'Launched on 5 August 2011, in a polar orbit around Jupiter since 5 July 2016 – the first probe to explore Jupiter on solar power. It maps the gravity and magnetic fields and the deep atmosphere and flew past Ganymede, Europa and Io. According to Wikipedia the mission is extended to September 2028; JPL’s trajectory data also end there.',
  'probe:-82': 'Launched on 15 October 1997 with the European lander Huygens, which touched down on Titan on 14 January 2005. Cassini orbited Saturn from 1 July 2004 to 15 September 2017 and then deliberately plunged into the planet so as not to contaminate any of the moons with microbes from Earth.',
  'probe:-77': 'Launched on 18 October 1989 aboard the Space Shuttle Atlantis. On the way it flew past the asteroids Gaspra and Ida and discovered Ida’s moon Dactyl. In December 1995 it entered orbit around Jupiter; its atmospheric probe plunged into the atmosphere on 7 December. The main antenna never opened fully. On 21 September 2003 Galileo was deliberately crashed into Jupiter.',
  'probe:-96': 'Launched on 12 August 2018. Seven Venus flybys shrank its orbit so that since 24 December 2024 it comes within 6.1 million km of the Sun’s surface, at about 690,000 km/h faster than any other human-made object. The heat shield always faces the Sun. According to NASA the mission is extended to 2029.',
  'probe:-28': 'The European probe launched on 14 April 2023. After flybys of the Moon and Earth (August 2024), Venus (August 2025) and Earth (September 2026), a last Earth flyby follows in January 2029. JUICE reaches Jupiter in July 2031 and from December 2034 is to become the first probe to orbit a moon of another planet: Ganymede.',
  'probe:-159': 'Launched on 14 October 2024, NASA’s largest planetary probe. After a Mars flyby (1 March 2025) it gained speed at Earth on 3 December 2026. It reaches Jupiter in April 2030 and is to find out in 49 close flybys whether the ocean beneath Europa’s ice could support life.',
  'probe:-49': 'Launched on 16 October 2021, the first probe to Jupiter’s Trojans. On 1 November 2023 it flew past Dinkinesh and found its moon Selam, on 20 April 2025 past Donaldjohanson. Since late October 2026 it has been in the swarm ahead of Jupiter; Eurybates follows in August 2027 and the binary Patroclus–Menoetius in March 2033.',
  'probe:-255': 'Launched on 13 October 2023 to the asteroid (16) Psyche, which may consist largely of metal. Electric thrusters push the probe gently and steadily; in May 2026 it gained speed at Mars. Arrival at Psyche is planned for 2029.',
  'probe:-226': 'The European probe launched on 2 March 2004, flew past the asteroids Šteins (2008) and Lutetia (2010) and reached comet 67P/Churyumov–Gerasimenko on 6 August 2014. Its lander Philae was the first to touch down on a comet nucleus, on 12 November 2014. On 30 September 2016 Rosetta itself was deliberately landed on the comet.',
  'probe:-203': 'Launched on 27 September 2007, with ion engines the first probe to orbit two bodies one after the other: Vesta (July 2011 to September 2012) and Ceres (from 6 March 2015). On 1 November 2018 NASA declared the mission over because the fuel for attitude control had run out; Dawn has been silently orbiting Ceres ever since.',
  'probe:-121': 'Joint mission of ESA and JAXA, launched on 20 October 2018. After nine flybys of Earth, Venus and Mercury it entered orbit around Mercury on 21 November 2026; on 9 December 2026 the European orbiter MPO and the Japanese Mio separated. Shown is MPO, which is to reach its final orbit by March 2027.',
  'probe:-64': 'Launched on 8 September 2016, orbited the asteroid Bennu from December 2018 and took a surface sample on 20 October 2020, whose capsule landed in Utah on 24 September 2023. As OSIRIS-APEX the probe flies on to the asteroid Apophis, which passes very close to Earth on 13 April 2029, and is to study it up close afterwards.',
};
// Kenndaten der Sonden (Start, Hauptantenne, Spannweite, Ende) nach NASA, ESA, JAXA und Wikipedia
const PROBE_INFO = {
  '-31': { start: '5.9.1977', ant: '3,66' }, '-32': { start: '20.8.1977', ant: '3,66' }, '-23': { start: '3.3.1972', ant: '2,74' }, '-24': { start: '6.4.1973', ant: '2,74' },
  '-98': { start: '19.1.2006', ant: '2,1' },
  '-61': { start: '5.8.2011', ant: '2,5', span: '20' },
  '-82': { start: '15.10.1997', ant: '4,0', endDe: 'gezielt in Saturn gestürzt', endEn: 'deliberately plunged into Saturn' },
  '-77': { start: '18.10.1989', ant: '4,8', endDe: 'gezielt in Jupiter gestürzt', endEn: 'deliberately crashed into Jupiter' },
  '-96': { start: '12.8.2018' }, '-28': { start: '14.4.2023', ant: '2,5' }, '-159': { start: '14.10.2024', ant: '3,0', span: '30,5' },
  '-49': { start: '16.10.2021', ant: '2,0', span: '15,5' }, '-255': { start: '13.10.2023', ant: '2,0', span: '24,7' },
  '-226': { start: '2.3.2004', ant: '2,2', span: '32', endDe: 'gezielt auf dem Kometen 67P gelandet', endEn: 'deliberately landed on comet 67P' },
  '-203': { start: '27.9.2007', ant: '1,52', span: '19,7', state: ['Mission beendet am 1.11.2018, kreist weiter um Ceres', 'mission ended on 1 Nov 2018, still orbiting Ceres'], stateFrom: 2458423.5 },
  '-121': { start: '20.10.2018', ant: '1,0' }, '-64': { start: '8.9.2016', ant: '2,0', span: '6,2' },
};
if (EN) for (const k in PROBE_INFO) { const p = PROBE_INFO[k]; if (p.start) { const [d, m, y] = p.start.split('.'); p.start = new Date(Date.UTC(+y, m - 1, +d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); } }
function renderSolRegion(o) {
  const f = solar.facts(o), B = solar.belts, H = solar.probeData && solar.probeData.helio, au = x => fmtNum(x, x < 10 ? 2 : 1) + tl(' AE', ' AU'), facts = [], c = B ? B.count : null;
  const de = n => fmtNum(n, 0);
  if (o.id === 'belt:main') facts.push([tl('Abstand Sonne', 'From Sun'), tl('2,1–3,3 AE', '2.1–3.3 AU')], [tl('Bekannt', 'Known'), tl('über 1,5 Millionen', 'over 1.5 million')], [tl('Gezeigt', 'Shown'), c ? de(c.main + c.hilda) + tl(' · die hellsten', ' · the brightest') : '…']);
  if (o.id === 'belt:trojan') facts.push([tl('Lage', 'Location'), tl('60° vor und hinter Jupiter', '60° ahead of and behind Jupiter')], [tl('Gezeigt', 'Shown'), c ? de(c.trojan) + tl(' (alle bekannten)', ' (all known)') : '…']);
  if (o.id === 'belt:kuiper') facts.push([tl('Abstand Sonne', 'From Sun'), tl('30–50 AE', '30–50 AU')], [tl('Bekannt', 'Known'), c ? de(c.tno) + tl(' transneptunische Objekte', ' trans-Neptunian objects') : '…'], [tl('Nachgebildet', 'Simulated'), B ? de(B.nClones) + tl(' klassische Objekte', ' classical objects') : '…']);
  if (o.id === 'helio:ts' && H) facts.push([tl('Nase (Modell)', 'Nose (model)'), au(H.ts.R0)], ['Voyager 1', tl('94 AE · 16.12.2004', '94 AU · 16 Dec 2004')], ['Voyager 2', tl('84 AE · 30.8.2007', '84 AU · 30 Aug 2007')]);
  if (o.id === 'helio:hp' && H) facts.push([tl('Nase (Modell)', 'Nose (model)'), au(H.hp.R0)], ['Voyager 1', tl('121,6 AE · 25.8.2012', '121.6 AU · 25 Aug 2012')], ['Voyager 2', tl('119 AE · 5.11.2018', '119 AU · 5 Nov 2018')]);
  if (o.kind === 'probe') {
    // Geschwindigkeit um die Sonne aus der Bahn (±7 Minuten); nahe einem Körper zusätzlich Abstand und Geschwindigkeit relativ zu ihm
    const P = o.probe, info = PROBE_INFO[P.id] || {}, jd = solar.jd, cp = (c, t) => solar.centerPos(c, t);
    const a = solMod.probePos(P, jd - 0.005, cp), b = solMod.probePos(P, jd + 0.005, cp), kms = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.01 * 149597870.7 / 86400 : 0;
    const dStr = j => new Date((j - 2440587.5) * 864e5).toLocaleDateString(LOC, { day: 'numeric', month: EN ? 'short' : 'numeric', year: 'numeric', timeZone: 'UTC' });
    if (info.start) facts.push([tl('Start', 'Launch'), info.start]);
    if (o.gone) facts.push(['Status', jd < P.jd0 ? tl('noch nicht gestartet', 'not yet launched') : P.fate === 'impact' ? tl(info.endDe, info.endEn) + ' · ' + dStr(P.jd1) : tl('keine Bahndaten nach dem ', 'no trajectory data after ') + dStr(P.jd1)]);
    else {
      facts.push([tl('Abstand Sonne', 'From Sun'), au(f.sunD)], [tl('Abstand Erde', 'From Earth'), au(f.earthD)], [tl('Licht braucht', 'Light time'), f.earthD * 499.004784 < 3600 ? fmtNum(f.earthD * 499.004784 / 60, 1) + tl(' Minuten', ' minutes') : fmtNum(f.earthD * 499.004784 / 3600, 1) + tl(' Stunden', ' hours')], [tl('Geschwindigkeit (Sonne)', 'Speed (Sun)'), '≈ ' + fmtNum(kms, 1) + ' km/s']);
      const st = o.st, C = st && st.c !== 10 && solar.byId.get(o.cbody);
      if (C) facts.push([`${tl('Abstand', 'From')} ${C.name}`, Math.round(Math.hypot(...st.r)).toLocaleString(LOC) + ' km'], [`${tl('Geschw. relativ zu', 'Speed relative to')} ${C.name}`, fmtNum(Math.hypot(...st.v), 2) + ' km/s']);
      if (info.state && jd >= (info.stateFrom || 0)) facts.push(['Status', tl(info.state[0], info.state[1])]);
    }
    if (info.ant) facts.push([tl('Hauptantenne', 'Main antenna'), (EN ? info.ant.replace(',', '.') : info.ant) + ' m']);
    if (info.span) facts.push([tl('Spannweite', 'Span'), (EN ? info.span.replace(',', '.') : info.span) + ' m']);
  }
  const src = o.kind === 'probe' ? tl('Bahn: Zustandsvektoren von NASA/JPL Horizons (Abruf 31.12.2026, künftige Abschnitte nach den Planungen der Missionen), dazwischen nach Kepler gerechnet; nahe einem Planeten relativ zu ihm, Umlaufphasen als momentane Bahn um den Körper. Gezeichnet ist die ganze Bahn der gewählten Sonde, bei den übrigen die Spur der letzten 150 Tage. Modell: selbst gebaut nach den veröffentlichten Maßen (NASA, ESA, JAXA, Wikipedia), Anordnung der Ausleger und Kleinteile angenähert; die Hauptantenne zeigt zur Erde (bei Parker der Hitzeschild zur Sonne), drehbare Solarflügel zur Sonne, die Drehung um die Antennenachse ist angenommen.', 'Trajectory: state vectors from NASA/JPL Horizons (retrieved 31 Dec 2026, future sections from the missions’ plans), computed with Kepler’s laws in between; near a planet relative to it, orbital phases as the current orbit around the body. The whole path is drawn for the selected probe, the last 150 days for the others. Model: built from the published dimensions (NASA, ESA, JAXA, Wikipedia), layout of booms and small parts approximated; the main antenna points to Earth (Parker: the heat shield to the Sun), movable solar arrays to the Sun, the roll about the antenna axis is assumed.')
    : o.id.startsWith('helio') ? tl('Form: stromlinienförmiger Halbkörper (Strömungsmodell nach Parker 1961) für die Heliopause und eine geschlossene Fläche für den Termination Shock, beide durch die Voyager-Durchgänge gelegt; Anströmrichtung λ = 255,7°, β = 5,1° (IBEX, McComas et al. 2015). Rückseite und Schweif sind nicht gemessen, nur nachgebildet.', 'Shape: streamlined half-body (flow model after Parker 1961) for the heliopause and a closed surface for the termination shock, both fitted through the Voyager crossings; inflow direction λ = 255.7°, β = 5.1° (IBEX, McComas et al. 2015). The far side and tail are not measured, only modeled.')
    : tl('Bahnen: NASA/JPL Small-Body Database (Stand 31.12.2026), auf der Grafikkarte für jeden Zeitpunkt nach Kepler berechnet.', 'Orbits: NASA/JPL Small-Body Database (as of 31 Dec 2026), computed on the GPU for every point in time using Kepler’s laws.') + (o.id === 'belt:kuiper' ? tl(' Bekannt ist nur ein kleiner Teil der Objekte; die nachgebildeten übernehmen die Bahnformen der bekannten klassischen Objekte (42–47,5 AE) mit zufälliger Lage.', ' Only a small fraction of the objects is known; the simulated ones take on the orbit shapes of the known classical objects (42–47.5 AU) at random positions.') : '');
  const open = !!S.sol.infoOpen;
  const acts = o.kind === 'probe' && !o.gone ? `<b class="cosMore" data-sa="pnear" title="${tl('Zum Modell der Sonde', 'To the model of the probe')}">${tl('Modell', 'Model')}</b><b class="cosMore" data-sa="ppath" title="${tl('Ganze Flugbahn zeigen', 'Show the whole trajectory')}">${tl('Bahn', 'Path')}</b>` : '';
  $('solInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${open}"><h4>${esc(o.name)}</h4><span>${esc(solType(o))}</span>${acts}<b class="cosMore">${open ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody"><p class="orText">${esc((EN ? SOL_REGION_EN : SOL_REGION)[o.id] || '')} <a data-wiki="${esc(o.wiki || o.wde || o.name)}" role="link">Wikipedia</a></p>` +
    `<p class="muted small">${esc(src)} ${tl('Wischen dreht, zwei Finger zoomen, Tippen fokussiert, Doppeltippen ins Leere zeigt die Übersicht.', 'Swipe to rotate, pinch to zoom, tap to focus, double-tap empty space for the overview.')}</p></div>`;
  $('solInfo').dataset.id = o.id; $('solInfo').classList.toggle('open', open);
}
function bindSolar() {
  $('solChips').onclick = e => {
    const b = e.target.closest('[data-sf]'); if (!b || !solar) return;
    if (b.dataset.sf === 'overview') return solOverview();
    solar.overview = false; solar.focus(b.dataset.sf);
  };
  $('solMenuBtn').onclick = e => { e.stopPropagation(); $('solMenu').hidden = !$('solMenu').hidden; };
  $('solHost').addEventListener('pointerdown', () => { $('solMenu').hidden = true; });
  $('solMenu').onchange = e => { const k = e.target.dataset.so; if (!k) return; S.sol = { ...S.sol, [k]: e.target.checked }; save(); solar && solar.setOpts(S.sol); };
  menuKit($('solMenu'), { title: tl('Ebenen', 'Layers'), btn: $('solMenuBtn'), commit: () => {
    const o = {}; $('solMenu').querySelectorAll('.tg[data-so]').forEach(x => { o[x.dataset.so] = x.checked; }); S.sol = { ...S.sol, ...o }; save(); solar && solar.setOpts(S.sol); } });
  $('solTime').oninput = () => solSetOffset(solDays(+$('solTime').value));
  document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => solSetOffset(Math.round(solOffset) + +b.dataset.st));
  $('solPlay').onclick = () => { solPlay = !solPlay; solLastT = 0; $('solPlay').classList.toggle('on', solPlay); $('solPlay').textContent = solPlay ? '❚❚' : '▶'; };
  $('solInfo').onclick = e => {
    const a = e.target.closest('[data-sa]'); if (!solar) return;
    if (!a) { if (e.target.closest('[data-ci]')) { S.sol = { ...S.sol, infoOpen: !S.sol.infoOpen }; save(); renderSolInfo(solar.byId.get($('solInfo').dataset.id)); $('solInfo').scrollTop = 0; } return; }
    const o = solar.byId.get($('solInfo').dataset.id); if (!o) return;
    if (a.dataset.sa === 'sky') { closeSolar(); select({ kind: 'body', id: o.id }, true); }
    if (a.dataset.sa === 'pnear') { solar.overview = false; solar.focus(o.id); }
    if (a.dataset.sa === 'ppath') { solar.overview = false; solar.pathView(o.id); }
    if (a.dataset.sa === 'model' && o.kind === 'sat') { closeSolar(); openOrrery('Earth', o.id); return; }
    if (a.dataset.sa === 'model') { const id = o.kind === 'moon' ? (o.id === 'Moon' ? 'Moon' : o.parent) : o.id; closeSolar(); openOrrery(id, o.kind === 'moon' && o.id !== 'Moon' ? (o.key || o.name) : null); }
  };
}
// ---------- Kosmos ----------
let cosMod = null, cosmos = null, cosText = null, cosHudT = 0;
const COS_CHIPS_EN = { sun: 'Sun', giants: 'Largest stars', 'star:betelgeuse': 'Betelgeuse', exoall: 'Exoplanets', mw: 'Milky Way', lmc: 'Large Magellanic Cloud', smc: 'Small Magellanic Cloud', sagittarius_1: 'Sagittarius Dwarf', m_033: 'Triangulum Galaxy', lg: 'Local Group', 'grp:M81-Gruppe': 'M81 Group', lv: 'Local Volume', virgo: 'Virgo Cluster', fornax: 'Fornax Cluster', vsc: 'Virgo Supercluster', norma: 'Great Attractor', perseus: 'Perseus Cluster', coma: 'Coma Cluster', web: 'Cosmic web', univ: 'Cosmic microwave background' };
const COS_CHIPS = [['sun', 'Sonne'], ['giants', 'Größte Sterne'], ['exoall', 'Exoplaneten'], ['exo:Proxima Cen', 'Proxima Centauri'], ['exo:TRAPPIST-1', 'TRAPPIST-1'], ['exo:51 Peg', '51 Pegasi'], ['star:betelgeuse', 'Beteigeuze'], ['star:vycma', 'VY Canis Majoris'], ['sgra', 'Sgr A*'], ['mw', 'Milchstraße'], ['lmc', 'Gr. Magellansche Wolke'], ['smc', 'Kl. Magellansche Wolke'], ['sagittarius_1', 'Sagittarius-Zwerg'],
  ['m_031', 'Andromeda'], ['m_033', 'Dreiecksgalaxie'], ['lg', 'Lokale Gruppe'], ['grp:M81-Gruppe', 'M81-Gruppe'], ['ngc_5128', 'Centaurus A'], ['lv', 'Lokales Volumen'],
  ['virgo', 'Virgo-Haufen'], ['fornax', 'Fornax-Haufen'], ['vsc', 'Virgo-Superhaufen'], ['norma', 'Großer Attraktor'], ['lan', 'Laniakea'], ['perseus', 'Perseus-Haufen'],
  ['coma', 'Coma-Haufen'], ['shapley', 'Shapley'], ['web', 'Kosmisches Netz'], ['univ', 'Hintergrundstrahlung']];
// Laden genau einmal, auch wenn der Reiter während des Ladens erneut angetippt oder geschlossen wird
let cosLoading = null;
function loadCosmos() {
  if (!cosLoading) cosLoading = (async () => {
    cosLoadUi(0.01, tl('Kosmos-Modul', 'Cosmos module'));
    const m = cosMod || (cosMod = await import('./cosmos.js'));
    cosText = cosText || (await import('./cosmostext.js')).COS_TEXT;
    const v = new m.CosmosView($('cosHost'), $('cosLabels'));
    v.onFocus = o => { renderCosInfo(o); document.querySelectorAll('#cosChips [data-cf]').forEach(b => b.classList.toggle('on', b.dataset.cf === o.id)); const b = document.querySelector(`#cosChips [data-cf="${CSS.escape(o.id)}"]`); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); };
    v.onEmptyDouble = () => { const p = v.parentOf(v.focusId); if (p) v.focus(p); };
    v.onFrame = cosTick;
    $('cosChips').innerHTML = COS_CHIPS.map(([id, n]) => `<button data-cf="${esc(id)}">${esc(EN ? COS_CHIPS_EN[id] || n : n)}</button>`).join('');
    try { await v.init('./', cosLoadUi); } catch (e) { v.renderer.domElement.remove(); $('cosLabels').innerHTML = ''; cosLoadUi(null); throw e; }
    cosLoadUi(null);
    cosmos = v; return v;
  })().catch(e => { cosLoading = null; cosLoadUi(null); throw e; });
  return cosLoading;
}
async function openCosmos(focusId) {
  closeViews('cosmos');
  $('cosmos').hidden = false; $('cosMenu').hidden = true; $('btnCosmos').classList.add('on');
  if (!cosmos) $('cosHud').textContent = '';
  try { await loadCosmos(); } catch (e) { console.error(e); toast(tl('Kosmos konnte nicht geladen werden.', 'Could not load the Cosmos view.')); closeCosmos(); return; }
  if ($('cosmos').hidden) return;   // inzwischen geschlossen
  cosmos.setOpts(S.cos); syncCosMenu();
  if (focusId && cosmos.byId.has(focusId)) cosmos.focus(focusId);
  cosmos.start(); renderCosInfo(cosmos.byId.get(cosmos.focusId));
  if (/[?&]debug\b/.test(location.search)) window.cosmos = cosmos;   // nur für Tests
}
function closeCosmos() { $('cosmos').hidden = true; $('btnCosmos').classList.remove('on'); if (cosmos) cosmos.stop(); }
function syncCosMenu() { document.querySelectorAll('#cosMenu [data-co]').forEach(x => { x.checked = !!S.cos[x.dataset.co]; }); }
function cosTick(dist, fo) {
  const t = performance.now(); if (t - cosHudT < 150 || !fo) return; cosHudT = t;
  $('cosHud').innerHTML = `${tl('Fokus', 'Focus')} <b>${esc(fo.name)}</b> · ${tl('Kamera', 'Camera')} ${esc(cosMod.distUnit(dist))} · ${esc(cosMod.lyText(dist).replace('Lichtjahre', 'Lj').replace('light-years', 'ly'))}`;
}
const COS_KIND = EN ? { sun: 'Star', bh: 'Black hole', mw: 'Our galaxy', arm: 'Spiral arm of the Milky Way', gc: 'Globular cluster', group: 'Galaxy group', cluster: 'Galaxy cluster', scl: 'Supercluster', basin: 'Basin of attraction', web: 'Large-scale structure', univ: 'Edge of the observable', region: 'Neighborhood', exoall: 'Planets of other stars', exo: 'Star with planets', star: 'Star', giants: 'over 100 solar radii (selection)' } : { sun: 'Stern', bh: 'Schwarzes Loch', mw: 'Unsere Galaxie', arm: 'Spiralarm der Milchstraße', gc: 'Kugelsternhaufen', group: 'Galaxiengruppe', cluster: 'Galaxienhaufen', scl: 'Superhaufen', basin: 'Einzugsgebiet', web: 'Großräumige Struktur', univ: 'Grenze des Sichtbaren', region: 'Nachbarschaft', exoall: 'Planeten anderer Sterne', exo: 'Stern mit Planeten', star: 'Stern', giants: 'über 100 Sonnenradien (Auswahl)' };
function galType(g) {
  const t = g.t || '', base = /^dSph/.test(t) ? tl('Zwerg-Sphäroidalgalaxie', 'Dwarf spheroidal galaxy') : /^(E|cE|cD)/.test(t) ? tl('Elliptische Galaxie', 'Elliptical galaxy') : /^S0/.test(t) ? tl('Linsenförmige Galaxie', 'Lenticular galaxy') : /^SB|^SAB|^\(R\)SAB/.test(t) ? tl('Balkenspiralgalaxie', 'Barred spiral galaxy') : /^S|^\(R\)S/.test(t) ? tl('Spiralgalaxie', 'Spiral galaxy') : /^I/.test(t) ? tl('Irreguläre Galaxie', 'Irregular galaxy') : '';
  if (base) return base + (t ? ` · ${t.split(' ')[0]}` : '');
  return g.kind === 'host' || (g.m || 0) > 9.3 ? tl('Galaxie', 'Galaxy') : tl('Zwerggalaxie', 'Dwarf galaxy');
}
function solarMass(lg) { const x = Math.pow(10, lg); return x >= 1e15 ? fmtNum(x / 1e15, x < 1e16 ? 1 : 0) + tl(' Billiarden', ' quadrillion') : x >= 1e12 ? fmtNum(x / 1e12, 1) + tl(' Billionen', ' trillion') : x >= 1e9 ? fmtNum(x / 1e9, x < 1e10 ? 1 : 0) + tl(' Milliarden', ' billion') : x >= 1e6 ? fmtNum(x / 1e6, x < 1e7 ? 1 : 0) + tl(' Millionen', ' million') : Math.round(x).toLocaleString(LOC); }
function cosDso(o) {
  const names = [];
  if (o.gal) { const k = o.gal.k, mm = /^m_0*(\d+)$/.exec(k), nn = /^ngc_0*(\d+)$/.exec(k); if (mm) names.push('M' + mm[1]); if (nn) names.push('NGC ' + nn[1]); names.push(o.gal.n); }
  if (o.kind === 'gc') names.push(o.name.replace(/^NGC\s*0*/, 'NGC '));
  if (o.id === 'virgo') names.push('M87');
  return catalog.dso.find(d => names.some(n => n === d.id || n === d.ngc || (d.de && n.startsWith(d.de)) || (d.wde && n.startsWith(d.wde))));
}
// Quellenangaben der Kosmos-Ansicht auf Englisch (gleiche Logik wie in renderCosInfo)
function cosSrcEn(o) {
  return o.cl && o.cl.mcxc ? 'Cluster: X-ray catalog MCXC (Piffaretti et al. 2011): position, mass, radius, luminosity; the violet glow shows the hot gas as a β model (false color), the golden sheen the intracluster light, i.e. stars drifting freely between the galaxies (shape modeled, cf. Zibetti et al. 2005). Galaxies: 2MASS Redshift Survey (Huchra et al. 2012), members moved back from redshift space into the cluster (depth from an NFW profile, modeled). '
      + (o.id === 'virgo' ? 'Plus 1137 members of the Virgo Cluster Catalog (Binggeli et al. 1985) with measured type and brightness; distance 16.5 Mpc (Mei et al. 2007), depth modeled.'
        : o.id === 'fornax' ? 'Plus 564 dwarf galaxies from the Fornax Deep Survey (Venhola et al. 2018) with measured shape, size and brightness; distance 20.0 Mpc (Blakeslee et al. 2009), depth modeled.'
        : 'Faint members below the 2MRS limit modeled down to M_K ≈ ' + fmtNum(cosmos && cosmos.memberMlim != null ? cosmos.memberMlim : -18, 1).replace('-', '−') + ': number from the mass (Lin et al. 2004), brightnesses from a Schechter function with more dwarf galaxies at the faint end (Popesso et al. 2006), types from the morphology–density relation, positions random within the NFW profile.') + ' All galaxies are 3D disks by type, size and axis ratio; spiral arms, bar orientation and unknown orientations are modeled.'
    : o.model3 ? 'Model: computed by us from the galaxy distribution of the 2MASS Redshift Survey (Huchra et al. 2012) and the X-ray catalog MCXC; density weighted by luminosity, the zone behind the Milky Way filled in, flow from linear theory (as in 2M++, Lavaux & Hudson 2011), basins of attraction as watersheds of the potential (smoothing 6 Mpc), superclusters as regions with more than 2.8 times the mean density (smoothing 4 Mpc). Tully et al. (2014) determined Laniakea from measured peculiar velocities instead (Cosmicflows-2); the shape here is an independent recalculation, not a copy. Tool: tools/cosmos_basins.py.'
    : o.kind === 'web' || o.cl || o.kind === 'scl' ? 'Galaxies: 2MASS Redshift Survey (Huchra et al. 2012). Distances from redshift with H₀ = 70 km/s/Mpc; clusters therefore appear stretched along the line of sight (“fingers of God”). In the X-ray clusters (MCXC) the members are moved back into real space. Each galaxy is a 3D disk by type, size (K band) and axis ratio; where the type is missing (41 %), it is filled in statistically.'
    : o.kind === 'univ' ? 'Map: Planck PR3 (ESA/Planck Collaboration), via CDS HiPS, smoothed to 0.25° (tools/cosmos_cmb.py).'
    : o.kind === 'mw' || o.kind === 'arm' || o.kind === 'sun' || o.kind === 'bh' ? 'Milky Way as a model: spiral arms Reid et al. 2019, bar Wegg & Gerhard 2013, disk Bland-Hawthorn & Gerhard 2016, Sun’s distance GRAVITY 2021.'
    : o.model ? 'Position and properties: Local Volume Database v1.1.3 (Pace 2025). Own 3D model, not an image: shape, size (D25), axis ratio and orientation on the sky from the RC3 catalog (de Vaucouleurs et al. 1991), structure from the Hubble type' + (o.id === 'lmc' ? ', inclination van der Marel & Cioni 2001' : o.id === 'm_031' ? ', inclination Corbelli et al. 2010' : o.id === 'm_033' ? ', inclination Corbelli & Schneider 1997' : '') + '. Oriented as seen on the sky from Earth.'
    : o.gx ? 'Position and properties: Local Volume Database v1.1.3 (Pace 2025). Own 3D model, not an image: type, size, axis ratio, star formation (Hα, UV) from the Updated Nearby Galaxy Catalog (Karachentsev et al. 2013) and the LVDB; positions of individual star-forming regions, arms and bars modeled' + (o.gx[4] == null ? ', as is the orientation on the sky' : '') + '.'
    : 'Position and properties: Local Volume Database v1.1.3 (Pace 2025); sizes from Wikipedia angular sizes. Glowing patches show the approximate extent.';
}
function renderCosInfo(o) {
  if (!o || !cosmos) return;
  const M = cosMod, f = cosmos.facts(o), facts = [], g = o.gal;
  const both = k => `${M.lyText(k)} · ${M.distUnit(k)}`;
  if (o.kind === 'exo' || o.kind === 'exoall') return renderExoInfo(o);
  if (o.kind === 'star') return renderStarInfo(o);
  if (o.kind === 'giants') return renderGiantsInfo(o);
  if (o.kind === 'sun') facts.push([tl('Abstand zum Zentrum', 'From the center'), both(f.dGc)]);
  else if (o.kind === 'mw') facts.push([tl('Sonne – Zentrum', 'Sun – center'), both(f.dSun)]);
  else if (!['web', 'univ', 'region'].includes(o.kind)) facts.push([o.id === 'lg' ? tl('Mittelpunkt entfernt', 'Center distance') : ['group', 'scl'].includes(o.kind) ? tl('Zentrum entfernt', 'Center distance') : tl('Entfernung', 'Distance'), o.cl && o.cl.dMeas ? `${M.lyText(o.cl.dMeas)} · ${tl('gemessen', 'measured')}` : both(f.dSun) + (o.cl || (o.kind === 'scl') ? tl(' (aus z)', ' (from z)') : '')]);
  if (g) {
    if (f.dSun < 3000) facts.push([tl('Abstand Milchstraße', 'From the Milky Way'), both(f.dGc)]);
    if (g.D25) facts.push([tl('Durchmesser', 'Diameter'), '≈ ' + M.lyText(g.D25) + ' (D25)']);
    else if (g.D) facts.push([tl('Durchmesser', 'Diameter'), '≈ ' + M.lyText(g.D)]);
    if (g.m) facts.push([tl('Sternmasse', 'Stellar mass'), '≈ ' + solarMass(g.m) + ' M☉']);
    if (g.mv != null) facts.push([tl('Absolute Helligkeit', 'Absolute magnitude'), fmtNum(g.mv, 1) + ' mag']);
    if (g.v != null) facts.push([tl('Radialgeschw.', 'Radial velocity'), `${g.v > 0 ? '+' : ''}${fmtNum(g.v, 0)} km/s`]);
    facts.push([tl('Licht unterwegs', 'Light travel time'), M.lyText(f.dSun).replace('Lichtjahre', 'Jahre').replace('light-years', 'years')]);
  }
  if (o.kind === 'gc') facts.push([tl('Abstand zum Zentrum', 'From the center'), both(f.dGc)]);
  if (o.kind === 'mw') facts.push([tl('Durchmesser', 'Diameter'), tl('82.000–90.000 Lj (D25)', '82,000–90,000 ly (D25)')], [tl('Sterne', 'Stars'), tl('100 bis über 400 Milliarden', '100 to over 400 billion')], [tl('Masse', 'Mass'), tl('≈ 1,5 Billionen M☉', '≈ 1.5 trillion M☉')]);
  if (o.kind === 'bh') facts.push([tl('Masse', 'Mass'), tl('≈ 4,3 Millionen M☉', '≈ 4.3 million M☉')]);
  if (o.kind === 'arm') facts.push([tl('Knick bei', 'Kink at'), `R = ${fmtNum(o.arm.rk, 2)} kpc`], [tl('Steigungswinkel', 'Pitch angle'), `${fmtNum(o.arm.pl, 1)}° / ${fmtNum(o.arm.ph, 1)}°`], [tl('Vermessen', 'Measured'), tl(`Azimut ${o.arm.b0}° bis ${o.arm.b1}°`, `azimuth ${o.arm.b0}° to ${o.arm.b1}°`)]);
  if (o.members) facts.push([tl('Galaxien im Katalog', 'Galaxies in catalog'), fmtNum(o.members, 0)]);
  if (o.cl) {
    const z = o.cl.vFrame / M.C;
    // z wie gemessen (heliozentrisch); die Fluchtgeschwindigkeit für die Entfernung ist um die Bewegung der Milchstraße bereinigt
    facts.push([tl('Rotverschiebung', 'Redshift'), 'z = ' + fmtNum(o.cl.zh ?? z, 4)], [tl('Fluchtgeschw.', 'Recession velocity'), fmtNum(o.cl.vFrame, 0) + tl(' km/s (ohne Bewegung der Milchstraße)', ' km/s (without Milky Way motion)')]);
    if (o.cl.dMeas && !o.cl.real) facts.push([tl('Lage im Modell', 'Position in model'), both(o.cl.dz) + tl(' (Rotverschiebung)', ' (redshift)')]);
    facts.push([tl('Licht unterwegs', 'Light travel time'), fmtNum(M.lookback(z) * 1000, 0) + tl(' Mio. Jahre', ' million years')]);
    const X = o.cl.mcxc;
    if (X) facts.push([tl('Masse (M500)', 'Mass (M500)'), '≈ ' + solarMass(14 + Math.log10(X.m5)) + ' M☉'], ['Radius r500', '≈ ' + M.lyText(X.r5)], [tl('Röntgenleuchtkraft', 'X-ray luminosity'), fmtNum(X.l5, X.l5 < 1 ? 2 : 1) + ' × 10⁴⁴ erg/s'], [tl('Geschw.-Streuung', 'Velocity dispersion'), '≈ ' + fmtNum(X.sig, 0) + tl(' km/s (aus der Masse)', ' km/s (from mass)')]);
    if (o.cl.n2) facts.push([tl('2MRS-Galaxien im Haufen', '2MRS galaxies in cluster'), fmtNum(o.cl.n2, 0)]);
  }
  if (o.model3) {
    const p = o.model3, L = p.L.map(x => x * 1000), ly = k => fmtNum(k * 3261.56 / 1e6, 0);
    facts.push([tl('Ausdehnung (Modell)', 'Extent (model)'), `${L.map(ly).join(' × ')} ${tl('Mio. Lj', 'million ly')} (${p.L.map(x => fmtNum(x, 0)).join(' × ')} Mpc)`]);
    facts.push([tl('Masse (Modell)', 'Mass (model)'), '≈ ' + solarMass(Math.log10(p.M)) + ' M☉']);
    const lit = { lan: tl('Ø ≈ 160 Mpc (520 Mio. Lj), ≈ 10¹⁷ M☉ (Tully et al. 2014)', 'Ø ≈ 160 Mpc (520 million ly), ≈ 10¹⁷ M☉ (Tully et al. 2014)'),
      vsc: tl('Ø 110–200 Mio. Lj je nach Abgrenzung, ≈ 1,5 · 10¹⁵ M☉ (Wikipedia)', 'Ø 110–200 million ly depending on the boundary, ≈ 1.5 · 10¹⁵ M☉ (Wikipedia)') }[o.id];
    if (lit) facts.push([tl('Literatur', 'Literature'), lit]);
    if (p.sink) facts.push([tl('Zentrum der Strömung', 'Center of flow'), both(Math.hypot(...p.sink))]);
    const cn = n => /^A\d/.test(n) ? 'Abell ' + n.slice(1).replace(/^0+/, '') : n === 'FORNAX' ? 'Fornax' : n;
    if (p.mem && p.mem.length) facts.push([tl('Massereichste Haufen', 'Most massive clusters'), p.mem.slice(0, 5).map(cn).join(', ')]);
  } else if (o.kind === 'scl' && !o.cl) facts.push([tl('Ausdehnung', 'Extent'), '≈ ' + M.lyText(o.r * 2)]);
  if (o.kind === 'web') facts.push([tl('Galaxien', 'Galaxies'), o.n ? fmtNum(o.n, 0) : tl('noch nicht geladen', 'not loaded yet')], [tl('Reichweite', 'Range'), '≈ ' + M.lyText(o.r)]);
  if (o.kind === 'univ') facts.push(['Radius', tl('≈ 46 Mrd. Lichtjahre', '≈ 46 billion light-years')], [tl('Temperatur', 'Temperature'), tl('2,725 K', '2.725 K')]);
  const text = cosText[o.id] || (o.kind === 'basin' ? (o.model3 && o.model3.mw ? cosText.basinMw : cosText.basin) : o.kind === 'arm' ? cosText.arm : o.kind === 'gc' ? cosText.gc : '');
  const wiki = o.wiki || (g && g.w) || (o.kind === 'gc' ? o.name : o.kind === 'arm' ? (o.id === 'arm:local' ? 'Orionarm' : 'Spiralarm') : o.kind === 'mw' ? 'Milchstraße' : o.kind === 'sun' ? 'Sonne' : o.kind === 'bh' ? 'Sagittarius A*' : o.kind === 'web' ? 'Filament (Kosmologie)' : g ? g.n : null);
  const dso = cosDso(o);
  const type = g ? galType(g) + (g.h === 'mw' ? tl(' · Begleiter der Milchstraße', ' · satellite of the Milky Way') : g.h === 'm_031' ? tl(' · Begleiter von Andromeda', ' · satellite of Andromeda') : '') : COS_KIND[o.kind] || '';
  const src = EN ? cosSrcEn(o) : o.cl && o.cl.mcxc ? 'Haufen: Röntgenkatalog MCXC (Piffaretti et al. 2011): Lage, Masse, Radius, Leuchtkraft; das violette Leuchten zeigt das heiße Gas als β-Modell (Falschfarbe), der goldene Schein das Intracluster-Licht, also Sterne, die frei zwischen den Galaxien treiben (Form nachgebildet, vgl. Zibetti et al. 2005). Galaxien: 2MASS Redshift Survey (Huchra et al. 2012), die Mitglieder aus dem Rotverschiebungsraum in den Haufen zurückgesetzt (Tiefe nach NFW-Profil, nachgebildet). '
      + (o.id === 'virgo' ? 'Dazu 1137 Mitglieder des Virgo Cluster Catalog (Binggeli et al. 1985) mit gemessenem Typ und Helligkeit; Entfernung 16,5 Mpc (Mei et al. 2007), Tiefe nachgebildet.'
        : o.id === 'fornax' ? 'Dazu 564 Zwerggalaxien der Fornax Deep Survey (Venhola et al. 2018) mit gemessener Form, Größe und Helligkeit; Entfernung 20,0 Mpc (Blakeslee et al. 2009), Tiefe nachgebildet.'
        : 'Lichtschwache Mitglieder unter der 2MRS-Grenze nachgebildet, bis M_K ≈ ' + fmtNum(cosmos && cosmos.memberMlim != null ? cosmos.memberMlim : -18, 1).replace('-', '−') + ': Anzahl aus der Masse (Lin et al. 2004), Helligkeiten nach Schechter-Funktion mit mehr Zwerggalaxien am schwachen Ende (Popesso et al. 2006), Typen nach der Morphologie-Dichte-Beziehung, Lagen zufällig im NFW-Profil.') + ' Alle Galaxien als 3D-Scheiben nach Typ, Größe und Achsenverhältnis; Spiralarme, Balkenlage und unbekannte Ausrichtungen nachgebildet.'
    : o.model3 ? 'Modell: selbst berechnet aus der Galaxienverteilung des 2MASS Redshift Survey (Huchra et al. 2012) und dem Röntgenkatalog MCXC; Dichte nach Leuchtkraft gewichtet, die Zone hinter der Milchstraße aufgefüllt, Strömung nach der linearen Theorie (wie 2M++, Lavaux & Hudson 2011), Einzugsgebiete als Wasserscheiden des Potentials (Glättung 6 Mpc), Superhaufen als Gebiete mit mehr als der 2,8-fachen mittleren Dichte (Glättung 4 Mpc). Tully et al. (2014) bestimmten Laniakea dagegen aus gemessenen Eigenbewegungen (Cosmicflows-2); die Form hier ist eine unabhängige Nachrechnung, keine Kopie. Werkzeug: tools/cosmos_basins.py.'
    : o.kind === 'web' || o.cl || o.kind === 'scl' ? 'Galaxien: 2MASS Redshift Survey (Huchra et al. 2012). Entfernungen aus der Rotverschiebung mit H₀ = 70 km/s/Mpc; deshalb erscheinen Haufen entlang der Sichtlinie gestreckt („Finger Gottes“). In den Röntgenhaufen (MCXC) sind die Mitglieder in den Ortsraum zurückgesetzt. Jede Galaxie ist eine 3D-Scheibe nach Typ, Größe (K-Band) und Achsenverhältnis; wo der Typ fehlt (41 %), ist er statistisch ergänzt.'
    : o.kind === 'univ' ? 'Karte: Planck PR3 (ESA/Planck Collaboration), über CDS-HiPS, auf 0,25° geglättet (tools/cosmos_cmb.py).'
    : o.kind === 'mw' || o.kind === 'arm' || o.kind === 'sun' || o.kind === 'bh' ? 'Milchstraße als Modell: Spiralarme Reid et al. 2019, Balken Wegg & Gerhard 2013, Scheibe Bland-Hawthorn & Gerhard 2016, Sonnenabstand GRAVITY 2021.'
    : o.model ? 'Lage und Kenndaten: Local Volume Database v1.1.3 (Pace 2025). Eigenes 3D-Modell, keine Aufnahme: Form, Größe (D25), Achsenverhältnis und Ausrichtung am Himmel aus dem RC3-Katalog (de Vaucouleurs et al. 1991), Aufbau nach dem Hubble-Typ' + (o.id === 'lmc' ? ', Neigung van der Marel & Cioni 2001' : o.id === 'm_031' ? ', Neigung Corbelli et al. 2010' : o.id === 'm_033' ? ', Neigung Corbelli & Schneider 1997' : '') + '. Von der Erde aus gesehen wie am Himmel ausgerichtet.'
    : o.gx ? 'Lage und Kenndaten: Local Volume Database v1.1.3 (Pace 2025). Eigenes 3D-Modell, keine Aufnahme: Typ, Größe, Achsenverhältnis, Sternentstehung (Hα, UV) aus dem Updated Nearby Galaxy Catalog (Karachentsev et al. 2013) und der LVDB; Lage einzelner Sternentstehungsgebiete, Arme und Balken nachgebildet' + (o.gx[4] == null ? ', ebenso die Ausrichtung am Himmel' : '') + '.'
    : 'Lage und Kenndaten: Local Volume Database v1.1.3 (Pace 2025); Größen aus Wikipedia-Winkelmaßen. Leuchtflecke zeigen die ungefähre Ausdehnung.';
  $('cosInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${!!S.cos.infoOpen}"><h4>${esc(o.name)}</h4><span>${esc(type)}</span>${dso ? `<b class="cosMore" data-ca="sky" data-dso="${esc(dso.id)}" title="${tl('Am Himmel zeigen', 'Show in the sky')}">${tl('Himmel', 'Sky')}</b>` : ''}<b class="cosMore">${S.cos.infoOpen ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody"><p class="orText">${esc(text)}${wiki ? ` <a data-wiki="${esc(wiki)}" role="link">Wikipedia</a>` : ''}</p>` +
    `<p class="muted small">${esc(src)} ${tl('Wischen dreht, zwei Finger zoomen, Tippen fokussiert, Doppeltippen ins Leere geht eine Ebene höher.', 'Swipe to rotate, pinch to zoom, tap to focus, double-tap empty space to go up one level.')}</p></div>`;
  $('cosInfo').dataset.id = o.id; $('cosInfo').classList.toggle('open', !!S.cos.infoOpen);
}
// Sterne als 3D-Modelle (js/stars.js): Kenndaten aus den Infoboxen der englischsprachigen Wikipedia
function starReach(rAu) {   // an Stelle der Sonne: bis zu welcher Planetenbahn?
  const O = [[tl('Merkur', 'Mercury'), 0.387], ['Venus', 0.723], [tl('Erde', 'Earth'), 1], ['Mars', 1.524], ['Jupiter', 5.203], ['Saturn', 9.537]];
  if (rAu < 0.2) return null;
  const k = O.findIndex(([, a]) => rAu < a);
  if (k === 0) return tl('fast bis zur Merkurbahn', 'almost to Mercury’s orbit');
  if (k < 0) return tl('über die Saturnbahn hinaus', 'beyond Saturn’s orbit');
  return tl(`bis zwischen ${O[k - 1][0]}- und ${O[k][0]}bahn`, `between the orbits of ${O[k - 1][0]} and ${O[k][0]}`);
}
function renderStarInfo(o) {
  const M = cosMod, s = o.star, facts = [], dpc = s.d, RKM = 695700, AU = 149597870.7;
  const n = (x, d) => fmtNum(x, d ?? (x < 0.1 ? 4 : x < 10 ? 2 : x < 100 ? 1 : 0));
  facts.push([tl('Entfernung', 'Distance'), `${M.lyText(dpc / 1000)} · ${fmtNum(dpc, dpc < 10 ? 2 : dpc < 100 ? 1 : 0)} pc`]);
  const rng = s.Rlo && s.Rhi ? ` (${n(s.Rlo)}–${n(s.Rhi)})` : '', km = s.R * RKM, rAu = km / AU;
  facts.push([tl('Radius', 'Radius'), `${n(s.R)}${rng} R☉ · ` + (rAu >= 0.1 ? `${fmtNum(rAu, rAu < 10 ? 2 : 1)} ${tl('AE', 'au')}` : `${fmtNum(+km.toPrecision(3), 0)} km`) + (s.q ? tl(' (Äquator)', ' (equator)') : '')]);
  if (s.q) facts.push([tl('Polradius', 'Polar radius'), `${n(s.R * s.q)} R☉`]);
  facts.push([tl('Temperatur', 'Temperature'), s.Tp ? tl(`Pol ${fmtNum(s.Tp, 0)} K, Äquator ${fmtNum(s.T, 0)} K`, `pole ${fmtNum(s.Tp, 0)} K, equator ${fmtNum(s.T, 0)} K`) : s.Tlo ? `${fmtNum(s.Tlo, 0)}–${fmtNum(s.Thi, 0)} K` : `${fmtNum(s.T, 0)} K`]);
  facts.push([tl('Spektraltyp', 'Spectral type'), s.sp]);
  if (s.L) facts.push([tl('Leuchtkraft', 'Luminosity'), `${n(s.L, s.L < 0.1 ? 4 : s.L < 100 ? 1 : 0)} L☉`]);
  if (s.M) facts.push([tl('Masse', 'Mass'), `${n(s.M)} M☉`]);
  const reach = starReach(rAu); if (reach) facts.push([tl('An Stelle der Sonne', 'In place of the Sun'), reach]);
  facts.push([tl('Licht unterwegs', 'Light travel time'), fmtNum(dpc * 3.26156, dpc < 10 ? 1 : 0) + tl(' Jahre', ' years')]);
  let body = '';
  if (o.sys && cosmos.exo) body = `<p class="muted small">${tl('Planeten (NASA Exoplanet Archive):', 'Planets (NASA Exoplanet Archive):')}</p><div class="exoList">${o.sys[10].map(p => exoPlanet(p, cosmos.exo)).join('')}</div>`;
  const text = o.note ? o.note[EN ? 1 : 0] : '';
  const src = tl('Kenndaten: englischsprachige Wikipedia, Infobox des Sterns (Stand 1.1.2027, dort mit Primärquellen); Entfernung aus der Parallaxe. Bei pulsierenden Riesen ohne scharfe Oberfläche schwankt der Radius stark. Das Modell ist eine eigene Darstellung, keine Aufnahme: Größe, Abplattung, Farbe (aus der Temperatur, Sättigung verstärkt) und Randverdunklung nach den Kenndaten; Konvektionszellen, Flecken, Leuchtschein, Korona und Gashüllen gestaltet nach dem Sterntyp. Neonorange beschriftet sind Sterne über 100 Sonnenradien, damit man sie findet; das ist eine Hervorhebung, nicht die Farbe des Sterns.',
    'Data: English Wikipedia, the star’s infobox (as of 1 Jan 2027, with primary sources there); distance from the parallax. For pulsating giants without a sharp surface the radius varies strongly. The model is our own rendering, not an image: size, flattening, color (from the temperature, saturation enhanced) and limb darkening follow the data; convection cells, spots, glow, corona and gas envelopes are styled by star type. Stars over 100 solar radii are labeled in neon orange so they are easy to find; this is a highlight, not the star’s color.');
  $('cosInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${!!S.cos.infoOpen}"><h4>${esc(o.name)}</h4><span>${esc(COS_KIND.star + (o.giant ? tl(' · über 100 Sonnenradien', ' · over 100 solar radii') : ''))}</span><b class="cosMore">${S.cos.infoOpen ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody"><p class="orText">${esc(text)}${o.wiki ? ` <a data-wiki="${esc(o.wiki)}" role="link">Wikipedia</a>` : ''}</p>${body}` +
    `<p class="muted small">${esc(src)} ${tl('Wischen dreht, zwei Finger zoomen, Tippen fokussiert, Doppeltippen ins Leere geht eine Ebene höher.', 'Swipe to rotate, pinch to zoom, tap to focus, double-tap empty space to go up one level.')}</p></div>`;
  $('cosInfo').dataset.id = o.id; $('cosInfo').classList.toggle('open', !!S.cos.infoOpen);
}
// Größte Sterne: die Sterne über 100 Sonnenradien aus js/stars.js, nach Größe; Antippen fliegt hin
function renderGiantsInfo(o) {
  const M = cosMod, G = cosmos.objs.filter(x => x.giant).sort((a, b) => b.star.R - a.star.R);
  const near = G.reduce((a, b) => b.star.d < a.star.d ? b : a, G[0]), big = G[0];
  const facts = [[tl('Sterne', 'Stars'), String(G.length)], [tl('Größter', 'Largest'), `${big.name} · ${fmtNum(big.star.R, 0)} R☉`], [tl('Nächster', 'Nearest'), `${near.name} · ${M.lyText(near.star.d / 1000)}`]];
  const list = G.map((x, i) => `<div class="exoPl" data-cf="${esc(x.id)}" role="button" tabindex="0"><b>${i + 1}</b><span>${esc(x.name)} · ${fmtNum(x.star.R, 0)} R☉</span><span class="muted">${esc(x.star.sp)} · ${x.star.Tlo ? fmtNum(x.star.Tlo, 0) + '–' + fmtNum(x.star.Thi, 0) : fmtNum(x.star.T, 0)} K · ${esc(M.lyText(x.star.d / 1000))}</span></div>`).join('');
  const text = tl('Die Sterne unserer Auswahl mit mehr als 100 Sonnenradien, zum Auffinden neonorange beschriftet. Ausgewählt nach Größe, nicht nach Leuchtkraftklasse: Dabei sind Riesen (Klasse III, z. B. Mira), Überriesen (I, z. B. Beteigeuze) und Hyperriesen (0, z. B. Rho Cassiopeiae), fast alle am Ende ihres Lebens. Ihre Radien sind unsicher, weil sie keine scharfe Oberfläche haben. Sie bilden keine Gruppe: Sie liegen nah bei der Sonne, weil man nur hier ihren Radius messen kann (genaue Entfernung und Interferometrie); in der ganzen Milchstraße gibt es viel mehr, vor allem in den Spiralarmen. Einzige Ausnahme ist WOH G64 in der Großen Magellanschen Wolke. Antippen fliegt zum Stern.',
    'The stars in our selection larger than 100 solar radii, labeled in neon orange so they are easy to find. Chosen by size, not by luminosity class: they include giants (class III, e.g. Mira), supergiants (I, e.g. Betelgeuse) and hypergiants (0, e.g. Rho Cassiopeiae), almost all near the end of their lives. Their radii are uncertain because they have no sharp surface. They are not a group: they lie close to the Sun because only here can their radius be measured (precise distance and interferometry); the whole Milky Way holds many more, mostly in the spiral arms. The only exception is WOH G64 in the Large Magellanic Cloud. Tap to fly to a star.');
  const src = tl('Kenndaten: englischsprachige Wikipedia, Infoboxen der Sterne (Stand 1.1.2027, dort mit Primärquellen). Die Neonfarbe ist eine Hervorhebung, nicht die Farbe der Sterne.', 'Data: English Wikipedia, the stars’ infoboxes (as of 1 Jan 2027, with primary sources there). The neon color is a highlight, not the stars’ color.');
  $('cosInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${!!S.cos.infoOpen}"><h4>${esc(o.name)}</h4><span>${esc(COS_KIND.giants)}</span><b class="cosMore">${S.cos.infoOpen ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody"><p class="orText">${esc(text)}</p><div class="exoList">${list}</div>` +
    `<p class="muted small">${esc(src)} ${tl('Wischen dreht, zwei Finger zoomen, Tippen fokussiert, Doppeltippen ins Leere geht eine Ebene höher.', 'Swipe to rotate, pinch to zoom, tap to focus, double-tap empty space to go up one level.')}</p></div>`;
  $('cosInfo').dataset.id = o.id; $('cosInfo').classList.toggle('open', !!S.cos.infoOpen);
}
// Exoplaneten: Daten aus dem NASA Exoplanet Archive (data/cosmos/exo.json, siehe tools/cosmos_exo.py)
const M_JUP = 317.83, R_JUP = 11.209;
function exoPlanet(p, ex) {
  const [l, mi, yr, fi, per, a, r, m, mp, teq, ecc, contro, calc] = p, part = [];
  if (m != null) { const pre = mp === 2 || calc & 4 ? '≈ ' : '', mm = m >= 50 ? fmtNum(m / M_JUP, m / M_JUP < 10 ? 2 : 1) + ' Mᴊ' : fmtNum(m, m < 10 ? 2 : 1) + ' M⊕'; part.push(pre + mm + (mp === 1 ? ' (min.)' : '')); }
  if (r != null) part.push((calc & 1 ? '≈ ' : '') + (r >= 6 ? fmtNum(r / R_JUP, 2) + ' Rᴊ' : fmtNum(r, 2) + ' R⊕'));
  const orb = [];
  if (per != null) orb.push(per < 2 ? fmtNum(per * 24, 1) + ' h' : per < 1000 ? fmtNum(per, per < 10 ? 2 : 1) + tl(' Tage', ' days') : fmtNum(per / 365.25, per < 36525 ? 1 : 0) + tl(' Jahre', ' years'));
  if (a != null) orb.push(fmtNum(a, a < 0.1 ? 3 : a < 10 ? 2 : 0) + tl(' AE', ' AU'));
  if (teq != null) orb.push((calc & 2 ? '≈ ' : '') + fmtNum(teq, 0) + ' K');
  if (ecc) orb.push('e = ' + fmtNum(ecc, 2));
  const meth = (EN ? ex.meth[mi] : cosMod.METH_DE[ex.meth[mi]]) || ex.meth[mi];
  return `<div class="exoPl"><b>${esc(l)}</b><span>${esc(part.join(' · ') || tl('Masse/Radius unbekannt', 'mass/radius unknown'))}</span><span>${esc(orb.join(' · '))}</span>` +
    `<span class="muted">${yr} · ${esc(meth)} · ${esc(ex.fac[fi])}${contro ? tl(' · <i>umstritten</i>', ' · <i>disputed</i>') : ''}</span></div>`;
}
function renderExoInfo(o) {
  const M = cosMod, ex = cosmos.exo, facts = [], dt = EN ? ex.date : ex.date.split('-').reverse().join('.');
  let type = COS_KIND[o.kind], body = '', text = '', wiki = o.wiki;
  if (o.kind === 'exoall') {
    const near = ex.sys[0], far = ex.sys[ex.sys.length - 1], fam = M.EXO_FAMOUS[near[0]];
    facts.push([tl('Bestätigte Planeten', 'Confirmed planets'), fmtNum(ex.n, 0)], [tl('Sterne im Bild', 'Stars shown'), fmtNum(ex.sys.length, 0)], [tl('Stand', 'As of'), dt],
      [tl('Nächstes System', 'Nearest system'), `${fam ? fam[0] : near[0]} · ${M.lyText(near[3] / 1000)}`], [tl('Fernstes System', 'Farthest system'), `${far[0]} · ${M.lyText(far[3] / 1000)}`]);
    body = `<div class="solFacts">${Object.entries(ex.methN).map(([k, v]) => `<div><span class="k">${esc((EN ? k : M.METH_DE[k]) || k)}</span><b>${fmtNum(v, 0)}</b></div>`).join('')}</div>`;
    text = cosText.exoall;
  } else {
    const [, , , d, sp, teff, ms, rs, vm, ns, P] = o.sys;
    const first = P.reduce((x, p) => p[2] < x[2] ? p : x, P[0]);
    facts.push([tl('Entfernung', 'Distance'), `${M.lyText(d / 1000)} · ${fmtNum(d, d < 10 ? 2 : d < 100 ? 1 : 0)} pc`], [tl('Planeten', 'Planets'), String(P.length)]);
    const st = [sp, teff ? fmtNum(teff, 0) + ' K' : '', ms ? fmtNum(ms, 2) + ' M☉' : '', rs ? fmtNum(rs, 2) + ' R☉' : ''].filter(Boolean);
    if (st.length) facts.push([tl('Stern', 'Star'), st.join(' · ')]);
    if (ns > 1) facts.push([tl('Sterne im System', 'Stars in system'), String(ns)]);
    if (vm != null) facts.push([tl('Helligkeit', 'Brightness'), 'V = ' + fmtNum(vm, 1) + ' mag' + (vm <= 6 ? tl(' · bloßes Auge', ' · naked eye') : '')]);
    facts.push([tl('Erste Entdeckung', 'First discovery'), `${first[2]} · ${(EN ? '' : M.METH_DE[ex.meth[first[1]]]) || ex.meth[first[1]]}`]);
    if (d < 1000) facts.push([tl('Licht unterwegs', 'Light travel time'), fmtNum(d * 3.26156, d < 10 ? 1 : 0) + tl(' Jahre', ' years')]);
    body = `<div class="exoList">${P.map(p => exoPlanet(p, ex)).join('')}</div>`;
    text = cosText[o.id] || cosText.exo;
  }
  const src = tl(`Daten: NASA Exoplanet Archive (Caltech/IPAC), Tabelle „Planetary Systems Composite Parameters“, Stand ${dt}; nur bestätigte Planeten, ${fmtNum(ex.noDist, 0)} ohne Entfernungsangabe fehlen. „≈“: vom Archiv berechnet statt gemessen, „min.“: Mindestmasse. Der Punkt markiert den Stern; die Planeten sind in diesem Maßstab unsichtbar klein.`,
    `Data: NASA Exoplanet Archive (Caltech/IPAC), table “Planetary Systems Composite Parameters”, as of ${dt}; confirmed planets only, ${fmtNum(ex.noDist, 0)} without a distance are missing. “≈”: computed by the archive rather than measured, “min.”: minimum mass. The dot marks the star; at this scale the planets are invisibly small.`);
  $('cosInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${!!S.cos.infoOpen}"><h4>${esc(o.name)}</h4><span>${esc(type)}</span><b class="cosMore">${S.cos.infoOpen ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody"><p class="orText">${esc(text)}${wiki ? ` <a data-wiki="${esc(wiki)}" role="link">Wikipedia</a>` : ''}</p>${body}` +
    `<p class="muted small">${esc(src)} ${tl('Wischen dreht, zwei Finger zoomen, Tippen fokussiert, Doppeltippen ins Leere geht eine Ebene höher.', 'Swipe to rotate, pinch to zoom, tap to focus, double-tap empty space to go up one level.')}</p></div>`;
  $('cosInfo').dataset.id = o.id; $('cosInfo').classList.toggle('open', !!S.cos.infoOpen);
}
function bindCosmos() {
  $('cosChips').onclick = e => { const b = e.target.closest('[data-cf]'); if (b && cosmos) cosmos.focus(b.dataset.cf); };
  $('cosMenuBtn').onclick = e => { e.stopPropagation(); $('cosMenu').hidden = !$('cosMenu').hidden; };
  $('cosHost').addEventListener('pointerdown', () => { $('cosMenu').hidden = true; });
  menuKit($('cosMenu'), { title: tl('Ebenen', 'Layers'), btn: $('cosMenuBtn'), commit: () => {
    const o = {}; $('cosMenu').querySelectorAll('.tg[data-co]').forEach(x => { o[x.dataset.co] = x.checked; }); S.cos = { ...S.cos, ...o }; save(); cosmos && cosmos.setOpts(S.cos); } });
  $('cosMenu').onchange = e => { const k = e.target.dataset.co; if (!k) return; S.cos = { ...S.cos, [k]: e.target.checked }; save(); cosmos && cosmos.setOpts(S.cos); };
  $('cosInfo').onclick = e => {
    const cf = e.target.closest('[data-cf]'); if (cf && cosmos) { cosmos.focus(cf.dataset.cf); return; }
    const a = e.target.closest('[data-ca]');
    if (!a) { if (e.target.closest('[data-ci]')) { S.cos = { ...S.cos, infoOpen: !S.cos.infoOpen }; save(); renderCosInfo(cosmos && cosmos.byId.get($('cosInfo').dataset.id)); $('cosInfo').scrollTop = 0; } return; }
    if (a.dataset.ca === 'sky') { closeCosmos(); select({ kind: 'dso', id: a.dataset.dso }, true); }
  };
}
// ---------- Sonnen: Größenvergleich der Sterne (js/suns.js) ----------
let sunMod = null, suns = null, sunLoading = null;
const sunName = s => EN ? s.en : s.de;
const sunR = R => fmtNum(R, R < 0.1 ? 4 : R < 10 ? 2 : R < 100 ? 1 : 0) + ' R☉';
const PLAY_I = '<svg viewBox="0 0 24 24"><path d="m8 5 11 7-11 7z"/></svg>', PAUSE_I = '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z"/></svg>';
function loadSuns() {
  if (!sunLoading) sunLoading = (async () => {
    const m = sunMod || (sunMod = await import('./suns.js'));
    const v = new m.SunsView($('sunHost'), $('sunLabels'), { frame: $('sunFrame'), scale: $('sunScale'), scaleText: b => {
      const t = b.au ? `${fmtNum(b.au, 0)} ${tl('AE', 'au')}` : b.km >= 1e6 ? `${fmtNum(b.km / 1e6, 0)} ${tl('Mio. km', 'million km')}` : `${fmtNum(b.km, 0)} km`;
      const r = b.km / 695700; $('sunScale').firstChild.innerHTML = `<b>${esc(t)}</b> · ${esc(fmtNum(+r.toPrecision(r < 1 ? 2 : 3), r < 0.01 ? 4 : r < 1 ? 2 : 0))} R☉`; } });
    v.setLabels(s => [sunName(s), sunR(s.R) + (s.q ? tl(' · abgeplattet', ' · flattened') : '')]);
    $('sunChips').innerHTML = m.ORDER.map(s => `<button data-sf="${esc(s.id)}">${esc(sunName(s))}</button>`).join('');
    v.onFocus = (s, i) => {
      renderSunInfo(s, i);
      document.querySelectorAll('#sunChips [data-sf]').forEach(b => b.classList.toggle('on', b.dataset.sf === s.id));
      const b = document.querySelector(`#sunChips [data-sf="${CSS.escape(s.id)}"]`); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      const F = $('sunFrame'); F.classList.remove('lock'); void F.offsetWidth; F.classList.add('lock');
    };
    v.onTour = on => { $('sunPlay').classList.toggle('on', on); $('sunPlay').innerHTML = on ? PAUSE_I : PLAY_I; $('sunPlay').title = on ? tl('Rundflug anhalten', 'Pause tour') : tl('Rundflug', 'Tour'); };
    suns = v; return v;
  })().catch(e => { sunLoading = null; throw e; });
  return sunLoading;
}
async function openSuns(id) {
  closeViews('suns');
  $('suns').hidden = false; $('btnSuns').classList.add('on');
  try { await loadSuns(); } catch (e) { console.error(e); toast(tl('Die Sonnen-Ansicht konnte nicht geladen werden.', 'Could not load the Suns view.')); closeSuns(); return; }
  if ($('suns').hidden) return;
  if (id) suns.goId(id);
  suns.start();
  if (/[?&]debug\b/.test(location.search)) window.sunsView = suns;   // nur für Tests
}
function closeSuns() { $('suns').hidden = true; $('btnSuns').classList.remove('on'); if (suns) suns.stop(); }
function renderSunInfo(s, i) {
  const n = (x, d) => fmtNum(x, d ?? (x < 0.1 ? 4 : x < 10 ? 2 : x < 100 ? 1 : 0)), km = s.R * 695700, rAu = km / 149597870.7, N = sunMod.ORDER.length;
  const big = x => x >= 1e9 ? fmtNum(x / 1e9, 1) + tl(' Mrd.', ' billion') : x >= 1e6 ? fmtNum(x / 1e6, x < 1e7 ? 1 : 0) + tl(' Mio.', ' million') : fmtNum(+x.toPrecision(3), 0);
  const facts = [[tl('Radius', 'Radius'), `${n(s.R)}${s.Rlo && s.Rhi ? ` (${n(s.Rlo)}–${n(s.Rhi)})` : ''} R☉` + (s.q ? tl(' (Äquator)', ' (equator)') : '')],
    [tl('In Kilometern', 'In kilometres'), km >= 1e7 ? `${fmtNum(km / 1e6, km < 1e8 ? 1 : 0)} ${tl('Mio. km', 'million km')}` : `${fmtNum(+km.toPrecision(3), 0)} km`]];
  if (s.R >= 1.5) facts.push([tl('Volumen', 'Volume'), tl(`${big(s.R ** 3)} Sonnen`, `${big(s.R ** 3)} Suns`)]);
  else if (s.R < 0.7) facts.push([tl('Sonne im Vergleich', 'Sun by comparison'), tl(`${n(1 / s.R, 1)}-facher Radius`, `${n(1 / s.R, 1)} × the radius`)]);
  if (s.R < 0.05) facts.push([tl('In Erdradien', 'In Earth radii'), `${fmtNum(km / 6371, 2)} R⊕`]);
  const reach = starReach(rAu); if (reach) facts.push([tl('An Stelle der Sonne', 'In place of the Sun'), reach]);
  facts.push([tl('Temperatur', 'Temperature'), s.Tp ? tl(`Pol ${fmtNum(s.Tp, 0)} K, Äquator ${fmtNum(s.T, 0)} K`, `pole ${fmtNum(s.Tp, 0)} K, equator ${fmtNum(s.T, 0)} K`) : s.Tlo ? `${fmtNum(s.Tlo, 0)}–${fmtNum(s.Thi, 0)} K` : `${fmtNum(s.T, 0)} K`]);
  facts.push([tl('Spektraltyp', 'Spectral type'), s.sp]);
  if (s.M) facts.push([tl('Masse', 'Mass'), `${n(s.M)} M☉`]);
  if (s.L) facts.push([tl('Leuchtkraft', 'Luminosity'), `${n(s.L, s.L < 0.1 ? 4 : s.L < 100 ? 1 : 0)} L☉`]);
  const ly = s.d * 3.26156;
  facts.push([tl('Entfernung', 'Distance'), s.d ? `${ly < 10 ? fmtNum(ly, 2) : fmtNum(+ly.toPrecision(3), 0)} ${tl('Lichtjahre', 'light-years')}` : tl('8,3 Lichtminuten', '8.3 light-minutes')]);
  const note = s.id === 'sun' ? tl('Unser Stern, ein gelber Zwerg, und Ausgangspunkt des Vergleichs. Herauszoomen zeigt die größeren Sterne, hineinzoomen die kleineren.', 'Our star, a yellow dwarf, and the starting point of the comparison. Zoom out for the larger stars, zoom in for the smaller ones.')
    : (sunMod.STAR_NOTES[s.id] || [])[EN ? 1 : 0] || '';
  const src = tl('Kenndaten: englischsprachige Wikipedia, Infoboxen der Sterne (Stand 1.1.2027, dort mit Primärquellen). Alle Sterne im richtigen Größenverhältnis um einen gemeinsamen Mittelpunkt. Als Kugel erscheint nur der aktuelle Stern; beim Herauszoomen löst er sich in seinen Umriss auf, die kleineren bleiben als verblassende Ringe stehen, die Sonne als goldener Ring oder Zielmarke. Schnell rotierende Sterne sind abgeplattet und haben einen elliptischen Umriss (z. B. Altair: Äquator 2,01, Pole 1,57 Sonnenradien). Das zeigt nur die Größe, nicht die Lage der Sterne im All. Die Oberflächen sind eine eigene Darstellung, keine Aufnahmen; Drehung und Zellbewegung sind gestaltet und stark beschleunigt. Sterne kleiner als ein Bildpunkt erscheinen als Lichtpunkt. Bei pulsierenden Riesen ohne scharfe Oberfläche schwankt der Radius stark.',
    'Data: English Wikipedia, the stars’ infoboxes (as of 1 Jan 2027, with primary sources there). All stars are shown at the correct relative size around a common center. Only the current star appears as a sphere; when zooming out it dissolves into its outline, the smaller ones remain as fading rings, the Sun as a golden ring or target mark. Fast rotators are flattened and have an elliptical outline (e.g. Altair: equator 2.01, poles 1.57 solar radii). This shows only size, not where the stars are in space. The surfaces are our own rendering, not images; rotation and cell motion are styled and strongly sped up. Stars smaller than a pixel appear as a point of light. For pulsating giants without a sharp surface the radius varies strongly.');
  const open = !!S.suns.infoOpen;
  $('snInfo').innerHTML = `<div class="solHead cosHead" data-ci role="button" aria-expanded="${open}"><h4>${esc(sunName(s))}</h4><span>${esc(tl(`Stern · ${i + 1} von ${N} nach Größe`, `Star · ${i + 1} of ${N} by size`))}</span><b class="cosMore">${open ? tl('Weniger ▾', 'Less ▾') : tl('Mehr ▴', 'More ▴')}</b></div>` +
    `<div class="solFacts">${facts.map(([k, v]) => `<div><span class="k">${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` +
    `<div class="cosBody"><p class="orText">${esc(note)} <a data-wiki="${esc(s.wde)}" role="link">Wikipedia</a></p>` +
    `<p class="muted small">${esc(src)} ${tl('Herauszoomen (zwei Finger, Mausrad, Wischen nach oben oder −) zeigt den nächstgrößeren Stern, hineinzoomen den nächstkleineren; ▶ startet den Rundflug bis zum größten.', 'Zoom out (pinch, mouse wheel, swipe up or −) for the next larger star, zoom in for the next smaller one; ▶ starts a tour up to the largest.')}</p></div>`;
  $('snInfo').dataset.id = s.id; $('snInfo').classList.toggle('open', open);
}
function bindSuns() {
  $('sunChips').onclick = e => { const b = e.target.closest('[data-sf]'); if (b && suns) suns.goId(b.dataset.sf); };
  $('sunIn').onclick = () => suns && suns.step(-1);
  $('sunOut').onclick = () => suns && suns.step(1);
  $('sunPlay').onclick = () => suns && suns.toggleTour();
  $('snInfo').onclick = e => {
    if (!e.target.closest('[data-ci]') || !suns) return;
    S.suns = { ...S.suns, infoOpen: !S.suns.infoOpen }; save();
    const i = suns.idx(); renderSunInfo(sunMod.ORDER[i], i); $('snInfo').scrollTop = 0;
  };
}
// Teleskopbild der Planeten in der Himmelskarte
function planetLayers() {
  if (!frame || sky.view.fov > 8) return null;
  const B = sky.getBasis(), out = new Map();
  for (const b of bodies) {
    if (!hasModel(b.id) || S.filter[b.cat] === false) continue;
    const p = sky.proj(b.v); if (!p || !sky.onScreen(p, 100)) continue;
    if (!p3d) { ensure3D(); return null; }
    const def = p3d.BODIES[b.id], distKm = b.dist * 149597870.7, pxPerR = sky.scale * def.r / distKm;
    if (pxPerR < 2.5) continue;
    if (!skyPR) skyPR = new p3d.SkyPlanetRenderer();
    const sys = skyPR.system(b.id);
    if (!sys._t || Math.abs(sys._t - now().getTime()) > 20000) { prepSystem(sys, now()); sys._t = now().getTime(); }
    const dpr = Math.min(2, sky.dpr || 1), up = frame.enuToEqj(B.u);
    const c = skyPR.render(sys, up, pxPerR * dpr, sky.W * dpr, sky.H * dpr);
    // Kopie, damit mehrere Körper gleichzeitig möglich sind
    const cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0);
    out.set(b.id, { canvas: cv, w: sky.W, h: sky.H, rpx: pxPerR });
  }
  return out.size ? out : null;
}

// ---------- Bahnverlauf ----------
function updateTrack() {
  if (!S.track || !selected || selected.ref.kind !== 'body') { sky.track = null; return; }
  const body = bodies.find(b => b.id === selected.ref.id); if (!body) return;
  const t = now().getTime(), tr = sky.track;
  if (tr && tr.id === body.id && Math.abs(t - tr.t0) < (tr.to - tr.from) / 120) return;
  const mo = body.minor ? minorList.find(o => 'minor:' + o.id === body.id) : null;
  sky.track = computeTrack(body, mo, new Date(t), frame.obs); dirty = true;
}

// ---------- Menüs (☰) ----------
// Kopf mit Titel, Zähler und Leuchtleiste (ein Segment je Ebene in ihrer Farbe), darunter „Alle an“ / „Alle aus“.
// Zum Gesamtschalter gehören alle Zeilenschalter außer [data-solo] (Darstellung statt Ebene) und ausgeblendeten Zeilen.
// commit(on) übernimmt den neuen Stand aller Schalter auf einmal; die Schalter kippen dabei als Welle nacheinander.
function menuKit(menu, { title, commit, btn, before }) {
  const kit = document.createElement('div'); kit.className = 'mkit';
  kit.innerHTML = `<div class="mhead"><span class="mtitle">${title}</span><span class="mcount"></span></div><div class="mticks" aria-hidden="true"></div>
    <div class="mall" role="group" aria-label="${tl('Alle Ebenen', 'All layers')}"><button type="button" data-all="1"><i></i>${tl('Alle an', 'All on')}</button><button type="button" data-all="0"><i></i>${tl('Alle aus', 'All off')}</button></div>`;
  menu.insertBefore(kit, before || menu.firstChild);
  const items = () => [...menu.querySelectorAll('.frow .tg:not([data-solo])')].filter(x => !x.closest('.frow').hidden);
  const color = x => { const w = x.closest('.frow').querySelector('.sw'); if (!w || w.classList.contains('trk')) return '#ffb547'; const c = w.style.background; return /gradient/.test(c) ? c : c || '#46d6e6'; };
  const sync = () => {
    const xs = items(), on = xs.filter(x => x.checked).length, tk = kit.querySelector('.mticks');
    kit.querySelector('.mcount').innerHTML = `<b>${on}</b> / ${xs.length} ${tl('an', 'on')}`;
    if (tk.childElementCount !== xs.length) tk.innerHTML = xs.map((x, i) => { const c = color(x); return `<i style="--i:${i};--c:${c};--g:${/gradient/.test(c) ? '#46d6e6' : c}"></i>`; }).join('');
    xs.forEach((x, i) => tk.children[i].classList.toggle('on', x.checked));
    kit.querySelector('[data-all="1"]').classList.toggle('on', on === xs.length);
    kit.querySelector('[data-all="0"]').classList.toggle('on', on === 0);
    kit.querySelector('[data-all="1"]').setAttribute('aria-pressed', on === xs.length); kit.querySelector('[data-all="0"]').setAttribute('aria-pressed', on === 0);
    [...menu.querySelectorAll('.frow,.fhead')].forEach((r, i) => r.style.setProperty('--i', i));
  };
  kit.querySelector('.mall').onclick = e => {
    const b = e.target.closest('[data-all]'); if (!b) return;
    const on = b.dataset.all === '1';
    menu.classList.remove('wave'); void menu.offsetWidth; menu.classList.add('wave');
    clearTimeout(menu.waveT); menu.waveT = setTimeout(() => menu.classList.remove('wave'), 1200);
    items().forEach(x => { x.checked = on; });
    commit(on); sync();
  };
  menu.addEventListener('change', sync);
  const shown = () => { if (btn) { btn.classList.toggle('on', !menu.hidden); btn.setAttribute('aria-expanded', !menu.hidden); } if (!menu.hidden) sync(); };
  new MutationObserver(shown).observe(menu, { attributes: true, attributeFilter: ['hidden'] }); shown();
  return { sync };
}

// ---------- Filter ----------
let filterKit = null;
function syncFilterHeads() {
  $('filterList').querySelectorAll('[data-group]').forEach(h => {
    const cs = CATS.filter(c => c.group === h.dataset.group), on = cs.filter(c => S.filter[c.id]).length;
    h.checked = on === cs.length; h.indeterminate = on > 0 && on < cs.length;
    const n = h.closest('.fhead').querySelector('.gcount'); if (n) n.textContent = `${on}/${cs.length}`;
  });
}
function filterApplied() {
  save(); dirty = true; cardKey = null;
  if (scene && !$('scene3d').hidden) scene.setSky(frame, catalog, bodies.filter(b => S.filter[b.cat] !== false));
}
function buildFilter() {
  const groups = [...new Set(CATS.map(c => c.group))];
  const count = c => c === 'star' ? catalog.stars.filter(s => s[2] <= 6.5).length
    : ['cluster', 'nebula', 'galaxy'].includes(c) ? catalog.dso.filter(d => dsoCat(d.type) === c).length
    : bodies.filter(b => b.cat === c).length;
  const row = (attr, on, color, name, n = '') => `<label class="frow"><span class="sw${color ? '' : ' trk'}"${color ? ` style="background:${color}"` : ''}></span><span>${name}</span>${n}<input type="checkbox" class="tg" ${attr} ${on ? 'checked' : ''}></label>`;
  $('filterList').innerHTML = groups.map(g => `<div class="fgroup"><label class="fhead"><b>${esc(g)}</b><span class="gcount"></span><input type="checkbox" class="tg" data-group="${esc(g)}"></label>` +
    CATS.filter(c => c.group === g).map(c => row(`data-cat="${c.id}"`, S.filter[c.id], c.color, esc(c.name), `<span class="muted small">${count(c.id)}</span>`)).join('') + '</div>').join('') +
    `<div class="fgroup"><div class="fhead"><b>${tl('Anzeige', 'Display')}</b></div>` +
      row('data-opt="track"', S.track, null, tl('Bahnverlauf (gewähltes Objekt)', 'Path (selected object)')) +
      row('data-opt="lines"', S.opts.lines, '#7d8fc9', tl('Sternbildlinien', 'Constellation lines')) +
      row('data-opt="names"', S.opts.names, '#c9d3f0', tl('Beschriftungen', 'Labels')) +
      `<div class="msep">${tl('Bedienung', 'Interaction')}</div>` +
      row('data-opt="open3d" data-solo', S.open3d, '#46d6e6', tl('3D-Modell beim Antippen', '3D model on tap')) + '</div>';
  syncFilterHeads();
  $('filterList').onchange = e => {
    const t = e.target;
    if (t.dataset.cat) S.filter[t.dataset.cat] = t.checked;
    if (t.dataset.opt === 'track') { S.track = t.checked; sky.track = null; updateTrack(); }
    else if (t.dataset.opt === 'open3d') S.open3d = t.checked;
    else if (t.dataset.opt) S.opts[t.dataset.opt] = t.checked;
    if (t.dataset.group) { CATS.filter(c => c.group === t.dataset.group).forEach(c => (S.filter[c.id] = t.checked));
      $('filterList').querySelectorAll('[data-cat]').forEach(x => (x.checked = S.filter[x.dataset.cat])); }
    syncFilterHeads(); filterApplied();
  };
  if (!filterKit) filterKit = menuKit($('filter'), {
    title: tl('Filter', 'Filter'), before: $('filterList'), btn: null,
    commit: on => {
      CATS.forEach(c => (S.filter[c.id] = on)); S.opts.lines = on; S.opts.names = on;
      if (S.track !== on) { S.track = on; sky.track = null; updateTrack(); }
      syncFilterHeads(); filterApplied();
    },
  });
  filterKit.sync();
}

// ---------- Entdecken ----------
let curTab = 'apod', apodDate = null;
function showTab(t) {
  const feeds = { apod: 'apod', mars: 'mars', earth: 'epic' };
  document.querySelectorAll('.tabs button').forEach(b => {
    const off = feeds[b.dataset.tab] && !S.sources[feeds[b.dataset.tab]]; b.hidden = off;
  });
  if (feeds[t] && !S.sources[feeds[t]]) t = 'search';
  curTab = t;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(el => (el.hidden = el.id !== 'tab-' + t));
  if (t === 'apod') loadApod(); if (t === 'mars') loadMars(); if (t === 'earth') loadEarth();
}
function apodVideo(a) {
  const u = a.url || '';
  if (/\.(mp4|webm|mov)(\?|$)/i.test(u)) return `<video class="hero" src="${esc(u)}" controls playsinline preload="metadata"></video>`;
  if (frameable(u)) return `<div class="vwrap"><iframe src="${esc(u)}" title="${esc(a.title)}" allow="fullscreen; picture-in-picture; encrypted-media" sandbox="allow-scripts allow-same-origin allow-presentation" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  return `<p class="muted small">${tl('Heute ein interaktiver Inhalt, der sich nicht in die App einbetten lässt.', 'Today an interactive item that cannot be embedded in the app.')}</p>`;
}
async function loadApod(date) {
  const el = $('tab-apod'); if (date === undefined && el.dataset.loaded) return;
  el.innerHTML = `<div class="loading">${tl('Lade Bild des Tages …', 'Loading Picture of the Day …')}</div>`;
  try {
    const a = await apod(S.nasaKey, date || apodDate);
    apodDate = a.date; el.dataset.loaded = '1';
    const img = a.media_type === 'image' ? a.url : a.thumbnail_url;
    el.innerHTML = `<div class="row"><button id="apPrev">${tl('← Vortag', '← Previous day')}</button><input id="apDate" type="date" value="${esc(a.date)}" max="${new Date().toISOString().slice(0, 10)}"><button id="apNext">${tl('Folgetag →', 'Next day →')}</button></div>
      ${img ? `<img class="hero" src="${esc(img)}" alt="${esc(a.title)}" id="apImg">` : ''}
      ${a.media_type !== 'image' ? apodVideo(a) : ''}
      <h2>${esc(a.title)}</h2><p class="muted small">${esc(a.date)}${a.copyright ? ' · © ' + esc(a.copyright.trim()) : ' · NASA'}</p>
      <p id="apText">${esc(a.explanation)}</p>
      ${EN ? '' : '<p class="small"><button id="apTr">Auf Deutsch übersetzen</button> <span id="apTrNote" class="muted"></span></p>'}
      <p class="small muted">${tl('Über APOD', 'About APOD')}: <a data-wiki="Astronomy Picture of the Day" role="link">Wikipedia</a></p>`;
    if ($('apTr')) $('apTr').onclick = async () => {
      const b = $('apTr'), note = $('apTrNote');
      if (b.dataset.de) { $('apText').textContent = a.explanation; b.textContent = 'Auf Deutsch übersetzen'; delete b.dataset.de; note.textContent = ''; return; }
      b.disabled = true; note.innerHTML = '<span class="spin"></span> übersetze …';
      try { $('apText').textContent = await translateDe(a.explanation); b.dataset.de = '1'; b.textContent = 'Englisches Original'; note.textContent = 'Maschinell übersetzt (MyMemory).'; }
      catch (e) { note.textContent = e.message + ' Später erneut versuchen.'; }
      b.disabled = false;
    };
    const shift = d => { const x = new Date(apodDate + 'T12:00:00'); x.setDate(x.getDate() + d); loadApod(x.toISOString().slice(0, 10)); };
    $('apPrev').onclick = () => shift(-1); $('apNext').onclick = () => shift(1);
    $('apDate').onchange = e => loadApod(e.target.value);
    const im = $('apImg'); if (im) im.onclick = () => openLightbox({ thumb: img, large: a.hdurl || img, title: a.title, desc: a.explanation, credit: a.copyright || 'NASA APOD', date: a.date, link: 'https://apod.nasa.gov' });
  } catch (e) { netError(el, e, () => loadApod(date)); }
}
// Fehler beim Laden aus dem Netz: verständliche Meldung statt „Failed to fetch“, dazu ein Knopf zum erneuten Versuch
function netError(el, e, retry) {
  const offline = e instanceof TypeError || /fetch|network|load failed/i.test(e.message || '');
  const msg = offline ? tl('Keine Verbindung zum NASA-Archiv. Prüfe deine Internetverbindung.', 'Couldn’t reach the NASA archive. Check your internet connection.') : e.message;
  el.innerHTML = `<p class="muted">${esc(msg)}</p><p><button class="accent">${tl('Erneut versuchen', 'Try again')}</button></p>`;
  delete el.dataset.loaded; el.querySelector('button').onclick = retry;
}
async function loadMars() {
  const el = $('tab-mars'); if (el.dataset.loaded) return;
  el.innerHTML = `<div class="loading">${tl('Lade Rover-Aufnahmen …', 'Loading rover images …')}</div>`;
  try {
    const y = new Date().getFullYear() - 2;
    const [a, b] = await Promise.all([nasaSearch('Perseverance rover', { yearStart: y }), nasaSearch('Curiosity rover', { yearStart: y })]);
    a.forEach(x => (x.src = 'Perseverance')); b.forEach(x => (x.src = 'Curiosity'));
    const items = [...a.slice(0, 18), ...b.slice(0, 18)].sort((p, q) => (q.date || '').localeCompare(p.date || ''));
    el.innerHTML = `<p class="muted small">${tl(`Neueste Aufnahmen beider Rover aus dem NASA-Bildarchiv (seit ${y}). Die frühere NASA-Schnittstelle für Rover-Rohbilder ist archiviert.`, `Latest images from both rovers in the NASA image library (since ${y}). NASA’s former API for raw rover images has been archived.`)}</p><div class="gallery"></div>`;
    renderGallery(el.querySelector('.gallery'), items); el.dataset.loaded = '1';
  } catch (e) { netError(el, e, loadMars); }
}
async function loadEarth() {
  const el = $('tab-earth'); if (el.dataset.loaded) return;
  el.innerHTML = `<div class="loading">${tl('Lade EPIC-Aufnahmen …', 'Loading EPIC images …')}</div>`;
  try {
    const items = await epic(S.nasaKey); items.forEach(x => (x.src = 'EPIC'));
    el.innerHTML = `<p class="muted small">${tl(`Die Erde, aufgenommen von der EPIC-Kamera auf DSCOVR – ${items.length} Bilder des letzten verfügbaren Tages.`, `Earth, imaged by the EPIC camera on DSCOVR – ${items.length} images from the latest available day.`)}</p><div class="gallery"></div>`;
    renderGallery(el.querySelector('.gallery'), items); el.dataset.loaded = '1';
  } catch (e) { netError(el, e, loadEarth); }
}

// ---------- Einstellungen ----------
function buildSettings() {
  const groups = [...new Set(SOURCES.map(s => s.group))];
  $('sourceList').innerHTML = `<label class="src"><input type="checkbox" id="comOnly" ${S.comOnly ? 'checked' : ''}><div><b>${tl('Nur kommerziell nutzbare Teleskopbilder', 'Commercially usable telescope images only')}</b><span>${tl('Zeigt nur Durchmusterungen, deren Lizenz auch kommerzielle Nutzung erlaubt (z. B. NASA, ESO und ESA unter CC BY 4.0, SDSS, Legacy Surveys, Gaia). DSS2, Mellinger, Pan-STARRS, 2MASS, WISE und H-alpha bleiben dann aus.', 'Shows only surveys whose licence also allows commercial use (e.g. NASA, ESO and ESA under CC BY 4.0, SDSS, Legacy Surveys, Gaia). DSS2, Mellinger, Pan-STARRS, 2MASS, WISE and H-alpha stay off.')}</span></div></label>` + groups.map(g => `<div class="srcgroup">${esc(g)}</div>` + SOURCES.filter(s => s.group === g).map(s =>
    `<label class="src"><input type="checkbox" data-src="${s.id}" ${S.sources[s.id] ? 'checked' : ''}><div><b>${esc(s.name)}</b><span>${esc(s.desc)} ${esc(s.org)}. ${srcLinks(s.id, s.url)}</span></div></label>`).join('')).join('');
  $('sourceList').addEventListener('change', e => { if (e.target.id === 'comOnly') { S.comOnly = e.target.checked; save(); fillSurveySelect(); sky.overlay = sky.base = null; dirty = true; scopeTick(); return; } const id = e.target.dataset.src; if (id) { S.sources[id] = e.target.checked; save(); fillSurveySelect(); } });
  $('autoScope').checked = S.autoScope;
  $('autoScope').onchange = e => { S.autoScope = e.target.checked; save(); dirty = true; scopeTick(); };
  $('scopeLayer').innerHTML += SOURCES.filter(s => s.kind === 'survey').map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  $('scopeLayer').value = S.scopeLayer;
  $('scopeLayer').onchange = e => { S.scopeLayer = e.target.value; save(); sky.overlay = null; scopeTick(); };
  $('nasaKey').value = S.nasaKey; $('nasaKey').onchange = e => { S.nasaKey = e.target.value.trim(); save(); };
  const labels = EN ? { lines: 'Constellation lines', names: 'Labels', grid: 'Alt/az grid', equator: 'Celestial equator & ecliptic' } : { lines: 'Sternbildlinien', names: 'Beschriftungen', grid: 'Höhen-/Azimutgitter', equator: 'Himmelsäquator & Ekliptik' };
  $('displayOpts').innerHTML = Object.entries(labels).map(([k, l]) => `<label><input type="checkbox" data-opt="${k}" ${S.opts[k] ? 'checked' : ''}>${l}</label>`).join('');
  $('displayOpts').addEventListener('change', e => { const k = e.target.dataset.opt; if (k) { S.opts[k] = e.target.checked; save(); dirty = true; } });
  const range = (id, key, out, fmt) => { const el = $(id); el.value = key.get(); $(out).textContent = fmt(+el.value); el.oninput = () => { key.set(+el.value); $(out).textContent = fmt(+el.value); save(); }; };
  range('magLimit', { get: () => S.magLimit, set: v => { S.magLimit = v; dirty = true; } }, 'magOut', v => fmtNum(v, 1) + ' mag');
  range('compassOffset', { get: () => S.compassOffset, set: v => { S.compassOffset = v; if (orient) orient.offset = v; } }, 'compOut', v => (v > 0 ? '+' : '') + v + '°');
  range('scanNorth', { get: () => S.scan.north, set: v => { S.scan.north = v; scheduleScan(); } }, 'northOut', v => v + '°');
  range('eyeHeight', { get: () => S.scan.eye, set: v => { S.scan.eye = v; scheduleScan(); } }, 'eyeOut', v => fmtNum(v, 2) + ' m');
  $('upAxis').value = S.scan.upAxis; $('upAxis').onchange = e => { S.scan.upAxis = e.target.value; S.scan.origin = null; save(); scheduleScan(); };
  $('scanUnit').value = String(S.scan.unit); $('scanUnit').onchange = e => { S.scan.unit = +e.target.value; S.scan.origin = null; save(); scheduleScan(); };
  $('btnGeo').onclick = () => locate(false);
  $('langSel').value = LANG_PREF;
  $('langSel').onchange = e => { setLang(e.target.value); location.reload(); };
  $('btnLocSave').onclick = () => {
    const la = parseFloat($('latIn').value), lo = parseFloat($('lonIn').value);
    if (isNaN(la) || isNaN(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return toast(tl('Bitte gültige Koordinaten eingeben.', 'Please enter valid coordinates.'));
    S.lat = la; S.lon = lo; save(); updateLocLabel(); recompute(); toast(tl('Standort übernommen.', 'Location applied.'));
  };
  $('scanFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    $('scanStatus').textContent = tl('Lese Scan …', 'Reading scan …');
    try {
      const mod = await import('./lidar.js');
      const raw = await mod.parseScan(f.name, await f.arrayBuffer());
      try { await mod.saveScan(f); } catch (err) { toast(tl('Scan konnte nicht dauerhaft gespeichert werden.', 'Scan could not be stored permanently.')); }
      if (f.name.toLowerCase().endsWith('.ply')) { S.scan.upAxis = 'z'; $('upAxis').value = 'z'; }
      scanRaw = raw; S.scan.origin = null; S.scan.file = f.name; save(); await applyScan();
    } catch (err) { $('scanStatus').textContent = tl('Fehler: ', 'Error: ') + err.message; }
    e.target.value = '';
  };
  $('btnScanRemove').onclick = async () => {
    const mod = await import('./lidar.js'); await mod.removeScan();
    scanRaw = scanAn = null; S.horizon = null; S.scan.file = null; sky.horizon = null; save(); dirty = true;
    if (scene) scene.setEnvironment(null);
    $('scanStatus').textContent = tl('Kein Scan geladen.', 'No scan loaded.');
  };
  $('scanStatus').textContent = S.scan.file ? `Scan: ${S.scan.file}` : tl('Kein Scan geladen.', 'No scan loaded.');
}

// ---------- LiDAR-Umgebung ----------
let scanTimer;
function scheduleScan() { clearTimeout(scanTimer); scanTimer = setTimeout(applyScan, 250); }
async function restoreScan() {
  if (!S.scan.file) return;
  const mod = await import('./lidar.js');
  const rec = await mod.loadScan(); if (!rec) return;
  try { scanRaw = await mod.parseScan(rec.name, rec.buf); await applyScan(); } catch (e) { /* bleibt beim gespeicherten Horizont */ }
}
const rot = (e, n, deg) => { const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); return [e * c + n * s, -e * s + n * c]; };
async function applyScan() {
  if (!scanRaw) return;
  const mod = await import('./lidar.js');
  const enu = mod.toENU(scanRaw, S.scan);
  const origin = S.scan.origin ? rot(S.scan.origin[0], S.scan.origin[1], S.scan.north) : null;
  scanAn = mod.analyse(enu, { origin, eye: S.scan.eye });
  sky.horizon = scanAn.horizon; S.horizon = Array.from(scanAn.horizon, x => Math.round(x * 10) / 10); save(); dirty = true;
  $('scanStatus').textContent = tl(`Scan: ${S.scan.file} · ${scanAn.points.toLocaleString(LOC)} Punkte · ${Math.round(scanAn.area)} m² erfasst · höchster Horizont ${Math.round(Math.max(...scanAn.horizon))}°`, `Scan: ${S.scan.file} · ${scanAn.points.toLocaleString(LOC)} points · ${Math.round(scanAn.area)} m² covered · highest horizon ${Math.round(Math.max(...scanAn.horizon))}°`);
  if (scene) scene.setEnvironment(scanAn);
}
async function open3D() {
  const host = $('scene3d');
  host.hidden = false; $('sky').hidden = true; $('scenebar').hidden = false; $('hud').hidden = true;
  if (!scene) {
    const mod = await import('./lidar.js');
    scene = new mod.Scene3D(host);
    host.addEventListener('click', e => {
      if (!placeMode || !scanAn) return;
      const p = scene.groundPick(e.clientX, e.clientY); if (!p) return;
      // neuer Ursprung (in ungedrehten Scan-Koordinaten speichern)
      const abs = [scanAn.origin[0] + p[0], scanAn.origin[1] + p[1]];
      S.scan.origin = rot(abs[0], abs[1], -S.scan.north); save();
      placeMode = false; $('btnPlace').classList.remove('on'); applyScan(); toast(tl('Beobachtungsplatz gesetzt.', 'Observing spot set.'));
    });
    $('btnFirst').onclick = () => { const on = !scene.first; scene.setFirstPerson(on, S.scan.eye); $('btnFirst').classList.toggle('on', on); scene.extLook = on && arOn; };
    $('btnPlace').onclick = () => { placeMode = !placeMode; $('btnPlace').classList.toggle('on', placeMode); if (placeMode) { if (scene.first) $('btnFirst').click(); toast(tl('Tippe auf den Boden, wo du beim Beobachten stehst.', 'Tap the ground where you stand when observing.')); } };
  }
  scene.setEnvironment(scanAn); scene.setSky(frame, catalog, bodies.filter(b => S.filter[b.cat] !== false)); scene.start();
  if (!scanAn) toast(tl('Noch kein Scan importiert – unter „Quellen" → Umgebung kannst du einen LiDAR-Scan laden.', 'No scan imported yet – load a LiDAR scan under “Sources” → Surroundings.'), 6000);
  syncDock();
}
function close3D() {
  $('scene3d').hidden = true; $('sky').hidden = false; $('scenebar').hidden = true; $('hud').hidden = false;
  if (scene) scene.stop(); dirty = true; sky.resize(); syncDock();
}

// ---------- AR ----------
async function toggleAR() {
  if (arOn) {
    orient.stop(); arOn = false; setFrozen(false);
    const c = sky.centerDir(); sky.basis = null; sky.view.az = c.az; sky.view.alt = c.alt;
    if (scene) scene.extLook = false;
    dirty = true; updateStatus(); syncDock(); return;
  }
  orient = orient || new Orientation(b => {
    sky.basis = b; dirty = true;
    if (scene && scene.first && !$('scene3d').hidden) { scene.extLook = true; scene.setLook(b); }
  });
  orient.offset = S.compassOffset;
  setHold(false);
  try {
    await orient.start(); arOn = true; sky.view.fov = Math.min(sky.view.fov, 80); orient.fov = sky.view.fov; updateStatus();
    toast(tl('AR aktiv. Tippe auf den Bildschirm, um das Bild zu fixieren – erneut tippen löst es wieder.', 'AR active. Tap the screen to lock the view – tap again to release it.'), 6000);
  } catch (e) { toast(e.message, 6000); }
  syncDock();
}

// ---------- Teleskop-Viewer (Aladin Lite, CDS Straßburg) ----------
let aladin = null, aladinLoading = null;
function loadAladin() {
  if (aladinLoading) return aladinLoading;
  aladinLoading = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js'; s.charset = 'utf-8';
    s.onload = () => window.A.init.then(res); s.onerror = () => { aladinLoading = null; rej(new Error(tl('Teleskop-Viewer konnte nicht geladen werden – bist du online?', 'Could not load the telescope viewer – are you online?'))); };
    document.head.appendChild(s);
  });
  return aladinLoading;
}
function srcOn(s) { return S.sources[s.id] && (!S.comOnly || comOk(s)); }
function surveys() { const on = SOURCES.filter(s => s.kind === 'survey' && srcOn(s)); return on.length ? on : SOURCES.filter(s => s.kind === 'survey'); }
function fillSurveySelect() {
  const sel = $('scopeSurvey'), cur = sel.value;
  sel.innerHTML = surveys().map(s => `<option value="${esc(s.hips)}">${esc(s.name)}</option>`).join('');
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
}
async function openScope(o) {
  closeViews('scope');
  let ra, dec, fov, title;
  if (o && o.kind !== 'body') {
    ra = o.ra; dec = o.dec; title = o.label;
    fov = o.kind === 'dso' ? Math.max(0.2, (parseFloat(o.dim) || 10) * 3 / 60) : o.kind === 'con' ? 40 : 0.5;
  } else {
    if (o && o.kind === 'body') toast(tl('Planeten bewegen sich – Durchmusterungen zeigen nur Fixsterne. Es wird die Himmelsregion angezeigt.', 'Planets move – sky surveys only show fixed stars. Showing the sky region instead.'));
    const c = sky.getBasis(); const rd = frame.enuToRaDec(o ? o.v : c.f);
    ra = rd.ra; dec = rd.dec; fov = Math.min(60, sky.view.fov); title = o ? o.label : tl('Aktueller Bildausschnitt', 'Current view');
  }
  $('scope').hidden = false; $('scopeTitle').textContent = title;
  fillSurveySelect();
  const src = surveys().find(s => s.hips === $('scopeSurvey').value) || surveys()[0];
  $('scopeNote').textContent = `${src.name} – ${src.org}. ${tl('Bilddaten über HiPS/Aladin Lite (CDS, Universität Straßburg). Ziehen zum Verschieben, Zwei-Finger-Zoom.', 'Image data via HiPS/Aladin Lite (CDS, University of Strasbourg). Drag to pan, pinch to zoom.')}`;
  try {
    await loadAladin();
    if (!aladin) {
      aladin = window.A.aladin('#aladin', { survey: src.hips, fov, target: `${ra} ${dec}`, cooFrame: 'ICRS', showReticle: true, showLayersControl: false, showGotoControl: false, showFrame: false, showFullscreenControl: false, showCooGridControl: false, showProjectionControl: false });
      $('scopeSurvey').onchange = e => {
        const s = surveys().find(x => x.hips === e.target.value);
        if (aladin.setBaseImageLayer) aladin.setBaseImageLayer(e.target.value); else aladin.setImageSurvey(e.target.value);
        if (s) $('scopeNote').textContent = `${s.name} – ${s.org}. ${tl('Bilddaten über HiPS/Aladin Lite (CDS, Universität Straßburg).', 'Image data via HiPS/Aladin Lite (CDS, University of Strasbourg).')}`;
      };
    } else {
      aladin.gotoRaDec(ra, dec); aladin.setFoV(fov);
    }
  } catch (e) { $('scopeNote').textContent = e.message; }
}
function closeScope() { $('scope').hidden = true; }

init().catch(e => { console.error(e); toast(tl('Start fehlgeschlagen: ', 'Startup failed: ') + e.message, 10000); });
