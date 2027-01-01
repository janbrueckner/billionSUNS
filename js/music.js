// billionSUNS – ruhige Hintergrundmusik
// Fünfzehn eigene Stücke: „Drift“ (tools/music/drift.py), „Erde“ (erde6.py, cello.py), zwölf weitere mit gleichnamigen Dateien in tools/music (gemischt mit misch.py)
// und „Pulsar“, rein elektronisch (pulsar.py, elektro.py). Alle offline gerendert und als MP3 gestreamt, nicht vorab geladen.
// Darunter läuft, solange der Ton an ist, immer leise ein tiefes Schiffsbrummen (live mit Web Audio erzeugt);
// zwischen den Stücken liegen Ruhephasen, in denen nur das Brummen zu hören ist.

import { tl, EN } from './i18n.js';
// Englische Titel für die englische Fassung der App
const TITLE_EN = { drift: 'Drift', erde: 'Earth', lichtminuten: 'Light Minutes', station: 'Distant Station', orbit: 'Slow Orbit', heliopause: 'Heliopause', welt: 'Small World', europa: 'Dawn on Europa',
  erdlicht: 'Earthshine', sternwarte: 'Observatory', zwerg: 'White Dwarf', leuchtfeuer: 'Beacon', pulsar: 'Pulsar', horizont: 'Event Horizon', resonanz: 'Resonance' };
export const PIECES = [
  { id: 'drift', title: 'Drift', dur: 1201 },
  { id: 'erde', title: 'Erde', dur: 267 },
  { id: 'station', title: 'Ferne Station', dur: 508 },
  { id: 'heliopause', title: 'Heliopause', dur: 551 },
  { id: 'europa', title: 'Dämmerung auf Europa', dur: 523 },
  { id: 'erdlicht', title: 'Erdlicht', dur: 422 },
  { id: 'zwerg', title: 'Weißer Zwerg', dur: 447 },
  { id: 'lichtminuten', title: 'Lichtminuten', dur: 518 },
  { id: 'orbit', title: 'Langsamer Orbit', dur: 586 },
  { id: 'welt', title: 'Kleine Welt', dur: 374 },
  { id: 'sternwarte', title: 'Sternwarte', dur: 524 },
  { id: 'leuchtfeuer', title: 'Leuchtfeuer', dur: 440 },
  { id: 'pulsar', title: 'Pulsar', dur: 475 },
  { id: 'horizont', title: 'Ereignishorizont', dur: 550 },
  { id: 'resonanz', title: 'Resonanz', dur: 457 },
].map(p => ({ ...p, title: (EN && TITLE_EN[p.id]) || p.title, src: `music/${p.id}.mp3` }));

// ---------- Schiffsbrummen ----------
function brownNoise(c, sec) {
  const sr = c.sampleRate, n = Math.floor(sr * sec), F = Math.floor(sr * .5), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), tail = new Float32Array(F); let last = 0;
    for (let i = 0; i < n + F; i++) {
      last = (last + .02 * (Math.random() * 2 - 1)) / 1.02;
      if (i < n) d[i] = last * 3.5; else tail[i - n] = last * 3.5;
    }
    for (let i = 0; i < F; i++) { const w = i / F; d[i] = d[i] * w + tail[i] * (1 - w); }   // nahtlose Schleife
  }
  return b;
}
function nodes(c) {
  return {
    gain(v) { const g = c.createGain(); g.gain.value = v; return g; },
    filt(type, f, q, gain) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (gain) b.gain.value = gain; return b; },
    osc(type, f) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, 0); return o; },
  };
}
// Tiefes, gleichmäßiges Rumpeln mit leisem Maschinenton; etwas Anteil um 150–400 Hz, damit es auch aus kleinen Lautsprechern hörbar ist.
export class Hum {
  constructor(c, dest) {
    const n = nodes(c), brown = brownNoise(c, 8);
    this.c = c; this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(dest);
    const src = c.createBufferSource(); src.buffer = brown; src.loop = true;
    const body = n.gain(1);
    src.connect(n.filt('highpass', 28, .7)).connect(n.filt('lowpass', 260, .6)).connect(n.filt('lowpass', 520, .5))
      .connect(n.filt('peaking', 90, 1, 5)).connect(body).connect(this.out);
    const lfo = n.osc('sine', .09), lg = n.gain(.14); lfo.connect(lg).connect(body.gain);
    const air = c.createBufferSource(); air.buffer = brown; air.loop = true;
    air.connect(n.filt('bandpass', 420, .7)).connect(n.gain(.05)).connect(this.out);
    const drift = n.osc('sine', .03), dg = n.gain(.25); drift.connect(dg);
    const os = [lfo, drift];
    for (const [fq, a] of [[54, .03], [108, .016], [162, .007], [216, .004]]) { const o = n.osc('sine', fq); dg.connect(o.frequency); o.connect(n.gain(a)).connect(this.out); os.push(o); }
    src.start(); air.start(0, 3.7); for (const o of os) o.start();
  }
  level(x, tau) { const now = this.c.currentTime, g = this.out.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(x, now, tau || .05); }
}

export function masterChain(c) {
  const g = c.createGain(), comp = c.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = .02; comp.release.value = .4;
  g.connect(comp).connect(c.destination);
  return g;
}
// Pegel: Musikdateien auf −18 LUFS angeglichen; das Brummen läuft gleichbleibend leise, gut 12 dB unter der Musik
export const HUM = .08, MASTER = 1.3, MUSIC = .9;

// ---------- Ablaufsteuerung ----------
// on = Ton an (Brummen läuft immer leise mit), pieces = Musikstücke an.
// Modi für die Stücke: 'mix' = mit Ruhephasen, 'music' = ohne Ruhephasen
export class Music {
  constructor({ onState } = {}) { this.onState = onState || (() => {}); this.vol = .7; this.mode = 'mix'; this.pieces = true; this.on = false; this.phase = null; this.bag = []; this.lastId = null; this.fails = 0; this.humOn = true; this.hist = []; }
  static get supported() { return !!(window.AudioContext || window.webkitAudioContext); }
  init() {
    if (this.c) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    const c = this.c = new AC({ latencyHint: 'playback' });
    this.master = masterChain(c); this.master.gain.value = 0;
    this.hum = new Hum(c, this.master);
    // Ein einziges Audio-Element für alle Stücke: einmal per Tipp gestartet, darf es später ohne Tipp weiterspielen (iOS).
    // Lautstärke über Web Audio, weil iOS die Lautstärke von Audio-Elementen nicht setzen lässt.
    const el = this.el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', '');
    this.mg = c.createGain(); this.mg.gain.value = 0;
    c.createMediaElementSource(el).connect(this.mg).connect(this.master);
    const cur = () => this.on && this.phase && this.phase.kind === 'piece' && el.src.endsWith(this.phase.piece.src);
    el.addEventListener('ended', () => { if (cur()) { this.fails = 0; this.pieceDone(); } });
    el.addEventListener('playing', () => { if (cur()) this.fails = 0; });
    el.addEventListener('error', () => { if (cur()) { this.fails++; this.pieceDone(); } });
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('pause', () => this.stop());
        navigator.mediaSession.setActionHandler('play', () => this.start());
        navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
      } catch (e) { /* nicht unterstützt */ }
    }
    // iOS unterbricht Audio beim Wechsel in den Hintergrund – beim Zurückkehren fortsetzen
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !this.on) return;
      if (this.c.state !== 'running') this.c.resume().catch(() => {});
      if (this.phase && this.phase.kind === 'piece' && el.paused && !el.ended) el.play().catch(() => {});
    });
  }
  start() {
    this.init();
    // iOS: als Medienwiedergabe abspielen, damit der Stummschalter die Musik nicht unterdrückt (Safari ab iOS 17)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* älteres iOS */ }
    this.c.resume().catch(() => {});
    this.on = true;
    this.ramp(this.master.gain, this.vol * MASTER, .5);
    this.hum.level(this.humOn ? HUM : 0, 1.2);
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 500);
    if (!this.phase) this.pieces ? this.startPiece() : this.startHum();
    else { if (this.phase.kind === 'piece') this.el.play().catch(() => {}); this.emit(); }
  }
  stop() {
    if (!this.on) return;
    this.on = false; clearInterval(this.timer);
    this.ramp(this.master.gain, 0, .35);
    setTimeout(() => {
      if (this.on) return;
      this.el.pause(); this.mg.gain.value = 0; this.hum.level(0); this.phase = null;
      this.c.suspend().catch(() => {});
      try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* älteres iOS */ }
    }, 1800);
    this.emit();
  }
  toggle() { this.on ? this.stop() : this.start(); return this.on; }
  setVolume(v) { this.vol = v; if (this.on) this.ramp(this.master.gain, v * MASTER, .15); }
  setMode(m) {
    this.mode = m;
    if (this.on && this.phase && m === 'music' && this.phase.kind === 'rest') { this.phase = { kind: 'gap', end: this.c.currentTime + 3 }; this.emit(); }
  }
  // Musikstücke an/aus; das Brummen bleibt davon unberührt
  setPieces(on) {
    this.pieces = on;
    if (!this.on || !this.phase) return this.emit();
    if (on) { if (this.phase.kind === 'hum') this.startPiece(); else this.emit(); }
    else { if (this.phase.kind === 'piece') this.fadeOutPiece(1.2); this.startHum(); }
  }
  // Schiffsbrummen (Hintergrundrauschen) an/aus; die Musikstücke bleiben davon unberührt
  setHum(on) { this.humOn = on; if (this.on) this.hum.level(on ? HUM : 0, .4); this.emit(); }
  // Zurück: läuft ein Stück länger als 8 s, von vorn; sonst das vorige Stück (das aktuelle folgt danach wieder)
  prev() {
    this.pieces = true;
    const ph = this.phase, cur = ph && ph.kind === 'piece' ? ph.piece : null;
    if (this.on && cur && this.el.currentTime > 8) { this.el.currentTime = 0; return this.emit(); }
    if (cur && this.hist[this.hist.length - 1] === cur.id) this.hist.pop();
    const id = this.hist.pop(), p = PIECES.find(x => x.id === id);
    if (!p) { if (this.on && cur) { this.el.currentTime = 0; return this.emit(); } return this.next(); }
    if (cur) this.bag = [cur, ...this.bag.filter(x => x.id !== cur.id)];
    this.want = p;
    if (!this.on) { this.phase = null; return this.start(); }
    this.startPiece(cur ? .25 : 0);
  }
  next() { this.pieces = true; if (!this.on) return this.start(); this.startPiece(.25); }
  // Bestimmtes Stück sofort spielen (Stückliste in den Einstellungen)
  play(id) {
    const p = PIECES.find(x => x.id === id); if (!p) return;
    this.pieces = true; this.want = p;
    if (!this.on) { this.phase = null; return this.start(); }
    this.startPiece(this.phase && this.phase.kind === 'piece' ? .25 : 0);
  }
  ramp(p, x, tau) { const now = this.c.currentTime; p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.setTargetAtTime(x, now, tau); }
  fadeOutPiece(tau) {
    this.ramp(this.mg.gain, 0, tau);
    const src = this.el.src;
    setTimeout(() => { if (this.el.src === src && !(this.phase && this.phase.kind === 'piece')) this.el.pause(); }, tau * 5000);
  }
  pick() {
    if (this.want) { const p = this.want; this.want = null; this.bag = this.bag.filter(x => x.id !== p.id); this.lastId = p.id; this.remember(p); return p; }
    if (!this.bag.length) {
      const a = PIECES.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      if (a[0].id === this.lastId) a.push(a.shift());
      this.bag = a;
    }
    const p = this.bag.shift(); this.lastId = p.id; this.remember(p); return p;
  }
  remember(p) { this.hist.push(p.id); if (this.hist.length > 40) this.hist.shift(); }
  startPiece(fade = 0) {
    const p = this.pick(), el = this.el;
    // Rückfall, falls „ended“ ausbleibt (z. B. abgebrochene Verbindung)
    const ph = this.phase = { kind: 'piece', piece: p, end: this.c.currentTime + p.dur + 60 };
    const go = () => {
      if (!this.on || this.phase !== ph) return;
      el.src = p.src;
      this.mg.gain.cancelScheduledValues(this.c.currentTime); this.mg.gain.setValueAtTime(MUSIC, this.c.currentTime);
      el.play().catch(() => {});
    };
    if (fade && !el.paused) { this.ramp(this.mg.gain, 0, fade); setTimeout(go, fade * 4000); } else go();
    if ('mediaSession' in navigator && window.MediaMetadata) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: p.title, artist: 'billionSUNS' }); } catch (e) { /* egal */ }
    }
    this.emit();
  }
  pieceDone() {
    // Ohne Verbindung lassen sich die Stücke nicht laden – dann bleibt es beim Brummen
    if (this.mode === 'mix' || this.fails >= 2) this.startRest();
    else { this.phase = { kind: 'gap', end: this.c.currentTime + 5 }; this.emit(); }
  }
  startRest() { this.phase = { kind: 'rest', end: this.c.currentTime + 50 + Math.random() * 60 }; this.emit(); }
  startHum() { this.phase = { kind: 'hum', end: Infinity }; this.emit(); }
  tick() {
    if (!this.on || !this.phase) return;
    if (this.c.currentTime > this.phase.end) {
      if (this.phase.kind === 'piece') { this.el.pause(); this.pieceDone(); }
      else this.startPiece();
    }
  }
  state() {
    const k = this.phase ? this.phase.kind : null;
    return { on: this.on, pieces: this.pieces, hum: this.humOn, kind: k, id: k === 'piece' ? this.phase.piece.id : null, title: k === 'piece' ? this.phase.piece.title : k === 'rest' || k === 'hum' ? tl('Schiffsbrummen', 'Ship’s hum') : '' };
  }
  emit() { this.onState(this.state()); }
}
