'use strict';
/* Bit Raptor · mission: the flight sim. One Mission is one sortie: terrain, waves, weapons, boss, pickups, HUD.
   It never touches the save; main.js reads `result` and `stats` when the sortie ends. */
const BOOM_DUR = { s: 0.34, m: 0.46, l: 0.62 };
/* A boss's eye beam: seconds it charges (a guide line shows where it will land), seconds it fires, half-width in pixels, shield points per hit.
   The charge and beam sounds in audio.js are cut to these two lengths. */
const BEAM = { warm: 0.9, fire: 1.4, w: 5, dmg: 20 };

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
    this.p = { x: VW / 2, y: VH * 0.82, vx: 0, cool: 0, scool: 0.5, sh: this.maxSh, inv: 0, dead: 0, hit: 0 };
    this.pshots = []; this.msl = []; this.foes = []; this.eshots = []; this.booms = []; this.parts = []; this.floats = []; this.picks = []; this.clouds = [];
    for (let i = 0; i < 4; i++) this.clouds.push({ x: this.rng() * VW, y: this.rng() * VH, k: i % 3, v: 1.6 + this.rng() * 0.7 });
    this.boss = null; this.phase = 'run'; this.pt = 0; this.result = null; this.banner = null;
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
    const f = Object.assign({ type, x: -99, y: -99, t: 0, delay: 0, hp: Math.ceil(D.hp * this.def.hp), hw: D.hw, hh: D.hh, flash: 0, fire: 1.5, ground: false, gone: false }, o);
    this.foes.push(f); this.stats.total++; return f;
  }
  wave(kind, a, b) {
    const r = this.rng, quiet = () => this.lv === 1 && r() < 0.5;
    switch (kind) {
      case 'snake': { const n = b || 5; for (let i = 0; i < n; i++) this.foe('goblin', { mode: 'snake', dir: a || -1, delay: i * 0.32, fire: quiet() ? 99 : 0.9 + r() * 1.2 }); break; }
      case 'vee': { const cx = VW * (a == null ? 0.5 : a); for (let i = -2; i <= 2; i++) this.foe('goblin', { mode: 'vee', cx, ox: i * 17, oy: -Math.abs(i) * 12, fire: quiet() ? 99 : 1 + r() }); break; }
      case 'swoop': { const n = b || 4; for (let i = 0; i < n; i++) this.foe('goblin', { mode: 'swoop', dir: a || 1, delay: i * 0.26, fire: quiet() ? 99 : 1.1 + r() * 0.8 }); break; }
      case 'wall': { const gap = Math.round((a == null ? 0.5 : a) * 8); for (let i = 0; i < 9; i++) { if (Math.abs(i - gap) <= 1) continue; this.foe('goblin', { mode: 'fall', x: 24 + i * 34, fire: 99 }); } break; }
      case 'pair': this.foe('orc', { mode: 'pair', bx: VW * 0.27, hold: 6, ph: 0, fire: 1.4 }); this.foe('orc', { mode: 'pair', bx: VW * 0.73, hold: 6, ph: Math.PI, fire: 2 }); break;
      case 'strafe': { const dir = a || 1; this.foe('orc', { mode: 'strafe', dir, x: dir > 0 ? -14 : VW + 14, y: VH * 0.16, fire: 0.7 }); break; }
      case 'ogre': this.foe('ogre', { mode: 'ogre', cx: VW * (a == null ? 0.5 : a), hold: 7, fire: 2 }); break;
      case 'dartwings': { const n = a || 3; for (let i = 0; i < n; i++) this.foe('dartwing', { mode: 'dive', x: VW * (0.12 + 0.76 * r()), y: -12, vy: 60, delay: i * 0.3, fire: 99 }); break; }
      case 'squids': { const n = a || 3; for (let i = 0; i < n; i++) this.foe('squid', { mode: 'squid', x0: VW * (i + 1) / (n + 1), ph: r() * 6.28, delay: i * 0.45, fire: 1.2 + r() * 1.5 }); break; }
      case 'scorpions': { const n = a || 2, dir = b || 1; for (let i = 0; i < n; i++) this.foe('scorpion', { mode: 'crawl', ground: true, dir, x: dir > 0 ? -12 - i * 34 : VW + 12 + i * 34, y: VH * (0.12 + 0.1 * i), fire: 1 + r() }); break; }
    }
  }
  es(x, y, vx, vy) { if (this.eshots.length < 500) this.eshots.push({ x, y, vx, vy }); }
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
    if (f.hp < FINISH) this.kill(f); else if (!quiet) { this.spark(x, y, 2); this.fx('hit'); }
  }
  kill(f) {
    const D = FOE[f.type]; f.gone = true; this.stats.kills++; this.down(f.type);
    this.booms.push({ x: f.x, y: f.y, t: 0, k: D.boom, wy: f.ground ? f.y - this.sI : null });
    if (f.type === 'ogre') for (let i = 0; i < 4; i++) this.booms.push({ x: f.x + (this.rng() - 0.5) * 26, y: f.y + (this.rng() - 0.5) * 16, t: -0.08 * (i + 1), k: 'm' });
    this.spark(f.x, f.y, D.boom === 's' ? 5 : 10);
    this.credit(D.cr, f.x, f.y); this.fx('boom', D.boom === 'l');
    if (f.type === 'squid' && this.lv >= 2) this.ring(f.x, f.y, 6, 58 * this.bsp, f.t);
    if (D.coin) for (let i = 0; i < (D.coins || 1); i++) if (this.rng() < D.coin) this.drop('coin', f.x, f.y);
    if (D.cell && this.rng() < D.cell) this.drop('cell', f.x, f.y);
  }
  down(id) { this.stats.downed[id] = (this.stats.downed[id] || 0) + 1; }
  drop(k, x, y) { this.picks.push({ k, x, y, vx: (this.rng() - 0.5) * 50, vy: -30 - this.rng() * 30 }); }
  spark(x, y, n) {
    for (let i = 0; i < n; i++) { const a = this.rng() * 6.283, sp = 30 + this.rng() * 90; this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.2 + this.rng() * 0.3, k: 1 + (i % 2) }); }
  }

  /* ---------- boss ---------- */
  spawnBoss() {
    const D = BOSSES[this.def.boss];
    this.boss = { def: D, spr: this.def.boss, x: VW / 2, y: -D.hh - 12, hp: D.hp, max: D.hp, t: 0, t0: 0, flash: 0, phase: 0, pi: 0, pt: 1, stream: null, dying: 0, bt: 0, in: true };
    this.stats.total++;
  }
  bossOver(x, y, pad) { const b = this.boss; return b && b.dying <= 0 && Math.abs(x - b.x) < b.def.hw + pad && Math.abs(y - b.y) < b.def.hh + pad; }
  hitBoss(d, x, y, quiet) {
    const b = this.boss; if (!b || b.dying > 0 || b.y < -b.def.hh) return;
    b.hp -= d; if (!quiet || ((this.time * 16) | 0) & 1) b.flash = 0.05;
    if (b.hp <= 0) {
      b.hp = 0; b.dying = 2.4; b.bt = 0; b.stream = null; this.endBeam(); this.eshots.length = 0; this.stats.kills++; this.down(this.def.boss);
      this.credit(b.def.cr, b.x, b.y); this.say('', b.def.name + ' DOWN', 2.4);
    } else if (!quiet) { this.spark(x, y, 2); this.fx('hit'); }
  }
  bossStep(b, st) {
    const D = b.def, u = this.bsp, k = st[0], a = st[1], c = st[2], d = st[3], my = b.y + D.hh - 2;
    switch (k) {
      case 'wait': b.pt = a; return;
      case 'fan': this.fan(b.x, my, a, c, (d || 95) * u, true); break;
      case 'ring': this.ring(b.x, b.y, a, (c || 80) * u, b.t); break;
      case 'twin': for (const g of D.guns) this.es(b.x + g[0], b.y + g[1], 0, (a || 120) * u); break;
      case 'stream': b.stream = { t: a, rate: c || 0.12, acc: 0, fn: () => this.aim(b.x, my, (d || 130) * u) }; b.pt = a; return;
      case 'spiral': { let ang = b.t * 2; b.stream = { t: a, rate: c || 0.07, acc: 0, fn: () => { ang += 0.42; this.esA(b.x, b.y, ang, 85 * u); this.esA(b.x, b.y, ang + Math.PI, 85 * u); } }; b.pt = a; return; }
      case 'goblins': this.wave('snake', b.x < VW / 2 ? 1 : -1, a); break;
      case 'dartwings': this.wave('dartwings', a); break;
      case 'beam': b.beam = { warm: BEAM.warm, t: BEAM.fire, w: 0 }; b.pt = BEAM.warm + BEAM.fire; this.fx('charge'); return;
    }
    b.pt = 0.25;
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
  updateBoss(dt) {
    const b = this.boss, D = b.def, p = this.p;
    b.t += dt; if (b.flash > 0) b.flash -= dt;
    if (b.dying > 0) {
      b.dying -= dt; b.bt -= dt; b.y += 6 * dt;
      if (b.bt <= 0) { b.bt = 0.1; this.booms.push({ x: b.x + (this.rng() - 0.5) * D.hw * 2.2, y: b.y + (this.rng() - 0.5) * D.hh * 2.2, t: 0, k: this.rng() < 0.3 ? 'l' : 'm' }); this.fx('boom', false); this.shake = Math.max(this.shake, 0.12); }
      if (b.dying <= 0) {
        for (let i = 0; i < 7; i++) this.booms.push({ x: b.x + (this.rng() - 0.5) * D.hw * 2, y: b.y + (this.rng() - 0.5) * D.hh * 2, t: -0.05 * i, k: 'l' });
        for (let i = 0; i < 8; i++) this.drop('coin', b.x + (this.rng() - 0.5) * D.hw * 1.6, b.y);
        this.drop('cell', b.x, b.y); this.spark(b.x, b.y, 30); this.fx('boom', true); this.shake = 0.5;
        this.boss = null; this.phase = 'clear'; this.pt = 3.6; this.say('', 'MISSION COMPLETE', 3.6); this.fx('clear');
      }
      return;
    }
    const hy = VH * D.y;
    if (b.in) { b.y = Math.min(hy, b.y + 42 * dt); if (b.y >= hy) { b.in = false; b.t0 = b.t; } }
    else {
      const ph = Math.min(D.phases.length - 1, Math.floor((1 - b.hp / b.max) * D.phases.length));
      if (ph !== b.phase) { b.phase = ph; b.pi = 0; b.pt = 0.9; b.stream = null; this.endBeam(); this.shake = 0.25; this.spark(b.x, b.y, 14); this.booms.push({ x: b.x, y: b.y, t: 0, k: 'l' }); this.fx('boom', true); }
      const tt = b.t - b.t0;
      b.x = VW / 2 + Math.sin(tt * (0.55 + 0.2 * ph)) * VW * D.sway; b.y = hy + Math.sin(tt * 0.9) * 6;
      if (b.stream) { const s = b.stream; s.t -= dt; s.acc += dt; while (s.acc >= s.rate) { s.acc -= s.rate; s.fn(); } if (s.t <= 0) b.stream = null; }
      if (b.beam) this.updateBeam(b, dt);
      b.pt -= dt;
      if (b.pt <= 0 && !b.stream && !b.beam && p.dead <= 0) { const seq = D.phases[ph]; this.bossStep(b, seq[b.pi % seq.length]); b.pi++; }
    }
    if (p.dead <= 0 && p.inv <= 0 && Math.abs(p.x - b.x) < D.hw + 4 && Math.abs(p.y - b.y) < D.hh + 5) { this.hurt(30); p.inv = 0.8; p.y += 14; }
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
    this.eshots.length = 0; this.endBeam();
  }
  /* weapon numbers come from GEAR in data.js. A reload timer keeps its leftover, so a weapon fires at exactly its listed rate at any frame rate.
     The cannon takes its timing from the music when there is any, so every volley lands on a sixteenth note. */
  fireCannon() {
    const p = this.p, g = GEAR.cannon, v = g.lv[clamp(this.lo.cannon, 1, g.lv.length) - 1];
    /* every bolt flies straight up; upgrades add bolts inside the ship's own width instead of fanning out */
    for (const dx of v.x) this.pshots.push({ x: p.x + dx, y: p.y - 7, vx: 0, vy: -g.speed, d: v.d, k: 0 });
    const beat = this.attract ? null : Music.nextShot();
    if (beat == null) p.cool += v.cool; else p.cool = beat;
    this.fx('shot');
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
      const b = this.boss;
      if (b && b.dying <= 0 && b.y < p.y && Math.abs(b.x - p.x) < b.def.hw + w) { this.hitBoss(dps * dt, p.x, b.y + b.def.hh, true); if (this.rng() < 0.3) this.spark(p.x, b.y + b.def.hh, 1); }
      return;
    }
    p.scool -= dt; if (p.scool > 0) return;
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
    } else if (I.kx || I.ky) { p.x += I.kx * 165 * dt; p.y += I.ky * 145 * dt; I.ptr = false; }
    else if (I.ptr) { const f = 1 - Math.exp(-dt * 16); p.x = lerp(p.x, I.x, f); p.y = lerp(p.y, I.y, f); }
    p.x = clamp(p.x, 9, VW - 9); p.y = clamp(p.y, 22, VH - 12);
    if (this.attract || I.fire) { p.cool -= dt; if (p.cool <= 0) this.fireCannon(); this.fireSecondary(dt); }
    else p.cool = Math.max(0, p.cool - dt);
    if (lo.regen) p.sh = Math.min(this.maxSh, p.sh + GEAR.regen[lo.regen] * dt);
    if (I.nova) { I.nova = false; this.nova(); }
  }

  /* ---------- script ---------- */
  director() {
    const S = this.def.script, t = this.time - this.t0;
    while (this.ev < S.length && t >= S[this.ev][0]) { const e = S[this.ev++]; this.wave(e[1], e[2], e[3]); }
    if (this.ev < S.length || this.phase !== 'run') return;
    const end = S[S.length - 1][0];
    if (this.attract) { if (t > end + 8) { this.t0 = this.time; this.ev = 0; } return; }
    if (this.p.dead > 0) return;
    if (this.def.boss) {
      if (t > end + 6) { this.phase = 'warn'; this.pt = 3; this.say('WARNING', BOSSES[this.def.boss].name + ' INBOUND', 3); this.fx('warn'); }
    } else if (t >= this.def.survive) {
      this.phase = 'clear'; this.pt = 3.6; this.eshots.length = 0;
      for (const f of this.foes) { if (f.delay > 0 || f.y < -10) { f.gone = true; continue; } f.gone = true; this.booms.push({ x: f.x, y: f.y, t: -this.rng() * 0.4, k: 'm', wy: f.ground ? f.y - this.sI : null }); }
      this.say('', 'MISSION COMPLETE', 3.6); this.fx('clear');
    }
  }

  update(dt) {
    const p = this.p;
    this.time += dt; this.scroll += this.def.ter.speed * dt; this.syncTerrain();
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.shake > 0) this.shake -= dt;
    if (this.novaT > 0) this.novaT -= dt;
    this.director();
    if (this.phase === 'warn') { this.pt -= dt; if (this.pt <= 0) { this.spawnBoss(); this.phase = 'boss'; } }
    else if (this.phase === 'clear') { this.pt -= dt; if (this.pt <= 0 && !this.result) this.result = 'clear'; }
    this.updatePlayer(dt);
    if (this.boss) this.updateBoss(dt);

    for (const s of this.pshots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y < -8 || s.x < -8 || s.x > VW + 8) { s.dead = 1; continue; }
      let hit = false;
      for (const f of this.foes) { if (f.delay > 0 || f.gone) continue; if (Math.abs(s.x - f.x) < f.hw + 1 && Math.abs(s.y - f.y) < f.hh + 3) { this.damage(f, s.d, s.x, s.y); hit = true; break; } }
      if (!hit && this.bossOver(s.x, s.y, 1)) { this.hitBoss(s.d, s.x, s.y); hit = true; }
      if (hit) s.dead = 1;
    }
    for (const m of this.msl) {
      m.vy = Math.max(-GEAR.seek.speed, m.vy - 460 * dt);
      let tx = null, bd = 1e9;
      for (const f of this.foes) { if (f.delay > 0 || f.gone || f.y > m.y || f.y < 0) continue; const d = Math.abs(f.x - m.x) + (m.y - f.y) * 0.5; if (d < bd) { bd = d; tx = f.x; } }
      const b = this.boss; if (b && b.dying <= 0 && b.y < m.y) { const d = Math.abs(b.x - m.x) + (m.y - b.y) * 0.5; if (d < bd) { bd = d; tx = b.x; } }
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
        case 'ground': f.y = f.wy + this.sI; break;
        case 'crawl': f.x += f.dir * 38 * dt; f.y += 12 * dt; if ((f.dir > 0 && f.x > VW + 24) || (f.dir < 0 && f.x < -24)) f.gone = true; break;
      }
      if (f.gone) continue;
      f.fire -= dt;
      if (f.fire <= 0 && f.y > 8 && f.y < VH * 0.72 && f.x > 0 && f.x < VW && p.dead <= 0 && this.phase !== 'clear') this.foeFire(f);
      if (f.y > VH + 24) { f.gone = true; continue; }
      if (!f.ground && p.dead <= 0 && p.inv <= 0 && Math.abs(f.x - p.x) < f.hw + 5 && Math.abs(f.y - p.y) < f.hh + 6) { this.hurt(20); p.inv = 0.35; this.damage(f, 6, f.x, f.y); }
    }
    for (const e of this.eshots) {
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.y > VH + 6 || e.y < -6 || e.x < -6 || e.x > VW + 6) { e.dead = 1; continue; }
      if (p.dead <= 0 && p.inv <= 0 && Math.abs(e.x - p.x) < 5 && Math.abs(e.y - p.y) < 6) { e.dead = 1; this.hurt(10); }
    }
    for (const k of this.picks) {
      k.vy = Math.min(42, k.vy + 120 * dt); k.vx *= Math.exp(-2 * dt);
      const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
      if (p.dead <= 0 && d < 40) { k.x += dx / (d || 1) * 150 * dt; k.y += dy / (d || 1) * 150 * dt; } else { k.x += k.vx * dt; k.y += k.vy * dt; }
      if (k.y > VH + 10) { k.dead = 1; continue; }
      if (p.dead <= 0 && Math.abs(dx) < 9 && Math.abs(dy) < 10) {
        k.dead = 1;
        if (k.k === 'coin') { this.credit(100, k.x, k.y - 6); this.fx('coin'); }
        else if (k.k === 'cell') { p.sh = Math.min(this.maxSh, p.sh + 30); this.floats.push({ x: k.x, y: k.y - 6, t: 0, s: '+SHIELD' }); this.fx('cell'); }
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
  sprite(c, k, x, y, flash) { const im = (flash ? this.art.flash : this.art.spr)[k]; c.drawImage(im, Math.floor(x) - (im.width >> 1), Math.floor(y) - (im.height >> 1)); }
  drawBoom(c, b) {
    if (b.t < 0) return;
    const fr = this.art.booms[b.k], im = fr[Math.min(fr.length - 1, (b.t / BOOM_DUR[b.k] * fr.length) | 0)], y = b.wy != null ? b.wy + this.sI : b.y;
    c.drawImage(im, Math.floor(b.x - im.width / 2), Math.floor(y - im.height / 2));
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
      const q = 1 - m.warm / BEAM.warm;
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
    c.drawImage(buf, 0, s0 * 8, VW, run * 8, 0, yOff, VW, run * 8);
    if (run < n) c.drawImage(buf, 0, 0, VW, (n - run) * 8, 0, yOff + run * 8, VW, (n - run) * 8);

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
    for (const b of this.booms) if (b.wy != null) this.drawBoom(c, b);
    if (A.clouds.length) for (const cl of this.clouds) { const im = A.clouds[cl.k]; c.drawImage(im, Math.floor(cl.x - im.width / 2), Math.floor(cl.y)); }

    // drop shadows
    if (T.shadow) {
      for (const f of this.foes) { if (f.ground || f.delay > 0) continue; const im = A.shadow[f.type]; c.drawImage(im, Math.floor(f.x) - (im.width >> 1) + 6, Math.floor(f.y) - (im.height >> 1) + 9); }
      if (this.boss) { const b = this.boss, im = A.shadow[b.spr]; c.drawImage(im, Math.floor(b.x) - (im.width >> 1) + 10, Math.floor(b.y) - (im.height >> 1) + 16); }
      if (p.dead <= 0) { const im = A.shadow.player; c.drawImage(im, Math.floor(p.x) - (im.width >> 1) + 6, Math.floor(p.y) - (im.height >> 1) + 9); }
    }

    // pickups
    for (const k of this.picks) { if (k.y > VH - 30 && ((t * 12) | 0) & 1) continue; this.sprite(c, k.k, k.x, k.y); }

    // player fire
    if (this.beam && p.dead <= 0) {
      const b = this.beam, x = Math.floor(b.x), w = b.w + (((t * 30) | 0) & 1), iw = Math.max(1, w - 2);
      c.fillStyle = T.shot[1]; c.fillRect(x - w, 0, w * 2, b.y); c.fillStyle = T.shot[0]; c.fillRect(x - iw, 0, iw * 2, b.y);
    }
    for (const s of this.pshots) {
      const x = Math.floor(s.x), y = Math.floor(s.y);
      if (s.k) { c.fillStyle = T.shot[1]; c.fillRect(x - 1, y - 1, 3, 3); c.fillStyle = T.shot[0]; c.fillRect(x, y, 1, 1); }
      else { c.fillStyle = T.shot[1]; c.fillRect(x, y - 2, 1, 5); c.fillStyle = T.shot[0]; c.fillRect(x, y - 2, 1, 2); }
    }
    for (const m of this.msl) this.sprite(c, 'missile', m.x, m.y);

    // flyers
    for (const f of this.foes) { if (f.ground || f.delay > 0) continue; this.sprite(c, f.type, f.x, f.y, f.flash > 0); }
    if (this.boss) { const b = this.boss; this.sprite(c, b.spr, b.x, b.y, b.flash > 0); }
    if (p.dead <= 0 && !(p.inv > 0 && ((t * 14) | 0) & 1)) {
      const x = Math.floor(p.x), y = Math.floor(p.y), fl = ((t * 24) | 0) & 1;
      this.sprite(c, 'player', x, y, p.hit > 0);
      c.fillStyle = pick(T.mats.player[fl ? 6 : 4]); c.fillRect(x - 3, y + 8, 2, 1 + fl * 2); c.fillRect(x + 2, y + 8, 2, 1 + fl * 2);
    }

    // enemy fire
    if (this.boss && this.boss.beam) this.drawBeam(c, this.boss);
    const bl = ((t * 10) | 0) & 1;
    for (const e of this.eshots) {
      const x = Math.floor(e.x), y = Math.floor(e.y);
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
    c.restore();
    if (!this.attract) this.hud(c);
  }
  hud(c) {
    const H = this.T.hud, p = this.p, lo = this.lo;
    const big = (s, x, y, col, sc) => { drawText(c, s, x + (sc || 1), y + (sc || 1), H.sh, sc); drawText(c, s, x, y, col, sc); };
    const sm = (s, x, y, col) => { drawTiny(c, s, x + 1, y + 1, H.sh); drawTiny(c, s, x, y, col); };
    big('CR ' + fmtCr(this.wallet + this.stats.earned), 6, 5, H.fg);

    /* one pip per shield unit; a unit that is still regenerating fills from the bottom */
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
      const nm = b.def.name, w = 160, x = (VW - w) >> 1;
      sm(nm, (VW - tinyW(nm)) >> 1, 17, H.fg);
      c.fillStyle = H.sh; c.fillRect(x - 1, 24, w + 2, 6); c.fillStyle = H.dim; c.fillRect(x, 25, w, 4);
      c.fillStyle = H.warn; c.fillRect(x, 25, Math.round(w * clamp(b.hp / b.max, 0, 1)), 4);
    }
    if (this.def.survive && this.phase === 'run') {
      const s = 'HOLD ' + Math.max(0, Math.ceil(this.def.survive - (this.time - this.t0)));
      big(s, (VW - textW(s)) >> 1, 18, H.fg);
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
