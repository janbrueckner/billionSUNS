// billionSUNS – ruhige Hintergrundmusik
// Eigene Kompositionen, live im Gerät mit Web Audio erzeugt (keine Audiodateien, kein Download).
// Klangbild: weite Weltraum-Flächen mit Bordun und wortloser Stimme sowie sparsames, stark verhalltes Klavier.
// Zwischen den Stücken liegen Ruhephasen mit tiefem, gleichmäßigem Schiffsbrummen (gefiltertes braunes Rauschen).

const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midi(s) {
  const m = /^([a-g])(#|b)?(\d)$/.exec(s);
  if (!m) throw new Error('Unbekannte Note: ' + s);
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

// Notation: "e5:1.5 d5:.5 r:1 c4+e4:2 | …" – Tonhöhe:Dauer in Schlägen[:Lautstärke], r = Pause, | = Taktstrich
export function parse(str) {
  const notes = [], bars = [];
  let t = 0, bar = 0;
  for (const tok of str.trim().split(/\s+/)) {
    if (tok === '|') { bars.push(bar); bar = 0; continue; }
    const [p, d, v] = tok.split(':');
    const dur = +d;
    if (!(dur > 0)) throw new Error('Dauer fehlt: ' + tok);
    if (p !== 'r') notes.push({ t, n: p.split('+').map(midi), d: dur, v: v ? +v : 1 });
    t += dur; bar += dur;
  }
  bars.push(bar);
  return { notes, len: t, bars };
}

// ---------- Partitur-Bausteine ----------
class Score {
  constructor() { this.ev = []; this.mels = []; }
  n(i, t, notes, d, v) { for (const s of [].concat(notes)) this.ev.push({ i, t, n: midi(s), d, v }); }
  chord(i, t, str, d, v) { this.n(i, t, str.split(' '), d, v); }
  mel(i, t, str, v, tr = 0) {
    const p = parse(str); this.mels.push(str);
    for (const x of p.notes) for (const n of x.n) this.ev.push({ i, t: t + x.t, n: n + tr, d: x.d, v: v * x.v });
    return p.len;
  }
  // gebrochener Akkord: Muster [[Schlag, Ton-Index, Dauer, Gewicht], …]
  arp(i, t, str, pat, v) { const ns = str.split(' ').map(midi); for (const [b, k, d, w = 1] of pat) this.ev.push({ i, t: t + b, n: ns[k], d, v: v * w }); }
  roll(i, t, str, gap, d, v) { str.split(' ').forEach((s, k) => this.ev.push({ i, t: t + k * gap, n: midi(s), d: d - k * gap, v })); }
}

// ---------- Die Stücke ----------
// Taktlängen (beat) dienen nur der Prüfung der Melodien.
const P1_LH = ['c3 g3 d4 e4', 'b2 g3 d4 a4', 'a2 e3 c4 g4', 'e2 b2 g3 d4', 'f2 c3 a3 e4', 'e2 c3 g3 d4', 'd3 a3 c4 f4', 'g2 d3 c4 b3'];
const P1_B = 'r:1 e5:1 g5:1 b5:1 | a5:2 g5:1 d5:1 | e5:3 c5:1 | d5:2 b4:2 | r:1 a4:1 c5:1 e5:1 | g5:2 e5:1 d5:1 | f5:1.5 e5:.5 d5:1 c5:1 | d5:4';
const P1_C = 'g5:2 e5:1 c6:1 | b5:3 g5:1 | a5:2 e5:2 | g5:4 | a5:1 c6:1 a5:1 g5:1 | e5:4 | f5:2 a5:1 g5:1 | d5:2 b4:2';
const P1_B2 = P1_B.replace(/d5:4$/, 'b4:2 d5:2');

const P2_PAD = ['d3 a3 d4 a4', 'eb3 bb3 g4', 'c3 g3 eb4', 'd3 a3 f#4'];
const P2_A = 'r:2 a4:3 bb4:1 a4:2 | g4:4 bb4:2 g4:2 | eb4:4 d4:2 c4:2 | d4:6 r:2';
const P2_B = 'd5:3 eb5:1 d5:2 c5:2 | bb4:4 g4:2 bb4:2 | c5:3 bb4:1 g4:2 eb4:2 | f#4:4 d4:4';

const P3_PAD = ['e3 b3 d#4 g#4', 'e3 a#3 c#4 f#4', 'c#3 g#3 b3 e4', 'a2 e3 g#3 c#4'];
const P3_BELL = ['e5 g#5 b5 d#6', 'f#5 a#5 c#6 e6', 'c#5 e5 g#5 b5', 'a4 c#5 e5 g#5'];
const P3_SP = [[0, 0, 3, 1], [1.5, 2, 3, .7], [3, 3, 3, .8], [4.5, 1, 3, .7], [6, 2, 3, .6]];
const P3_EI = [[0, 0, 2, 1], [1, 1, 2, .7], [1.5, 2, 2, .8], [2.5, 3, 2, .7], [3, 2, 2, .6], [4, 1, 2, .8], [5, 2, 2, .7], [5.5, 3, 2, .8], [6.5, 2, 2, .6], [7, 1, 2, .6]];
const P3_M1 = 'b4:3 d#5:1 e5:2 f#5:2 | g#5:4 f#5:2 e5:2 | e5:3 c#5:1 b4:4 | c#5:2 b4:2 g#4:4';
const P3_M2 = 'd#5:2 e5:1 f#5:1 b5:4 | a#5:3 g#5:1 f#5:4 | g#5:2 e5:2 c#5:2 e5:2 | b4:8';

const P4_PAD = [['c3 g3 d4 eb4', 8], ['ab2 eb3 g3 c4', 8], ['f2 c3 ab3 g4', 8], ['g2 d3 c4', 4], ['g2 d3 b3', 4]];
const P4_BASS = ['c2', 'ab1', 'f1', 'g1'];
const P4_A = 'g4:6 ab4:2 | g4:4 eb4:4 | f4:6 g4:1 ab4:1 | g4:8';
const P4_B = 'c5:6 bb4:1 ab4:1 | g4:8 | ab4:4 c5:2 bb4:2 | g4:4 d4:4';
const P4_P = 'r:4 g5:4 | r:4 eb5:4 | r:4 c5:4 | r:4 d5:4';

const P5_LH = ['f2 c3 a3', 'e2 c3 g3', 'd2 a2 f3', 'bb1 f2 d3', 'a2 f3 c4', 'g2 d3 bb3', 'bb2 f3 a3', 'c3 g3 e4'];
const P5_A = 'a4:2 c5:1 | g4:3 | f4:2 a4:1 | d5:3 | c5:2 a4:1 | bb4:1.5 a4:.5 g4:1 | f4:3 | g4:3';
const P5_B = 'c5:1 f5:2 | e5:3 | d5:1 f5:1 a5:1 | f5:3 | c5:2 f5:1 | d5:2 bb4:1 | a4:3 | g4:1 c5:2';

const P6_LH = ['eb2 bb2 f3 g3', 'c3 g3 bb3 eb4', 'ab2 eb3 g3 c4', 'bb2 f3 c4 d4'];
const P6_PAD = ['eb3 bb3 g4', 'c3 g3 eb4', 'ab2 eb3 c4', 'bb2 f3 d4'];
const P6_M = ['g5:2 f5:1 eb5:1 | bb4:4 | c5:2 eb5:1 g5:1 | f5:4',
  'bb5:2 ab5:1 g5:1 | eb5:3 g5:1 | ab5:2 g5:1 eb5:1 | f5:2 d5:2',
  'eb5:1 f5:1 g5:2 | c5:4 | ab4:2 c5:1 eb5:1 | d5:4'];
const P6_BELL = ['bb5', 'g5', 'eb6', 'f5'];

export const PIECES = [
  {
    id: 'lichtminuten', title: 'Lichtminuten', bpm: 66, beat: 4, gain: 2.26,
    build(s) {
      const A = [[0, 0, 4], [1.5, 1, 2.5, .8], [3, 2, 1, .7]], B = [[0, 0, 4], [1, 1, 3, .75], [2, 2, 2, .7], [3, 3, 1, .65]];
      let t = 0;
      for (let L = 0; L < 4; L++) {
        P1_LH.forEach((c, k) => s.arp('piano', t + k * 4, c, L === 0 || L === 3 ? A : B, .34));
        if (L === 1) s.mel('piano', t, P1_B, .5);
        if (L === 2) s.mel('piano', t, P1_C, .46);
        if (L === 3) s.mel('piano', t, P1_B2, .42);
        t += 32;
      }
      s.roll('piano', t, 'c2 g2 e3 b3 d4 g4 e5', .35, 12, .34);
    }
  },
  {
    id: 'station', title: 'Ferne Station', bpm: 58, beat: 8, gain: 1,
    build(s) {
      let t = 0;
      for (let L = 0; L < 4; L++) {
        P2_PAD.forEach((c, k) => s.chord('pad', t + k * 8, c, 8.4, L === 0 ? .7 : 1));
        if (L === 1 || L === 3) s.mel('vox', t, P2_A, L === 3 ? .7 : .85);
        if (L === 2) s.mel('vox', t, P2_B, .9);
        if (L >= 2) for (let k = 0; k < 4; k++) { s.n('hit', t + k * 8, 'd2', 2, .55); s.n('hit', t + k * 8 + 4.5, 'd2', 2, .22); }
        if (L === 0 || L === 3) ['a5', 'g5', 'eb5', 'f#5'].forEach((n, k) => s.n('bell', t + k * 8 + 2, n, 3, .35));
        t += 32;
      }
      s.n('sub', 0, 'd2', t + 12, 1);
      s.chord('pad', t, 'd3 a3 d4', 14, .8);
      s.n('bell', t + 2, 'd6', 4, .25);
    }
  },
  {
    id: 'orbit', title: 'Langsamer Orbit', bpm: 72, beat: 8, gain: 1.06,
    build(s) {
      let t = 0;
      for (let L = 0; L < 4; L++) {
        P3_PAD.forEach((c, k) => s.chord('pad', t + k * 8, c, 8.4, .8));
        P3_BELL.forEach((c, k) => s.arp('bell', t + k * 8, c, L === 1 || L === 2 ? P3_EI : P3_SP, .32));
        if (L === 1) s.mel('piano', t, P3_M1, .48);
        if (L === 2) s.mel('piano', t, P3_M2, .48);
        t += 32;
      }
      s.n('sub', 0, 'e2', t + 10, .9);
      s.chord('pad', t, 'e3 b3 g#4', 12, .8);
      s.roll('bell', t, 'e5 g#5 b5 d#6 f#6', .5, 6, .3);
    }
  },
  {
    id: 'heliopause', title: 'Heliopause', bpm: 54, beat: 8, gain: 1.06,
    build(s) {
      let t = 0;
      for (let L = 0; L < 4; L++) {
        let u = t; for (const [c, d] of P4_PAD) { s.chord('pad', u, c, d + .4, .85); u += d; }
        P4_BASS.forEach((n, k) => s.n('sub', t + k * 8, n, 8.2, .9));
        if (L === 1) s.mel('vox', t, P4_A, .8);
        if (L === 2) { s.mel('vox', t, P4_B, .85); for (let k = 0; k < 4; k++) { s.n('hit', t + k * 8, 'c2', 1, .4); s.n('hit', t + k * 8 + .75, 'c2', 1, .25); } }
        if (L === 3) s.mel('piano', t, P4_P, .4);
        t += 32;
      }
      s.chord('pad', t, 'c3 g3 eb4', 16, .8); s.n('sub', t, 'c2', 16, .9); s.n('bell', t + 4, 'g5', 5, .22);
    }
  },
  {
    id: 'welt', title: 'Kleine Welt', bpm: 78, beat: 3, gain: 2.14,
    build(s) {
      const W = [[0, 0, 3], [1, 1, 2, .7], [2, 2, 1, .7]], W2 = [[0, 0, 3], [1.5, 2, 1.5, .6]];
      let t = 0;
      for (let L = 0; L < 6; L++) {
        P5_LH.forEach((c, k) => s.arp('piano', t + k * 3, c, L === 5 ? W2 : W, .32));
        if (L === 1 || L === 3) s.mel('piano', t, P5_A, .5);
        if (L === 2 || L === 4) s.mel('piano', t, P5_B, .5);
        if (L === 5) s.mel('piano', t, P5_A, .34, 12);
        t += 24;
      }
      s.roll('piano', t, 'f2 c3 a3 e4 g4 c5', .3, 9, .34);
    }
  },
  {
    id: 'europa', title: 'Dämmerung auf Europa', bpm: 64, beat: 4, gain: 1.84,
    build(s) {
      const pat = [[0, 0, 4], [1, 1, 3, .75], [2.5, 2, 1.5, .7], [3, 3, 1, .75]];
      let t = 0;
      for (let L = 0; L < 8; L++) {
        P6_LH.forEach((c, k) => s.arp('piano', t + k * 4, c, L === 7 ? [[0, 0, 4], [2, 2, 2, .6]] : pat, .3));
        if (L >= 1 && L <= 6) P6_PAD.forEach((c, k) => s.chord('pad', t + k * 4, c, 4.3, .55));
        const m = [null, 0, 1, 2, 0, 1, null, null][L]; if (m !== null) s.mel('piano', t, P6_M[m], .48);
        if (L === 4 || L === 6) P6_BELL.forEach((n, k) => s.n('bell', t + k * 4 + 2, n, 3, .3));
        t += 16;
      }
      s.roll('piano', t, 'eb2 bb2 g3 d4 f4 bb4', .32, 10, .34);
      s.chord('pad', t, 'eb3 bb3 g4', 10, .5);
    }
  },
];
for (const p of PIECES) {
  const s = new Score(); p.build(s);
  p.events = s.ev.sort((a, b) => a.t - b.t); p.mels = s.mels;
  p.len = Math.max(...p.events.map(e => e.t + e.d));
}

// ---------- Klangerzeugung ----------
// Lautstärke und Hallanteil je Instrument
const INST = { piano: { gain: .2, send: .34 }, pad: { gain: .05, send: .55 }, vox: { gain: .2, send: .5 }, bell: { gain: .14, send: .6 }, sub: { gain: .06, send: .03 }, hit: { gain: .3, send: .3 } };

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
function whiteNoise(c, sec) {
  const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
// Hall: abklingendes Rauschen, Höhen klingen schneller ab als Tiefen
function impulse(c, sec) {
  const sr = c.sampleRate, n = Math.floor(sr * sec), pre = Math.floor(sr * .025), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let y = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr, a = .07 + .6 * Math.exp(-t / .55);
      y += a * ((Math.random() * 2 - 1) - y);
      d[i] = y * Math.exp(-t * 6.9 / (sec - .025));
    }
  }
  return b;
}

export class Synth {
  constructor(c, dest) {
    this.c = c; this.dest = dest;
    this.rev = c.createConvolver(); this.rev.buffer = impulse(c, 4.8);
    const rg = c.createGain(); rg.gain.value = .85; this.rev.connect(rg).connect(dest);
    const h = [0, 1, .42, .2, .11, .06, .035, .02, .012];
    this.pw = c.createPeriodicWave(new Float32Array(h.length), Float32Array.from(h));
    this.brown = brownNoise(c, 8); this.white = whiteNoise(c, 2);
  }
  bus() {
    const c = this.c, out = c.createGain(), wet = c.createGain(), ins = {};
    out.connect(this.dest); wet.connect(this.rev);
    for (const [k, s] of Object.entries(INST)) {
      const g = c.createGain(); g.gain.value = s.gain;
      const w = c.createGain(); w.gain.value = s.send;
      g.connect(out); g.connect(w).connect(wet); ins[k] = g;
    }
    return { out, wet, ins, vox: null };
  }
  osc(type, f, t) { const o = this.c.createOscillator(); if (type === 'piano') o.setPeriodicWave(this.pw); else o.type = type; o.frequency.setValueAtTime(f, t); return o; }
  gain(v) { const g = this.c.createGain(); g.gain.value = v; return g; }
  filt(type, f, q, gain) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (gain) b.gain.value = gain; return b; }
  pan(p) { if (!this.c.createStereoPanner) return this.gain(1); const s = this.c.createStereoPanner(); s.pan.value = p; return s; }
  // e: { i, f, ts (Start s), ds (Dauer s), v, n }
  play(e, bus) { const out = bus.ins[e.i]; if (out) this[e.i](e.ts, e.f, e.ds, e.v, out, bus, e.n); }

  piano(t, f, d, v, out, bus, n) {
    const o1 = this.osc('piano', f, t), o2 = this.osc('sine', f, t); o2.detune.value = 4;
    const g2 = this.gain(.5), lp = this.filt('lowpass', 1000, .4), g = this.gain(0), pn = this.pan(Math.max(-.5, Math.min(.5, (n - 62) / 36)));
    const b0 = Math.min(9000, 900 + f * 2.5 + 3500 * v);
    lp.frequency.setValueAtTime(b0, t); lp.frequency.setTargetAtTime(Math.max(500, f * 1.8), t + .01, .7);
    const tau = Math.min(4.5, Math.max(.7, 2.6 * Math.sqrt(262 / f))), off = t + Math.max(.05, d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005);
    g.gain.setTargetAtTime(v * .45, t + .005, .18);
    if (off > t + .6) g.gain.setTargetAtTime(0, t + .6, tau);
    g.gain.setTargetAtTime(0, off, .6);
    o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(g).connect(pn).connect(out);
    o1.start(t); o2.start(t); o1.stop(off + 4); o2.stop(off + 4);
  }
  pad(t, f, d, v, out) {
    const lp = this.filt('lowpass', 650 + 500 * v, .7), g = this.gain(0);
    const lfo = this.osc('sine', .05 + Math.random() * .05, t), lg = this.gain(220); lfo.connect(lg).connect(lp.frequency);
    const os = [lfo];
    for (const [dt, p] of [[-8, -.45], [8, .45]]) { const o = this.osc('sawtooth', f, t); o.detune.value = dt + (Math.random() - .5) * 4; o.connect(this.pan(p)).connect(lp); os.push(o); }
    const tr = this.osc('triangle', f, t); tr.connect(this.gain(.6)).connect(lp); os.push(tr);
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v, t, 1); g.gain.setTargetAtTime(0, t + d, 1.6);
    lp.connect(g).connect(out);
    for (const o of os) { o.start(t); o.stop(t + d + 10); }
  }
  vox(t, f, d, v, out, bus) {
    const o = this.osc('sawtooth', f, t), from = bus.vox && t - bus.vox.end < .35 ? bus.vox.f : 0;
    if (from) { o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(f, t + .14); }
    bus.vox = { f, end: t + d };
    const vib = this.osc('sine', 4.6 + Math.random() * .6, t), vd = this.gain(0);
    vd.gain.setValueAtTime(0, t); vd.gain.linearRampToValueAtTime(16, t + Math.min(1.4, d * .7)); vib.connect(vd).connect(o.detune);
    const pre = this.filt('lowpass', 2800, .5), sum = this.gain(1), g = this.gain(0);
    for (const [fq, q, a] of [[650, 5, 1], [1080, 7, .55], [2450, 9, .18]]) pre.connect(this.filt('bandpass', fq, q)).connect(this.gain(a)).connect(sum);
    o.connect(pre); o.connect(this.filt('lowpass', f * 2.5, .5)).connect(this.gain(.22)).connect(sum);
    const nz = this.c.createBufferSource(); nz.buffer = this.white; nz.loop = true;
    nz.connect(this.filt('highpass', 1200, .5)).connect(this.gain(.05)).connect(pre);
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v, t, .22); g.gain.setTargetAtTime(0, t + d, .4);
    sum.connect(g).connect(out);
    for (const x of [o, vib, nz]) { x.start(t); x.stop(t + d + 3); }
  }
  bell(t, f, d, v, out, bus, n) {
    const car = this.osc('sine', f, t), mod = this.osc('sine', f * 3, t), mg = this.gain(0);
    mg.gain.setValueAtTime(f * 1.1, t); mg.gain.setTargetAtTime(f * .04, t, .45); mod.connect(mg).connect(car.frequency);
    const p2 = this.osc('sine', f * 4.07, t), p2g = this.gain(0);
    p2g.gain.setValueAtTime(.12, t); p2g.gain.setTargetAtTime(0, t, .35);
    const g = this.gain(0), pn = this.pan(Math.max(-.6, Math.min(.6, (n - 76) / 14)));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.setTargetAtTime(0, t + .004, 1.5);
    car.connect(g); p2.connect(p2g).connect(g); g.connect(pn).connect(out);
    for (const x of [car, mod, p2]) { x.start(t); x.stop(t + 9); }
  }
  sub(t, f, d, v, out) {
    const g = this.gain(0), os = [];
    for (const [m, a] of [[1, 1], [2, .3], [3, .1]]) { const o = this.osc('sine', f * m, t); o.connect(this.gain(a)).connect(g); os.push(o); }
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v, t, 1.4); g.gain.setTargetAtTime(0, t + d, 2.2);
    g.connect(out);
    for (const o of os) { o.start(t); o.stop(t + d + 12); }
  }
  hit(t, f, d, v, out) {
    const o = this.osc('sine', f * 2.4, t); o.frequency.exponentialRampToValueAtTime(f, t + .12);
    const o2 = this.osc('sine', f * 2, t), g = this.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setTargetAtTime(0, t + .006, .38);
    o.connect(g); o2.connect(this.gain(.3)).connect(g);
    const nz = this.c.createBufferSource(); nz.buffer = this.white; const ng = this.gain(0);
    ng.gain.setValueAtTime(v * .4, t); ng.gain.setTargetAtTime(0, t, .04);
    nz.connect(this.filt('lowpass', 380, .7)).connect(ng).connect(g);
    g.connect(out);
    for (const x of [o, o2, nz]) { x.start(t); x.stop(t + 3); }
  }
}

// ---------- Schiffsbrummen ----------
// Tiefes, gleichmäßiges Rumpeln mit leisem Maschinenton; etwas Anteil um 150–400 Hz, damit es auch aus kleinen Lautsprechern hörbar ist.
export class Hum {
  constructor(c, dest, syn) {
    this.c = c; this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(dest);
    const src = c.createBufferSource(); src.buffer = syn.brown; src.loop = true;
    const body = syn.gain(1);
    src.connect(syn.filt('highpass', 28, .7)).connect(syn.filt('lowpass', 260, .6)).connect(syn.filt('lowpass', 520, .5))
      .connect(syn.filt('peaking', 90, 1, 5)).connect(body).connect(this.out);
    const lfo = syn.osc('sine', .09, 0), lg = syn.gain(.14); lfo.connect(lg).connect(body.gain);
    const air = c.createBufferSource(); air.buffer = syn.brown; air.loop = true;
    air.connect(syn.filt('bandpass', 420, .7)).connect(syn.gain(.05)).connect(this.out);
    const drift = syn.osc('sine', .03, 0), dg = syn.gain(.25); drift.connect(dg);
    const os = [lfo, drift];
    for (const [fq, a] of [[54, .03], [108, .016], [162, .007], [216, .004]]) { const o = syn.osc('sine', fq, 0); dg.connect(o.frequency); o.connect(syn.gain(a)).connect(this.out); os.push(o); }
    src.start(); air.start(0, 3.7); for (const o of os) o.start();
  }
  level(x, tau) { const now = this.c.currentTime, g = this.out.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(x, now, tau || .05); }
}

// Plant ein ganzes Stück ab Zeitpunkt t0 (für Tests und Offline-Ausgabe)
export function scheduleAll(syn, bus, p, t0) {
  const spb = 60 / p.bpm;
  for (const e of p.events) syn.play({ i: e.i, n: e.n, f: hz(e.n), ts: t0 + e.t * spb, ds: e.d * spb, v: e.v }, bus);
  return p.len * spb;
}

export function masterChain(c) {
  const g = c.createGain(), comp = c.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = .02; comp.release.value = .4;
  g.connect(comp).connect(c.destination);
  return g;
}
// Pegel: Stücke auf gleiche Lautheit abgeglichen (gain je Stück), Brummen etwa 7 dB leiser als die Musik
export const HUM = .16, MASTER = 1.3;

// ---------- Ablaufsteuerung ----------
// Modi: 'mix' = Stücke mit Ruhephasen, 'music' = nur Stücke, 'hum' = nur Schiffsbrummen
export class Music {
  constructor({ onState } = {}) { this.onState = onState || (() => {}); this.vol = .7; this.mode = 'mix'; this.on = false; this.phase = null; this.bag = []; this.lastId = null; }
  static get supported() { return !!(window.AudioContext || window.webkitAudioContext); }
  init() {
    if (this.c) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    const c = this.c = new AC({ latencyHint: 'playback' });
    this.master = masterChain(c); this.master.gain.value = 0;
    this.syn = new Synth(c, this.master);
    this.hum = new Hum(c, this.master, this.syn);
    // iOS unterbricht Audio beim Wechsel in den Hintergrund – beim Zurückkehren fortsetzen
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.on && this.c.state !== 'running') this.c.resume().catch(() => {}); });
  }
  start() {
    this.init();
    // iOS: als Medienwiedergabe abspielen, damit der Stummschalter die Musik nicht unterdrückt (Safari ab iOS 17)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* älteres iOS */ }
    this.c.resume().catch(() => {});
    this.on = true;
    this.ramp(this.master.gain, this.vol * MASTER, .5);
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 200);
    if (!this.phase) this.mode === 'hum' ? this.startHum() : this.startPiece();
    else this.emit();
  }
  stop() {
    if (!this.on) return;
    this.on = false; clearInterval(this.timer);
    this.ramp(this.master.gain, 0, .35);
    setTimeout(() => {
      if (this.on) return;
      this.dropBus(0); this.hum.level(0); this.phase = null;
      this.c.suspend().catch(() => {});
      try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* älteres iOS */ }
    }, 1800);
    this.emit();
  }
  toggle() { this.on ? this.stop() : this.start(); return this.on; }
  setVolume(v) { this.vol = v; if (this.on) this.ramp(this.master.gain, v * MASTER, .15); }
  setMode(m) {
    this.mode = m;
    if (!this.on || !this.phase) return;
    if (m === 'hum') { this.dropBus(1.2); this.startHum(); }
    else if (this.phase.kind === 'hum') this.startPiece();
    else if (m === 'music' && this.phase.kind === 'rest') { this.hum.level(0, 1.5); this.phase = { kind: 'gap', end: this.c.currentTime + 3 }; this.emit(); }
  }
  next() { if (!this.on) return this.start(); if (this.mode === 'hum') return; this.startPiece(.25); }
  ramp(p, x, tau) { const now = this.c.currentTime; p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); p.setTargetAtTime(x, now, tau); }
  dropBus(tau) {
    const b = this.bus; this.bus = null; if (!b) return;
    if (!tau) { b.out.disconnect(); b.wet.disconnect(); return; }
    this.ramp(b.out.gain, 0, tau); this.ramp(b.wet.gain, 0, tau);
    setTimeout(() => { b.out.disconnect(); b.wet.disconnect(); }, tau * 6000 + 500);
  }
  pick() {
    if (!this.bag.length) {
      const a = PIECES.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      if (a[0].id === this.lastId) a.push(a.shift());
      this.bag = a;
    }
    const p = this.bag.shift(); this.lastId = p.id; return p;
  }
  startPiece(fade = .5) {
    const p = this.pick(), now = this.c.currentTime, spb = 60 / p.bpm, t0 = now + .3;
    this.dropBus(fade);
    const b = this.bus = this.syn.bus(); b.out.gain.value = p.gain; b.wet.gain.value = p.gain;
    this.q = p.events.map(e => {
      const j = e.i === 'piano' || e.i === 'bell' ? (Math.random() - .5) * .018 : 0;   // leicht menschliches Timing
      return { i: e.i, n: e.n, f: hz(e.n), ts: t0 + e.t * spb + j, ds: e.d * spb, v: e.v * (1 + (Math.random() - .5) * .14) };
    }).sort((a, b) => a.ts - b.ts);
    this.qi = 0;
    this.phase = { kind: 'piece', piece: p, end: t0 + p.len * spb + 6 };
    this.hum.level(0, 2.5);
    this.emit();
  }
  startRest() { this.phase = { kind: 'rest', end: this.c.currentTime + 50 + Math.random() * 60 }; this.hum.level(HUM, 2.2); this.emit(); }
  startHum() { this.phase = { kind: 'hum', end: Infinity }; this.hum.level(HUM, 1.2); this.emit(); }
  tick() {
    if (!this.on || !this.phase) return;
    const now = this.c.currentTime;
    if (this.phase.kind === 'piece' && this.bus) {
      while (this.qi < this.q.length && this.q[this.qi].ts < now + 1.6) { const e = this.q[this.qi++]; if (e.ts > now + .02) this.syn.play(e, this.bus); }
    }
    if (now > this.phase.end) {
      if (this.phase.kind === 'piece') { if (this.mode === 'mix') this.startRest(); else { this.phase = { kind: 'gap', end: now + 5 }; this.emit(); } }
      else this.startPiece();
    }
  }
  state() {
    const k = this.phase ? this.phase.kind : null;
    return { on: this.on, kind: k, title: k === 'piece' ? this.phase.piece.title : k === 'rest' || k === 'hum' ? 'Schiffsbrummen' : '' };
  }
  emit() { this.onState(this.state()); }
}
