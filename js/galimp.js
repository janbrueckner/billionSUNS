// Galaxien als prozedurale 3D-Scheiben (instanziert, für alle Galaxien gleichzeitig).
// Jede Galaxie ist eine dünne, geneigte Scheibe im Raum mit Bulge (bzw. ein Ellipsoid bei Elliptischen und
// Zwergsphäroiden). Die Grafikkarte verfolgt für jedes Pixel den Sehstrahl durch die Scheibe: Licht der alten und
// jungen Sterne, Spiralarme, Balken, HII-Gebiete und Staub werden aus den Strukturparametern berechnet
// (Typ, Balken, Größe, Achsenverhältnis, Sternentstehung); der Bulge wird analytisch integriert.
// Was nicht gemessen ist (Lage der Arme, Phase des Balkens, bei vielen Galaxien die Richtung der Scheibe), wird aus
// einem festen Startwert je Galaxie erzeugt und ist damit nachgebildet, nicht beobachtet.
import * as THREE from 'three';

const VS = `
attribute vec3 iC, iU, iV; attribute vec4 iA, iB, iD, iE; attribute float iF;
uniform float uKpx; uniform vec3 uGrp, uVp; uniform vec2 uNear; uniform mat4 uInvVP;
varying vec3 vW, vC, vU, vV, vPc; varying vec4 vA, vB, vD, vE; varying float vFade, vPx, vPt, vPs; varying vec2 vCs;
void main(){
  float R = length(iU), dist = length(iC - cameraPosition), ext = iE.w * R;
  // iF = Überblendung + 2 × Gruppe (0 nahe Galaxien, 1 2MRS, 2 Haufenmitglieder); jede Gruppe hat eigene Deckkraft
  float grp = floor(iF * 0.5 + 0.01), op = grp < 0.5 ? uGrp.x : grp < 1.5 ? uGrp.y : uGrp.z, own = iF - 2.0 * grp;
  float pr = R / max(dist, 1e-9) * uKpx, prv = pr * (iA.x < -4.5 ? 0.4 : 1.0), df = clamp(((grp > 0.5 ? prv : pr) - 1.2) / 3.0, 0.0, 1.0), fade = df * own * op;
  vC = iC; vU = iU; vV = iV; vA = iA; vB = iB; vD = iD; vE = iE; vFade = fade; vPx = 1.0 / max(pr, 1e-3);   // Pixel in Einheiten von R
  // Unter wenigen Pixeln: Punkt mit dem Licht der Galaxie (Fluss ∝ Fläche, leicht gestaucht), Farbe nach Sternentstehung
  // (rote Sequenz der Elliptischen gelblich, Spiralen und Irreguläre bläulich). 2MRS-Galaxien übernehmen das erst in der Nähe
  // von ihren Leuchtmarken (uNear), Haufenmitglieder haben keine eigenen Marken.
  vPt = grp < 0.5 ? 0.0 : (1.0 - df) * own * op * iB.w * pow(min(1.0, prv / 1.5), 0.9) * (grp < 1.5 ? 1.0 - smoothstep(uNear.x, uNear.y, dist) : 1.0);
  vPc = mix(vec3(1.0, 0.8, 0.56), vec3(0.64, 0.78, 1.0), clamp(iB.y / 1.1, 0.0, 1.0));
  vPs = (0.65 + 0.3 * min(prv, 3.0)) * uVp.z;
  vec4 cc = projectionMatrix * viewMatrix * vec4(iC, 1.0); vCs = (cc.xy / max(cc.w, 1e-9) * 0.5 + 0.5) * uVp.xy;
  if (fade < 0.003) {
    if (vPt < 0.003 || cc.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vFade = 0.0; gl_Position = cc; gl_Position.xy += position.xy * (3.2 * vPs) / uVp.xy * 2.0 * cc.w; return;
  }
  if (dist < ext * 1.05) {
    // Kamera in der Galaxie: Vollbild-Rechteck, Strahlen aus der inversen Projektion
    gl_Position = vec4(position.xy, 0.0, 1.0);
    vec4 w = uInvVP * vec4(position.xy, 0.5, 1.0); vW = w.xyz / w.w; return;
  }
  vec3 f = (iC - cameraPosition) / dist, up = abs(f.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 rt = normalize(cross(f, up)), u2 = cross(rt, f);
  float s = ext * dist / sqrt(max(dist * dist - ext * ext, 1e-12));
  vec3 w = iC + (rt * position.x + u2 * position.y) * s;
  vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FS = `
precision highp float;
uniform float uMaxN, uExpo;
varying vec3 vW, vC, vU, vV, vPc; varying vec4 vA, vB, vD, vE; varying float vFade, vPx, vPt, vPs; varying vec2 vCs;
vec3 ptLight(){ if (vPt < 0.003) return vec3(0.0); vec2 q = (gl_FragCoord.xy - vCs) / vPs; return (1.0 - exp(-vPc * vPt * 2.1 * exp(-0.5 * dot(q, q)))); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.0, w = 0.5; for (int k = 0; k < 4; k++) { a += w * vn(p); p = p * 2.07 + vec2(1.7, 9.2); w *= 0.5; } return a / 0.9375; }
float erf1(float x){ float s = sign(x); x = abs(x); float t = 1.0 / (1.0 + 0.3275911 * x);
  return s * (1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x)); }
const vec3 C_OLD = vec3(1.0, 0.8, 0.58), C_YNG = vec3(0.6, 0.74, 1.0), C_HII = vec3(1.0, 0.4, 0.58), C_BUL = vec3(1.0, 0.77, 0.52);
// Draufsicht der Scheibe bei p (Einheit R25). Alte Sterne und Staub füllen eine dicke Schicht (Skalenhöhe hz bzw. hz/2),
// junge Sterne, Spiralarme, HII-Gebiete und Sternentstehungsausbrüche eine dünne (hz/4): sie werden dort ausgewertet, wo der
// Sehstrahl die Mittelebene schneidet, und bleiben dadurch auch bei schräger Sicht scharf.
float gR, gPh, gEdge, gChi, gArm, gArmA, gBar; vec2 gQ;
void geom(vec2 p){
  float T = vA.x, bar = vA.z, m = vA.w, pitch = vB.x, seed = vB.z, flocc = vE.x;
  vec2 sp = vec2(seed * 17.31, seed * 31.77);
  float irr = smoothstep(8.5, 9.6, T);
  gQ = p + irr * 0.26 * (vec2(fbm(p * 1.7 + sp), fbm(p * 1.7 + sp + 5.3)) - 0.5);
  gR = length(gQ); gPh = atan(gQ.y, gQ.x); gEdge = smoothstep(1.22, 0.9, gR);
  float ca = cos(seed * 6.283), sa = sin(seed * 6.283); vec2 b = vec2(ca * gQ.x + sa * gQ.y, -sa * gQ.x + ca * gQ.y);
  float Lb = 0.21 + 0.12 * irr; gBar = bar * exp(-b.x * b.x / (Lb * Lb) - b.y * b.y / (0.004 + 0.012 * irr));
  gArm = 0.0; gArmA = 0.0; gChi = 0.0;
  if (m > 0.5) {
    float r0 = max(0.08, bar * Lb * 0.95), sharp = mix(5.0, 2.2, flocc);
    gChi = m * gPh - m * log(max(gR, 0.015) / r0) / tan(pitch) + seed * 40.0;
    gArm = pow(0.5 + 0.5 * cos(gChi), sharp) * mix(1.0, smoothstep(0.3, 0.75, fbm(gQ * 7.0 + sp)), flocc);
    gArmA = smoothstep(r0 * 0.6, r0 * 1.4, gR) * (1.0 - irr);
    gArm += bar * 0.8 * exp(-pow((length(b * vec2(1.0, 1.25)) - r0) / 0.035, 2.0)) * (1.0 - irr);   // innerer Ring am Balkenende
  }
}
vec3 oldLight(){
  float T = vA.x, hR = vE.z, irr = smoothstep(8.5, 9.6, T), early = 1.0 - smoothstep(-1.0, 4.0, T);
  vec2 sp = vec2(vB.z * 17.31, vB.z * 31.77);
  float old = exp(-gR / hR) * gEdge * (1.0 + irr * (1.6 * fbm(gQ * 1.3 + sp + 2.0) - 0.8));
  return C_OLD * (old * (0.55 + 0.6 * early) + gBar * 1.3);
}
float dustTau(){
  float m = vA.w, hR = vE.z, flocc = vE.x; vec2 sp = vec2(vB.z * 17.31, vB.z * 31.77);
  float dD = m > 0.5 ? pow(0.5 + 0.5 * cos(gChi + 0.45), mix(5.0, 2.2, flocc) * 1.3) * gArmA * 1.7 + 0.22 : 0.45;
  return vD.w * dD * exp(-gR / (hR * 1.5)) * gEdge * (0.35 + 1.3 * fbm(gQ * 15.0 + sp + 9.0)) * 2.2;
}
vec3 youngLight(){
  float T = vA.x, sf = vB.y, burst = vE.y, hR = vE.z, irr = smoothstep(8.5, 9.6, T);
  vec2 sp = vec2(vB.z * 17.31, vB.z * 31.77), q = gQ; float r = gR;
  float clump = pow(fbm(q * 9.0 + sp + 3.0), 1.6) * 1.7;
  float yng = exp(-r / (hR * 1.3)) * gEdge * (0.1 * (1.0 - irr) + 2.4 * gArm * gArmA + irr * 3.2 * pow(fbm(q * 4.5 + sp + 7.0), 2.5)) * clump;
  // feine Strukturen unterhalb der Pixelgröße durch ihren Mittelwert ersetzen (kein Flimmern aus der Ferne)
  float kf = 1.0 - smoothstep(0.006, 0.02, vPx), cf = 1.0 - smoothstep(0.012, 0.04, vPx);
  float hn = vn(q * 58.0 + sp), knots = mix(0.03, smoothstep(0.86, 0.985, hn), kf) * (gArm * gArmA + irr * 0.9 + 0.06) * gEdge * smoothstep(0.02, 0.12, r);
  // Sternentstehungsausbruch (z. B. NGC 1569, NGC 4449): Haufen und Superhaufen im Zentrum, Hα-Bögen und -Fäden nach außen
  float core = exp(-r / 0.13) * (0.25 + 1.4 * mix(0.12, smoothstep(0.6, 0.97, vn(q * 30.0 + sp)), cf)), fil = pow(1.0 - abs(2.0 * fbm(vec2(gPh * 2.2, r * 6.0) + sp) - 1.0), 9.0) * exp(-r / 0.5) * gEdge;
  return C_YNG * (yng * sf + burst * core * 0.9) + C_HII * (knots * sf * 2.4 + burst * (core * 0.5 + fil * 0.45));
}
// ∫ exp(−|z|/h)/(2h) dz von za bis zb
float vint(float za, float zb, float h){ return abs(sign(zb) * (1.0 - exp(-abs(zb) / h)) - sign(za) * (1.0 - exp(-abs(za) / h))) * 0.5; }
// Integral des Bulge-Lichts (Summe von 3D-Gaußkörpern, abgeplattet entlang z um vD.x) von t1 bis t2
float bulge(vec3 o, vec3 d, float t1, float t2){
  float qz = vD.x, rb = vD.y; if (vA.y <= 0.0) return 0.0;
  vec3 a = vec3(o.xy, o.z / qz), b = vec3(d.xy, d.z / qz);
  float bb = max(dot(b, b), 1e-12), ab = dot(a, b), t0 = ab / bb, c2 = max(dot(a, a) - ab * t0, 0.0), lb = sqrt(bb), acc = 0.0;
  vec4 S = rb * vec4(0.3, 0.8, 2.0, 4.5), W = vec4(0.3, 0.35, 0.25, 0.1);
  for (int k = 0; k < 4; k++) { float s = S[k];
    acc += W[k] / (6.2832 * s * s * qz) * exp(-c2 / (2.0 * s * s)) / lb * 0.5 * (erf1((t2 + t0) * lb / (s * 1.4142)) - erf1((t1 + t0) * lb / (s * 1.4142))); }
  return acc;
}
void main(){
  if (vFade < 0.003) { gl_FragColor = vec4(ptLight(), 0.0); return; }
  float R = length(vU);
  vec3 eu = vU / R, ev = normalize(vV - eu * dot(vV, eu)), en = cross(eu, ev);
  vec3 O = (cameraPosition - vC) / R, D = normalize(vW - cameraPosition);
  vec3 o = vec3(dot(O, eu), dot(O, ev), dot(O, en)), d = vec3(dot(D, eu), dot(D, ev), dot(D, en));
  float hz = vD.z, zd = hz * 0.5, BT = vA.y;
  vec3 col = vec3(0.0); float T = 1.0;
  float tp = abs(d.z) > 1e-6 ? -o.z / d.z : -1.0;
  if (BT < 0.999) {
    // Abschnitt des Strahls in der Schicht |z| < 4 hz und im Zylinder r < 1,25
    float H = 4.0 * hz, s1 = 0.0, s2 = 1e9;
    if (abs(d.z) > 1e-6) { float za = (-H - o.z) / d.z, zb = (H - o.z) / d.z; s1 = max(0.0, min(za, zb)); s2 = max(za, zb); }
    else if (abs(o.z) > H) s2 = -1.0;
    float A = dot(d.xy, d.xy), B = dot(o.xy, d.xy), Cc = dot(o.xy, o.xy) - 1.5625, Dq = B * B - A * Cc;
    if (Dq > 0.0 && A > 1e-12) { float sq = sqrt(Dq); s1 = max(s1, (-B - sq) / A); s2 = min(s2, (-B + sq) / A); }
    else if (Cc > 0.0) s2 = -1.0;
    if (s2 > s1) {
      float lxy = (s2 - s1) * sqrt(A), N = clamp(ceil(lxy / 0.05), 1.0, uMaxN), dt = (s2 - s1) / N;
      float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      // junge Schicht: bei schräger Sicht einmal am Durchstoßpunkt der Mittelebene ausgewertet (scharf, ohne Schlieren),
      // nahe der Kantenlage entlang des Strahls (die Verschmierung liegt dann in Blickrichtung); dazwischen überblendet
      float hy = hz * 0.25, ly = 6.0 * hy * length(d.xy) / max(abs(d.z), 1e-6), mX = 1.0 - smoothstep(0.8, 2.0, ly);
      for (int i = 0; i < 48; i++) { if (float(i) >= N) break;
        float ta = s1 + float(i) * dt, tb = ta + dt, tm = ta + (N > 1.0 ? j : 0.5) * dt;
        vec3 p = o + d * tm; geom(p.xy);
        vec3 Lc = oldLight(); float tc = dustTau();
        float za = o.z + d.z * ta, zb = o.z + d.z * tb, wl, wd, wy;
        // senkrechte Profile exp(−|z|/h) analytisch über den Abschnitt integriert
        if (abs(d.z) > 1e-4) { wl = vint(za, zb, hz) / abs(d.z); wd = vint(za, zb, zd) / abs(d.z); wy = vint(za, zb, hy) / abs(d.z); }
        else { float z = abs(p.z); wl = exp(-z / hz) / (2.0 * hz) * dt; wd = exp(-z / zd) / (2.0 * zd) * dt; wy = exp(-z / hy) / (2.0 * hy) * dt; }
        vec3 L = Lc * wl;
        if (mX < 0.999 && wy > 2e-3) L += youngLight() * wy * (1.0 - mX);
        float ta2 = tc * wd;
        col += T * L * (ta2 > 1e-4 ? (1.0 - exp(-ta2)) / ta2 : 1.0);
        if (mX > 0.001 && tp >= ta && tp < tb) { geom((o + d * tp).xy); col += T * exp(-0.5 * ta2) * youngLight() * (mX / abs(d.z)); }
        T *= exp(-ta2);
      }
    }
  }
  // Bulge bzw. Körper: vor der Scheibenebene ungeschwächt, dahinter durch den Staub
  float lb = vB.w * vE.z * vE.z * 6.2832 * BT / max(0.02, 1.0 - BT);
  if (BT >= 0.999) lb = vB.w * 0.05;
  bool cr = tp > 0.0;
  float bf = cr ? bulge(o, d, 0.0, tp) : bulge(o, d, 0.0, 1e4), bk = cr ? bulge(o, d, tp, 1e4) : 0.0;
  col = col * vB.w + C_BUL * lb * (bf + bk * T);
  col = pow(1.0 - exp(-col * uExpo), vec3(0.85));
  gl_FragColor = vec4(col * vFade + ptLight(), (1.0 - T) * vFade);
}`;

export class GalaxyImpostors {
  constructor(scene, n, small) {
    this.n = n; this.count = 0;
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.arr = {};
    for (const [k, s] of [['iC', 3], ['iU', 3], ['iV', 3], ['iA', 4], ['iB', 4], ['iD', 4], ['iE', 4], ['iF', 1]]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); this.arr[k] = a; g.setAttribute(k, a);
    }
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uKpx: { value: 500 }, uGrp: { value: new THREE.Vector3(1, 1, 1) }, uVp: { value: new THREE.Vector3(1, 1, 1) }, uNear: { value: new THREE.Vector2(9000, 26000) }, uInvVP: { value: new THREE.Matrix4() }, uMaxN: { value: small ? 16 : 40 }, uExpo: { value: 1.3 } },
      vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0;
    g.instanceCount = 0; scene.add(this.mesh);
  }
  // p: { c, u, v (Vektoren × R), T, BT, bar, m, pitch, sf, seed, bright, qz, rb, hz, dust, flocc, burst, hR, ext, fade, grp }
  add(p) {
    const i = this.count++, A = this.arr, set = (k, vals) => A[k].array.set(vals, i * A[k].itemSize);
    set('iC', p.c); set('iU', p.u); set('iV', p.v);
    set('iA', [p.T, p.BT, p.bar, p.m]); set('iB', [p.pitch, p.sf, p.seed, p.bright]);
    set('iD', [p.qz, p.rb, p.hz, p.dust]); set('iE', [p.flocc, p.burst, p.hR, p.ext]); A.iF.array[i] = (p.fade ?? 1) + 2 * (p.grp || 0);
    return i;
  }
  done(from = 0) {
    // Bereiche werden gesammelt; three.js leert die Liste nach dem Hochladen selbst
    for (const k in this.arr) { const a = this.arr[k]; a.addUpdateRange(from * a.itemSize, (this.count - from) * a.itemSize); a.needsUpdate = true; }
    this.geo.instanceCount = this.count; this.dirtyF = null;
  }
  // Überblendung einzelner Galaxien (gegen die Texturmodelle); nur der geänderte Bereich wird übertragen
  setFade(i, f) {
    const a = this.arr.iF, v = Math.floor(a.array[i] * 0.5 + 0.005) * 2 + f; if (Math.abs(a.array[i] - v) < 1e-4) return;
    a.array[i] = v; const d = this.dirtyF || (this.dirtyF = [i, i]); d[0] = Math.min(d[0], i); d[1] = Math.max(d[1], i);
  }
  // vp: Zeichenfläche in Gerätepixeln und Pixelverhältnis
  update(cam, kPx, g0, g1, g2, vp) {
    const u = this.mat.uniforms; u.uKpx.value = kPx; u.uGrp.value.set(g0, g1, g2); if (vp) u.uVp.value.set(...vp);
    u.uInvVP.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    this.mesh.visible = Math.max(g0, g1, g2) > 0.005;
    if (this.dirtyF) { const a = this.arr.iF, [i0, i1] = this.dirtyF; a.addUpdateRange(i0, i1 - i0 + 1); a.needsUpdate = true; this.dirtyF = null; }
  }
}

// ---------- Strukturparameter aus Katalogangaben ----------
const D2R = Math.PI / 180;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const seedOf = k => { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619) >>> 0; return h; };
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// g: { key, c (Welt), R (kpc, Radius D25/2 bzw. Holmberg), re (kpc, Halblichtradius, nur Elliptische), T (de Vaucouleurs), bar (0/0.5/1),
//      ba (Achsenverhältnis), pa (°, oder null), grp (0 nah, 1 2MRS, 2 Haufen), u/v (Achsen × R, falls schon bekannt),
//      dw ('sph' | 'irr' | 'bcd' | null), sf (relative Sternentstehung, 1 = typisch), mb (Helligkeitsindex 0…1) }
// sun, galVec, eqOf: Lage der Sonne und Umrechnung Äquator ↔ Welt (aus cosmos.js)
export function galaxyParams(g, sun, galVec, eqOf) {
  const R0 = rng(seedOf(g.key)), seed = R0();
  let T = g.T, dw = g.dw;
  const ell = T <= -4 || dw === 'sph', s0 = !ell && T < 0.5;
  const irr = !ell && (T >= 9 || dw === 'irr' || dw === 'bcd');
  // Lage der Scheibe: Positionswinkel (gemessen oder angenommen), Neigung aus dem Achsenverhältnis (Hubble 1926)
  let gv = [g.c[0] - sun[0], g.c[1] - sun[1], g.c[2] - sun[2]]; const dist = Math.hypot(...gv); gv = mul(gv, 1 / dist);
  const [ra, dec] = eqOf(gv), e = galVec(ra + 90, 0), n = galVec(ra, dec + 90);
  const pa = (g.pa ?? R0() * 180) * D2R, ax = add(mul(n, Math.cos(pa)), e, Math.sin(pa));
  let w = add(mul(n, -Math.sin(pa)), e, Math.cos(pa)); if (R0() < 0.5) w = mul(w, -1);
  const q0 = irr || dw ? 0.35 : 0.2, ba = Math.min(1, Math.max(q0 + 0.01, g.ba ?? (0.3 + 0.7 * R0())));
  const inc = Math.acos(Math.sqrt(Math.max(0, (ba * ba - q0 * q0) / (1 - q0 * q0))));
  // Elliptische und Zwergsphäroide: Halblichtradius Re (gemessen oder ≈ 0,3 bzw. 0,4 R25); Gaußsumme mit Re = 0,16 R,
  // damit das Profil bis zum Rand des Rechtecks (2,4 R) ausläuft
  const Re = ell ? (g.re ?? (dw === 'sph' ? 0.4 : 0.3) * g.R) : 0, R = ell ? Re / 0.16 : g.R;
  let u, v;
  if (ell) { u = mul(ax, R); v = mul(gv, R); }   // Ellipsoid: große Achse am Himmel, Abplattung entlang der kleinen Himmelsachse
  else { u = mul(ax, R); v = mul(add(mul(w, Math.cos(inc)), gv, -Math.sin(inc)), R); }
  if (g.u && !ell) { u = g.u; v = g.v; }
  const late = Math.max(0, Math.min(1, (T - 1) / 7));
  const p = {
    c: g.c, u, v, T: ell ? -5 : irr ? Math.max(9, T) : T, seed,
    BT: ell ? 1 : irr ? (dw === 'bcd' ? 0.12 : 0.02) : s0 ? 0.5 - 0.06 * (T + 3) : Math.max(0.03, 0.42 - 0.055 * T),
    bar: irr ? (T <= 9.5 && R0() < 0.6 ? 0.7 : 0.25 * R0()) : s0 ? (g.bar ?? 0) * 0.6 : (g.bar ?? (R0() < 0.35 ? 1 : R0() < 0.5 ? 0.5 : 0)),
    m: ell || s0 || irr ? 0 : (R0() < 0.55 ? 2 : 2 + Math.floor(R0() * 3)),
    pitch: (9 + 22 * late + 4 * (R0() - 0.5)) * D2R,
    sf: ell ? 0 : (s0 ? 0.08 : irr ? 1.2 : 0.35 + 0.9 * late) * (g.sf ?? 1),
    bright: g.mb ?? 1,
    qz: ell ? Math.max(0.3, g.ba ?? 0.8) : irr ? 0.7 : 0.65,
    rb: ell ? 0.17 : irr ? 0.06 : s0 ? 0.09 : 0.07 - 0.004 * T,
    hz: ell ? 0.05 : irr ? 0.12 : s0 ? 0.05 : 0.04 - 0.002 * T,
    dust: ell ? 0 : irr ? 0.25 : s0 ? 0.15 : 0.6 + 0.5 * (1 - Math.abs(T - 4) / 4),
    flocc: irr ? 1 : Math.min(1, Math.max(0, 0.2 + 0.12 * T + (R0() - 0.5) * 0.5)),
    burst: dw === 'bcd' ? 1 : g.burst ?? 0,
    hR: irr ? 0.3 : 0.27,
    ext: ell ? 2.4 : 1.3, fade: 1, grp: g.grp || 0,
  };
  return p;
}
