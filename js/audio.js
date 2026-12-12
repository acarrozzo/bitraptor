'use strict';
/* Bit Raptor · audio: synthesized chip effects, plus slots for real music tracks.
   The effects use the same layered synth as the sound lab page, so a pick made there sounds the same here.

   To add music, put MP3s in a music/ folder next to index.html and name them here. Empty slots stay silent.
   A mission can also name its own track with `music: 'key'` in data.js. */
const MUSIC = { title: '', hangar: '', mission: '', special: '', boss: '' };

/* Each sound is a list of layers:
   w wave: p12 p25 pulse duty, sq square, tri, saw, sin, fm, n noise, nm metallic noise, wn white noise
   f Hz or [from, to] · seq [notes] with step seconds · t delay · d length · v volume · a attack seconds · hold fraction held before decay
   fm: r modulator ratio, i [index from, to] · lp, hp [from, to] low-pass and high-pass sweeps · bp [from, to] band-pass sweep with q
   dist 0..1 drive · bits bit depth, for a crushed lo-fi edge
   The voice named beside each one is the sound lab voice it was picked from. */
const SOUNDS = {
  shot: [{ w: 'p25', f: [1500, 520], d: 0.045, v: 0.16 }],                                                                         // PULSE
  missile: [{ w: 'wn', lp: [400, 5200], d: 0.28, v: 0.3, dist: 0.5 }, { w: 'saw', f: [90, 260], d: 0.25, v: 0.16, dist: 0.7 }],   // CRUNCH
  nova: [{ w: 'wn', lp: [3600, 50], d: 1, v: 1 }, { w: 'saw', f: [70, 700], d: 0.5, v: 0.3 }],                                     // CURRENT
  hit: [{ w: 'fm', f: [520, 260], r: 3.5, i: [5, 0], d: 0.045, v: 0.16 }],                                                         // FM
  boom: [{ w: 'wn', lp: [2500, 80], d: 0.35, v: 0.6, dist: 0.7 }, { w: 'sin', f: [140, 35], d: 0.3, v: 0.5 }],                     // CRUNCH
  bigboom: [{ w: 'wn', lp: [1800, 50], d: 0.9, v: 0.8, dist: 0.8 }, { w: 'sin', f: [90, 25], d: 0.8, v: 0.7 }, { w: 'saw', f: [55, 30], d: 0.6, v: 0.25, dist: 0.9 }], // CRUNCH
  hurt: [{ w: 'sq', seq: [220, 180, 150, 120], step: 0.03, v: 0.3 }, { w: 'n', f: [5000, 1000], d: 0.12, v: 0.22 }],               // PULSE
  coin: [{ w: 'sq', seq: [988, 1319], step: 0.06, d: 0.2, v: 0.2 }],                                                               // PULSE
  cell: [{ w: 'tri', seq: [523, 659, 784, 1047], step: 0.05, d: 0.28, v: 0.35 }],                                                  // PULSE
  charge: [{ w: 'p25', f: [220, 1760], d: 0.9, v: 0.12, a: 0.5, hold: 0.9 }, { w: 'saw', f: [55, 220], d: 0.9, v: 0.14, a: 0.6, hold: 0.9, dist: 0.6 }], // not in the sound lab yet
  beam: [{ w: 'saw', f: [104, 92], d: 1.4, v: 0.3, hold: 0.88, dist: 0.9 }, { w: 'wn', bp: [3200, 1400], q: 2.5, d: 1.4, v: 0.3, hold: 0.88 }, { w: 'sq', f: [1760, 196], d: 0.22, v: 0.22 }], // not in the sound lab yet
  warn: [0, 0.5, 1].flatMap(t => [{ w: 'sq', f: 440, t, d: 0.2, v: 0.22 }, { w: 'sq', f: 330, t: t + 0.24, d: 0.2, v: 0.22 }]),    // CURRENT
  clear: [{ w: 'p25', seq: [392, 523, 659, 784, 1047, 1047, 1047], step: 0.11, v: 0.22 }, { w: 'tri', seq: [131, 131, 165, 196, 262, 262, 262], step: 0.11, v: 0.3 }], // PULSE
  lost: [{ w: 'saw', seq: [147, 139, 110, 82, 55], step: 0.2, v: 0.3, dist: 0.9 }, { w: 'wn', lp: [800, 60], t: 0.5, d: 0.8, v: 0.4 }], // CRUNCH
  ui: [{ w: 'sq', f: 660, d: 0.03, v: 0.14 }],                                                                                     // CURRENT
  ok: [{ w: 'p25', seq: [784, 1175], step: 0.05, d: 0.16, v: 0.2 }],                                                               // PULSE
  no: [{ w: 'saw', f: [110, 70], d: 0.2, v: 0.3, dist: 0.9 }],                                                                     // CRUNCH
  buy: [523, 659, 784, 1047].map((f, i) => ({ w: 'sq', f, t: i * 0.06, d: 0.07, v: 0.2 })),                                        // CURRENT
};
/* Sound lab tuning, when a pick comes with any: p pitch in semitones, l length %, v volume %,
   r vary: each play is detuned at random by up to this many semitones, so a repeated sound never lands twice the same. Example: shot: { p: 3, l: 80, r: 0.5 } */
const SOUND_TUNE = {};
/* Overall effects level. 0.42 matches the sound lab at its default master volume. */
const SFX_LEVEL = 0.42;

const Sfx = (() => {
  let ac = null, master = null, muted = false;
  const noise = {}, waves = {}, curves = {}, last = {}, live = {};
  const HOLD = 4; // samples per shift-register step, so slow noise stays gritty
  const OSC = { sq: 'square', tri: 'triangle', saw: 'sawtooth', sin: 'sine' };
  function lfsr(short) {
    const steps = short ? 93 : 32767, buf = ac.createBuffer(1, steps * HOLD, ac.sampleRate), d = buf.getChannelData(0);
    let reg = 1;
    for (let s = 0; s < steps; s++) {
      const bit = (reg & 1) ^ ((reg >> (short ? 6 : 1)) & 1); reg = (reg >> 1) | (bit << 14);
      const val = reg & 1 ? 1 : -1; for (let h = 0; h < HOLD; h++) d[s * HOLD + h] = val;
    }
    return buf;
  }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.12;
      master = ac.createGain(); master.gain.value = muted ? 0 : SFX_LEVEL; master.connect(comp); comp.connect(ac.destination);
      noise.n = lfsr(false); noise.nm = lfsr(true);
      noise.wn = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.wn.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  function pulse(duty) {
    if (waves[duty]) return waves[duty];
    const n = 64, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return waves[duty] = ac.createPeriodicWave(re, im);
  }
  function drive(k) {
    if (curves[k]) return curves[k];
    const n = 1024, c = new Float32Array(n), g = 1 + k * 30;
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * g) / Math.tanh(g); }
    return curves[k] = c;
  }
  function crush(bits) {
    const key = 'b' + bits; if (curves[key]) return curves[key];
    const n = 2048, c = new Float32Array(n), lv = Math.pow(2, bits) - 1;
    for (let i = 0; i < n; i++) c[i] = Math.round(i / (n - 1) * lv) / lv * 2 - 1;
    return curves[key] = c;
  }
  const hz = f => Math.max(30, Math.min(20000, f));
  function layer(v, m, t0) {
    const t = t0 + (v.t || 0) * m.len, seq = v.seq, step = (v.step || 0.05) * m.len;
    const d = (v.d != null ? v.d : seq.length * (v.step || 0.05)) * m.len;
    const peak = Math.max(0.0001, (v.v || 0.2) * m.vol), end = t + d;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(d * 0.5, v.a ? v.a * m.len : 0.003));
    if (seq) g.gain.setValueAtTime(peak, end - Math.min(d * 0.4, 0.12 * m.len));
    else if (v.hold) g.gain.setValueAtTime(peak, t + d * v.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    const f0 = seq ? seq[0] : Array.isArray(v.f) ? v.f[0] : v.f, f1 = seq ? f0 : Array.isArray(v.f) ? v.f[1] : v.f;
    const glide = (param, scale) => {
      if (seq) seq.forEach((f, i) => param.setValueAtTime(f * m.pitch * scale, t + i * step));
      else { param.setValueAtTime(f0 * m.pitch * scale, t); if (f1 !== f0) param.exponentialRampToValueAtTime(Math.max(1e-4, f1 * m.pitch * scale), end); }
    };
    let src;
    if (v.w === 'n' || v.w === 'nm') { src = ac.createBufferSource(); src.buffer = noise[v.w]; src.loop = true; glide(src.playbackRate, HOLD / ac.sampleRate); }
    else if (v.w === 'wn') { src = ac.createBufferSource(); src.buffer = noise.wn; src.loop = true; }
    else {
      src = ac.createOscillator();
      if (v.w === 'p12' || v.w === 'p25') src.setPeriodicWave(pulse(v.w === 'p12' ? 0.125 : 0.25)); else src.type = OSC[v.w] || 'sine';
      glide(src.frequency, 1);
      if (v.w === 'fm') {
        const mod = ac.createOscillator(), mg = ac.createGain(), base = f0 * m.pitch, i = v.i || [2, 0];
        glide(mod.frequency, v.r || 2);
        mg.gain.setValueAtTime(i[0] * base, t); mg.gain.linearRampToValueAtTime(i[1] * base, end);
        mod.connect(mg); mg.connect(src.frequency); mod.start(t); mod.stop(end + 0.05);
      }
    }
    let out = src;
    const sweep = (type, fr, q) => {
      const f = ac.createBiquadFilter(); f.type = type; if (q) f.Q.value = q;
      f.frequency.setValueAtTime(hz(fr[0] * m.pitch), t); f.frequency.exponentialRampToValueAtTime(hz(fr[1] * m.pitch), end);
      out.connect(f); out = f;
    };
    if (v.lp) sweep('lowpass', v.lp);
    if (v.hp) sweep('highpass', v.hp);
    if (v.bp) sweep('bandpass', v.bp, v.q || 1.2);
    if (v.dist) { const ws = ac.createWaveShaper(); ws.curve = drive(v.dist); out.connect(ws); out = ws; }
    if (v.bits) { const ws = ac.createWaveShaper(); ws.curve = crush(v.bits); out.connect(ws); out = ws; }
    out.connect(g); g.connect(master); src.start(t); src.stop(end + 0.05);
    return g;
  }
  /* gap is the least time, in ms, between two plays of the same sound, so rapid fire doesn't pile up */
  function play(id, gap) {
    if (!ac || muted) return;
    if (gap) { const n = performance.now(); if (last[id] && n - last[id] < gap) return; last[id] = n; }
    const tn = SOUND_TUNE[id] || {}, semis = (tn.p || 0) + (tn.r ? (Math.random() * 2 - 1) * tn.r : 0);
    const m = { pitch: Math.pow(2, semis / 12), len: (tn.l || 100) / 100, vol: (tn.v == null ? 100 : tn.v) / 100 };
    const t0 = ac.currentTime + 0.01;
    try { live[id] = SOUNDS[id].map(v => layer(v, m, t0)); } catch (e) { /* a sound that fails to build should never stop the game */ }
  }
  /* fade out the latest play of a long sound whose cause has just ended */
  function cut(id) {
    const gs = live[id]; live[id] = null; if (!ac || !gs) return;
    const t = ac.currentTime;
    try { for (const g of gs) { if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t); else g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.02); } } catch (e) { /* it will end on its own */ }
  }
  return {
    init,
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : SFX_LEVEL; },
    shot() { play('shot', 95); },
    missile() { play('missile', 140); },
    hit() { play('hit', 55); },
    boom(big) { play(big ? 'bigboom' : 'boom', 55); },
    hurt() { play('hurt', 80); },
    coin() { play('coin'); },
    cell() { play('cell'); },
    ui() { play('ui', 40); },
    ok() { play('ok'); },
    no() { play('no'); },
    buy() { play('buy'); },
    warn() { play('warn'); },
    charge() { play('charge'); },
    beam() { play('beam'); },
    beamOff() { cut('charge'); cut('beam'); },
    nova() { play('nova'); },
    clear() { play('clear'); },
    lost() { play('lost'); },
  };
})();

const Music = (() => {
  let key = null, el = null, muted = false;
  return {
    play(k) {
      if (k === key) return; key = k;
      if (el) { el.pause(); el = null; }
      const src = MUSIC[k]; if (!src) return;
      el = new Audio(src); el.loop = true; el.volume = 0.6; el.muted = muted;
      el.play().catch(() => {});
    },
    /* browsers only start audio after a click or key press; call this from those handlers */
    kick() { if (el && el.paused) el.play().catch(() => {}); },
    setMuted(m) { muted = m; if (el) el.muted = m; },
  };
})();
