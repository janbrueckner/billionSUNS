// Sonnen: Größenvergleich der Sterne aus js/stars.js durch Zoomen. Alle Sterne liegen um denselben Mittelpunkt, im richtigen
// Größenverhältnis (1 Welteinheit = 1 Sonnenradius), kleinere vor größeren. Start ist die Sonne: Herauszoomen lässt den
// nächstgrößeren Stern hinter dem aktuellen erscheinen, der dabei schrumpft; hineinzoomen führt zu den kleineren.
// Als Kugel gezeigt wird nur der aktuelle Stern (beim Zoomen zusätzlich der nächstgrößere dahinter); der bisherige löst sich
// dabei in seinen Umriss auf. Die kleineren Sterne bleiben als verblassende Ringe stehen, die Sonne als goldener Bezugsring
// bzw., wenn sie zu klein wird, als Zielmarke. Abgeplattete Sterne haben einen elliptischen Umriss (Lage der Achse wie im Modell).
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

export class SunsView {
  constructor(host, labelsEl, ui = {}) {
    this.host = host; this.labelsEl = labelsEl; this.ui = ui; this.onFocus = null; this.onTour = null;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(2, devicePixelRatio || 1); r.setPixelRatio(this.dpr); r.setClearColor(0x02060b, 1); r.autoClear = false;
    host.appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(FOV, 1, 1e-4, 1e7);
    this.bgScene = new THREE.Scene(); this.bgCam = new THREE.PerspectiveCamera(FOV * 1.6, 1, 1, 1000); this.bg = backdrop(); this.bgScene.add(this.bg);
    const NS = 'http://www.w3.org/2000/svg'; this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('class', 'sunRings'); labelsEl.prepend(this.svg);
    this.stars = ORDER.map((s, i) => {
      const inc = (s.inc ?? 90) * D2R, axis = new THREE.Vector3(0, Math.sin(inc), Math.cos(inc));   // Drehachse im Bild nach oben, gegen die Sichtlinie geneigt
      const m = new StarModel(s, s.R, { axis, mkSize: 0, mkPx: [1.6, 1.6], spin: 0.03 });
      m.mesh.renderOrder = 100 - i;   // größere zuerst: kleinere liegen davor
      this.scene.add(m.mesh);
      const el = document.createElement('div'); el.className = 'sunLab'; el.hidden = true;
      el.innerHTML = `<b></b><span></span>`; labelsEl.appendChild(el);
      const ring = document.createElementNS(NS, 'path'); ring.setAttribute('class', 'sunRing' + (s.id === 'sun' ? ' sun' : '')); ring.setAttribute('pathLength', '100'); ring.style.display = 'none'; this.svg.appendChild(ring);
      // sichtbare Abplattung: Polradius q · R, um inc gegen die Sichtlinie geneigt
      const q = s.q || 1, proj = Math.sqrt(q * q * Math.sin(inc) ** 2 + Math.cos(inc) ** 2);
      return { s, i, m, el, ring, proj, w: 0, sx: 0, sy: 0, pr: 0, op: 0 };
    });
    // Zoomweg: je Schritt der Logarithmus des Radienverhältnisses, mindestens 0,3 (fast gleich große Sterne)
    this.u = [0]; for (let i = 1; i < ORDER.length; i++) this.u.push(this.u[i - 1] + Math.max(0.3, Math.log(ORDER[i].R / ORDER[i - 1].R)));
    this.sunIdx = ORDER.findIndex(s => s.id === 'sun');
    this.pos = this.u[this.sunIdx]; this.goal = this.pos; this.anim = null; this.tour = null; this.idle = 0; this.touching = false; this.fi = -1;
    this.running = false; this.last = 0; this.ft = []; this.w = 0; this.h = 0;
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
  }
  // Kamera für Stern i: Scheibe mit 28 % der kürzeren Bildseite als Radius; dazwischen logarithmisch (gleichmäßiges Zoomen)
  rpx() { return 0.28 * Math.min(this.w, this.h); }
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
    const Z = this.at(this.pos), H = Z.R * this.h / this.rpx(), cam = this.camera, dist = H / (2 * TAN);
    cam.position.set(0, -0.05 * H, dist); cam.near = dist * 1e-3; cam.far = dist * 1e3; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const fi = this.idx(); if (fi !== this.fi) { this.fi = fi; this.onFocus && this.onFocus(this.stars[fi].s, fi); }
    // Kugeln: der Stern i und der nächstgrößere (blendet beim Herauszoomen ein, sobald die Kamera außerhalb von ihm ist).
    // Der Stern i löst sich dabei in seinen Umriss auf, der im Uhrzeigersinn nachgezogen wird; die kleineren verblassen
    // über dreieinhalb Stufen, die Sonne bleibt.
    const { i, f } = Z, St = this.stars, L = i + f, cl = x => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const Dn = dist / ORDER[i + 1].R, opN = sm(0.05, 0.55, f) * cl((Dn - 1.3) / 0.7), opI = 1 - sm(0.35, 0.85, f), trace = sm(0.3, 0.8, f);
    const tS = now / 1000 % 10000, dpr = this.dpr, pxA = 2 * TAN / (this.h * dpr), mk = [1.6 * dpr, 1.6 * dpr], kpx = this.h / H, W = this.w, Hh = this.h, cy = Hh / 2 + cam.position.y * kpx;
    let lastR = 1e9;
    for (let k = St.length - 1; k >= 0; k--) {
      const t = St[k], mo = k === i + 1 ? opN : k === i ? opI : 0;
      let ro = 0, pr = 1;
      if (k === i) { ro = trace > 0.001 ? 1 : 0; pr = trace; } else if (k < i) ro = cl(1 - (L - 1 - k) / 3.5);
      if (t.s.id === 'sun' && k < L) ro = 1;
      t.sx = W / 2; t.sy = cy; t.pr = t.s.R * kpx; t.ry = t.pr * t.proj;
      t.m.mesh.visible = mo > 0.004;
      if (t.m.mesh.visible) { t.m.uni.uOp.value = mo; t.m.uni.uGlow.value = k === i ? 1 - 0.6 * opN : 1; t.m.update(cam, tS, pxA, mk); }
      // Ringe: nicht kleiner als 4 Bildpunkte (Sonne dann als Zielmarke), nicht dichter als 5 Bildpunkte am nächstgrößeren Ring
      const sun = t.s.id === 'sun', tiny = t.pr < 4;
      let on = ro > 0.02 && (sun || (!tiny && lastR - t.pr > 5));
      if (on) {
        const rx = tiny ? 4.5 : t.pr, ry = tiny ? 4.5 : t.ry, x = t.sx.toFixed(1), y0 = (cy - ry).toFixed(1), y1 = (cy + ry).toFixed(1), a = `${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 1`;
        t.ring.setAttribute('d', `M${x} ${y0}A${a} ${x} ${y1}A${a} ${x} ${y0}`); t.ring.style.strokeDasharray = `${(pr * 100).toFixed(2)} 100`; t.ring.style.opacity = (ro * (k === i ? 1 : 0.55 + 0.45 * ro)).toFixed(3);
        t.ring.classList.toggle('mark', tiny); if (!tiny) lastR = t.pr;
      }
      if ((t.ring.style.display !== 'none') !== on) t.ring.style.display = on ? '' : 'none';
      t.op = Math.max(mo, on ? ro * pr : 0);
    }
    const bgu = this.bg.material.uniforms.uDpr; bgu.value = dpr;
    const r = this.renderer; r.clear(); r.render(this.bgScene, this.bgCam); r.render(this.scene, cam);
    this.overlay(fi);
  }
  // Beschriftung (wichtigste zuerst, ohne Überlappung), Fokusrahmen und Maßstab
  overlay(fi) {
    const W = this.w, H = this.h, placed = [], order = this.stars.filter(t => t.op > 0.15).sort((a, b) => (b.i === fi) - (a.i === fi) || (b.s.id === 'sun') - (a.s.id === 'sun') || b.pr - a.pr);
    for (const t of this.stars) {
      const el = t.el; let ok = order.includes(t);
      if (ok) {
        if (!t.w) { el.hidden = false; t.w = el.offsetWidth || 80; t.hh = el.offsetHeight || 28; }
        // Fokus darunter; Ringe innen unter ihrer oberen Linie, kleine Ringe und Zielmarken darunter
        const x = t.sx - t.w / 2, y = t.i === fi ? t.sy + Math.max(t.ry, 3) + 8 : t.ry > 40 ? t.sy - t.ry + 6 : t.sy + Math.max(t.ry, 4.5) + 5, rc = [x - 4, y - 2, x + t.w + 4, y + t.hh + 2];
        ok = y < H - 8 && y > 0;
        if (ok) { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; el.style.opacity = Math.min(1, t.op * 1.4).toFixed(2); el.classList.toggle('focus', t.i === fi); el.classList.toggle('ref', t.s.id === 'sun' && t.i !== fi); t.rc = rc; }
      }
      if (el.hidden === ok) el.hidden = !ok;
    }
    // überlappende Namen: wichtigere (Fokus, dann größere) behalten
    for (const t of order) { if (t.el.hidden) continue; if (placed.some(q => t.rc[0] < q[2] && t.rc[2] > q[0] && t.rc[1] < q[3] && t.rc[3] > q[1])) t.el.hidden = true; else placed.push(t.rc); }
    const F = this.ui.frame, f = this.stars[fi];
    if (F) { const m = Math.max(f.pr * 1.06 + 8, 12); F.style.transform = `translate(${(f.sx - m).toFixed(1)}px,${(f.sy - m).toFixed(1)}px)`; F.style.width = F.style.height = (2 * m).toFixed(1) + 'px'; }
    const S = this.ui.scale;
    if (S) {
      // runde Länge (km bis 100 Mio. km, darüber AE) mit 60–150 Bildpunkten
      const pxKm = this.h / (this.at(this.pos).R * this.h / this.rpx()) / RSUN_KM; let best = null;
      for (let e = 2; e <= 12; e++) for (const m of [1, 2, 5]) { const km = m * 10 ** e; if (km > 1.5e8) break; const px = km * pxKm; if (px >= 60 && px <= 150) best = best || { km, px }; }
      for (let e = 0; e <= 3 && !best; e++) for (const m of [1, 2, 5]) { const au = m * 10 ** e, px = au * AU_KM * pxKm; if (px >= 60 && px <= 150 && !best) best = { km: au * AU_KM, px, au }; }
      if (best && (best.km !== this.scKm)) { this.scKm = best.km; this.ui.scaleText && this.ui.scaleText(best); }
      if (best) S.style.setProperty('--w', best.px.toFixed(1) + 'px');
    }
  }
}
