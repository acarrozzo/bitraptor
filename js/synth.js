'use strict';
/* Bit Raptor · synth: the sound effects themselves, and the engine that builds and mixes them.
   The game (js/audio.js) and the sound lab both load this file, so what you hear in the lab is what the game plays. */
const Synth = (() => {
/* The take of each sound the game plays, by its name in METAL below. The sound lab marks these, and its picks are written the same way. */
const PICKS = {
  shot: 'OFF', missile: 'FLARE', nova: 'SHOCKWAVE', hit: 'HAT', boom: 'GATED SNARE', bigboom: 'BASS DROP', hurt: 'STUTTER', charge: 'RISER', beam: 'OPEN STRING',
  coin: 'FIFTH UP', cell: 'MINOR RISE', warn: 'SIREN', clear: 'OFF', lost: 'DIVE BOMB', ui: 'TICK', ok: 'CHIP UP', no: 'BUZZ', buy: 'BOLT ON', ice: 'SPLINTER', gust: 'HOWL', zap: 'ARC', pop: 'SHIMMER',
};

/* ---------- the metal set. Produced sounds rather than bare waves: each is stacked like a drum hit (click, body, low end, tail),
   tuned to the track's key, and shut off hard. These use the richer `part` format:
   n semitones above the key's low string, or [from, to] · gl seconds the glide takes (the whole length if left out) · ch intervals stacked before the drive, [0, 7] is a power chord
   t delay, d length, in seconds, or in sixteenth notes of the track when s is 1
   v level, 1 is full scale · a attack · hold fraction held at full · sus fraction left at the end · rel seconds to shut off · rise 1 swells up instead of dying away
   lp hp bp filter before the drive, a number or [from, to] · dist, bits as before · cab [low cut, high cut] the speaker cabinet after the drive; the high cut can be [from, to]
   wide cents: played twice, hard left and right, this far out of tune with each other · pan -1..1 · send 0..1 into the short gated room */
const kick = (v, from, d, o) => Object.assign({ w: 'sin', n: [from || 31, 0], gl: 0.045, d: d || 0.15, sus: 0.03, dist: 0.04, v }, o);
const crack = (v, o) => Object.assign({ w: 'wn', hp: 2400, d: 0.011, sus: 0.1, v, wide: 1 }, o);
const snare = (v, d, o) => Object.assign({ w: 'wn', hp: 320, lp: [9000, 2600], dist: 0.12, d, sus: 0.3, rel: 0.01, v, wide: 1, send: 0.35 }, o);
const chord = (n, d, v, o) => Object.assign({ w: 'saw', ch: [0, 7, 12], n, d, v, sus: 0.45, rel: 0.012, dist: 0.6, cab: [90, [5600, 3000]], wide: 8 }, o);
const chug = (n, d, v, o) => Object.assign({ w: 'saw', ch: [0, 7], n, d, v, sus: 0.12, rel: 0.006, dist: 0.6, cab: [95, [5200, 1300]], wide: 8 }, o);
const arp = (w, notes, step, v, o) => notes.map((n, i) => Object.assign({ w, n, t: i * step, d: i === notes.length - 1 ? step * 2.6 : step * 0.85, v, sus: 0.25, a: 0.002 }, o));
/* a riff from [step, semitones, length] in sixteenths: guitars, with a kick under every note */
const riff = (notes, v, make) => notes.flatMap(([t, n, d]) => [Object.assign((make || chug)(n, d, v), { s: 1, t }), kick(v * 1.1, 24, 0.6, { s: 1, t })]);
const METAL = {
  shot: {
    CHUG: [chug(12, 0.055, 0.13, { cab: [190, [3000, 900]] }), { w: 'p25', n: [55, 43], d: 0.03, sus: 0.05, v: 0.12 }, crack(0.4, { hp: 5500, d: 0.011 })],
    TRIGGER: [{ w: 'p12', n: [60, 36], gl: 0.02, d: 0.035, sus: 0.05, v: 0.17 }, crack(0.28, { hp: 4200, d: 0.009 }), { w: 'tri', n: [36, 19], gl: 0.02, d: 0.04, v: 0.2 }],
    DJENT: [chug(0, 0.06, 0.08, { cab: [130, [4200, 900]] }), { w: 'saw', n: 24, bp: [4400, 1500], q: 3, d: 0.04, dist: 0.3, v: 0.14, wide: 12 }, crack(0.28, { hp: 3000, d: 0.009 })],
    'TIGHT ZAP': [{ w: 'p25', n: [55, 31], gl: 0.03, d: 0.04, sus: 0.08, v: 0.17, wide: 10 }, kick(0.1, 40, 0.05), crack(0.26, { hp: 4000, d: 0.009 })],
    OFF: [], // the cannon never stops firing, and over a whole mission any sound for it wears thin
  },
  missile: {
    'PICK SLIDE': [chug([0, 19], 0.2, 0.17, { sus: 0.6, cab: [110, [2200, 6000]] }), { w: 'wn', bp: [700, 5200], q: 1.4, d: 0.2, sus: 0.4, v: 0.42, wide: 1, send: 0.25 }, kick(0.36, 28, 0.11), crack(0.2)],
    WHOOSH: [{ w: 'wn', bp: [500, 4200], q: 1.1, d: 0.24, sus: 0.3, dist: 0.1, v: 0.42, wide: 1, send: 0.3 }, kick(0.42, 31, 0.13), { w: 'p12', n: [24, 43], d: 0.15, sus: 0.2, v: 0.09, wide: 10 }],
    /* the lighter takes have no kick under them: a launch every three quarters of a second should not sound like a second drummer */
    FLARE: [{ w: 'wn', bp: [1800, 6500], q: 1.4, a: 0.004, d: 0.13, sus: 0.08, v: 0.34, wide: 1, send: 0.15 }, { w: 'tri', n: [43, 55], d: 0.09, sus: 0.1, v: 0.1 }],
    CHIRP: [{ w: 'p25', n: [36, 48], gl: 0.06, d: 0.08, sus: 0.1, v: 0.12, wide: 6 }, crack(0.12, { hp: 5000, d: 0.006 })],
    'TWIN TICK': [[0, 55, -0.7], [0.045, 58, 0.7]].flatMap(([t, n, pan]) => [{ w: 'tri', n, t, d: 0.03, sus: 0.05, v: 0.16, pan }, { w: 'wn', hp: 5000, t, d: 0.012, sus: 0.1, v: 0.14, pan }]),
    OFF: [],
  },
  nova: {
    'THE DROP': [{ w: 'wn', bp: [500, 8000], q: 1.2, d: 0.2, rise: 1, v: 0.5, wide: 1 }, { w: 'p25', n: [24, 60], d: 0.2, rise: 1, v: 0.16, wide: 10 },
      kick(0.8, 43, 1, { t: 0.2, gl: 0.16, n: [43, 0], sus: 0.08, dist: 0.09 }), snare(0.6, 0.5, { t: 0.2, send: 0.7, sus: 0.12 }), chord(0, 0.8, 0.32, { t: 0.2, sus: 0.25, send: 0.3 }), crack(0.6, { t: 0.2, d: 0.018 }),
      { w: 'n', f: [9000, 500], t: 0.2, d: 0.7, v: 0.14, sus: 0.02 }],
    SHOCKWAVE: [kick(0.85, 48, 1.1, { gl: 0.3, n: [48, -12], sus: 0.1, dist: 0.12 }), snare(0.6, 0.4, { send: 0.7, sus: 0.15 }), crack(0.6, { d: 0.02 }), { w: 'wn', bp: [6000, 250], q: 1.6, d: 0.9, sus: 0.05, v: 0.6, wide: 1 }, { w: 'p12', n: [60, 0], d: 0.6, sus: 0.05, v: 0.14, wide: 14 }],
  },
  hit: {
    CLICK: [crack(0.36, { hp: 2800, d: 0.011 }), { w: 'fm', n: 43, r: 2.76, i: [3, 0], d: 0.035, v: 0.13 }, kick(0.2, 38, 0.04)],
    CLANG: [{ w: 'fm', n: 36, r: 3.53, i: [5, 1], d: 0.075, v: 0.16, sus: 0.02 }, crack(0.18, { hp: 4500, d: 0.007 })],
    'MUTED CHIP': [{ w: 'p12', n: [43, 36], gl: 0.015, d: 0.028, v: 0.15, sus: 0.05 }, { w: 'wn', bp: 2600, q: 1.5, d: 0.018, v: 0.3 }],
    /* steady fire lands a hit on every sixteenth, so these sit where a hi-hat would: high, short and soft */
    HAT: [{ w: 'wn', hp: 6000, lp: 12000, a: 0.001, d: 0.035, sus: 0.04, v: 0.3, wide: 1 }, { w: 'wn', bp: 9000, q: 2, d: 0.02, sus: 0.1, v: 0.14 }],
    'CHIP HAT': [{ w: 'nm', f: 12000, hp: 5000, d: 0.03, sus: 0.05, v: 0.16 }, { w: 'wn', hp: 6000, d: 0.012, sus: 0.1, v: 0.14, wide: 1 }],
    PING: [{ w: 'tri', n: [62, 60], gl: 0.008, d: 0.045, sus: 0.03, v: 0.16 }, { w: 'wn', hp: 6500, d: 0.014, sus: 0.1, v: 0.16, wide: 1 }],
    'SOFT BELL': [{ w: 'fm', n: 48, r: 2, i: [1.2, 0], d: 0.06, sus: 0.02, v: 0.15 }, { w: 'wn', hp: 5000, d: 0.006, sus: 0.1, v: 0.1 }],
    /* more to choose between: two of noise, then pitched ones from mellow to bright */
    TICK: [{ w: 'wn', hp: 4000, d: 0.008, sus: 0.1, v: 0.4, wide: 1 }],
    SHAKER: [{ w: 'wn', bp: 7000, q: 1.2, a: 0.006, d: 0.05, sus: 0.05, v: 0.4, wide: 1 }],
    WOOD: [{ w: 'sin', n: [50, 48], gl: 0.006, d: 0.035, sus: 0.02, v: 0.2 }, { w: 'wn', hp: 3000, d: 0.004, sus: 0.1, v: 0.1 }],
    RIM: [{ w: 'tri', n: 53, d: 0.02, sus: 0.03, v: 0.2 }, { w: 'wn', bp: 3200, q: 1.2, d: 0.01, sus: 0.1, v: 0.22 }],
    DINK: [{ w: 'fm', n: 55, r: 1.41, i: [2, 0], d: 0.035, sus: 0.02, v: 0.14 }, { w: 'wn', hp: 5000, d: 0.005, sus: 0.1, v: 0.1 }],
    GLASS: [{ w: 'sin', n: 60, d: 0.05, sus: 0.02, v: 0.12 }, { w: 'sin', n: 67, d: 0.035, sus: 0.02, v: 0.08 }, { w: 'wn', hp: 7000, d: 0.006, sus: 0.1, v: 0.1 }],
    'CHIP TICK': [{ w: 'p25', n: [60, 55], gl: 0.012, d: 0.018, sus: 0.05, v: 0.13 }],
    ZIP: [{ w: 'tri', n: [74, 50], gl: 0.022, d: 0.03, sus: 0.03, v: 0.16 }, { w: 'wn', hp: 6000, d: 0.01, sus: 0.1, v: 0.12, wide: 1 }],
  },
  boom: {
    'GATED SNARE': [crack(0.45, { d: 0.014 }), snare(0.42, 0.15), { w: 'tri', n: [31, 19], gl: 0.02, d: 0.1, sus: 0.08, v: 0.26 }, kick(0.62, 34, 0.2), { w: 'n', f: [9000, 900], d: 0.14, sus: 0.1, v: 0.08 }],
    BREAKDOWN: [crack(0.4), snare(0.32, 0.12), kick(0.62, 31, 0.2), chord(0, 0.17, 0.26, { ch: [0, 7], sus: 0.5 })],
    'BIT BURST': [crack(0.35), { w: 'n', f: [12000, 700], d: 0.17, sus: 0.12, v: 0.28, send: 0.3 }, kick(0.62, 34, 0.19), { w: 'p25', n: [36, 0], d: 0.1, sus: 0.1, v: 0.12, wide: 10 }],
    'DRY KICK': [crack(0.5, { d: 0.009 }), kick(0.72, 38, 0.22, { dist: 0.07 }), snare(0.22, 0.07, { send: 0.15 })],
  },
  bigboom: {
    'BASS DROP': [crack(0.6, { d: 0.02 }), snare(0.55, 0.34, { send: 0.6, sus: 0.22 }), kick(0.85, 43, 1, { gl: 0.35, n: [43, -5], sus: 0.12, dist: 0.1 }), chord(0, 0.42, 0.3, { send: 0.2 }), { w: 'n', f: [7000, 250], d: 0.6, sus: 0.03, v: 0.14 }],
    'DOUBLE HIT': [0, 0.11].flatMap(t => [crack(0.5, { t }), kick(0.75, 34, t ? 0.7 : 0.1, { t, sus: t ? 0.1 : 0.3, gl: t ? 0.2 : 0.04 }), snare(t ? 0.55 : 0.4, t ? 0.32 : 0.08, { t, send: t ? 0.6 : 0.1 }), chord(0, t ? 0.4 : 0.08, 0.3, { t })]),
    COLLAPSE: [{ w: 'wn', bp: [5000, 500], q: 1.2, d: 0.12, rise: 1, v: 0.4, wide: 1 }, crack(0.6, { t: 0.12, d: 0.02 }), kick(0.85, 36, 1.1, { t: 0.12, gl: 0.5, n: [36, -12], sus: 0.1, dist: 0.12 }), snare(0.55, 0.4, { t: 0.12, send: 0.7, sus: 0.15 }), chord([0, -5], 0.6, 0.3, { t: 0.12, sus: 0.2 })],
  },
  hurt: {
    TRITONE: [crack(0.4), chord(12, 0.15, 0.34, { ch: [0, 6], cab: [160, [6500, 3500]] }), kick(0.55, 28, 0.14), { w: 'p25', n: [37, 36], gl: 0.06, d: 0.15, sus: 0.4, v: 0.15, wide: 14 }],
    STUTTER: [0, 0.05, 0.1].flatMap((t, i) => [chord(12 - i, 0.032, 0.34, { t, ch: [0, 6], sus: 0.8, rel: 0.004, bits: 3 }), crack(0.3, { t, d: 0.008 })]).concat([kick(0.55, 28, 0.14)]),
  },
  charge: {
    RISER: [{ w: 'saw', ch: [0, 12], n: [0, 24], d: 0.9, rise: 1, dist: 0.5, cab: [120, [1200, 6500]], wide: 14, v: 0.22 }, { w: 'wn', bp: [500, 7000], q: 2, d: 0.9, rise: 1, v: 0.3, wide: 1 }, { w: 'p25', n: [24, 48], d: 0.9, rise: 1, v: 0.11 }],
  },
  beam: {
    'OPEN STRING': [crack(0.5), kick(0.6, 36, 0.25), chord(0, 1.38, 0.3, { hold: 0.9, sus: 0.8, rel: 0.02, cab: [80, 5200], wide: 14 }), { w: 'wn', bp: [4200, 2600], q: 1.6, d: 1.38, hold: 0.9, sus: 0.6, rel: 0.02, v: 0.26, wide: 1 }, { w: 'p12', n: 36, d: 1.38, hold: 0.9, sus: 0.6, rel: 0.02, v: 0.08, wide: 22 }],
  },
  coin: {
    'FIFTH UP': arp('p25', [55, 60], 0.055, 0.2, { wide: 5 }),
    'BLIP RUN': arp('p12', [48, 55, 60], 0.035, 0.2, { wide: 5 }),
    'MINOR CHIME': arp('tri', [51, 55, 63], 0.045, 0.34),
  },
  cell: {
    'MINOR RISE': arp('tri', [24, 27, 31, 36], 0.05, 0.4).concat(arp('p12', [36, 39, 43, 48], 0.05, 0.12, { wide: 10 })),
    'POWER CHORD': [chord(12, 0.24, 0.17, { sus: 0.6 })].concat(arp('p25', [31, 36, 43], 0.06, 0.2, { wide: 6 })),
  },
  warn: {
    'HALF STEP': riff([[0, 0, 0.8], [1, 0, 0.8], [3, 0, 0.8], [4, 0, 0.8], [6, 1, 2], [8, 0, 0.8], [9, 0, 0.8], [11, 0, 0.8], [12, 0, 0.8], [14, 1, 2], [16, 0, 0.8], [17, 0, 0.8], [19, 0, 0.8], [20, 1, 4]], 0.34)
      .concat([0, 8, 16].flatMap(t => [{ w: 'p25', n: 36, s: 1, t, d: 3.6, hold: 0.9, sus: 0.7, v: 0.14, wide: 8 }, { w: 'p25', n: 37, s: 1, t: t + 4, d: 3.6, hold: 0.9, sus: 0.7, v: 0.14, wide: 8 }])),
    SIREN: [0, 8, 16].flatMap(t => [{ w: 'saw', ch: [0, 1], n: [24, 31], gl: 0.3, s: 1, t, d: 6, hold: 0.8, sus: 0.5, dist: 0.4, cab: [200, 4500], wide: 12, v: 0.22 }, kick(0.6, 31, 3, { s: 1, t }), crack(0.4, { s: 1, t, d: 0.15 })]),
  },
  ice: {
    SPLINTER: [crack(0.5, { hp: 1800, d: 0.02 }), { w: 'fm', n: [48, 33], gl: 0.05, r: 3.53, i: [6, 1], d: 0.1, sus: 0.04, v: 0.16 }, kick(0.3, 28, 0.1), crack(0.4, { t: 0.09, hp: 2800, d: 0.014 }), crack(0.45, { t: 0.2, hp: 2200, d: 0.02 }),
      { w: 'fm', n: [43, 26], gl: 0.12, t: 0.2, r: 2.76, i: [5, 1], d: 0.22, sus: 0.04, v: 0.15, wide: 12 }, { w: 'wn', bp: [3600, 700], q: 2, t: 0.2, d: 0.3, sus: 0.06, v: 0.3, wide: 1, send: 0.3 }],
  },
  gust: {
    HOWL: [{ w: 'wn', bp: [420, 1500], q: 2.6, d: 0.8, rise: 1, v: 0.5, wide: 1 }, { w: 'wn', bp: [1500, 380], q: 2.6, t: 0.8, d: 1.1, sus: 0.05, v: 0.5, wide: 1 },
      { w: 'saw', ch: [0, 1], n: [43, 50], gl: 0.6, d: 0.9, rise: 1, dist: 0.3, cab: [500, [2600, 5200]], wide: 18, v: 0.06 }, { w: 'saw', ch: [0, 1], n: [50, 38], t: 0.9, d: 0.8, sus: 0.05, dist: 0.3, cab: [500, [5200, 1800]], wide: 18, v: 0.06 }],
  },
  zap: {
    ARC: [crack(0.4, { hp: 3200, d: 0.008 }), { w: 'saw', n: [52, 31], gl: 0.07, d: 0.09, sus: 0.1, dist: 0.7, cab: [300, [7000, 2400]], wide: 16, v: 0.14 }, { w: 'nm', f: [9000, 3500], d: 0.07, sus: 0.1, v: 0.14 }, crack(0.25, { t: 0.04, hp: 4200, d: 0.006 })],
  },
  /* a mirage coming apart: two glassy notes and a breath of air, with nothing under them */
  pop: {
    SHIMMER: [{ w: 'sin', n: [67, 72], gl: 0.03, d: 0.07, sus: 0.02, v: 0.1, wide: 9 }, { w: 'sin', n: 79, t: 0.02, d: 0.05, sus: 0.02, v: 0.05 }, { w: 'wn', bp: [9000, 5000], q: 2, a: 0.004, d: 0.06, sus: 0.05, v: 0.16, wide: 1 }],
  },
  clear: {
    ANTHEM: riff([[0, 0, 1.7], [2, 3, 1.7], [4, 5, 1.7], [6, 7, 1.7], [8, 12, 8]], 0.32, chord).concat([[0, 36], [1, 39], [2, 43], [3, 39], [4, 41], [5, 44], [6, 48], [7, 46], [8, 48]].map(([t, n]) => ({ w: 'p25', n, s: 1, t, d: t === 8 ? 8 : 0.9, sus: 0.4, v: 0.17, wide: 8, send: 0.2 })), [crack(0.5, { s: 1, t: 8, d: 0.2 }), snare(0.45, 2, { s: 1, t: 8 })]),
    'SHORT STAB': riff([[0, 0, 0.9], [1, 0, 0.9], [2, 12, 5]], 0.34, chord).concat([{ w: 'p25', n: 43, s: 1, t: 0, d: 1.8, v: 0.17, sus: 0.4 }, { w: 'p25', n: 48, s: 1, t: 2, d: 5, v: 0.17, sus: 0.3, wide: 8 }]),
    OFF: [], // a boss falls while its mission's song is still playing, and a riff of its own on top of that clashes with it
  },
  lost: {
    'DIVE BOMB': [crack(0.6, { d: 0.02 }), chord([12, -24], 1.1, 0.34, { ch: [0, 7], sus: 0.4, cab: [60, [6000, 900]], send: 0.2 }), kick(0.75, 31, 1, { gl: 0.8, n: [31, -12], sus: 0.15, dist: 0.1 }), { w: 'n', f: [4000, 150], d: 1, sus: 0.05, v: 0.14 }],
    'TAPE STOP': riff([[0, 0, 0.9], [2, 0, 0.9], [3, 1, 0.9]], 0.34).concat([chord([0, -24], 8, 0.34, { s: 1, t: 4, sus: 0.3, cab: [50, [5000, 500]] }), kick(0.7, 12, 8, { s: 1, t: 4, gl: 0.7, n: [12, -12], sus: 0.1 })]),
  },
  ui: {
    TICK: [{ w: 'p12', n: 48, d: 0.016, v: 0.14, sus: 0.1 }, crack(0.14, { hp: 5000, d: 0.005 })],
    MUTE: [chug(12, 0.032, 0.15), crack(0.1, { d: 0.004 })],
  },
  ok: {
    'STAB UP': [chug(0, 0.07, 0.24), chug(12, 0.15, 0.24, { t: 0.07, sus: 0.3 }), kick(0.4, 31, 0.1)].concat(arp('p25', [36, 43], 0.07, 0.18)),
    'CHIP UP': arp('p25', [36, 48], 0.05, 0.22, { wide: 6 }).concat([kick(0.3, 31, 0.06)]),
  },
  no: {
    'DEAD NOTE': [chug(1, 0.06, 0.3), chug(0, 0.1, 0.3, { t: 0.085 }), kick(0.35, 24, 0.08, { t: 0.085 })],
    BUZZ: [{ w: 'p12', n: [13, 12], d: 0.14, hold: 0.7, sus: 0.6, dist: 0.2, v: 0.24, wide: 14 }],
  },
  buy: {
    'BOLT ON': [crack(0.35), { w: 'fm', n: 31, r: 3.53, i: [4, 0], d: 0.06, v: 0.2 }, kick(0.45, 31, 0.1)].concat(arp('p25', [36, 39, 43, 48], 0.055, 0.19, { t0: 0.07, wide: 6 })),
    'RIFF BUY': [chug(0, 0.06, 0.28), chug(3, 0.06, 0.28, { t: 0.07 }), chord(12, 0.26, 0.28, { t: 0.14 }), kick(0.45, 31, 0.1, { t: 0.14 }), { w: 'p25', n: 48, t: 0.14, d: 0.24, sus: 0.2, v: 0.16, wide: 8 }],
  },
};
/* level trims in dB, measured so that every take of a sound is equally loud. Against a loud master playing at 60%, the loudest 60 ms of each lands at, in dB over the music:
   cannon -7, hits -7, menu -9, pickups and menus -3 to -5, missile -3, small explosion +1, your damage +2, big explosion +4, nova +5
   The hi-hat takes of `hit` and the light takes of `missile` are matched by how loud they sound instead (A-weighted), since they sit much higher than the takes before them,
   and are set 2 to 3 dB under those on purpose: they play many times a second. */
const TRIM = {
  shot: { CHUG: -1, TRIGGER: 4.6, DJENT: 3.4, 'TIGHT ZAP': 3.1 },
  missile: { 'PICK SLIDE': -3.8, WHOOSH: -4.9, FLARE: 1.3, CHIRP: 5.4, 'TWIN TICK': 6 },
  nova: { 'THE DROP': -9.4, SHOCKWAVE: -9.6 },
  hit: { CLICK: 0.7, CLANG: 3.2, 'MUTED CHIP': 12.1, HAT: 3.7, 'CHIP HAT': 5.5, PING: 3.7, 'SOFT BELL': 3.5,
    TICK: 1.9, SHAKER: 3, WOOD: 2.5, RIM: 5.4, DINK: 5.3, GLASS: 3.6, 'CHIP TICK': 10.9, ZIP: 6.1 },
  boom: { 'GATED SNARE': -8.3, BREAKDOWN: -7.7, 'BIT BURST': -5.8, 'DRY KICK': -6.8 },
  bigboom: { 'BASS DROP': -10.2, 'DOUBLE HIT': -9, COLLAPSE: -10.2 },
  hurt: { TRITONE: -3.8, STUTTER: -4.6 },
  charge: { RISER: -7.5 },
  beam: { 'OPEN STRING': -8.8 },
  coin: { 'FIFTH UP': 1.6, 'BLIP RUN': 6.4, 'MINOR CHIME': -4 },
  cell: { 'MINOR RISE': -3.8, 'POWER CHORD': -4.7 },
  warn: { 'HALF STEP': -7.3, SIREN: -9.8 },
  ice: { SPLINTER: 1 },
  gust: { HOWL: 1 },
  zap: { ARC: 0 },
  pop: { SHIMMER: 2 },
  clear: { ANTHEM: -9.4, 'SHORT STAB': -6.2 },
  lost: { 'DIVE BOMB': -9, 'TAPE STOP': -8.3 },
  ui: { TICK: 9.3, MUTE: 0.5 },
  ok: { 'STAB UP': -7.4, 'CHIP UP': -0.2 },
  no: { 'DEAD NOTE': -6, BUZZ: -2.9 },
  buy: { 'BOLT ON': -2.8, 'RIFF BUY': -8.9 },
};
/* how each sound pushes the music down: [dB, seconds held, seconds to come back]. The cannon and hits never do. */
const DUCK = { missile: [1.5, 0.05, 0.12], boom: [3, 0.06, 0.12], bigboom: [7, 0.3, 0.35], nova: [9, 0.6, 0.45], hurt: [5, 0.1, 0.18], charge: [2, 0.8, 0.1], beam: [4, 1.35, 0.2], warn: [4, 2.4, 0.4], clear: [6, 1.5, 0.6], lost: [9, 1, 0.8] };

/* ---------- the beat. A song is { bpm, beat0, drift }: beat0 is where its first beat falls, in seconds, and drift how far the beat has wandered
   from a steady tempo, in seconds, read every 2 s with the first reading at 2 s. Generated songs speed up and slow down by degrees. ---------- */
function wander(d, pos) {
  if (!d || d.length < 2) return 0;
  const x = Math.max(0, Math.min(d.length - 1, pos / 2 - 1)), i = Math.min(d.length - 2, Math.floor(x)); return d[i] + (d[i + 1] - d[i]) * (x - i);
}
/* the tempo at a point in the song */
const tempoAt = (song, pos) => song.bpm * (1 - (wander(song.drift, pos + 1) - wander(song.drift, pos - 1)) / 2);
/* the beat line by a point in the song, every `unit` sixteenths. `pick` is Math.round for the nearest line or Math.ceil for the next.
   Lines are counted from the start at the song's steady tempo; the wander is what shifts them. */
function beatLine(song, pos, unit, pick) { const step = unit * 15 / song.bpm, zero = song.beat0 + wander(song.drift, pos); return zero + pick((pos - zero) / step) * step; }
/* When sixteenth n of the song falls, counted from its first beat: the steady time, moved by the wander at that point. Bar b starts at sixteenth 16 * b. */
function lineTime(song, n) { const step = 15 / song.bpm; let t = song.beat0 + n * step; for (let i = 0; i < 6; i++) t = song.beat0 + wander(song.drift, t) + n * step; return t; }
/* how many lines, `unit` sixteenths apart, the song has passed by a point in it */
function lineIndex(song, pos, unit) { return Math.floor((pos - song.beat0 - wander(song.drift, pos)) / (unit * 15 / song.bpm) + 1e-6); }

/* ---------- engine. Works on a live or an offline audio context: a shared bus for the effects with soft clipping, a short gated room,
   music that ducks under the big hits, and one limiter over everything. ---------- */
const HOLD = 4; // samples per shift-register step, so slow noise stays gritty
const OSC = { sq: 'square', tri: 'triangle', saw: 'sawtooth', sin: 'sine' };
const HOUSE_LEVEL = 0.42; // the older voices were written for this level
const hz = f => Math.max(30, Math.min(20000, f));
const dB = x => Math.pow(10, x / 20);
const rand = a => (Math.random() * 2 - 1) * a;
const pair = x => Array.isArray(x) ? x : [x, x];
/* the key's low string, between G1 and F#2, where a down-tuned guitar would put it */
const lowRoot = key => 440 * Math.pow(2, (31 + (key + 5) % 12 - 69) / 12);

function Engine(ac) {
  const noise = {}, waves = {}, curves = {};
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const chain = (...ns) => { ns.reduce((a, b) => (a.connect(b), b)); return ns[0]; };
  const squash = (thr, knee, ratio, att, rel) => { const c = ac.createDynamicsCompressor(); c.threshold.value = thr; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = att; c.release.value = rel; return c; };
  const shaper = (curve, over) => { const w = ac.createWaveShaper(); w.curve = curve; if (over) w.oversample = '2x'; return w; };
  const shape = (key, n, fn) => curves[key] || (curves[key] = Float32Array.from({ length: n }, (_, i) => fn(i / (n - 1) * 2 - 1)));
  const drive = k => shape(k, 1024, x => Math.tanh(x * (1 + k * 30)) / Math.tanh(1 + k * 30));
  const crush = bits => { const lv = Math.pow(2, bits) - 1; return shape('b' + bits, 2048, x => Math.round((x + 1) / 2 * lv) / lv * 2 - 1); };
  function lfsr(short) {
    const steps = short ? 93 : 32767, buf = ac.createBuffer(1, steps * HOLD, ac.sampleRate), d = buf.getChannelData(0);
    let reg = 1;
    for (let s = 0; s < steps; s++) {
      const bit = (reg & 1) ^ ((reg >> (short ? 6 : 1)) & 1); reg = (reg >> 1) | (bit << 14);
      const val = reg & 1 ? 1 : -1; for (let h = 0; h < HOLD; h++) d[s * HOLD + h] = val;
    }
    return buf;
  }
  function white(chans, secs, env) {
    const buf = ac.createBuffer(chans, Math.ceil(ac.sampleRate * secs), ac.sampleRate);
    for (let c = 0; c < chans; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (env ? env(i / ac.sampleRate) : 1); }
    return buf;
  }
  function pulse(duty) {
    if (waves[duty]) return waves[duty];
    const n = 64, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return waves[duty] = ac.createPeriodicWave(re, im);
  }
  noise.n = lfsr(false); noise.nm = lfsr(true); noise.wn = white(1, 1); noise.wide = white(2, 2);

  const master = gain(1), bus = gain(1), tamed = gain(HOUSE_LEVEL), room = gain(1), duck = gain(1), limit = squash(-1.5, 0, 20, 0.001, 0.08), sag = gain(1);
  const soft = shape('soft', 2048, x => { const a = Math.abs(x); return Math.sign(x) * (a < 0.5 ? a : 0.5 + 0.4 * Math.tanh((a - 0.5) / 0.4)); });
  chain(bus, shaper(soft, true), limit, gain(0.91), master, ac.destination); tamed.connect(bus); // the last step takes back what the limiter's own make-up gain adds
  const ir = ac.createConvolver(); ir.buffer = white(2, 0.17, t => Math.exp(-t * 9) * Math.min(1, (0.17 - t) / 0.01)); chain(room, ir, gain(0.9), bus);
  const pocket = ac.createBiquadFilter(); pocket.type = 'peaking'; pocket.frequency.value = 2600; pocket.Q.value = 0.8; pocket.gain.value = -2; // leaves room where the cannon and hits live
  const musicIn = gain(0.6); chain(musicIn, duck, pocket, limit);
  /* duck amounts add up in dB / 24, stop at 12 dB, and turn into gain here, so overlapping hits never fight over the fader */
  chain(sag, shaper(shape('duck', 2049, x => x <= 0 ? 0 : dB(-Math.min(12, x * 24)) - 1)), duck.gain);

  function layer(v, m, t0, out) { // one layer of an older voice, the kind the sound lab keeps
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
    let node = src;
    const sweep = (type, fr, q) => {
      const f = ac.createBiquadFilter(); f.type = type; if (q) f.Q.value = q;
      f.frequency.setValueAtTime(hz(fr[0] * m.pitch), t); f.frequency.exponentialRampToValueAtTime(hz(fr[1] * m.pitch), end);
      node.connect(f); node = f;
    };
    if (v.lp) sweep('lowpass', v.lp);
    if (v.hp) sweep('highpass', v.hp);
    if (v.bp) sweep('bandpass', v.bp, v.q || 1.2);
    if (v.dist) { const ws = shaper(drive(v.dist)); node.connect(ws); node = ws; }
    if (v.bits) { const ws = shaper(crush(v.bits)); node.connect(ws); node = ws; }
    node.connect(g); g.connect(out); src.start(t); src.stop(end + 0.05);
  }

  function part(v, m, t0, out) { // one layer of a metal sound
    const u = v.s ? 15 / m.bpm : m.len, t = t0 + (v.t || 0) * u + (v.t0 || 0) * m.len, d = v.d * u, end = t + d, stop = end + (v.rel || 0.008);
    const tune = f => f * m.pitch, [f0, f1] = v.n != null ? pair(v.n).map(n => tune(m.root * Math.pow(2, n / 12))) : pair(v.f || 1000).map(tune);
    const peak = Math.max(0.0001, v.v * m.vol), g = gain(0);
    if (v.rise) { g.gain.setValueAtTime(peak * 0.03, t); g.gain.exponentialRampToValueAtTime(peak, end); }
    else {
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + (v.a || 0.0008));
      if (v.hold) g.gain.setValueAtTime(peak, t + d * v.hold);
      g.gain.exponentialRampToValueAtTime(peak * (v.sus || 0.001), end);
    }
    g.gain.linearRampToValueAtTime(0, stop);
    const isNoise = v.w === 'wn' || v.w === 'n' || v.w === 'nm';
    for (const side of v.wide && !isNoise ? [-1, 1] : [0]) {
      let node;
      /* guitars and pulses start at a random point in their wave, so two sides never line up and no two plays are quite alike. Drums always start clean. */
      const from = v.w === 'sin' || v.w === 'tri' || isNoise ? t : Math.max(0, t - Math.random() * 0.012);
      const sweep = (param, a, b, secs) => { param.setValueAtTime(a, from); if (a !== b) { param.setValueAtTime(a, t); param.exponentialRampToValueAtTime(b, Math.min(end, t + secs)); } };
      if (isNoise) {
        node = ac.createBufferSource(); node.buffer = v.w === 'wn' ? (v.wide ? noise.wide : noise.wn) : noise[v.w]; node.loop = true;
        if (v.w !== 'wn') sweep(node.playbackRate, f0 * HOLD / ac.sampleRate, f1 * HOLD / ac.sampleRate, d);
        node.start(t, Math.random() * node.buffer.duration * 0.9); node.stop(stop + 0.01);
      } else {
        const notes = v.ch || [0]; node = gain(1 / Math.sqrt(notes.length));
        for (const c of notes) {
          const o = ac.createOscillator(), k = Math.pow(2, c / 12);
          if (v.w === 'p12' || v.w === 'p25') o.setPeriodicWave(pulse(v.w === 'p12' ? 0.125 : 0.25)); else o.type = OSC[v.w] || 'sine';
          o.detune.value = side * (v.wide || 0) + (v.w === 'saw' ? rand(2) : 0);
          sweep(o.frequency, f0 * k, f1 * k, v.gl || d);
          if (v.w === 'fm') {
            const mod = ac.createOscillator(), mg = gain(0), i = v.i || [2, 0];
            sweep(mod.frequency, f0 * k * v.r, f1 * k * v.r, v.gl || d);
            mg.gain.setValueAtTime(i[0] * f0, from); mg.gain.linearRampToValueAtTime(i[1] * f0, end);
            mod.connect(mg); mg.connect(o.frequency); mod.start(from); mod.stop(stop + 0.01);
          }
          o.connect(node); o.start(from); o.stop(stop + 0.01);
        }
      }
      const filter = (type, f, q, amt) => {
        const b = ac.createBiquadFilter(), [a, z] = pair(f).map(hz); b.type = type; if (q) b.Q.value = q; if (amt) b.gain.value = amt;
        sweep(b.frequency, a, z, d); node.connect(b); node = b;
      };
      if (v.lp) filter('lowpass', v.lp);
      if (v.hp) filter('highpass', v.hp);
      if (v.bp) filter('bandpass', v.bp, v.q || 1.2);
      if (v.dist) { const ws = shaper(drive(v.dist), true); node.connect(ws); node = ws; }
      if (v.bits) { const ws = shaper(crush(v.bits)); node.connect(ws); node = ws; }
      if (v.cab) { const top = pair(v.cab[1]).map(f => f * (1 + rand(0.08))); filter('highpass', v.cab[0]); filter('peaking', 2100, 0.9, 4); filter('lowpass', top, 0.8); filter('lowpass', top, 0.6); }
      const pan = side ? side * 0.8 : v.pan || 0;
      if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
      node.connect(g);
    }
    g.connect(out); if (v.send && out === bus) { const s = gain(v.send); g.connect(s); s.connect(room); }
  }

  function dip(d, amount, t) {
    if (!d || !amount) return;
    const c = ac.createConstantSource(), x = d[0] * amount / 24, o = c.offset, end = t + d[1] + d[2];
    o.setValueAtTime(0, t); o.linearRampToValueAtTime(x, t + 0.006); o.setValueAtTime(x, t + d[1]); o.linearRampToValueAtTime(0, end);
    c.connect(sag); c.start(t); c.stop(end + 0.01);
  }
  function sample(buf, m, t) {
    const s = ac.createBufferSource(), g = gain(m.vol), d = buf.duration / m.pitch * Math.min(1, m.len), end = t + d;
    s.buffer = buf; s.playbackRate.value = m.pitch; s.connect(g); g.connect(bus);
    if (m.len < 1) { g.gain.setValueAtTime(m.vol, Math.max(t, end - 0.015)); g.gain.linearRampToValueAtTime(0, end); }
    s.start(t); s.stop(end + 0.01);
  }
  return {
    ac, bus, musicIn, master, tamed, layer, part, dip, sample,
    /* v is 0..100, with 70 as the level the set was made at. match, in dB, keeps it in step with a quieter or louder track */
    level(v, match) { bus.gain.value = v / 70 * dB(match || 0); },
    /* for rendering a sound to keep: skip the clipping and limiting, which the live mix does */
    dry() { bus.disconnect(); bus.connect(ac.destination); },
  };
}

/* Render one take to a buffer, ready to play. What a guitar or noise layer does changes a little each time, so a few copies of a busy sound keep it from repeating. */
const LEAD = 0.015; // silence in front, because guitars start swinging just before they are heard
function render(rate, id, name, bpm, key) {
  const parts = METAL[id][name], m = { bpm, root: lowRoot(key), pitch: 1, len: 1, vol: dB(TRIM[id][name] || 0) };
  const secs = Math.max(...parts.map(v => ((v.t || 0) + v.d) * (v.s ? 15 / bpm : 1) + (v.t0 || 0) + 0.03 + (v.send ? 0.2 : 0)));
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, E = Engine(new AC(2, Math.ceil((LEAD + secs) * rate), rate));
  E.dry(); for (const v of parts) E.part(v, m, LEAD, E.bus); return E.ac.startRendering();
}

return { PICKS, METAL, TRIM, DUCK, LEAD, Engine, render, wander, tempoAt, beatLine, lineTime, lineIndex, lowRoot, dB, rand, kick, crack, snare, chord, chug };
})();
