// Kleinkörpergürtel, Heliosphäre und Raumsonden für die Sonnensystem-Ansicht (js/solar.js). Einheit AE, ICRF äquatorial.
// Gürtel: rund 96.000 Kleinkörper mit echten Bahnelementen (NASA/JPL Small-Body Database, tools/solar_belts.py); die
// Grafikkarte löst für jeden Punkt in jedem Bild die Kepler-Gleichung, daher bewegen sich alle richtig mit der Zeit.
// Kuipergürtel zusätzlich mit nachgebildeten klassischen Objekten (Bahnverteilung der bekannten, Lage zufällig).
// Heliosphäre: Termination Shock und Heliopause als Flächen, durch die vier Durchgänge der Voyager-Sonden gelegt.
import * as THREE from 'three';

const EPS = 23.4392911 * Math.PI / 180;
export const BELT_COL = ['#c3b39c', '#e6c784', '#f0a060', '#ff8f6b', '#e0aa84', '#ff6f5e', '#d7a07c'];   // Hauptgürtel, Hilda, Trojaner, Zentauren, TNO, erdnah, nachgebildet

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const BELT_VS = `
attribute vec4 aE0, aE1;   // a, e, i, Ω | ω, M0, H, Klasse
uniform float uT, uDpr, uOp, uK;
uniform vec3 uO, uCol[7];
uniform vec4 uShow;        // Hauptgürtel+Hilda, Trojaner+Zentauren, Kuipergürtel, erdnahe
varying vec3 vC; varying float vA;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  float a = aE0.x, e = aE0.y, inc = aE0.z, Om = aE0.w, w = aE1.x, cls = aE1.w;
  float show = cls < 1.5 ? uShow.x : cls < 3.5 ? uShow.y : cls < 4.5 ? uShow.z : cls < 5.5 ? uShow.w : uShow.z;
  if (show < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  // Kepler-Gleichung (Newton), Bahn in der Ekliptik, dann in den Äquator gedreht
  float n = 0.01720209895 / (a * sqrt(a)), M = mod(aE1.y + n * uT, 6.2831853);
  float E = e > 0.8 ? 3.14159265 : M + e * sin(M);
  for (int k = 0; k < 7; k++) E -= (E - e * sin(E) - M) / (1.0 - e * cos(E));
  float xv = a * (cos(E) - e), yv = a * sqrt(1.0 - e * e) * sin(E);
  float cO = cos(Om), sO = sin(Om), cw = cos(w), sw = sin(w), ci = cos(inc), si = sin(inc);
  vec3 q = vec3((cO * cw - sO * sw * ci) * xv - (cO * sw + sO * cw * ci) * yv,
                (sO * cw + cO * sw * ci) * xv + (cO * cw * ci - sO * sw) * yv,
                sw * si * xv + cw * si * yv);
  const float cE = 0.91748206, sE = 0.39777716;
  vec3 p = vec3(q.x, q.y * cE - q.z * sE, q.y * sE + q.z * cE) - uO;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  // Helligkeit nach absoluter Helligkeit H (größere Körper heller), Größe 1,2–2,8 px
  float H = aE1.z, b = cls > 3.5 && cls < 4.5 || cls > 5.5 ? clamp((10.5 - H) / 7.0, 0.25, 1.0) : clamp((15.5 - H) / 9.0, 0.18, 1.0);
  int ci2 = int(cls + 0.5); vec3 c = uCol[0];
  for (int k = 1; k < 7; k++) if (k == ci2) c = uCol[k];
  // dichter Hauptgürtel und erdnahe aus großer Ferne zurückgenommen (uK), sonst überstrahlt er alles
  vC = c * (0.55 + 0.45 * b); vA = uOp * (0.4 + 0.5 * b) * (cls < 1.5 || (cls > 4.5 && cls < 5.5) ? uK : 1.0);
  gl_PointSize = (2.0 + 1.6 * b) * uDpr;
}`;
const BELT_FS = `
varying vec3 vC; varying float vA;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0; if (r2 > 1.0) discard;
  gl_FragColor = vec4(vC, exp(-r2 * 2.6) * vA);
}`;

export class Belts {
  constructor(scene, buf, meta, small) {
    const n = meta.n, u16 = new Uint16Array(buf, 0, n * 6), Hs = new Uint8Array(buf, n * 12, n), cl = new Uint8Array(buf, n * 13, n);
    const [L0, L1] = meta.la, D = Math.PI / 180;
    const nUse = small ? Math.min(n, 60000) : n;
    // nachgebildete klassische Kuipergürtel-Objekte: Bahnform der bekannten (42–47,5 AE, e < 0,25), Lage zufällig
    const R = rng(1992), clones = [];
    const per = small ? 1 : 3;
    for (let k = 0; k < n; k++) {
      if (cl[k] !== 4) continue;
      const a = Math.pow(10, L0 + u16[k * 6] / 65535 * (L1 - L0)), e = u16[k * 6 + 1] / 65535;
      if (a < 42 || a > 47.5 || e > 0.25) continue;
      for (let j = 0; j < per; j++) clones.push([a * (1 + (R() - 0.5) * 0.02), Math.min(0.3, e * (0.85 + R() * 0.3)), u16[k * 6 + 2] / 65535 * 180 * (0.85 + R() * 0.3) * D, R() * 2 * Math.PI, R() * 2 * Math.PI, R() * 2 * Math.PI, Hs[k] / 10 - 2 + R() * 1.5]);
    }
    this.nReal = nUse; this.nClones = clones.length;
    const N = nUse + clones.length, E0 = new Float32Array(N * 4), E1 = new Float32Array(N * 4);
    for (let k = 0; k < nUse; k++) {
      E0[k * 4] = Math.pow(10, L0 + u16[k * 6] / 65535 * (L1 - L0)); E0[k * 4 + 1] = u16[k * 6 + 1] / 65535;
      E0[k * 4 + 2] = u16[k * 6 + 2] / 65535 * Math.PI; E0[k * 4 + 3] = u16[k * 6 + 3] / 65535 * 2 * Math.PI;
      E1[k * 4] = u16[k * 6 + 4] / 65535 * 2 * Math.PI; E1[k * 4 + 1] = u16[k * 6 + 5] / 65535 * 2 * Math.PI; E1[k * 4 + 2] = Hs[k] / 10 - 2; E1[k * 4 + 3] = cl[k];
    }
    clones.forEach((c, j) => { const k = nUse + j; E0.set([c[0], c[1], c[2], c[3]], k * 4); E1.set([c[4], c[5], c[6], 6], k * 4); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('aE0', new THREE.BufferAttribute(E0, 4)); g.setAttribute('aE1', new THREE.BufferAttribute(E1, 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uDpr: { value: 1 }, uOp: { value: 1 }, uK: { value: 1 }, uO: { value: new THREE.Vector3() }, uShow: { value: new THREE.Vector4(1, 1, 1, 1) },
        uCol: { value: BELT_COL.map(c => new THREE.Color(c)) } },
      vertexShader: BELT_VS, fragmentShader: BELT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
    this.epoch = meta.epoch;
    // gezeigte Anzahl je Klasse (kleine Geräte zeichnen nur die hellsten Hauptgürtel-Asteroiden)
    const c = [0, 0, 0, 0, 0, 0]; for (let k = 0; k < nUse; k++) c[cl[k]]++;
    this.count = { main: c[0], hilda: c[1], trojan: c[2], centaur: c[3], tno: c[4], neo: c[5] }; this.known = meta.count;
  }
  update(jd, origin, dpr, show, camDist) {
    const u = this.mat.uniforms; u.uT.value = jd - this.epoch; u.uO.value.set(origin[0], origin[1], origin[2]); u.uDpr.value = dpr;
    u.uShow.value.set(...show);
    // aus großer Ferne (ganzer Kuipergürtel im Bild) dichter Hauptgürtel etwas zurücknehmen
    u.uK.value = Math.min(1, Math.max(0.06, 1.3 - Math.log10(Math.max(1, camDist)) * 0.6));
    this.pts.visible = show.some(x => x > 0);
  }
}

// ---------- Heliosphäre ----------
const SHELL_VS = `
varying vec3 vN, vW; varying float vR;
uniform vec3 uO;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vN = normal; vR = length(position); vW = position; vec3 p = position - uO;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const SHELL_FS = `
uniform vec3 uCol, uCam, uNose; uniform float uOp, uTime, uFar;
varying vec3 vN, vW; varying float vR;
#include <common>
#include <logdepthbuf_pars_fragment>
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main(){
  #include <logdepthbuf_fragment>
  vec3 v = normalize(uCam - vW), n = normalize(vN);
  float f = 1.0 - abs(dot(n, v)), rim = pow(f, 2.6);
  // Schweif läuft aus; nahe Flächenstücke durchsichtig, damit man in der Nähe nicht im Nebel steht
  float fade = (1.0 - smoothstep(uFar * 0.45, uFar, vR)) * smoothstep(4.0, 70.0, length(uCam - vW)), base = (0.05 + rim * 0.95) * fade * uOp;
  if (base < 0.002) discard;   // unsichtbare Teile ohne Rauschen (spart Rechenzeit, wenn man in der Heliosphäre ist)
  // Strömung: Muster wandert von der Nase zum Schweif
  vec3 q = vW * 0.035 - uNose * uTime * 0.15;
  float s = 0.65 + 0.7 * (n3(q) * 0.6 + n3(q * 2.3) * 0.4);
  gl_FragColor = vec4(uCol * base * s, 0.0);
}`;
function shellGeo(H, which, nT, nP) {
  const N = new THREE.Vector3(...H.nose), B = new THREE.Vector3(...H.b), C = new THREE.Vector3().crossVectors(N, B).normalize();
  const S = H[which], hp = which === 'hp', P = [], I = [];
  const tMax = hp ? 172 * Math.PI / 180 : Math.PI;
  for (let i = 0; i <= nT; i++) {
    const t = tMax * Math.pow(i / nT, hp ? 0.8 : 1), ct = Math.cos(t), st = Math.sin(t);
    for (let j = 0; j <= nP; j++) {
      const p = j / nP * 2 * Math.PI, d = N.clone().multiplyScalar(ct).addScaledVector(B, st * Math.cos(p)).addScaledVector(C, st * Math.sin(p));
      const f = hp ? Math.sqrt(2 / (1 + ct)) : 1 + 1.3 * Math.pow((1 - ct) / 2, 2);
      const r = S.R0 * f * (1 + S.k * d.dot(B)); P.push(d.x * r, d.y * r, d.z * r);
    }
  }
  for (let i = 0; i < nT; i++) for (let j = 0; j < nP; j++) { const a = i * (nP + 1) + j, b = a + nP + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export class Heliosphere {
  constructor(scene, H, small) {
    this.H = H; this.group = new THREE.Group(); scene.add(this.group); this.meshes = [];
    for (const [w, col, far] of [['ts', '#ffb547', 400], ['hp', '#46d6e6', 950]]) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(col) }, uCam: { value: new THREE.Vector3() }, uNose: { value: new THREE.Vector3(...H.nose) }, uO: { value: new THREE.Vector3() },
          uOp: { value: 1 }, uTime: { value: 0 }, uFar: { value: far } },
        vertexShader: SHELL_VS, fragmentShader: SHELL_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      });
      const m = new THREE.Mesh(shellGeo(H, w, small ? 48 : 72, small ? 48 : 80), mat); m.frustumCulled = false; this.group.add(m); this.meshes.push(m);
    }
  }
  update(origin, cam, on, camDist) {
    this.group.visible = on; if (!on) return;
    // erst sichtbar, wenn man weit genug draußen ist (innen würde sie das Planetensystem überdecken)
    const op = Math.min(1, Math.max(0, (Math.log10(camDist) - 0.9) / 0.8));
    this.group.visible = op > 0.01;
    const camW = cam.position.clone().add(new THREE.Vector3(...origin)), t = performance.now() / 1000;
    for (const m of this.meshes) { const u = m.material.uniforms; u.uO.value.set(...origin); u.uCam.value.copy(camW); u.uOp.value = op; u.uTime.value = t; }
  }
}

// ---------- Raumsonden (Horizons-Bahnen, danach geradlinig) ----------
export function probePos(p, jd) {
  const J = p.jd, X = p.p, n = J.length;
  if (jd < J[0]) return null;
  if (jd >= J[n - 1]) { const dt = jd - J[n - 1]; return [X[n - 1][0] + p.v[0] * dt, X[n - 1][1] + p.v[1] * dt, X[n - 1][2] + p.v[2] * dt]; }
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (J[m] <= jd) lo = m; else hi = m; }
  const t = (jd - J[lo]) / (J[hi] - J[lo]), a = X[lo], b = X[hi];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
