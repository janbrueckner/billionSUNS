// Bildschirmschoner „Reise“: sehr langsame Fahrten durch Kosmos, Sonnensystem, Planetensysteme,
// Teleskopaufnahmen und den Himmel am Standort. Alles an echten Orten zu echten Zeiten,
// Bewegung durch Kamera und Zeitraffer. Aufnahmen und Kamerawege werden zufällig gezogen,
// so dass sich kein Bild wiederholt. Die Ansichten selbst stellt app.js über `env` bereit.
import * as THREE from 'three';
import { Frame, raDecToVec, vecToAltAz, dirName } from './astro.js';

const D2R = Math.PI / 180, AU = 149597870.7, LY_KPC = 3261.56;
const FADE = 2600;                     // Überblendung über Schwarz (ms)
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const sgn = () => (Math.random() < 0.5 ? -1 : 1);
const lerp = (a, b, t) => a + (b - a) * t;
const lerpLog = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);       // weich an beiden Enden
const clamp01 = t => Math.max(0, Math.min(1, t));
const de = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtD = d => d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const lightTime = km => { const s = km / 299792.458; return s < 90 ? de(s, 1) + ' s' : s < 5400 ? de(s / 60, 0) + ' min' : de(s / 3600, 1) + ' h'; };
const rateText = x => x >= 86400 ? `Zeitraffer ${de(x / 86400, x < 864000 ? 1 : 0)} Tage/s` : `Zeitraffer ${de(x, 0)}×`;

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
function path(dur, o) {
  const az0 = o.az ?? rnd(0, Math.PI * 2), daz = (o.daz ?? rnd(0.16, 0.42)) * sgn();
  const el0 = o.el0 * D2R, el1 = (o.el1 ?? o.el0) * D2R;
  return t => ({ az: az0 + daz * t, el: lerp(el0, el1, smooth(t)), d: lerpLog(o.d0, o.d1, smooth(t)) });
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
// Pressebilder aus dem NASA-Bildarchiv (images.nasa.gov). NASA-Material ist gemeinfrei; Webb-Bilder sind
// gemeinsame Veröffentlichungen von NASA, ESA, CSA und STScI. Diese Bilder darf auch die Sendung zeigen.
const WEBB = 'NASA, ESA, CSA, STScI (Webb)', HST = 'NASA, ESA, STScI (Hubble)';
const PHOTOS = [
  { id: 'carina_nebula', n: 'Kosmische Klippen im Carinanebel', k: 'Sternentstehung · James Webb', c: WEBB, ra: 159.2, dec: -58.6 },
  { id: 'webb_first_deep_field', n: 'Webbs erstes Deep Field · SMACS 0723', k: 'Galaxienhaufen als Gravitationslinse', c: WEBB },
  { id: 'GSFC_20171208_Archive_e000842', n: 'Säulen der Schöpfung im Infrarot · M16', k: 'Sternentstehung · Hubble', c: HST, ra: 274.7125, dec: -13.8333, dist: 'rund 7000 Lichtjahre' },
  { id: 'GSFC_20171208_Archive_e002064', n: 'Mystic Mountain im Carinanebel', k: 'Sternentstehung · Hubble', c: HST, ra: 161.0, dec: -59.9, dist: 'rund 7500 Lichtjahre' },
  { id: 'GSFC_20171208_Archive_e002076', n: 'Landschaft im Carinanebel', k: 'Sternentstehung · Hubble', c: HST, ra: 161.265, dec: -59.8667, dist: 'rund 7500 Lichtjahre' },
  { id: 'GSFC_20171208_Archive_e001061', n: 'Hubble Ultra Deep Field', k: 'Rund 10 000 Galaxien in einem winzigen Himmelsausschnitt', c: HST, ra: 53.1625, dec: -27.7914 },
  { id: 'GSFC_20171208_Archive_e001955', n: 'Im Herzen des Lagunennebels · M8', k: 'Sternentstehung · Hubble', c: HST, ra: 270.925, dec: -24.38 },
  { id: 'PIA16008', n: 'Pferdekopfnebel im Infrarot', k: 'Dunkelwolke · Hubble', c: HST, ra: 85.2458, dec: -2.4583, dist: 'rund 1400 Lichtjahre' },
  { id: 'PIA14415', n: 'Tarantelnebel', k: 'Große Magellansche Wolke · Hubble, Chandra, Spitzer', c: 'NASA, ESA, CXC, JPL-Caltech, STScI', ra: 84.6766, dec: -69.1009, dist: 'rund 160 000 Lichtjahre' },
  { id: 'GSFC_20171208_Archive_e002039', n: 'Junge Sterne und Gasblasen', k: 'Große Magellansche Wolke · Hubble', c: HST, dist: 'rund 160 000 Lichtjahre' },
  { id: 'GSFC_20171208_Archive_e002154', n: 'Balkenspiralgalaxie NGC 1300', k: 'Galaxie · Hubble', c: HST, ra: 49.9208, dec: -19.4111 },
];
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
    this.types = new Bag(env.stream ? ['cosmos', 'planet', 'photo', 'solar', 'cosmosTrip', 'photo', 'planet', 'sky']
      : ['cosmos', 'planet', 'image', 'solar', 'cosmosTrip', 'photo', 'planet', 'sky', 'image']);
    this.bags = {
      cosmos: new Bag(['mwTop', 'mwEdge', 'mwLow', 'sun', 'sgra', 'arms', 'exo', 'magellan', 'lg', 'groups', 'lv', 'virgo', 'lan', 'web', 'univ']),
      trip: new Bag([['sun', 'mw'], ['exoall', 'mw'], ['mw', 'lg'], ['lg', 'lv'], ['lv', 'vsc'], ['vsc', 'lan'], ['lan', 'web'], ['web', 'univ'], ['sun', 'lg']]),
      planet: new Bag(['Jupiter', 'Saturn', 'Jupiter', 'Saturn', 'Mars', 'Uranus', 'Neptune', 'Pluto', 'Moon', 'Mercury', 'Venus']),
      planetMode: new Bag(['system', 'close', 'moon', 'system', 'moon']),
      solar: new Bag(['inner', 'outer', 'earthMoon', 'inner', 'outer']),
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
    let shot = await this.nextShot(tok), first = true;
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
      this.cap.classList.remove('on');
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
      const fam = t => ({ cosmosTrip: 'cosmos', photo: 'image' })[t] || t;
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

  // ---------- Kosmos ----------
  async cosmosShot(kind) {
    const D = {
      mwTop: { id: 'mw', el0: rnd(38, 62), el1: rnd(50, 78), m0: rnd(1.0, 1.35), m1: rnd(0.75, 1.0), t: 'Die Milchstraße von oben', k: 'Unsere Galaxie' },
      mwEdge: { id: 'mw', el0: rnd(2, 6), el1: rnd(6, 12), m0: rnd(0.75, 0.95), m1: rnd(0.95, 1.2), t: 'Die Milchstraße von der Seite', k: 'Unsere Galaxie' },
      mwLow: { id: 'mw', el0: rnd(14, 22), el1: rnd(22, 34), m0: rnd(0.45, 0.6), m1: rnd(0.65, 0.9), t: 'Über der Scheibe der Milchstraße', k: 'Unsere Galaxie' },
      sun: { id: 'sun', el0: rnd(18, 40), el1: rnd(30, 55), m0: rnd(0.55, 0.8), m1: rnd(0.3, 0.45), t: 'Die Nachbarschaft der Sonne', k: 'Milchstraße · Orion-Arm' },
      sgra: { id: 'sgra', el0: rnd(15, 35), el1: rnd(25, 50), m0: rnd(1.6, 2.4), m1: rnd(0.9, 1.3), t: 'Das Zentrum der Milchstraße', k: 'Sagittarius A*' },
      arms: { id: pick(['arm:per', 'arm:sgr', 'arm:sct', 'arm:norma', 'arm:local', 'arm:out']), el0: rnd(25, 45), el1: rnd(35, 60), m0: rnd(1.1, 1.5), m1: rnd(0.8, 1.05), k: 'Spiralarm der Milchstraße' },
      exo: { id: 'exoall', el0: rnd(10, 25), el1: rnd(20, 40), m0: rnd(1.1, 1.6), m1: rnd(0.7, 1.0), t: 'Sterne mit bekannten Planeten', k: 'Exoplaneten · NASA-Archiv' },
      magellan: { id: 'lmc', el0: rnd(-35, -15), el1: rnd(-20, -5), m0: rnd(9, 14), m1: rnd(6, 9), t: 'Die Magellanschen Wolken', k: 'Begleitgalaxien der Milchstraße' },
      lg: { id: 'lg', el0: rnd(10, 30), el1: rnd(20, 45), m0: rnd(1.0, 1.4), m1: rnd(0.7, 0.95), t: 'Die Lokale Gruppe', k: 'Milchstraße, Andromeda und rund 100 Begleiter' },
      groups: { id: pick(['grp:M81-Gruppe', 'grp:Centaurus-A-Gruppe', 'grp:Sculptor-Gruppe', 'grp:Leo-I-Gruppe']), el0: rnd(15, 35), el1: rnd(20, 45), m0: rnd(1.1, 1.5), m1: rnd(0.8, 1.0), k: 'Galaxiengruppe' },
      lv: { id: 'lv', el0: rnd(10, 30), el1: rnd(20, 45), m0: rnd(0.9, 1.3), m1: rnd(0.6, 0.9), t: 'Das Lokale Volumen', k: 'Galaxien im Umkreis von 36 Mio. Lichtjahren' },
      virgo: { id: 'vsc', el0: rnd(10, 30), el1: rnd(15, 40), m0: rnd(1.0, 1.3), m1: rnd(0.7, 0.9), k: 'Superhaufen' },
      lan: { id: 'lan', el0: rnd(10, 30), el1: rnd(15, 40), m0: rnd(1.0, 1.3), m1: rnd(0.75, 0.95), k: 'Superhaufen' },
      web: { id: 'web', el0: rnd(5, 25), el1: rnd(10, 35), m0: rnd(0.8, 1.0), m1: rnd(0.45, 0.65), t: 'Das kosmische Netz', k: '2MASS Redshift Survey' },
      univ: { id: 'univ', el0: rnd(5, 25), el1: rnd(10, 35), m0: rnd(1.2, 1.5), m1: rnd(0.9, 1.1), k: 'Hintergrundstrahlung · Planck' },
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
    };
    return sh;
  }
  // Fahrt von einer Größenordnung in die nächste: hier sieht man die Objekte vorbeiziehen
  async tripShot([a, b]) {
    if (Math.random() < 0.4) [a, b] = [b, a];
    const dur = rnd(80, 100);
    let v, A, B, P, d0, d1, hump, upA, upB;
    const sh = {
      type: 'cosmosTrip', dur, kicker: 'Reise durch die Größenordnungen', title: '',
      enter: async () => {
        v = await this.env.cosmos(); if (!v || !v.byId.has(a) || !v.byId.has(b)) return false;
        A = v.byId.get(a); B = v.byId.get(b);
        sh.title = `${A.name} → ${B.name}`; this.title(sh.title);
        v.focus(a, { instant: true }); v.fly = null; v.controls.minDistance = 1e-6;
        d0 = v.fitDist(A.view) * rnd(0.9, 1.2); d1 = v.fitDist(B.view) * rnd(0.8, 1.0);
        const L = new THREE.Vector3(...A.pos).distanceTo(new THREE.Vector3(...B.pos));
        hump = Math.max(0, Math.log(L * 1.2 / Math.max(d0, d1)));
        upA = A.up === 'sg' ? SG_N : GAL_N; upB = B.up === 'sg' ? SG_N : GAL_N;
        P = path(dur, { el0: rnd(18, 35), el1: rnd(25, 50), d0: 1, d1: 1, daz: rnd(0.35, 0.7) });
        this.switched = false;
        return true;
      },
      tick: t => {
        const f = smooth(clamp01((t - 0.12) / 0.76));
        if (!this.switched && f > 0.5) { this.switched = true; v.focus(b, { instant: true }); v.fly = null; v.controls.minDistance = 1e-6; }
        const T = new THREE.Vector3(...A.pos).lerp(new THREE.Vector3(...B.pos), f);
        const d = Math.exp(lerp(Math.log(d0), Math.log(d1), f) + hump * Math.sin(Math.PI * f));
        const up = upA === upB ? upA : slerp(upA, upB, f);
        const p = P(t); p.d = d;
        this.cosPose(v, T, up, p);
      },
      data: () => this.cosData(v, null),
    };
    return sh;
  }
  cosPose(v, T, up, p) {
    const cam = v.camera, c = v.controls;
    v.fly = null; c.target.copy(T); orbitPos(cam.position, T, up, p.az, p.el, p.d, COS_REF);
    cam.up.copy(up);
  }
  cosData(v, o) {
    if (!v) return '';
    const cam = v.camera, d = cam.position.distanceTo(v.controls.target), dSun = cam.position.distanceTo(new THREE.Vector3(-8.275, 0, 0.0208));
    const parts = [`Kamera ${this.env.distUnit(d)} vom Ziel`, `${this.env.lyText(dSun).replace('Lichtjahre', 'Lj')} von der Sonne`];
    if (o && o.kind !== 'sun' && o.kind !== 'mw' && o.kind !== 'univ') {
      const ds = Math.hypot(o.pos[0] + 8.275, o.pos[1], o.pos[2] - 0.0208);
      if (ds > 0.5) parts.push(`Licht von dort: ${this.env.lyText(ds).replace('Lichtjahre', 'Jahre')} unterwegs`);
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
          sh.kicker = `Mond des ${id === 'Pluto' ? 'Pluto' : name}`; sh.title = moon.name;
          const sr = moon.r / sys.def.r * sys.boost;
          P = path(dur, { az: rnd(-0.6, 0.6), daz: rnd(0.25, 0.5), el0: rnd(4, 14), el1: rnd(10, 22), d0: sr * rnd(9, 13), d1: sr * rnd(5, 8) });
        } else if (mode === 'close') {
          sh.kicker = moons.length ? 'Planet' : id === 'Moon' ? 'Mond der Erde' : 'Planet'; sh.title = name;
          P = path(dur, { az: rnd(-1.1, 1.1), el0: rnd(-12, 18), el1: rnd(5, 30), d0: rnd(6.5, 8), d1: rnd(4.4, 5.2), daz: rnd(0.3, 0.6) });
        } else {
          sh.kicker = moons.length ? `${moons.length} Monde im Modell` : 'Planet'; sh.title = name + (moons.length ? ' und seine Monde' : '');
          const base = view.viewPose('earth').dist;
          P = path(dur, { az: rnd(-1.2, 1.2), el0: rnd(-8, 25), el1: rnd(10, 40), d0: base * rnd(1.0, 1.25), d1: base * rnd(0.65, 0.85) });
        }
        if (id === 'Moon') { sh.kicker = 'Mond der Erde'; sh.title = name; }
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
        if (sys.distKm) parts.push(`Entfernung zur Erde ${sys.distKm < 1e7 ? Math.round(sys.distKm).toLocaleString('de-DE') + ' km' : de(sys.distKm / AU, 2) + ' AE'}`, `Licht ${lightTime(sys.distKm)}`);
        parts.push(fmtD(d), rateText(rate));
        return parts.join(' · ');
      },
    };
    return sh;
  }

  // ---------- Sonnensystem ----------
  async solarShot(kind) {
    const dur = rnd(60, 80);
    let v, P, t0, rate, sunRef = null;
    const sh = {
      type: 'solar', dur, kicker: 'Sonnensystem', title: '',
      enter: async () => {
        v = await this.env.solar(); if (!v) return false;
        t0 = this.env.now().getTime(); v.setTime(new Date(t0));
        v.controls.minDistance = 1e-9; v.overview = kind !== 'earthMoon';
        if (kind === 'inner') {
          sh.title = 'Die inneren Planeten'; rate = rnd(1.5, 3.5) * 86400;
          v.focus('Sun', { instant: true }); P = path(dur, { el0: rnd(20, 45), el1: rnd(35, 65), d0: v.fitDist(rnd(2.2, 2.8)), d1: v.fitDist(rnd(1.5, 1.9)) });
        } else if (kind === 'outer') {
          sh.title = 'Die äußeren Planeten'; rate = rnd(50, 110) * 86400;
          v.focus('Sun', { instant: true }); P = path(dur, { el0: rnd(25, 50), el1: rnd(35, 70), d0: v.fitDist(rnd(30, 38)), d1: v.fitDist(rnd(12, 20)) });
        } else if (kind === 'earthMoon') {
          sh.title = 'Erde und Mond'; rate = rnd(0.35, 0.6) * 86400;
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
        const km = dist * AU, cam = dist < 0.02 ? `${Math.round(km).toLocaleString('de-DE')} km` : `${de(dist, dist < 1 ? 3 : 1)} AE`;
        return [`Fokus ${fo ? fo.name : ''}`, `Kamera ${cam}`, fmtD(v.date || new Date()), rateText(rate)].join(' · ');
      },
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
    const alt0 = rnd(15, 35), alt1 = rnd(25, 55), fov0 = rnd(95, 120), fov1 = rnd(65, 85);
    const t0 = t, live = Math.abs(t0 - this.env.now().getTime()) < 60000;
    const state = { time: new Date(t0), view: { az: az0, alt: alt0, fov: fov0 } };
    return {
      type: 'sky', dur, kicker: (this.env.stream ? 'Himmel über Mitteldeutschland' : 'Himmel über deinem Standort') + (live ? ' · jetzt' : ' · kommende Nacht'),
      title: `Blick nach ${dirLong(dirName(az0 + daz / 2))}`,
      enter: async () => { this.env.sky(state); return true; },
      tick: (q, el) => {
        state.time = new Date(t0 + el * 1000 * rate);
        state.view.az = ((az0 + daz * q) % 360 + 360) % 360; state.view.alt = lerp(alt0, alt1, smooth(q)); state.view.fov = lerp(fov0, fov1, smooth(q));
      },
      leave: () => this.env.sky(null),
      data: () => `${de(Math.abs(loc.lat), 2)}° ${loc.lat >= 0 ? 'N' : 'S'} ${de(Math.abs(loc.lon), 2)}° ${loc.lon >= 0 ? 'O' : 'W'} · ${fmtD(state.time)} · ${rateText(rate)}`,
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
      () => [it.dist, `Aufnahme ${CREDIT[layer.id] || layer.name}`, `Bildfeld ${fovText(it.fov)}`, this.altText(it.ra, it.dec)].filter(Boolean).join(' · '), 'image');
  }
  async photoShot(it, tok) {
    const e = encodeURIComponent(it.id), url = `https://images-assets.nasa.gov/image/${e}/${e}~large.jpg`;
    const img = new Image(); img.decoding = 'async'; img.alt = '';
    const ok = await new Promise(r => { const tm = setTimeout(() => r(false), 30000); img.onload = () => { clearTimeout(tm); r(true); }; img.onerror = () => { clearTimeout(tm); r(false); }; img.src = url; });
    if (!ok || tok !== this.token) return null;
    try { await img.decode(); } catch { /* geladen */ }
    return this.kenBurns(img, rnd(36, 48), it.k, it.n, () => {
      const parts = [it.dist, `Bild ${it.c}`];
      if (it.ra != null) parts.push(this.altText(it.ra, it.dec));
      return parts.filter(Boolean).join(' · ');
    }, 'photo');
  }
  // Langsames Zoomen und Verschieben über ein Standbild, leicht gedreht
  kenBurns(img, dur, kicker, title, data, type) {
    const s0 = rnd(1.0, 1.05), s1 = rnd(1.14, 1.26), zoomIn = Math.random() < 0.7;
    const [a, b] = zoomIn ? [s0, s1] : [s1, s0];
    const m = s => (s - 1) / 2 * 100 * 0.8;
    const x0 = rnd(-m(a), m(a)), y0 = rnd(-m(a), m(a)), x1 = rnd(-m(b), m(b)), y1 = rnd(-m(b), m(b)), r0 = rnd(-1, 1), r1 = r0 + rnd(-1.2, 1.2);
    return {
      type, dur, kicker, title,
      enter: async () => {
        this.env.sky(null); this.env.blank();
        this.imgBox.innerHTML = ''; this.imgBox.appendChild(img);
        img.style.transition = 'none';
        img.style.transform = `translate(${x0}%,${y0}%) scale(${a}) rotate(${r0}deg)`;
        void img.offsetWidth;
        img.style.transition = `transform ${dur}s linear`;
        img.style.transform = `translate(${x1}%,${y1}%) scale(${b}) rotate(${r1}deg)`;
        return true;
      },
      leave: () => { this.imgBox.innerHTML = ''; },
      data,
    };
  }
  altText(ra, dec) {
    const loc = this.env.loc(), f = new Frame(new Date(), loc.lat, loc.lon), aa = vecToAltAz(f.eqjToEnu(raDecToVec(ra, dec)));
    return aa.alt > 0 ? `jetzt ${Math.round(aa.alt)}° über dem Horizont im ${dirLong(dirName(aa.az))}` : 'jetzt unter dem Horizont';
  }
  title(t) { this.cap.querySelector('.svTitle').textContent = t; }
}

const GAL_N = new THREE.Vector3(0, 0, 1);
const lb = (l, b) => new THREE.Vector3(Math.cos(b * D2R) * Math.cos(l * D2R), Math.cos(b * D2R) * Math.sin(l * D2R), Math.sin(b * D2R));
const SG_N = lb(47.37, 6.32);
const COS_REF = new THREE.Vector3().crossVectors(GAL_N, SG_N).normalize();     // steht senkrecht auf beiden Achsen
const EPS = 23.4392911 * D2R;
const ECL_N = new THREE.Vector3(0, -Math.sin(EPS), Math.cos(EPS));
const SOL_REF = new THREE.Vector3(1, 0, 0);
function slerp(a, b, t) { const q = new THREE.Quaternion().setFromUnitVectors(a, b); return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, t)).normalize(); }
const DIR_LONG = { N: 'Norden', NO: 'Nordosten', O: 'Osten', SO: 'Südosten', S: 'Süden', SW: 'Südwesten', W: 'Westen', NW: 'Nordwesten' };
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
