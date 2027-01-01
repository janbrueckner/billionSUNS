// 3D-Modell eines Planeten mit seinen Monden in der berechneten Stellung.
// Welt-Koordinaten = ICRF/J2000 äquatorial, Einheit = Äquatorradius des Planeten.
import * as THREE from 'three';
import { procBody } from './bodies.js';
import { earthMaterial, atmosphere } from './earth.js';
import { satState, satOrbit, satPeriodMin, satName } from './sats.js';
import { satModel } from './probes3d.js';
export { SHAPES } from './bodies.js';
import { tl, EN, moonName } from './i18n.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const A = window.Astronomy;
const D2R = Math.PI / 180, AU = 149597870.7, C_KM_S = 299792.458;

// Radien (km), Pole und Rotation nach IAU-WGCCRE; Karten: NASA-Missionsmosaike über CDS-HiPS
export const BODIES = {
  Mercury: { de: tl('Merkur', 'Mercury'), wde: 'Merkur', r: 2439.7, pole: (T) => [281.0103 - 0.0328 * T, 61.4155 - 0.0049 * T], W: [329.5988, 6.1385108], tex: 'mercury', map: 'MESSENGER MDIS' },
  Venus: { de: 'Venus', r: 6051.8, pole: () => [272.76, 67.16], W: [160.20, -1.4813688], proc: 'venus', map: 'Wolkenhülle (schematisch)', mapEn: 'cloud cover (schematic)' },
  Mars: { de: 'Mars', r: 3396.2, rp: 3376.2, pole: (T) => [317.269202 - 0.10927547 * T, 54.432516 - 0.05827105 * T], W: [176.049863, 350.891982443297], tex: 'mars', map: 'Viking MDIM 2.1' },
  Jupiter: { de: 'Jupiter', r: 71492, rp: 66854, pole: (T) => [268.056595 - 0.006499 * T, 64.495303 + 0.002413 * T], W: [284.95, 870.536], tex: 'jupiter', map: 'Cassini PIA07782' },
  Saturn: { de: 'Saturn', r: 60268, rp: 54364, pole: (T) => [40.589 - 0.036 * T, 83.537 - 0.004 * T], W: [38.90, 810.7939024], proc: 'saturn', rings: 'saturn', map: 'Wolkenbänder (schematisch)', mapEn: 'cloud bands (schematic)' },
  Uranus: { de: 'Uranus', r: 25559, rp: 24973, pole: () => [257.311, -15.175], W: [203.81, -501.1600928], proc: 'uranus', rings: 'uranus', map: 'schematisch', mapEn: 'schematic' },
  Neptune: { de: tl('Neptun', 'Neptune'), wde: 'Neptun', r: 24764, rp: 24341, pole: (T) => { const N = (357.85 + 52.316 * T) * D2R; return [299.36 + 0.70 * Math.sin(N), 43.46 - 0.51 * Math.cos(N)]; }, W: [249.978, 541.1397757], tex: 'neptune', map: 'Voyager 2' },
  Pluto: { de: 'Pluto', r: 1188.3, pole: () => [132.993, -6.163], W: [302.695, 56.3625225], tex: 'pluto', map: 'New Horizons' },
  Earth: { de: tl('Erde', 'Earth'), wde: 'Erde', r: 6378.137, rp: 6356.752, pole: (T) => [0.00 - 0.641 * T, 90.00 - 0.557 * T], W: [190.147, 360.9856235], tex: 'earth', map: 'NASA Blue Marble', map2: ['; Stadtlichter: NASA Black Marble 2016 (Suomi NPP/VIIRS)', '; city lights: NASA Black Marble 2016 (Suomi NPP/VIIRS)'] },
  Moon: { de: tl('Mond', 'Moon'), wde: 'Mond', r: 1737.4, pole: (T) => [269.9949 + 0.0031 * T, 66.5392 + 0.0130 * T], W: [38.3213, 13.17635815], tex: 'moon', map: 'LRO WAC' },
  'minor:1': { de: 'Ceres', r: 482.1, rp: 445.9, pole: () => [291.418, 66.764], W: [170.650, 952.1532635], tex: 'ceres', map: 'Dawn FC', helio: true },
};
export const MOON_TEX = { Io: 'io', Europa: 'europa', Ganymed: 'ganymede', Kallisto: 'callisto', Enceladus: 'enceladus',
  Mimas: 'mimas', Tethys: 'tethys', Dione: 'dione', Rhea: 'rhea', Titan: 'titan_v', Iapetus: 'iapetus',
  Miranda: 'miranda', Ariel: 'ariel', Umbriel: 'umbriel', Titania: 'titania', Oberon: 'oberon', Triton: 'triton', Charon: 'charon' };
// Karten mit ergänzten (nie fotografierten) Gebieten, Anteil der Oberfläche; Titan: Dunst im sichtbaren Licht, Oberfläche (ISS 938 nm) schwach
export const MOON_FILL = { Miranda: 0.64, Ariel: 0.68, Umbriel: 0.66, Titania: 0.69, Oberon: 0.68, Triton: 0.48, Charon: 0.45 };
export const MOON_COLOR = { Titan: '#d9a35b', Phobos: '#7a6a5c', Deimos: '#8a7a6a', Charon: '#9b9690', Triton: '#cfc4bd', Iapetus: '#b9ab94', Hyperion: '#bfae98' };
const GALILEAN = [['io', 'Io', 1821.6], ['europa', 'Europa', 1560.8], ['ganymede', 'Ganymed', 2634.1], ['callisto', 'Kallisto', 2410.3]];

export const has3D = id => !!BODIES[id];

let moonData = null;
export async function loadMoons() {
  if (!moonData) moonData = await (await fetch('data/moons.json')).json();
  return moonData;
}

function poleRows(ra, dec) {
  const a = ra * D2R, d = dec * D2R;
  const z = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  let x = [-z[1], z[0], 0]; const l = Math.hypot(...x); x = x.map(v => v / l);
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return [x, y, z];
}
// Bahnmodell, identisch zur Anpassung an die Horizons-Daten
function moonModel(p, t, T0) {
  const [a, n, l0, l2, e0, w0, wd, inc, Om0, Omd] = p;
  const dt = t - T0, lam = l0 + n * dt + l2 * dt * dt, e = Math.abs(e0), w = w0 + wd * dt, Om = Om0 + Omd * dt;
  let M = lam - w; M = ((M % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  let E = M; for (let k = 0; k < 30; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), om = w - Om;
  const co = Math.cos(Om), so = Math.sin(Om), ci = Math.cos(inc), si = Math.sin(inc), cw = Math.cos(om), sw = Math.sin(om);
  return [x * (cw * co - sw * so * ci) - y * (sw * co + cw * so * ci), x * (cw * so + sw * co * ci) + y * (cw * co * ci - sw * so), x * (sw * si) + y * (cw * si)];
}
const POLE_FIT = { Mars: [317.269202, 54.432516], Jupiter: [268.056595, 64.495303], Saturn: [40.589, 83.537], Uranus: [257.311, -15.175], Neptune: [299.36, 43.46], Pluto: [132.993, -6.163] };

// Mondpositionen relativ zum Planeten (km, ICRF) zur Zeit time (AstroTime)
export function moonPositions(planet, time) {
  const out = [];
  if (planet === 'Jupiter') {
    const jm = A.JupiterMoons(time);
    for (const [k, name, r] of GALILEAN) out.push({ name, r, v: [jm[k].x * AU, jm[k].y * AU, jm[k].z * AU], approx: false, period: GAL_P[k] });
  }
  if (!moonData) return out;
  const jd = 2451545.0 + time.tt, [v0, v1] = moonData.valid;
  for (const m of moonData.moons) {
    if (m.planet !== planet) continue;
    const s = segAt(m, jd);
    out.push({ name: m.name, r: m.r, v: segICRF(planet, s, jd), approx: jd < v0 || jd > v1, period: 2 * Math.PI / Math.abs(s[2]) });
  }
  return out;
}
function segAt(m, jd) {
  const s = m.segs.find(q => jd >= q[11] && jd <= q[12]);
  return s || (jd < m.segs[0][11] ? m.segs[0] : m.segs[m.segs.length - 1]);
}
function segICRF(planet, s, jd) {
  const P = moonModel(s.slice(1, 11), jd, s[0]), R = poleRows(...POLE_FIT[planet]);
  return [0, 1, 2].map(i => R[0][i] * P[0] + R[1][i] * P[1] + R[2][i] * P[2]);
}
export const GAL_P = { io: 1.769138, europa: 3.551181, ganymede: 7.154553, callisto: 16.689017 };
// Eine volle Umlaufbahn um die aktuelle Zeit herum (km, ICRF)
export function moonOrbit(planet, name, time, N = 200) {
  const pts = [];
  const gal = planet === 'Jupiter' && GALILEAN.find(g => g[1] === name);
  if (gal) {
    const P = GAL_P[gal[0]];
    for (let k = 0; k < N; k++) { const v = A.JupiterMoons(time.AddDays((k / N - 0.5) * P))[gal[0]]; pts.push([v.x * AU, v.y * AU, v.z * AU]); }
    return pts;
  }
  const m = moonData && moonData.moons.find(x => x.planet === planet && x.name === name); if (!m) return pts;
  const jd = 2451545.0 + time.tt, s = segAt(m, jd), P = 2 * Math.PI / Math.abs(s[2]);
  for (let k = 0; k < N; k++) pts.push(segICRF(planet, s, jd + (k / N - 0.5) * P));
  return pts;
}

// Körperfeste Achsen im ICRF
export function bodyAxes(def, time) {
  const d = time.tt, T = d / 36525;
  const [ra, dec] = def.pole(T), [x0, y0, Z] = poleRows(ra, dec);
  void x0; void y0;
  const Q = [-Math.sin(ra * D2R), Math.cos(ra * D2R), 0];               // aufsteigender Knoten des Äquators
  const ZQ = [Z[1] * Q[2] - Z[2] * Q[1], Z[2] * Q[0] - Z[0] * Q[2], Z[0] * Q[1] - Z[1] * Q[0]];
  const W = (def.W[0] + def.W[1] * d) * D2R;
  const X = Q.map((q, i) => Math.cos(W) * q + Math.sin(W) * ZQ[i]);
  const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  return { X, Y, Z };
}
export const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);

// ---------- Texturen ----------
const texLoader = new THREE.TextureLoader(), texCache = {};
export function mapTex(name) {
  if (!texCache[name]) { const t = texLoader.load(`data/tex/${name}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[name] = t; }
  return texCache[name];
}
export function procTex(kind) {
  if (texCache['p_' + kind]) return texCache['p_' + kind];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const bands = {
    saturn: [[0, '#c9b58f'], [0.12, '#d8c39a'], [0.25, '#e3d1a6'], [0.33, '#cdb487'], [0.42, '#e8d8b0'], [0.48, '#d9c08f'], [0.5, '#e6d3a6'], [0.55, '#d3bb8e'], [0.62, '#e5d2a8'], [0.72, '#cdb68c'], [0.85, '#d6c29b'], [1, '#bfb08f']],
    uranus: [[0, '#a9d8dc'], [0.3, '#b6e2e4'], [0.5, '#bfe6e7'], [0.7, '#b3dfe2'], [1, '#9fd0d6']],
    venus: [[0, '#e9dcb5'], [0.3, '#f1e6c3'], [0.5, '#f4ead0'], [0.7, '#efe2bd'], [1, '#e5d6ab']],
  }[kind];
  const gr = g.createLinearGradient(0, 0, 0, 512); bands.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  g.globalAlpha = 0.05; for (let i = 0; i < 160; i++) { g.fillStyle = Math.random() < 0.5 ? '#fff' : '#000'; g.fillRect(0, Math.random() * 512, 1024, 1 + Math.random() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache['p_' + kind] = t; return t;
}
// Saturnringe: radiale Transparenz nach den bekannten Ringgrenzen (km)
function ringTex(kind) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 4; const g = c.getContext('2d');
  const prof = kind === 'saturn'
    ? { rin: 66900, rout: 140220, z: [[66900, 74490, 0.04, '#8c7f6d'], [74490, 91980, 0.22, '#9e8f78'], [91980, 117580, 0.92, '#d8c7a5'], [117580, 122050, 0.06, '#6d6150'], [122050, 133400, 0.62, '#c9b897'], [133400, 133700, 0.05, '#6d6150'], [133700, 136770, 0.55, '#c4b493'], [139900, 140220, 0.35, '#c9b897']] }
    : { rin: 41800, rout: 51200, z: [[41800, 45000, 0.05, '#8899aa'], [51000, 51200, 0.4, '#aab4bc']] };
  const X = km => (km - prof.rin) / (prof.rout - prof.rin) * 1024;
  for (const [a, b, al, col] of prof.z) { g.globalAlpha = al; g.fillStyle = col; g.fillRect(X(a), 0, Math.max(1, X(b) - X(a)), 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { t, rin: prof.rin, rout: prof.rout };
}
export function ringMesh(kind, R) {
  const { t, rin, rout } = ringTex(kind);
  const geo = new THREE.RingGeometry(rin / R, rout / R, 256, 1);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const r = Math.hypot(pos.getX(i), pos.getY(i)) * R; uv.setXY(i, (r - rin) / (rout - rin), 0.5); }
  const mat = new THREE.MeshLambertMaterial({ map: t, transparent: true, side: THREE.DoubleSide, alphaTest: 0.03, depthWrite: false });
  const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.castShadow = true; m.receiveShadow = true; return m;
}

// ---------- Szene eines Systems ----------
export class SystemScene {
  constructor(bodyId) {
    this.id = bodyId; this.def = BODIES[bodyId];
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.08));
    const sun = this.sun = new THREE.DirectionalLight(0xfff6e8, 4);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
    const sc = sun.shadow.camera; sc.left = -2.6; sc.right = 2.6; sc.top = 2.6; sc.bottom = -2.6; sc.near = 1; sc.far = 400; sc.updateProjectionMatrix();
    this.scene.add(sun, sun.target);
    const d = this.def;
    const mat = d.tex === 'earth' ? earthMaterial() : new THREE.MeshLambertMaterial({ map: d.tex ? mapTex(d.tex) : procTex(d.proc) });
    mat.shadowSide = THREE.FrontSide;   // Tagseite in die Schattenkarte: sonst fehlt der Kernschatten dicht über der Oberfläche (Satelliten)
    this.planet = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80), mat);
    this.planet.matrixAutoUpdate = false; this.planet.receiveShadow = true; this.planet.castShadow = true;
    if (d.tex === 'earth') this.planet.add(atmosphere(() => this.sun.position));
    this.scene.add(this.planet);
    if (d.rings) { this.rings = ringMesh(d.rings, d.r); this.scene.add(this.rings); }
    this.moons = new Map(); this.boost = 1; this.showOrbits = false; this.focus = null;
    this.orbitGroup = new THREE.Group(); this.scene.add(this.orbitGroup);
  }
  // Bahnlinien aller Monde; die des gewählten Mondes hervorgehoben
  // (breite Linien, da WebGL-Linien auf Retina-Displays nur 1 Gerätepixel dünn wären)
  buildOrbits() {
    const g = this.orbitGroup;
    // Bahnen ändern sich innerhalb eines Tages kaum: nur bei neuer Auswahl oder nach mehr als einem Tag Simulationszeit neu
    // berechnen (sonst rechnet z. B. Jupiter in jedem Bild 800 Mondpositionen und übersetzt den Linien-Shader neu)
    const all = this.moonList ? this.moonList.concat(this.satList || []) : null;
    const key = this.showOrbits && all ? all.map(m => m.name).join('|') + '#' + this.focus : '';
    if (key && key === this._orbKey && this.time && Math.abs(this.time.tt - this._orbT) < 1) return;
    this._orbKey = key; this._orbT = this.time ? this.time.tt : 0;
    g.children.forEach(c => { c.geometry.dispose(); c.material.dispose(); }); g.clear();
    this.orbitExt = null;
    if (!this.showOrbits || !all) return;
    const R = this.def.r, gv = this.gdir ? v3(this.gdir) : null, ext = [];
    let ext3 = 0;
    for (const m of all) {
      const raw = m.sat ? satOrbit(m.sat, this.date).map(e => this.ecefToWorld(e).toArray()) : moonOrbit(this.id, m.name, this.time);
      if (raw.length < 3) continue;
      const flat = [];
      let sep = 0;
      for (const v of [...raw, raw[0]]) {
        const x = v[0] / R, y = v[1] / R, z = v[2] / R; flat.push(x, y, z);
        const l2 = x * x + y * y + z * z, d = gv ? x * gv.x + y * gv.y + z * gv.z : 0;
        if (!m.sat) { sep = Math.max(sep, Math.sqrt(Math.max(0, l2 - d * d))); ext3 = Math.max(ext3, Math.sqrt(l2)); }
      }
      if (!m.sat) ext.push(sep);
      const on = this.focus === m.name;
      const mat = new LineMaterial({ color: on ? 0xffb547 : m.sat ? 0xd4f3f6 : 0x46d6e6, linewidth: on ? 2.4 : m.sat ? 1.1 : 1.4, transparent: true, opacity: on ? 1 : m.sat ? 0.38 : 0.6, depthWrite: false });
      const line = new Line2(new LineGeometry().setPositions(flat), mat); line.computeLineDistances();
      line.userData.moon = m.name; g.add(line);
    }
    this.orbitExt = { earth: ext.sort((a, b) => a - b), pole: ext3 };
  }
  moonMesh(m) {
    let o = this.moons.get(m.name);
    if (!o) {
      const tex = MOON_TEX[m.name], pb = !tex && procBody(m.name);
      const mat = new THREE.MeshLambertMaterial(tex ? { map: mapTex(tex) } : pb ? { map: pb.map } : { color: MOON_COLOR[m.name] || '#a8a39a' });
      o = new THREE.Mesh(pb ? pb.geo : new THREE.SphereGeometry(1, 64, 40), mat); o.matrixAutoUpdate = false; o.castShadow = true; o.receiveShadow = true;
      o.userData = { name: m.name, r: m.r }; this.scene.add(o); this.moons.set(m.name, o);
    }
    return o;
  }
  // Zustand zur Zeit date berechnen (Lichtlaufzeit berücksichtigt)
  update(date, obs) {
    const d = this.def, R = d.r;
    const t0 = A.MakeTime(date);
    this.date = date;
    let g;
    if (d.helio) g = this.minorState ? { dist: this.minorState.dist, ra: this.minorState.ra / 15, dec: this.minorState.dec } : null;
    else { const e = A.Equator(this.id, t0, obs, false, true); g = { dist: e.dist, ra: e.ra, dec: e.dec }; }
    this.geo = g;
    const lt = g ? g.dist * AU / C_KM_S / 86400 : 0;
    const time = t0.AddDays(-lt);
    this.time = time;
    // Blickrichtung Erde -> Körper
    if (g) { const ra = g.ra * 15 * D2R, de = g.dec * D2R; this.gdir = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)]; this.distKm = g.dist * AU; }
    // Sonnenrichtung
    let h;
    if (this.id === 'Moon') { const e = A.HelioVector('Earth', time), m = A.GeoVector('Moon', time, false); h = [e.x + m.x, e.y + m.y, e.z + m.z]; }
    else if (!d.helio) { const v = A.HelioVector(this.id, time); h = [v.x, v.y, v.z]; }
    else h = (this.minorState && this.minorState.h) || [1, 0, 0];
    const hl = Math.hypot(...h); this.sunDir = h.map(x => -x / hl);
    this.sun.position.copy(v3(this.sunDir).multiplyScalar(150)); this.sun.target.position.set(0, 0, 0);
    // Planetenausrichtung
    const ax = bodyAxes(d, time);
    const basis = new THREE.Matrix4().makeBasis(v3(ax.X).negate(), v3(ax.Z), v3(ax.Y));
    this.planet.matrix.copy(basis).multiply(new THREE.Matrix4().makeScale(1, (d.rp || R) / R, 1));
    if (this.rings) this.rings.matrix.makeBasis(v3(ax.X), v3(ax.Y), v3(ax.Z));
    this.axes = ax;
    // Monde
    const planetKey = this.id === 'minor:1' ? null : this.id;
    const list = planetKey ? moonPositions(planetKey, time) : [];
    this.moonList = list.map(m => {
      const mesh = this.moonMesh(m), p = v3(m.v).multiplyScalar(1 / R), s = (m.r / R) * this.boost;
      const toP = p.clone().negate().normalize(), Z = v3(ax.Z);
      const Y = new THREE.Vector3().crossVectors(Z, toP).normalize(), Zc = new THREE.Vector3().crossVectors(toP, Y);
      mesh.matrix.makeBasis(toP.clone().negate(), Zc, Y).scale(new THREE.Vector3(s, s, s)).setPosition(p);
      return { ...m, p, distR: m.v ? Math.hypot(...m.v) / R : 0 };
    });
    this.extent = Math.max(1.6, ...this.moonList.map(m => m.distR * 1.08));
    this.satList = this.satDefs && this.showSats !== false ? this.placeSats(date) : [];
    this.hideSatNodes();
    this.buildOrbits();
    // Ausdehnung im Blick von der Erde (senkrecht zur Sichtlinie); mit Bahnen: ganze Bahnen
    const gv = this.gdir ? v3(this.gdir) : null;
    const seps = this.orbitExt ? this.orbitExt.earth
      : (gv ? this.moonList.map(m => { const d = m.p.dot(gv); return Math.sqrt(Math.max(0, m.p.lengthSq() - d * d)); }) : this.moonList.map(m => m.distR)).sort((a, b) => a - b);
    if (this.orbitExt) this.extent = Math.max(this.extent, this.orbitExt.pole * 1.05);
    // ein einzelner sehr weit entfernter Mond (z. B. Iapetus) bekommt einen Randpfeil statt die Ansicht zu dominieren
    let ext = seps.length ? seps[seps.length - 1] : 0;
    if (seps.length > 2 && ext > 2 * seps[seps.length - 2]) ext = seps[seps.length - 2];
    this.extentEarth = Math.max(this.rings ? 2.4 : 1.6, ext * 1.12);
    this.moonList = this.moonList.concat(this.satList);
    return this;
  }
  setBoost(b) { this.boost = b; }
  // ---------- Satelliten (nur Erde) ----------
  setSats(list) { this.satDefs = list; this.satNodes = this.satNodes || new Map(); }
  ecefToWorld(e) { const a = this.axes; return new THREE.Vector3(a.X[0] * e[0] + a.Y[0] * e[1] + a.Z[0] * e[2], a.X[1] * e[0] + a.Y[1] * e[1] + a.Z[1] * e[2], a.X[2] * e[0] + a.Y[2] * e[1] + a.Z[2] * e[2]); }
  satNode(s) {
    let n = this.satNodes.get(s.id);
    if (n === undefined) {
      const md = satModel(s.model); n = md ? { md } : null; this.satNodes.set(s.id, n);
      if (md) { md.group.matrixAutoUpdate = false; md.group.visible = false; md.group.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); this.scene.add(md.group); }
    }
    return n;
  }
  hideSatNodes() { if (this.satNodes) for (const [id, n] of this.satNodes) if (n && !(this.satList || []).some(m => m.sat.id === id)) n.md.group.visible = false; }
  // Lage (erdfest aus SGP4, über die Achsen des Erdmodells ins ICRF), Fluglage und Solarflügel zur Sonne
  placeSats(date) {
    const R = this.def.r, sun = v3(this.sunDir), out = [], ZE = v3(this.axes.Z);
    for (const s of this.satDefs) {
      const st = satState(s, date); if (!st) continue;
      const pw = this.ecefToWorld(st.ecef), c = Math.cos(st.gst), sn = Math.sin(st.gst), v = st.vel;
      const vw = this.ecefToWorld([v[0] * c + v[1] * sn, -v[0] * sn + v[1] * c, v[2]]).normalize();   // inertiale Flugrichtung
      const p = pw.clone().multiplyScalar(1 / R);
      let bx, by, bz;
      if (s.att === 'inertial') {   // Teleskop quer zur Sonne, Sonne auf der Flügelseite; je Teleskop ein anderes Ziel
        bz = sun.clone().negate(); bx = new THREE.Vector3().crossVectors(sun, ZE); if (bx.lengthSq() < 1e-8) bx.set(1, 0, 0);
        bx.normalize().applyAxisAngle(sun, (s.id % 360) * D2R); by = new THREE.Vector3().crossVectors(bz, bx);
      } else { bz = pw.clone().normalize().negate(); by = new THREE.Vector3().crossVectors(bz, vw).normalize(); bx = new THREE.Vector3().crossVectors(by, bz); }
      const n = this.satNode(s);
      if (n) {
        const md = n.md, sc = 1 / (R * 1000);
        md.group.matrix.makeBasis(bx, by, bz).scale(new THREE.Vector3(sc, sc, sc)).setPosition(p); md.group.matrixWorldNeedsUpdate = true;
        const sl = new THREE.Vector3(sun.dot(bx), sun.dot(by), sun.dot(bz));
        for (const w of md.wings) {
          const sp = sl.clone().addScaledVector(w.axis, -w.axis.dot(sl)); if (sp.lengthSq() < 1e-8) continue;
          sp.normalize(); w.pivot.quaternion.setFromAxisAngle(w.axis, Math.atan2(w.axis.dot(new THREE.Vector3().crossVectors(w.n0, sp)), w.n0.dot(sp)));
        }
        n.r = md.r;
      }
      out.push({ name: 'sat:' + s.id, label: satName(s), r: (n ? n.r : s.size / 2) / 1000, v: pw.toArray(), p, sat: s, st, period: satPeriodMin(s) / 1440, distR: pw.length() / R, approx: false });
    }
    return out;
  }
  // Bild für Bild: Erddrehung und Satelliten zur Zeit date (die Monde ändern sich in Sekunden nicht sichtbar)
  live(date) {
    if (!this.satDefs || this.showSats === false || !this.axes) return;
    const time = A.MakeTime(date), ax = bodyAxes(this.def, time), d = this.def;
    this.planet.matrix.makeBasis(v3(ax.X).negate(), v3(ax.Z), v3(ax.Y)).multiply(new THREE.Matrix4().makeScale(1, (d.rp || d.r) / d.r, 1));
    this.axes = ax; this.date = date;
    this.satList = this.placeSats(date);
    this.moonList = this.moonList.filter(m => !m.sat).concat(this.satList);
  }
}

// ---------- Bedienung (gemeinsam für Planeten- und Sonnensystemansicht) ----------
// OrbitControls merkt sich die Drehachse beim Erzeugen; hier wird sie nachträglich gesetzt.
export function setOrbitUp(controls, up) {
  controls.object.up.copy(up).normalize();
  controls._quat.setFromUnitVectors(controls.object.up, new THREE.Vector3(0, 1, 0));
  controls._quatInverse.copy(controls._quat).invert();
}
export const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export function slerpDir(a, b, e) {
  const q = new THREE.Quaternion().setFromUnitVectors(a, b);
  return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, e)).normalize();
}
// Tippen (ohne Ziehen) und Doppeltippen erkennen, ohne die Dreh-/Zoomgesten zu stören
export function bindTap(el, onTap) {
  const down = new Map(); let multi = false;
  el.addEventListener('pointerdown', e => { down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() }); if (down.size > 1) multi = true; });
  const up = e => {
    const d = down.get(e.pointerId); down.delete(e.pointerId);
    if (!d) return;
    const wasMulti = multi; if (!down.size) multi = false;
    if (wasMulti || e.type === 'pointercancel') return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 450) return;
    const r = el.getBoundingClientRect(); onTap(e.clientX - r.left, e.clientY - r.top);
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

// Tipp auf den Namen neben einem Kreis (DOM-Beschriftung): liefert das Beschriftungselement, sonst null.
// x, y relativ zur Zeichenfläche wie bei bindTap; 4–6 px Rand für Finger
export function labelAt(labelsEl, canvas, x, y) {
  const cr = canvas.getBoundingClientRect(), X = cr.left + x, Y = cr.top + y;
  for (const el of labelsEl.children) {
    if (el.hidden || el.classList.contains('crowd')) continue;
    const sp = el.querySelector('span'); if (!sp) continue;
    const r = sp.getBoundingClientRect(); if (!r.width) continue;
    if (X >= r.left - 4 && X <= r.right + 4 && Y >= r.top - 6 && Y <= r.bottom + 6) return el;
  }
  return null;
}

// ---------- Interaktive Ansicht ----------
export class Orrery {
  constructor(host, labels) {
    this.host = host; this.labelsEl = labels;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });   // Macs mit zwei Grafikchips: die starke nehmen
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio)); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x02060b, 1);
    host.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.001, 6000);
    const c = this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(c, { enableDamping: true, dampingFactor: 0.085, rotateSpeed: 0.75, zoomSpeed: 1.15, enablePan: false, minDistance: 1.25, maxDistance: 2000 });
    c.addEventListener('start', () => { this.userMoved = true; if (this.fly) this.fly.dir1 = null; });
    bindTap(this.renderer.domElement, (x, y) => this.tap(x, y));
    this.onResize = () => this.resize(); window.addEventListener('resize', this.onResize);
    // Größe der Bühne ändert sich mit dem Infotext darunter: Zeichenfläche immer mitführen
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); }
    this.running = false; this.viewKind = 'earth'; this.userMoved = false; this.fly = null; this.follow = null; this.scr = new Map(); this.lastEmpty = 0;
    this.resize();
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.sys && !this.userMoved && !this.fly && !this.follow) this.view(this.viewKind, true);
  }
  show(sys, keepView) {
    const fresh = this.sys !== sys, names = sys.moonList.map(m => m.name).join('|');
    this.sys = sys;
    if (fresh || names !== this.names || !this.labels) {
      // nur bei neuem System neu aufbauen (sonst flackert die Markierung beim Zeitregler)
      this.labelsEl.innerHTML = ''; this.labels = new Map();
      for (const m of sys.moonList) {
        const el = document.createElement('div'); el.className = 'olabel' + (m.sat ? ' sat' : ''); el.innerHTML = `<i></i><span>${m.label || moonName(m.name)}</span>`;
        this.labelsEl.appendChild(el); this.labels.set(m.name, el);
      }
      this.lw = new Map([...this.labels].map(([n, el]) => [n, el.querySelector('span').offsetWidth + 22]));
      this.names = names;
    }
    for (const [n, el] of this.labels) el.classList.toggle('focus', sys.focus === n);
    // Reihenfolge für Namenskollisionen: gewählter Mond, dann große vor kleinen
    this.order = [...sys.moonList].sort((a, b) => (b.name === sys.focus) - (a.name === sys.focus) || b.r - a.r).map(m => m.name);
    if (fresh) {
      // Drehachse = Pol des Planeten: waagerechtes Wischen dreht um die Achse, senkrechtes kippt
      setOrbitUp(this.controls, v3(sys.axes.Z));
      this.follow = null; this.fly = null; this.controls.minDistance = 1.25;
    }
    if (!keepView) this.view('earth', true);
    if (!this.running) { this.running = true; const loop = () => { if (!this.running) return; try { this.frame(); } catch (e) { if (!this.loopErr) { this.loopErr = true; console.error(e); } } requestAnimationFrame(loop); }; loop(); }
  }
  // Kamera-Richtung und Abstand der drei festen Ansichten
  viewPose(kind) {
    const s = this.sys, fovR = this.camera.fov * D2R / 2, fit = Math.min(1, this.camera.aspect);
    const toEarth = v3(s.gdir || s.sunDir.map(x => -x)).negate().normalize(), Z = v3(s.axes.Z);
    if (kind === 'pole') {
      // von oben, leicht zur Erde gekippt: die Erde liegt unten im Bild
      const perp = toEarth.clone().addScaledVector(Z, -toEarth.dot(Z)); if (perp.lengthSq() < 1e-8) perp.set(1, 0, 0);
      return { dir: Z.clone().multiplyScalar(Math.cos(0.05)).addScaledVector(perp.normalize(), Math.sin(0.05)).normalize(), dist: s.extent / Math.tan(fovR) / fit * 1.05 };
    }
    if (kind === 'planet') return { dir: toEarth, dist: 4.5 / Math.tan(fovR) / fit / 1.9 };
    return { dir: toEarth, dist: s.extentEarth / Math.tan(fovR) / fit * 1.05 };
  }
  view(kind, instant) {
    const s = this.sys; if (!s) return;
    this.viewKind = kind; this.userMoved = false; this.follow = null; this.controls.minDistance = 1.25;
    const { dir, dist } = this.viewPose(kind);
    if (instant) { this.fly = null; this.controls.target.set(0, 0, 0); this.camera.position.copy(dir).multiplyScalar(dist); this.controls.update(); }
    else this.flyTo(() => new THREE.Vector3(), dist, dir);
  }
  flyTo(goal, dist, dir, dur = 1000) {
    const c = this.controls, cam = this.camera;
    this.fly = { t0: performance.now(), dur, from: c.target.clone(), goal, d0: Math.max(1e-6, cam.position.distanceTo(c.target)), d1: dist,
      dir0: cam.position.clone().sub(c.target).normalize(), dir1: dir ? dir.clone().normalize() : null };
  }
  moonWorld(name) { const m = this.sys && this.sys.moonList.find(x => x.name === name); return m ? m.p.clone() : new THREE.Vector3(); }
  // Mond anfliegen und ihm folgen (auch beim Verschieben der Zeit)
  focusMoon(name) {
    const s = this.sys, m = s && s.moonList.find(x => x.name === name); if (!m) return;
    const sr = (m.r / s.def.r) * (m.sat ? 1 : s.boost), get = () => this.moonWorld(name);
    this.controls.minDistance = sr * 1.3;
    // Satelliten von der Sonnenseite und etwas von oben anfliegen, die Erde im Hintergrund
    let dir = null;
    if (m.sat) { const up = m.p.clone().normalize(), sun = v3(s.sunDir), side = new THREE.Vector3().crossVectors(up, sun); dir = sun.multiplyScalar(0.8).addScaledVector(up, 0.45).addScaledVector(side, 0.35).normalize(); }
    this.flyTo(get, m.sat ? sr * 4 : Math.max(sr * 8, 0.002), dir, m.sat ? 1600 : 1200); this.follow = get; this.userMoved = true;
  }
  // zurück zum Planeten, Blickrichtung bleibt
  focusPlanet() {
    if (!this.sys) return;
    this.follow = null; this.controls.minDistance = 1.25;
    this.flyTo(() => new THREE.Vector3(), this.viewPose(this.viewKind).dist, null, 1000);
  }
  tap(x, y) {
    if (!this.sys) return;
    const lab = this.labels && labelAt(this.labelsEl, this.renderer.domElement, x, y);
    if (lab) for (const [n, el] of this.labels) if (el === lab && !(this.scr.get(n) || {}).hidden) { this.onPick && this.onPick(n); return; }
    let best = null, bd = 1e9;
    for (const [name, p] of this.scr) {
      if (p.hidden) continue;
      const d = Math.hypot(p.x - x, p.y - y) + (p.behind ? 12 : 0);
      if (d < Math.max(26, p.pr + 6) && d < bd) { bd = d; best = name; }
    }
    if (best) { this.onPick && this.onPick(best); return; }
    // Planetenscheibe getroffen?
    const q = new THREE.Vector3().project(this.camera), dist = this.camera.position.length();
    const pr = (1 / dist) / Math.tan(this.camera.fov * D2R / 2) * this.h / 2;
    const px = (q.x + 1) / 2 * this.w, py = (1 - q.y) / 2 * this.h;
    if (q.z < 1 && Math.hypot(px - x, py - y) < Math.max(pr, 20)) { this.onPick && this.onPick(null); return; }
    const t = performance.now();
    if (t - this.lastEmpty < 380) { this.lastEmpty = 0; this.onEmptyDouble && this.onEmptyDouble(); } else this.lastEmpty = t;
  }
  frame() {
    const s = this.sys, c = this.controls, cam = this.camera;
    if (s.satDefs && s.clock) s.live(s.clock());
    if (this.fly) {
      const f = this.fly, t = Math.min(1, (performance.now() - f.t0) / f.dur), e = ease(t), g = f.goal();
      const tgt = f.from.clone().lerp(g, e), d = Math.exp(Math.log(f.d0) + (Math.log(f.d1) - Math.log(f.d0)) * e);
      const dir = f.dir1 ? slerpDir(f.dir0, f.dir1, e) : cam.position.clone().sub(c.target).normalize();
      c.target.copy(tgt); cam.position.copy(tgt).addScaledVector(dir, d);
      if (t >= 1) this.fly = null;
    } else if (this.follow) {
      const dl = this.follow().sub(c.target);
      if (dl.lengthSq() > 0) { c.target.add(dl); cam.position.add(dl); }
    }
    c.update();
    const dist = cam.position.distanceTo(c.target), near = Math.max(1e-10, dist * 0.004);
    // Bahn des angeflogenen Mondes aus der Nähe ausblenden (liefe sonst als Strich durch die Kugel)
    const fm = this.follow && s.focus && s.moonList.find(m => m.name === s.focus), fr = fm ? (fm.r / s.def.r) * (fm.sat ? 1 : s.boost) : 0;
    s.orbitGroup.children.forEach(l => { l.visible = !(fm && l.userData.moon === fm.name && dist < fr * (fm.sat ? 400 : 60)); });
    // Satellitenmodelle nur zeichnen, wenn sie mindestens einen halben Bildpunkt groß erscheinen
    if (s.satNodes) { const kp = 1 / Math.tan(cam.fov * D2R / 2) * (this.h || 1) / 2; for (const m of s.moonList) if (m.sat) { const n = s.satNodes.get(m.sat.id); if (n) n.md.group.visible = m.r / s.def.r / Math.max(1e-12, m.p.distanceTo(cam.position)) * kp > 0.5; } }
    if (Math.abs(cam.near - near) > near * 0.2) { cam.near = near; cam.updateProjectionMatrix(); }
    this.renderer.render(s.scene, cam);
    const w = this.w || 1, h = this.h || 1, camPos = cam.position, placed = [], byName = new Map(s.moonList.map(m => [m.name, m]));
    const kPx = 1 / Math.tan(cam.fov * D2R / 2) * h / 2;
    for (const name of this.order || []) {
      const m = byName.get(name), el = this.labels.get(name); if (!m || !el) continue;
      const q = m.p.clone().project(cam);
      if (q.z > 1) { el.hidden = true; this.scr.set(name, { hidden: true }); continue; }
      const off = Math.abs(q.x) > 0.97 || Math.abs(q.y) > 0.93;
      if (off) { const k = Math.max(Math.abs(q.x) / 0.9, Math.abs(q.y) / 0.86); q.x /= k; q.y /= k; }
      el.classList.toggle('edge', off);
      // vom Planeten verdeckt?
      const toM = m.p.clone().sub(camPos), dM = toM.length(); toM.normalize();
      const tc = -camPos.dot(toM), closest = camPos.clone().add(toM.clone().multiplyScalar(tc)).length();
      const behind = tc > 0 && tc < dM && closest < 1;
      el.hidden = false; el.classList.toggle('behind', behind);
      const x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h;
      // Ring passt sich der sichtbaren Mondscheibe an
      const pr = off ? 0 : ((m.r / s.def.r) * (m.sat ? 1 : s.boost) / dM) * kPx, ring = Math.min(240, Math.max(14, 2 * pr + 12));
      el.style.setProperty('--d', ring.toFixed(1) + 'px');
      // Namen nicht übereinander schreiben: verdeckter Name wird ausgeblendet, der Kreis bleibt
      const lw = this.lw.get(name) || 80, r = [x - ring / 2, y - 9, x + ring / 2 + lw - 14, y + 9];
      const crowd = placed.some(p => r[0] < p[2] && p[0] < r[2] && r[1] < p[3] && p[1] < r[3]);
      el.classList.toggle('crowd', crowd);
      placed.push(crowd ? [x - 8, y - 8, x + 8, y + 8] : r);
      el.style.transform = `translate(${x}px,${y}px)`;
      this.scr.set(name, { x, y, pr, behind, hidden: false });
    }
  }
  stop() { this.running = false; }
}

// ---------- Teleskopbild: Planet mit Monden lagerichtig für die Himmelskarte ----------
export class SkyPlanetRenderer {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setClearColor(0x000000, 0); this.renderer.shadowMap.enabled = true;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
    this.systems = new Map();
  }
  system(id) { if (!this.systems.has(id)) this.systems.set(id, new SystemScene(id)); return this.systems.get(id); }
  // up: Bildschirm-Oben als ICRF-Vektor; pxPerR: Pixel pro Planetenradius
  render(sys, up, pxPerR, W, H) {
    const w = Math.round(W), h = Math.round(H);
    if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false);
    const g = v3(sys.gdir), c = this.camera;
    c.left = -w / 2 / pxPerR; c.right = w / 2 / pxPerR; c.top = h / 2 / pxPerR; c.bottom = -h / 2 / pxPerR;
    c.near = 0.1; c.far = 2 * (sys.extent + 200); c.position.copy(g.clone().multiplyScalar(-(sys.extent + 200)));
    c.up.copy(v3(up)); c.lookAt(0, 0, 0); c.updateProjectionMatrix();
    this.renderer.render(sys.scene, c);
    return this.canvas;
  }
}
