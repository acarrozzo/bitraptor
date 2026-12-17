'use strict';
/* Bit Raptor · audio: plays the music and the sound effects through one mix, on one beat.
   The effects themselves, and the mix, are in synth.js. Choose between takes in the sound lab, then name the winners in PICKS there.

   To add music, put MP3s in a music/ folder next to index.html and name them here. Empty slots stay silent.
   A mission can also name its own track with `music: 'key'` in data.js. */
const SONG = 'music/nescore.mp3';
const MUSIC = { title: SONG, hangar: '', mission: SONG, special: SONG, boss: SONG };
const MUSIC_LEVEL = 0.6;
/* What the sound lab measured for each song, so effects can land on its beat.
   key counts up from C, and is the one the effects are tuned to · loud is how far the song sits from the level the effects were made against, in dB
   beat0, drift: see beatLine in synth.js. drift is in milliseconds here. A song without an entry plays fine, but nothing locks to it. */
const SONGS = {
  /* NESCORE: E minor, 144 BPM easing up to 145, 2:43. The breakdown is at 1:33. */
  [SONG]: { bpm: TEMPO, key: 4, loud: -6.95, beat0: 0.2187,
    drift: [-42, -44, -46, -46, -46, -46, -45, -47, -49, -50, -50, -46, -45, -46, -45, -44, -44, -43, -43, -43, -43, -42, -41, -42, -42, -39, -39, -41, -42, -43, -41, -39, -39, -39, -39, -39, -39, -39, -38, -40, -42,
      -42, -43, -43, -42, -41, -41, -43, -46, -48, -51, -56, -60, -65, -70, -75, -81, -87, -99, -106, -114, -124, -129, -139, -153, -162, -175, -191, -206, -220, -233, -246, -267, -289, -313, -325, -342, -360, -377, -394, -411] },
};
for (const k in SONGS) SONGS[k].drift = SONGS[k].drift.map(v => v / 1000);

const { Sfx, Music } = (() => {
  const HOME = SONGS[SONG]; // the song the effects are tuned to
  let eng = null, muted = false;

  /* ---------- music ---------- */
  const files = {}, bufs = {};
  let key = null, want = '', cur = null; // cur is what is playing: { src, node, gain, t0, len }, or { src, el } when the browser won't hand over the file
  const fetchSong = src => files[src] || (files[src] = fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
  for (const src of new Set(Object.values(MUSIC))) if (src) fetchSong(src).catch(() => {});
  const decode = src => bufs[src] || (bufs[src] = fetchSong(src).then(data => new Promise((ok, no) => eng.ac.decodeAudioData(data, ok, no))));
  function stop() {
    const c = cur; cur = null; if (!c) return;
    if (c.el) { c.el.pause(); return; }
    const t = eng.ac.currentTime; c.gain.gain.setTargetAtTime(0, t, 0.015); c.node.stop(t + 0.1);
  }
  function start() {
    const src = want; if (!eng || !src || cur) return;
    decode(src).then(buf => {
      if (want !== src || cur) return; // something else was asked for while this loaded
      const node = eng.ac.createBufferSource(), gain = eng.ac.createGain(), t0 = eng.ac.currentTime + 0.03;
      node.buffer = buf; node.loop = true; node.connect(gain); gain.connect(eng.musicIn); node.start(t0); cur = { src, node, gain, t0, len: buf.duration };
    }, () => { // a page opened straight from disk can't read files, so the song plays through a plain audio element: no ducking and no beat
      if (want !== src || cur) return;
      const el = new Audio(src); el.loop = true; el.volume = MUSIC_LEVEL; el.muted = muted; cur = { src, el }; el.play().catch(() => {});
    });
  }
  /* The first beat line at or after t, in audio time, every `unit` sixteenth notes; null when no measured song is playing. */
  function line(t, unit) {
    const song = cur && cur.node && SONGS[cur.src]; if (!song) return null;
    const pos = (t - cur.t0) % cur.len; return t + Synth.beatLine(song, pos, unit, x => Math.ceil(x - 1e-6)) - pos;
  }

  /* ---------- effects ---------- */
  /* Each sound is rendered once, at the first click, then played back as a recording. That keeps a busy fight cheap on a phone.
     COPIES is how many to render of the sounds that repeat most; the rest get one. */
  const COPIES = { shot: 4, hit: 4, boom: 3, missile: 2, bigboom: 2, coin: 2 };
  /* Which beat line each sound waits for, in sixteenth notes. Half is a thirty-second, at most 0.05 s, for things you did or that were done to you.
     The boss alarm and the victory riff wait for the next full beat. Sounds not listed play at once. */
  const SNAP = { shot: 1, missile: 1, hit: 1, boom: 1, bigboom: 1, coin: 1, cell: 1, hurt: 0.5, nova: 0.5, lost: 0.5, charge: 0.5, beam: 0.5, warn: 4, clear: 4 };
  const GRACE = 0.012; // a line this recently gone still counts as now
  const SHOT_AHEAD = 0.022; // the cannon fires about a frame before its line, so its sound can be set to land exactly on it
  const bank = {}, live = {}, last = {}, turn = {}, early = {}; // early: when a sound was asked for before it had been rendered
  async function renderAll() {
    const menu = ['ok', 'ui', 'no', 'buy'], ids = menu.concat(Object.keys(Synth.PICKS).filter(id => !menu.includes(id)));
    for (const id of ids) if (Synth.METAL[id][Synth.PICKS[id]].length) for (let i = 0; i < (COPIES[id] || 1); i++) { // an empty take is a sound turned off
      try { const b = await Synth.render(eng.ac.sampleRate, id, Synth.PICKS[id], HOME.bpm, HOME.key); (bank[id] = bank[id] || []).push(b); } catch (e) { /* a sound that fails to build should never stop the game */ }
      if (!i && performance.now() - early[id] < 400) play(id); // the click that woke the sound still gets its own
    }
  }
  function init() {
    if (eng) { if (eng.ac.state !== 'running') eng.ac.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      eng = Synth.Engine(new AC()); levels(); renderAll(); start();
    } catch (e) { eng = null; }
  }
  function levels() {
    if (cur && cur.el) cur.el.muted = muted;
    if (eng) { eng.level(muted ? 0 : 70, HOME.loud); eng.musicIn.gain.value = muted ? 0 : MUSIC_LEVEL; }
  }
  function play(id) {
    if (!eng || muted) return; if (!bank[id]) { early[id] = performance.now(); return; }
    const now = eng.ac.currentTime + 0.004; let t = now;
    if (SNAP[id]) {
      const at = line(now - GRACE, SNAP[id]); if (at != null) t = Math.max(now, at);
      if (last[id] && t - last[id] < (at == null ? 0.055 : 0.03)) return; // one of each sound to a line
      last[id] = t;
    }
    const n = turn[id] = ((turn[id] || 0) + 1) % bank[id].length, s = eng.ac.createBufferSource(), g = eng.ac.createGain();
    s.buffer = bank[id][n]; g.gain.value = Synth.dB(Synth.rand(0.8)); s.connect(g); g.connect(eng.bus); s.start(t, Synth.LEAD);
    eng.dip(Synth.DUCK[id], 1, t); live[id] = g;
  }
  /* fade out the latest play of a long sound whose cause has just ended */
  function cut(id) { const g = live[id]; live[id] = null; if (g) g.gain.setTargetAtTime(0, eng.ac.currentTime, 0.02); }

  const Sfx = {
    init,
    setMuted(m) { muted = m; levels(); },
    boom(big) { play(big ? 'bigboom' : 'boom'); },
    beamOff() { cut('charge'); cut('beam'); },
  };
  for (const id in Synth.PICKS) if (!Sfx[id]) Sfx[id] = () => play(id);

  const Music = {
    play(k) {
      if (k === key) return; key = k;
      const src = MUSIC[k] || ''; if (src && src === want) return; // the same song carries on, so a boss arriving doesn't restart it
      want = src; stop(); start();
    },
    /* browsers only start audio after a click or key press; call this from those handlers */
    kick() { if (cur && cur.el && cur.el.paused) cur.el.play().catch(() => {}); else start(); },
    setMuted(m) { muted = m; levels(); },
    /* Seconds until the cannon should next fire to stay on the beat, for a cannon that has just fired; null when there is no beat to follow. */
    nextShot() {
      if (!eng || eng.ac.state !== 'running') return null;
      const from = eng.ac.currentTime + SHOT_AHEAD, at = line(from + 7.5 / TEMPO, 1); return at == null ? null : at - from;
    },
  };
  return { Sfx, Music };
})();
