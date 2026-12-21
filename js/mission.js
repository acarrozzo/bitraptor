'use strict';
/* Bit Raptor · mission: the flight sim. One Mission is one sortie: terrain, waves, weapons, boss, pickups, HUD.
   It never touches the save; main.js reads `result` and `stats` when the sortie ends. */
const BOOM_DUR = { s: 0.34, m: 0.46, l: 0.62 };
/* A boss's eye beam: seconds it charges (a guide line shows where it will land), seconds it fires, half-width in pixels, shield points per hit.
   The charge and beam sounds in audio.js are cut to these two lengths. */
const BEAM = { warm: 0.9, fire: 1.4, w: 5, dmg: 20 };
/* Things come up through the ice: seconds a crack takes to give way, and shield points to a ship sitting on it when it does. The crack sound in synth.js fits inside `warm`. */
const CRACK = { warm: 1, dmg: 10 };
/* Wind shoves the ship this many pixels to one side, and lets go when the gust ends. */
const WIND = 46;
/* An arm of the Kraken strikes straight across the screen: seconds of warning, seconds it lies there, half the height it covers, shield points. */
const STRIKE = { warm: 0.9, hit: 0.45, h: 7, dmg: 20 };
/* A Wisp hangs at the back and throws whole waves that are not there: seconds it stays if its row does not say, how many sixteenths of the song lie between its throws (32 is two bars),
   seconds between them when there is no song to count, and what it throws, in turn. In a throw, 'x' stands for the Wisp's own place across the screen and 'dir' for the side it is on. */
const WISP = { hold: 10, lines: 32, every: 3.3, casts: [['vee', 'x'], ['snake', 'dir', 6], ['dartwings', 3], ['swoop', 'dir', 5], ['wall', 'x'], ['squids', 3]] };
/* A tail spike: seconds in the air, seconds from the throw to the burst when there is no song to count a bar from, pixels between the spikes of one throw,
   shots in the ring it bursts into and their speed, and how near a burst costs the ship shield, in pixels and points. */
const SPIKE = { fly: 0.3, fuse: 1.6, gap: 36, n: 6, sp: 66, r: 9, dmg: 10 };
/* A sweep of glare: a band of light that crosses the screen, `half` pixels to each side of its middle. Inside it nothing casts a shadow and everything is a dark shape
   against the light, so a mirage and the real thing look the same there, and so do their shots. */
const GLARE = { half: 40 };
/* A gaze: half its width in pixels, seconds from the look to the flash where there is no song to count a line from, seconds the flash lasts,
   and seconds a ship caught in it is stone. */
const GAZE = { half: 30, warm: 1, flash: 0.22, stone: 1.2 };
/* A Falcon: seconds its shadow takes to cross the ground from top to bottom, then pixels a second as it comes up from behind. */
const FALCON = { cross: 1.25, sp: 250 };
/* A curtain of fire: pixels between its shots, half the width of the gap, how fast it falls, and how far to one side of the ship the gap opens, nearest and farthest. */
const CURTAIN = { step: 12, gap: 22, sp: 62, near: 40, far: 90 };
/* A boss that turns between phases: seconds the turn takes where there is no song to time it, and seconds it has to wait for the song's next bar line, on average. */
const TURN = { len: 2.4, wait: 0.8 };
/* How long a mission scripted to its song waits for the song, in seconds: load while it is still being fetched or unpacked, start when nothing says it is coming.
   say: how long the wait has to last before the screen mentions it. */
const WAIT = { start: 0.25, load: 20, say: 0.4 };

class Mission {
  constructor(def, T, lo, opts) {
    opts = opts || {};
    this.def = def; this.lo = lo; this.attract = !!opts.attract; this.wallet = opts.wallet || 0;
    this.seed = def.ter.seed; this.cols = VW / 8; this.R = Math.ceil(VH / 8) + 2;
    const a = mk(VW, this.R * 8), b = mk(VW, this.R * 8);
    this.tbuf = [a[0], b[0]]; this.tctx = [a[1], b[1]];
    this.T = T; this.art = getArt(T);
    this.rng = rng32(this.seed * 977 + 13);
    this.time = 0; this.t0 = 0; this.scroll = 0; this.sI = 0; this.rows = new Map(); this.drawnTop = Infinity;
    this.ev = 0; this.lv = def.lv; this.bsp = 0.9 + 0.1 * def.lv;
    /* shield is counted in units of 10 points: 10 units to start, +2 per plating level. A bullet costs 1, a collision or a boss's beam 2, ramming a boss 3. */
    this.maxSh = GEAR.shield.base + GEAR.shield.per * lo.plating;
    this.oc = 1 + overcharge(lo.overcharge || 0); this.pull = GEAR.magnet[lo.magnet || 0]; // what overcharge multiplies cannon damage by, and how far off a pickup starts flying in
    this.p = { x: VW / 2, y: VH * 0.82, vx: 0, cool: 0, scool: 0.5, sh: this.maxSh, inv: 0, dead: 0, hit: 0, aim: -Math.PI / 2, stone: 0 }; // aim: where the repeater points. stone: seconds left as stone
    this.pshots = []; this.msl = []; this.foes = []; this.eshots = []; this.booms = []; this.parts = []; this.floats = []; this.picks = []; this.clouds = []; this.cracks = []; this.arcs = []; this.spikes = [];
    this.gust = null; this.push = 0; this.snow = [];
    this.glare = null; this.sun = 1; this.swing = -1; this.dusk = null; // sun: which way shadows fall and how far, 1 as a rule. swing: when they began to swing. dusk: the sky dimming as the Core moves
    /* what falls: snow, or in a mission with `ash` flakes of ash, one in six of them still alight. They share everything but their colour and how fast they come down. */
    for (let i = 0; i < Math.round(90 * (def.snow || def.ash || 0)); i++) this.snow.push({ x: this.rng() * VW, y: this.rng() * VH, z: 0.4 + this.rng() * 0.6, lit: i % 6 === 0 });
    for (let i = 0; i < 4; i++) this.clouds.push({ x: this.rng() * VW, y: this.rng() * VH, k: i % 3, v: 1.6 + this.rng() * 0.7 });
    this.boss = null; this.phase = 'run'; this.pt = 0; this.result = null; this.banner = null;
    /* A mission scripted to its song (`sync` in data.js) runs on the song's clock, handed in as opts.clock. Its script is written in bars, and so are the moments in `sync`;
       they are turned into seconds of the song here, from the song's beat map. cue holds those moments: the warning, the boss settling in, the stretch that repeats while it lives,
       where the song cuts to when it dies, and how long after that cut the last blast should land. */
    const map = def.sync ? SONGS[MUSIC[def.music]] : null, bar = map ? b => Synth.lineTime(map, b * 16) : b => b * 1.62;
    this.script = def.sync ? def.script.map(e => [bar(e[0])].concat(e.slice(1))) : def.script;
    this.cue = def.sync ? { warn: bar(def.sync.warn), boss: bar(def.sync.boss), loop: def.sync.loop.map(bar), out: bar(def.sync.out), after: bar(def.sync.out + 1) - bar(def.sync.out),
      stages: (def.sync.stages || []).map(g => g && { via: g.via.map(bar), loop: g.loop.map(bar) }) } : null; // stages: the stretch a boss turns in, and the one that then repeats, for each phase after the first
    this.map = map; this.clock = def.sync && !this.attract && opts.clock || null; this.songT = 0; this.wait = 0; this.tuning = null; this.at = 0; this.flip = 0; this.faking = false; // at: seconds into the script, read once a frame
    this.stats = { kills: 0, total: 0, earned: 0, downed: {} }; // downed counts kills by enemy type, for the hangar's Intel files
    this.input = { x: VW / 2, y: VH * 0.82, ptr: false, kx: 0, ky: 0, fire: true, nova: false };
    this.shake = 0; this.novaT = 0; this.nx = 0; this.ny = 0; this.beam = null;
    if (!this.attract) this.say(def.special ? 'SPECIAL OP ' + def.tag : 'MISSION ' + def.tag, def.name, 2.8);
    this.syncTerrain();
  }
  fx(name, arg) { if (!this.attract) Sfx[name](arg); }
  say(top, main, dur) { this.banner = { top, main, t: dur }; }
  /* swap look in place: same scene, new art. A change of enemy drawing alone also lands here, as new art for the same theme. */
  setTheme(T) {
    const art = getArt(T); if (art === this.art) return;
    this.T = T; this.art = art;
    if (this.drawnTop !== Infinity) for (let r = this.drawnTop + this.R - 1; r >= this.drawnTop; r--) this.drawRow(r, false);
  }

  /* ---------- terrain: noise sampled per 8px cell into four height levels, drawn into a ring buffer as rows scroll in ---------- */
  levelRow(r) {
    let a = this.rows.get(r); if (a) return a;
    const cols = this.cols, k = 4.6 / VW * 8, th = this.def.ter.th; a = new Uint8Array(cols + 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * k, y = r * k;
      const n = 0.68 * vnoise(x, y, this.seed) + 0.32 * vnoise(x * 2.7 + 9.1, y * 2.7 + 3.3, this.seed + 5);
      a[c + 1] = n < th[0] ? 0 : n < th[1] ? 1 : n < th[2] ? 2 : 3;
    }
    this.rows.set(r, a); return a;
  }
  drawRow(r, spawn) {
    const R = this.R, y = mod(r, R) * 8, L = this.levelRow(r), up = this.levelRow(r - 1), dn = this.levelRow(r + 1), T = this.T, cols = this.cols;
    for (let ph = 0; ph < 2; ph++) {
      const x = this.tctx[ph];
      for (let c = 0; c < cols; c++) {
        const lv = L[c + 1]; x.drawImage(this.art.tiles[lv][ph], c * 8, y);
        const e = T.edges[lv]; if (!e) continue;
        if (e.t && up[c + 1] < lv) { x.fillStyle = e.t; x.fillRect(c * 8, y, 8, 1); }
        if (e.b && dn[c + 1] < lv) { const bh = e.bh || 1; x.fillStyle = e.b; x.fillRect(c * 8, y + 8 - bh, 8, bh); }
        if (e.s) { x.fillStyle = e.s; if (L[c] < lv) x.fillRect(c * 8, y, 1, 8); if (L[c + 2] < lv) x.fillRect(c * 8 + 7, y, 1, 8); }
      }
    }
    if (spawn !== false && mod(r, 3) === 1) for (let c = 1; c < cols - 1; c += 3) {
      if (L[c] === 3 && L[c + 1] === 3 && L[c + 2] === 3 && up[c] === 3 && up[c + 1] === 3 && up[c + 2] === 3 && dn[c] === 3 && dn[c + 1] === 3 && dn[c + 2] === 3 && hash2(c, r, this.seed + 99) < this.def.ter.tur)
        this.foe('sentry', { mode: 'ground', ground: true, x: c * 8 + 4, wy: r * 8 + 4, y: r * 8 + 4 + this.sI, fire: 1 + this.rng() * 1.5 });
    }
  }
  syncTerrain() {
    const si = Math.floor(this.scroll); this.sI = si; const rTop = Math.floor(-si / 8);
    if (this.drawnTop === Infinity) { for (let r = rTop + this.R - 1; r >= rTop; r--) this.drawRow(r); this.drawnTop = rTop; }
    while (this.drawnTop > rTop) { this.drawnTop--; this.drawRow(this.drawnTop); }
    if (this.rows.size > 160) { const lim = rTop + this.R + 3; for (const k of this.rows.keys()) if (k > lim) this.rows.delete(k); }
  }

  /* ---------- enemies ---------- */
  foe(type, o) {
    const D = FOE[type];
    const f = Object.assign({ type, x: -99, y: -99, t: 0, delay: 0, hp: D.flat ? D.hp : Math.ceil(D.hp * this.def.hp), hw: D.hw, hh: D.hh, flash: 0, fire: 1.5, ground: false, gone: false }, o);
    this.foes.push(f); this.stats.total++; return f;
  }
  /* A mirage: it looks like the enemy it copies, but it shimmers and casts no shadow. It can't touch the ship, what it fires can't either, and one hit takes it apart
     for nothing. It is not counted among the mission's enemies. */
  unreal(f) { f.mirage = true; f.hp = 0.01; this.stats.total--; }
  /* A crack opens under the ice, or a swirl in open water, and after CRACK.warm something comes up through it. `at` gives its place on the screen, and is asked only
     once the delay is over, so a run of cracks can follow the player. It drifts with the ground. lane draws the line a charge will take: 1 right, -1 left.
     On what it returns, `keep` stops a nova from sealing it, and `rock` is where a thrown boulder leaves from: the mark is then where it will land. */
  crack(delay, r, at, up, lane) { this.cracks.push({ delay, r, at, up, lane: lane || 0, t: 0, x: 0, wy: 0, open: false, seed: (this.rng() * 1e6) | 0 }); return this.cracks[this.cracks.length - 1]; }
  updateCracks(dt) {
    const p = this.p;
    for (const c of this.cracks) {
      if (c.delay > 0) { c.delay -= dt; if (c.delay > 0) continue; }
      if (c.at) {
        const [x, y] = c.at(); c.at = null; c.x = clamp(x, 16, VW - 16); c.wy = clamp(y, 26, VH - 18) - this.def.ter.speed * CRACK.warm - this.sI;
        c.wet = this.levelRow(Math.floor(c.wy / 8))[Math.floor(c.x / 8) + 1] < 2; this.fx('ice');
      }
      const y = c.wy + this.sI; c.t += dt; if (y > VH + 30) c.gone = true;
      if (c.open || c.t < CRACK.warm) continue;
      c.open = true; this.shake = Math.max(this.shake, 0.1); this.spark(c.x, y, 10); this.booms.push({ x: c.x, y, t: 0, k: c.r > 9 ? 'm' : 's' }); this.fx('boom', false);
      c.up(c.x, y);
      if (p.dead <= 0 && p.inv <= 0 && Math.hypot(p.x - c.x, p.y - y) < c.r + 4) { this.hurt(CRACK.dmg); p.inv = 0.5; }
    }
    this.cracks = this.cracks.filter(c => !c.gone);
  }
  /* whatever has not come up yet stays down */
  refreeze() { this.cracks = this.cracks.filter(c => c.open || c.keep); }
  /* wind: it builds, holds, then drops */
  blow(dir, secs) { this.gust = { dir, t: secs }; this.fx('gust'); }
  updateWind(dt) {
    if (this.gust) { this.gust.t -= dt; if (this.gust.t <= 0) this.gust = null; }
    this.push = lerp(this.push, this.gust ? this.gust.dir * WIND : 0, 1 - Math.exp(-dt * 2.6)); if (Math.abs(this.push) < 0.3) this.push = 0;
    for (const s of this.snow) { s.x = mod(s.x + (this.push * 7 + Math.sin(this.time + s.z * 20) * 14) * s.z * dt, VW); s.y = mod(s.y + ((this.def.ash ? 20 : 46) + this.def.ter.speed) * s.z * dt, VH); }
  }
  wave(kind, a, b, d, e) {
    const r = this.rng, quiet = () => this.lv === 1 && r() < 0.5;
    switch (kind) {
      /* a wave that is not there. 'mirage' makes all of it false and 'mix' every other one, taking turns over which half. The rest of the row is the wave itself. */
      case 'mirage': case 'mix': { const from = this.foes.length; this.wave(a, b, d, e); this.foes.slice(from).forEach((f, i) => { if (kind === 'mirage' || (i + this.flip) & 1) this.unreal(f); }); this.flip ^= 1; break; }
      /* every mirage on the screen comes apart at once */
      case 'dispel': for (const f of this.foes) if (f.mirage && !f.gone && f.delay <= 0) this.kill(f); break;
      /* a cloud of n beetles, weaving down from one side of the middle */
      case 'beetles': { const n = a || 10, dir = b || (r() < 0.5 ? -1 : 1), x0 = VW * (0.32 + 0.36 * r()); for (let i = 0; i < n; i++) this.foe('beetle', { mode: 'swarm', x0, dir, ox: (r() - 0.5) * 44, oy: -r() * 34, ph: r() * 6.28, delay: r() * 0.25, fire: 99 }); break; }
      /* a Wisp at a (0 to 1 across the screen), which stays b seconds. It drifts in at the back, and from there it throws: see `project`. */
      case 'wisp': { const x = VW * (a == null ? 0.2 + 0.6 * r() : a); this.foe('wisp', { mode: 'wisp', bx: x, x, y: -14, by: VH * (0.11 + 0.07 * r()), ph: r() * 6.28, hold: b || WISP.hold, cast: (r() * WISP.casts.length) | 0, ln: null, since: 9, fire: 99 }); break; }
      /* n Falcons. The first is on the ship's own line; the rest are anywhere. Each is a shadow first: see the 'falcon' mode. */
      case 'falcons': { const n = a || 1; for (let i = 0; i < n; i++) this.foe('falcon', { mode: 'falcon', x: i ? VW * (0.08 + 0.84 * r()) : clamp(this.p.x + (r() - 0.5) * 24, 14, VW - 14), y: -99, sy: -20, delay: i * 0.35, up: false, fire: 99 }); break; }
      /* a band of light crosses the screen from one side, taking b bars of the song */
      case 'glare': this.shine(a || 1, b || 2); break;
      /* the ground shakes, for a hit in the music */
      case 'jolt': if (!this.attract) this.shake = Math.max(this.shake, a || 0.3); break; // not behind the title or the hangar, where the mission is only a backdrop
      /* b credit chips fall in a row at a, and a repair cell with them unless d is 0 */
      case 'cache': { const x = VW * (a == null ? 0.5 : a), n = b || 4; for (let i = 0; i < n; i++) this.picks.push({ k: 'coin', x: x + (i - (n - 1) / 2) * 16, y: -6 - 5 * (i & 1), vx: 0, vy: 30 }); if (d !== 0) this.picks.push({ k: 'cell', x, y: -22, vx: 0, vy: 30 }); break; }
      case 'snake': { const n = b || 5; for (let i = 0; i < n; i++) this.foe('goblin', { mode: 'snake', dir: a || -1, delay: i * 0.32, fire: quiet() ? 99 : 0.9 + r() * 1.2 }); break; }
      case 'vee': { const cx = VW * (a == null ? 0.5 : a); for (let i = -2; i <= 2; i++) this.foe('goblin', { mode: 'vee', cx, ox: i * 17, oy: -Math.abs(i) * 12, fire: quiet() ? 99 : 1 + r() }); break; }
      case 'swoop': { const n = b || 4; for (let i = 0; i < n; i++) this.foe('goblin', { mode: 'swoop', dir: a || 1, delay: i * 0.26, fire: quiet() ? 99 : 1.1 + r() * 0.8 }); break; }
      case 'wall': { const gap = Math.round((a == null ? 0.5 : a) * 8); for (let i = 0; i < 9; i++) { if (Math.abs(i - gap) <= 1) continue; this.foe('goblin', { mode: 'fall', x: 24 + i * 34, fire: 99 }); } break; }
      case 'pair': this.foe('orc', { mode: 'pair', bx: VW * 0.27, hold: 6, ph: 0, fire: 1.4 }); this.foe('orc', { mode: 'pair', bx: VW * 0.73, hold: 6, ph: Math.PI, fire: 2 }); break;
      case 'strafe': { const dir = a || 1; this.foe('orc', { mode: 'strafe', dir, x: dir > 0 ? -14 : VW + 14, y: VH * 0.16, fire: 0.7 }); break; }
      case 'ogre': this.foe('ogre', { mode: 'ogre', cx: VW * (a == null ? 0.5 : a), hold: 7, fire: 2 }); break;
      case 'dartwings': { const n = a || 3; for (let i = 0; i < n; i++) this.foe('dartwing', { mode: 'dive', x: VW * (0.12 + 0.76 * r()), y: -12, vy: 60, delay: i * 0.3, fire: 99 }); break; }
      case 'squids': { const n = a || 3; for (let i = 0; i < n; i++) this.foe('squid', { mode: 'squid', x0: VW * (i + 1) / (n + 1), ph: r() * 6.28, delay: i * 0.45, fire: 1.2 + r() * 1.5 }); break; }
      /* each comes up level with the player, at one side, and charges across; they take turns at the two sides */
      case 'hammers': { const n = a || 1; for (let i = 0; i < n; i++) { const dir = (b || 1) * (i & 1 ? -1 : 1); this.crack(i * 0.7, 9, () => [dir > 0 ? 24 : VW - 24, this.p.y], (x, y) => this.foe('hammerhead', { mode: 'charge', dir, x, y, vx: 0, fire: 99 }), dir); } break; }
      /* a ring of goblins bursts from one big crack, opens out, then drops away */
      case 'hatch': { const n = d || 5; this.crack(0, 12, () => [VW * (a == null ? 0.5 : a), VH * (b || 0.35)], (x, y) => { for (let i = 0; i < n; i++) this.foe('goblin', { mode: 'hatch', cx: x, cy: y, x, y, ang: i / n * 6.283, fire: i & 1 ? 99 : 0.9 + r() }); }); break; }
      /* two jellyfish joined by a spark. b is the gap between them in pixels, d how fast the pair turns */
      case 'jellies': { const half = (b || 90) / 2, J = side => this.foe('jellyfish', { mode: 'jelly', cx: VW * (a == null ? 0.5 : a), half, side, spin: d || 0, y: -20, fire: 99 }), l = J(-1), m = J(1); l.mate = m; m.mate = l; break; }
      case 'owls': { const n = a || 2; for (let i = 0; i < n; i++) this.foe('snowOwl', { mode: 'owl', delay: i * 0.55, dir: (b || 1) * (i & 1 ? -1 : 1), bx: VW * (0.16 + 0.68 * (i + 0.5) / n), by: VH * (0.17 + 0.1 * (i & 1)), fire: 99 }); break; }
      case 'gust': this.blow(a || 1, b || 2.4); break;
      case 'scorpions': { const n = a || 2, dir = b || 1; for (let i = 0; i < n; i++) this.foe('scorpion', { mode: 'crawl', ground: true, dir, x: dir > 0 ? -12 - i * 34 : VW + 12 + i * 34, y: VH * (0.12 + 0.1 * i), fire: 1 + r() }); break; }
    }
  }
  /* A Wisp throws its next wave, all of it false. `src` on each one says whose it is. */
  project(w) {
    const c = WISP.casts[w.cast++ % WISP.casts.length], from = this.foes.length, arg = v => v === 'x' ? clamp(w.x / VW, 0.2, 0.8) : v === 'dir' ? (w.x < VW / 2 ? 1 : -1) : v;
    this.wave(c[0], arg(c[1]), arg(c[2]));
    for (const f of this.foes.slice(from)) { this.unreal(f); f.src = w; }
    w.since = 0; this.spark(w.x, w.y + 5, 5); this.fx('pop');
  }
  /* everything a Wisp threw goes when it does */
  snuff(w) { for (const f of this.foes) if (f.src === w && !f.gone) this.kill(f); }
  /* how long a bar of the song is just now, in seconds */
  barLen() { return this.map ? 240 / Synth.tempoAt(this.map, this.at) : 1.66; }
  shine(dir, bars) { this.glare = { dir, x: dir > 0 ? -GLARE.half : VW + GLARE.half, v: (VW + GLARE.half * 2) / (this.barLen() * bars) }; this.fx('gust'); }
  lit(x) { const g = this.glare; return !!g && Math.abs(x - g.x) < GLARE.half; }
  es(x, y, vx, vy) { if (this.eshots.length < 500) this.eshots.push({ x, y, vx, vy, fake: this.faking }); } // what a mirage fires is a mirage too
  esA(x, y, ang, sp) { this.es(x, y, Math.cos(ang) * sp, Math.sin(ang) * sp); }
  aim(x, y, sp) { const p = this.p; this.esA(x, y, Math.atan2(p.y - y, p.x - x), sp); }
  fan(x, y, n, spread, sp, aimed) {
    const p = this.p, base = aimed ? Math.atan2(p.y - y, p.x - x) : Math.PI / 2;
    for (let i = 0; i < n; i++) this.esA(x, y, base + (n > 1 ? (i - (n - 1) / 2) * spread / (n - 1) : 0), sp);
  }
  ring(x, y, n, sp, off) { for (let i = 0; i < n; i++) this.esA(x, y, (off || 0) + i / n * 6.283, sp); }
  foeFire(f) {
    const u = this.bsp, p = this.p, L = this.lv, rate = 1 / (0.85 + 0.15 * L);
    switch (f.type) {
      case 'goblin': this.aim(f.x, f.y + 3, 88 * u); f.fire = 99; break;
      case 'squid': this.ring(f.x, f.y, L >= 3 ? 8 : 6, 62 * u, f.t); f.fire = 2.6 * rate; break;
      case 'orc': this.es(f.x - 6, f.y + 7, 0, 120 * u); this.es(f.x + 6, f.y + 7, 0, 120 * u); f.fire = (f.mode === 'strafe' ? 0.55 : 1.25) * rate; break;
      case 'ogre': this.fan(f.x, f.y + 8, L >= 3 ? 5 : 3, L >= 3 ? 1.0 : 0.64, 100 * u, false); f.fire = 1.5 * rate; break;
      case 'sentry': if (f.y < p.y - 30) this.aim(f.x, f.y, 78 * u); f.fire = 2.3 * rate; break;
      case 'scorpion': if (f.y < p.y - 30) this.aim(f.x, f.y, 82 * u); f.fire = 1.8 * rate; break;
      default: f.fire = 99;
    }
  }
  credit(n, x, y) { this.stats.earned += n; if (x != null && n >= 100) this.floats.push({ x, y, t: 0, s: '+' + n }); }
  damage(f, d, x, y, quiet) {
    f.hp -= d; if (!quiet || ((this.time * 16) | 0) & 1) f.flash = 0.05;
    if (f.hp <= 0) this.kill(f); else if (!quiet) { this.spark(x, y, 2); this.fx('hit'); }
  }
  kill(f) {
    if (f.mirage) { f.gone = true; for (let i = 0; i < 6; i++) this.parts.push({ x: f.x + (this.rng() - 0.5) * f.hw * 2, y: f.y + (this.rng() - 0.5) * f.hh * 2, vx: (this.rng() - 0.5) * 30, vy: -20 - this.rng() * 40, t: 0, life: 0.25 + this.rng() * 0.3, k: -1 }); this.fx('pop'); return; }
    const D = FOE[f.type]; f.gone = true; this.stats.kills++; this.down(f.type);
    this.booms.push({ x: f.x, y: f.y, t: 0, k: D.boom, wy: f.ground ? f.y - this.sI : null });
    if (f.type === 'ogre') for (let i = 0; i < 4; i++) this.booms.push({ x: f.x + (this.rng() - 0.5) * 26, y: f.y + (this.rng() - 0.5) * 16, t: -0.08 * (i + 1), k: 'm' });
    this.spark(f.x, f.y, D.boom === 's' ? 5 : 10);
    this.credit(D.cr, f.x, f.y); this.fx('boom', D.boom === 'l');
    if (f.type === 'squid' && this.lv >= 2) this.ring(f.x, f.y, 6, 58 * this.bsp, f.t);
    if (D.coin) for (let i = 0; i < (D.coins || 1); i++) if (this.rng() < D.coin) this.drop('coin', f.x, f.y);
    if (D.cell && this.rng() < D.cell) this.drop('cell', f.x, f.y);
    if (f.type === 'wisp') this.snuff(f);
  }
  down(id) { this.stats.downed[id] = (this.stats.downed[id] || 0) + 1; }
  drop(k, x, y) { this.picks.push({ k, x, y, vx: (this.rng() - 0.5) * 50, vy: -30 - this.rng() * 30 }); }
  spark(x, y, n) {
    for (let i = 0; i < n; i++) { const a = this.rng() * 6.283, sp = 30 + this.rng() * 90; this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.2 + this.rng() * 0.3, k: 1 + (i % 2) }); }
  }

  /* ---------- boss ---------- */
  spawnBoss() {
    const D = BOSSES[this.def.boss];
    this.boss = { def: D, spr: this.def.boss, x: VW / 2, y: -D.hh - 12, hp: D.hp, max: D.hp, t: 0, t0: 0, flash: 0, phase: 0, pi: 0, pt: 1, stream: null, dying: 0, bt: 0, in: true,
      cx: VW / 2, ease: 0, move: null, out: false, fin: false, ghost: 0, armed: -1 }; // cx is the middle of its sway. move is a manoeuvre that has taken over: called each frame, true when it is done
    this.stats.total++;
    if (this.cue && this.clock) this.clock.loop(this.cue.loop[0], this.cue.loop[1]); // the song goes round its boss stretch for as long as the boss lives
  }
  /* how long a boss takes to fly in and settle, so one scripted to a song can leave early and arrive on its bar */
  flyIn() { const D = BOSSES[this.def.boss]; return (VH * D.y + D.hh + 12) / 42; }
  /* Seconds into the script: the song's own clock when the mission is scripted to it, the frame clock otherwise.
     A song that stops is given up on, and the mission carries on by the frame clock from where it was. */
  now() {
    if (!this.clock) return this.time - this.t0;
    const p = this.clock.pos(); if (p != null) { this.songT = p; return p; }
    this.t0 = this.time - this.songT; this.clock = null; return this.songT;
  }
  /* True while a mission scripted to its song waits for the song to start. Nothing moves until it does, so the ground lies under the same bar on every flight.
     A song still being fetched or unpacked is given WAIT.load seconds, and `tuning` is how much of it has arrived, 0 to 1, for the screen to say; any other, WAIT.start.
     Past that the mission flies without it, by the frame clock. */
  waiting(dt) {
    this.tuning = null;
    if (!this.clock || this.songT > 0 || this.clock.pos() != null) return false;
    const got = this.clock.loading();
    if ((this.wait += dt) > (got == null ? WAIT.start : WAIT.load)) { this.clock = null; return false; }
    this.tuning = got; return true;
  }
  /* The Kraken's head can't be hurt while it has an arm up, or one on the way. */
  guarded(b) { return !!b.def.arms && (b.armed !== b.phase || this.cracks.some(c => c.arm && !c.open) || this.foes.some(f => f.type === 'krakenArm' && !f.gone)); }
  /* the boss, when a shot can reach it: not while it is under the ice or faded out */
  openBoss() { const b = this.boss; return b && b.dying <= 0 && !b.out ? b : null; }
  bossOver(x, y, pad) { const b = this.openBoss(); return b && Math.abs(x - b.x) < b.def.hw + pad && Math.abs(y - b.y) < b.def.hh + pad; }
  hitBoss(d, x, y, quiet) {
    const b = this.openBoss(); if (!b || b.y < -b.def.hh) return;
    if (this.guarded(b)) { if (!quiet) { this.spark(x, y, 1); this.fx('hit'); } return; }
    b.hp -= d; if (!quiet || ((this.time * 16) | 0) & 1) b.flash = 0.05;
    /* a boss that turns between phases loses no more than the phase it is in: what is left of a hit that ends one is wasted */
    if (b.def.turn && b.phase < b.def.phases.length - 1) b.hp = Math.max(b.hp, b.max * (1 - (b.phase + 1) / b.def.phases.length));
    if (b.hp <= 0) {
      b.hp = 0; b.dying = 2.4; b.bt = 0; b.stream = null; b.move = null; b.ghost = 0; b.gaze = null; this.endBeam(); for (const f of this.foes) if (f.type === 'decoy' && !f.gone) this.kill(f); this.eshots.length = 0; this.cracks = this.cracks.filter(c => c.open); this.gust = null; this.stats.kills++; this.down(this.def.boss);
      this.spikes.length = 0; for (const f of this.foes) if (f.type === 'wisp') f.hold = Math.min(f.hold, f.t); // its spikes go with it, and a Wisp it called leaves
      /* scripted to a song: it stops repeating, cuts to its ending at the next bar line, and the boss's last blast waits for the downbeat after that */
      if (this.cue && this.clock) { const d = this.clock.leave(this.cue.out, 16); if (d != null) b.dying = d + this.cue.after; }
      this.credit(b.def.cr, b.x, b.y); this.say('', b.def.name + ' DOWN', 2.4);
    } else if (!quiet) { this.spark(x, y, 2); this.fx('hit'); }
  }
  bossStep(b, st) {
    const D = b.def, u = this.bsp, k = st[0], a = st[1], c = st[2], d = st[3], my = b.y + D.hh - 2;
    /* the plain volleys, from anywhere: the boss fires them from its own place, and each of its copies fires the same one, false */
    const volley = (x, y) => {
      if (k === 'fan') this.fan(x, y + D.hh - 2, a, c, (d || 95) * u, true);
      else if (k === 'ring') this.ring(x, y, a, (c || 80) * u, b.t);
      else for (const g of D.guns) this.es(x + g[0], y + g[1], 0, (a || 120) * u);
    };
    if (k === 'fan' || k === 'ring' || k === 'twin' || k === 'riddle') { this.faking = true; for (const f of this.foes) if (f.type === 'decoy' && !f.gone) { if (k === 'riddle') this.ring(f.x, f.y, a, (c || 78) * u, b.t); else volley(f.x, f.y); } this.faking = false; }
    switch (k) {
      case 'wait': b.pt = a; return;
      case 'fan': case 'ring': case 'twin': volley(b.x, b.y); break;
      case 'stream': b.stream = { t: a, rate: c || 0.12, acc: 0, fn: () => this.aim(b.x, my, (d || 130) * u) }; b.pt = a; return;
      case 'spiral': { let ang = b.t * 2; b.stream = { t: a, rate: c || 0.07, acc: 0, fn: () => { ang += 0.42; this.esA(b.x, b.y, ang, 85 * u); this.esA(b.x, b.y, ang + Math.PI, 85 * u); } }; b.pt = a; return; }
      /* a ring of n in which every other shot is a mirage; which half is real changes each time */
      case 'riddle': for (let i = 0; i < a; i++) { this.faking = !!((i + this.flip) & 1); this.esA(b.x, b.y, b.t + i / a * 6.283, (c || 78) * u); } this.faking = false; this.flip ^= 1; break;
      case 'beetles': this.wave('beetles', a); break;
      case 'wisp': if (this.foes.filter(f => f.type === 'wisp' && !f.gone).length < 2) this.wave('wisp', null, 8); break;
      case 'falcons': this.wave(c ? 'mix' : 'falcons', c ? 'falcons' : a, c ? a : undefined); break;
      case 'glare': this.shine(this.p.x < VW / 2 ? -1 : 1, 2); break; // it starts from the far side, so there is time to see it coming
      /* The eyes light and a column is marked down the screen, on the ship. One line of the song later it flashes, and a ship still in it turns to stone. */
      case 'gaze': b.gaze = { x: clamp(this.p.x, 12, VW - 12), half: a || GAZE.half, warm: this.map ? this.barLen() * this.beat(b) / 16 : GAZE.warm, t: 0, hit: false }; this.fx('charge'); break;
      /* a row of fire right across, with one gap to one side of the ship */
      case 'curtain': {
        const p = this.p, side = p.x < CURTAIN.far + 30 ? 1 : p.x > VW - CURTAIN.far - 30 ? -1 : this.rng() < 0.5 ? -1 : 1, gx = clamp(p.x + side * lerp(CURTAIN.near, CURTAIN.far, this.rng()), CURTAIN.gap + 6, VW - CURTAIN.gap - 6);
        for (let x = 4; x < VW; x += CURTAIN.step) if (Math.abs(x - gx) > CURTAIN.gap) this.es(x, my, 0, CURTAIN.sp * u);
        b.jolt = 0.2; break; }
      case 'split': b.move = this.split(b, D.copies[b.phase]); return;
      /* The tail throws a spikes: one at the player and the rest to either side. Each lands ahead of the player, far enough that the ground carries it down to the
         player's row as its time runs out. That time is one bar of the song, counted from the throw, so a throw on one line bursts on the same line of the next bar.
         With c set, every other spike is a mirage, and which half changes each time. */
      case 'spikes': {
        const tl = D.tail || [0, 0], p = this.p, fuse = this.cue ? this.cue.after : SPIKE.fuse, ride = this.def.ter.speed * (fuse - SPIKE.fly);
        for (let i = 0; i < a; i++) {
          const side = i ? Math.ceil(i / 2) * (i & 1 ? -1 : 1) * SPIKE.gap + (this.rng() - 0.5) * 10 : 0, y = clamp(p.y + (i ? (this.rng() - 0.5) * 44 : 0) - ride, VH * 0.3, VH - 20 - ride);
          this.spikes.push({ x0: b.x + tl[0], y0: b.y + tl[1], x: clamp(p.x + side, 12, VW - 12), wy: y - this.def.ter.speed * SPIKE.fly - this.sI, t: 0, fuse, fake: !!c && !!((i + this.flip) & 1), seed: this.rng() * 6.283 });
        }
        if (c) this.flip ^= 1; b.jolt = 0.2; this.fx('missile'); break; }
      case 'goblins': this.wave('snake', b.x < VW / 2 ? 1 : -1, a); break;
      case 'dartwings': this.wave('dartwings', a); break;
      case 'hammers': this.wave('hammers', a, b.x < VW / 2 ? 1 : -1); break;
      /* the boss drops its weight on the ice, and it gives way around the player, a ring of shot out of each hole */
      case 'slam': { b.jolt = 0.3; this.shake = 0.3; this.fx('boom', true); const L = this.lineLen(b);
        for (let i = 0; i < a; i++) { const ox = i ? (this.rng() - 0.5) * 150 : 0, oy = i ? (this.rng() - 0.5) * 60 : 0; this.crack(L ? this.onLine(L, i) : 0.15 + i * 0.4, 12, () => [this.p.x + ox, Math.max(VH * 0.5, this.p.y + oy)], (x, y) => this.ring(x, y, 6, 64 * u, this.rng() * 6)); }
        b.pt = L ? 0.25 : 0.6; return; }
      case 'owls': this.wave('owls', a, b.x < VW / 2 ? 1 : -1); break;
      case 'jellies': this.wave('jellies', 0.3 + 0.4 * this.rng(), 110, a); break;
      /* a scream: a ring of shot, and a wind that shoves the player away */
      case 'scream': this.ring(b.x, b.y, a, 74 * u, b.t); this.blow(this.p.x < b.x ? -1 : 1, c || 2); b.scream = 0.7; break;
      /* boulders land where the player was, and shatter */
      case 'lob': { const L = this.lineLen(b); for (let i = 0; i < a; i++) { const s = i & 1 ? 1 : -1, ox = i ? (this.rng() - 0.5) * 70 : 0; this.crack(L ? this.onLine(L, i) : i * 0.5, 11, () => [this.p.x + ox, this.p.y], (x, y) => this.ring(x, y, 5, 70 * u, this.rng() * 6)).rock = () => [b.x + s * D.hw * 0.8, b.y + D.hh * 0.6]; } b.pt = L ? 0.25 : 0.4; return; }
      case 'arms': if (b.armed === b.phase) { b.pt = 0.05; return; } b.armed = b.phase; this.raiseArms(b, a); b.pt = this.lineLen(b) ? 1 : 1.2; return; // on the beat: three of its lines, and once they are up this step is a line's rest
      case 'dive': case 'fade': case 'leap': b.move = this[k](b, u); return;
      /* The eye warms up, then fires. A boss on the beat warms up for two of its lines, so the beam itself starts on a line of the song. */
      case 'beam': { const warm = D.beat && this.map ? this.barLen() * this.beat(b) / 8 : BEAM.warm; b.beam = { warm, len: warm, t: BEAM.fire, w: 0 }; b.pt = warm + BEAM.fire; this.fx('charge'); return; }
    }
    b.pt = 0.25;
  }
  /* under the ice and after the player, showing only a fin, then up through it and home */
  dive(b, u) {
    let t = 0, stage = 0; const p = this.p; b.out = b.fin = true; this.shake = 0.2; this.fx('boom', false); this.spark(b.x, b.y, 14);
    return dt => {
      t += dt;
      if (stage === 0) {
        const tx = p.x, ty = clamp(p.y - 6, VH * 0.45, VH * 0.84), d = Math.hypot(tx - b.x, ty - b.y) || 1, v = Math.min(d / dt, 165); b.x += (tx - b.x) / d * v * dt; b.y += (ty - b.y) / d * v * dt;
        if (this.rng() < dt * 30) this.spark(b.x, b.y + 6, 1);
        if (t > 2 || (d < 12 && t > 0.8)) {
          stage = 1; const at = [b.x, b.y];
          this.crack(0, 27, () => at, (x, y) => { b.x = x; b.y = y; b.out = b.fin = false; stage = 2; t = 0; this.ring(x, y, 12, 78 * u, this.rng() * 6); this.shake = 0.35; this.fx('boom', true); }).keep = true; b.fin = false;
        }
      } else if (stage === 2 && t > 0.4) { b.y -= 120 * dt; if (b.y <= VH * b.def.y) { b.ease = 1.2; return true; } }
      return false;
    };
  }
  /* out of sight, then back somewhere else. A boss on the beat is gone and back in four of its lines, less a moment, so what it does next comes on the fourth. */
  fade(b) {
    let t = 0, gone = false; const L = this.lineLen(b), k = L ? (L * 4 - 0.06) / 1.6 : 1;
    return dt => {
      t += dt / k; b.ghost = t < 0.5 ? t / 0.5 : t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / 0.5); b.out = b.ghost > 0.5;
      if (!gone && t >= 0.5) { gone = true; const old = b.cx; do b.cx = VW * (0.2 + 0.6 * this.rng()); while (Math.abs(b.cx - old) < 70); b.x = b.cx; b.y = VH * (0.2 + 0.2 * this.rng()); }
      if (gone && t < 1.2 && this.rng() < dt * 24) this.spark(b.x + (this.rng() - 0.5) * 30, b.y + (this.rng() - 0.5) * 30, 1); // a glimmer where it is coming back
      if (t < 1.6) return false; b.ease = 1.2; b.t0 = b.t; return true;
    };
  }
  /* The boss and its n copies go out of sight together and come back in new places, the real one never where it was. Copies that were shot away are made good.
     `late` starts it already out of sight, for the end of a turn. A copy is a mirage that looks solid: it casts no shadow, and one hit takes it apart. */
  split(b, n, late) {
    let t = late ? 0.45 : 0, done = false;
    return dt => {
      t += dt; b.ghost = t < 0.45 ? t / 0.45 : Math.max(0, 1 - (t - 0.45) / 0.45); b.out = b.ghost > 0.5;
      if (!done && t >= 0.45) {
        done = true; for (const f of this.foes) if (f.type === 'decoy') f.gone = true;
        const all = n + 1, xs = Array.from({ length: all }, (_, i) => VW * (i + 1) / (all + 1)); let k; do k = (this.rng() * all) | 0; while (all > 1 && Math.abs(xs[k] - b.cx) < 1);
        b.cx = b.x = xs[k]; b.y = VH * b.def.y; b.t0 = b.t;
        xs.forEach((x, i) => { if (i === k) return; const f = this.foe('decoy', { mode: 'decoy', sx: x, x, y: b.y, fire: 99, solid: true }); this.unreal(f); });
        this.fx('pop');
      }
      if (t < 0.9) return false; b.ghost = 0; b.out = false; return true;
    };
  }
  /* how many sixteenths lie between a boss's actions in the phase it is in */
  beat(b) { const v = b.def.beat; return Array.isArray(v) ? v[Math.min(v.length - 1, b.phase)] : v; }
  /* seconds from one of a boss's lines to the next, where the song is now; 0 for a boss that is not on the beat */
  lineLen(b) { return b.def.beat && this.map ? this.barLen() * this.beat(b) / 16 : 0; }
  /* The delay that makes a crack open on a line of the song: the third line after now for the first, and one line later for each one after it.
     A crack takes CRACK.warm to open, and three lines is the first that leaves it that long at any tempo here. */
  onLine(L, i) { return Math.max(0, (3 + i) * L - CRACK.warm); }
  /* A boss with a `turn` reaches a new phase. It stops, everything it threw goes, and it can't be hurt until the turn is over. Scripted to a song, the song cuts to the quiet
     stretch for that phase at its next bar line, and the turn lasts until that stretch ends. */
  turn(b, ph) {
    const D = b.def, g = this.cue && this.cue.stages[ph] || null; let wait = TURN.wait;
    if (g && this.clock) { const d = this.clock.leave(g.via[0], 16); if (d != null) wait = d; }
    b.turning = { to: ph, g, wait, len: g ? g.via[1] - g.via[0] : TURN.len, t: 0, cut: false, x0: b.x, y0: b.y };
    b.stream = null; b.move = null; b.gaze = null; b.fin = false; b.out = true; b.ghost = 0; this.endBeam(); this.eshots.length = 0; this.spikes.length = 0; this.gust = null; this.glare = null;
    for (const f of this.foes) { if (f.type === 'wisp') f.hold = Math.min(f.hold, f.t); if (f.type === 'decoy' && !f.gone) this.kill(f); }
    this.shake = 0.35; this.spark(b.x, b.y, 18); this.fx('boom', true);
    if (D.turn === 'ashes') { for (let i = 0; i < 6; i++) this.booms.push({ x: b.x + (this.rng() - 0.5) * D.hw * 2, y: b.y + (this.rng() - 0.5) * D.hh * 2, t: -0.07 * i, k: i & 1 ? 'l' : 'm' }); this.say('', D.name + ' DOWN', 2.2); }
    if (D.swing === ph) { this.swing = this.time; this.dusk = { t: 0, len: wait + b.turning.len }; } // the Core moves: the sky dims and every shadow starts to swing
  }
  /* The turn itself. The song's own clock has the last word on when it ends, so the new phase starts on the music even if the game has dropped frames. Returns nothing: it ends itself. */
  turning(b, dt) {
    const u = b.turning, g = u.g, D = b.def; u.t += dt;
    if (g && this.clock) {
      const pos = this.clock.pos();
      if (pos != null && pos >= g.via[0] - 0.02 && pos < g.via[1]) u.wait = u.t + (g.via[1] - pos) - u.len; // while the song is in the quiet stretch, it says how long is left
      /* where the quiet stretch does not run into the one that repeats next, the song is cut across at the bar line that ends it */
      if (!u.cut && Math.abs(g.via[1] - g.loop[0]) > 0.01 && u.wait + u.len - u.t < this.barLen() / 2 && this.clock.leave(g.loop[0], 16) != null) u.cut = true;
    }
    const left = u.wait + u.len - u.t, q = clamp(u.t / 0.6, 0, 1);
    if (D.turn === 'ashes') { // it sinks where it fell, and its ash stirs as the time runs out
      b.y = lerp(u.y0, u.y0 + 10, q); if (left < this.barLen() && this.rng() < dt * (10 + 30 * (1 - left / this.barLen()))) this.parts.push({ x: b.x + (this.rng() - 0.5) * 22, y: b.y + 2, vx: (this.rng() - 0.5) * 14, vy: -30 - this.rng() * 50, t: 0, life: 0.3 + this.rng() * 0.4, k: 1 });
    } else { b.ghost = Math.max(b.ghost, q * 0.8); b.x = lerp(u.x0, VW / 2, q); b.y = lerp(u.y0, VH * D.y, q); } // it thins out and drifts to the middle
    if (left > 0) return;
    b.turning = null; b.out = false; b.phase = u.to; b.pi = 0; b.pt = 0; b.ease = 0; b.t0 = b.t; b.cx = VW / 2; b.loop = g ? g.loop : null;
    this.shake = 0.3; this.fx('boom', true);
    if (D.turn === 'ashes') {
      b.ghost = 0; b.x = u.x0; b.y = VH * D.y; b.ease = 1; this.spark(b.x, b.y, 26); this.booms.push({ x: b.x, y: b.y, t: 0, k: 'l' }); this.ring(b.x, b.y, 16, 74 * this.bsp, this.rng() * 6); this.say('WARNING', D.name + ' RISES', 2); b.pt = 0.8; // a ring of fire as it comes up, and a moment before it starts
    } else b.move = this.split(b, D.copies[b.phase], true);
  }
  /* a jump to the other side, which breaks the ice where it lands. A boss on the beat is in the air for two of its lines, so it comes down on one. */
  leap(b, u) {
    let t = 0; const x0 = b.x, y0 = b.y, L = this.lineLen(b), len = L ? L * 2 - 0.04 : 0.75; b.cx = VW * (b.cx < VW / 2 ? 0.7 : 0.3);
    return dt => {
      t += dt / len; const q = Math.min(1, t); b.x = lerp(x0, b.cx, q); b.y = lerp(y0, VH * b.def.y, q) - Math.sin(q * Math.PI) * 26; if (q < 1) return false;
      b.t0 = b.t; b.ease = 0.6; this.bossStep(b, ['slam', b.phase ? 3 : 2]); return true;
    };
  }
  /* arms come up at the two sides by turns, and rise one row at a time */
  raiseArms(b, n) {
    for (let i = 0; i < n; i++) {
      const dir = i & 1 ? -1 : 1, c = this.crack(i * 0.35, 13, () => [dir > 0 ? 22 : VW - 22, VH * (0.76 - 0.13 * i)], (x, y) => this.foe('krakenArm', { mode: 'arm', dir, x, y, y0: y, cd: 1.2 + i * 0.8, sc: 2 + this.rng() * 2, fire: 99, strike: null }));
      c.keep = c.arm = true;
    }
  }
  /* an arm follows the player's height a little, then locks its row, warns, and strikes across it */
  updateArm(f, dt) {
    const p = this.p, s = f.strike;
    if (s) {
      s.t += dt; if (s.t > STRIKE.warm && !s.hit) { s.hit = true; this.shake = Math.max(this.shake, 0.15); this.fx('boom', false); }
      if (s.hit && p.dead <= 0 && p.inv <= 0 && Math.abs(p.y - f.y) < STRIKE.h + 5) { this.hurt(STRIKE.dmg); p.inv = 0.6; }
      if (s.t > STRIKE.warm + STRIKE.hit) { f.strike = null; f.cd = 1.9 + this.rng() * 1.3; }
      return;
    }
    f.y = clamp(f.y + clamp(p.y - f.y, -16 * dt, 16 * dt), Math.max(40, f.y0 - 34), Math.min(VH * 0.79, f.y0 + 34));
    if (p.dead > 0) return; f.cd -= dt; f.sc -= dt;
    if (f.cd <= 0 && !this.foes.some(o => o !== f && o.strike && o.strike.t < 0.5)) f.strike = { t: 0, hit: false }; // they take turns
    else if (f.sc <= 0) { f.sc = 2 + this.rng(); this.aim(f.x, f.y - 8, 84 * this.bsp); }
  }
  /* A spike flies, sticks, and rides the ground down. When its time is up it bursts into a ring of shot, and costs a ship that is sitting on it.
     A false one comes apart into nothing. One that has ridden off the bottom of the screen just goes. */
  updateSpikes(dt) {
    const p = this.p;
    for (const s of this.spikes) {
      s.t += dt; const y = s.wy + this.sI;
      if (!s.in && s.t >= SPIKE.fly) { s.in = true; if (!s.fake) { this.spark(s.x, y, 3); this.fx('hit'); } }
      if (s.t < s.fuse) continue;
      s.dead = 1; if (y > VH + 8) continue;
      if (s.fake) { for (let i = 0; i < 5; i++) this.parts.push({ x: s.x + (this.rng() - 0.5) * 8, y: y + (this.rng() - 0.5) * 8, vx: (this.rng() - 0.5) * 30, vy: -20 - this.rng() * 40, t: 0, life: 0.25 + this.rng() * 0.3, k: -1 }); this.fx('pop'); continue; }
      this.booms.push({ x: s.x, y, t: 0, k: 's' }); this.spark(s.x, y, 6); this.fx('boom', false); this.shake = Math.max(this.shake, 0.1);
      this.ring(s.x, y, SPIKE.n, SPIKE.sp * this.bsp, s.seed);
      if (p.dead <= 0 && p.inv <= 0 && Math.hypot(p.x - s.x, p.y - y) < SPIKE.r + 4) { this.hurt(SPIKE.dmg); p.inv = 0.5; }
    }
    this.spikes = this.spikes.filter(alive);
  }
  endBeam() { const b = this.boss; if (b && b.beam) { b.beam = null; this.fx('beamOff'); } }
  /* the beam opens and closes over a few frames, and only what is drawn can hurt */
  updateBeam(b, dt) {
    const m = b.beam, p = this.p, e = b.def.eye || [0, 0];
    if (m.warm > 0) { m.warm -= dt; if (m.warm <= 0) { this.fx('beam'); this.shake = Math.max(this.shake, 0.2); } return; }
    m.t -= dt; if (m.t <= 0) { b.beam = null; return; }
    m.w = BEAM.w * clamp(Math.min((BEAM.fire - m.t) / 0.07, m.t / 0.16), 0.2, 1);
    if (p.dead <= 0 && p.inv <= 0 && p.y > b.y + e[1] && Math.abs(p.x - b.x - e[0]) < m.w + 3) { this.hurt(BEAM.dmg); p.inv = 0.6; }
  }
  /* a gaze: the mark stands for its warm-up, then the column flashes, and a ship in it then is stone */
  updateGaze(b, dt) {
    const g = b.gaze, p = this.p; g.t += dt;
    if (!g.hit && g.t >= g.warm) {
      g.hit = true; this.fx('zap'); this.shake = Math.max(this.shake, 0.12);
      if (p.dead <= 0 && Math.abs(p.x - g.x) < g.half + 3 && p.y > b.y) { p.stone = GAZE.stone; this.floats.push({ x: p.x, y: p.y - 12, t: 0, s: 'STONE' }); this.fx('ice'); }
    }
    if (g.t >= g.warm + GAZE.flash) b.gaze = null;
  }
  updateBoss(dt) {
    const b = this.boss, D = b.def, p = this.p;
    b.t += dt; if (b.flash > 0) b.flash -= dt;
    /* the stretch of the song its phase repeats: asked for until the song takes it, since a cut that is still on its way has to land first */
    if (b.loop && b.dying <= 0 && this.clock && this.clock.loop(b.loop[0], b.loop[1])) b.loop = null;
    if (b.dying > 0) {
      /* scripted to a song: once the song has cut to its ending, its own clock says when the last blast is due, so the blast lands on the music even if the game has dropped frames */
      if (this.cue && this.clock && !this.clock.cutting()) { const pos = this.clock.pos(), due = this.cue.out + this.cue.after; if (pos != null && pos >= this.cue.out - 0.02 && pos < due) b.dying = due - pos + dt; }
      b.dying -= dt; b.bt -= dt; b.y += 6 * dt;
      if (b.bt <= 0) { b.bt = 0.1; this.booms.push({ x: b.x + (this.rng() - 0.5) * D.hw * 2.2, y: b.y + (this.rng() - 0.5) * D.hh * 2.2, t: 0, k: this.rng() < 0.3 ? 'l' : 'm' }); this.fx('boom', false); this.shake = Math.max(this.shake, 0.12); }
      if (b.dying <= 0) {
        for (let i = 0; i < 7; i++) this.booms.push({ x: b.x + (this.rng() - 0.5) * D.hw * 2, y: b.y + (this.rng() - 0.5) * D.hh * 2, t: -0.05 * i, k: 'l' });
        for (let i = 0; i < 8; i++) this.drop('coin', b.x + (this.rng() - 0.5) * D.hw * 1.6, b.y);
        this.drop('cell', b.x, b.y); this.spark(b.x, b.y, 30); this.fx('boom', true); this.shake = 0.5;
        if (this.def.shard) this.picks.push({ k: 'shard', x: b.x, y: b.y, vx: 0, vy: 0, t: 0 }); // a Shard Guardian leaves a Core Shard
        this.boss = null; this.phase = 'clear'; this.pt = 3.6; this.say('', 'MISSION COMPLETE', 3.6); this.fx('clear');
      }
      return;
    }
    const hy = VH * D.y;
    /* it flies in at a steady pace; scripted to a song, where it is depends on how far off its bar is, so it settles on the bar whatever the frame rate */
    if (b.in) { b.y = this.cue && this.at < this.cue.boss ? Math.min(hy, hy - 42 * (this.cue.boss - this.at)) : Math.min(hy, b.y + 42 * dt); if (b.y >= hy) { b.in = false; b.t0 = b.t; } }
    else {
      if (b.turning) { this.turning(b, dt); return; }
      const ph = Math.min(D.phases.length - 1, Math.floor((1 - b.hp / b.max) * D.phases.length + 1e-6));
      if (ph !== b.phase && D.turn) { this.turn(b, ph); return; }
      if (ph !== b.phase) { b.phase = ph; b.pi = 0; b.pt = 0.9; b.stream = null; if (b.move) { b.move = null; b.out = b.fin = false; b.ghost = 0; b.ease = 1.2; } this.endBeam(); this.shake = 0.25; this.spark(b.x, b.y, 14); this.booms.push({ x: b.x, y: b.y, t: 0, k: 'l' }); this.fx('boom', true); }
      const tt = b.t - b.t0;
      const sx = b.cx + Math.sin(tt * (0.55 + 0.2 * ph)) * VW * D.sway, sy = hy + Math.sin(tt * 0.9) * 6;
      if (b.scream > 0) b.scream -= dt;
      if (b.move) { if (b.move(dt)) b.move = null; }
      else if (b.ease > 0) { b.ease -= dt; const k = 1 - Math.exp(-dt * 5); b.x = lerp(b.x, sx, k); b.y = lerp(b.y, sy, k); } else { b.x = sx; b.y = sy; }
      if (b.jolt > 0) { b.jolt -= dt; b.y += Math.sin(clamp(b.jolt / 0.3, 0, 1) * Math.PI) * 9; }
      if (b.stream) { const s = b.stream; s.t -= dt; s.acc += dt; while (s.acc >= s.rate) { s.acc -= s.rate; s.fn(); } if (s.t <= 0) b.stream = null; }
      if (b.beam) this.updateBeam(b, dt);
      if (b.gaze) this.updateGaze(b, dt);
      b.pt -= dt;
      let go = b.pt <= 0 && !b.stream && !b.beam && !b.move && p.dead <= 0;
      /* a boss with a `beat` acts only as a line of its song arrives, that many sixteenths apart, so every step of its attack lands on the music.
         Without the song it keeps the same pace, counted off the song's beat map by the frame clock. */
      if (D.beat && this.map) { const every = this.beat(b), n = this.clock ? this.clock.line(every) : Synth.lineIndex(this.map, this.at, every); if (n != null) { go = go && n !== b.ln; b.ln = n; } }
      if (go) { const seq = D.phases[ph]; this.bossStep(b, seq[b.pi % seq.length]); b.pi++; }
    }
    if (!b.out && p.dead <= 0 && p.inv <= 0 && Math.abs(p.x - b.x) < D.hw + 4 && Math.abs(p.y - b.y) < D.hh + 5) { this.hurt(30); p.inv = 0.8; p.y += 14; }
  }

  /* ---------- player ---------- */
  hurt(d) {
    const p = this.p; if (this.phase === 'clear' || p.dead > 0) return;
    p.sh -= d; p.hit = 0.12; this.shake = Math.max(this.shake, 0.18); this.fx('hurt');
    if (p.sh <= 0) {
      p.sh = 0; p.dead = 2.2; this.beam = null; this.booms.push({ x: p.x, y: p.y, t: 0, k: 'l' });
      for (let i = 0; i < 4; i++) this.booms.push({ x: p.x + (this.rng() - 0.5) * 22, y: p.y + (this.rng() - 0.5) * 22, t: -0.1 * (i + 1), k: 'm' });
      this.spark(p.x, p.y, 14); this.fx('boom', true); this.shake = 0.5;
      if (!this.attract) { this.say('', 'SHIP LOST', 2.2); this.fx('lost'); }
    } else this.booms.push({ x: p.x + (this.rng() - 0.5) * 8, y: p.y - 4, t: 0, k: 's' });
  }
  nova() {
    const p = this.p, lo = this.lo; if (lo.nova <= 0 || this.novaT > 0 || p.dead > 0) return;
    lo.nova--; this.novaT = 0.6; this.nx = p.x; this.ny = p.y; this.shake = 0.4; this.fx('nova');
    for (const f of this.foes) if (!f.gone && f.delay <= 0 && f.y > -10) this.damage(f, GEAR.nova.d, f.x, f.y, true);
    this.hitBoss(GEAR.nova.d, p.x, p.y, true);
    this.refreeze(); this.eshots.length = 0; this.spikes.length = 0; this.endBeam();
  }
  /* weapon numbers come from GEAR in data.js. A reload timer keeps its leftover, so a weapon fires at exactly its listed rate at any frame rate. */
  fireCannon() {
    const p = this.p, g = GEAR.cannon, v = g.lv[clamp(this.lo.cannon, 1, g.lv.length) - 1];
    /* every bolt flies straight up; upgrades add bolts inside the ship's own width instead of fanning out */
    for (const dx of v.x) this.pshots.push({ x: p.x + dx, y: p.y - 7, vx: 0, vy: -g.speed, d: v.d * this.oc, k: 0 });
    p.cool += v.cool; this.fx('shot');
  }
  fireSecondary(dt) {
    const p = this.p, lo = this.lo, a = lo.active, L = a ? lo.sec[a] : 0; if (!L) return;
    const g = GEAR[a], v = g.lv[L - 1];
    if (a === 'lance') {
      const w = v.w, dps = v.dps; this.beam = { x: p.x, y: p.y - 9, w };
      for (const f of this.foes) {
        if (f.delay > 0 || f.gone || f.y > p.y || f.y < -4 || Math.abs(f.x - p.x) >= f.hw + w) continue;
        this.damage(f, dps * dt, f.x, f.y, true); if (this.rng() < 0.25) this.spark(f.x + (this.rng() - 0.5) * f.hw, f.y + f.hh, 1);
      }
      const b = this.openBoss();
      if (b && b.y < p.y && Math.abs(b.x - p.x) < b.def.hw + w) { this.hitBoss(dps * dt, p.x, b.y + b.def.hh, true); if (this.rng() < 0.3) this.spark(p.x, b.y + b.def.hh, 1); }
      return;
    }
    if (a === 'talon') { this.talon(g, v, L, dt); return; }
    p.scool -= dt; if (p.scool > 0) return;
    if (a === 'flail') { if (this.flail(v)) { p.scool += v.cool; this.fx('zap'); } else p.scool = 0.08; return; }
    if (a === 'seek') {
      if (!this.boss && !this.foes.some(f => f.delay <= 0 && !f.gone && f.y > 0 && f.y < p.y)) { p.scool = 0.15; return; }
      p.scool += v.cool;
      for (let i = 0; i < v.pairs; i++) { const o = 7 + i * 5, vx = 18 + i * 34; this.msl.push({ x: p.x - o, y: p.y, vx: -vx, vy: -40, sm: 0, d: v.d }, { x: p.x + o, y: p.y, vx, vy: -40, sm: 0, d: v.d }); }
      this.fx('missile');
    } else if (a === 'scat') {
      p.scool += v.cool;
      for (let i = 0; i < v.n; i++) { const ang = -Math.PI / 2 + (i - (v.n - 1) / 2) * v.spread / (v.n - 1); this.pshots.push({ x: p.x, y: p.y - 6, vx: Math.cos(ang) * g.speed, vy: Math.sin(ang) * g.speed, d: v.d, k: 1 }); }
    }
  }
  /* The repeater turns to face the nearest enemy, wherever it is, and fires straight at it once it is nearly lined up. Its bolts do not home, and it takes time to swing round,
     so it is one target at a time. It is the one weapon a mirage can't draw: it never turns to face one. With nothing to shoot it faces forward and holds fire. */
  talon(g, v, L, dt) {
    const p = this.p, b = this.openBoss(); let best = null, bd = 1e9;
    for (const f of this.foes) { if (f.delay > 0 || f.gone || f.mirage || f.y < 2 || f.y > VH || f.x < 0 || f.x > VW) continue; const far = Math.hypot(f.x - p.x, f.y - p.y); if (far < bd) { bd = far; best = f; } }
    if (b && b.y > 0 && !this.guarded(b)) { const far = Math.hypot(b.x - p.x, b.y - p.y); if (far < bd) { bd = far; best = b; } }
    const want = best ? Math.atan2(best.y - p.y, best.x - p.x) : -Math.PI / 2, turn = g.turn[L - 1] * dt;
    let off = want - p.aim; off -= Math.round(off / 6.2832) * 6.2832; p.aim += clamp(off, -turn, turn);
    p.scool -= dt; if (p.scool > 0) return;
    if (!best || Math.abs(off) > 0.22) { p.scool = 0; return; }
    p.scool += v.cool; this.pshots.push({ x: p.x + Math.cos(p.aim) * 6, y: p.y + Math.sin(p.aim) * 6, vx: Math.cos(p.aim) * g.speed, vy: Math.sin(p.aim) * g.speed, d: v.d, k: 2 });
  }
  /* An arc to the nearest enemy in reach, whichever way that is, which then jumps on to others. Returns false with nothing in reach. */
  flail(v) {
    const p = this.p, hit = new Set(), pts = [[p.x, p.y - 8]], b = this.openBoss(); let x = p.x, y = p.y - 8, reach = GEAR.flail.reach, d = v.d;
    for (let h = 0; h <= v.hops; h++) {
      let best = null, bd = reach, bx = 0, by = 0;
      for (const f of this.foes) { if (f.delay > 0 || f.gone || hit.has(f) || f.y < 0 || f.y > VH) continue; const far = Math.hypot(f.x - x, f.y - y); if (far < bd) { bd = far; best = f; bx = f.x; by = f.y; } }
      if (b && b.y > 0 && !hit.has(b) && !this.guarded(b)) { const qx = clamp(x, b.x - b.def.hw, b.x + b.def.hw), qy = clamp(y, b.y - b.def.hh, b.y + b.def.hh), far = Math.hypot(qx - x, qy - y); if (far < bd) { bd = far; best = b; bx = qx; by = qy; } }
      if (!best) break;
      hit.add(best); pts.push([bx, by]); x = bx; y = by; reach = v.jump;
      if (best === b) this.hitBoss(d, bx, by); else this.damage(best, d, bx, by);
      d *= GEAR.flail.fall; // the arc is weaker at every jump
    }
    if (hit.size) this.arcs.push({ pts, t: 0, seed: (this.rng() * 1e6) | 0 });
    return hit.size > 0;
  }
  updatePlayer(dt) {
    const p = this.p, I = this.input, lo = this.lo;
    this.beam = null;
    if (p.dead > 0) {
      p.dead -= dt;
      if (p.dead <= 0) { if (this.attract) { p.dead = 0; p.sh = this.maxSh; p.inv = 2; p.x = VW / 2; p.y = VH * 0.82; p.vx = 0; } else { p.dead = 0.001; this.result = 'dead'; } }
      return;
    }
    if (p.inv > 0) p.inv -= dt;
    if (p.hit > 0) p.hit -= dt;
    /* turned to stone: it can't move or fire until it wears off. A nova still goes. */
    if (p.stone > 0) { p.stone -= dt; p.cool = Math.max(0, p.cool - dt); if (I.nova) { I.nova = false; this.nova(); } return; }
    if (this.attract) {
      let tg = null, best = -1e9;
      for (const f of this.foes) { if (f.delay > 0 || f.gone || f.y < 4 || f.y > p.y - 12) continue; const sc = (f.ground ? 0 : 1000) + f.y; if (sc > best) { best = sc; tg = f; } }
      let tx = tg ? tg.x : VW / 2 + Math.sin(this.time * 0.6) * VW * 0.28, dodge = 0;
      for (const e of this.eshots) { const dy = p.y - e.y; if (dy > -6 && dy < 64) { const dx = p.x - e.x; if (Math.abs(dx) < 13) dodge += (dx >= 0 ? 1 : -1) * (1.2 - dy / 64); } }
      if (dodge) tx = p.x + clamp(dodge, -1, 1) * 40;
      tx = clamp(tx, 12, VW - 12);
      p.vx = lerp(p.vx, clamp((tx - p.x) * 7, -150, 150), 1 - Math.exp(-dt * 9)); p.x += p.vx * dt;
      p.y = lerp(p.y, VH * 0.8 + Math.sin(this.time * 0.8) * VH * 0.05, 1 - Math.exp(-dt * 3));
      p.sh = Math.min(this.maxSh, p.sh + 6 * dt);
    } else if (I.kx || I.ky) { p.x += (I.kx * 165 + this.push * 1.7) * dt; p.y += I.ky * 145 * dt; I.ptr = false; }
    else if (!I.ptr) p.x += this.push * 1.7 * dt;
    else { const f = 1 - Math.exp(-dt * 16); p.x = lerp(p.x, I.x + this.push, f); p.y = lerp(p.y, I.y, f); }
    p.x = clamp(p.x, 9, VW - 9); p.y = clamp(p.y, 22, VH - 12);
    if (this.attract || I.fire) { p.cool -= dt; if (p.cool <= 0) this.fireCannon(); this.fireSecondary(dt); }
    else p.cool = Math.max(0, p.cool - dt);
    if (I.nova) { I.nova = false; this.nova(); }
  }

  /* ---------- script ---------- */
  director() {
    const S = this.script, t = this.at;
    while (this.ev < S.length && t >= S[this.ev][0]) { const e = S[this.ev++]; this.wave(e[1], e[2], e[3], e[4], e[5]); }
    if (this.ev < S.length || this.phase !== 'run') return;
    const end = S[S.length - 1][0];
    if (this.attract) { if (t > end + 8) { this.t0 = this.time; this.ev = 0; } return; }
    if (this.p.dead > 0) return;
    if (this.def.boss) {
      if (this.cue ? t >= this.cue.warn : t > end + 6) { this.phase = 'warn'; this.pt = 3; this.say('WARNING', BOSSES[this.def.boss].name + ' INBOUND', 3); this.fx('warn'); }
    } else if (t >= this.def.survive) {
      this.phase = 'clear'; this.pt = 3.6; this.eshots.length = 0;
      for (const f of this.foes) { if (f.delay > 0 || f.y < -10) { f.gone = true; continue; } f.gone = true; this.booms.push({ x: f.x, y: f.y, t: -this.rng() * 0.4, k: 'm', wy: f.ground ? f.y - this.sI : null }); }
      this.say('', 'MISSION COMPLETE', 3.6); this.fx('clear');
    }
  }

  update(dt) {
    const p = this.p;
    if (this.waiting(dt)) return;
    this.time += dt; this.scroll += this.def.ter.speed * dt; this.syncTerrain();
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.shake > 0) this.shake -= dt;
    if (this.novaT > 0) this.novaT -= dt;
    this.at = this.now(); this.director();
    /* the boss comes three seconds after its warning, or, scripted to a song, in time to settle on its bar */
    if (this.phase === 'warn') { this.pt -= dt; if (this.cue ? this.at >= this.cue.boss - this.flyIn() : this.pt <= 0) { this.spawnBoss(); this.phase = 'boss'; } }
    else if (this.phase === 'clear') { this.pt -= dt; if (this.pt <= 0 && !this.result) this.result = 'clear'; }
    if (this.glare) { const g = this.glare; g.x += g.dir * g.v * dt; if (g.x < -GLARE.half - 4 || g.x > VW + GLARE.half + 4) this.glare = null; }
    if (this.dusk) { this.dusk.t += dt; if (this.dusk.t >= this.dusk.len) this.dusk = null; }
    /* once the Core has moved, every shadow swings from one side to the other and back, once in four bars, and falls farther than it did */
    if (this.swing >= 0) { const t = this.time - this.swing; this.sun = Math.cos(t * 6.2832 / (this.barLen() * 4)) * (1 + 1.3 * Math.min(1, t / 2)); }
    this.updateWind(dt); this.updatePlayer(dt); this.updateCracks(dt); this.updateSpikes(dt);
    if (this.boss) this.updateBoss(dt);

    for (const s of this.pshots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y < -8 || s.y > VH + 8 || s.x < -8 || s.x > VW + 8) { s.dead = 1; continue; }
      let hit = false;
      for (const f of this.foes) { if (f.delay > 0 || f.gone) continue; if (Math.abs(s.x - f.x) < f.hw + 1 && Math.abs(s.y - f.y) < f.hh + 3) { this.damage(f, s.d, s.x, s.y); hit = true; break; } }
      if (!hit && this.bossOver(s.x, s.y, 1)) { this.hitBoss(s.d, s.x, s.y); hit = true; }
      if (hit) s.dead = 1;
    }
    for (const m of this.msl) {
      m.vy = Math.max(-GEAR.seek.speed, m.vy - 460 * dt);
      let tx = null, bd = 1e9;
      for (const f of this.foes) { if (f.delay > 0 || f.gone || f.y > m.y || f.y < 0) continue; const d = Math.abs(f.x - m.x) + (m.y - f.y) * 0.5; if (d < bd) { bd = d; tx = f.x; } }
      const b = this.openBoss(); if (b && b.y < m.y && !this.guarded(b)) { const d = Math.abs(b.x - m.x) + (m.y - b.y) * 0.5; if (d < bd) { bd = d; tx = b.x; } }
      m.vx = lerp(m.vx, tx != null ? clamp((tx - m.x) * 4, -120, 120) : 0, 1 - Math.exp(-dt * 5));
      m.x += m.vx * dt; m.y += m.vy * dt; m.sm -= dt;
      if (m.sm <= 0) { m.sm = 0.035; this.parts.push({ x: m.x, y: m.y + 4, vx: 0, vy: 26, t: 0, life: 0.28, k: -1 }); }
      if (m.y < -10) { m.dead = 1; continue; }
      let hit = false;
      for (const f of this.foes) { if (f.delay > 0 || f.gone) continue; if (Math.abs(m.x - f.x) < f.hw + 2 && Math.abs(m.y - f.y) < f.hh + 4) { this.damage(f, m.d, m.x, m.y); hit = true; break; } }
      if (!hit && this.bossOver(m.x, m.y, 2)) { this.hitBoss(m.d, m.x, m.y); hit = true; }
      if (hit) { m.dead = 1; this.booms.push({ x: m.x, y: m.y, t: 0, k: 's' }); }
    }
    for (const f of this.foes) {
      if (f.gone) continue;
      if (f.delay > 0) { f.delay -= dt; continue; }
      f.t += dt; if (f.flash > 0) f.flash -= dt;
      switch (f.mode) {
        case 'snake': f.y = -12 + 78 * f.t; f.x = VW / 2 + f.dir * VW * 0.34 * Math.cos(f.t * 1.7); break;
        case 'vee': f.y = -12 + f.oy + 92 * f.t; f.x = f.cx + f.ox + Math.sin(f.t * 2) * 6; break;
        case 'fall': f.y = -12 + 70 * f.t; break;
        case 'swoop': { const a = f.t * 1.1; f.x = VW / 2 - f.dir * VW * 0.56 * Math.cos(a); f.y = -20 + VH * 0.62 * Math.sin(a); if (a > Math.PI) f.gone = true; break; }
        case 'dive': if (!f.lock) { f.y += 60 * dt; f.x += clamp(p.x - f.x, -50 * dt, 50 * dt); if (f.y > 34) f.lock = 1; } else { f.vy = Math.min(280, f.vy + 420 * dt); f.y += f.vy * dt; } break;
        case 'squid': f.y = -12 + 34 * f.t; f.x = f.x0 + Math.sin(f.t * 1.4 + f.ph) * 18; break;
        case 'pair': if (f.t < f.hold) { f.y = Math.min(VH * 0.24, -16 + 60 * f.t); f.x = f.bx + Math.sin(f.t * 1.3 + f.ph) * VW * 0.07; } else f.y += 70 * dt; break;
        case 'strafe': f.x += f.dir * 62 * dt; if ((f.dir > 0 && f.x > VW + 20) || (f.dir < 0 && f.x < -20)) f.gone = true; break;
        case 'ogre': if (f.t < f.hold) { f.y = Math.min(VH * 0.26, -20 + 34 * f.t); f.x = f.cx + Math.sin(f.t * 0.7) * VW * 0.12; } else f.y += 46 * dt; break;
        case 'charge': if (f.t > 0.3) { f.vx = Math.min(240, f.vx + 620 * dt); f.x += f.dir * f.vx * dt; if (f.x < -20 || f.x > VW + 20) f.gone = true; } break;
        case 'hatch': { const R = 40 * (1 - Math.exp(-f.t * 4)), a = f.ang + f.t * 1.1; f.x = f.cx + Math.cos(a) * R; f.y = f.cy + Math.sin(a) * R * 0.8 + 85 * Math.max(0, f.t - 0.7); break; }
        case 'jelly': { const a = f.spin * f.t, c = Math.cos(a) * f.half, cx = clamp(f.cx + Math.sin(f.t * 0.9) * 22, f.half + 12, VW - f.half - 12); f.x = cx + c * f.side; f.y = -14 + 31 * f.t + Math.sin(a) * f.half * f.side; break; }
        case 'owl': { const q = Math.min(1, f.t / 1.4), e = 1 - (1 - q) * (1 - q); f.x = lerp(f.dir > 0 ? -22 : VW + 22, f.bx, e); f.y = f.t < 2.1 ? lerp(-18, f.by, e) : f.y - (f.t - 2.1) * 260 * dt;
          if (f.t > 1.6 && !f.shot) { f.shot = true; if (p.dead <= 0 && this.phase !== 'clear') this.fan(f.x, f.y + 6, 5, 0.95, 88 * this.bsp, true); } if (f.y < -24 && f.t > 2.1) f.gone = true; break; }
        case 'arm': this.updateArm(f, dt); break;
        case 'ground': f.y = f.wy + this.sI; break;
        case 'crawl': f.x += f.dir * 38 * dt; f.y += 12 * dt; if ((f.dir > 0 && f.x > VW + 24) || (f.dir < 0 && f.x < -24)) f.gone = true; break;
        case 'swarm': f.y = -10 + f.oy + 88 * f.t; f.x = f.x0 + f.dir * Math.sin(f.t * 1.3) * 62 + f.ox + Math.sin(f.t * 5 + f.ph) * 7; break;
        /* A Falcon is too high to see or to hit while its shadow crosses the ground, top to bottom. Then it comes up the same line from behind. sy is where the shadow is. */
        case 'falcon': if (!f.up) { f.sy = -20 + (VH + 44) * f.t / FALCON.cross; if (f.t >= FALCON.cross) { f.up = true; f.y = VH + 14; } } else { f.y -= FALCON.sp * dt; if (f.y < -16) f.gone = true; } break;
        /* a copy of the boss keeps its own place in the row and moves just as the boss does */
        case 'decoy': { const b = this.boss; if (!b || b.dying > 0) { this.kill(f); break; } f.x = f.sx + b.x - b.cx; f.y = b.y; f.ghost = b.ghost; break; }
        /* a Wisp drifts in at the back, hangs there, and rises away when its time is up. It throws once it has arrived, then on every second bar line of the song,
           or every few seconds where there is no song. A false Wisp throws nothing. */
        case 'wisp': {
          if (f.t < f.hold) { const q = Math.min(1, f.t / 1.2), e = 1 - (1 - q) * (1 - q); f.x = f.bx + Math.sin(f.t * 0.9 + f.ph) * VW * 0.08; f.y = lerp(-14, f.by, e) + Math.sin(f.t * 2.3 + f.ph) * 2; }
          else { f.y -= 70 * dt; if (f.y < -16) { f.gone = true; this.snuff(f); } break; }
          f.since += dt; if (f.mirage || f.t < 0.9 || f.t > f.hold - 1 || p.dead > 0 || this.phase === 'clear') break;
          const n = this.map ? Synth.lineIndex(this.map, this.at, WISP.lines) : Math.floor(f.t / WISP.every);
          if (f.ln == null || (n !== f.ln && f.since > 1.5)) { f.ln = n; this.project(f); }
          break; }
      }
      if (f.gone) continue;
      f.fire -= dt;
      if (f.fire <= 0 && f.y > 8 && f.y < VH * 0.72 && f.x > 0 && f.x < VW && p.dead <= 0 && this.phase !== 'clear') { this.faking = !!f.mirage; this.foeFire(f); this.faking = false; }
      if (f.y > VH + 24) { f.gone = true; continue; }
      if (!f.ground && !f.mirage && p.dead <= 0 && p.inv <= 0 && Math.abs(f.x - p.x) < f.hw + 5 && Math.abs(f.y - p.y) < f.hh + 6) { this.hurt(FOE[f.type].ram || 20); p.inv = 0.35; this.damage(f, 6, f.x, f.y); }
    }
    /* the spark between two jellyfish, for as long as both live */
    for (const f of this.foes) {
      if (f.mode !== 'jelly' || f.side > 0 || f.gone || f.mate.gone || p.dead > 0 || p.inv > 0) continue;
      const g = f.mate, dx = g.x - f.x, dy = g.y - f.y, q = clamp(((p.x - f.x) * dx + (p.y - f.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (Math.hypot(f.x + dx * q - p.x, f.y + dy * q - p.y) < 6) { this.hurt(10); p.inv = 0.6; }
    }
    for (const a of this.arcs) { a.t += dt; if (a.t > 0.14) a.dead = 1; }
    this.arcs = this.arcs.filter(alive);
    for (const e of this.eshots) {
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.y > VH + 6 || e.y < -6 || e.x < -6 || e.x > VW + 6) { e.dead = 1; continue; }
      if (!e.fake && p.dead <= 0 && p.inv <= 0 && Math.abs(e.x - p.x) < 5 && Math.abs(e.y - p.y) < 6) { e.dead = 1; this.hurt(10); }
    }
    for (const k of this.picks) {
      const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
      /* a Core Shard hangs where its Guardian fell for a moment, then comes to the ship from wherever it is: it can't be missed */
      if (k.k === 'shard') { k.t += dt; if (k.t > 0.8 && p.dead <= 0) { const v = Math.min(d / dt, 190); k.x += dx / (d || 1) * v * dt; k.y += dy / (d || 1) * v * dt; } else k.y += Math.sin(k.t * 8) * 10 * dt; if (this.rng() < dt * 22) this.parts.push({ x: k.x + (this.rng() - 0.5) * 8, y: k.y + (this.rng() - 0.5) * 10, vx: 0, vy: -14, t: 0, life: 0.35, k: 1 }); }
      else { k.vy = Math.min(42, k.vy + 120 * dt); k.vx *= Math.exp(-2 * dt); }
      if (k.k === 'shard') { /* it has its own way of moving, above */ } else if (p.dead <= 0 && d < this.pull) { k.x += dx / (d || 1) * 150 * dt; k.y += dy / (d || 1) * 150 * dt; } else { k.x += k.vx * dt; k.y += k.vy * dt; }
      if (k.y > VH + 10) { k.dead = 1; continue; }
      if (p.dead <= 0 && Math.abs(dx) < 9 && Math.abs(dy) < 10) {
        k.dead = 1;
        if (k.k === 'coin') { this.credit(100, k.x, k.y - 6); this.fx('coin'); }
        else if (k.k === 'cell') { p.sh = Math.min(this.maxSh, p.sh + 30); this.floats.push({ x: k.x, y: k.y - 6, t: 0, s: '+SHIELD' }); this.fx('cell'); }
        else if (k.k === 'shard') { this.stats.shard = true; this.floats.push({ x: k.x, y: k.y - 8, t: 0, s: SHARD.name }); this.spark(k.x, k.y, 12); this.fx('cell'); }
        else { this.lo.nova = Math.min(5, this.lo.nova + 1); this.fx('cell'); }
      }
    }
    for (const b of this.booms) { b.t += dt; if (b.t >= BOOM_DUR[b.k]) b.dead = 1; }
    for (const q of this.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.t >= q.life) q.dead = 1; }
    for (const fl of this.floats) { fl.t += dt; fl.y -= 16 * dt; if (fl.t > 0.8) fl.dead = 1; }
    for (const cl of this.clouds) { cl.y += this.def.ter.speed * cl.v * dt; if (cl.y > VH + 40) { cl.y = -60; cl.x = this.rng() * VW; } }
    this.pshots = this.pshots.filter(alive); this.msl = this.msl.filter(alive); this.eshots = this.eshots.filter(alive); this.picks = this.picks.filter(alive);
    this.booms = this.booms.filter(alive); this.parts = this.parts.filter(alive); this.floats = this.floats.filter(alive);
    this.foes = this.foes.filter(f => !f.gone);
  }

  /* ---------- drawing ---------- */
  sprite(c, k, x, y, flash, flip) { this.stamp(c, (flash ? this.art.flash : this.art.spr)[k], x, y, flip); }
  stamp(c, im, x, y, flip) {
    const l = Math.floor(x) - (im.width >> 1), t = Math.floor(y) - (im.height >> 1); if (!flip) { c.drawImage(im, l, t); return; }
    c.save(); c.translate(l + im.width, t); c.scale(-1, 1); c.drawImage(im, 0, 0); c.restore();
  }
  /* a mirage: the drawing with one row in four missing, the gaps crawling down it, and every row swaying a pixel */
  shimmer(c, im, x, y) {
    const l = Math.floor(x) - (im.width >> 1), t = Math.floor(y) - (im.height >> 1), f = Math.floor(this.time * 12);
    for (let j = 0; j < im.height; j++) if ((j + f) % 4) c.drawImage(im, 0, j, im.width, 1, l + Math.round(Math.sin(this.time * 7 + j * 0.9) * 1.2), t + j, im.width, 1);
  }
  /* a jagged line of light that jumps about from frame to frame */
  bolt(c, x0, y0, x1, y1, seed, amp) {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7)), f = Math.floor(this.time * 24), pts = [];
    for (let i = 0; i <= n; i++) { const q = i / n, k = i && i < n ? (hash2(i, f, seed) - 0.5) * amp : 0, L = Math.hypot(x1 - x0, y1 - y0) || 1; pts.push([lerp(x0, x1, q) - (y1 - y0) / L * k, lerp(y0, y1, q) + (x1 - x0) / L * k]); }
    return (col, w) => { c.fillStyle = col; for (let i = 0; i < n; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], s = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1; for (let j = 0; j < s; j++) c.fillRect(Math.round(lerp(ax, bx, j / s)) - (w >> 1), Math.round(lerp(ay, by, j / s)) - (w >> 1), w, w); } };
  }
  /* a row of warning dashes across the screen, with a chevron at its start; a charge or a strike will follow it */
  lane(c, x, y, dir, from) {
    c.fillStyle = this.T.hud.warn; for (let i = from + 6; i < VW; i += 10) { const X = x + dir * i; if (X > 0 && X < VW) c.fillRect(X, y, 4, 1); }
    for (let j = -3; j <= 3; j++) c.fillRect(x + dir * (from + 8 - Math.abs(j)), y + j, 2, 1);
  }
  /* A crack spreads while a hole widens in the middle of it, then the edge blinks. Open water swirls instead. The hole stays and drifts off with the ground.
     Each line is dark with a light edge, so it shows in every look. */
  drawCrack(c, k) {
    if (k.at) return;
    const T = this.T, x = Math.floor(k.x), y = k.wy + this.sI, q = Math.min(1, k.t / CRACK.warm), dark = pick(T.mats.player[0]), light = pick(T.mats.player[4]), blink = q > 0.5 && !k.open && ((k.t * 14) | 0) & 1;
    const disc = (r, col, dy) => { c.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j) + (hash2(j, k.seed, 3) - 0.5) * 2); if (w > 0) c.fillRect(x - w, y + j + (dy || 0), w * 2 + 1, 1); } };
    const ringOf = (r, n, col) => { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = i / n * 6.283; c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1); } };
    if (k.rock && !k.open) { ringOf(Math.round(lerp(k.r * 2.2, k.r, q)), 22, T.hud.warn); if (((k.t * 10) | 0) & 1) ringOf(k.r - 4, 12, T.hud.warn); return; }
    if (k.wet) { if (!k.open) { for (let i = 0; i < 3; i++) { const r = ((q * 2 + i / 3) % 1) * (k.r + 6); ringOf(r, 10 + Math.round(r * 2), light); } disc(Math.round(k.r * 0.6 * q), dark); } }
    else {
      for (let arm = 0; arm < 7; arm++) {
        let a = (arm + hash2(arm, k.seed, 1) * 0.7) / 7 * 6.283, px = x, py = y; const len = (k.r + 5 + hash2(arm, k.seed, 2) * 10) * Math.min(1, q * 1.6);
        for (let s = 0; s < len; s++) { if (s % 5 === 4) a += (hash2(arm * 31 + s, k.seed, 4) - 0.5) * 1.5; px += Math.cos(a); py += Math.sin(a); const X = Math.round(px), Y = Math.round(py); c.fillStyle = light; c.fillRect(X, Y + 1, 1, 1); c.fillStyle = dark; c.fillRect(X, Y, 1, 1); }
      }
      const r = Math.round(k.r * (k.open ? 1 : 0.6 * q)); if (r > 0) { disc(r + 1, light, 1); disc(r + 1, dark); disc(r, T.tiles[0].a); }
    }
    if (blink) {
      ringOf(k.r + 4, 26, T.hud.warn);
      if (k.lane) this.lane(c, x, y, k.lane, k.r + 4);
    }
  }
  drawBoom(c, b) {
    if (b.t < 0) return;
    const fr = this.art.booms[b.k], im = fr[Math.min(fr.length - 1, (b.t / BOOM_DUR[b.k] * fr.length) | 0)], y = b.wy != null ? b.wy + this.sI : b.y;
    c.drawImage(im, Math.floor(b.x - im.width / 2), Math.floor(y - im.height / 2));
  }
  /* a drawing with some of its rows missing and the rest knocked sideways: g is how far gone it is, 0 to 1 */
  ghostly(c, im, x, y, g) {
    const l = Math.floor(x) - (im.width >> 1), t = Math.floor(y) - (im.height >> 1), f = Math.floor(this.time * 18);
    for (let j = 0; j < im.height; j++) if (hash2(j, f, 5) > g) c.drawImage(im, 0, j, im.width, 1, l + Math.round((hash2(j, f, 6) - 0.5) * 8 * g), t + j, im.width, 1);
  }
  drawBoss(c, b) {
    if (b.fin) { this.sprite(c, 'fin', b.x, b.y); return; }
    /* between its two lives: it burns away, and what is left is a heap of ash that glows faster as its time runs out */
    if (b.turning && b.def.turn === 'ashes') {
      const u = b.turning, left = u.wait + u.len - u.t, bar = this.barLen();
      if (u.t < 0.5) this.ghostly(c, this.art.spr[b.spr], b.x, b.y, u.t / 0.5); else this.sprite(c, 'ashes', b.x, b.y + 8, left < bar && !!(((u.t * (6 + 16 * (1 - left / bar))) | 0) & 1));
      return;
    }
    if (b.out && !b.ghost) return; // under a crack, about to come through
    if (b.scream > 0) { c.fillStyle = pick(this.T.eshot[0]); const r = 14 + (0.7 - b.scream) * 90; for (let k = 0; k < 2; k++) for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; c.fillRect(Math.round(b.x + Math.cos(a) * (r - k * 9)), Math.round(b.y + Math.sin(a) * (r - k * 9)), 1, 1); } }
    if (b.ghost) { this.ghostly(c, this.art.spr[b.spr], b.x, b.y, b.ghost); return; } // fading: more and more of its rows drop out
    if (this.lit(b.x)) this.stamp(c, this.art.dark[b.spr], b.x, b.y); else this.sprite(c, b.spr, b.x, b.y, b.flash > 0);
  }
  /* The band of glare: thin at its edges and thick in the middle. It is drawn once for each look and then moved. */
  drawGlare(c) {
    const T = this.T, w = GLARE.half * 2; let im = this.gim;
    if (!im || im.look !== T.id) {
      const made = mk(w, VH), x = made[1], B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; x.fillStyle = T.glare;
      for (let i = 0; i < w; i++) { const lvl = 3 + Math.min(1, (1 - Math.abs(i + 0.5 - GLARE.half) / GLARE.half) * 1.6) * 10.5; for (let j = 0; j < VH; j++) if (B[(j & 3) * 4 + (i & 3)] < lvl) x.fillRect(i, j, 1, 1); }
      im = this.gim = made[0]; im.look = T.id;
    }
    c.drawImage(im, Math.round(this.glare.x) - GLARE.half, 0);
  }
  /* A gaze: the eyes swell and two dashed lines mark the column, blinking faster as the flash nears. Then the column itself, for a moment. */
  drawGaze(c, b) {
    const g = b.gaze, e = b.def.eye || [0, 0], x = Math.round(g.x), bx = Math.floor(b.x + e[0]), y0 = Math.floor(b.y + e[1]), T = this.T, t = this.time;
    if (g.hit) { c.fillStyle = T.glare; for (let y = y0 + (((t * 60) | 0) & 1); y < VH; y += 2) c.fillRect(x - g.half, y, g.half * 2 + 1, 1); c.fillStyle = T.beam[1]; c.fillRect(x - g.half - 1, y0, 2, VH - y0); c.fillRect(x + g.half, y0, 2, VH - y0); return; }
    const q = g.t / g.warm, r = 1 + Math.round(q * 2);
    if (((t * (7 + 20 * q)) | 0) & 1) { c.fillStyle = T.hud.warn; for (let y = y0 + ((t * 80) | 0) % 8; y < VH; y += 8) { c.fillRect(x - g.half, y, 1, 4); c.fillRect(x + g.half, y, 1, 4); } }
    c.fillStyle = T.beam[1]; c.fillRect(bx - 4 - r, y0 - r, r * 2 + 1, r * 2 + 1); c.fillRect(bx + 3 - r, y0 - r, r * 2 + 1, r * 2 + 1);
    c.fillStyle = T.beam[0]; c.fillRect(bx - 4, y0, 1, 1); c.fillRect(bx + 3, y0, 1, 1);
  }
  /* an arm sways row by row; when it strikes it lies across the screen in pieces */
  drawArm(c, f) {
    const im = (f.flash > 0 ? this.art.flash : this.art.spr).krakenArm, x = Math.floor(f.x), y = Math.floor(f.y), up = Math.min(1, f.t * 3.5), s = f.strike, h = Math.round(im.height * up);
    if (s && !s.hit) { if (((s.t * (8 + 10 * s.t)) | 0) & 1) this.lane(c, x, y, f.dir, 10); }
    if (s && s.hit) { const q = clamp((s.t - STRIKE.warm) / 0.1, 0, 1), n = Math.floor(VW * q / 11); for (let i = 0; i < n; i++) this.sprite(c, 'armSeg', x + f.dir * (8 + i * 11), y + Math.sin(i * 0.8 + this.time * 20) * 2); }
    for (let j = 0; j < h; j++) c.drawImage(im, 0, j, im.width, 1, x - (im.width >> 1) + Math.round(Math.sin(this.time * 3 + j * 0.18) * 3 * (1 - j / im.height)), y + (im.height >> 1) - h + j, im.width, 1);
  }
  /* a thrown boulder, bigger at the top of its flight */
  drawRock(c, k) {
    if (!k.from) k.from = k.rock(); const q = Math.min(1, k.t / CRACK.warm), y = k.wy + this.sI, im = this.art.spr.boulder, w = Math.round(im.width * (1 + Math.sin(q * Math.PI) * 0.7));
    c.drawImage(im, Math.round(lerp(k.from[0], k.x, q) - w / 2), Math.round(lerp(k.from[1], y, q) - Math.sin(q * Math.PI) * 34 - w / 2), w, w);
  }
  /* A tail spike: in the air for a moment, then stuck in the ground, where a ring blinks faster round it as its time runs out. A false one shimmers and casts no shadow. */
  drawSpike(c, s) {
    const A = this.art, im = A.spr.spike, q = Math.min(1, s.t / SPIKE.fly), x = lerp(s.x0, s.x, q), y = lerp(s.y0, s.wy + this.sI, q) - Math.sin(q * Math.PI) * 16;
    if (s.fake) this.shimmer(c, im, x, y);
    else { if (this.T.shadow && q >= 1) this.stamp(c, A.shadow.spike, x + 3, y + 4); this.stamp(c, im, x, y); }
    if (q < 1) return;
    const left = (s.fuse - s.t) / (s.fuse - SPIKE.fly);
    if (left < 0.65 && ((s.t * (9 + 18 * (1 - left))) | 0) & 1) { c.fillStyle = this.T.hud.warn; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; c.fillRect(Math.round(x + Math.cos(a) * (SPIKE.r + 3)), Math.round(y + Math.sin(a) * (SPIKE.r + 3)), 1, 1); } }
  }
  barrel(c, x, y, mat) {
    const p = this.p, a = Math.atan2(p.y - y, p.x - x), ca = Math.cos(a), sa = Math.sin(a);
    c.fillStyle = pick(mat[0]); for (let i = 3; i <= 8; i++) c.fillRect(Math.round(x + ca * i) - 1, Math.round(y + sa * i) - 1, 3, 3);
    c.fillStyle = pick(mat[4]); for (let i = 3; i <= 8; i++) c.fillRect(Math.round(x + ca * i), Math.round(y + sa * i), 1, 1);
  }
  /* a boss's eye beam: a dashed guide line that blinks faster as the eye swells, then the column itself, hot core inside a dark edge */
  drawBeam(c, b) {
    const m = b.beam, e = b.def.eye || [0, 0], x = Math.floor(b.x + e[0]), y = Math.floor(b.y + e[1]), B = this.T.beam, t = this.time, h = VH - y;
    const blob = (r, col) => { c.fillStyle = col; for (let j = -r; j <= r; j++) { const k = r - Math.abs(j); c.fillRect(x - k, y + j, k * 2 + 1, 1); } };
    if (m.warm > 0) {
      const q = 1 - m.warm / m.len;
      if (((t * (8 + 22 * q)) | 0) & 1) { c.fillStyle = B[1]; for (let yy = y + 6 + ((t * 90) | 0) % 8; yy < VH; yy += 8) c.fillRect(x, yy, 1, 4); }
      blob(1 + Math.round(q * 4), B[1]); blob(Math.round(q * 2), B[0]);
      return;
    }
    const w = Math.max(1, Math.round(m.w)) + (((t * 30) | 0) & 1), core = w > 3 ? 1 : 0;
    c.fillStyle = B[2]; c.fillRect(x - w - 1, y, w * 2 + 3, h);
    c.fillStyle = B[1]; c.fillRect(x - w, y, w * 2 + 1, h);
    c.fillStyle = B[0]; c.fillRect(x - core, y, core * 2 + 1, h);
    blob(w + 3, B[1]); blob(w, B[0]);
  }
  render(c) {
    const T = this.T, A = this.art, p = this.p, si = this.sI, R = this.R, t = this.time;
    c.fillStyle = T.ui.bg; c.fillRect(0, 0, VW, VH);
    c.save();
    if (this.shake > 0) c.translate(((Math.random() * 5) | 0) - 2, ((Math.random() * 5) | 0) - 2);

    // terrain
    const buf = this.tbuf[((t * 2) | 0) & 1], rTop = Math.floor(-si / 8), yOff = rTop * 8 + si, n = R - 1, s0 = mod(rTop, R), run = Math.min(n, R - s0);
    if (this.def.haze) {
      /* heat haze: the ground is drawn a row of tiles at a time, each up to `haze` pixels to one side of true, in a wave that runs up the screen. Each row is drawn in place first, so the shifted copy leaves no gap at the edge. */
      for (let k = 0; k < n; k++) { const sy = mod(rTop + k, R) * 8, y = yOff + k * 8, dx = Math.round(Math.sin(t * 2.6 + (rTop + k) * 0.7) * this.def.haze); c.drawImage(buf, 0, sy, VW, 8, 0, y, VW, 8); if (dx) c.drawImage(buf, 0, sy, VW, 8, dx, y, VW, 8); }
    } else {
      c.drawImage(buf, 0, s0 * 8, VW, run * 8, 0, yOff, VW, run * 8);
      if (run < n) c.drawImage(buf, 0, 0, VW, (n - run) * 8, 0, yOff + run * 8, VW, (n - run) * 8);
    }

    // cracks in the ice
    for (const k of this.cracks) this.drawCrack(c, k);

    // ground targets
    const TM = T.mats.sentry;
    for (const f of this.foes) {
      if (!f.ground || f.delay > 0) continue;
      const x = Math.floor(f.x), y = Math.floor(f.y);
      if (f.type === 'sentry') {
        c.fillStyle = T.pad[0]; c.fillRect(x - 10, y - 10, 21, 21);
        c.fillStyle = T.pad[1]; c.fillRect(x - 9, y - 9, 19, 19);
        c.fillStyle = T.pad[0]; c.fillRect(x - 8, y - 8, 2, 2); c.fillRect(x + 7, y - 8, 2, 2); c.fillRect(x - 8, y + 7, 2, 2); c.fillRect(x + 7, y + 7, 2, 2);
      } else if (T.shadow) { const im = A.shadow[f.type]; c.drawImage(im, x - (im.width >> 1) + 2, y - (im.height >> 1) + 3); }
      this.sprite(c, f.type, x, y, f.flash > 0);
      this.barrel(c, x, y, TM);
    }
    for (const s of this.spikes) if (s.t >= SPIKE.fly) this.drawSpike(c, s); // a spike in the ground, under everything that flies
    for (const b of this.booms) if (b.wy != null) this.drawBoom(c, b);
    if (A.clouds.length) for (const cl of this.clouds) { const im = A.clouds[cl.k]; c.drawImage(im, Math.floor(cl.x - im.width / 2), Math.floor(cl.y)); }

    if (this.glare) this.drawGlare(c); // over the ground, under everything that flies

    /* A Falcon's shadow, twice its size, crossing the ground ahead of it. It marks the line the Falcon will come up, so nothing moves it. A look with no shadows shows a dark shape instead. */
    for (const f of this.foes) if (f.mode === 'falcon' && !f.up && f.delay <= 0 && !f.mirage) { const im = A.shadow.falcon || A.dark.falcon, x = Math.round(f.x) - im.width, y = Math.round(f.sy) - im.height; c.drawImage(im, x, y, im.width * 2, im.height * 2); c.drawImage(im, x + 1, y + 1, im.width * 2, im.height * 2); } // drawn twice, a pixel apart, so it is darker than any other shadow

    // drop shadows. `sun` is which way they fall; nothing in a glare has one.
    if (T.shadow) {
      const sun = this.sun;
      for (const f of this.foes) { if (f.ground || f.delay > 0 || f.mode === 'arm' || f.mirage || f.y < -40 || this.lit(f.x)) continue; const up = f.mode === 'charge' || f.mode === 'hatch' ? Math.min(1, f.t * 3) : 1; this.stamp(c, A.shadow[f.type], f.x + 6 * up * sun, f.y + 9 * up, f.dir < 0 && f.mode === 'charge'); } // a shadow parts from what has just come up
      if (this.boss && !this.boss.out && !this.boss.ghost && !this.lit(this.boss.x)) { const b = this.boss, im = A.shadow[b.spr]; c.drawImage(im, Math.floor(b.x + 10 * sun) - (im.width >> 1), Math.floor(b.y) - (im.height >> 1) + 16); }
      if (p.dead <= 0 && !this.lit(p.x)) { const im = A.shadow.player; c.drawImage(im, Math.floor(p.x + 6 * sun) - (im.width >> 1), Math.floor(p.y) - (im.height >> 1) + 9); }
    }

    // pickups
    for (const k of this.picks) { if (k.k !== 'shard' && k.y > VH - 30 && ((t * 12) | 0) & 1) continue; this.sprite(c, k.k, k.x, k.y); }

    // player fire
    if (this.beam && p.dead <= 0) {
      const b = this.beam, x = Math.floor(b.x), w = b.w + (((t * 30) | 0) & 1), iw = Math.max(1, w - 2);
      c.fillStyle = T.shot[1]; c.fillRect(x - w, 0, w * 2, b.y); c.fillStyle = T.shot[0]; c.fillRect(x - iw, 0, iw * 2, b.y);
    }
    for (const s of this.pshots) {
      const x = Math.floor(s.x), y = Math.floor(s.y);
      if (s.k === 2) { c.fillStyle = T.shot[1]; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); c.fillStyle = T.shot[0]; c.fillRect(x, y, 1, 1); } // a repeater bolt: a small cross
      else if (s.k) { c.fillStyle = T.shot[1]; c.fillRect(x - 1, y - 1, 3, 3); c.fillStyle = T.shot[0]; c.fillRect(x, y, 1, 1); }
      else { c.fillStyle = T.shot[1]; c.fillRect(x, y - 2, 1, 5); c.fillStyle = T.shot[0]; c.fillRect(x, y - 2, 1, 2); }
    }
    for (const m of this.msl) this.sprite(c, 'missile', m.x, m.y);

    // what the enemies throw and reach with
    for (const f of this.foes) if (f.mode === 'jelly' && f.side < 0 && !f.mate.gone && f.delay <= 0) { const d = this.bolt(c, f.x, f.y, f.mate.x, f.mate.y, 7, 7); d(pick(T.eshot[1]), 3); d(pick(T.eshot[0]), 1); }
    for (const f of this.foes) if (f.mode === 'arm') this.drawArm(c, f);
    for (const s of this.spikes) if (s.t < SPIKE.fly) this.drawSpike(c, s);
    /* a Wisp's light on what it has just thrown: a dotted line from the Wisp to each of them, for a moment */
    for (const f of this.foes) {
      const w = f.src; if (!w || w.gone || f.delay > 0 || f.t > 0.6) continue;
      const n = Math.max(1, Math.round(Math.hypot(f.x - w.x, f.y - w.y) / 4)); c.fillStyle = pick(T.eshot[0]);
      for (let i = ((t * 30) | 0) & 1; i < n; i += 2) c.fillRect(Math.round(lerp(w.x, f.x, i / n)), Math.round(lerp(w.y, f.y, i / n)), 1, 1);
    }

    // flyers
    for (const f of this.foes) {
      if (f.ground || f.delay > 0 || f.mode === 'arm' || f.y < -40) continue;
      if (this.lit(f.x)) this.stamp(c, A.dark[f.type], f.x, f.y, f.dir < 0 && f.mode === 'charge'); // in a glare, a dark shape: real or not, it looks the same
      else if (f.ghost) this.ghostly(c, A.spr[f.type], f.x, f.y, f.ghost);
      else if (f.mirage && !f.solid) this.shimmer(c, A.spr[f.type], f.x, f.y); else this.sprite(c, f.type, f.x, f.y, f.flash > 0, f.dir < 0 && f.mode === 'charge');
    }
    if (this.boss) this.drawBoss(c, this.boss);
    for (const k of this.cracks) if (k.rock && !k.open && !k.at) this.drawRock(c, k);
    for (const a of this.arcs) for (let i = 1; i < a.pts.length; i++) { const d = this.bolt(c, ...a.pts[i - 1], ...a.pts[i], a.seed + i, 9); if (a.t < 0.07) d(T.shot[1], 3); d(T.shot[0], 1); }
    if (p.dead <= 0 && !(p.inv > 0 && ((t * 14) | 0) & 1)) {
      const x = Math.floor(p.x), y = Math.floor(p.y), fl = ((t * 24) | 0) & 1;
      const stone = p.stone > 0 && (p.stone > 0.3 || ((t * 20) | 0) & 1); // as stone it is a dark shape with a crack in it, and it flickers as it comes back
      if (stone) { this.stamp(c, A.dark.player, x, y); c.fillStyle = T.duo[1]; c.fillRect(x - 2, y - 3, 1, 3); c.fillRect(x - 1, y, 1, 2); c.fillRect(x + 2, y + 3, 1, 2); } else this.sprite(c, 'player', x, y, p.hit > 0);
      if (!stone) { c.fillStyle = pick(T.mats.player[fl ? 6 : 4]); c.fillRect(x - 3, y + 8, 2, 1 + fl * 2); c.fillRect(x + 2, y + 8, 2, 1 + fl * 2); }
      if (this.lo.active === 'talon' && this.lo.sec.talon) { // the repeater's barrel, pointing where it aims
        const ca = Math.cos(p.aim), sa = Math.sin(p.aim); c.fillStyle = pick(T.mats.player[0]); for (let i = 1; i <= 5; i++) c.fillRect(Math.round(x + ca * i) - 1, Math.round(y + sa * i) - 1, 3, 3);
        c.fillStyle = pick(T.mats.player[5]); for (let i = 1; i <= 5; i++) c.fillRect(Math.round(x + ca * i), Math.round(y + sa * i), 1, 1);
      }
    }

    // snow, under the bullets so it never hides one
    if (this.snow.length) {
      const len = 1 + Math.min(7, Math.round(Math.abs(this.push) / 7)), ash = !!this.def.ash, dark = T.duo[0], hot = pick(T.boom[1]), snow = pick(T.mats.player[4]); // a lit flake is the pale colour of a blast's middle, not the colour of enemy fire
      for (const s of this.snow) { c.fillStyle = ash ? (s.lit ? hot : dark) : snow; c.fillRect(Math.floor(s.x), Math.floor(s.y), s.z > 0.6 ? len : Math.ceil(len / 2), ash && s.z > 0.75 ? 2 : 1); }
    }

    // enemy fire
    if (this.boss && this.boss.beam) this.drawBeam(c, this.boss);
    if (this.boss && this.boss.gaze) this.drawGaze(c, this.boss);
    const bl = ((t * 10) | 0) & 1;
    for (const e of this.eshots) {
      const x = Math.floor(e.x), y = Math.floor(e.y);
      if (e.fake && !this.lit(e.x)) { if ((((t * 12) | 0) + x) % 3) { c.fillStyle = T.eshot[bl ? 0 : 1]; c.fillRect(x - 2, y - 1, 4, 1); c.fillRect(x - 2, y + 1, 4, 1); } continue; } // a mirage's shot: two thin lines that flicker, with no core
      c.fillStyle = T.eshot[bl ? 0 : 1]; c.fillRect(x - 2, y - 1, 4, 2); c.fillRect(x - 1, y - 2, 2, 4);
      c.fillStyle = T.eshot[bl ? 1 : 0]; c.fillRect(x - 1, y - 1, 2, 2);
    }

    for (const b of this.booms) if (b.wy == null) this.drawBoom(c, b);
    for (const q of this.parts) { c.fillStyle = q.k < 0 ? T.smoke : pick(T.boom[q.k]); c.fillRect(Math.floor(q.x), Math.floor(q.y), 1, 1); }
    if (this.novaT > 0) {
      const q = 1 - this.novaT / 0.6;
      for (let ring = 0; ring < 2; ring++) {
        const r = q * 250 * (ring ? 0.82 : 1), cnt = Math.max(24, (r * 1.3) | 0); c.fillStyle = pick(T.shot[ring]);
        for (let i = 0; i < cnt; i++) { const a = i / cnt * 6.283; c.fillRect(Math.floor(this.nx + Math.cos(a) * r), Math.floor(this.ny + Math.sin(a) * r), 2, 2); }
      }
    }
    for (const fl of this.floats) { const x = Math.floor(fl.x - fl.s.length * 2), y = Math.floor(fl.y); drawTiny(c, fl.s, x + 1, y + 1, T.hud.sh); drawTiny(c, fl.s, x, y, T.hud.fg); }
    if (this.dusk) { c.globalAlpha = 0.62 * Math.sin(Math.min(1, this.dusk.t / this.dusk.len) * Math.PI); c.fillStyle = T.duo[0]; c.fillRect(-4, -4, VW + 8, VH + 8); c.globalAlpha = 1; } // the Core moves across the sun
    c.restore();
    if (!this.attract) this.hud(c);
  }
  hud(c) {
    const H = this.T.hud, p = this.p, lo = this.lo;
    const big = (s, x, y, col, sc) => { drawText(c, s, x + (sc || 1), y + (sc || 1), H.sh, sc); drawText(c, s, x, y, col, sc); };
    const sm = (s, x, y, col) => { drawTiny(c, s, x + 1, y + 1, H.sh); drawTiny(c, s, x, y, col); };
    big('CR ' + fmtCr(this.wallet + this.stats.earned), 6, 5, H.fg);

    /* one pip per shield unit; part of a unit fills from the bottom */
    const units = this.maxSh / 10, full = Math.floor(p.sh / 10 + 1e-6), part = p.sh / 10 - full, low = p.sh <= 30;
    const bx = VW - 6 - (units * 5 - 1);
    sm('SHIELD', bx - 28, 6, H.lab);
    for (let i = 0; i < units; i++) {
      const x = bx + i * 5;
      c.fillStyle = H.sh; c.fillRect(x + 1, 6, 4, 7);
      c.fillStyle = H.dim; c.fillRect(x, 5, 4, 7);
      c.fillStyle = low ? H.warn : H.bar;
      if (i < full) c.fillRect(x, 5, 4, 7);
      else if (i === full && part > 0.05) { const h = Math.max(1, Math.round(7 * part)); c.fillRect(x, 12 - h, 4, h); }
    }

    sm(lo.active && lo.sec[lo.active] ? SEC_NAME[lo.active] + ' ' + 'I'.repeat(lo.sec[lo.active]) : 'NO SECONDARY', 6, VH - 10, H.lab);
    sm('NOVA', VW - 6 - 25 - 20, VH - 10, H.lab);
    for (let i = 0; i < 5; i++) { c.fillStyle = H.sh; c.fillRect(VW - 30 + i * 5, VH - 10, 4, 6); c.fillStyle = i < lo.nova ? H.warn : H.dim; c.fillRect(VW - 31 + i * 5, VH - 11, 4, 6); }

    const b = this.boss;
    if (b && !b.in) {
      const shut = this.guarded(b), nm = b.def.name + (shut ? ' - CUT THE ARMS' : ''), w = 160, x = (VW - w) >> 1;
      sm(nm, (VW - tinyW(nm)) >> 1, 17, H.fg);
      c.fillStyle = H.sh; c.fillRect(x - 1, 24, w + 2, 6); c.fillStyle = H.dim; c.fillRect(x, 25, w, 4);
      const n = b.def.phases.length, left = b.def.rise ? b.hp / b.max * n - (n - 1 - b.phase) : b.hp / b.max; // a boss that rises shows each life as a bar of its own
      c.fillStyle = shut ? H.lab : H.warn; c.fillRect(x, 25, Math.round(w * clamp(left, 0, 1)), 4);
    }
    if (this.def.survive && this.phase === 'run') {
      const s = 'HOLD ' + Math.max(0, Math.ceil(this.def.survive - this.at));
      big(s, (VW - textW(s)) >> 1, 18, H.fg);
    }
    /* waiting for the song: say so once the wait is long enough to notice, with how much has arrived while it is still arriving */
    if (this.tuning != null && this.wait > WAIT.say) {
      const s = 'LOADING SONG' + (this.tuning > 0 && this.tuning < 1 ? ' ' + Math.round(this.tuning * 100) + '%' : '');
      sm(s, (VW - tinyW(s)) >> 1, 120, H.fg); // under the mission's title card, which stays up through the wait
    }
    if (this.banner) {
      const bn = this.banner;
      if (bn.t > 0.35 || ((bn.t * 16) | 0) & 1) {
        if (bn.top) big(bn.top, (VW - textW(bn.top)) >> 1, 82, bn.top === 'WARNING' ? H.warn : H.lab);
        big(bn.main, (VW - textW(bn.main, 2)) >> 1, 96, H.fg, 2);
      }
    }
  }
}
