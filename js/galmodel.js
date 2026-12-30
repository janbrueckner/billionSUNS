// billionSUNS – Punktmodelle einzelner Galaxien für den Livestream.
// Form nach dem Hubble-Typ im Katalog (Local Volume Database), Größe nach dem Katalog-Durchmesser.
// Lage der Arme, Neigung und Zahl der Arme sind NICHT gemessen – deshalb im Bild als „Modell“ ausgewiesen.
import * as THREE from 'three';

const D2R = Math.PI / 180;
export function seedOf(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Hubble-Typ zerlegen: { cls: 'sp'|'len'|'ell'|'irr'|'dsph'|'disc'|'dwarf', bar, stage, flat }
export function parseType(t, m) {
  const s = (t || '').replace(/^\(R\)/, '');
  if (!s) return { cls: (m || 0) >= 9.3 ? 'disc' : 'dwarf', known: false };
  if (/^(dSph|dE)/.test(s)) return { cls: 'dsph', known: true };
  let x = /^c?E(\d)?/.exec(s); if (x) return { cls: 'ell', flat: x[1] ? +x[1] / 10 : 0.1, known: true };
  if (/^cD/.test(s)) return { cls: 'ell', flat: 0.2, known: true };
  if (/^S(A|B|AB)?(\([a-z]+\))?0/.test(s)) return { cls: 'len', known: true };
  if (/^I/.test(s)) return { cls: 'irr', known: true };
  x = /^S(AB|A|B)?(?:\([a-z]+\))?(ab|bc|cd|dm|a|b|c|d|m)?/.exec(s);
  if (x) return { cls: 'sp', bar: x[1] === 'B' ? 1 : x[1] === 'AB' ? 0.55 : 0, stage: x[2] || 'b', known: true };
  return { cls: 'disc', known: false };
}
const PITCH = { a: 9, ab: 11, b: 14, bc: 16, c: 19, cd: 22, d: 25, dm: 27, m: 29 };
const BULGE = { a: .3, ab: .25, b: .2, bc: .16, c: .11, cd: .07, d: .05, dm: .04, m: .04 };
const OLD = [1, .87, .7], YOUNG = [.6, .77, 1], HII = [1, .55, .58], CORE = [1, .83, .58], PALE = [.78, .86, .95];

function material() {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 }, uDpr: { value: 1 }, uOpacity: { value: 0 } },
    vertexShader: `attribute float asize; attribute vec3 acol; uniform float uScale, uDpr; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        float px = asize * uScale * uDpr / max(-mv.z, 1e-9), p = max(px, 1.3 * uDpr); vA = min(1.0, px * px / (p * p)); gl_PointSize = min(p, 60.0 * uDpr); vC = acol; }`,
    fragmentShader: `uniform float uOpacity; varying vec3 vC; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0; if (r2 > 1.0) discard; float a = 1.0 - r2; gl_FragColor = vec4(vC, a * a * vA * uOpacity); }`,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

// Punkte in Einheiten des Radius (R = 1), Scheibe in der xy-Ebene
export function shape(type, seed, N = 70000) {
  const R = rng(seed), pos = [], size = [], col = [];
  const g = () => { let u = 0; while (u === 0) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R()); };
  const put = (x, y, z, s, c, b) => { pos.push(x, y, z); size.push(s); col.push(c[0] * b, c[1] * b, c[2] * b); };
  const expR = h => { let r; do { r = -h * Math.log(R() * R() || 1e-9); } while (r > 1.08); return r; };
  const bulge = (n, s, fz, c = CORE, b = .2) => { for (let i = 0; i < n; i++) { const r = s * Math.pow(R(), 1.7) * 2.2, ct = 2 * R() - 1, st = Math.sqrt(1 - ct * ct), p = 2 * Math.PI * R(); put(r * st * Math.cos(p), r * st * Math.sin(p), r * ct * fz, .012, c, b * (.5 + .5 * R())); } };
  const disc = (n, h, z, c, b) => { for (let i = 0; i < n; i++) { const r = expR(h), p = 2 * Math.PI * R(); put(r * Math.cos(p), r * Math.sin(p), g() * z, .013, c, b * (.4 + .6 * R())); } };
  const haze = (n, h, c, b) => { for (let i = 0; i < n; i++) { const r = expR(h) * .9, p = 2 * Math.PI * R(); put(r * Math.cos(p), r * Math.sin(p), 0, .16 + .12 * R(), c, b * (1 - .5 * r)); } };
  if (type.cls === 'sp') {
    const st = type.stage, bf = BULGE[st], pitch = Math.tan((PITCH[st] + (R() - .5) * 3) * D2R), hand = R() < .5 ? 1 : -1;
    const nArm = /^(a|ab|b|bc)$/.test(st) ? 2 : R() < .5 ? 2 : 4, r0 = type.bar ? .27 : .12, w = { a: .8, ab: .85, b: .9, bc: 1, c: 1.1, cd: 1.25, d: 1.5, dm: 1.9, m: 2.3 }[st];
    bulge(N * bf, .1 + bf * .34, .62);
    disc(N * .3, .27, .014, OLD, .2); disc(N * .1, .36, .01, YOUNG, .22); haze(500, .24, OLD, .016);
    if (type.bar) for (let i = 0; i < N * .08 * (.4 + type.bar); i++) { const u = (2 * R() - 1) * r0 * 1.08; put(u, g() * .028, g() * .018, .015, OLD, .4 * (.5 + .5 * R())); }
    const nA = N * (.62 - bf), wob = [R() * 6, R() * 6, R() * 6, R() * 6];
    for (let i = 0; i < nA; i++) {
      const k = i % nArm, r = r0 + (1 - r0) * Math.pow(R(), 1.15), minor = nArm === 4 && k % 2 ? .55 : 1;
      if (R() > minor) continue;
      const th = hand * Math.log(r / r0) / pitch + k * 2 * Math.PI / nArm, d = (.016 + .03 * r) * w * (R() < .35 ? 2.6 : 1), lump = .62 + .38 * Math.sin(r * 38 + wob[k]) * Math.sin(r * 17 + 2 * wob[k]), x = r * Math.cos(th) + g() * d, y = r * Math.sin(th) + g() * d, h = R();
      put(x, y, g() * .012, h < .03 ? .022 : .011, h < .03 ? HII : h < .75 ? YOUNG : OLD, (h < .03 ? .6 : .4) * lump * (.4 + .6 * R()) * (1 - .4 * r) * Math.min(1, .45 + r * 1.6));
    }
  } else if (type.cls === 'len') { bulge(N * .35, .2, .7); disc(N * .6, .26, .03, OLD, .26); haze(600, .24, OLD, .018); }
  else if (type.cls === 'ell') {
    const q = 1 - (type.flat || 0);
    for (let i = 0; i < N; i++) { const r = Math.min(1.2, .045 * (Math.pow(1 - R() * .985, -.75) - .9)), ct = 2 * R() - 1, st = Math.sqrt(1 - ct * ct), p = 2 * Math.PI * R(); put(r * st * Math.cos(p), r * st * Math.sin(p), r * ct * q, .014, OLD, .24 * (.4 + .6 * R())); }
  } else if (type.cls === 'dsph') {
    for (let i = 0; i < N * .22; i++) put(g() * .36, g() * .3, g() * .26, .013, OLD, .5 * (.4 + .6 * R()));
  } else if (type.cls === 'disc') { bulge(N * .2, .13, .65); disc(N * .75, .27, .018, PALE, .26); haze(500, .25, PALE, .016); }
  else {   // irregulär: Klumpen in einer flachen Wolke; Zwerg ohne Typ: glatte, neutrale Wolke
    const n = type.cls === 'irr' ? 16 : 9, cl = Array.from({ length: n }, () => ({ x: g() * .32, y: g() * .22, z: g() * .06, s: .04 + .09 * R(), hot: R() }));
    for (let i = 0; i < N * .45; i++) put(g() * .36, g() * .24, g() * .09, .013, PALE, (type.known ? .13 : .2) * (.4 + .6 * R()));
    for (let i = 0; i < (type.known ? N * .3 : 0); i++) { const c = cl[Math.floor(R() * n)], h = R(); put(c.x + g() * c.s, c.y + g() * c.s, c.z + g() * c.s * .5, h < .05 ? .026 : .013, h < .05 && c.hot > .5 ? HII : YOUNG, .26 * (.4 + .6 * R())); }
  }
  return { pos, size, col };
}

// Modell als THREE.Points; up = Normale der Bezugsebene
export function buildGalaxy(o, up) {
  const type = parseType(o.gal.t, o.gal.m), seed = seedOf(o.id), s = shape(type, seed), rad = o.r;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(s.pos, x => x * rad), 3));
  geo.setAttribute('asize', new THREE.BufferAttribute(Float32Array.from(s.size, x => x * rad), 1));
  geo.setAttribute('acol', new THREE.BufferAttribute(Float32Array.from(s.col), 3));
  const mat = material(), p = new THREE.Points(geo, mat), R = rng(seed ^ 0x5bd1e995);
  p.frustumCulled = false; p.position.set(...o.pos);
  const n = up.clone(), a = new THREE.Vector3(1, 0, 0).cross(n).normalize(), b = n.clone().cross(a), az = R() * 2 * Math.PI, tilt = (6 + 16 * R()) * D2R;
  const nn = n.multiplyScalar(Math.cos(tilt)).addScaledVector(a, Math.sin(tilt) * Math.cos(az)).addScaledVector(b, Math.sin(tilt) * Math.sin(az));
  p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nn.normalize());
  return { points: p, mat, type, dispose() { geo.dispose(); mat.dispose(); } };
}
