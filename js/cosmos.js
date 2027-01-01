// Kosmos in 3D: Milchstraße (Modell nach Messdaten), Lokale Gruppe, Lokales Volumen,
// Galaxienhaufen, Superhaufen, kosmisches Netz (2MRS) und Hintergrundstrahlung (Planck).
// Einheit: kpc. Welt = galaktozentrisch: Zentrum im Ursprung, Sonne bei (−R0, 0, z☉),
// x zeigt von der Sonne zum Zentrum, y in Richtung l = 90°, z zum galaktischen Nordpol.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { setOrbitUp, ease, bindTap, labelAt, slerpDir } from './planet3d.js';
import { typeParams, FEAT, orient } from './galaxies.js';
import { GalaxyImpostors, galaxyParams, seedOf } from './galimp.js';
import { tl, EN, LOC } from './i18n.js';
import { STARS, STAR_NOTES, StarModel, starColor } from './stars.js';
// Galaxien mit deutschem Namen in der Local Volume Database: englischer Anzeigename
const GAL_EN = { 'Barnards Galaxie': 'Barnard’s Galaxy', 'Blackeye-Galaxie (M64)': 'Black Eye Galaxy (M64)', 'Bodes Galaxie (M81)': 'Bode’s Galaxy (M81)', 'Circinusgalaxie': 'Circinus Galaxy',
  'Dreiecksgalaxie': 'Triangulum Galaxy', 'Feuerwerksgalaxie': 'Fireworks Galaxy', 'Große Magellansche Wolke': 'Large Magellanic Cloud', 'Kleine Magellansche Wolke': 'Small Magellanic Cloud',
  'Nadelgalaxie': 'Needle Galaxy', 'Sombrerogalaxie (M104)': 'Sombrero Galaxy (M104)', 'Sonnenblumen-Galaxie (M63)': 'Sunflower Galaxy (M63)', 'Südliche Feuerradgalaxie (M83)': 'Southern Pinwheel Galaxy (M83)',
  'Whirlpool-Galaxie (M51)': 'Whirlpool Galaxy (M51)', 'Zigarrengalaxie (M82)': 'Cigar Galaxy (M82)', 'Andromedagalaxie': 'Andromeda Galaxy', 'Sagittarius-Zwerggalaxie': 'Sagittarius Dwarf Galaxy' };
const GROUP_EN = { 'M81-Gruppe': 'M81 Group', 'Centaurus-A-Gruppe': 'Centaurus A Group', 'Sculptor-Gruppe': 'Sculptor Group', 'Leo-I-Gruppe': 'Leo I Group', 'Maffei-Gruppe': 'Maffei Group' };

const D2R = Math.PI / 180;
export const R0 = 8.275, ZSUN = 0.0208, LY = 3261.56;        // GRAVITY 2021; Bennett & Bovy 2019; Lj pro kpc
export const SUN = [-R0, 0, ZSUN];
const MEQ = [[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132], [0.4941094278755837, -0.4448296299600112, 0.7469822444972189], [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]];
export function galVec(ra, dec) {
  const a = ra * D2R, d = dec * D2R, e = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  return MEQ.map(r => r[0] * e[0] + r[1] * e[1] + r[2] * e[2]);
}
export const lbVec = (l, b) => [Math.cos(b * D2R) * Math.cos(l * D2R), Math.cos(b * D2R) * Math.sin(l * D2R), Math.sin(b * D2R)];
// Galaktischer Einheitsvektor → RA/Dec (Grad); MEQ ist orthogonal
export function eqOf(g) { const e = [0, 1, 2].map(i => MEQ[0][i] * g[0] + MEQ[1][i] * g[1] + MEQ[2][i] * g[2]); return [((Math.atan2(e[1], e[0]) / D2R) + 360) % 360, Math.asin(Math.max(-1, Math.min(1, e[2]))) / D2R]; }
export const worldRD = (ra, dec, d) => { const g = galVec(ra, dec); return [SUN[0] + d * g[0], SUN[1] + d * g[1], SUN[2] + d * g[2]]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const SG_N = new THREE.Vector3(...lbVec(47.37, 6.32));          // Pol der supergalaktischen Ebene
const GAL_N = new THREE.Vector3(0, 0, 1);

// Rotverschiebung → Entfernung: flaches ΛCDM, H0 = 70 km/s/Mpc, Ωm = 0,3.
// Geschwindigkeit bis 2000 km/s im System der Lokalen Gruppe (Karachentsev & Makarov 1996),
// ab 6000 km/s im Ruhesystem der Hintergrundstrahlung (Planck 2018), dazwischen gleitend.
export const C = 299792.458, H0 = 70, OM = 0.3;
const E = z => Math.sqrt(OM * (1 + z) ** 3 + 1 - OM);
export function zDist(z) { const n = 64; let s = 0; for (let i = 0; i < n; i++) s += 1 / E((i + 0.5) / n * z); return C / H0 * s * z / n * 1000; }
export function lookback(z) { const n = 64; let s = 0; for (let i = 0; i < n; i++) { const zz = (i + 0.5) / n * z; s += 1 / ((1 + zz) * E(zz)); } return 977.8 / H0 * s * z / n; }   // Mrd. Jahre
const APEX_LG = lbVec(93, -4), APEX_CMB = lbVec(264.021, 48.253);
export function vFrame(g, vh) {
  const vlg = vh + 316 * dot(g, APEX_LG), vcmb = vh + 369.82 * dot(g, APEX_CMB), w = Math.min(1, Math.max(0, (vlg - 2000) / 4000));
  return vlg + w * (vcmb - vlg);
}
export function worldV(ra, dec, vh) { const g = galVec(ra, dec), v = vFrame(g, vh), d = zDist(v / C); return { p: [SUN[0] + d * g[0], SUN[1] + d * g[1], SUN[2] + d * g[2]], v, d }; }

// Spiralarme nach Reid et al. 2019 (ApJ 885, 131), Tab. 2: geknickte logarithmische Spiralen, R0 = 8,15 kpc.
// β = galaktozentrischer Azimut (0 zur Sonne, wächst mit der galaktischen Länge); ψ Steigungswinkel vor/nach dem Knick.
export const ARMS = [
  { id: 'arm:norma', name: tl('Norma-Arm', 'Norma Arm'), bk: 18, pl: -1.0, ph: 19.5, rk: 4.46, b0: 5, b1: 54, w: 0.14 },
  { id: 'arm:sct', name: tl('Scutum-Centaurus-Arm', 'Scutum–Centaurus Arm'), bk: 23, pl: 14.1, ph: 12.1, rk: 4.91, b0: 0, b1: 104, w: 0.23 },
  { id: 'arm:sgr', name: tl('Sagittarius-Carina-Arm', 'Sagittarius–Carina Arm'), bk: 24, pl: 17.1, ph: 1.0, rk: 6.04, b0: 2, b1: 97, w: 0.27 },
  { id: 'arm:local', name: tl('Orion-Arm (Lokaler Arm)', 'Orion Arm (Local Arm)'), bk: 9, pl: 11.4, ph: 11.4, rk: 8.26, b0: -8, b1: 34, w: 0.31 },
  { id: 'arm:per', name: tl('Perseus-Arm', 'Perseus Arm'), bk: 40, pl: 10.3, ph: 8.7, rk: 8.87, b0: -23, b1: 115, w: 0.35 },
  { id: 'arm:out', name: tl('Äußerer Arm', 'Outer Arm'), bk: 18, pl: 3.0, ph: 9.4, rk: 12.24, b0: -16, b1: 71, w: 0.65 },
];
const armR = (a, beta) => a.rk * Math.exp(-(beta - a.bk) * D2R * Math.tan((beta < a.bk ? a.pl : a.ph) * D2R));
// Reid-Rahmen (Sonne bei x = −8,15) → Welt: heliozentrische Lage bleibt erhalten
const armXY = (R, beta) => [-R * Math.cos(beta * D2R) + 8.15 - R0, R * Math.sin(beta * D2R)];
const BAR_ANG = 27, BAR_LEN = 5.0;   // Wegg & Gerhard 2013 (27 ± 2°); Wegg, Gerhard & Portail 2015 (Halblänge 5,0 kpc)

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Weiche Leuchtpunkte, Größe in kpc; unter minPx energieerhaltend abgedunkelt
// opt.imp: Punkt tritt zurück, sobald die 3D-Scheibe der Galaxie (Attribut arad = sichtbarer Radius in kpc) einige Pixel groß ist
function glowMaterial(opt = {}) {
  return new THREE.ShaderMaterial({
    defines: Object.assign(opt.imp ? { IMP: 1 } : {}, opt.near ? { NEAR: 1 } : {}),
    uniforms: { uNear: { value: new THREE.Vector2(...(opt.near || [0, 1])) }, uScale: { value: 500 }, uMinPx: { value: opt.minPx ?? 1 }, uMaxPx: { value: opt.maxPx ?? 64 }, uGain: { value: opt.gain ?? 1 }, uFloor: { value: opt.floor ?? 0 }, uOpacity: { value: 1 }, uDpr: { value: 1 } },
    vertexShader: `attribute float asize; attribute vec3 acol; uniform float uScale, uMinPx, uMaxPx, uFloor, uDpr; uniform vec2 uNear; varying vec3 vC; varying float vA;
      #ifdef IMP
      attribute float arad;
      #endif
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        float px = asize * uScale * uDpr / max(-mv.z, 1e-9); float p = max(px, uMinPx * uDpr);
        vA = max(uFloor, min(1.0, px * px / (p * p))); gl_PointSize = min(p, uMaxPx * uDpr); vC = acol;
        #ifdef IMP
        vA *= 1.0 - 0.85 * clamp((arad * uScale / max(-mv.z, 1e-9) - 1.2) / 3.0, 0.0, 1.0);
        #endif
        #ifdef NEAR
        vA *= smoothstep(uNear.x, uNear.y, -mv.z);   // aus der Nähe übernimmt der Punkt der 3D-Galaxie (echte Farbe)
        #endif
      }`,
    fragmentShader: `uniform float uGain, uOpacity; varying vec3 vC; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0; if (r2 > 1.0) discard; float a = 1.0 - r2; a *= a;
        gl_FragColor = vec4(vC * uGain, a * vA * uOpacity); }`,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
// Galaxie als Volumen: Scheibe (eigene Textur: Licht + Staub) wird entlang des Sehstrahls abgetastet,
// der Bulge bzw. der Körper einer Elliptischen ist eine Summe von 3D-Gaußkörpern und wird analytisch integriert
// (Fehlerfunktion), vor und hinter der Staubschicht getrennt. Lokale Einheit: R25; Achsen u, v (Scheibe), n (Normale).
const GAL_VS = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GAL_FS = `precision highp float;
  uniform sampler2D uTex, uDust; uniform float uMaxN, uHasDust, uHasDisc, uTE, uE, uZh, uZd, uGD, uTau, uOp, uExpo, uH;
  uniform vec3 uCam, uBCol; uniform mat3 uBA; uniform vec4 uBS, uBW;
  varying vec3 vP;
  float erf1(float x){ float s = sign(x); x = abs(x); float t = 1.0 / (1.0 + 0.3275911 * x);
    float y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x); return s * y; }
  // Integral des Bulge-Lichts von t1 bis t2 längs o + t·d
  float bulge(vec3 o, vec3 d, float t1, float t2){
    vec3 a = uBA * o, b = uBA * d; float bb = max(dot(b, b), 1e-12), ab = dot(a, b), t0 = ab / bb, c2 = max(dot(a, a) - ab * t0, 0.0), lb = sqrt(bb), acc = 0.0;
    for (int k = 0; k < 4; k++) { float s = uBS[k], w = uBW[k];
      acc += w * exp(-c2 / (2.0 * s * s)) * s * 1.2533141 / lb * (erf1((t2 + t0) * lb / (s * 1.4142136)) - erf1((t1 + t0) * lb / (s * 1.4142136))); }
    return acc;
  }
  void main(){
    vec3 o = uCam, d = normalize(vP - uCam);
    // Schnitt mit dem Quader |u|,|v| < uE, |n| < uH
    vec3 bmax = vec3(uE, uE, uH), inv = 1.0 / (d + vec3(1e-9)), ta = (-bmax - o) * inv, tb = (bmax - o) * inv;
    vec3 tmin = min(ta, tb), tmax = max(ta, tb); float t1 = max(max(max(tmin.x, tmin.y), tmin.z), 0.0), t2 = min(min(tmax.x, tmax.y), tmax.z);
    if (t2 <= t1) discard;
    vec3 col = vec3(0.0); float T = 1.0;
    // Ebene der Scheibe (n = 0) trennt den Bulge in vorderen und hinteren Teil
    float tp = abs(d.z) > 1e-6 ? -o.z / d.z : -1.0; bool cross = tp > t1 && tp < t2;
    if (uHasDisc > 0.5) {
      // Abschnitt innerhalb der Scheibenschicht |n| < 4·zh
      float hz = 4.0 * uZh, s1 = t1, s2 = t2;
      if (abs(d.z) > 1e-6) { float za = (-hz - o.z) / d.z, zb = (hz - o.z) / d.z; s1 = max(t1, min(za, zb)); s2 = min(t2, max(za, zb)); }
      else if (abs(o.z) > hz) s2 = s1;
      if (s2 > s1) {
        // Schrittzahl nach Weglänge in der Schicht: in Kantenlage mehr Schritte, damit keine Streifen entstehen
        float N = clamp(floor((s2 - s1) / (0.6 * uZh)), 12.0, uMaxN), dt = (s2 - s1) / N, j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 0; i < 72; i++) { if (float(i) >= N) break;
          vec3 p = o + d * (s1 + (float(i) + j) * dt);
          vec2 uv = vec2(p.x / uTE * 0.5 + 0.5, p.y / uTE * 0.5 + 0.5); bool inT = max(abs(p.x), abs(p.y)) < uTE;
          vec4 tx = inT ? vec4(texture2D(uTex, uv).rgb, uHasDust > 0.5 ? pow(texture2D(uDust, uv).r, 1.0 / 0.7) : 0.0) : vec4(0.0);
          float zl = exp(-abs(p.z) / uZh) / (2.0 * uZh), zd = exp(-abs(p.z) / uZd) / (2.0 * uZd);
          float tau = tx.a * 2.0 * uTau * zd * dt;
          col += T * tx.rgb * uGD * zl * dt * (tau > 1e-4 ? (1.0 - exp(-tau)) / tau : 1.0);
          T *= exp(-tau);
        }
      }
    }
    float bf = cross ? bulge(o, d, t1, tp) : bulge(o, d, t1, t2), bk = cross ? bulge(o, d, tp, t2) : 0.0;
    col += uBCol * (bf + bk * T);
    col = 1.0 - exp(-col * uExpo);
    float a = (1.0 - T) * uOp; gl_FragColor = vec4(col * uOp, a);
  }`;
// Zwerge: Gaußkomponenten (in r_h) als Näherung an ein exponentielles Profil
const DW_S = [0.3, 0.6, 1.0, 1.7], DW_W = [0.12, 0.33, 0.38, 0.17];
function galaxyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uMaxN: { value: Math.min(innerWidth, innerHeight) < 600 ? 36 : 72 }, uTex: { value: null }, uDust: { value: null }, uHasDust: { value: 0 }, uHasDisc: { value: 0 }, uTE: { value: 1.2 }, uE: { value: 1.2 }, uZh: { value: 0.03 }, uZd: { value: 0.015 }, uGD: { value: 1 }, uTau: { value: 1 }, uOp: { value: 1 }, uExpo: { value: 1.6 }, uH: { value: 0.2 },
      uCam: { value: new THREE.Vector3() }, uBCol: { value: new THREE.Vector3(1, 0.82, 0.6) }, uBA: { value: new THREE.Matrix3() }, uBS: { value: new THREE.Vector4(1, 1, 1, 1) }, uBW: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: GAL_VS, fragmentShader: GAL_FS, side: THREE.BackSide,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}
function points(pos, size, col, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('asize', new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute('acol', new THREE.Float32BufferAttribute(col, 3));
  const p = new THREE.Points(g, mat); p.frustumCulled = false; return p;
}
function fatLine(pts, color, width, opacity, dashed) {
  const flat = []; for (const p of pts) flat.push(p[0], p[1], p[2]);
  const mat = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthTest: false, depthWrite: false, dashed: !!dashed });
  const l = new Line2(new LineGeometry().setPositions(flat), mat); l.computeLineDistances(); l.frustumCulled = false; return l;
}
// Kreis in einer Ebene (Normale n) um c
function circlePts(c, r, n, N = 160) {
  const nn = new THREE.Vector3(...n).normalize(), a = new THREE.Vector3(1, 0, 0);
  if (Math.abs(nn.dot(a)) > 0.9) a.set(0, 1, 0);
  const u = a.clone().cross(nn).normalize(), v = nn.clone().cross(u), out = [];
  for (let k = 0; k <= N; k++) { const t = k / N * 2 * Math.PI, x = Math.cos(t) * r, y = Math.sin(t) * r; out.push([c[0] + u.x * x + v.x * y, c[1] + u.y * x + v.y * y, c[2] + u.z * x + v.z * y]); }
  return out;
}

// Farbschema wie im Planetenmodell: Linien und Namen türkis, Fokus bernstein; Leuchtpunkte in gedämpften Naturtönen
const LINE = 0x46d6e6, FOCUS = 0xffb547, GIANT = '#ff6a1f';   // GIANT: Hervorhebung der Riesensterne (neonorange)
const COL = { sun: '#ffe3a3', bh: '#ffb547', mw: '#d4f3f6', arm: '#46d6e6', gc: '#8fc9d1', gal: '#46d6e6', group: '#46d6e6', cluster: '#46d6e6', scl: '#46d6e6', web: '#46d6e6', univ: '#46d6e6' };
const GLOW = { spiral: '#c4dcff', ell: '#ffe2b8', dwarf: '#a9c3cc' };
COL.exo = '#46d6e6';
// Bekannte Planetensysteme: deutscher Name und Wikipedia-Artikel (sonst Name aus dem NASA Exoplanet Archive)
export const EXO_FAMOUS = {
  'Proxima Cen': ['Proxima Centauri', 'Proxima Centauri'], "Barnard's star": [tl('Barnards Pfeilstern', 'Barnard’s Star'), 'Barnards Pfeilstern'],
  'eps Eri': ['Epsilon Eridani', 'Epsilon Eridani'], 'tau Cet': ['Tau Ceti', 'Tau Ceti'], 'Ross 128': ['Ross 128', 'Ross 128'],
  "Teegarden's Star": [tl('Teegardens Stern', 'Teegarden’s Star'), 'Teegardens Stern'], 'Kapteyn': [tl('Kapteyns Stern', 'Kapteyn’s Star'), 'Kapteyns Stern'], 'eps Ind A': ['Epsilon Indi A', 'Epsilon Indi'],
  'GJ 581': ['Gliese 581', 'Gliese 581'], 'GJ 667 C': ['Gliese 667 C', 'Gliese 667'], 'GJ 876': ['Gliese 876', 'Gliese 876'], 'GJ 1214': ['Gliese 1214', 'Gliese 1214 b'],
  'TRAPPIST-1': ['TRAPPIST-1', 'Trappist-1'], '51 Peg': ['51 Pegasi', 'Dimidium'], '55 Cnc': ['55 Cancri', '55 Cancri'], 'bet Pic': ['Beta Pictoris', 'Beta Pictoris'],
  'HR 8799': ['HR 8799', 'HR 8799'], 'PSR B1257+12': ['PSR B1257+12 (Lich)', 'Lich (Pulsar)'], 'KOI-351': ['Kepler-90', 'Kepler-90'],
  'Kepler-186': ['Kepler-186', 'Kepler-186'], 'Kepler-452': ['Kepler-452', 'Kepler-452'], 'Kepler-22': ['Kepler-22', 'Kepler-22'], 'Kepler-16': ['Kepler-16', 'Kepler-16'],
  'Kepler-10': ['Kepler-10', 'Kepler-10'], 'Kepler-444': ['Kepler-444', 'Kepler-444'], 'CoRoT-7': ['CoRoT-7', 'CoRoT-7'], 'HD 209458': ['HD 209458', 'HD 209458 b'],
  'HD 189733': ['HD 189733', 'HD 189733 b'], 'WASP-39': ['WASP-39', 'WASP-39 b'], 'K2-18': ['K2-18', 'K2-18 b'], 'TOI-700': ['TOI-700', 'TOI-700'],
  'LHS 1140': ['LHS 1140', 'LHS 1140'], 'AU Mic': ['AU Microscopii', 'AU Microscopii'], 'OGLE-2005-BLG-390L': ['OGLE-2005-BLG-390L', 'OGLE-2005-BLG-390Lb'],
  'HD 10180': ['HD 10180', 'HD 10180'], 'Wolf 1061': ['Wolf 1061', 'Wolf 1061'], 'YZ Cet': ['YZ Ceti', 'YZ Ceti'], 'GJ 1061': ['Gliese 1061', 'Gliese 1061'],
};
export const METH_DE = { 'Transit': 'Transit', 'Radial Velocity': 'Radialgeschwindigkeit', 'Microlensing': 'Mikrolinseneffekt', 'Imaging': 'direkte Abbildung',
  'Transit Timing Variations': 'Transit-Zeitvariationen', 'Astrometry': 'Astrometrie', 'Eclipse Timing Variations': 'Bedeckungs-Zeitvariationen',
  'Orbital Brightness Modulation': 'Helligkeitsmodulation', 'Pulsar Timing': 'Pulsar-Timing', 'Pulsation Timing Variations': 'Pulsations-Zeitvariationen', 'Disk Kinematics': 'Scheibenkinematik' };
const C_LSS0 = new THREE.Color(0x2fa9b8), C_INK = new THREE.Color(0xd4f3f6), C_AMB = new THREE.Color(FOCUS);
const isEll = t => t && /^(E|cE|cD|S0|dSph|dE)/.test(t);
// Sichtbarer Radius einer 3D-Scheibe (Elliptische: 2,5 R_e; das Rechteck reicht weiter)
const visR = p => Math.hypot(...p.u) * (p.T <= -4.5 ? 0.4 : 1);
// MCXC-Kennung → Haufen der Liste unten; Virgo und Fornax mit katalogisierten Mitgliedern (VCC, FDS) statt nachgebildeter
const CAT_ID = { 'J1230.7+1220': 'virgo', 'J0338.4-3526': 'fornax', 'J1248.7-4118': 'centaurus', 'J1036.6-2731': 'hydra', 'J1614.3-6052': 'norma', 'J0319.7+4130': 'perseus', 'J1259.7+2756': 'coma' };
const CAT_CL = { 'J1230.7+1220': 1, 'J0338.4-3526': 1 };

// Galaxienhaufen (Mittelpunkt J2000, heliozentrische Geschwindigkeit km/s); Lage im Rotverschiebungsraum wie die 2MRS-Galaxien.
// ring: Radius R200 ≈ 1,52·r500 (kpc) wie alle Röntgenhaufen; die App nimmt den Wert aus MCXC, die Zahlen hier gelten nur ohne Katalog
export const CLUSTERS = [
  { id: 'virgo', name: tl('Virgo-Haufen', 'Virgo Cluster'), ra: 187.7059, dec: 12.3911, v: 1100, ring: 1140, view: 3400, parent: 'vsc', wiki: 'Virgo-Galaxienhaufen', dMeas: 16500, cone: 6 },
  { id: 'fornax', name: tl('Fornax-Haufen', 'Fornax Cluster'), ra: 54.6212, dec: -35.4507, v: 1425, ring: 610, view: 1800, parent: 'vsc', wiki: 'Fornax-Galaxienhaufen', dMeas: 20000, cone: 3 },
  { id: 'centaurus', name: tl('Centaurus-Haufen', 'Centaurus Cluster'), ra: 192.2052, dec: -41.3108, v: 3000, ring: 1260, view: 2200, parent: 'lan', wiki: 'Centaurus-Galaxienhaufen', cone: 2 },
  { id: 'hydra', name: tl('Hydra-Haufen', 'Hydra Cluster'), ra: 159.1784, dec: -27.5281, v: 3780, ring: 1070, view: 1900, parent: 'lan', wiki: 'Hydra-Galaxienhaufen', cone: 2 },
  { id: 'norma', name: tl('Norma-Haufen · Großer Attraktor', 'Norma Cluster · Great Attractor'), ra: 243.8946, dec: -60.9083, v: 4871, ring: 1370, view: 30000, parent: 'lan', wiki: 'Großer Attraktor', cone: 2 },
  { id: 'perseus', name: tl('Perseus-Haufen', 'Perseus Cluster'), ra: 49.9507, dec: 41.5117, v: 5366, ring: 1960, view: 2700, parent: 'web', wiki: 'Perseushaufen', cone: 2 },
  { id: 'coma', name: tl('Coma-Haufen', 'Coma Cluster'), ra: 194.953, dec: 27.981, v: 6925, ring: 1730, view: 3000, parent: 'web', wiki: 'Coma-Galaxienhaufen', cone: 2 },
  { id: 'shapley', name: tl('Shapley-Superhaufen', 'Shapley Supercluster'), ra: 201.9867, dec: -31.4956, v: 14400, ring: 15000, view: 60000, parent: 'web', wiki: 'Shapley-Superhaufen', cone: 3, scl: true },
];

export class CosmosView {
  constructor(host, labelsEl) {
    this.host = host; this.labelsEl = labelsEl;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });   // Macs mit zwei Grafikchips: die starke nehmen
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setClearColor(0x02060b, 1);
    host.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.001, 1e8);
    const c = this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(c, { enableDamping: true, dampingFactor: 0.085, rotateSpeed: 0.7, zoomSpeed: 1.35, enablePan: false, minDistance: 0.05, maxDistance: 6e7 });
    c.addEventListener('start', () => { if (this.fly) this.fly.user = true; });
    setOrbitUp(c, GAL_N);
    bindTap(r.domElement, (x, y) => this.tap(x, y));
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); }
    window.addEventListener('resize', () => this.resize());
    this.opts = { mw: true, arms: true, gcs: true, exo: true, stars: true, galaxies: true, web: true, rings: true, flow: true, xray: true, scale: true, cmb: true, labels: true };
    this.objs = []; this.byId = new Map(); this.lastEmpty = 0; this.running = false; this.mats = [];
  }
  // Datei mit Fortschritt laden (Bytes je Datei in this.got; für die Ladeanzeige)
  async getBuf(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url);
    const k = url.split('/').pop(), got = this.got || (this.got = {});
    if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); got[k] = b.byteLength; this.onBytes && this.onBytes(); return b; }
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[k] = n; this.onBytes && this.onBytes(); }
    const u = new Uint8Array(n); let o = 0; for (const x of parts) { u.set(x, o); o += x.length; } return u.buffer;
  }
  getJson(url) { return this.getBuf(url).then(b => JSON.parse(new TextDecoder().decode(b))); }
  // prog(Anteil 0…1, Text): Fortschritt für die Ladeanzeige. Alle Daten laden gleichzeitig; zwischen den Bauschritten
  // bekommt der Browser ein Bild, damit die Anzeige sich bewegt. Am Ende sind die Shader übersetzt (kein Haken beim ersten Flug).
  async init(base, prog = () => {}) {
    const step = async (f, txt) => { prog(f, txt); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };
    // erwartete Größen (Bytes), falls der Server keine Länge nennt; nur für die Anzeige
    const EXP = { 'lv.json': 171100, 'lss.json': 634, 'exo.json': 691728, 'galmod.json': 6592, 'galtex.json': 2435, 'galx.json': 47496, 'clusters.json': 147008, 'struct.json': 4273, 'struct.bin': 832074, 'lss.bin': 563381 };
    const mb = x => (x / 1048576).toLocaleString(tl('de-DE', 'en-GB'), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const keys = ks => { let g = 0, e = 0; for (const k of ks) { g += Math.min(EXP[k], (this.got || {})[k] || 0); e += EXP[k]; } return [g, e]; };
    const J = ['lv.json', 'lss.json', 'exo.json', 'galmod.json', 'galtex.json', 'galx.json', 'clusters.json'], B = ['struct.json', 'struct.bin', 'lss.bin'];
    let phase = 'json';
    this.onBytes = () => {
      if (phase === 'json') { const [g, e] = keys(J); prog(0.04 + 0.4 * g / e, tl(`Galaxien, Haufen, Exoplaneten · ${mb(g)} von ${mb(e)} MB`, `Galaxies, clusters, exoplanets · ${mb(g)} of ${mb(e)} MB`)); }
      else if (phase === 'bin') { const [g, e] = keys(B); prog(0.62 + 0.28 * g / e, tl(`Großstrukturen und kosmisches Netz · ${mb(g)} von ${mb(e)} MB`, `Large-scale structure and cosmic web · ${mb(g)} of ${mb(e)} MB`)); }
    };
    await step(0.04, tl('Galaxien, Haufen, Exoplaneten', 'Galaxies, clusters, exoplanets'));
    const opt = f => this.getJson(base + 'data/cosmos/' + f).catch(() => null);
    const [lv, lss, exo, gm, gt, gx, cl] = await Promise.all([this.getJson(base + 'data/cosmos/lv.json'), ...J.slice(1).map(opt)]);
    this.lv = lv; this.lss = lss;
    // NGC 5195 wechselwirkt mit M51 (Gezeitenbrücke). Ihre LVDB-Entfernungen (7,59 bzw. 7,66 Mpc) unterscheiden sich nur
    // im Rahmen der Messfehler; beide daher auf die Entfernung von M51 gesetzt, Himmelslage unverändert.
    const g51 = lv.gal.find(g => g.k === 'ngc_5194'), g95 = lv.gal.find(g => g.k === 'ngc_5195');
    if (g51 && g95) { const d51 = dist3(g51.p, SUN), v = g95.p.map((x, i) => x - SUN[i]), l = Math.hypot(...v); g95.p = v.map((x, i) => SUN[i] + x / l * d51); }
    await step(0.45, tl('Milchstraße', 'Milky Way'));
    this.buildBackdrop();
    this.buildMilkyWay();
    await step(0.48, tl('Exoplaneten', 'Exoplanets'));
    if (exo) this.buildExo(exo);
    this.buildStars();
    await step(0.51, tl('Lokale Gruppe und Galaxienmodelle', 'Local Group and galaxy models'));
    this.buildLocal(lv);
    if (gm) this.buildModels(gm, gt, base);
    this.buildDwarfs(lv);
    await step(0.55, tl('Galaxien und Galaxienhaufen', 'Galaxies and galaxy clusters'));
    this.buildImpostors(lv, gx, cl, lss);
    await step(0.59, tl('Großstrukturen', 'Large-scale structure'));
    this.pending = [];
    this.buildLarge(lss, base, cl);
    if (cl) this.buildIcm(cl);
    this.buildScale();
    phase = 'bin'; this.onBytes();
    await Promise.all(this.pending);
    phase = 'done'; this.onBytes = null;
    await step(0.92, tl('Grafik vorbereiten', 'Preparing graphics'));
    try { const hid = []; this.scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } });
      if (this.renderer.compileAsync) await this.renderer.compileAsync(this.scene, this.camera); else this.renderer.compile(this.scene, this.camera);
      for (const o of hid) o.visible = false; } catch (e) { console.warn(e); }
    prog(1, tl('Fertig', 'Done'));
    this.order = [...this.objs].sort((a, b) => b.prio - a.prio);
    for (const o of this.objs) o.lw = (o.el.querySelector('span').offsetWidth || o.name.length * 7) + 24;
    this.resize();
    const cam = this.camera;
    cam.up.copy(GAL_N);
    cam.position.set(...lbVec(-150, 38)).multiplyScalar(this.fitDist(22));
    this.controls.target.set(0, 0, 0);
    this.focus('mw', { instant: true });
    this.ready = true;
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  fitDist(r) { return r / Math.tan(this.camera.fov * D2R / 2) / Math.min(1, this.camera.aspect) * 1.08; }
  add(o) {
    o.prio = o.prio ?? 0; o.labR = o.labR ?? 10; o.r = o.r ?? 0.1;
    const el = document.createElement('div'); el.className = 'olabel slabel clab ' + o.kind; el.style.setProperty('--c', o.color || '#46d6e6');
    el.innerHTML = `<i></i><span>${o.name}</span>`; el.hidden = true; o.shown = false;
    this.labelsEl.appendChild(el); o.el = el;
    this.objs.push(o); this.byId.set(o.id, o); return o;
  }
  // ---------- Hintergrund ----------
  // Tiefe des Raums: dunkler Verlauf im Expanse-Ton (reine Gestaltung) und ein feiner Schimmer aus Galaxien jenseits
  // der Kataloge. Die Lichtpunkte sind zufällig (keine echten Positionen), aber gleichmäßig über den Himmel verteilt
  // (Zellen nach Raumwinkel gewichtet), die Helligkeiten folgen grob den Galaxienzählungen (viele schwache, wenige
  // helle). Von innerhalb der Milchstraße dimmt der Staub der Scheibe den Schimmer nach einem vereinfachten
  // Kosekansgesetz (A_B ≈ 0,15 mag / |sin b|): Zone der Vermeidung. Der Hintergrund liegt unendlich fern (keine Parallaxe).
  buildBackdrop() {
    const small = Math.min(innerWidth, innerHeight) < 600;
    const mat = this.bgMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uTan: { value: new THREE.Vector2(1, 1) }, uRot: { value: new THREE.Matrix3() }, uPx: { value: 0.001 }, uRes: { value: new THREE.Vector2(1, 1) }, uZoa: { value: 1 }, uA: { value: 1 } },
      vertexShader: `uniform vec2 uTan; uniform mat3 uRot; varying vec3 vD;
        void main() { vD = uRot * vec3(position.x * uTan.x, position.y * uTan.y, -1.0); gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
      fragmentShader: `precision highp float; varying vec3 vD; uniform float uPx, uZoa, uA; uniform vec2 uRes;
        vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
        // eine Lage zufälliger Lichtpunkte auf einem Würfelnetz (N Zellen je Kante, Anteil besetzter Zellen prob)
        vec3 layer(vec3 d, float N, float prob, float sig, float el, float seed) {
          vec3 a = abs(d); vec2 uv; float f; float sg;
          if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; sg = sign(d.x); f = 0.5 + 0.5 * sg; }
          else if (a.y >= a.z) { uv = d.xz / a.y; sg = sign(d.y); f = 2.5 + 0.5 * sg; }
          else { uv = d.xy / a.z; sg = sign(d.z); f = 4.5 + 0.5 * sg; }
          vec2 c = floor((uv * 0.5 + 0.5) * N);
          vec3 r = h33(vec3(c, f * 131.0 + seed));
          vec2 cu = (c + 0.5) / N * 2.0 - 1.0;
          if (r.x > prob * pow(1.0 + dot(cu, cu), -1.5)) return vec3(0.0);   // gleich dicht je Raumwinkel
          vec2 q = (c + 0.22 + 0.56 * r.yz) / N * 2.0 - 1.0;
          vec3 p = f < 2.0 ? vec3(sg, q) : f < 4.0 ? vec3(q.x, sg, q.y) : vec3(q, sg);
          vec3 e = normalize(p) - d;
          vec3 s = h33(vec3(c.yx, seed + f * 17.0)), t = h33(vec3(c, seed + 5.0)) - 0.5;
          float b = pow(s.x, 3.2);                                            // viele schwache, wenige helle
          vec3 col = mix(vec3(1.0, 0.8, 0.62), vec3(0.72, 0.84, 1.0), s.y);   // alte rötliche und junge bläuliche Sternpopulationen
          // hellere ferne Galaxien als winzige geneigte Ellipsen (Achsenverhältnis zufällig), schwache als Punkte
          vec3 ax = normalize(t - d * dot(t, d) + 1e-6); float al = dot(e, ax), e2 = dot(e, e);
          float st = 1.0 + el * b * (0.4 + s.z), qa = mix(1.0, 0.35 + 0.5 * t.z + 0.25, el * b);
          float r2 = al * al / (st * st) + (e2 - al * al) / (st * st * qa * qa);
          return col * b * (exp(-r2 / (sig * sig * uPx * uPx)) + 0.35 * el * b * exp(-r2 / (9.0 * sig * sig * uPx * uPx)));
        }
        void main() {
          vec3 d = normalize(vD);
          vec2 sc = gl_FragCoord.xy / uRes - 0.5; sc.x *= uRes.x / uRes.y;
          float v = dot(sc, sc);
          vec3 base = vec3(0.0078, 0.0235, 0.043) * (1.32 - 0.9 * v) + vec3(0.0, 0.010, 0.012) * exp(-v * 3.2);
          vec3 g = layer(d, ${small ? '260.0' : '330.0'}, 0.5, 0.7, 0.0, 11.0) * 0.16
                 + layer(d, ${small ? '150.0' : '190.0'}, 0.34, 0.85, 0.0, 1.0) * 0.42
                 + layer(d, 56.0, 0.22, 1.1, 1.0, 7.0) * 0.6;
          float ext = 0.15 / max(abs(d.z), 0.004);                             // Staub der Scheibe (Magnituden)
          g *= mix(1.0, pow(10.0, -0.4 * ext), uZoa) * uA;
          vec3 o = base + g;
          o += (h33(vec3(gl_FragCoord.xy, 3.0)).x - 0.5) / 255.0;              // gegen Stufen im Verlauf
          gl_FragColor = vec4(o, 1.0);
        }`
    });
    const m = this.bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    m.frustumCulled = false; m.renderOrder = -100; this.scene.add(m);
  }
  // ---------- Milchstraße ----------
  buildMilkyWay() {
    const R = rng(20261230), N = Math.min(innerWidth, innerHeight) < 600 ? 52000 : 80000;
    const pos = [], size = [], col = [];
    const gauss = () => { let u = 0, v = 0; while (u === 0) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const lap = s => (R() < 0.5 ? -1 : 1) * -Math.log(1 - R()) * s;
    const push = (x, y, z, s, c, b = 1) => { pos.push(x, y, z); size.push(s * 0.5); col.push(c[0] * b, c[1] * b, c[2] * b); };
    const OLD = [1.0, 0.88, 0.72], YOUNG = [0.6, 0.76, 1.0], HII = [1.0, 0.74, 0.6], BULGE = [1.0, 0.8, 0.52], HALO = [0.85, 0.8, 0.7];
    // dünne Scheibe: Skalenlänge 2,6 kpc, Skalenhöhe 0,3 kpc (Bland-Hawthorn & Gerhard 2016)
    for (let i = 0; i < N * 0.34; i++) {
      const r = -2.6 * Math.log(R() * R()); if (r > 17 || r < 0.6) { i--; continue; }
      const t = R() * 2 * Math.PI; push(r * Math.cos(t), r * Math.sin(t), lap(0.3 * (r < 3 ? 0.6 : 1)), 0.11, OLD, 0.22 + 0.18 * R());
    }
    // Spiralarme: gemessene Abschnitte und deren Fortsetzung (gestrichelt verstanden: Rückseite unsicher)
    const armPts = [];
    for (const a of ARMS) {
      const flatLo = Math.abs(a.pl) < 5, flatHi = Math.abs(a.ph) < 5;
      let lo = a.b0, hi = a.b1;
      while (lo > a.b0 - (flatLo ? 40 : 170) && armR(a, lo - 1) < 16.5 && armR(a, lo - 1) > 3.1) lo--;
      while (hi < a.b1 + (flatHi ? 40 : 170) && armR(a, hi + 1) > 3.1 && armR(a, hi + 1) < 16.5) hi++;
      armPts.push({ a, lo, hi });
    }
    const total = armPts.reduce((s, q) => s + (q.hi - q.lo) * Math.sqrt(q.a.rk), 0);
    for (const q of armPts) {
      const n = Math.round(N * 0.42 * (q.hi - q.lo) * Math.sqrt(q.a.rk) / total);
      for (let i = 0; i < n; i++) {
        const beta = q.lo + R() * (q.hi - q.lo), measured = beta >= q.a.b0 && beta <= q.a.b1;
        if (!measured && R() < 0.3) continue;
        const Rr = armR(q.a, beta), w = (q.a.w + 0.042 * Math.max(0, Rr - 8)) * 1.6;
        const [x, y] = armXY(Rr + gauss() * w, beta + gauss() * 1.2);
        const h = R() < 0.06;
        push(x, y, gauss() * 0.07, h ? 0.2 : 0.08, h ? HII : YOUNG, h ? 0.42 : 0.32 + 0.3 * R());
      }
    }
    // 3-kpc-Arme um den Balken (vereinfacht als Bogen, R ≈ 3,5 kpc)
    for (let i = 0; i < N * 0.03; i++) { const t = R() * 2 * Math.PI, r = 3.5 + gauss() * 0.25; push(r * Math.cos(t) * 1.05, r * Math.sin(t) * 0.8, gauss() * 0.08, 0.09, YOUNG, 0.22); }
    // Balken und Bulge: Winkel 27° zur Linie Sonne–Zentrum, nahes Ende bei positiver galaktischer Länge
    const ca = Math.cos(BAR_ANG * D2R), sa = Math.sin(BAR_ANG * D2R), bx = [-ca, sa];
    for (let i = 0; i < N * 0.17; i++) {
      let u, v, z;
      if (R() < 0.55) { u = gauss() * 0.9; v = gauss() * 0.57; z = gauss() * 0.3; }      // Bulge (1 : 0,63 : 0,26)
      else { u = (R() * 2 - 1) * BAR_LEN * Math.sqrt(R()); v = gauss() * 0.35; z = gauss() * 0.14; }
      push(u * bx[0] - v * bx[1], u * bx[1] + v * bx[0], z, 0.1, BULGE, 0.3 + 0.25 * R());
    }
    // Sternhalo (dünn): Dichte ∝ r^−3,5
    for (let i = 0; i < N * 0.03; i++) {
      const r = 2 * Math.pow(1 - R() * 0.97, -1 / 0.5); if (r > 60) { i--; continue; }
      const ct = R() * 2 - 1, st = Math.sqrt(1 - ct * ct), ph = R() * 2 * Math.PI;
      push(r * st * Math.cos(ph), r * st * Math.sin(ph), r * ct * 0.8, 0.14, HALO, 0.25);
    }
    this.mwMat = glowMaterial({ minPx: 0.8, maxPx: 11, gain: 1.15 }); this.mats.push(this.mwMat);
    this.mw = points(pos, size, col, this.mwMat); this.scene.add(this.mw);
    // Leuchten der Milchstraße aus großer Ferne
    this.mwGlowMat = glowMaterial({ minPx: 2.2, maxPx: 400, gain: 1, floor: 1 }); this.mats.push(this.mwGlowMat);
    this.mwGlow = points([0, 0, 0], [30], [1, 0.9, 0.72], this.mwGlowMat); this.scene.add(this.mwGlow);
    // Linien der gemessenen Armabschnitte
    this.armLines = new THREE.Group(); this.scene.add(this.armLines);
    for (const a of ARMS) {
      const pts = []; for (let b = a.b0; b <= a.b1; b += 0.5) { const [x, y] = armXY(armR(a, b), b); pts.push([x, y, 0]); }
      const line = fatLine(pts, LINE, 1.4, 0.55); this.armLines.add(line);
      const mid = (a.b0 + a.b1) / 2, [x, y] = armXY(armR(a, mid), mid);
      this.add({ id: a.id, name: a.name, kind: 'arm', line, pos: [x, y, 0], r: 1.5, view: 7.5, parent: 'mw', color: COL.arm, labR: 3.5, prio: 70, arm: a, up: 'gal' });
    }
    this.add({ id: 'mw', name: tl('Milchstraße', 'Milky Way'), kind: 'mw', pos: [0, 0, 0], r: 13.5, view: 22, parent: 'lg', color: COL.mw, labR: 160, prio: 98, up: 'gal' });
    this.add({ id: 'sun', name: tl('Sonne', 'Sun'), kind: 'sun', pos: SUN.slice(), r: RSUN_KPC, view: 3.2, parent: 'mw', color: COL.sun, labR: 2.2, prio: 97, up: 'gal' });
    this.add({ id: 'sgra', name: 'Sagittarius A*', kind: 'bh', pos: [0, 0, 0], r: 0.05, view: 4, parent: 'mw', color: COL.bh, labR: 2.2, prio: 96, up: 'gal' });
  }
  // ---------- Sterne als 3D-Modelle (js/stars.js): die Sonne und eine Auswahl vom Weißen Zwerg bis zum Hyperriesen ----------
  // Echte Radien; aus der Ferne dieselbe Markierung wie jeder Stern mit Planeten (0,2 pc, 2,4–8 px), in der Farbe der
  // Temperatur. Jedes Modell sitzt als eigenes Objekt auf seinem Stern: keine Float-Sprünge aus der Nähe.
  buildStars() {
    this.stars = []; const V = a => new THREE.Vector3(...a), ncp = V(galVec(0, 90)), ecl = V(galVec(270, 66.5607));   // Himmelsnordpol, Pol der Ekliptik
    const hex = c => '#' + c.map(x => Math.round(Math.min(1, x) * 255).toString(16).padStart(2, '0')).join('');
    for (const s of STARS) {
      const sun = s.id === 'sun', pos = sun ? SUN.slice() : worldRD(s.ra, s.dec, s.d / 1000), R = s.R * RSUN_KPC;
      // Drehachse: Sonne senkrecht zur Ekliptik (7,25° vernachlässigt); sonst um inc gegen die Sichtlinie geneigt, zum Himmelsnordpol hin
      let axis = ecl.clone();
      if (!sun) { const g = V(galVec(s.ra, s.dec)), pn = ncp.clone().addScaledVector(g, -ncp.dot(g)).normalize(), i = (s.inc ?? 90) * D2R; axis = g.multiplyScalar(Math.cos(i)).addScaledVector(pn, Math.sin(i)); }
      const m = new StarModel(s, R, { axis, mkSize: 0.0002, mkPx: [2.4, 8] });
      m.mesh.position.set(...pos); m.mesh.visible = false; this.scene.add(m.mesh);
      const st = { s, m, pos, R }; this.stars.push(st);
      if (sun) { this.sunStar = st; continue; }
      // Riesensterne (über 100 Sonnenradien) zum Auffinden neonorange beschriftet und weiter sichtbar; der Leuchtpunkt behält die Farbe der Temperatur
      const giant = s.R >= 100;
      const o = this.add({ id: 'star:' + s.id, name: tl(s.de, s.en), kind: 'star', star: s, giant, pos, r: R, view: R * (s.R > 150 ? 1.9 : 1.6), parent: 'mw', color: giant ? GIANT : hex(starColor(s.T)),
        labR: giant ? 0.05 : 0.012, prio: giant ? 76 : 62, wiki: s.wde, up: 'gal', pick: true, note: STAR_NOTES[s.id] });
      st.o = o; if (giant) o.el.classList.add('giant');
      // Stern mit Planeten im NASA-Archiv: ein Objekt, Planetenliste im Info-Blatt, der Bernsteinpunkt entfällt
      if (s.exo && this.exo) {
        const k = this.exo.sys.findIndex(x => x[0] === s.exo);
        if (k >= 0) {
          o.sys = this.exo.sys[k]; const old = this.byId.get('exo:' + s.exo);
          if (old) { old.el.remove(); this.objs.splice(this.objs.indexOf(old), 1); }
          this.byId.set('exo:' + s.exo, o);
          const ca = this.exoPts.geometry.attributes.acol; ca.array.fill(0, k * 3, k * 3 + 3); ca.needsUpdate = true;
        }
      }
    }
    // Sammelobjekt „Riesensterne“: Fokus aus ~2 kpc, dann sind alle beschriftet (Name nur im Fokus, liegt auf der Sonne)
    this.add({ id: 'giants', name: tl('Riesensterne', 'Giant stars'), kind: 'giants', pos: SUN.slice(), r: 1.2, view: 0.85, parent: 'mw', color: GIANT, labR: 1e-6, prio: 83, up: 'gal' });
    // Planetenbahnen der Sonne (große Halbachsen, JPL) in der Ekliptik; nur um die Sonne, andere Sterne haben diese Planeten nicht
    this.orbitG = new THREE.Group(); this.orbitG.visible = false; this.scene.add(this.orbitG); this.orbits = [];
    for (const [de, en, a] of [['Merkur', 'Mercury', 0.387], ['Venus', 'Venus', 0.723], ['Erde', 'Earth', 1], ['Mars', 'Mars', 1.524], ['Jupiter', 'Jupiter', 5.203], ['Saturn', 'Saturn', 9.537], ['Uranus', 'Uranus', 19.19], ['Neptun', 'Neptune', 30.07]]) {
      const r = a / AU_KPC, l = fatLine(circlePts([0, 0, 0], r, [0, 0, 1], 200), 0xffb547, 0.9, 0.38); this.orbitG.add(l);
      const el = document.createElement('div'); el.className = 'sring orb'; el.textContent = tl(de, en); el.hidden = true; this.labelsEl.appendChild(el);
      this.orbits.push({ r, l, el });
    }
    this.eclN = ecl; this.eclQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), ecl);
  }
  // ---------- Exoplaneten (NASA Exoplanet Archive) ----------
  buildExo(ex) {
    this.exo = ex; const n = ex.sys.length, pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3), cc = new THREE.Color(FOCUS);
    for (let i = 0; i < n; i++) {
      const s = ex.sys[i], p = worldRD(s[1], s[2], s[3] / 1000), b = Math.min(1, 0.4 + 0.1 * s[10].length);
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; size[i] = 0.0002;
      col[i * 3] = cc.r * b; col[i * 3 + 1] = cc.g * b; col[i * 3 + 2] = cc.b * b;
    }
    this.exoPos = pos;
    this.exoMat = glowMaterial({ minPx: 2.4, maxPx: 8, gain: 0.9, floor: 0.95 }); this.mats.push(this.exoMat);
    this.exoPts = points(pos, size, col, this.exoMat); this.scene.add(this.exoPts);
    this.add({ id: 'exoall', name: tl('Exoplaneten', 'Exoplanets'), kind: 'exoall', pos: SUN.slice(), r: 0.35, view: 1.3, parent: 'mw', color: COL.exo, labR: 1e-6, prio: 84, wiki: 'Exoplanet', up: 'gal' });   // Name nur im Fokus (liegt auf der Sonne)
    // Bekannte, sehr nahe und planetenreiche Systeme sofort, alle übrigen erst beim Antippen
    for (let i = 0; i < n; i++) { const s = ex.sys[i]; if (EXO_FAMOUS[s[0]] || s[3] < 6 || s[10].length >= 5) this.addExo(i); }
  }
  addExo(i, late) {
    const s = this.exo.sys[i], id = 'exo:' + s[0]; if (this.byId.has(id)) return this.byId.get(id);
    const f = EXO_FAMOUS[s[0]], p = [this.exoPos[i * 3], this.exoPos[i * 3 + 1], this.exoPos[i * 3 + 2]];
    const o = this.add({ id, name: f ? f[0] : s[0], kind: 'exo', sys: s, pos: p, r: 0.00002, view: 0.005, parent: 'exoall', color: COL.exo,
      labR: f ? 0.03 : 0.004, prio: f ? 74 : 30 + s[10].length, wiki: f ? f[1] : s[0], up: 'gal', pick: true });
    if (late) { o.lw = o.name.length * 7 + 24; const k = this.order.findIndex(x => x.prio < o.prio); this.order.splice(k < 0 ? this.order.length : k, 0, o); }
    return o;
  }
  // ---------- 3D-Modelle großer Galaxien: Volumen aus eigener Scheibentextur + analytischem Bulge ----------
  buildModels(gm, gt, base) {
    this.models = []; this.galBase = base; const E = (gt && gt.E) || 1.2, small = Math.min(innerWidth, innerHeight) < 600;
    // Bulge/Elliptische als Summe von vier 3D-Gaußkörpern (Näherung an ein Hernquist- bzw. de-Vaucouleurs-Profil)
    const MGE_S = [0.25, 0.7, 1.8, 4.0], MGE_W = [0.3, 0.35, 0.25, 0.1];
    for (const m of gm.gal) {
      const o = this.byId.get(m.k), idx = this.galIdx.get(m.k); if (!o || idx == null) continue;
      const P = { ...typeParams(m.type, m.T), ...(FEAT[m.k] || {}) }, R = m.a / 2, t = gt && gt[m.k];
      const or = orient(m, P, o.pos, SUN, galVec, eqOf), c = new THREE.Vector3(...o.pos), V = a => new THREE.Vector3(...a);
      const du = V(or.disc.u), dv = V(or.disc.v), dn = V(or.disc.n);
      // Bulge-Achsen (ax, yd, nz) in Scheibenkoordinaten, Abplattung entlang nz
      const ell = P.kind === 'ell', q = ell ? (P.qi ?? m.q ?? 0.8) : (P.bq ?? 0.65), sc = ell ? (P.re ?? 0.12) : (P.rb ?? 0.09);
      const ax = V(or.ax), yd = V(or.yd), nz = V(or.nz);
      const rows = [ax, yd, nz.clone().multiplyScalar(1 / q)].map(b => [b.dot(du), b.dot(dv), b.dot(dn)]);
      const BA = new THREE.Matrix3().set(...rows[0], ...rows[1], ...rows[2]);
      // Gesamtlicht des Bulges relativ zum Scheibenlicht der Textur (B = Lichtanteil des Bulges)
      const B = ell ? 1 : (P.B ?? 0), Lt = t ? t.Lt : 1;
      const Lb = ell ? (P.Lb ?? 1.2) : Lt * B / Math.max(0.05, 1 - B) * (P.kB ?? 1);
      const bs = MGE_S.map(s => s * sc), bw = MGE_W.map((w, k) => Lb * w / (Math.pow(2 * Math.PI, 1.5) * bs[k] ** 3 * q));
      const zh = P.zh ?? 0.025, ext = B > 0 ? Math.min(1.8, 3 * bs[3]) : 0, H = Math.max(4 * zh, ext), Eb = Math.max(E, ext);
      const mat = galaxyMaterial(), u = mat.uniforms;
      u.uE.value = Eb; u.uH.value = H; u.uZh.value = zh; u.uZd.value = zh * 0.5; u.uGD.value = (P.gainD ?? 1) * ((gt && gt.Lmax) || 1); u.uTau.value = P.tau ?? 1.2;
      u.uBA.value = BA; u.uBS.value.set(...bs); u.uBW.value.set(...bw); u.uExpo.value = P.expo ?? 1.25;
      u.uBCol.value.set(...(ell ? [1, 0.8, 0.58] : [1, 0.8, 0.56]));
      u.uTE.value = E;
      // Quader in Scheibenkoordinaten (Einheit R25) → Welt
      const box = new THREE.Mesh(new THREE.BoxGeometry(2 * Eb, 2 * Eb, 2 * H), mat);
      box.matrixAutoUpdate = false; box.matrix.makeBasis(du.clone().multiplyScalar(R), dv.clone().multiplyScalar(R), dn.clone().multiplyScalar(R)).setPosition(c);
      box.frustumCulled = false; box.visible = false; box.renderOrder = 1; this.scene.add(box);
      const inv = new THREE.Matrix4().copy(box.matrix).invert();
      o.r = R; o.view = R * 1.3; o.gal.D25 = m.a; o.gal.rc3 = m.rc3;
      o.model = { box, mat, inv, idx, R, c, n: V(or.n), face: V(or.gv).negate(), tex: t ? m.k : null, dust: !!(t && t.tau), loaded: false };
      if (!t) u.uHasDisc.value = 0;
      this.models.push(o);
    }
  }
  loadGalTex(M) {
    if (M.loaded || !M.tex) return; M.loaded = true;
    new THREE.TextureLoader().load(this.galBase + 'data/cosmos/gal/' + M.tex + '.webp', tx => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping;
      M.mat.uniforms.uTex.value = tx; M.mat.uniforms.uHasDisc.value = 1;
    }, undefined, () => { M.loaded = false; });
    if (M.dust) new THREE.TextureLoader().load(this.galBase + 'data/cosmos/gal/' + M.tex + '_d.webp', tx => {
      tx.colorSpace = THREE.NoColorSpace; tx.anisotropy = 4; M.mat.uniforms.uDust.value = tx; M.mat.uniforms.uHasDust.value = 1;
    });
  }
  // ---------- Zwerggalaxien: analytische Ellipsoide (LVDB: Halblichtradius, Elliptizität, Lagewinkel, M_V) ----------
  // Ein kleiner Vorrat an Volumenkörpern wird jeweils den auf dem Bildschirm größten Zwergen zugeteilt; aus der Nähe
  // lösen sie sich in einzelne Riesensterne auf (Anzahl nach Leuchtkraft, gasreiche Zwerge mit jungen blauen Sternen).
  buildDwarfs(lv) {
    const have = new Set((this.models || []).map(o => o.id)); this.dwarfs = [];
    for (const g of lv.gal) {
      if (have.has(g.k) || !(g.rh > 0)) continue;
      const o = this.byId.get(g.k), idx = this.galIdx.get(g.k); if (!o || idx == null) continue;
      const mv = g.mv ?? (g.m != null ? 4.83 - 2.5 * (g.m - 0.2) : -8);
      // mittlere Flächenhelligkeit innerhalb r_h (entfernungsunabhängig), relativ zu einem hellen Zwerg
      const sb = mv + 2.5 * Math.log10(2 * Math.PI * g.rh * g.rh), f = Math.min(1.5, Math.max(0.002, Math.pow(10, -0.4 * (sb + 14))));
      o.r = g.rh * 2.5; o.view = Math.max(g.rh * 4.5, 0.05);
      this.dwarfs.push({ o, idx, rh: g.rh, q: g.e != null ? Math.max(0.15, 1 - g.e) : 0.85, pa: g.pa ?? 0, f, mv, gas: g.hi > 0, c: new THREE.Vector3(...g.p), slot: null, a: 0, pr: 0 });
    }
    const NS = Math.min(innerWidth, innerHeight) < 600 ? 6 : 10, EXT = 5.5, NST = 2600, R = rng(77);
    const gauss = () => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());
    this.dwSlots = [];
    for (let i = 0; i < NS; i++) {
      const mat = galaxyMaterial(), u = mat.uniforms; u.uE.value = EXT; u.uH.value = EXT; u.uHasDisc.value = 0; u.uExpo.value = 1.25;
      u.uBS.value.set(...DW_S); u.uBA.value.identity();
      const box = new THREE.Mesh(new THREE.BoxGeometry(2 * EXT, 2 * EXT, 2 * EXT), mat);
      // Sterne in Einheiten von r_h, gleiche Dichteverteilung wie der Körper
      const pos = new Float32Array(NST * 3), col = new Float32Array(NST * 3), size = new Float32Array(NST).fill(1e-12), rr = new Float32Array(NST);
      for (let j = 0; j < NST; j++) {
        let k = 0, x = R(); while (k < 3 && x > DW_W[k]) { x -= DW_W[k]; k++; }
        const s = DW_S[k]; pos[j * 3] = gauss() * s; pos[j * 3 + 1] = gauss() * s; pos[j * 3 + 2] = gauss() * s; rr[j] = R();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('asize', new THREE.BufferAttribute(size, 1)); geo.setAttribute('acol', new THREE.BufferAttribute(col, 3));
      const smat = glowMaterial({ minPx: 1.7, maxPx: 3, gain: 1, floor: 1 }); this.mats.push(smat);
      const pts = new THREE.Points(geo, smat);
      for (const m of [box, pts]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 1; this.scene.add(m); }
      this.dwSlots.push({ box, mat, pts, smat, rr, inv: new THREE.Matrix4(), d: null });
    }
  }
  assignDwarf(S, D) {
    S.d = D; D.slot = S;
    const or = orient({ pa: D.pa }, { kind: 'ell' }, D.o.pos, SUN, galVec, eqOf), V = a => new THREE.Vector3(...a);
    // große Achse am Himmel, kleine Achse am Himmel (× q), Sichtlinie (× √q, Mittel aus abgeplattet und gestreckt)
    S.box.matrix.makeBasis(V(or.ax).multiplyScalar(D.rh), V(or.nz).multiplyScalar(D.rh * D.q), V(or.yd).multiplyScalar(D.rh * Math.sqrt(D.q))).setPosition(D.c);
    S.pts.matrix.copy(S.box.matrix); S.inv.copy(S.box.matrix).invert();
    const u = S.mat.uniforms, Lb = 2.8 * Math.pow(D.f, 0.55);
    u.uBW.value.set(...DW_W.map((w, k) => Lb * w / (Math.pow(2 * Math.PI, 1.5) * DW_S[k] ** 3)));
    u.uBCol.value.set(...(D.gas ? [0.82, 0.88, 1] : [1, 0.85, 0.68]));
    // Zahl der aufgelösten Sterne nach Leuchtkraft (M_V = −13 → alle, −3 → etwa 60)
    const n = Math.round(S.rr.length * Math.min(1, Math.max(0.02, Math.pow(Math.pow(10, -0.4 * (D.mv + 13)), 0.4))));
    S.pts.geometry.setDrawRange(0, n);
    const ca = S.pts.geometry.attributes.acol.array;
    for (let j = 0; j < n; j++) {
      const r = S.rr[j], b = 0.35 + 0.65 * Math.pow((j * 0.618034) % 1, 3);
      const c = D.gas && r < 0.3 ? [0.62, 0.74, 1] : r < 0.08 ? [1, 0.95, 0.85] : [1, 0.72, 0.46];
      for (let k = 0; k < 3; k++) ca[j * 3 + k] = c[k] * b;
    }
    S.pts.geometry.attributes.acol.needsUpdate = true;
  }
  updateDwarfs(cam, kPx, gA, ca) {
    if (!this.dwarfs) return false;
    const on = this.gals.visible, act = []; let dirty = false;
    for (const D of this.dwarfs) {
      D.pr = on ? D.rh * 2 / Math.max(1e-9, cam.position.distanceTo(D.c)) * kPx : 0;
      if (D.pr > 5) act.push(D);
    }
    act.sort((a, b) => b.pr - a.pr); const top = new Set(act.slice(0, this.dwSlots.length));
    for (const S of this.dwSlots) if (S.d && !top.has(S.d)) { S.d.slot = null; S.d = null; }
    for (const D of top) if (!D.slot) { const S = this.dwSlots.find(s => !s.d); if (S) this.assignDwarf(S, D); }
    for (const S of this.dwSlots) {
      const D = S.d, a = D ? Math.min(1, Math.max(0, (D.pr - 5) / 20)) : 0;
      // den Körper zeichnet die 3D-Scheibe (js/galimp.js); hier nur die aufgelösten Einzelsterne aus der Nähe
      S.box.visible = !this.imp && a > 0.01; S.pts.visible = D && D.pr > 30;
      if (S.box.visible) { S.mat.uniforms.uOp.value = a * gA; S.mat.uniforms.uCam.value.copy(cam.position).applyMatrix4(S.inv); }
      if (S.pts.visible) S.smat.uniforms.uOpacity.value = Math.min(1, (D.pr - 30) / 120) * gA * Math.min(1, 0.4 + Math.sqrt(D.f));
    }
    for (const D of this.dwarfs) {
      const a = D.slot && !this.imp ? Math.min(1, Math.max(0, (D.pr - 5) / 20)) : 0;
      if (D.a !== a) { D.a = a; const k = 1 - 0.95 * a; for (let j = 0; j < 3; j++) ca.array[D.idx * 3 + j] = this.galCol0[D.idx * 3 + j] * k; dirty = true; }
    }
    return dirty;
  }
  // ---------- Alle Galaxien als 3D-Scheiben (js/galimp.js) ----------
  // Nahe Galaxien (LVDB) mit Strukturdaten aus RC3, UNGC und LVDB (data/cosmos/galx.json); die 2MRS-Galaxien kommen in
  // loadLss dazu, die Haufenmitglieder unter der 2MRS-Grenze werden hier nachgebildet bzw. aus VCC und FDS übernommen.
  buildImpostors(lv, gx, cl, lss) {
    const small = Math.min(innerWidth, innerHeight) < 600;
    const synth = cl ? this.synthMembers(cl, small ? 32000 : 90000) : [];
    this.imp = new GalaxyImpostors(this.scene, lv.gal.length + (lss ? lss.n : 0) + synth.length, small);
    const G = (gx && gx.g) || {}, arad = new Float32Array(lv.gal.length);
    for (const g of lv.gal) {
      const x = G[g.k]; if (!x) continue;
      const [T, bar, R, ba, pa, dw, sf, burst, mb] = x, o = this.byId.get(g.k), M = o && o.model;
      const q = { key: g.k, c: g.p, R, T, bar: bar < 0 ? null : bar, ba, pa, dw, sf, burst, mb, re: dw === 'sph' && g.rh ? g.rh : null };
      if (M) { const e = M.box.matrix.elements; q.u = [e[0], e[1], e[2]]; q.v = [e[4], e[5], e[6]]; }   // dieselbe Lage wie das Texturmodell
      const p = galaxyParams(q, SUN, galVec, eqOf), i = this.imp.add(p);
      if (M) M.imp = i;
      arad[this.galIdx.get(g.k)] = visR(p);
      if (o) { o.gx = x; if (!M) { o.r = R; o.view = Math.max(R * 1.6, 0.05); } }
    }
    // Leuchtpunkte treten zurück, sobald die Scheibe einige Pixel groß ist (Shader: IMP)
    this.gals.geometry.setAttribute('arad', new THREE.Float32BufferAttribute(arad, 1));
    for (const p of synth) this.imp.add(p);
    this.imp.done(); this.impLss = this.imp.count;
  }
  // Haufenmitglieder unterhalb der 2MRS-Grenze (K = 11,75), nachgebildet: Anzahl nach Lin, Mohr & Stanford 2004
  // (N(M_K < −21, r < r500) ≈ 36 (M500/10¹⁴ M☉)^0,87; bis 1,2 r200 × 1,8 nach dem NFW-Profil mit c = 3), Leuchtkraftfunktion nach Schechter
  // (M*_K = −24,0, α = −1,1; Lin et al. 2004) mit steilerem Verlauf bei den Zwerggalaxien unterhalb M_K ≈ −20,5 (Popesso et al.
  // 2005/2006 messen −1,6 bis −2,5; hier zurückhaltend α ≈ −1,4), räumlich NFW-verteilt (c = 3, Lin et al. 2004), Anteil früher Typen nach Abstand vom Zentrum
  // (Morphologie-Dichte-Beziehung, Dressler 1980). Die Grenzhelligkeit (höchstens M_K = −17) ist für alle Haufen gleich
  // und so gewählt, dass das Budget reicht. Virgo und Fornax: katalogisierte Mitglieder (VCC, FDS).
  synthMembers(cl, cap) {
    const out = [], Ms = -24.0, al = -1.1, M0 = -27, dM = 0.05;
    const phi = M => Math.pow(10, 0.4 * (al + 1) * (Ms - M)) * Math.exp(-Math.pow(10, 0.4 * (Ms - M))) * (M > -20.5 ? Math.pow(10, 0.12 * (M + 20.5)) : 1);
    const cum = [0]; for (let k = 0; k < 200; k++) cum.push(cum[k] + phi(M0 + (k + 0.5) * dM) * dM);
    const C = M => { const x = Math.max(0, Math.min(200, (M - M0) / dM)), k = Math.min(199, Math.floor(x)); return cum[k] + (cum[k + 1] - cum[k]) * (x - k); };
    const ref = C(-21) - C(-27), list = cl.cl.filter(c => !CAT_CL[c.id]);
    const nOf = (c, Mmin) => { const lim = Math.max(c.mlim, -26); return lim >= Mmin ? 0 : Math.round(36 * Math.pow(c.m5, 0.87) * 1.8 * (C(Mmin) - C(lim)) / ref); };
    // Abstand vom Zentrum (Einheit r200) durch Umkehren der NFW-Massenverteilung m(x) = ln(1 + x) − x/(1 + x), x = c r/r200
    const cN = 3, mN = x => Math.log(1 + x) - x / (1 + x), mT = mN(1.2 * cN), tab = [];
    for (let k = 0; k <= 240; k++) tab.push(mN(cN * 1.2 * k / 240) / mT);
    const nfwR = u => { let lo = 0, hi = 240; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m] < u) lo = m; else hi = m; } return 1.2 * (lo + (u - tab[lo]) / Math.max(1e-12, tab[hi] - tab[lo])) / 240; };
    let lo = -22, hi = -17;
    if (list.reduce((a, c) => a + nOf(c, hi), 0) <= cap) lo = hi;
    else for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (list.reduce((a, c) => a + nOf(c, m), 0) > cap) hi = m; else lo = m; }
    const Mmin = this.memberMlim = lo;
    for (const c of list) {
      const N = nOf(c, Mmin); if (N <= 0) continue;
      const R = rng(seedOf(c.id)), r200 = 1.52 * c.r5, lim = Math.max(c.mlim, -26), c0 = C(lim), c1 = C(Mmin);
      for (let i = 0; i < N; i++) {
        // Helligkeit durch Umkehren der kumulierten Leuchtkraftfunktion
        const x = c0 + R() * (c1 - c0); let k = Math.floor((lim - M0) / dM); while (k < 199 && cum[k + 1] < x) k++;
        const M = Math.min(Mmin, M0 + (k + (x - cum[k]) / Math.max(1e-12, cum[k + 1] - cum[k])) * dM);
        // Abstand nach NFW, Richtung isotrop
        const r = Math.max(0.008, nfwR(R()));
        const ct = R() * 2 - 1, st = Math.sqrt(1 - ct * ct), ph = R() * 2 * Math.PI, rr = r * r200;
        out.push(this.memberParams('s' + c.id + i, [c.p[0] + rr * st * Math.cos(ph), c.p[1] + rr * st * Math.sin(ph), c.p[2] + rr * ct], M, r, R));
      }
    }
    // Virgo (VCC, Binggeli et al. 1985): Himmelslage, Typ und Helligkeit gemessen; Tiefe 16,5 ± 0,6 Mpc (Mei et al. 2007)
    const R2 = rng(1985), gauss = () => Math.sqrt(-2 * Math.log(R2() + 1e-12)) * Math.cos(2 * Math.PI * R2());
    const at = (ra, dec, d) => { const g = galVec(ra, dec); return [SUN[0] + g[0] * d, SUN[1] + g[1] * d, SUN[2] + g[2] * d]; };
    for (const [ra, dec, t, bt] of cl.vcc || []) out.push(this.vccParams('v' + ra + dec, at(ra, dec, 16500 + gauss() * 600), t, bt - 31.09, R2));
    // Fornax (FDS, Venhola et al. 2018): Form, Lagewinkel, Halblichtradius und Helligkeit gemessen; Tiefe 20,0 ± 0,5 Mpc
    for (const [ra, dec, pa, ar, re, rm] of cl.fds || []) {
      const reK = re * 20000 / 206265, mu = rm + 2.5 * Math.log10(2 * Math.PI * re * re);
      out.push(galaxyParams({ key: 'f' + ra + dec, c: at(ra, dec, 20000 + gauss() * 500), R: reK * 2.5, re: reK, T: -5, ba: ar, pa: pa + 90, dw: 'sph', grp: 2,
        mb: Math.max(0.03, Math.min(0.8, Math.pow(10, -0.4 * (mu - 24) * 0.6))) }, SUN, galVec, eqOf));
    }
    return out;
  }
  // Größen aus Größe-Leuchtkraft-Beziehungen: Elliptische R_e ≈ 4 kpc · (L_K/L*)^0,65 (Shen et al. 2003),
  // Zwergelliptische R_e ≈ 0,8 kpc · 10^(−0,04 (M_B + 16)) (Janz & Lisker 2008), Spiralen R25 ≈ 13 kpc · (L/L*)^0,35
  memberParams(key, pos, MK, rN, R) {
    const L = Math.pow(10, -0.4 * (MK + 24)), early = R() < Math.max(0.35, 0.85 - 0.45 * Math.min(1, rN));
    const q = { key, c: pos, grp: 2, mb: 0.35 + 0.5 * R() };
    if (early && MK > -21.5) Object.assign(q, { T: -5, dw: 'sph', re: 0.8 * Math.pow(10, -0.04 * (MK + 3 + 16)), mb: 0.12 + 0.25 * R() });
    else if (early) { const T = MK < -23.5 && R() < 0.5 ? -5 : -3 + Math.round(R() * 3); Object.assign(q, T <= -4 ? { T, re: 4 * Math.pow(L, 0.65) } : { T, R: 13 * Math.pow(L, 0.35) }); }
    else Object.assign(q, { T: MK > -21 ? 9 + Math.round(R()) : 1 + Math.floor(R() * 8), R: 13 * Math.pow(L, 0.35) });
    if (q.re) q.R = q.re * 2.5;
    if (q.T >= 9) q.dw = 'irr';
    return galaxyParams(q, SUN, galVec, eqOf);
  }
  vccParams(key, pos, t, MB, R) {
    const s = t.replace(/[?:]/g, ''), m = s.match(/^d?E(\d)/), n = s.match(/BCD|dS0|SB0|S0|Sab|Sbc|Scd|Sa|Sb|Sc|Sd|Sm|Im|E/);
    const q = { key, c: pos, grp: 2, ba: m ? 1 - +m[1] / 10 : null };
    if (/^d[ES]/.test(s) || !n) Object.assign(q, { T: -5, dw: 'sph', re: 0.8 * Math.pow(10, -0.04 * (MB + 16)), mb: 0.15 + 0.25 * R() });
    else {
      const T = { E: -5, S0: -2, SB0: -2, dS0: -2, Sa: 1, Sab: 2, Sb: 3, Sbc: 4, Sc: 5, Scd: 6, Sd: 7, Sm: 9, Im: 10, BCD: 10 }[n[0]];
      Object.assign(q, { T, bar: /SB/.test(s) ? 1 : null, dw: n[0] === 'BCD' ? 'bcd' : T >= 9 ? 'irr' : null, mb: 0.5 + 0.4 * R() });
      if (T <= -4) q.re = 4 * Math.pow(Math.pow(10, -0.4 * (MB - 4 + 24)), 0.65); else q.R = 13 * Math.pow(Math.pow(10, -0.4 * (MB - 3 + 24)), 0.35);
    }
    if (q.re) q.R = q.re * 2.5;
    q.R = Math.max(0.3, q.R);
    return galaxyParams(q, SUN, galVec, eqOf);
  }
  // Haufen-Halos, beide als β-Modell (Emission ∝ (1 + r²/rc²)^−2, projiziert ∝ (1 + x²)^−1,5), längs des Sehstrahls exakt integriert:
  // heißes Haufengas (Röntgenlicht, Falschfarbe; Kernradius 0,2 r500, Helligkeit nach L500 / r500², MCXC) und
  // Intracluster-Licht (frei zwischen den Galaxien treibende Sterne, echte Farbe; Kernradius 0,15 r500: damit fällt es von 100 auf
  // 700 kpc um rund 4,5 mag ab wie im gestapelten Profil von Zibetti et al. 2005; Helligkeit wächst schwach mit der Masse)
  haloMesh(cl, rc, amp, col, gain, ext, order, minPx = 0) {
    const n = cl.cl.length, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const C = new Float32Array(n * 3), P = new Float32Array(n * 2);
    cl.cl.forEach((c, i) => { C.set(c.p, i * 3); P[i * 2] = rc(c); P[i * 2 + 1] = amp(c); });
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 2)); g.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uOp: { value: 1 }, uInvVP: { value: new THREE.Matrix4() }, uKpx: { value: 500 } },
      vertexShader: `attribute vec3 iC; attribute vec2 iP; uniform mat4 uInvVP; uniform float uKpx; varying vec3 vW, vC; varying vec2 vP;
        void main(){ vC = iC; float ext = iP.x * ${ext.toFixed(1)}, dist = length(iC - cameraPosition);
          // aus großer Ferne: Kern auf mindestens ${minPx.toFixed(2)} px vergrößert, Helligkeit dafür gesenkt (gestauchte Flusserhaltung),
          // damit jeder Haufen als Leuchtpunkt sichtbar bleibt; ohne Mindestgröße unter ~2 px ausgeblendet
          float rpx = iP.x / dist * uKpx, k = max(1.0, ${minPx.toFixed(2)} / max(rpx, 1e-6));
          vP = vec2(iP.x * k, iP.y * ${minPx > 0 ? 'pow(1.0 / k, 0.6)' : 'clamp((rpx - 1.0) / 3.0, 0.0, 1.0)'}); ext *= k;
          if (vP.y < 1e-3) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          if (dist < ext * 1.05) { gl_Position = vec4(position.xy, 0.0, 1.0); vec4 w = uInvVP * vec4(position.xy, 0.5, 1.0); vW = w.xyz / w.w; return; }
          vec3 f = (iC - cameraPosition) / dist, up = abs(f.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), rt = normalize(cross(f, up)), u2 = cross(rt, f);
          float s = ext * dist / sqrt(dist * dist - ext * ext); vW = iC + (rt * position.x + u2 * position.y) * s; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform float uOp; varying vec3 vW, vC; varying vec2 vP;
        float F(float x, float A){ return x / (2.0 * A * (A + x * x)) + atan(x / sqrt(A)) / (2.0 * A * sqrt(A)); }
        void main(){ vec3 o = (cameraPosition - vC) / vP.x, d = normalize(vW - cameraPosition);
          float t0 = dot(o, d), c2 = max(dot(o, o) - t0 * t0, 0.0), A = 1.0 + c2;
          // von innen gesehen etwas zurückgenommen, damit der Halo die Galaxien nicht überdeckt
          float inside = 0.12 + 0.88 * smoothstep(1.5, 9.0, length(o));
          float I = (F(1e4, A) - F(t0, A)) / 1.5707963 * vP.y * uOp * inside;
          gl_FragColor = vec4(vec3(${col.map(x => x.toFixed(3)).join(', ')}) * (1.0 - exp(-I * ${gain.toFixed(3)})), 0.0); }`,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m;
  }
  buildIcm(cl) {
    this.icm = this.haloMesh(cl, c => c.r5 * 0.2, c => Math.min(2.4, 0.95 * Math.pow(c.l5 / (c.r5 * c.r5 / 1e6), 0.5)), [0.56, 0.38, 1.0], 0.68, 9, -1, 1.4); this.icmMat = this.icm.material;
    this.icl = this.haloMesh(cl, c => c.r5 * 0.15, c => 1.1 * Math.pow(c.m5 / 4, 0.33), [1.0, 0.76, 0.48], 0.6, 10, -1);
    // Alle Röntgenhaufen als wählbare Objekte; die bekannten stehen schon in CLUSTERS
    for (const c of cl.cl) {
      const k = CAT_ID[c.id]; if (k) continue;
      const nm = /^A\d/.test(c.n) ? 'Abell ' + c.n.slice(1).replace(/^0+/, '') : /^RXC/.test(c.n) || !c.n ? 'RXC ' + c.id : c.n;
      const o = this.add({ id: 'cl:' + c.id, name: nm, kind: 'cluster', pos: c.p, r: c.r5 * 1.52, view: c.r5 * 2.4, parent: 'web', color: COL.cluster,
        labR: 600 + c.m5 * 250, prio: 50 + Math.min(25, c.m5 * 4), up: 'sg', pick: true, cl: { vFrame: vFrame(galVec(c.ra, c.dec), c.z * C), zh: c.z, dz: dist3(c.p, SUN), n2: c.n2, mcxc: c } });
      o.wiki = nm;   // data/wikimap.json führt zum Artikel des Haufens, seiner Zentralgalaxie oder zu „Galaxienhaufen“ (tools/wiki_map.py)
    }
  }
  // ---------- Nachbarschaft: LVDB ----------
  buildLocal(lv) {
    const pos = [], size = [], col = [], cc = new THREE.Color(); this.galIdx = new Map();
    for (const g of lv.gal) {
      this.galIdx.set(g.k, pos.length / 3);
      const ell = isEll(g.t), dwarf = g.kind !== 'host' && !(g.m > 9.3);
      const D = g.D || Math.max(g.rh ? g.rh * 4 : 0, g.m ? 30 * Math.pow(10, 0.35 * (g.m - 10.7)) : 1);
      cc.set(g.t ? (ell ? GLOW.ell : GLOW.spiral) : dwarf ? GLOW.dwarf : GLOW.spiral);
      const b = Math.min(1, Math.max(0.45, 0.35 + 0.13 * ((g.m || 6) - 6)));
      pos.push(...g.p); size.push(D); col.push(cc.r * b, cc.g * b, cc.b * b);
      const big = (g.m || 0) >= 10, mid = (g.m || 0) >= 8.5;
      const parent = g.k === 'm_031' ? 'lg' : g.h === 'mw' || g.h === 'lmc' || g.h === 'smc' ? 'mw' : g.h === 'm_031' || g.h === 'm_033' ? 'm_031' : g.kind === 'lf' ? 'lg' : g.g && g.g !== 'Milchstraße' && g.g !== 'Andromeda' ? 'grp:' + g.g : 'lv';
      this.add({ id: g.k, name: (EN && GAL_EN[g.n]) || g.n, kind: 'gal', gal: g, pos: g.p, r: D / 2, view: Math.max(D * 1.1, 4), parent, prio: 40 + (g.m || 5) * 4 + (g.w ? 8 : 0),
        labR: g.k === 'm_031' ? 600 : big ? 380 : mid ? 90 : g.w ? 60 : 22, color: COL.gal, up: 'gal', pick: true });
    }
    this.galMat = glowMaterial({ minPx: 3, maxPx: 900, gain: 1, floor: 0.9, imp: true }); this.mats.push(this.galMat);
    this.gals = points(pos, size, col, this.galMat); this.scene.add(this.gals); this.galCol0 = Float32Array.from(col);
    // Kugelsternhaufen (Harris 2010 und Ergänzungen, über die LVDB)
    const gp = [], gs = [], gcl = [];
    for (const [name, x, y, z, d] of lv.gc) {
      gp.push(x, y, z); gs.push(0.04); gcl.push(1, 0.82, 0.48);
      this.add({ id: 'gc:' + name, name, kind: 'gc', pos: [x, y, z], r: 0.02, view: 2.2, parent: 'mw', color: COL.gc, labR: 0.2, prio: 20, gc: { d }, up: 'gal', pick: true });
    }
    this.gcMat = glowMaterial({ minPx: 2.6, maxPx: 12, gain: 1, floor: 0.85 }); this.mats.push(this.gcMat);
    this.gcs = points(gp, gs, gcl, this.gcMat); this.scene.add(this.gcs);
    // Gruppen aus den Wirtsgalaxien der LVDB
    this.rings = new THREE.Group(); this.scene.add(this.rings);
    const groups = new Map();
    for (const g of lv.gal) if (g.g && g.g !== 'Milchstraße' && g.g !== 'Andromeda') { if (!groups.has(g.g)) groups.set(g.g, []); groups.get(g.g).push(g); }
    const HOST = { 'M81-Gruppe': 'm_081', 'Centaurus-A-Gruppe': 'ngc_5128', 'Sculptor-Gruppe': 'ngc_0253', 'Leo-I-Gruppe': 'ngc_3379', 'Maffei-Gruppe': 'maffei_1' };
    const WIKI = { 'M81-Gruppe': 'M81-Gruppe', 'Centaurus-A-Gruppe': 'Centaurus A', 'Sculptor-Gruppe': 'Sculptor-Gruppe', 'Leo-I-Gruppe': 'Leo-I-Gruppe', 'Maffei-Gruppe': 'Maffei-Gruppe' };
    for (const [name, mem] of groups) {
      const hostG = lv.gal.find(g => g.k === HOST[name]); if (!hostG) continue;
      const rr = Math.min(1500, Math.max(300, ...mem.map(m => dist3(m.p, hostG.p)).sort((a, b) => a - b).slice(0, Math.ceil(mem.length * 0.9)).slice(-1)));
      const o = this.add({ id: 'grp:' + name, name: (EN && GROUP_EN[name]) || name, kind: 'group', pos: hostG.p.slice(), r: rr, view: rr * 1.5, parent: 'lv', color: COL.group, labR: 2200, prio: 88, members: mem.length, wiki: WIKI[name], up: 'sg', ringR: rr });
      o.ring = fatLine(circlePts(o.pos, rr, SG_N.toArray(), 96), LINE, 1, 0.3); this.rings.add(o.ring);
    }
    // Lokale Gruppe: Mitte zwischen Milchstraße und Andromeda, Ring 1 Mpc (Nullgeschwindigkeitsfläche, Karachentsev et al. 2009)
    const m31 = lv.gal.find(g => g.k === 'm_031'), mid = [m31.p[0] / 2, m31.p[1] / 2, m31.p[2] / 2];
    const lgN = lv.gal.filter(g => dist3(g.p, mid) < 1300).length + 1;
    const lg = this.add({ id: 'lg', name: tl('Lokale Gruppe', 'Local Group'), kind: 'group', pos: mid, r: 1000, view: 1500, parent: 'lv', color: COL.group, labR: 2600, prio: 95, members: lgN, wiki: 'Lokale Gruppe', up: 'sg' });
    lg.ring = fatLine(circlePts(mid, 1000, SG_N.toArray(), 128), LINE, 1.2, 0.42); this.rings.add(lg.ring);
    this.add({ id: 'lv', name: tl('Lokales Volumen', 'Local Volume'), kind: 'region', pos: [0, 0, 0], r: 11000, view: 8500, parent: 'vsc', color: COL.group, labR: 9000, prio: 80, members: lv.gal.length + 1, up: 'sg', wiki: 'Lokales Volumen' });
  }
  // ---------- Großräumige Struktur ----------
  buildLarge(lss, base, cl) {
    const refined = lss && lss.clusters ? lss.clusters : {};
    // Haufenmitte aus dem Röntgenkatalog (MCXC), Mitglieder dort im Ortsraum; Virgo und Fornax in gemessener Entfernung
    const mc = {}; if (cl) for (const c of cl.cl) if (CAT_ID[c.id]) mc[CAT_ID[c.id]] = c;
    for (const c of CLUSTERS) {
      const rv = refined[c.id] ? refined[c.id].v : c.v, w = worldV(c.ra, c.dec, rv), X = mc[c.id];
      if (X) w.p = X.p.slice();
      const ring = X ? X.r5 * 1.52 : c.ring;   // R200, wie bei allen anderen Röntgenhaufen
      const o = this.add({ id: c.id, name: c.name, kind: c.scl ? 'scl' : 'cluster', pos: w.p, r: ring, view: c.view, parent: c.parent, color: c.scl ? COL.scl : COL.cluster, labR: c.scl ? 60000 : 16000, prio: 90, wiki: c.wiki, up: 'sg', cl: { ...c, vUsed: rv, zh: X ? X.z : rv / C, vFrame: w.v, dz: X ? dist3(X.p, SUN) : w.d, n2: X ? X.n2 : refined[c.id] ? refined[c.id].n : 0, mcxc: X, real: !!X } });
      o.ring = fatLine(circlePts(o.pos, ring, SG_N.toArray(), 96), LINE, 1, 0.38); this.rings.add(o.ring);
    }
    const virgo = this.byId.get('virgo'), norma = this.byId.get('norma');
    const vsc = this.add({ id: 'vsc', name: tl('Virgo-Superhaufen', 'Virgo Supercluster'), kind: 'scl', pos: virgo.pos.slice(), r: 27000, view: 33000, parent: 'lan', color: COL.scl, labR: 70000, prio: 93, wiki: 'Virgo-Superhaufen', up: 'sg' });
    vsc.ring = fatLine(circlePts(vsc.pos, 27000, SG_N.toArray(), 160), LINE, 1.1, 0.4, true); vsc.ring.material.dashSize = 1800; vsc.ring.material.gapSize = 1400; this.rings.add(vsc.ring);
    const lan = this.add({ id: 'lan', name: 'Laniakea', kind: 'scl', pos: norma.pos.slice(), r: 80000, view: 120000, parent: 'web', color: COL.scl, labR: 200000, prio: 94, wiki: 'Laniakea', up: 'sg' });
    lan.ring = fatLine(circlePts(lan.pos, 80000, SG_N.toArray(), 200), LINE, 1.3, 0.5, true); lan.ring.material.dashSize = 5000; lan.ring.material.gapSize = 3500; this.rings.add(lan.ring);
    // Modelle der Großstrukturen (tools/cosmos_basins.py) ersetzen die Näherungskreise, sobald geladen
    this.pending.push(this.loadStruct(base));
    // 2MRS: Galaxien im Rotverschiebungsraum
    const R = lss ? lss.depth || 300000 : 300000;
    this.add({ id: 'web', name: tl('Kosmisches Netz', 'Cosmic web'), kind: 'web', pos: SUN.slice(), r: R, view: R * 1.05, parent: 'univ', color: COL.web, labR: 1e6, prio: 92, up: 'sg', n: lss ? lss.n : 0 });
    if (lss && lss.bin) this.pending.push(this.loadLss(base + 'data/cosmos/' + lss.bin, lss));
    // Hintergrundstrahlung (Planck PR3), mitbewegte Entfernung der letzten Streuung ≈ 13,9 Gpc
    const RC = 1.39e7;
    this.add({ id: 'univ', name: tl('Beobachtbares Universum', 'Observable universe'), kind: 'univ', pos: SUN.slice(), r: RC, view: RC * 1.25, parent: null, color: COL.univ, labR: 1e9, prio: 91, wiki: 'Beobachtbares Universum', up: 'sg' });
    const geo = new THREE.BufferGeometry(), P = [], UV = [], I = [], NL = 128, NB = 64;
    for (let j = 0; j <= NB; j++) for (let i = 0; i <= NL; i++) {
      const l = 180 - i / NL * 360, b = -90 + j / NB * 180, v = lbVec(l, b);
      P.push(SUN[0] + v[0] * RC, SUN[1] + v[1] * RC, SUN[2] + v[2] * RC); UV.push(i / NL, j / NB);
    }
    for (let j = 0; j < NB; j++) for (let i = 0; i < NL; i++) { const a = j * (NL + 1) + i, b = a + NL + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I);
    // Karte: Graustufen linear in ΔT (128 = 0, ±450 µK; tools/cosmos_cmb.py), Farben hier. Die Himmelsrichtung kommt je
    // Bildpunkt aus der Lage auf der Kugel (keine Verzerrung an den Polen); Netz in galaktischen Koordinaten alle 30°.
    const tex = new THREE.TextureLoader().load(base + 'data/tex/cmb.jpg'); tex.colorSpace = THREE.NoColorSpace; tex.format = THREE.RedFormat;
    tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
    const cmbU = { uT: { value: tex }, uC: { value: new THREE.Vector3(...SUN) }, uCam: { value: new THREE.Vector3() }, uR: { value: RC }, uOp: { value: 0 }, uIn: { value: 0 } };
    const cmbV = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    this.cmbMat = new THREE.ShaderMaterial({
      uniforms: cmbU, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: cmbV,
      fragmentShader: `precision highp float; varying vec3 vW; uniform sampler2D uT; uniform vec3 uC, uCam; uniform float uOp, uIn;
        const float PI = 3.14159265;
        float grid(float a, float step) { float f = abs(fract(a / step + 0.5) - 0.5) * step; return 1.0 - smoothstep(0.0, fwidth(a) * 1.2, f); }
        void main() {
          vec3 d = normalize(vW - uC), V = normalize(uCam - vW);
          float l = atan(d.y, d.x), b = asin(clamp(d.z, -1.0, 1.0));
          vec2 uv = vec2(0.5 - l / (2.0 * PI), 0.5 + b / PI), uv2 = vec2(fract(uv.x + 0.5) - 0.5, uv.y);
          vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
          if (dot(dx2, dx2) + dot(dy2, dy2) < dot(dx, dx) + dot(dy, dy)) { dx = dx2; dy = dy2; }   // keine Naht bei l = 180°
          float x = clamp((textureGrad(uT, uv, dx, dy).r * 255.0 - 127.5) / 127.5 * 1.5, -1.0, 1.0);   // ±300 µK → ±1
          // Farbskala mit stetig steigender Helligkeit (keine Konturen an den Nulldurchgängen): kalt tieftürkis, warm bernstein
          float k = x * 0.5 + 0.5;
          vec3 col = mix(vec3(0.012, 0.05, 0.075), vec3(0.03, 0.26, 0.33), smoothstep(0.0, 0.3, k));
          col = mix(col, vec3(0.16, 0.5, 0.55), smoothstep(0.3, 0.5, k));
          col = mix(col, vec3(0.78, 0.52, 0.2), smoothstep(0.5, 0.72, k));
          col = mix(col, vec3(1.0, 0.76, 0.36), smoothstep(0.72, 0.88, k));
          col = mix(col, vec3(1.0, 0.95, 0.82), smoothstep(0.88, 1.0, k));
          // Netz der galaktischen Koordinaten (30°), Äquator der Milchstraße etwas kräftiger
          float g = max(grid(b * 180.0 / PI, 30.0), grid(l * 180.0 / PI, 30.0) * smoothstep(1.0, 0.93, abs(d.z))) * 0.5;
          g = max(g, grid(b * 180.0 / PI, 360.0) * 0.9);
          col = mix(col, vec3(0.6, 0.95, 1.0), g * (0.34 - 0.16 * uIn));
          float ndv = abs(dot(V, d)), rim = pow(1.0 - ndv, 3.0) * (1.0 - uIn);
          col = col * mix(1.0, 0.62 + 0.38 * ndv, 1.0 - uIn);
          col = mix(col, vec3(0.27, 0.84, 0.9), clamp(rim * 1.1, 0.0, 0.85));   // zum Rand hin Leuchtsaum statt flimmernder Feinstruktur
          gl_FragColor = vec4(col * (1.0 - 0.22 * uIn), uOp);
        }`
    });
    this.cmb = new THREE.Mesh(geo, this.cmbMat);
    // Leuchtsaum außen (nur von außen): Abstand des Sehstrahls vom Mittelpunkt, exponentiell abfallend
    const gs = 1.12;
    this.cmbHalo = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: cmbU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vW; uniform vec3 uC; void main() { vec4 w = modelMatrix * vec4(position, 1.0); w.xyz = uC + (w.xyz - uC) * ${gs}; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `precision highp float; varying vec3 vW; uniform vec3 uC, uCam; uniform float uR, uOp, uIn;
        void main() {
          vec3 r = normalize(vW - uCam), c = uC - uCam; float p = length(c - r * dot(c, r)) / uR;
          float h = p > 1.0 ? exp(-(p - 1.0) / 0.018) * 0.55 + exp(-(p - 1.0) / 0.06) * 0.18 : 0.0;
          gl_FragColor = vec4(vec3(0.27, 0.84, 0.9) * h * uOp * (1.0 - uIn), 1.0);
        }`
    }));
    this.cmbHalo.renderOrder = -4; this.cmbHalo.frustumCulled = false; this.scene.add(this.cmbHalo);
    this.cmb.renderOrder = -5; this.cmb.frustumCulled = false; this.scene.add(this.cmb);
  }
  // ---------- Großstrukturen: Einzugsgebiete (Laniakea …), Superhaufen, Strömungslinien ----------
  async loadStruct(base) {
    let meta, buf;
    try {
      [meta, buf] = await Promise.all([this.getJson(base + 'data/cosmos/struct.json'), this.getBuf(base + 'data/cosmos/struct.bin')]);
    } catch (e) { console.warn('Großstrukturen nicht geladen', e); return; }
    const u = meta.unit, V = new Int16Array(buf, meta.off[0], meta.nv * 3), I = new Uint16Array(buf, meta.off[1], meta.ni);
    const g = this.struct = new THREE.Group(); g.position.set(...SUN); this.scene.add(g);
    const shellVS = `varying vec3 vN; varying vec3 vV;
      void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vN = normalize( mat3( modelMatrix ) * normal ); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    const shellFS = `uniform vec3 uCol; uniform float uOp; varying vec3 vN; varying vec3 vV;
      void main() { float f = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ); f = f * f * ( 3.0 - 2.0 * f );
        gl_FragColor = vec4( uCol * ( 0.06 + 0.94 * pow( f, 2.4 ) ) * uOp, 1.0 ); }`;
    const COLS = { lan: '#ffb547', vsc: '#d4f3f6', hcs: '#8fe3ec', basin: '#2f8fa0', mw: '#46d6e6' };
    this.structParts = [];
    const virgo = this.byId.get('virgo');
    for (const p of meta.parts) {
      const pos = new Float32Array(p.vCnt * 3);
      for (let i = 0; i < p.vCnt * 3; i++) pos[i] = V[p.vOff * 3 + i] * u;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(new THREE.BufferAttribute(I.slice(p.iOff, p.iOff + p.iCnt), 1)); geo.computeVertexNormals();
      const col = new THREE.Color(p.kind === 'basin' ? (p.mw ? COLS.mw : COLS.basin) : COLS[p.id] || COLS.basin);
      const base0 = p.kind === 'lan' ? 0.55 : p.kind === 'scl' ? 0.3 : p.mw ? 0.3 : 0.2;
      const mat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: col }, uOp: { value: 0 } }, vertexShader: shellVS, fragmentShader: shellFS,
        transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -2; g.add(mesh);
      const c = [SUN[0] + p.c[0], SUN[1] + p.c[1], SUN[2] + p.c[2]], R = Math.max(...p.L) * 500;
      let o = this.byId.get(p.id);
      if (o) {      // Laniakea und Virgo-Superhaufen: Kreis durch das Modell ersetzen
        if (o.ring) { this.rings.remove(o.ring); o.ring = null; }
        o.pos = c; o.r = R; o.view = R * 1.25;
      } else {
        const name = EN ? p.en : p.de;
        const cn = n => n.replace(/^A0*(\d)/, 'Abell $1'), um = /^(um|around) (.+)/.exec(name);
        o = this.add({ id: p.id, name: p.kind === 'basin' ? (um ? tl('Becken um ', 'Basin around ') + cn(um[2]) : name + tl('-Becken', ' basin')) : name, kind: p.kind === 'basin' ? 'basin' : 'scl', pos: c, r: R, view: R * 1.25,
          parent: p.kind === 'basin' ? 'web' : 'lan', color: p.kind === 'basin' ? COLS.basin : COL.scl, labR: R * 3, prio: p.kind === 'basin' ? (p.mw ? 86 : 70) : 89, up: 'sg', pick: false });
        o.lw = (o.el.querySelector('span').offsetWidth || o.name.length * 7) + 24;
        if (this.order) this.order = [...this.objs].sort((a, b) => b.prio - a.prio);
      }
      o.model3 = p; o.wiki = o.wiki || (p.id === 'hcs' ? 'Hydra-Centaurus-Superhaufen' : p.kind === 'basin' ? 'Laniakea' : undefined);
      this.structParts.push({ p, mesh, mat, base: base0, o });
    }
    // Strömungslinien: Punkte je Linie, dazu die Weglänge für die wandernden Lichtpunkte
    const LV = new Int16Array(buf, meta.off[2], meta.nlv * 3), LS = new Uint32Array(buf, meta.off[3], meta.nl + 1), LT = new Uint8Array(buf, meta.off[4], meta.nl);
    const P = [], T = [], K = [];
    for (let l = 0; l < meta.nl; l++) {
      let acc = 0;
      for (let j = LS[l]; j < LS[l + 1] - 1; j++) {
        const a = [LV[j * 3] * u, LV[j * 3 + 1] * u, LV[j * 3 + 2] * u], b = [LV[j * 3 + 3] * u, LV[j * 3 + 4] * u, LV[j * 3 + 5] * u], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        P.push(...a, ...b); T.push(acc, acc + d); acc += d; K.push(LT[l], LT[l]);
      }
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    lg.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); lg.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
    this.flowMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOp: { value: 0 } },
      vertexShader: `attribute float aT; attribute float aK; varying float vT; varying float vK;
        void main() { vT = aT; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: `uniform float uTime; uniform float uOp; varying float vT; varying float vK;
        void main() {
          float ph = fract( vT / 24000.0 - uTime * 0.11 ), pulse = pow( ph, 7.0 );
          vec3 c = vK > 1.5 ? vec3( 0.27, 0.84, 0.9 ) : vK > 0.5 ? vec3( 1.0, 0.71, 0.28 ) : vec3( 0.2, 0.5, 0.62 );
          float a = ( vK > 0.5 ? 0.16 : 0.08 ) + pulse * ( vK > 0.5 ? 0.9 : 0.45 );
          gl_FragColor = vec4( c * a * uOp, 1.0 );
        }`,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.flow = new THREE.LineSegments(lg, this.flowMat); this.flow.frustumCulled = false; this.flow.renderOrder = -1; g.add(this.flow);
    this.structMeta = meta;
  }
  updateStruct(dist) {
    const on = this.opts.flow !== false, lg = Math.log10(dist), fid = this.focusId;
    this.struct.visible = on;
    if (!on) return;
    const ramp = (a, w) => Math.min(1, Math.max(0, (lg - a) / w));
    const far = ramp(4.35, 0.45);          // Strömung ab etwa 30 Mpc Kameraabstand
    const lan = ramp(4.45, 0.4), mid = ramp(3.75, 0.4), bas = ramp(5.0, 0.4);   // Laniakea ab ~30 Mpc, Superhaufen ab ~6 Mpc, Nachbarbecken ab ~100 Mpc
    for (const s of this.structParts) {
      const foc = s.o.id === fid, f = s.p.kind === 'scl' ? mid : s.p.kind === 'lan' ? lan : foc ? Math.max(bas, far) : bas;
      s.mat.uniforms.uOp.value = s.base * f * (foc ? 1.9 : 1);
      s.mesh.visible = s.mat.uniforms.uOp.value > 0.004;
    }
    this.flowMat.uniforms.uOp.value = far; this.flowMat.uniforms.uTime.value = performance.now() / 1000;
    this.flow.visible = far > 0.01;
  }
  async loadLss(url, meta) {
    try {
      const buf = await this.getBuf(url);
      const n = meta.n, q = new Int16Array(buf, 0, n * 3), k = new Uint8Array(buf, n * 6, n), s = meta.unit;
      const XS = meta.ext || 0, ex = XS >= 6 && buf.byteLength >= n * (7 + XS) ? new Uint8Array(buf, n * 7, n * XS) : null, arad = new Float32Array(n);
      const pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3), cc = new THREE.Color();
      for (let i = 0; i < n; i++) {
        pos[i * 3] = q[i * 3] * s + SUN[0]; pos[i * 3 + 1] = q[i * 3 + 1] * s + SUN[1]; pos[i * 3 + 2] = q[i * 3 + 2] * s + SUN[2];
        const L = k[i] / 255;      // Leuchtkraft-Rang 0…1
        size[i] = 120 + 260 * L;
        cc.copy(C_LSS0).lerp(C_INK, L * 0.55); if (L > 0.8) cc.lerp(C_AMB, (L - 0.8) / 0.2 * 0.85); const b = 0.45 + 0.45 * L;   // türkis → hell, die leuchtstärksten bernstein
        col[i * 3] = cc.r * b; col[i * 3 + 1] = cc.g * b; col[i * 3 + 2] = cc.b * b;
        // Struktur für die 3D-Scheibe: T-Typ, Balken, Achsenverhältnis, Radius, Flächenhelligkeit (2MRS, s. tools/cosmos_lss.py)
        if (ex && this.imp) {
          const j = i * XS, bf = ex[j + 1] & 3, pa = ex[j + 5];
          const p = galaxyParams({ key: 'm' + i, c: [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], T: (ex[j] << 24) >> 24, bar: [null, 0.5, 1, 0][bf],
            ba: ex[j + 2] / 255, R: Math.pow(10, ex[j + 3] / 85 - 0.3), mb: ex[j + 4] / 100, pa: pa === 255 ? null : pa / 254 * 180, grp: 1 }, SUN, galVec, eqOf);
          this.imp.add(p); arad[i] = visR(p);
        }
      }
      if (ex && this.imp) this.imp.done(this.impLss);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('asize', new THREE.BufferAttribute(size, 1)); g.setAttribute('acol', new THREE.BufferAttribute(col, 3));
      g.setAttribute('arad', new THREE.BufferAttribute(arad, 1));
      this.lssMat = glowMaterial({ minPx: 1.4, maxPx: 10, gain: 1, floor: 0.55, imp: true, near: this.imp ? [9000, 26000] : null }); this.mats.push(this.lssMat);
      this.lssPts = new THREE.Points(g, this.lssMat); this.lssPts.frustumCulled = false; this.scene.add(this.lssPts);
    } catch (e) { console.warn('2MRS nicht geladen', e); }
  }
  // Maßstabsringe um die Sonne (Zehnerpotenzen)
  buildScale() {
    this.scaleRings = [];
    for (let e = -6; e <= 7; e++) {   // 10⁻⁶ kpc ≈ 206 AE (darunter die Planetenbahnen); Punkte relativ zur Sonne, die Gruppe sitzt auf ihr (Float-Genauigkeit)
      const r = Math.pow(10, e), g = new THREE.Group();
      const nG = fatLine(circlePts([0, 0, 0], r, [0, 0, 1], 180), 0x46d6e6, 0.8, 0.22), nS = fatLine(circlePts([0, 0, 0], r, SG_N.toArray(), 180), 0x46d6e6, 0.8, 0.22);
      g.add(nG, nS); g.position.set(...SUN); g.userData = { r, nG, nS }; this.scene.add(g);
      const el = document.createElement('div'); el.className = 'sring'; el.textContent = scaleText(r); el.hidden = true; this.labelsEl.appendChild(el);
      this.scaleRings.push({ r, g, el });
    }
  }
  setOpts(o) { Object.assign(this.opts, o); this.labelsEl.classList.toggle('nonames', !this.opts.labels); }
  // ---------- Fokus ----------
  focus(id, opt = {}) {
    const o = this.byId.get(id); if (!o) return;
    const cam = this.camera, c = this.controls, T0 = c.target.clone(), T1 = new THREE.Vector3(...o.pos);
    const d0 = cam.position.distanceTo(c.target), d1 = opt.dist ?? this.fitDist(o.view);
    const up1 = o.up === 'sg' ? SG_N.clone() : GAL_N.clone();
    this.focusId = id;
    c.minDistance = o.kind === 'sun' ? 1 / AU_KPC : o.kind === 'star' ? o.r * (o.star.R > 150 ? 1.5 : 1.3) : Math.max(0.003, Math.min(o.r * 0.6, d1 * 0.05));   // Sonne: bis 1 AE (so groß wie von der Erde aus)
    const dir = cam.position.clone().sub(c.target).normalize();
    if (opt.instant) {
      this.fly = null; c.target.copy(T1); cam.position.copy(T1).addScaledVector(dir, d1); cam.up.copy(up1); setOrbitUp(c, up1);
    } else {
      const L = T0.distanceTo(T1), hump = Math.max(0, Math.log(L * 1.3 / Math.max(d0, d1)));
      this.fly = { t0: performance.now(), dur: 1300 + 1100 * Math.min(1, hump / 9), T0, T1, d0, d1, hump, up0: cam.up.clone(), up1 };
      // Galaxienmodelle zuerst so zeigen, wie man sie von der Erde aus sieht
      if (o.model) { this.fly.dir0 = dir.clone(); this.fly.dir1 = o.model.face.clone(); }
    }
    for (const x of this.objs) if (x.el.classList.contains('focus') !== (x.id === id)) x.el.classList.toggle('focus', x.id === id);
    // Linie des Fokus bernstein und kräftiger, wie die Bahn im Planetenmodell
    for (const x of this.objs) {
      const L = x.ring || x.line; if (!L) continue; const m = L.material, b = x.lineBase || (x.lineBase = { w: m.linewidth, a: m.opacity }), on = x.id === id;
      m.color.set(on ? FOCUS : LINE); m.linewidth = on ? b.w * 1.8 : b.w; m.opacity = on ? 0.95 : b.a;
    }
    this.onFocus && this.onFocus(o);
  }
  parentOf(id) { const o = this.byId.get(id); return o && o.parent; }
  tap(x, y) {
    let best = null, bd = 1e9;
    const lab = labelAt(this.labelsEl, this.renderer.domElement, x, y);   // Tipp auf den Namen
    if (lab) { const o = this.objs.find(q => q.el === lab); if (o && o.shown) { this.focus(o.id); return; } }
    for (const o of this.objs) {
      const s = o.scr; if (!s || !s.front) continue;
      if (!o.shown && !(o.pick && s.on)) continue;
      const lim = o.shown ? Math.max(22, s.ring / 2 + 4) : 14, d = Math.hypot(s.x - x, s.y - y);
      const score = d - (o.shown ? 4 : 0);
      if (d < lim && score < bd) { bd = score; best = o; }
    }
    if (!best && this.exoPts && this.exoPts.visible) {   // übrige Exoplaneten-Systeme: nur beim Antippen anlegen
      const v = new THREE.Vector3(), cam = this.camera, P = this.exoPos; let bi = -1, bdd = 14;
      for (let i = 0; i < P.length / 3; i++) {
        v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (v.distanceTo(cam.position) < cam.near) continue; v.project(cam); if (v.z > 1) continue;
        const d = Math.hypot((v.x + 1) / 2 * this.w - x, (1 - v.y) / 2 * this.h - y); if (d < bdd) { bdd = d; bi = i; }
      }
      if (bi >= 0) best = this.addExo(bi, true);
    }
    if (best) { this.focus(best.id); return; }
    const t = performance.now();
    if (t - this.lastEmpty < 380) { this.lastEmpty = 0; this.onEmptyDouble && this.onEmptyDouble(); } else this.lastEmpty = t;
  }
  start() { if (this.running) return; this.running = true; const loop = () => { if (!this.running) return; try { this.frame(); } catch (e) { if (!this.loopErr) { this.loopErr = true; console.error(e); } } requestAnimationFrame(loop); }; loop(); }
  stop() { this.running = false; }
  frame() {
    if (!this.ready) return;   // erst nach init() zeichnen
    const cam = this.camera, c = this.controls, f = this.fly;
    if (f) {
      const t = Math.min(1, (performance.now() - f.t0) / f.dur), e = ease(t);
      c.target.lerpVectors(f.T0, f.T1, e);
      const ld = Math.log(f.d0) + (Math.log(f.d1) - Math.log(f.d0)) * e + f.hump * Math.sin(Math.PI * e);
      const dir = f.dir1 ? slerpDir(f.dir0, f.dir1, e) : cam.position.clone().sub(c.target); if (dir.lengthSq() < 1e-30) dir.set(0, -1, 0.5);
      cam.position.copy(c.target).addScaledVector(dir.normalize(), Math.exp(ld));
      cam.up.copy(slerpDir(f.up0, f.up1, e));
      if (t >= 1) { this.fly = null; setOrbitUp(c, f.up1); }
    }
    c.update();
    const dist = cam.position.distanceTo(c.target);
    c.zoomSpeed = dist < 0.02 ? 3 : 1.35;   // in der Sonnenumgebung liegen viele Zehnerpotenzen bis zur Sonne: schneller zoomen
    const near = Math.max(1e-17, dist * 1e-3);
    if (Math.abs(cam.near - near) > near * 0.25) { cam.near = near; cam.far = Math.max(3e7, dist * 1e4); cam.updateProjectionMatrix(); }
    const w = this.w || 1, h = this.h || 1, kPx = h / 2 / Math.tan(cam.fov * D2R / 2), minWH = Math.min(w, h);
    const dpr = this.renderer.getPixelRatio();
    for (const m of this.mats) { m.uniforms.uScale.value = kPx; m.uniforms.uDpr.value = dpr; }
    // Sichtbarkeit der Ebenen
    const dMw = cam.position.length();
    const mwPx = 15 / dMw * kPx;
    // Das Milchstraßen-Modell löst keine Einzelsterne auf: in der Sternnachbarschaft (unter ~300 pc) ausblenden
    const mwNear = Math.min(1, Math.max(0, (Math.log10(dist) + 1.3) / 0.8)); this.mwMat.uniforms.uOpacity.value = mwNear;
    this.mw.visible = this.opts.mw && mwPx > 3 && mwNear > 0.01;
    this.mwGlow.visible = this.opts.galaxies || this.opts.mw;
    this.mwGlowMat.uniforms.uOpacity.value = Math.min(1, Math.max(0, (60 - mwPx) / 40));
    this.armLines.visible = this.opts.arms && mwPx > 40;
    // Nahe Galaxien (LVDB) blenden ab ~40 Mpc Kameraabstand aus, damit 2MRS das Bild bestimmt
    const gA = Math.min(1, Math.max(0, (5.2 - Math.log10(dist)) / 0.6)); this.galMat.uniforms.uOpacity.value = gA;
    // Exoplaneten liegen fast alle innerhalb weniger kpc um die Sonne: nur in der Sonnenumgebung zeigen, in der Galaxien-Ansicht ausblenden
    const exoA = Math.min(1, Math.max(0, (Math.log10(12) - Math.log10(dist)) / 0.4));
    if (this.exoPts) { this.exoMat.uniforms.uOpacity.value = exoA; this.exoPts.visible = this.opts.exo && exoA > 0.01; }
    this.gals.visible = this.opts.galaxies && gA > 0.01;
    // 3D-Modelle ab etwa 6 px Radius einblenden, den Leuchtpunkt der Galaxie dafür abdunkeln
    if (this.models) {
      const ca = this.gals.geometry.attributes.acol; let dirty = false;
      for (const o of this.models) {
        const M = o.model, pr = M.R / Math.max(1e-9, cam.position.distanceTo(M.c)) * kPx, a = this.gals.visible ? Math.min(1, Math.max(0, (pr - 6) / 24)) : 0;
        if (pr > 3) this.loadGalTex(M);
        M.box.visible = a > 0.01;
        if (M.box.visible) { M.mat.uniforms.uOp.value = a * gA; M.mat.uniforms.uCam.value.copy(cam.position).applyMatrix4(M.inv); }
        if (M.a !== a) { M.a = a; const k = 1 - 0.95 * a; for (let j = 0; j < 3; j++) ca.array[M.idx * 3 + j] = this.galCol0[M.idx * 3 + j] * k; dirty = true; }
        // die prozedurale Scheibe macht dem Texturmodell Platz, sobald es geladen ist
        if (this.imp && M.imp != null) this.imp.setFade(M.imp, M.mat.uniforms.uHasDisc.value || !M.tex ? 1 - a : 1);
      }
      if (this.updateDwarfs(cam, kPx, gA, ca)) dirty = true;
      if (dirty) ca.needsUpdate = true;
    }
    if (this.imp) { const db = this.renderer.getDrawingBufferSize(this._vp || (this._vp = new THREE.Vector2())); this.imp.update(cam, kPx, this.opts.galaxies ? gA : 0, this.opts.web ? 1 : 0, this.opts.web ? 1 : 0, [db.x, db.y, dpr]); }
    const ivp = this.imp ? this.imp.mat.uniforms.uInvVP.value : cam.matrixWorld.clone().multiply(cam.projectionMatrixInverse);
    if (this.icm) { this.icm.visible = this.opts.xray; this.icmMat.uniforms.uKpx.value = kPx; this.icmMat.uniforms.uInvVP.value.copy(ivp); }
    if (this.icl) { this.icl.visible = this.opts.web; this.icl.material.uniforms.uKpx.value = kPx; this.icl.material.uniforms.uInvVP.value.copy(ivp); }
    this.gcs.visible = this.opts.gcs && mwPx > 25;
    if (this.lssPts) { this.lssPts.visible = this.opts.web; this.lssMat.uniforms.uOpacity.value = Math.min(1, Math.max(0, (Math.log10(dist) - 3.3) / 0.9)); }
    this.rings.visible = this.opts.rings;
    if (this.struct) this.updateStruct(dist);
    const fo0 = this.byId.get(this.focusId);
    const dSun = Math.hypot(cam.position.x - SUN[0], cam.position.y - SUN[1], cam.position.z - SUN[2]);
    const sunOp = Math.min(1, Math.max(0, (Math.log10(0.3) - Math.log10(dSun)) / 0.6)), starA = this.opts.stars ? exoA : 0;
    const cmbA = this.opts.cmb ? Math.min(1, Math.max(0, (Math.log10(dist) - 6.3) / 0.7)) : 0;
    this.cmb.visible = this.cmbHalo.visible = cmbA > 0.01;
    { const u = this.cmbMat.uniforms, inside = dSun < 1.39e7; u.uOp.value = cmbA * 0.95; u.uIn.value = inside ? 1 : 0; u.uCam.value.copy(cam.position);
      this.cmbMat.side = inside ? THREE.BackSide : THREE.FrontSide; this.cmbHalo.visible = this.cmb.visible && !inside; }
    for (const o of this.objs) if (o.ring) {
      const pr = o.r / Math.max(1e-9, cam.position.distanceTo(new THREE.Vector3(...o.pos))) * kPx;
      o.ring.visible = pr > 14 && pr < minWH * (o.id === this.focusId ? 2.2 : 1.1);
    }
    // Maßstabsringe
    const sgView = this.camera.up.dot(SG_N) > this.camera.up.dot(GAL_N);
    for (const s of this.scaleRings) {
      const pr = s.r / Math.max(1e-9, dSun) * kPx, on = this.opts.scale && pr > 50 && pr < minWH * 1.6 && (s.r >= 1 || dSun < 30);
      s.g.visible = on; s.g.userData.nG.visible = !sgView; s.g.userData.nS.visible = sgView;
      if (!on) { if (!s.el.hidden) s.el.hidden = true; continue; }
      // Beschriftung am rechten Rand des Rings (Kamera-Rechts in die Ringebene projiziert)
      const n = sgView ? SG_N : GAL_N, right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
      right.addScaledVector(n, -right.dot(n)); if (right.lengthSq() < 1e-8) right.set(1, 0, 0); right.normalize();
      const p = new THREE.Vector3(...SUN).addScaledVector(right, s.r).project(cam);
      if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) { s.el.hidden = true; continue; }
      s.el.hidden = false; s.el.style.transform = `translate(${((p.x + 1) / 2 * w).toFixed(1)}px,${((1 - p.y) / 2 * h).toFixed(1)}px)`;
    }
    { cam.updateMatrixWorld(); const u = this.bgMat.uniforms, t = Math.tan(cam.fov * D2R / 2);
      u.uTan.value.set(t * cam.aspect, t); u.uRot.value.setFromMatrix4(cam.matrixWorld); u.uPx.value = 2 * t / (h * dpr);
      this.renderer.getDrawingBufferSize(u.uRes.value);
      u.uZoa.value = Math.min(1, Math.max(0, (40 - dMw) / 20)); }
    // Sternmodelle und Vergleichsringe der Planetenbahnen
    { const tS = performance.now() / 1000 % 10000, pxA = 2 * Math.tan(cam.fov * D2R / 2) / (h * dpr), mk = [2.4 * dpr, 8 * dpr];
      for (const st of this.stars) {
        const op = st === this.sunStar ? sunOp : starA, M = st.m.mesh; M.visible = op > 0.01; if (!M.visible) continue;
        st.m.uni.uOp.value = op; st.m.update(cam, tS, pxA, mk);
      }
      const fs = fo0 && fo0.kind === 'sun' ? this.sunStar : null, P = fs && fs.m.mesh.visible ? fs.pos : null;
      const dS = P ? Math.hypot(cam.position.x - P[0], cam.position.y - P[1], cam.position.z - P[2]) : 1, ringsOn = !!P && this.opts.scale && fs.R / dS * kPx > 2;
      this.orbitG.visible = ringsOn; if (P) { this.orbitG.position.set(...P); this.orbitG.quaternion.copy(this.eclQ); }
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), n = this.eclN;
      right.addScaledVector(n, -right.dot(n)); if (right.lengthSq() < 1e-8) right.set(1, 0, 0); right.normalize();
      const used = [];
      for (let k = this.orbits.length - 1; k >= 0; k--) {   // von außen nach innen; Namen, die sich überdecken würden, entfallen (die Erde zuerst)
        const ob = this.orbits[k], pr = ob.r / dS * kPx, on = ringsOn && pr > 26 && pr < minWH * 1.6; ob.l.visible = on; ob.show = false;
        if (on) { const p = new THREE.Vector3(...P).addScaledVector(right, ob.r).project(cam); ob.x = (p.x + 1) / 2 * w; ob.y = (1 - p.y) / 2 * h; ob.show = p.z < 1 && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98; }
      }
      for (const ob of [this.orbits[2], ...this.orbits.filter((_, k) => k !== 2).reverse()]) {
        ob.wd = ob.el.textContent.length * 6.5 + 12;
        const show = ob.show && !used.some(q => Math.abs(q.x - ob.x) < Math.max(q.wd, ob.wd) && Math.abs(q.y - ob.y) < 14);
        if (show) { used.push(ob); ob.el.style.transform = `translate(${ob.x.toFixed(1)}px,${ob.y.toFixed(1)}px)`; }
        if (ob.el.hidden === show) ob.el.hidden = !show;
      } }
    this.renderer.render(this.scene, cam);
    // Bildschirmlage
    const v = new THREE.Vector3(), camPos = cam.position;
    for (const o of this.objs) {
      v.set(o.pos[0], o.pos[1], o.pos[2]); const depth = v.distanceTo(camPos); v.project(cam);
      const s = o.scr || (o.scr = {});
      s.x = (v.x + 1) / 2 * w; s.y = (1 - v.y) / 2 * h; s.front = v.z < 1 && depth > cam.near; s.on = s.front && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
      s.pr = o.r / depth * kPx; s.lab = o.labR / depth * kPx; s.depth = depth;
      if (o.pick) s.on = s.on && (o.kind === 'gc' ? this.gcs.visible : o.kind === 'exo' ? !!(this.exoPts && this.exoPts.visible) : o.kind === 'star' ? starA > 0.01 : this.gals.visible);
    }
    // Beschriftungen: Fokus zuerst, dann nach Bedeutung, ohne Überlappung
    const placed = []; let nGc = 0, nExo = 0;
    const fo = this.byId.get(this.focusId), seq = fo ? [fo, ...this.order.filter(x => x !== fo)] : this.order;   // Fokus zuerst
    const exoFoc = !!fo && (((fo.kind === 'exo' || fo.kind === 'exoall') && !!(this.exoPts && this.exoPts.visible)) || ((fo.kind === 'star' || fo.kind === 'sun') && dist < 0.05) || fo.kind === 'giants');
    // Sternscheibe im Fokus verdeckt, was dahinter liegt: keine Namen auf der Scheibe
    const disc = fo && (fo.kind === 'star' || fo.kind === 'sun') && fo.scr.pr > 6 ? fo.scr : null, giantFoc = !!fo && fo.kind === 'giants' && starA > 0.4;
    for (const o of seq) {
      const s = o.scr, foc = o === fo;
      let show = s.on && (foc || (s.lab > 22 && s.pr < minWH * 0.42) || (giantFoc && o.giant)) && !(disc && !foc && s.depth > disc.depth && Math.hypot(s.x - disc.x, s.y - disc.y) < disc.pr * 1.05);
      if (show && !foc) {
        if (o.kind === 'arm') show = this.opts.arms && mwPx > 40;
        else if (o.kind === 'gc') show = this.gcs.visible && nGc < 14;
        else if (o.kind === 'exo') show = !!(this.exoPts && this.exoPts.visible) && exoA > 0.4 && nExo < 16;
        else if (o.kind === 'star') show = starA > 0.4 && s.pr < minWH * 0.3;
        else if (o.kind === 'exoall') show = !!(this.exoPts && this.exoPts.visible) && exoA > 0.4;
        else if (o.kind === 'gal') show = this.opts.galaxies && gA > 0.4 && !exoFoc;   // bei Sternsystemen keine fernen Galaxiennamen
        else if (o.kind === 'mw') show = s.pr < minWH * 0.3;
        else if (o.kind === 'univ') show = s.pr < minWH * 0.5;
      }
      if (show) {
        const ring = Math.min(240, Math.max(o.kind === 'gc' ? 8 : 12, 2 * s.pr + 10)), r = [ring > 30 ? s.x + ring / 2 : s.x - ring / 2, s.y - 9, s.x + ring / 2 + o.lw - 14, s.y + 9];   // große Ringe: nur der Text zählt
        const crowd = placed.some(q => r[0] < q[2] && q[0] < r[2] && r[1] < q[3] && q[1] < r[3]);
        if (crowd && !foc && o.kind !== 'mw') show = false;
        else { placed.push(r); if (o.kind === 'star' || o.kind === 'sun') o.el.classList.toggle('big', s.pr > 40); o.el.style.setProperty('--d', ring.toFixed(1) + 'px'); o.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; s.ring = ring; o.el.classList.toggle('crowd', !this.opts.labels && !foc); if (o.kind === 'gc') nGc++; if (o.kind === 'exo') nExo++; }
      }
      if (show !== o.shown) { o.shown = show; o.el.hidden = !show; }
    }
    this.onFrame && this.onFrame(dist, this.byId.get(this.focusId));
  }
  // Kenngrößen für die Infoanzeige
  facts(o) {
    const dSun = dist3(o.pos, SUN), dGc = Math.hypot(...o.pos);
    return { dSun, dGc };
  }
}

export function scaleText(kpc) {
  const ly = kpc * LY;
  const L = ly < 1 ? lyText(kpc) : ly < 1e6 ? Math.round(ly).toLocaleString(LOC) + tl(' Lj', ' ly') : ly < 1e9 ? fmt(ly / 1e6) + tl(' Mio. Lj', ' million ly') : fmt(ly / 1e9) + tl(' Mrd. Lj', ' billion ly');
  return `${distUnit(kpc)} · ${L}`;
}
const fmt = x => x.toLocaleString(LOC, { maximumFractionDigits: x < 10 ? 1 : 0 });
const AU_KPC = 206264806.2, AU_S = 499.005, RSUN_KPC = 695700 / 3.0856776e16;   // AE je kpc; Lichtlaufzeit einer AE in s (IAU 2012)
export function distUnit(kpc) {
  if (kpc * AU_KPC < 0.01) return fmt(kpc * AU_KPC * 149597870.7) + ' km';
  if (kpc < 1e-3) return fmt(kpc * AU_KPC) + tl(' AE', ' au');
  if (kpc < 1) return fmt(kpc * 1000) + ' pc';
  if (kpc < 1000) return fmt(kpc) + ' kpc';
  if (kpc < 1e6) return fmt(kpc / 1000) + ' Mpc';
  return fmt(kpc / 1e6) + ' Gpc';
}
export function lyText(kpc) {
  const ly = kpc * LY;
  if (ly < 0.05) {   // Lichtlaufzeit
    const t = kpc * AU_KPC * AU_S;
    if (t < 60) return t.toLocaleString(LOC, { maximumSignificantDigits: 2 }) + tl(' Lichtsekunden', ' light-seconds');
    if (t < 90) return tl('1 Lichtminute', '1 light-minute');
    if (t < 3600) return fmt(t / 60) + tl(' Lichtminuten', ' light-minutes');
    if (t < 86400) return fmt(t / 3600) + tl(' Lichtstunden', ' light-hours');
    return fmt(t / 86400) + tl(' Lichttage', ' light-days');
  }
  if (ly < 10) return ly.toLocaleString(LOC, { maximumFractionDigits: 2 }) + tl(' Lichtjahre', ' light-years');
  if (ly < 1e4) return Math.round(ly).toLocaleString(LOC) + tl(' Lichtjahre', ' light-years');
  if (ly < 1e6) return fmt(ly / 1e3) + tl(' Tsd. Lichtjahre', ' thousand light-years');
  if (ly < 1e9) return fmt(ly / 1e6) + tl(' Mio. Lichtjahre', ' million light-years');
  return fmt(ly / 1e9) + tl(' Mrd. Lichtjahre', ' billion light-years');
}
