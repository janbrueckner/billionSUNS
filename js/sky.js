// 2D-Himmelskarte (stereografische Projektion) auf Canvas.
import { altAzToVec, raDecToVec, vecToAltAz, bvColor, DIRS, D2R } from './astro.js';
import { CAT, dsoCat } from './categories.js';
import { EN } from './i18n.js';
import { trackTicks, fmtTick } from './track.js';

const DSO_DE = EN ? { gc: 'Globular cluster', oc: 'Open cluster', pn: 'Planetary nebula', snr: 'Supernova remnant',
  sfr: 'Star-forming region', rn: 'Reflection nebula', en: 'Emission nebula', s: 'Spiral galaxy', e: 'Elliptical galaxy',
  i: 'Irregular galaxy', pos: 'Star group', bn: 'Nebula' } : { gc: 'Kugelsternhaufen', oc: 'Offener Sternhaufen', pn: 'Planetarischer Nebel', snr: 'Supernova-Überrest',
  sfr: 'Sternentstehungsgebiet', rn: 'Reflexionsnebel', en: 'Emissionsnebel', s: 'Spiralgalaxie', e: 'Elliptische Galaxie',
  i: 'Irreguläre Galaxie', pos: 'Sterngruppe', bn: 'Nebel' };
export { DSO_DE };

export class SkyView {
  constructor(canvas, catalog) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.cat = catalog;
    this.view = { az: 180, alt: 35, fov: 100 };
    this.basis = null; // im AR-Modus von außen gesetzt: {f,r,u}
    this.hits = []; this.selected = null;
    this.horizon = null; // Float32Array(360) Höhenwinkel der Umgebung
    // Sternvektoren J2000 vorberechnen
    const n = catalog.stars.length;
    this.sv = new Float32Array(n * 3);
    catalog.stars.forEach((s, i) => { const v = raDecToVec(s[0], s[1]); this.sv.set(v, i * 3); });
    this.starColor = catalog.stars.map(s => bvColor(s[3]));
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.dpr = dpr; this.W = this.c.clientWidth; this.H = this.c.clientHeight;
    this.c.width = Math.round(this.W * dpr); this.c.height = Math.round(this.H * dpr);
  }
  getBasis() {
    if (this.basis) return this.basis;
    const { az, alt } = this.view;
    const f = altAzToVec(alt, az);
    const r = [Math.cos(az * D2R), -Math.sin(az * D2R), 0];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    return { f, r, u };
  }
  centerDir() { return vecToAltAz(this.getBasis().f); }
  setupProjection() {
    const b = this.getBasis();
    this.b = b;
    const minDim = Math.min(this.W, this.H);
    this.scale = (minDim / 2) / (2 * Math.tan(this.view.fov * D2R / 4));
    this.pxPerDeg = this.scale * D2R; // in der Bildmitte
    this.cx = this.W / 2; this.cy = this.H / 2;
  }
  proj(v) {
    const b = this.b;
    const z = v[0] * b.f[0] + v[1] * b.f[1] + v[2] * b.f[2];
    if (z < -0.6) return null;
    const x = v[0] * b.r[0] + v[1] * b.r[1] + v[2] * b.r[2];
    const y = v[0] * b.u[0] + v[1] * b.u[1] + v[2] * b.u[2];
    const k = 2 * this.scale / (1 + z);
    return [this.cx + x * k, this.cy - y * k, z];
  }
  onScreen(p, m = 40) { return p && p[0] > -m && p[0] < this.W + m && p[1] > -m && p[1] < this.H + m; }
  horizonAlt(az) {
    if (!this.horizon) return 0;
    const i = Math.floor(((az % 360) + 360) % 360);
    const j = (i + 1) % 360, f = az - Math.floor(az);
    return this.horizon[i] * (1 - f) + this.horizon[j] * f;
  }

  draw(frame, bodies, opt) {
    const ctx = this.ctx, dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.setupProjection();
    this.hits = []; this.labHits = []; this.lq = []; this.placed = []; this.marks = [];
    const sun = bodies.find(b => b.id === 'Sun');
    const sunAlt = sun.alt;

    // Hintergrund nach Sonnenstand
    const t = Math.max(0, Math.min(1, (sunAlt + 18) / 24)); // 0 = Nacht, 1 = Tag
    const lerp = (a, b) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
    const top = lerp([1, 5, 10], [22, 64, 96]), low = lerp([4, 14, 22], [70, 120, 150]);
    const g = ctx.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, `rgb(${top})`); g.addColorStop(1, `rgb(${low})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.W, this.H);
    let starAlpha = sunAlt > 0 ? 0.35 : sunAlt > -12 ? 0.55 + 0.45 * (-sunAlt / 12) : 1;

    // Teleskop-Ebene: echte Durchmusterungsaufnahme, lagerichtig ins Bild gedreht
    const oa = this.drawOverlay(frame, opt.scopeAlpha || 0);
    starAlpha *= 1 - 0.85 * oa;

    const zoomBoost = Math.max(1, Math.sqrt(60 / this.view.fov));
    const magLimit = Math.min(6.5, opt.magLimit + Math.log2(Math.max(1, 90 / this.view.fov)) * 0.6);

    if (opt.grid) this.drawGrid();
    if (opt.equator) this.drawEquatorial(frame);

    // Sternbildlinien
    if (opt.lines) {
      ctx.strokeStyle = 'rgba(70,214,230,.26)'; ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (const c of this.cat.cons) for (const seg of c.lines) {
        let prev = null;
        for (const [ra, de] of seg) {
          const p = this.proj(frame.eqjToEnu(raDecToVec(ra, de)));
          if (p && prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) < this.W) { ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); }
          prev = p;
        }
      }
      ctx.stroke();
    }

    // Sterne
    const st = this.cat.stars, sv = this.sv, v = [0, 0, 0];
    ctx.globalAlpha = starAlpha;
    const showStars = !opt.filter || opt.filter.star !== false;
    for (let i = 0; showStars && i < st.length; i++) {
      const s = st[i]; if (s[2] > magLimit) break; // nach Helligkeit sortiert
      v[0] = sv[i * 3]; v[1] = sv[i * 3 + 1]; v[2] = sv[i * 3 + 2];
      const e = frame.eqjToEnu(v);
      const p = this.proj(e); if (!this.onScreen(p, 4)) continue;
      const r = Math.max(0.5, (magLimit + 0.8 - s[2]) * 0.55) * zoomBoost ** 0.5;
      ctx.fillStyle = this.starColor[i];
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
      if (s[2] < 1.2) { // Glanz
        ctx.globalAlpha = starAlpha * 0.18; ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.6, 0, 6.2832); ctx.fill(); ctx.globalAlpha = starAlpha;
      }
      if (s[2] < 3) this.marks.push([p[0] - r - 1, p[1] - r - 1, p[0] + r + 1, p[1] + r + 1]);
      if (s[2] < 4.5 || s[4]) this.hits.push({ x: p[0], y: p[1], r: Math.max(r, 6), pri: 6 - s[2], obj: { kind: 'star', idx: i } });
      const labelMag = 1.6 + Math.log2(Math.max(1, 100 / this.view.fov)) * 1.2;
      if (opt.names && s[4] && s[2] < labelMag) {
        this.label(s[4], p, this.labelGap('star', i, r), '500 13px "Barlow Condensed",sans-serif', 'rgba(212,243,246,.82)', this.isSel('star', i) ? 100 : 20 - s[2], { kind: 'star', idx: i });
      }
    }
    ctx.globalAlpha = 1;

    // Deep-Sky-Objekte
    if (opt.dso) {
      ctx.lineWidth = 1; ctx.font = '500 11px "JetBrains Mono",ui-monospace,monospace';
      for (const d of this.cat.dso) {
        const cat = dsoCat(d.type); if (opt.filter && opt.filter[cat] === false) continue;
        const col = CAT[cat].color;
        if (this.view.fov > 120 && d.mag > 6) continue;
        const p = this.proj(frame.eqjToEnu(raDecToVec(d.pos[0], d.pos[1]))); if (!this.onScreen(p)) continue;
        const sz = Math.max(4, Math.min(30, (parseFloat(d.dim) || 5) / 60 * this.pxPerDeg / 2));
        ctx.strokeStyle = col; ctx.globalAlpha = 0.85; ctx.beginPath();
        if (['s', 'e', 'i'].includes(d.type)) ctx.ellipse(p[0], p[1], sz * 1.5, sz * 0.7, 0.5, 0, 6.2832);
        else if (['pn', 'snr', 'sfr', 'rn', 'en', 'bn'].includes(d.type)) ctx.rect(p[0] - sz, p[1] - sz, sz * 2, sz * 2);
        else ctx.arc(p[0], p[1], sz, 0, 6.2832);
        ctx.stroke(); ctx.globalAlpha = 1;
        if (opt.names && (this.view.fov < 90 || d.mag < 5)) this.label(d.id, p, this.labelGap('dso', d.id, sz), '500 11px "JetBrains Mono",ui-monospace,monospace', col, this.isSel('dso', d.id) ? 100 : 10 - d.mag * 0.1, { kind: 'dso', id: d.id });
        this.hits.push({ x: p[0], y: p[1], r: Math.max(sz, 10), pri: 3, obj: { kind: 'dso', id: d.id } });
        this.marks.push([p[0] - sz * 1.5, p[1] - sz, p[0] + sz * 1.5, p[1] + sz]);
      }
    }

    // Sonne, Mond, Planeten
    if (opt.planets) {
      const moonB = bodies.find(b => b.id === 'Moon');
      for (const b of bodies) {
        if (opt.filter && opt.filter[b.cat] === false) continue;
        if (b.minor && b.mag > 12 && this.view.fov > 100 && b.cat !== 'visitor') continue;
        const p = this.proj(b.v); if (!this.onScreen(p, 60)) continue;
        let r;
        const pimg = opt.planetImgs && opt.planetImgs.get(b.id);
        if (pimg) {
          ctx.drawImage(pimg.canvas, p[0] - pimg.w / 2, p[1] - pimg.h / 2, pimg.w, pimg.h); r = Math.max(8, pimg.rpx);
        } else if (b.id === 'Sun') {
          r = Math.max(9, 0.27 * this.pxPerDeg);
          const gl = ctx.createRadialGradient(p[0], p[1], r * 0.5, p[0], p[1], r * 4);
          gl.addColorStop(0, 'rgba(255,240,190,.9)'); gl.addColorStop(1, 'rgba(255,240,190,0)');
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p[0], p[1], r * 4, 0, 6.2832); ctx.fill();
          ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
        } else if (b.id === 'Moon') {
          r = Math.max(9, 0.26 * this.pxPerDeg);
          const ps = this.proj(sun.v) || p;
          this.drawMoon(p[0], p[1], r, Math.atan2(ps[1] - p[1], ps[0] - p[0]), opt.moonFraction);
        } else if (b.minor) {
          r = Math.max(2, (9 - Math.min(b.mag ?? 20, 20)) * 0.35);
          ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
          ctx.strokeStyle = b.color; ctx.lineWidth = 1.2; ctx.beginPath();
          if (b.cat === 'visitor') { ctx.moveTo(p[0] - 8, p[1] - 8); ctx.lineTo(p[0] + 8, p[1] + 8); ctx.moveTo(p[0] + 8, p[1] - 8); ctx.lineTo(p[0] - 8, p[1] + 8); }
          else ctx.arc(p[0], p[1], r + 4, 0, 6.2832);
          ctx.stroke(); r += 4;
        } else {
          r = Math.max(2.5, (4 - (b.mag ?? 3)) * 1.1) * zoomBoost ** 0.4;
          ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
        }
        this.label(b.de, p, this.labelGap('body', b.id, r), (b.minor ? '500 13px' : '600 15px') + ' "Barlow Condensed",sans-serif',
          CAT[b.cat] ? CAT[b.cat].color : '#ffb547', this.isSel('body', b.id) ? 100 : b.minor ? 30 : 40, { kind: 'body', id: b.id });
        this.hits.push({ x: p[0], y: p[1], r: Math.max(r, 14), pri: b.minor ? 8 : 10, obj: { kind: 'body', id: b.id } });
        this.marks.push([p[0] - r - 2, p[1] - r - 2, p[0] + r + 2, p[1] + r + 2]);
      }
      void moonB;
    }

    // Sternbildnamen
    if (opt.lines && opt.names) {
      for (const c of this.cat.cons) {
        if (this.view.fov > 140 && c.rank > 1) continue;
        const p = this.proj(frame.eqjToEnu(raDecToVec(c.pos[0], c.pos[1]))); if (!this.onScreen(p, 0)) continue;
        this.lq.push({ text: c.de.toUpperCase(), x: p[0], y: p[1], gap: 0, font: '500 12px "Barlow Condensed",sans-serif', color: 'rgba(70,214,230,.45)', pri: 5 - (c.rank || 1) * 0.1, mode: 'center', ls: 3 });
      }
    }
    // Himmelsrichtungen freihalten (werden mit dem Boden gezeichnet)
    if (this.placed.length === 0) { const r = this.selRect(); if (r) this.placed.push(r); }
    DIRS.forEach((d, i) => { const p = this.proj(altAzToVec(-3, i * 45)); if (this.onScreen(p, 0)) this.placed.push([p[0] - 12, p[1] - 1, p[0] + 12, p[1] + 16]); });
    this.flushLabels();

    this.drawGround(sunAlt, opt);
    this.drawReticle(opt.reticle || 0);

    if (opt.track && this.track) { this.drawTrack(frame, this.track); this.flushLabels(); }

    // Auswahl
    if (this.selected && this.selected.v) {
      const p = this.proj(this.selected.v);
      if (this.onScreen(p, 0)) {
        // Zielmarkierung: Eckklammern + Kennung
        const s = this.selSize(this.selR || 0), k = 7; ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 1.6; ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.moveTo(p[0] + sx * s, p[1] + sy * (s - k)); ctx.lineTo(p[0] + sx * s, p[1] + sy * s); ctx.lineTo(p[0] + sx * (s - k), p[1] + sy * s);
        }
        ctx.stroke();
      } else if (p || this.selected.v) this.drawPointer(this.selected.v, this.selected.label);
    }
  }

  drawTrack(frame, tr) {
    const ctx = this.ctx, col = (CAT[tr.cat] && CAT[tr.cat].color) || tr.color || '#ffcf6b';
    const P = tr.pts.map(p => ({ t: p.t, p: this.proj(frame.eqjToEnu(p.v)) }));
    const maxJump = Math.max(this.W, this.H) * 0.6;
    const seg = (past) => {
      ctx.beginPath(); let pen = false;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], inc = past ? (a.t <= tr.t0 || (i > 0 && P[i - 1].t <= tr.t0)) : (a.t >= tr.t0 || (i < P.length - 1 && P[i + 1].t >= tr.t0));
        if (!inc) { pen = false; continue; }
        if (!a.p || a.p[2] < -0.3) { pen = false; continue; }
        if (pen && Math.hypot(a.p[0] - P[i - 1].p[0], a.p[1] - P[i - 1].p[1]) > maxJump) pen = false;
        pen ? ctx.lineTo(a.p[0], a.p[1]) : ctx.moveTo(a.p[0], a.p[1]); pen = true;
      }
      ctx.stroke();
    };
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.5; ctx.setLineDash([5, 6]); seg(true);
    ctx.globalAlpha = 0.95; ctx.setLineDash([]); ctx.lineWidth = 2.2; seg(false);
    // Pfeil am Ende
    const n = P.length; const e = P[n - 1].p, d = P[n - 4] && P[n - 4].p;
    if (e && d && this.onScreen(e, 0)) {
      const ang = Math.atan2(e[1] - d[1], e[0] - d[0]);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(e[0] + 9 * Math.cos(ang), e[1] + 9 * Math.sin(ang));
      ctx.lineTo(e[0] + 7 * Math.cos(ang + 2.5), e[1] + 7 * Math.sin(ang + 2.5)); ctx.lineTo(e[0] + 7 * Math.cos(ang - 2.5), e[1] + 7 * Math.sin(ang - 2.5)); ctx.fill();
    }
    // Zeitmarken
    ctx.font = '500 11px "JetBrains Mono",ui-monospace,monospace'; ctx.textBaseline = 'middle';
    const span = tr.to - tr.from; let last = null;
    for (const t of trackTicks(tr)) {
      const i = Math.round((t - tr.from) / span * (n - 1)), q = P[i] && P[i].p;
      if (!q || !this.onScreen(q, 0)) continue;
      if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 46) continue;
      last = q;
      ctx.globalAlpha = t < tr.t0 ? 0.6 : 1; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(q[0], q[1], 3, 0, 6.2832); ctx.fill();
      this.lq.push({ text: fmtTick(t, span), x: q[0], y: q[1], gap: 3, font: '500 11px "JetBrains Mono",ui-monospace,monospace', color: col, pri: 25, mode: 'box', alpha: t < tr.t0 ? 0.6 : 1 });
    }
    ctx.restore();
  }

  drawOverlay(frame, alpha) {
    if (alpha <= 0.01) return 0;
    if (this.base) this.drawOne(frame, this.base, alpha);
    return this.overlay ? this.drawOne(frame, this.overlay, alpha) : 0;
  }
  drawOne(frame, o, alpha) {
    if (!o || !o.img) return 0;
    const c = this.proj(frame.eqjToEnu(raDecToVec(o.ra, o.dec))); if (!c) return 0;
    const n = this.proj(frame.eqjToEnu(raDecToVec(o.ra, Math.min(89.99, o.dec + o.fov * 0.05)))); if (!n) return 0;
    const ang = Math.atan2(n[0] - c[0], -(n[1] - c[1])); // Himmelsnord relativ zu Bildschirm-oben
    const size = o.fov * this.pxPerDeg;
    const ctx = this.ctx;
    ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(ang); ctx.globalAlpha = alpha;
    ctx.drawImage(o.img, -size / 2, -size / 2, size, size);
    ctx.restore();
    return alpha;
  }
  drawReticle(alpha) {
    if (alpha <= 0) return;
    const ctx = this.ctx, r = Math.min(this.W, this.H) * 0.12;
    ctx.save(); ctx.globalAlpha = Math.min(1, alpha); ctx.strokeStyle = 'rgba(70,214,230,.75)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(this.cx, this.cy, r, 0, 6.2832);
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { ctx.moveTo(this.cx + a * r * 0.75, this.cy + b * r * 0.75); ctx.lineTo(this.cx + a * r * 1.2, this.cy + b * r * 1.2); }
    ctx.stroke(); ctx.restore();
  }
  // Objekt in der Bildmitte (für den automatischen Teleskop-Modus)
  centerObject() {
    const R = Math.min(this.W, this.H) * 0.14; let best = null, bd = 1e9;
    for (const h of this.hits) {
      const d = Math.hypot(h.x - this.cx, h.y - this.cy); if (d > R) continue;
      const score = d - h.pri * 6; if (score < bd) { bd = score; best = h.obj; }
    }
    return best;
  }
  drawMoon(x, y, r, ang, k) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = '#2b2d36'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#f4f1e4';
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.fill();
    const rx = r * Math.abs(1 - 2 * k);
    ctx.fillStyle = k > 0.5 ? '#f4f1e4' : '#2b2d36';
    ctx.beginPath(); ctx.ellipse(0, 0, Math.max(0.01, rx), r, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  drawGround(sunAlt, opt) {
    const ctx = this.ctx;
    const night = sunAlt < -6;
    const hasScan = !!this.horizon;
    ctx.fillStyle = night ? (hasScan ? 'rgba(3,12,18,.93)' : 'rgba(2,9,12,.9)') : 'rgba(18,40,48,.92)';
    ctx.beginPath();
    for (let az = 0; az < 360; az += 3) {
      const h0 = this.horizonAlt(az), h1 = this.horizonAlt(az + 3);
      const layers = [[h0, h1], [-25, -25], [-55, -55], [-89, -89]];
      for (let l = 0; l < layers.length - 1; l++) {
        const a = this.proj(altAzToVec(layers[l][0], az)), b = this.proj(altAzToVec(layers[l][1], az + 3));
        const c = this.proj(altAzToVec(layers[l + 1][1], az + 3)), d = this.proj(altAzToVec(layers[l + 1][0], az));
        if (!a || !b || !c || !d) continue;
        if (Math.max(a[0], b[0], c[0], d[0]) < -50 || Math.min(a[0], b[0], c[0], d[0]) > this.W + 50) continue;
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
      }
    }
    ctx.fill();
    // Horizontlinie(n)
    const line = (fn, style, w) => {
      ctx.strokeStyle = style; ctx.lineWidth = w; ctx.beginPath(); let prev = null;
      for (let az = 0; az <= 360; az += 1) {
        const p = this.proj(altAzToVec(fn(az), az));
        if (p && prev && Math.abs(p[0] - prev[0]) < this.W / 2) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]);
        prev = p;
      }
      ctx.stroke();
    };
    if (hasScan) {
      line(az => this.horizonAlt(az), 'rgba(70,214,230,.85)', 1.4);
      line(() => 0, 'rgba(70,214,230,.25)', 1);
    } else line(() => 0, 'rgba(70,214,230,.6)', 1.1);
    // Himmelsrichtungen
    ctx.font = '500 13px "JetBrains Mono",monospace'; ctx.textAlign = 'center';
    const ui = this.uiRects ? this.uiRects() : [];
    DIRS.forEach((d, i) => {
      const p = this.proj(altAzToVec(-3, i * 45)); if (!this.onScreen(p, 0)) return;
      if (ui.some(q => p[0] > q[0] - 12 && p[0] < q[2] + 12 && p[1] + 14 > q[1] && p[1] < q[3])) return;
      ctx.fillStyle = d === 'N' ? '#ff5468' : '#46d6e6'; ctx.fillText(d, p[0], p[1] + 12);
    });
    ctx.textAlign = 'left';
    void opt;
  }

  drawGrid() {
    const ctx = this.ctx; ctx.strokeStyle = 'rgba(70,214,230,.13)'; ctx.lineWidth = 1;
    const poly = (pts) => { let prev = null; for (const v of pts) { const p = this.proj(v); if (p && prev && Math.abs(p[0] - prev[0]) < this.W / 2) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]); prev = p; } };
    ctx.beginPath();
    for (let alt = 15; alt < 90; alt += 15) { const pts = []; for (let az = 0; az <= 360; az += 2) pts.push(altAzToVec(alt, az)); poly(pts); }
    for (let az = 0; az < 360; az += 30) { const pts = []; for (let alt = 0; alt <= 90; alt += 2) pts.push(altAzToVec(alt, az)); poly(pts); }
    ctx.stroke();
  }
  drawEquatorial(frame) {
    const ctx = this.ctx; ctx.strokeStyle = 'rgba(70,214,230,.3)'; ctx.lineWidth = 1; ctx.setLineDash([2, 6]);
    ctx.beginPath(); let prev = null;
    for (let ra = 0; ra <= 360; ra += 2) {
      const p = this.proj(frame.eqjToEnu(raDecToVec(ra, 0)));
      if (p && prev && Math.abs(p[0] - prev[0]) < this.W / 2) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]); prev = p;
    }
    ctx.stroke();
    // Ekliptik (Schiefe 23.44°)
    ctx.strokeStyle = 'rgba(255,181,71,.35)'; ctx.beginPath(); prev = null;
    const eps = 23.4393 * D2R;
    for (let l = 0; l <= 360; l += 2) {
      const L = l * D2R, v = [Math.cos(L), Math.sin(L) * Math.cos(eps), Math.sin(L) * Math.sin(eps)];
      const p = this.proj(frame.eqjToEnu(v));
      if (p && prev && Math.abs(p[0] - prev[0]) < this.W / 2) ctx.lineTo(p[0], p[1]); else if (p) ctx.moveTo(p[0], p[1]); prev = p;
    }
    ctx.stroke(); ctx.setLineDash([]);
  }
  // ---------- Beschriftungen ohne Überlappung ----------
  isSel(kind, id) { const s = this.selected; return !!s && s.kind === kind && (kind === 'star' ? s.idx === id : s.id === id); }
  // obj: das beschriftete Objekt; der Name ist dann ebenso antippbar wie die Markierung
  label(text, p, gap, font, color, pri, obj) { if (text) this.lq.push({ text, x: p[0], y: p[1], gap, font, color, pri, mode: 'side', obj }); }
  selRect() {
    const s = this.selected; if (!s || !s.v) return null;
    const p = this.proj(s.v); if (!this.onScreen(p, 0)) return null;
    const z = this.selSize(this.selR || 0) + 2; return [p[0] - z, p[1] - z, p[0] + z, p[1] + z];
  }
  flushLabels() {
    const ctx = this.ctx, placed = this.placed, W = this.W, H = this.H;
    const ui = this.uiRects ? this.uiRects() : [];
    const hit = (r, list) => list.some(q => r[0] < q[2] + 2 && q[0] < r[2] + 2 && r[1] < q[3] + 1 && q[1] < r[3] + 1);
    const inside = r => r[0] >= 0 && r[2] <= W && r[1] >= 0 && r[3] <= H;
    const freeAll = r => inside(r) && !hit(r, placed) && !hit(r, ui) && !hit(r, this.marks);
    const free = r => inside(r) && !hit(r, placed) && !hit(r, ui);
    this.lq.sort((a, b) => b.pri - a.pri);
    ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    for (const L of this.lq) {
      ctx.font = L.font; if ('letterSpacing' in ctx) ctx.letterSpacing = (L.ls || 0) + 'px';
      const w = ctx.measureText(L.text).width, h = parseFloat(L.font.match(/(\d+)px/)[1]), a = h * 0.78, d = h * 0.22, g = L.gap + 4;
      const { x, y } = L; let cand;
      if (L.mode === 'center') cand = [[x - w / 2, y]];
      else if (L.mode === 'box') cand = [[x + g + 3, y + a / 2 - d / 2], [x - g - 3 - w, y + a / 2 - d / 2], [x - w / 2, y - g - 5], [x - w / 2, y + g + a + 5]];
      else cand = [[x + g, y - 4], [x + g, y + a + 2], [x - g - w, y - 4], [x - g - w, y + a + 2], [x - w / 2, y - g - 2], [x - w / 2, y + g + a + 2]];
      const pad = L.mode === 'box' ? 3 : 0;
      let pick = null;
      const rect = ([cx, cy]) => [cx - pad, cy - a - pad, cx + w + pad, cy + d + pad];
      for (const test of L.mode === 'center' ? [free] : [freeAll, free]) {
        for (const c of cand) { const r = rect(c); if (test(r)) { pick = [c[0], c[1], r]; break; } }
        if (pick) break;
      }
      if (!pick && L.pri >= 100) { const [cx, cy] = cand[0]; pick = [cx, cy, [cx - pad, cy - a - pad, cx + w + pad, cy + d + pad]]; }
      if (!pick) continue;
      placed.push(pick[2]);
      if (L.obj) this.labHits.push({ rect: pick[2], obj: L.obj });
      ctx.globalAlpha = L.alpha ?? 1;
      if (L.mode === 'box') { ctx.fillStyle = 'rgba(2,8,12,.75)'; ctx.fillRect(pick[2][0], pick[2][1], pick[2][2] - pick[2][0], pick[2][3] - pick[2][1]); }
      ctx.fillStyle = L.color; ctx.fillText(L.text, pick[0], pick[1]);
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.restore(); this.lq = [];
  }

  // Beschriftung des ausgewählten Objekts rechts neben die Zielklammern setzen
  selSize(r) { return Math.max(17, r + 6); }
  labelGap(kind, id, r) {
    if (!this.isSel(kind, id)) return r;
    this.selR = r; return this.selSize(r) + 2;
  }
  drawPointer(v, label) {
    // Pfeil am Bildrand zum ausgewählten Objekt
    const b = this.b;
    const x = v[0] * b.r[0] + v[1] * b.r[1] + v[2] * b.r[2];
    const y = v[0] * b.u[0] + v[1] * b.u[1] + v[2] * b.u[2];
    const ang = Math.atan2(-y, x);
    const R = Math.min(this.W, this.H) / 2 - 50;
    const px = this.cx + Math.cos(ang) * R, py = this.cy + Math.sin(ang) * R;
    const ctx = this.ctx;
    ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
    ctx.fillStyle = '#ffb547'; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffb547'; ctx.font = '600 14px "Barlow Condensed",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label || '', px - Math.cos(ang) * 26, py - Math.sin(ang) * 26 + 4); ctx.textAlign = 'left';
  }
  pick(x, y) {
    // zuerst die Namen: ein Tipp auf die Schrift wählt das beschriftete Objekt (4 px Rand für Finger)
    for (const L of this.labHits || []) { const r = L.rect; if (x >= r[0] - 4 && x <= r[2] + 4 && y >= r[1] - 4 && y <= r[3] + 4) return L.obj; }
    let best = null, bd = 1e9;
    for (const h of this.hits) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d > Math.max(h.r, 22)) continue;
      const score = d - h.pri * 1.5;
      if (score < bd) { bd = score; best = h.obj; }
    }
    return best;
  }
}
