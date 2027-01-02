// Sonnen: Größenvergleich der Sterne aus js/stars.js durch Zoomen. Alle Sterne liegen um denselben Mittelpunkt, im richtigen
// Größenverhältnis (1 Welteinheit = 1 Sonnenradius), kleinere vor größeren. Start ist die Sonne: Herauszoomen lässt den
// nächstgrößeren Stern hinter dem aktuellen erscheinen, der dabei schrumpft; hineinzoomen führt zu den kleineren.
// Als Kugel gezeigt wird nur der aktuelle Stern (beim Zoomen zusätzlich der nächstgrößere dahinter); der bisherige löst sich
// dabei in seinen Umriss auf. Die kleineren Sterne bleiben als verblassende Ringe stehen, die Sonne als goldener Bezugsring
// bzw., wenn sie zu klein wird, als Zielmarke. Abgeplattete Sterne haben einen elliptischen Umriss (Lage der Achse wie im Modell).
// Ringe, Leitlinien und Fokusrahmen zeichnet ein Shader im selben Bild wie die Sterne (kein Versatz beim Zoomen); die Namen
// stehen in einer festen Spalte rechts des Sterns, Leitlinien führen waagerecht vom jeweiligen Ring dorthin.
import * as THREE from 'three';
import { STARS, StarModel, starColor, RSUN_KM, AU_KM } from './stars.js';
export { STAR_NOTES } from './stars.js';

const FOV = 24, D2R = Math.PI / 180, TAN = Math.tan(FOV * D2R / 2);
export const ORDER = STARS.slice().sort((a, b) => a.R - b.R);
const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

// Hintergrund: ferne Sterne (gestaltet), fest am Himmel, ohne Bezug zum Größenvergleich
function backdrop() {
  const N = 2600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) {
    // ein schwaches Band dichterer Sterne, schräg durchs Bild
    let x = rnd() * 2 - 1, y = rnd() * 2 - 1; if (i < N * 0.45) { const t = rnd() * 2 - 1; x = t; y = t * -0.42 + (rnd() + rnd() + rnd() - 1.5) * 0.16; }
    const v = new THREE.Vector3(x * 1.7, y, -1.6).normalize().multiplyScalar(100); pos.set([v.x, v.y, v.z], i * 3);
    const T = 3000 + Math.pow(rnd(), 1.6) * 17000, c = starColor(T, 1.15), m = Math.pow(rnd(), 5);
    const b = 0.12 + 0.88 * m; col.set([c[0] * b, c[1] * b, c[2] * b], i * 3); sz[i] = 0.9 + 1.8 * m;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  const mat = new THREE.ShaderMaterial({ uniforms: { uDpr: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 color; attribute float size; uniform float uDpr; varying vec3 vC; void main() { vC = color; gl_PointSize = size * uDpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vC; void main() { vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(vC * (1.0 - r) * (1.0 - r), 1.0); }' });
  return new THREE.Points(g, mat);
}

// HUD: Ringe (Ellipsen mit nachgezogenem Anteil und hellem Kopf), Linien und Punkte in Gerätepixeln, in einem Zeichenaufruf.
// Jede Form ist ein schmales Vieleck nur um ihre Linie (Ring: Band aus Vierecken), der Shader rechnet also nur dort.
// Farben: 0 Türkis, 1 Gold (Sonne), 2 Bernstein (Fokus). Dunkler Saum unter den Linien für Lesbarkeit auf hellen Scheiben.
const MAXQ = 1400, RSEG = 72;
class Hud {
  constructor() {
    const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAXQ * 8); this.p0 = new Float32Array(MAXQ * 16); this.p1 = new Float32Array(MAXQ * 16); this.ty = new Float32Array(MAXQ * 4);
    const idx = new Uint16Array(MAXQ * 6); for (let q = 0; q < MAXQ; q++) idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);   // Bildschirmkoordinaten, nie verworfen
    for (const [n, arr, k] of [['position', this.pos, 2], ['aP0', this.p0, 4], ['aP1', this.p1, 4], ['aT', this.ty, 1]]) { const at = new THREE.BufferAttribute(arr, k); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); }
    this.uni = { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aP0; attribute vec4 aP1; attribute float aT; uniform vec2 uRes; varying vec4 vP0; varying vec4 vP1; varying float vT;
        void main() { vP0 = aP0; vP1 = aP1; vT = aT; gl_Position = vec4(position.xy / uRes * 2.0 - 1.0, 0.0, 1.0); }`,
      fragmentShader: `precision highp float; uniform float uDpr; varying vec4 vP0; varying vec4 vP1; varying float vT;
        vec3 pal(float i) { return i < 0.5 ? vec3(0.275, 0.839, 0.902) : i < 1.5 ? vec3(1.0, 0.89, 0.64) : vec3(1.0, 0.71, 0.28); }
        void main() {
          vec2 p = gl_FragCoord.xy; float px = uDpr; vec3 col; float a, sh;
          if (vT < 0.5) {
            vec2 q = p - vP0.xy, ab = vP0.zw; vec4 A = vP1;
            float k0 = length(q / ab), k1 = length(q / (ab * ab)), d = abs(k0 * (k0 - 1.0) / max(k1, 1e-6));   // Abstand zur Ellipse
            float fr = fract(atan(q.x / ab.x, q.y / ab.y) / 6.2831853 + 1.0), per = 6.2831853 * sqrt(0.5 * dot(ab, ab)) / px;   // oben beginnend, im Uhrzeigersinn
            // nachgezogener Anteil: weiches Ende am Start (wird mit dem Fortschritt kürzer), Kopf über die Naht bei 12 Uhr hinweg
            float dh = A.x - fr; dh -= floor(dh + 0.5);
            float m = A.x >= 1.0 ? 1.0 : clamp((A.x - fr) * per + 0.5, 0.0, 1.0) * clamp(fr / max(0.15 * (1.0 - A.x), 1e-4), 0.0, 1.0), w = A.w * px;
            float line = clamp(0.5 * w + 0.5 - d, 0.0, 1.0) * m, glow = exp(-d / (1.7 * px)) * 0.4 * m;
            float head = A.x < 1.0 ? exp(-pow(dh * per / 6.0, 2.0)) * exp(-d / (2.5 * px)) * 1.6 * clamp(A.x * 12.0, 0.0, 1.0) * clamp((1.0 - A.x) * 12.0, 0.0, 1.0) : 0.0;
            col = pal(A.z) * (line + glow + head) * A.y; a = line * A.y * 0.9; sh = clamp(0.5 * w + 1.1 * px - d, 0.0, 1.0) * m * A.y;
          } else if (vT < 1.5) {
            vec2 pa = p - vP0.xy, ba = vP0.zw - vP0.xy; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0), d = length(pa - ba * h);
            float line = clamp(0.5 * px + 0.5 - d, 0.0, 1.0); col = pal(vP1.y) * (line + exp(-d / (2.0 * px)) * 0.18) * vP1.x; a = line * vP1.x * 0.85; sh = clamp(1.6 * px - d, 0.0, 1.0) * vP1.x;
          } else {
            float d = length(p - vP0.xy) - vP0.z * px, f = clamp(0.5 - d, 0.0, 1.0);
            col = pal(vP1.y) * (f + exp(-max(d, 0.0) / (2.0 * px)) * 0.35) * vP1.x; a = f * vP1.x; sh = 0.0;
          }
          gl_FragColor = vec4(col, max(a, sh * 0.35));
        }` });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.n = 0;
  }
  begin(w, h, dpr) { this.n = 0; this.uni.uRes.value.set(w, h); this.uni.uDpr.value = dpr; }
  quad(pts, t, P0, P1) {
    if (this.n >= MAXQ) return; const q = this.n++;
    this.pos.set(pts, q * 8); for (let v = 0; v < 4; v++) { this.p0.set(P0, (q * 4 + v) * 4); this.p1.set(P1, (q * 4 + v) * 4); this.ty[q * 4 + v] = t; }
  }
  // Ring: Band ±m um die Ellipse, Ecken leicht nach außen, damit die Sehnen die Kurve einschließen
  ring(cx, cy, rx, ry, P1, m) {
    const P0 = [cx, cy, rx, ry], n = Math.max(12, Math.min(RSEG, Math.round(Math.max(rx, ry) / 3))), c = 1 / Math.cos(Math.PI / n);
    for (let k = 0; k < n; k++) {
      const a0 = k / n * 2 * Math.PI, a1 = (k + 1) / n * 2 * Math.PI, s0 = Math.sin(a0), c0 = Math.cos(a0), s1 = Math.sin(a1), c1 = Math.cos(a1);
      const ix = Math.max(0, rx - m), iy = Math.max(0, ry - m), ox = (rx + m) * c, oy = (ry + m) * c;
      this.quad([cx + ix * s0, cy + iy * c0, cx + ox * s0, cy + oy * c0, cx + ox * s1, cy + oy * c1, cx + ix * s1, cy + iy * c1], 0, P0, P1);
    }
  }
  seg(x0, y0, x1, y1, P1, m) {
    let dx = x1 - x0, dy = y1 - y0; const l = Math.hypot(dx, dy) || 1; dx = dx / l * m; dy = dy / l * m;
    this.quad([x0 - dx + dy, y0 - dy - dx, x1 + dx + dy, y1 + dy - dx, x1 + dx - dy, y1 + dy + dx, x0 - dx - dy, y0 - dy + dx], 1, [x0, y0, x1, y1], P1);
  }
  dot(x, y, r, P1, m) { const e = r + m; this.quad([x - e, y - e, x + e, y - e, x + e, y + e, x - e, y + e], 2, [x, y, r, 0], P1); }
  end() { const g = this.geo; for (const n of ['position', 'aP0', 'aP1', 'aT']) { const at = g.attributes[n]; at.needsUpdate = true; at.clearUpdateRanges && at.clearUpdateRanges(); at.addUpdateRange && at.addUpdateRange(0, this.n * 4 * at.itemSize); } g.setDrawRange(0, this.n * 6); }
}

export class SunsView {
  constructor(host, labelsEl, ui = {}) {
    this.host = host; this.labelsEl = labelsEl; this.ui = ui; this.onFocus = null; this.onTour = null;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(2, devicePixelRatio || 1); r.setPixelRatio(this.dpr); r.setClearColor(0x02060b, 1); r.autoClear = false;
    host.appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(FOV, 1, 1e-4, 1e7);
    this.bgScene = new THREE.Scene(); this.bgCam = new THREE.PerspectiveCamera(FOV * 1.6, 1, 1, 1000); this.bg = backdrop(); this.bgScene.add(this.bg);
    this.hudScene = new THREE.Scene(); this.hud = new Hud(); this.hudScene.add(this.hud.mesh);
    this.stars = ORDER.map((s, i) => {
      const inc = (s.inc ?? 90) * D2R, axis = new THREE.Vector3(0, Math.sin(inc), Math.cos(inc));   // Drehachse im Bild nach oben, gegen die Sichtlinie geneigt
      const m = new StarModel(s, s.R, { axis, mkSize: 0, mkPx: [1.6, 1.6], spin: 0.03 });
      m.mesh.renderOrder = 100 - i;   // größere zuerst: kleinere liegen davor
      this.scene.add(m.mesh);
      const el = document.createElement('div'); el.className = 'sunLab' + (s.id === 'sun' ? ' ref' : ''); el.hidden = true;
      el.innerHTML = `<b></b><span></span>`; labelsEl.appendChild(el); el.onclick = () => this.go(i);
      // sichtbare Abplattung: Polradius q · R, um inc gegen die Sichtlinie geneigt
      const q = s.q || 1, proj = Math.sqrt(q * q * Math.sin(inc) ** 2 + Math.cos(inc) ** 2);
      return { s, i, m, el, proj, sx: 0, sy: 0, pr: 0, ry: 0, op: 0, ro: 0, prog: 1, ly: null, lo: 0 };
    });
    // Zoomweg: je Schritt der Logarithmus des Radienverhältnisses, mindestens 0,3 (fast gleich große Sterne)
    this.u = [0]; for (let i = 1; i < ORDER.length; i++) this.u.push(this.u[i - 1] + Math.max(0.3, Math.log(ORDER[i].R / ORDER[i - 1].R)));
    this.sunIdx = ORDER.findIndex(s => s.id === 'sun');
    this.pos = this.u[this.sunIdx]; this.goal = this.pos; this.anim = null; this.tour = null; this.idle = 0; this.touching = false; this.fi = -1;
    this.running = false; this.nf = 0; this.x0 = 0; this.last = 0; this.ft = []; this.w = 0; this.h = 0;
    this.bindInput();
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); }
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }
  setLabels(fn) { for (const t of this.stars) { const [n, v] = fn(t.s); t.el.firstChild.textContent = n; t.el.lastChild.textContent = v; t.w = 0; } }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h; this.renderer.setSize(w, h, false); const c = this.renderer.domElement; c.style.width = '100%'; c.style.height = '100%';
    this.camera.aspect = this.bgCam.aspect = w / h; this.camera.updateProjectionMatrix(); this.bgCam.updateProjectionMatrix();
    this.layout();
  }
  // Aufteilung rechts der Symbolleiste (die Darstellung läuft unter ihr weiter). Quer/breit: Stern links, Namensspalte rechts
  // daneben. Hochkant schmal: Stern oben mittig, Namen darunter als Treppe, kleinster oben; je eine senkrechte Fall-Linie vom Ring.
  layout() {
    const w = this.w, h = this.h, x0 = this.x0 = this.dockX(), uw = w - x0, top = this.ui.top || 56;
    if (uw < 600 && h > uw * 1.2) {
      const rowH = 32, listH = 5 * rowH + 42, bottom = 96, avail = h - top - bottom;
      const rF = Math.max(40, Math.min(0.4 * uw, (avail - listH - 44) / 2)), used = 2 * rF + 44 + listH, y0 = top + Math.max(6, (avail - used) / 2);
      const cx = x0 + uw / 2, cy = y0 + rF + 14;
      this.L = { mode: 'below', rF, cx, cy, colX: cx, cw: w - cx - 14, listY: cy + rF + 34, rowH, max: 6 };
    } else {
      const narrow = uw < 600, cw = narrow ? 126 : 200, btn = narrow && h > uw ? 0 : 64, gap = narrow ? 20 : 40;
      const rF = Math.max(30, Math.min(0.28 * Math.min(uw, h), (uw - btn - cw - gap - 20) / 2.15)), total = 2 * rF + gap + cw, left = x0 + Math.max(10, (uw - btn - total) / 2);
      this.L = { mode: 'col', rF, cx: left + rF, cy: h * 0.48, colX: left + 2 * rF + gap, cw, rowH: 34, max: 7 };
    }
    this.labelsEl.style.setProperty('--cw', this.L.cw + 'px');
  }
  // rechter Rand der Symbolleiste über der Bühne (0, wenn keine da ist)
  dockX() {
    const d = document.getElementById('dock'); if (!d || !d.offsetWidth) return 0;
    const r = d.getBoundingClientRect(), hr = this.host.getBoundingClientRect(); return r.right > hr.left && r.left < hr.left + 120 ? Math.max(0, r.right - hr.left + 4) : 0;
  }
  // Kamera für Stern i: Scheibe mit Radius rF; dazwischen logarithmisch (gleichmäßiges Zoomen)
  rpx() { return this.L.rF; }
  at(p) {
    const n = this.u.length - 1; p = Math.max(0, Math.min(this.u[n], p));
    let i = 0; while (i < n - 1 && p > this.u[i + 1]) i++;
    const f = Math.min(1, (p - this.u[i]) / (this.u[i + 1] - this.u[i])), a = ORDER[i].R, b = ORDER[i + 1].R;
    return { i, f, R: Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * f) };
  }
  idx() { let b = 0; for (let i = 1; i < this.u.length; i++) if (Math.abs(this.u[i] - this.pos) < Math.abs(this.u[b] - this.pos)) b = i; return b; }
  // zu Stern i fliegen (Dauer nach Länge des Wegs)
  go(i, opt = {}) {
    i = Math.max(0, Math.min(this.u.length - 1, i));
    if (!opt.tour) this.stopTour();
    const d = Math.abs(this.u[i] - this.pos);
    if (opt.instant || d < 1e-4) { this.pos = this.goal = this.u[i]; this.anim = null; return; }
    this.anim = { from: this.pos, to: this.u[i], t: 0, dur: opt.dur || Math.min(4.5, 0.7 + 0.42 * d) }; this.goal = this.u[i];
  }
  goId(id) { const i = this.stars.findIndex(t => t.s.id === id); if (i >= 0) this.go(i); }
  step(d) { this.go(this.idx() + d); }
  // Rundflug: von Stern zu Stern bis zum größten, am Ende zurück zur Sonne
  toggleTour() { if (this.tour) return this.stopTour(); let i = this.idx(); if (i >= this.u.length - 1) { this.go(this.sunIdx); i = this.sunIdx; this.tour = { hold: -1.2 }; } else this.tour = { hold: 0.6 }; this.anim && (this.anim.tour = true); this.onTour && this.onTour(true); }
  stopTour() { if (!this.tour) return; this.tour = null; this.onTour && this.onTour(false); }
  bindInput() {
    const el = this.renderer.domElement, P = new Map(); let pinch = 0, moved = 0, t0 = 0, x0 = 0, y0 = 0;
    const nudge = du => { this.stopTour(); this.anim = null; this.goal = Math.max(-0.35, Math.min(this.u[this.u.length - 1] + 0.35, this.goal + du)); this.idle = 0; };
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); this.touching = true;
      if (P.size === 1) { moved = 0; t0 = performance.now(); x0 = e.clientX; y0 = e.clientY; }
      if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    el.addEventListener('pointermove', e => {
      const q = P.get(e.pointerId); if (!q) return;
      const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; moved = Math.max(moved, Math.hypot(e.clientX - x0, e.clientY - y0));
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0 && d > 0) nudge(-Math.log(d / pinch) * 1.15); pinch = d; moved = 99; }
      else if (P.size === 1 && moved > 6) nudge((-dx - dy) * 3 / Math.min(this.w, this.h));   // nach links oder oben wischen: größer
    });
    const up = e => {
      if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size < 2) pinch = 0;
      if (!P.size) { this.touching = false; if (moved < 6 && performance.now() - t0 < 400) this.tap(e.clientX, e.clientY); }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); const k = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 1 : 0.0022; nudge(e.deltaY * k * (e.ctrlKey ? 4 : 1)); }, { passive: false });
    this.onKey = e => {
      if (!this.running || e.target.closest && e.target.closest('input,textarea,select')) return;
      const k = e.key; if (k === 'ArrowRight' || k === 'ArrowUp' || k === '-' || k === 'PageDown') { this.step(1); e.preventDefault(); }
      else if (k === 'ArrowLeft' || k === 'ArrowDown' || k === '+' || k === 'PageUp') { this.step(-1); e.preventDefault(); }
      else if (k === 'Home') this.go(this.sunIdx); else if (k === ' ') { this.toggleTour(); e.preventDefault(); }
    };
    window.addEventListener('keydown', this.onKey);
  }
  // Antippen: der vorderste sichtbare Stern unter dem Finger (kleine mit etwas Spielraum)
  tap(cx, cy) {
    const r = this.renderer.domElement.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; let best = null;
    for (const t of this.stars) { if (t.op < 0.3) continue; const d = Math.hypot(t.sx - x, t.sy - y); if (d < Math.max(t.pr, 16) && (!best || t.pr < best.pr)) best = t; }
    if (best && best.i !== this.idx()) this.go(best.i);
  }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); const loop = () => { if (!this.running) return; try { this.frame(); } catch (e) { if (!this.err) { this.err = true; console.error(e); } } requestAnimationFrame(loop); }; loop(); }
  stop() { this.running = false; this.stopTour(); }
  frame() {
    this.resize(); if (!this.w) return;
    if (++this.nf % 60 === 0 && Math.abs(this.dockX() - this.x0) > 1) this.layout();
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    // Bildrate: bei schwacher Grafik die Auflösung senken
    this.ft.push(dt); if (this.ft.length > 50) { const avg = this.ft.reduce((a, b) => a + b) / this.ft.length; this.ft = []; if (avg > 0.03 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.25); this.renderer.setPixelRatio(this.dpr); this.w = 0; this.resize(); } }
    if (this.tour && !this.anim) {
      this.tour.hold += dt; const i = this.idx();
      if (this.tour.hold > 2.2) { if (i >= this.u.length - 1) this.stopTour(); else { this.go(i + 1, { tour: true, dur: Math.min(3.6, 1.4 + 0.5 * (this.u[i + 1] - this.u[i])) }); this.tour.hold = 0; } }
    }
    if (this.anim) { const A = this.anim; A.t += dt / A.dur; this.pos = A.from + (A.to - A.from) * ease(Math.min(1, A.t)); if (A.t >= 1) { this.pos = this.goal = A.to; this.anim = null; } }
    else {
      this.pos += (this.goal - this.pos) * (1 - Math.exp(-dt * 9));
      this.idle += dt;
      // Einrasten: nach kurzer Pause zum nächsten Stern
      if (!this.touching && !this.tour && this.idle > 0.35) { const i = this.idx(); if (Math.abs(this.u[i] - this.pos) > 1e-4) this.go(i, { dur: 0.55 + 0.6 * Math.abs(this.u[i] - this.pos) }); }
    }
    const Z = this.at(this.pos), H = Z.R * this.h / this.rpx(), cam = this.camera, dist = H / (2 * TAN), kpx = this.h / H, Lo = this.L;
    cam.position.set((this.w / 2 - Lo.cx) / kpx, (Lo.cy - this.h / 2) / kpx, dist); cam.near = dist * 1e-3; cam.far = dist * 1e3; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const fi = this.idx(); if (fi !== this.fi) { this.fi = fi; this.lockT = now; this.onFocus && this.onFocus(this.stars[fi].s, fi); }
    // Kugeln: der Stern i und der nächstgrößere (blendet beim Herauszoomen ein, sobald die Kamera außerhalb von ihm ist).
    // Der Stern i löst sich dabei in seinen Umriss auf, der im Uhrzeigersinn nachgezogen wird; die kleineren verblassen
    // über dreieinhalb Stufen, die Sonne bleibt.
    const { i, f } = Z, St = this.stars, L = i + f, cl = x => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const D = cam.position.length(), Dn = D / ORDER[i + 1].R, opN = sm(0.05, 0.55, f) * cl((Dn - 1.3) / 0.7), opI = 1 - sm(0.35, 0.85, f), trace = sm(0.3, 0.8, f);
    const tS = now / 1000 % 10000, dpr = this.dpr, pxA = 2 * TAN / (this.h * dpr), mk = [1.6 * dpr, 1.6 * dpr], fpx = this.h / 2 / TAN;
    let lastR = 1e9;
    for (let k = St.length - 1; k >= 0; k--) {
      const t = St[k], mo = k === i + 1 ? opN : k === i ? opI : 0;
      let ro = 0, pr = 1;
      if (k === i) { ro = trace > 0.001 ? 1 : 0; pr = trace; } else if (k < i) ro = cl(1 - (L - 1 - k) / 3.5);
      if (t.s.id === 'sun' && k < L) ro = 1;
      // Bildradius wie die Kugel in der Perspektive (Umriss deckt den Rand genau)
      t.sx = Lo.cx; t.sy = Lo.cy; t.pr = fpx * t.s.R / Math.sqrt(Math.max(1e-9, D * D - t.s.R * t.s.R)); t.ry = t.pr * t.proj;
      t.m.mesh.visible = mo > 0.004;
      if (t.m.mesh.visible) { t.m.uni.uOp.value = mo; t.m.uni.uGlow.value = k === i ? 1 - 0.6 * opN : 1; t.m.update(cam, tS, pxA, mk); }
      // Ringe: nicht kleiner als 4 Bildpunkte (Sonne dann als Zielmarke), nicht dichter als 5 Bildpunkte am nächstgrößeren Ring
      const tiny = t.pr < 4, on = ro > 0.02 && (t.s.id === 'sun' || (!tiny && lastR - t.pr > 5));
      if (on && !tiny) lastR = t.pr;
      t.ro = on ? ro * (k === i ? 1 : 0.55 + 0.45 * ro) : 0; t.prog = pr; t.tiny = tiny;
      t.op = Math.max(mo, on ? ro * pr : 0);
    }
    this.bg.material.uniforms.uDpr.value = dpr;
    this.overlay(fi, dt, now);
    const r = this.renderer; r.clear(); r.render(this.bgScene, this.bgCam); r.render(this.scene, cam); r.render(this.hudScene, this.bgCam);
  }
  // Namensspalte rechts: Einträge nach Größe, oben der größte; Leitlinie waagerecht vom Ring (sonst mit Knick).
  // Die Spalte bleibt beim Zoomen stehen, nur wechselnde Einträge gleiten an ihren Platz. Dazu Fokusrahmen und Maßstab.
  overlay(fi, dt, now) {
    const H = this.h, Lo = this.L, dpr = this.dpr, hd = this.hud, X = x => x * dpr, Y = y => (H - y) * dpr;
    hd.begin(this.w * dpr, H * dpr, dpr);
    const seg = (x0, y0, x1, y1, a, c) => { if (a >= 0.01) hd.seg(X(x0), Y(y0), X(x1), Y(y1), [a, c, 0, 0], 8 * dpr); };
    const dot = (x, y, r, a, c) => { if (a >= 0.01) hd.dot(X(x), Y(y), r * dpr, [a, c, 0, 0], 6 * dpr); };
    const col = t => t.i === fi ? 2 : t.s.id === 'sun' ? 1 : 0;
    // Ringe
    for (let k = this.stars.length - 1; k >= 0; k--) {
      const t = this.stars[k]; if (t.ro < 0.02) continue;
      const rx = t.tiny ? 4.5 : t.pr, ry = t.tiny ? 4.5 : t.ry;
      hd.ring(X(t.sx), Y(t.sy), rx * dpr, ry * dpr, [t.prog >= 0.999 ? 1 : t.prog, t.ro, col(t), t.tiny ? 1.4 : 1.15], 12 * dpr);
    }
    // Einträge: sichtbare Sterne, größte zuerst; höchstens Lo.max (Fokus und Sonne immer)
    const below = Lo.mode === 'below', ord = below ? (a, b) => a.s.R - b.s.R : (a, b) => b.s.R - a.s.R;
    let ent = this.stars.filter(t => t.op > 0.12).sort((a, b) => b.s.R - a.s.R);
    if (ent.length > Lo.max) { const keep = ent.filter(t => t.i === fi || t.s.id === 'sun'); ent = ent.filter(t => !keep.includes(t)).slice(0, Lo.max - keep.length).concat(keep); }
    ent.sort(ord);
    // Treppe (hochkant): Fall-Linie je Eintrag, je größer der Ring, desto weiter links (10 px Abstand, innerhalb des Rings)
    if (below) { let x = Lo.cx + 6; for (const t of ent) { const rx = t.tiny ? 4.5 : t.pr; x = Math.max(Lo.cx - 0.8 * rx, x - 10); t.dx = x; } }
    const hs = ent.map(t => t.i === fi ? Lo.rowH + 10 : Lo.rowH), B = hs.reduce((a, b) => a + b, 0);
    let y = Lo.mode === 'below' ? Lo.listY : Math.max(8 + (this.ui.top || 56), Math.min(H - B - 46, Lo.cy - B / 2));
    const slot = hs.map(h => { const c = y + h / 2; y += h; return c; }), k = 1 - Math.exp(-dt * 9);
    for (const t of this.stars) {
      const j = ent.indexOf(t), el = t.el;
      if (j < 0) { t.lo = Math.max(0, t.lo - dt * 5); if (t.lo <= 0) { if (!el.hidden) el.hidden = true; t.ly = null; } else el.style.opacity = t.lo.toFixed(2); continue; }
      const ty = slot[j];
      const tx = below ? t.dx : Lo.colX; t.lx = t.ly == null ? tx : t.lx + (tx - t.lx) * k;
      t.ly = t.ly == null ? ty : t.ly + (ty - t.ly) * k; t.lo = Math.min(1, t.lo + dt * 5);
      if (el.hidden) { el.hidden = false; }
      const a = Math.min(1, t.op * 1.3) * t.lo, foc = t.i === fi;
      el.classList.toggle('focus', foc);
      el.style.transform = `translate(${(t.lx + (below ? 3 : 6)).toFixed(2)}px,${t.ly.toFixed(2)}px) translateY(-50%)`; el.style.maxWidth = below ? Math.max(90, this.w - t.lx - 12).toFixed(0) + 'px' : ''; el.style.opacity = a.toFixed(3);
      const rx = t.tiny ? 4.5 : t.pr, ry = t.tiny ? 4.5 : t.ry, dy = (t.ly - t.sy) / ry, c = col(t), la = a * (foc ? 0.9 : 0.6);
      if (below) {
        // senkrecht vom unteren Rand des eigenen Rings zum Namen; größere Ringe weiter links, so kreuzt keine Linie einen Namen
        const u = (t.lx - t.sx) / rx, ay = t.sy + ry * Math.sqrt(Math.max(0, 1 - u * u));
        seg(t.lx, ay, t.lx, t.ly - 6, la, c); dot(t.lx, ay, 2, a, c); dot(t.lx, t.ly - 6, 1.3, la, c); continue;
      } else if (Math.abs(dy) <= 0.9) { const ax = t.sx + rx * Math.sqrt(1 - dy * dy); seg(ax, t.ly, Lo.colX, t.ly, la, c); dot(ax, t.ly, 2, a, c); }
      else { const e = Math.sign(dy) * 0.9, ax = t.sx + rx * Math.sqrt(1 - e * e), ay = t.sy + e * ry, bx = Math.max(ax + 8, Lo.colX - 26); seg(ax, ay, bx, t.ly, la, c); seg(bx, t.ly, Lo.colX, t.ly, la, c); dot(ax, ay, 2, a, c); }
      dot(Lo.colX, t.ly, 1.3, la, c);
    }
    // Fokusrahmen: vier Winkel in Bernstein, fahren beim Wechsel von außen heran
    const F = this.stars[fi], lk = Math.min(1, (now - (this.lockT || 0)) / 700), off = 16 * Math.pow(1 - lk, 3), m = Math.max(F.pr * 1.07 + 10, 14) + off, L = Math.min(18, m * 0.35), fa = 0.85 * Math.min(1, 0.3 + lk);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = F.sx + sx * m, yy = F.sy + sy * m; seg(x, yy, x - sx * L, yy, fa, 2); seg(x, yy, x, yy - sy * L, fa, 2); }
    hd.end();
    const S = this.ui.scale;
    if (S) {
      // runde Länge (km bis 100 Mio. km, darüber AE) mit 60–150 Bildpunkten
      const pxKm = this.rpx() / this.at(this.pos).R / RSUN_KM; let best = null;
      for (let e = 2; e <= 12; e++) for (const m of [1, 2, 5]) { const km = m * 10 ** e; if (km > 1.5e8) break; const px = km * pxKm; if (px >= 60 && px <= 150) best = best || { km, px }; }
      for (let e = 0; e <= 3 && !best; e++) for (const m of [1, 2, 5]) { const au = m * 10 ** e, px = au * AU_KM * pxKm; if (px >= 60 && px <= 150 && !best) best = { km: au * AU_KM, px, au }; }
      if (best && (best.km !== this.scKm)) { this.scKm = best.km; this.ui.scaleText && this.ui.scaleText(best); }
      if (best) S.style.setProperty('--w', best.px.toFixed(1) + 'px');
    }
  }
}
