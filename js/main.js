'use strict';
/* Bit Raptor · main: save, input, look switching, menu screens, and the frame loop. */
(() => {
const cv = $('view'), ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
const tube = $('tube'), stage = $('stage'), bloomCtx = $('bloom').getContext('2d');
const root = document.documentElement;

/* ---------- save: progress and options live in this browser only ---------- */
/* Add ?test to the address to open every mission for testing. It plays from a save of its own, so a real game is never touched. */
const TEST = /[?&]test\b/.test(location.search);
const SAVE_KEY = TEST ? 'bitraptor.test.v1' : 'bitraptor.save.v1', OPTS_KEY = 'bitraptor.opts.v1';
/* Every chapter is a fresh start: a pilot comes to it with no credits and no upgrades, and each chapter keeps its own from then on. That is a kit.
   The save holds the kit of the chapter the hangar shows as plain keys (save.credits, save.cannon and so on), which is what the rest of the game reads,
   and the kits of the other chapters in save.kits, by chapter number. swapKit is the only place they change over. Cleared missions and intel belong to the whole game.
   So does the level of a `shared` armory item, which is the overcharge: it is a plain key like the rest, but no kit holds it, so it is the same in every chapter.
   A test save has credits to spend in every chapter. */
const SHARED = SHOP.filter(it => it.shared), OVER = byId(SHOP, 'overcharge');
const freshKit = () => Object.assign({ credits: TEST ? 60000 : 0, active: null }, Object.fromEntries(SHOP.filter(it => !it.shared).map(it => [it.id, it.start])));
const KIT_KEYS = Object.keys(freshKit());
const freshSave = () => Object.assign({ v: 2, chapter: 0, cleared: {}, intel: {}, kits: {}, seen: {} }, Object.fromEntries(SHARED.map(it => [it.id, it.start])), freshKit()); // chapter is the one the hangar shows; seen: the chapters whose opening has played
function swapKit(i) {
  if (i === save.chapter) return;
  save.kits[save.chapter] = Object.fromEntries(KIT_KEYS.map(k => [k, save[k]])); Object.assign(save, save.kits[i] || freshKit()); delete save.kits[i]; save.chapter = i;
}
/* The overcharge is carried from chapter to chapter, but in each one it does nothing, and the armory doesn't show it, until that chapter's cannon is at the level its `after` names.
   So a new chapter is still a fresh start. This is the overcharge level that counts right now, or would with the cannon at another level. */
const overLevel = (cannon = save.cannon) => cannon >= OVER.after[1] ? save.overcharge : 0;
const opts = { autofire: true, mute: false, fx: true, d: null, p: null, e: null, vMaster: 10, vMusic: 8, vFx: 8 }; // d, p, e: detail, palette and enemy art; null is AUTO. The volumes run 0 to 10
let save = freshSave(), hasSave = false;
function readStore() {
  try { const o = JSON.parse(localStorage.getItem(OPTS_KEY)); if (o) Object.assign(opts, o); } catch (e) { /* storage may be unavailable */ }
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && typeof s.credits === 'number') adopt(s); } catch (e) { /* start fresh */ }
  if (TEST && !hasSave) { adopt(freshSave()); swapKit(CHAPTERS.length - 1); } // a test save opens on the newest chapter
  if (opts.d && !byId(DETAILS, opts.d)) opts.d = null;
  if (opts.p && !byId(PALETTES, opts.p)) opts.p = null;
  if (opts.e && !byId(ENEMY_ART, opts.e)) opts.e = null;
  for (const [k, , full] of VOLS) opts[k] = Number.isFinite(opts[k]) ? clamp(Math.round(opts[k]), 0, 10) : full;
}
/* the enemy ids from before they were renamed: an older save keeps its intel counts under the new ids */
const OLD_IDS = { drone: 'goblin', dart: 'dartwing', orb: 'squid', gun: 'orc', heavy: 'ogre', turret: 'sentry', crawler: 'scorpion',
  bulwark: 'goblinChief', thresher: 'hillOgre', whiteout: 'cyclops', anvil: 'lizardKing', prism: 'fallenAngel', crown: 'darkPrince' };
function adopt(s) {
  /* A save from before each chapter kept its own credits and gear had one wallet and one ship for the whole game. Its progress stands, and every chapter starts fresh. */
  const old = s.v !== 2;
  save = Object.assign(freshSave(), old ? { chapter: s.chapter | 0 } : s); save.cleared = s.cleared || {}; save.intel = Object.assign({}, s.intel || oldIntel(save.cleared)); save.kits = old ? {} : s.kits || {}; hasSave = true;
  for (const k of KIT_KEYS) if (typeof save[k] === 'number' && !(save[k] >= 0)) save[k] = freshKit()[k]; // a number that makes no sense
  /* A save from before the overcharge was carried between chapters has a level of it in every chapter's kit. The whole game gets the highest of them. */
  for (const it of SHARED) {
    let L = save[it.id] >= 0 ? Math.floor(save[it.id]) : it.start;
    for (const k in save.kits) { const kit = save.kits[k]; if (kit && it.id in kit) { if (kit[it.id] > L) L = Math.floor(kit[it.id]); delete kit[it.id]; } }
    save[it.id] = L;
  }
  if (!CHAPTERS[save.chapter] || !chapterOpen(save.chapter)) swapKit(0);
  save.seen = Object.assign({}, s.seen); CHAPTERS.forEach((c, i) => { if (i === save.chapter || c.missions.some(m => save.cleared[m.id])) save.seen[i] = true; }); // a chapter already begun has had its opening
  for (const k in OLD_IDS) if (k in save.intel) { const id = OLD_IDS[k]; save.intel[id] = (save.intel[id] || 0) + save.intel[k]; delete save.intel[k]; }
}
function storeSave() { hasSave = true; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* play on without saving */ } }
function storeOpts() { try { localStorage.setItem(OPTS_KEY, JSON.stringify(opts)); } catch (e) { /* ignore */ } }

/* ---------- intel: one file per enemy type. save.intel[id] is how many you have slain; a missing id is a closed file ---------- */
const FILES = INTEL.map(e => {
  const B = BOSSES[e.id];
  const seen = MISSIONS.filter(m => B ? m.boss === e.id : e.id === 'sentry' ? m.ter.tur > 0
    : m.script.some(w => WAVE_FOE[w[1]] === e.id) || (!!m.boss && BOSSES[m.boss].phases.some(ph => ph.some(st => WAVE_FOE[st[0]] === e.id))));
  return { id: e.id, B, D: B || FOE[e.id], seen, name: B ? B.name : e.name, cls: e.cls, gun: e.gun, note: e.note };
});
/* a save from before the files existed: open what its cleared missions must have met, with no count */
function oldIntel(cleared) { const o = {}; for (const f of FILES) if (f.seen.some(m => cleared[m.id])) o[f.id] = 0; return o; }
const STEP_TEXT = {
  fan: st => 'AIMED FAN OF ' + st[1], ring: st => 'RING OF ' + st[1], twin: (st, B) => 'VOLLEY OF ' + B.guns.length, stream: () => 'AIMED STREAM', spiral: () => 'DOUBLE SPIRAL', beam: () => 'EYE BEAM',
  dive: () => 'DIVES AND BREACHES', fade: () => 'VANISHES', leap: () => 'LEAPS', arms: st => st[1] + ' ARMS', lob: st => st[1] + ' BOULDERS', scream: st => 'SCREAM OF ' + st[1],
  owls: st => st[1] + ' ' + byId(FILES, 'snowOwl').name + 'S', hammers: st => st[1] + ' ' + byId(FILES, 'hammerhead').name + 'S', slam: st => 'BREAKS ICE X' + st[1],
  goblins: st => st[1] + ' ' + byId(FILES, 'goblin').name + 'S', dartwings: st => st[1] + ' ' + byId(FILES, 'dartwing').name + 'S',
  riddle: st => 'RING OF ' + st[1] + ', HALF FALSE', beetles: st => st[1] + ' ' + byId(FILES, 'beetle').name + 'S',
  spikes: st => st[1] + ' TAIL SPIKES' + (st[2] ? ', HALF FALSE' : ''), wisp: () => 'CALLS A ' + byId(FILES, 'wisp').name,
  gaze: () => 'STONE GAZE', glare: () => 'A SWEEP OF GLARE', curtain: () => 'CURTAIN OF FIRE', split: () => 'TRADES PLACES WITH COPIES',
  falcons: st => st[1] + ' ' + byId(FILES, 'falcon').name + 'S' + (st[2] ? ', HALF FALSE' : ''),
};
/* one boss phase as a list of its attacks, wrapped between attacks to fit the file page */
function phaseLines(B, ph) {
  const out = [], n = {}, lines = [''];
  for (const st of ph) { const f = STEP_TEXT[st[0]]; if (!f) continue; const t = f(st, B); if (n[t]) n[t]++; else { n[t] = 1; out.push(t); } }
  out.forEach((t, i) => {
    const s = (n[t] > 1 ? t + ' X' + n[t] : t) + (i < out.length - 1 ? ',' : ''), L = lines.length - 1;
    if (lines[L] && (lines[L] + ' ' + s).length > 30) lines.push(s); else lines[L] += (lines[L] ? ' ' : '') + s;
  });
  return lines;
}

/* ---------- state ---------- */
const G = { state: 'title', tab: 0, sels: {}, scroll: {}, mission: null, lo: null, cur: null, bg: null, bgId: null, T: null, toast: null, confirmNew: false, report: null, ptr: { x: -1, y: -1, down: false } };
const ui = { items: [], n: 0, onLR: null, onBack: null, foot: '' };
const keys = {};
const selKey = () => G.state === 'hangar' ? 'hangar' + G.tab : G.state;
const getSel = () => G.sels[selKey()] || 0;
const setSel = v => { G.sels[selKey()] = v; };
const inFlight = () => G.state === 'play' || G.state === 'pause' || G.state === 'debrief' || G.state === 'failed';
/* a mission, or an armory item. A need that is a list is met by any one of them: that is how a chapter opens after either chapter of the pair before it. */
const isOpen = m => TEST || !m.need || [].concat(m.need).some(id => !!save.cleared[id]);
/* how many Core Shards the pilot holds: one for each Shard Guardian beaten. The Core's chapter opens only with all of them. */
const shards = () => CHAPTERS.filter(c => !!lastOf(c).shard && save.cleared[lastOf(c).id]).length;
const chapterOpen = i => isOpen(CHAPTERS[i].missions[0]) && (TEST || !CHAPTERS[i].core || shards() >= SHARD.of);
const here = () => CHAPTERS[save.chapter].missions; // the missions the hangar lists
const many = () => CHAPTERS.length > 1 && chapterOpen(1);
const tagOf = m => (many() ? m.ch + 1 + '-' : '') + m.tag; // a mission's number, with its chapter's once a second one is open
/* the missions an enemy appears in, for its intel file; a chapter it never leaves is one entry */
function seenIn(seen) { return !many() ? seen.filter(m => !m.ch).map(m => m.tag) : CHAPTERS.flatMap((c, i) => { const on = seen.filter(m => m.ch === i); return !chapterOpen(i) ? [] : c.missions.length > 1 && on.length === c.missions.length ? [i + 1 + '-ALL'] : on.map(tagOf); }); }
const demoLoadout = () => ({ cannon: 2, sec: { seek: 1, scat: 0, lance: 0 }, active: 'seek', plating: 0, nova: 0 });
const loadout = () => ({ cannon: save.cannon, overcharge: overLevel(), sec: Object.fromEntries(SEC_ORDER.map(k => [k, save[k]])), active: save.active, plating: save.plating, magnet: save.magnet, nova: save.nova });
const toast = s => { G.toast = { s, t: 1.8 }; };

/* ---------- look: each mission has its own detail + palette, and special missions draw the enemies as creatures. Setup can override any of the three; the hotkeys, the first two ---------- */
const DET_IDS = [null].concat(DETAILS.map(d => d.id)), PAL_IDS = [null].concat(PALETTES.map(p => p.id)), ART_IDS = [null].concat(ENEMY_ART.map(a => a.id));
const artFor = def => opts.e || (def.special ? 'creatures' : 'ships');
/* the mission whose look the screen wears: the one in flight, the one picked in the hangar, or on the chapter map the first of the chapter picked there */
function lookDef() {
  if (inFlight()) return G.cur;
  if (G.state === 'chapters') { const c = CHAPTERS[G.sels.chapters || 0]; return c && chapterOpen(G.sels.chapters || 0) ? c.missions[0] : here()[0]; }
  return G.state === 'hangar' ? here()[G.sels.hangar0 || 0] || here()[0] : here()[0];
}
/* Size the screen. With a mouse it sits centred at a whole-number scale. On a touch device, or in a narrow window, it runs edge to edge;
   a touch device also keeps room for the button deck: under the screen when upright, either side of it when sideways. */
const DECK_H = 176, DECK_W = 108;
let touchUi = false;
function fit() {
  const box = touchUi ? document.body : stage, cs = getComputedStyle(box);
  const W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  let bw = W, bh = H;
  if (touchUi) { const land = W > H; root.classList.toggle('land', land); if (land) bw -= DECK_W * 2; else bh -= DECK_H; }
  if (bw <= 0 || bh <= 0) return;
  let s = Math.min(bw / VW, bh / VH); const si = Math.floor(s);
  if (!touchUi && W >= 620 && si >= 1 && si / s >= 0.8) s = si;
  tube.style.width = Math.round(VW * s) + 'px'; tube.style.height = Math.round(VH * s) + 'px'; tube.style.setProperty('--s', s); tube.classList.toggle('lo', s < 2);
}
function setTouch(on) { if (on === touchUi) return; touchUi = on; root.classList.toggle('touch', on); if (!on) root.classList.remove('land'); fit(); }
const fsOk = !!(document.fullscreenEnabled && root.requestFullscreen);
function toggleFs() {
  Sfx.ui();
  try { const p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* the browser said no */ }
}
function applyLook() {
  const def = lookDef(), T = theme(opts.d || def.look.d, opts.p || def.look.p);
  setEnemyArt(artFor(def));
  if (T !== G.T) { G.T = T; tube.className = 'tube fx-' + T.fx + (T.bloom ? ' has-bloom' : ''); fit(); }
  if (G.mission) G.mission.setTheme(T);
  if (!inFlight()) {
    if (!G.bg || G.bgId !== def.id) { G.bg = new Mission(def, T, demoLoadout(), { attract: true }); G.bgId = def.id; for (let i = 0; i < 90; i++) G.bg.update(1 / 60); }
    else G.bg.setTheme(T);
  }
}
function lookToast() { toast('LOOK: ' + G.T.dname + ' + ' + G.T.pname + (opts.d || opts.p ? '' : ' (AUTO)')); }
function cycleLook(which, dir) {
  const list = which === 'd' ? DET_IDS : PAL_IDS;
  opts[which] = list[mod(list.indexOf(opts[which]) + dir, list.length)];
  storeOpts(); applyLook(); lookToast(); Sfx.ui();
}
function autoLook() { opts.d = opts.p = opts.e = null; storeOpts(); applyLook(); lookToast(); Sfx.ui(); }
function cycleArt() { opts.e = ART_IDS[mod(ART_IDS.indexOf(opts.e) + 1, ART_IDS.length)]; storeOpts(); applyLook(); Sfx.ui(); }
function toggleMute() { opts.mute = !opts.mute; Sfx.setMuted(opts.mute); Music.setMuted(opts.mute); storeOpts(); if (!opts.mute) Sfx.ok(); }
/* Volumes: [option, label, the setting that plays at the level the game was mixed at]. Music and effects start at 8, which leaves room to turn either one up. */
const VOLS = [['vMaster', 'MASTER VOLUME', 10], ['vMusic', 'MUSIC VOLUME', 8], ['vFx', 'EFFECTS VOLUME', 8]];
function applyVolumes() { const g = VOLS.map(([k, , full]) => Math.pow(opts[k] / full, 1.5)); Sfx.setVolumes({ master: g[0], music: g[1], fx: g[2] }); }
function setVol(k, v) {
  opts[k] = clamp(v, 0, 10); if (opts.mute) { opts.mute = false; Sfx.setMuted(false); Music.setMuted(false); }
  applyVolumes(); storeOpts(); if (k !== 'vMusic') Sfx.coin(); // hear the new level; the music speaks for itself
}
/* a bar of ten blocks. A click sets it to the block clicked, or turns the last lit block off; Enter steps it up and wraps round to silence. */
function volBar(k, x, y, on, off) { for (let i = 0; i < 10; i++) { if (i < opts[k]) fill(x + i * 6, y, 5, 7, on); else fill(x + i * 6, y + 6, 5, 1, off); } }
const volAct = (k, x) => q => { const n = q ? Math.floor((q.x - x) / 6) + 1 : 0; if (n >= 1 && n <= 10) setVol(k, n === opts[k] ? n - 1 : n); else setVol(k, opts[k] >= 10 ? 0 : opts[k] + 1); };
const volKeys = k => { ui.onLR = d => setVol(k, opts[k] + d); };
/* TEMPORARY, while the hit sound is being chosen: G and H step back and forth through its takes, on any screen, and the choice is kept in opts.hit.
   Take this out with its two keys below, the line in start(), the entry in index.html's key list and Sfx.take in audio.js. */
function cycleHit(dir) {
  const all = Sfx.takes('hit'), i = mod(all.indexOf(Sfx.take('hit')) + dir, all.length);
  opts.hit = all[i]; storeOpts(); Sfx.take('hit', all[i]); toast('HIT SOUND ' + (i + 1) + ' OF ' + all.length + ': ' + all[i]);
}
function toggleAuto() { opts.autofire = !opts.autofire; storeOpts(); Sfx.ui(); if (G.state === 'play') toast('AUTOFIRE ' + (opts.autofire ? 'ON' : touchUi ? 'OFF. TOUCH TO FIRE' : 'OFF. HOLD SPACE OR CLICK')); }
function toggleFx() { opts.fx = !opts.fx; document.body.classList.toggle('nofx', !opts.fx); storeOpts(); Sfx.ui(); }

/* ---------- flow ---------- */
/* the item list belongs to the last drawn frame; drop it on any screen change so a fast second key press cannot hit a stale row */
function clearUi() { ui.items = []; ui.n = 0; ui.onLR = null; ui.onBack = null; ui.foot = ''; }
let dragId = null, dragX = 0, dragY = 0, lastType = 'mouse', flyTip = true;
function go(state) { G.state = state; root.classList.toggle('playing', state === 'play'); for (const k in keys) delete keys[k]; G.ptr.down = false; dragId = null; clearUi(); }
function goTitle() { G.mission = null; G.confirmNew = false; go('title'); }
function goIntro(i = save.chapter) { G.mission = null; save.seen[i] = true; if (!CHAPTERS[i].opening) { goHangar(); return; } G.intro = { ch: i, beat: 0, t: 0, all: false, hit: null }; go('intro'); }
/* show a chapter in the hangar, with its own credits and gear, and the next mission to fly picked */
function setChapter(i) { swapKit(i); storeSave(); G.sels.hangar0 = Math.max(0, here().findIndex(m => isOpen(m) && !save.cleared[m.id])); }
/* the chapter map, with a chapter picked on it: the one the hangar shows, unless another is named */
function goChapters(i = save.chapter) { G.mission = null; go('chapters'); setSel(i); }
/* into a chapter from the map: its opening plays the first time, then its hangar */
function enterChapter(i) {
  if (!CHAPTERS[i] || !chapterOpen(i)) { Sfx.no(); return; }
  Sfx.ok(); G.tab = 0; const first = !save.seen[i]; setChapter(i);
  if (first) goIntro(i); else goHangar();
}
function goHangar() { G.mission = null; go('hangar'); }
function newGame() {
  if (hasSave && !G.confirmNew) { G.confirmNew = true; Sfx.no(); return; }
  G.confirmNew = false; save = freshSave(); storeSave(); G.sels = {}; G.tab = 0; Sfx.ok(); goIntro();
}
/* A sortie of mission m with what the pilot owns. A mission scripted to its song is handed the song's clock, and the song starts again from the top with it. */
function fly(m) {
  const M = new Mission(m, G.T, G.lo, { wallet: save.credits, clock: Music.clock });
  if (m.sync) { Music.play(musicKey()); Music.again(); } else Music.ready('boss'); // any other mission changes song for its boss, so that one is sent for now
  return M;
}
function launch(m) {
  if (!isOpen(m)) { Sfx.no(); return; }
  swapKit(m.ch); G.cur = m; G.lo = loadout(); // a mission is flown with its own chapter's gear
  G.T = null; go('play'); applyLook();
  G.mission = fly(m);
  Sfx.ok();
  if (touchUi && flyTip) { flyTip = false; G.toast = { s: 'DRAG ANYWHERE TO FLY', t: 3.5 }; }
}
/* bank a sortie's takings, win or lose; returns how many intel files it opened */
function bank() {
  const M = G.mission, d = M.stats.downed; let opened = 0;
  save.nova = G.lo.nova; save.active = G.lo.active; save.credits += M.stats.earned; M.shake = 0;
  for (const k in d) { if (!byId(FILES, k)) continue; /* a part of a boss has no file */ if (save.intel[k] == null) opened++; save.intel[k] = (save.intel[k] || 0) + d[k]; }
  return opened;
}
function finish(res) {
  const M = G.mission, m = G.cur, first = !save.cleared[m.id]; let bonus = 0;
  const intel = bank();
  if (res === 'clear') { bonus = first ? m.bonus : Math.round(m.bonus * 0.25); save.cleared[m.id] = true; save.credits += bonus; }
  storeSave();
  G.report = { earned: M.stats.earned, bonus, first, kills: M.stats.kills, total: M.stats.total, intel, final: res === 'clear' && first && m === lastOf(CHAPTERS[m.ch]) && !!CHAPTERS[m.ch].ending };
  go(res === 'clear' ? 'debrief' : 'failed'); setSel(0);
}
function afterDebrief() {
  Sfx.ok();
  if (G.report.final) { go('ending'); setSel(0); return; }
  const next = here().findIndex(m => isOpen(m) && !save.cleared[m.id]);
  if (next >= 0) G.sels.hangar0 = next;
  G.tab = 0; goHangar();
}
/* a song that a mission is scripted to stops with the game and carries on with it; any other plays on through the pause */
function pause() { if (G.state !== 'play') return; go('pause'); setSel(0); Sfx.ui(); Music.hold(true); }
function resume() { if (G.state !== 'pause') return; go('play'); Sfx.ui(); Music.hold(false); }
function abort() { const n = bank(); storeSave(); Sfx.ui(); goHangar(); if (n) toast('NEW INTEL FILES: ' + n); }
function swapSec() {
  const lo = G.lo, own = SEC_ORDER.filter(k => lo.sec[k] > 0); if (!own.length) { Sfx.no(); return; }
  lo.active = own[mod(own.indexOf(lo.active) + 1, own.length)]; Sfx.ui();
}
const priceOf = it => { const L = save[it.id]; if (L >= it.max) return null; return it.endless ? overchargePrice(L) : it.consumable ? it.prices[0] : it.prices[L - it.start]; };
/* in this chapter's armory: a secondary weapon is one of the chapter's three, and any gear an item builds on has reached the level it asks for */
const stocked = it => isOpen(it) && (it.cat !== 'sec' || CHAPTERS[save.chapter].sec.includes(it.id)) && (!it.after || save[it.after[0]] >= it.after[1]);
function buy(it) {
  const price = priceOf(it); if (price == null || save.credits < price) { Sfx.no(); return; }
  const asleep = !overLevel();
  save.credits -= price; save[it.id]++; if (it.cat === 'sec' && !save.active) save.active = it.id;
  if (asleep && it !== OVER && overLevel()) toast('OVERCHARGE ONLINE: ' + pct(overcharge(save.overcharge))); // this chapter's cannon has just reached the level a carried overcharge waits for
  storeSave(); Sfx.buy();
}
function cycleEquip() {
  const own = SEC_ORDER.filter(k => save[k] > 0); if (!own.length) { Sfx.no(); return; }
  save.active = own[mod(own.indexOf(save.active) + 1, own.length)]; storeSave(); Sfx.ui();
}

/* ---------- drawing helpers ---------- */
const fill = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); };
const panel = (x, y, w, h, U) => { fill(x, y, w, h, U.panel); box(x, y, w, h, U.line); };
const txt = (s, x, y, c, sc) => drawText(ctx, s, x, y, c, sc);
const txtC = (s, cx, y, c, sc) => drawText(ctx, s, Math.round(cx - textW(s, sc) / 2), y, c, sc);
const txtR = (s, rx, y, c) => drawText(ctx, s, rx - textW(s), y, c);
const tiny = (s, x, y, c) => drawTiny(ctx, s, x, y, c);
const tinyC = (s, cx, y, c) => drawTiny(ctx, s, Math.round(cx - tinyW(s) / 2), y, c);
const tinyR = (s, rx, y, c) => drawTiny(ctx, s, rx - tinyW(s), y, c);
const patterns = new Map();
function dither(x, y, w, h, c) {
  let p = patterns.get(c);
  if (!p) { const [pc, px] = mk(2, 2); px.fillStyle = c; px.fillRect(0, 0, 1, 1); px.fillRect(1, 1, 1, 1); p = ctx.createPattern(pc, 'repeat'); patterns.set(c, p); }
  ctx.fillStyle = p; ctx.fillRect(x, y, w, h);
}
/* row: keyboard-selectable; hot: mouse-only. Both are rebuilt every frame. */
function row(x, y, w, h, act, dis) { const k = ui.n++; ui.items.push({ x, y, w, h, act, k, dis }); return k === getSel(); }
function hot(x, y, w, h, act) { ui.items.push({ x, y, w, h, act, k: -1 }); const p = G.ptr; return p.x >= x && p.x < x + w && p.y >= y && p.y < y + h; }
function menuRow(label, cx, y, w, act, U) {
  const x = Math.round(cx - w / 2), sel = row(x, y, w, 13, act);
  if (sel) fill(x, y, w, 13, U.sel);
  txtC(label, cx, y + 3, sel ? U.selfg : U.fg);
}
function button(label, x, y, w, act, U) {
  const over = hot(x, y, w, 14, act);
  fill(x, y, w, 14, over ? U.sel : U.panel); box(x, y, w, 14, over ? U.sel : U.hi);
  txtC(label, x + w / 2, y + 4, over ? U.selfg : U.hi);
}
function para(str, x, y, max, c) { for (const ln of wrapText(str, max)) { txt(ln, x, y, c); y += 9; } return y; }

/* ---------- screens ---------- */
function drawTitle(U) {
  dither(0, 0, VW, VH, U.bg);
  TitleCard.draw(ctx, G.T, performance.now() / 1000, 'CHAPTER ' + NUMBERS[save.chapter] + ': ' + CHAPTERS[save.chapter].name);
  const rows = [];
  if (hasSave) rows.push(['CONTINUE', () => { Sfx.ok(); goHangar(); }]);
  rows.push([G.confirmNew ? 'ERASE SAVE? PRESS AGAIN' : 'NEW GAME', newGame]);
  rows.push(['SOUND: ' + (opts.mute ? 'OFF' : 'ON'), toggleMute]);
  const w = 170, h = rows.length * 15 + 9, y0 = 168 - (h >> 1);
  panel((VW - w) / 2, y0, w, h, U);
  rows.forEach((r, i) => menuRow(r[0], VW / 2, y0 + 5 + i * 15, w - 10, r[1], U));
  fill(0, VH - 17, VW, 17, U.bg); fill(0, VH - 17, VW, 1, U.line);
  const upright = touchUi && !root.classList.contains('land') && ((performance.now() / 3200) | 0) & 1;
  tinyC(TEST ? 'TEST MODE - EVERY MISSION OPEN - YOUR REAL SAVE IS SAFE' : !touchUi ? 'ARROWS AND ENTER, OR THE MOUSE' : upright ? 'TURN SIDEWAYS FOR A BIGGER SCREEN' : 'TAP A ROW TO PICK IT, THEN OK', VW / 2, VH - 10, U.dim);
}

/* ---------- a chapter's opening: its words are in CHAPTERS in data.js ---------- */
const TYPE_RATE = 30, LINE_GAP = 12; // letters a second, and the pause between lines, in letters
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function drawIntro(U, dt) {
  const I = G.intro, O = CHAPTERS[I.ch].opening, lines = O.pages[I.beat], last = I.beat === O.pages.length - 1, n = I.all ? 999 : Math.floor(I.t * TYPE_RATE), done = n >= lines[0].length + LINE_GAP + lines[1].length;
  I.t += dt;
  const p = I.beat ? 1 : clamp((I.t - 1) / 4, 0, 1), k = lerp(O.sun[0], O.sun[1], p * p * (3 - 2 * p));
  if (k >= 1 && O.sun[0] < 1 && I.hit == null) { I.hit = 0; Sfx.warn(); } else if (I.hit != null) I.hit += dt;
  const up = clamp((I.t - 1.6) / 2, 0, 1);
  TitleCard.eclipse(ctx, G.T, performance.now() / 1000, k, last && O.ship ? lerp(160, 64, up * (2 - up)) : null);
  /* static: a burst as the sun goes out, then a few stray lines while the radio talk is on screen */
  const noise = calm.matches || I.hit == null ? 0 : I.hit < 0.7 ? 70 : I.beat === 1 ? 7 : 0, f = Math.floor(performance.now() / 60);
  for (let i = 0; i < noise; i++) fill(Math.floor(hash2(i, f, 1) * VW), Math.floor(hash2(i, f, 2) * 124), 4 + Math.floor(hash2(i, f, 3) * 34), 1, i % 3 ? U.line : U.dim);
  const typed = (s, y, m, c) => { if (m > 0) txt(s.slice(0, m), Math.round((VW - textW(s)) / 2), y, c); };
  typed(lines[0], 158, n, U.fg); typed(lines[1], 174, n - lines[0].length - LINE_GAP, last ? U.hi : U.fg);
  tinyC((touchUi ? 'TAP' : 'ENTER') + (last ? ' FOR THE HANGAR' : ' TO GO ON - ' + (touchUi ? 'BACK' : 'ESC') + ' TO SKIP'), VW / 2, VH - 12, U.dim);
  /* the first press finishes the typing, the next moves on */
  row(0, 0, VW, VH, () => { if (!done) { I.all = true; return; } if (last) { Sfx.ok(); goHangar(); return; } Sfx.ui(); I.beat++; I.t = 0; I.all = false; });
  ui.onBack = () => { Sfx.ok(); goHangar(); };
}

const TABS = ['MISSIONS', 'ARMORY', 'INTEL', 'SETUP'];
const RULES = 'ENEMY SHOT: 1 SHIELD - RAM OR BEAM: 2 - WARLORD RAM: 3 - ARMOR 1 = ONE BOLT';
const FOOT = ['UP/DOWN PICK - ENTER LAUNCH - LEFT/RIGHT TABS - ESC TITLE', 'UP/DOWN PICK - ENTER BUY - LEFT/RIGHT TABS - ESC TITLE', RULES, 'UP/DOWN PICK - ENTER CHANGE - LEFT/RIGHT TABS - ESC TITLE'];
const FOOT_TOUCH = ['TAP A MISSION, THEN LAUNCH', 'TAP AN ITEM, THEN BUY OR UPGRADE', RULES, 'TAP A ROW TO PICK IT, AGAIN TO CHANGE IT'];
function setTab(i) { if (i !== G.tab) { G.tab = i; clearUi(); Sfx.ui(); } }
function drawHangar(U) {
  dither(0, 0, VW, VH, U.bg);
  fill(0, 0, VW, 33, U.bg); fill(0, 33, VW, 1, U.line);
  txt('HANGAR', 8, 5, U.hi); txtR('CR ' + fmtCr(save.credits), VW - 8, 5, U.fg);
  /* the Core Shards, once there is one to show: a diamond for each of the six, filled for those held */
  const held = shards();
  if (held) { tiny(SHARD.name + 'S', 98, 7, U.dim); for (let i = 0; i < SHARD.of; i++) { const x = 98 + tinyW(SHARD.name + 'S') + 8 + i * 9; for (let j = -3; j <= 3; j++) { const w = 3 - Math.abs(j); if (i < held || !w || Math.abs(j) === 3) fill(x - w, 9 + j, w * 2 + 1, 1, i < held ? PICKUP.shard : U.dim); else { fill(x - w, 9 + j, 1, 1, U.dim); fill(x + w, 9 + j, 1, 1, U.dim); } } } }
  TABS.forEach((n, i) => {
    const x = 8 + i * 77, on = G.tab === i;
    fill(x, 17, 73, 13, on ? U.sel : U.panel); if (!on) box(x, 17, 73, 13, U.line);
    txtC(n, x + 37, 20, on ? U.selfg : U.dim); hot(x, 17, 73, 13, () => setTab(i));
  });
  ui.onLR = d => setTab(mod(G.tab + d, TABS.length));
  ui.onBack = () => { Sfx.ui(); goTitle(); };
  panel(6, 37, 166, 165, U); panel(176, 37, 138, 165, U);
  [tabMissions, tabArmory, tabIntel, tabSetup][G.tab](U);
  fill(0, 206, VW, 18, U.bg); fill(0, 206, VW, 1, U.line);
  tinyC(ui.foot || (touchUi ? FOOT_TOUCH : FOOT)[G.tab], VW / 2, 213, U.dim);
}
/* The left panel's list: entries of { h, gap, act, draw(y, sel) }. An entry without an act is a heading. gap is space above it.
   A list taller than the panel scrolls to keep the picked row in view, with a bar down the right edge. */
const LIST_Y = 38, LIST_H = 163;
function list(entries, U) {
  const pickAt = getSel(); let y = 0, n = 0, top = 0, end = 0;
  for (const e of entries) { y += e.gap || 0; e.y = y; y += e.h; if (e.act && n++ === pickAt) { top = e.y; end = y; } }
  const key = selKey(), max = Math.max(0, y - LIST_H), off = G.scroll[key] = clamp(clamp(G.scroll[key] || 0, end + 12 - LIST_H, top - 12), 0, max);
  ctx.save(); ctx.beginPath(); ctx.rect(7, LIST_Y, 164, LIST_H); ctx.clip();
  for (const e of entries) {
    const ey = LIST_Y + e.y - Math.round(off), y0 = Math.max(ey, LIST_Y), h = Math.min(ey + e.h, LIST_Y + LIST_H) - y0; // the part that shows, which is the part a pointer can hit
    const sel = e.act ? row(9, y0, 160, Math.max(0, h), e.act) : false; if (h <= 0) continue;
    if (sel) fill(9, ey, 160, e.h, U.sel);
    e.draw(ey, sel);
  }
  ctx.restore();
  if (max) { const bar = Math.round(LIST_H * LIST_H / y); fill(169, LIST_Y, 2, LIST_H, U.bg); fill(169, LIST_Y + Math.round((LIST_H - bar) * off / max), 2, bar, U.hi); }
}
function tabMissions(U) {
  const M = here(), open = CHAPTERS.filter((c, i) => chapterOpen(i)).length, top = open > 1 ? 64 : 41; // the chapter row, once there is one, sits above the missions
  M.forEach((m, i) => {
    const y = top + i * 15, open = isOpen(m), done = !!save.cleared[m.id], sel = row(9, y, 160, 14, () => launch(m));
    if (sel) fill(9, y, 160, 14, U.sel);
    txt(m.tag, 13, y + 4, sel ? U.selfg : m.special ? U.warn : U.hi);
    txt(m.name, 33, y + 4, sel ? U.selfg : open ? U.fg : U.dim);
    tinyR(done ? 'CLEAR' : open ? 'OPEN' : 'LOCKED', 165, y + 5, sel ? U.selfg : done ? U.hi : U.dim);
  });
  /* Once a second chapter is open, a row above the missions opens the chapter map. It is still the last item in the list, so a selection number stays a mission's own;
     the list goes round, so up from the first mission reaches it and down from it comes back. */
  if (open > 1) {
    const y = 41, sel = row(9, y, 160, 14, () => { Sfx.ui(); goChapters(); }); fill(13, y + 18, 152, 1, U.line);
    if (sel) fill(9, y, 160, 14, U.sel);
    txt('CHAPTER ' + (save.chapter + 1), 13, y + 4, sel ? U.selfg : U.hi); txtR(CHAPTERS[save.chapter].name, 165, y + 4, sel ? U.selfg : U.fg);
    if (sel) {
      tiny('CHAPTER ' + NUMBERS[save.chapter], 181, 42, U.dim); txt(CHAPTERS[save.chapter].name, 181, 51, U.hi);
      const yy = para('SEE EVERY CHAPTER ON THE MAP, AND CHOOSE ONE. EACH KEEPS ITS OWN CREDITS AND GEAR.', 181, 66, 21, U.fg);
      tiny('CLEARED ' + M.filter(m => save.cleared[m.id]).length + ' OF ' + M.length, 181, yy + 6, U.dim);
      button('CHAPTER MAP', 181, 183, 128, () => { Sfx.ui(); goChapters(); }, U); return;
    }
  }
  const m = M[Math.min(getSel(), M.length - 1)], x = 181; let y = 42;
  tiny(m.special ? 'SPECIAL OP' : 'MISSION ' + m.tag, x, y, m.special ? U.warn : U.dim); y += 9;
  txt(m.name, x, y, U.hi); y += 12;
  tiny('LOOK: ' + G.T.dname + ' + ' + G.T.pname, x, y, U.dim); y += 10;
  y = para(m.desc, x, y, 21, U.fg) + 4;
  tiny(save.cleared[m.id] ? 'REPLAY BONUS' : 'CLEAR BONUS', x, y, U.dim); y += 8;
  txt('CR ' + fmtCr(save.cleared[m.id] ? Math.round(m.bonus * 0.25) : m.bonus), x, y, U.fg);
  if (isOpen(m)) button('LAUNCH', 181, 183, 128, () => launch(m), U);
  else { tiny('LOCKED', x, 181, U.warn); tiny('CLEAR ' + byId(MISSIONS, [].concat(m.need)[0]).name + ' FIRST', x, 190, U.warn); }
}
/* The armory's numbers. Each stat row is [label, value at that level], worked out from GEAR, so the table follows any retuning.
   A weapon's damage per second counts every bolt, missile or pellet as a hit. */
const n1 = v => String(Math.round(v * 10) / 10);
const flailSum = v => { let s = 0, d = v.d; for (let h = 0; h <= v.hops; h++) { s += d; d *= GEAR.flail.fall; } return s; }; // one arc's damage when every jump lands
const DPS = { cannon: v => v.x.length * v.d / v.cool, seek: v => v.pairs * 2 * v.d / v.cool, scat: v => v.n * v.d / v.cool, lance: v => v.dps, flail: v => flailSum(v) / v.cool, talon: v => v.d / v.cool };
const n2 = v => String(Math.round(v * 100) / 100), pct = v => '+' + n2(v * 100) + '%';
const charged = (L = overLevel()) => 1 + overcharge(L); // what overcharge multiplies the cannon's damage by; the cannon's own numbers below include it, at the level where it wakes and above
const dpsOf = (id, L) => DPS[id](GEAR[id].lv[L - 1]) * (id === 'cannon' ? charged(overLevel(L)) : 1);
const shieldAt = L => GEAR.shield.base + GEAR.shield.per * L;
const STATS = {
  cannon: L => { const g = GEAR.cannon, v = g.lv[L - 1]; return [['BOLTS', v.x.length], ['DAMAGE EACH', n2(v.d * charged(overLevel(L)))], ['VOLLEYS / SEC', n1(1 / v.cool)], ['DAMAGE / SEC', n1(dpsOf('cannon', L))], ['BOLT SPEED', g.speed]]; },
  overcharge: L => [['CANNON DAMAGE', pct(overcharge(L))], ['STEP SIZE', pct(overcharge(L) - overcharge(L - 1))], ['DAMAGE / SEC', n1(DPS.cannon(GEAR.cannon.lv[save.cannon - 1]) * charged(L))], ['CEILING', pct(GEAR.overcharge.cap)]],
  seek: L => { const g = GEAR.seek, v = g.lv[L - 1]; return [['MISSILES', v.pairs * 2], ['DAMAGE EACH', n1(v.d)], ['RELOAD', v.cool + ' S'], ['DAMAGE / SEC', n1(DPS.seek(v))], ['TOP SPEED', g.speed]]; },
  scat: L => { const g = GEAR.scat, v = g.lv[L - 1]; return [['PELLETS', v.n], ['DAMAGE EACH', n1(v.d)], ['VOLLEYS / SEC', n1(1 / v.cool)], ['DAMAGE / SEC', n1(DPS.scat(v))], ['FAN WIDTH', Math.round(v.spread * 180 / Math.PI) + ' DEG'], ['PELLET SPEED', g.speed]]; },
  lance: L => { const v = GEAR.lance.lv[L - 1]; return [['DAMAGE / SEC', n1(v.dps)], ['BEAM WIDTH', v.w * 2 + ' PX']]; },
  flail: L => { const g = GEAR.flail, v = g.lv[L - 1]; return [['FIRST HIT', n1(v.d)], ['EACH JUMP', 'X' + g.fall], ['TARGETS', v.hops + 1], ['ARCS / SEC', n1(1 / v.cool)], ['DAMAGE / SEC', n1(DPS.flail(v))], ['REACH', g.reach + ' PX'], ['JUMP RANGE', v.jump + ' PX']]; },
  talon: L => { const g = GEAR.talon, v = g.lv[L - 1]; return [['DAMAGE EACH', n2(v.d)], ['SHOTS / SEC', n1(1 / v.cool)], ['DAMAGE / SEC', n1(DPS.talon(v))], ['TURN, DEG / SEC', Math.round(g.turn[L - 1] * 180 / Math.PI)], ['BOLT SPEED', g.speed]]; },
  plating: L => [['SHIELD UNITS', shieldAt(L) / 10]],
  magnet: L => [['PULL RANGE', GEAR.magnet[L] + ' PX']],
  nova: () => [['DAMAGE', GEAR.nova.d], ['REACH', 'WHOLE SCREEN'], ['ENEMY FIRE', 'WIPED']],
};
/* Now and next level side by side; an arrow marks each number the upgrade changes. Gear you do not own yet shows level 1 alone. */
function statTable(it, L, x, y, U) {
  const f = STATS[it.id], now = L > 0 || it.cat === 'ship' || it.consumable ? f(L) : null, next = !it.consumable && L < it.max ? f(L + 1) : null;
  tiny((it.consumable ? 'CARRIED ' : 'LEVEL ') + L + (it.endless ? '' : ' OF ' + it.max), x, y, U.dim);
  if (now && next) { tinyR('NOW', 270, y, U.dim); tinyR('NEXT', 309, y, U.hi); } else if (next) tinyR('AT LEVEL 1', 309, y, U.hi);
  fill(x, y + 7, 128, 1, U.line); y += 11;
  (now || next).forEach((r, i) => {
    tiny(r[0], x, y, U.dim);
    if (now && next) {
      const a = String(r[1]), b = String(next[i][1]);
      tinyR(a, 270, y, U.fg); tinyR(b, 309, y, a === b ? U.dim : U.hi); if (a !== b) tiny('>', 274, y, U.hi);
    } else tinyR(r[1], 309, y, now ? U.fg : U.hi);
    y += 8;
  });
  const foot = touchUi && it.footTouch || it.foot; if (foot) tiny(foot, x, y + 2, U.dim);
}
/* the list: a heading per category, with the EQUIPPED row heading the weapons it switches between */
const armory = () => SHOP_CATS.flatMap(cat => [{ head: cat }].concat(cat.id === 'sec' ? [{ cat }] : [], SHOP.filter(it => it.cat === cat.id && stocked(it)).map(it => ({ cat, it }))));
function tabArmory(U) {
  const own = SEC_ORDER.filter(k => save[k] > 0), entries = armory(), picks = entries.filter(e => !e.head);
  list(entries.map(e => {
    if (e.head) return { h: 12, draw: y => { tiny(e.head.name, 13, y + 4, U.hi); tinyR(e.head.note, 165, y + 4, U.dim); } };
    const it = e.it;
    if (!it) return { h: 14, act: cycleEquip, draw: (y, sel) => { txt('EQUIPPED', 13, y + 4, sel ? U.selfg : U.hi); txtR(save.active ? SEC_NAME[save.active] : 'NONE', 165, y + 4, sel ? U.selfg : U.fg); } };
    return { h: 14, act: () => buy(it), draw: (y, sel) => {
      const L = save[it.id], step = it.max > 6 ? 4 : 6, pips = 165 - it.max * step; // a long row of levels gets narrower pips
      if (it.id === save.active) fill(9, y + 1, 2, 12, sel ? U.selfg : U.hi); // the one that is equipped
      txt(it.name, 13, y + 4, sel ? U.selfg : L > 0 ? U.fg : U.dim);
      if (it.endless) { tinyR(pct(overcharge(L)), 165, y + 5, sel ? U.selfg : L > 0 ? U.hi : U.dim); return; } // no last level, so no pips: what it adds so far
      if (DPS[it.id] && L > 0) tinyR(n1(dpsOf(it.id, L)) + ' DPS', pips - 4, y + 5, sel ? U.selfg : U.dim);
      for (let k = 0; k < it.max; k++) { const px = pips + k * step; if (k < L) fill(px, y + 4, step - 2, 6, sel ? U.selfg : U.hi); else box(px, y + 4, step - 2, 6, sel ? U.selfg : U.dim); }
    } };
  }), U);
  const e = picks[Math.min(getSel(), picks.length - 1)], x = 181;
  tiny(e.cat.name + ' - ' + e.cat.note, x, 42, U.dim);
  if (!e.it) {
    txt('EQUIPPED WEAPON', x, 50, U.hi);
    let yy = para('FIRES ALONGSIDE THE CANNON. ' + (touchUi ? 'TAP SWAP IN FLIGHT TO CHANGE.' : 'PRESS X IN FLIGHT TO SWAP.'), x, 62, 21, U.fg) + 4;
    tiny('OWNED', x, yy, U.dim); fill(x, yy + 7, 128, 1, U.line); yy += 11;
    if (own.length) own.forEach(k => { const on = k === save.active; txt(SEC_NAME[k], x, yy, on ? U.hi : U.fg); tinyR('LV ' + save[k] + ' - ' + n1(dpsOf(k, save[k])) + ' DPS', 309, yy + 1, on ? U.hi : U.dim); yy += 11; });
    else txt('NONE YET', x, yy, U.dim);
    if (own.length > 1) button('SWAP', 181, 183, 128, cycleEquip, U);
    return;
  }
  const it = e.it, L = save[it.id], price = priceOf(it);
  txt(it.name, x, 50, U.hi);
  para(it.desc, x, 62, 21, U.fg);
  statTable(it, L, x, 92, U);
  if (price == null) { txt(it.consumable ? 'FULL' : 'MAXED', x, 186, U.dim); return; }
  const can = save.credits >= price;
  txt('CR ' + fmtCr(price), x, 170, can ? U.fg : U.warn);
  if (can) button(it.consumable || L === 0 ? 'BUY' : 'UPGRADE', 181, 183, 128, () => buy(it), U);
  else tiny('NOT ENOUGH CREDITS', x, 188, U.warn);
}
function tabIntel(U) {
  const x = 181, files = FILES.filter(f => save.intel[f.id] != null || f.seen.some(m => chapterOpen(m.ch))); let have = 0;
  list(files.map((f, i) => {
    const n = save.intel[f.id], open = n != null; if (open) have++;
    return { h: 12, gap: !i ? 2 : !f.B !== !files[i - 1].B ? 3 : 0, act: () => {}, draw: (y, sel) => {
      txt(open ? f.name : '???', 13, y + 3, sel ? U.selfg : !open ? U.dim : f.B ? U.warn : U.fg);
      if (n > 0) tinyR('X' + fmtCr(n), 165, y + 4, sel ? U.selfg : U.dim);
    } };
  }), U);
  const f = files[Math.min(getSel(), files.length - 1)], n = save.intel[f.id], B = f.B, m = f.seen[0];
  const where = m ? (m.special ? 'SPECIAL OP ' : 'MISSION ') + tagOf(m) : '';
  tinyR('FILES ' + have + '/' + files.length, 309, 192, U.dim);
  if (n == null) {
    tiny('NO FILE YET', x, 42, U.dim); txt('???', x, 50, U.hi);
    para('SLAY ONE TO OPEN ITS FILE.', x, 66, 21, U.fg);
    if (m) { tiny(B ? 'A WARLORD, REPORTED OVER' : 'FIRST REPORTED OVER', x, 94, U.dim); txt(m.name, x, 103, U.fg); tiny(where, x, 114, U.dim); }
    return;
  }
  tiny(n > 0 ? 'SLAIN ' + fmtCr(n) : 'ON FILE', x, 192, U.dim);
  const im = getArt(G.T, artFor(m || MISSIONS[0])).spr[f.id]; // drawn the way it looks where it was first met
  if (B) {
    tiny((f.seen.some(m => m.shard) ? 'SHARD GUARDIAN - ' : 'WARLORD - ') + where, x, 42, U.warn); txt(f.name, x, 50, U.hi);
    fill(x, 61, 128, 52, U.bg); box(x, 61, 128, 52, U.line);
    ctx.drawImage(im, x + 64 - (im.width >> 1), 87 - (im.height >> 1));
    tiny('ARMOR ' + fmtCr(B.hp), x, 118, U.fg); tinyR('BOUNTY CR ' + fmtCr(B.cr), 309, 118, U.fg);
    tiny('CHANGES PHASE AS ITS ARMOR FALLS', x, 127, U.dim);
    /* A list too long for the panel rides up and down inside it, with a pause at each end. rows: [phase number or '', line], and null for the gap between phases. */
    const rows = []; B.phases.forEach((ph, i) => { phaseLines(B, ph).forEach((ln, k) => rows.push([k ? '' : String(i + 1), ln])); rows.push(null); }); rows.pop();
    const top = 135, room = 190 - top, over = Math.max(0, rows.reduce((h, r) => h + (r ? 7 : 2), 0) + 2 - room);
    let off = 0; if (over) { const span = over / 8 + 3.4, t = (performance.now() / 1000) % (span * 2); off = clamp(((t < span ? t : span * 2 - t) - 1.7) * 8, 0, over); }
    ctx.save(); ctx.beginPath(); ctx.rect(x - 1, top, 132, room); ctx.clip();
    let y = 137 - Math.round(off);
    for (const r of rows) { if (!r) { y += 2; continue; } if (r[0]) tiny(r[0], x, y, U.hi); tiny(r[1], x + 8, y, U.fg); y += 7; }
    ctx.restore();
    return;
  }
  /* the rank and file are drawn at twice their flight size so the file photo reads */
  const D = f.D, hp = (f.seen.length ? f.seen : [{ hp: 1 }]).map(s => D.flat ? D.hp : Math.ceil(D.hp * s.hp)), lo = Math.min(...hp), hi = Math.max(...hp), pct = v => Math.round(v * 100) + '%';
  tiny(f.cls, x, 42, U.dim); txt(f.name, x, 50, U.hi);
  fill(x, 61, 54, 38, U.bg); box(x, 61, 54, 38, U.line);
  ctx.drawImage(im, x + 27 - im.width, 80 - im.height, im.width * 2, im.height * 2);
  [['ARMOR', lo === hi ? String(lo) : lo + ' TO ' + hi], ['BOUNTY', 'CR ' + fmtCr(D.cr)],
    ['CHIP DROP', !D.coin ? '-' : D.coin >= 1 ? 'X' + (D.coins || 1) : pct(D.coin)], ['CELL DROP', D.cell ? pct(D.cell) : '-']]
    .forEach((r, i) => { tiny(r[0], 240, 63 + i * 9, U.dim); tinyR(r[1], 309, 63 + i * 9, U.fg); });
  tiny('WEAPON', x, 104, U.dim); tiny(f.gun, x + 28, 104, U.fg);
  para(f.note, x, 114, 21, U.fg);
  let seen = seenIn(f.seen), cut = 0; while (tinyW(seen.join(' ')) > (cut ? 80 : 96)) { seen.pop(); cut++; }
  tiny('SEEN IN', x, 184, U.dim); tiny(seen.join(' ') + (cut ? ' +' + cut : ''), x + 32, 184, U.fg);
}
function tabSetup(U) {
  const rows = [
    ['DETAIL', opts.d ? byId(DETAILS, opts.d).name : 'AUTO', () => cycleLook('d', 1)],
    ['PALETTE', opts.p ? byId(PALETTES, opts.p).name : 'AUTO', () => cycleLook('p', 1)],
    ['ENEMY ART', opts.e ? byId(ENEMY_ART, opts.e).name : 'AUTO', cycleArt],
    ['SCREEN FILTER', opts.fx ? 'ON' : 'OFF', toggleFx],
    ['AUTOFIRE', opts.autofire ? 'ON' : 'OFF', toggleAuto],
    ['SOUND', opts.mute ? 'OFF' : 'ON', toggleMute],
  ].concat(VOLS.map(([k, label]) => [label, '', volAct(k, 105), k]));
  if (fsOk) rows.push(['FULL SCREEN', document.fullscreenElement ? 'ON' : 'OFF', toggleFs]);
  rows.forEach((r, i) => {
    const y = 41 + i * 15, sel = row(9, y, 160, 14, r[2]);
    if (sel) fill(9, y, 160, 14, U.sel);
    txt(r[0], 13, y + 4, sel ? U.selfg : U.fg); if (r[3]) volBar(r[3], 105, y + 4, sel ? U.selfg : opts.mute ? U.dim : U.hi, sel ? U.selfg : U.dim); else txtR(r[1], 165, y + 4, sel ? U.selfg : U.hi);
  });
  const x = 181, vol = rows[Math.min(getSel(), rows.length - 1)]; let y = 42;
  if (vol[3]) {
    volKeys(vol[3]); ui.foot = touchUi ? 'LEFT AND RIGHT CHANGE IT, OR TAP THE BAR' : 'LEFT/RIGHT CHANGE IT, OR CLICK THE BAR - UP/DOWN PICK';
    txt(vol[0], x, y, U.hi); txtR(String(opts[vol[3]]), 309, y, U.fg); y += 12;
    para(vol[3] === 'vMaster' ? 'EVERYTHING AT ONCE.' : vol[3] === 'vMusic' ? 'JUST THE SONGS. ONE PLAYS WHILE YOU SET IT.' : 'SHOTS, BLASTS, WARNINGS AND MENU CLICKS.', x, y, 21, U.fg);
    return;
  }
  if (rows[Math.min(getSel(), rows.length - 1)][2] === cycleArt) {
    /* the enemy art row shows what it picks, in the current look: both sets on AUTO, else the chosen one with the first warlord */
    const lineup = (A, cy) => {
      const ims = ['goblin', 'dartwing', 'squid', 'orc', 'ogre', 'scorpion'].map(k => A.spr[k]);
      let px = x + 64 - ((ims.reduce((w, im) => w + im.width, 0) + (ims.length - 1) * 5) >> 1);
      for (const im of ims) { ctx.drawImage(im, px, cy - (im.height >> 1)); px += im.width + 5; }
    };
    txt('ENEMY ART', x, y, U.hi); y += 12;
    y = para(opts.e ? 'THIS CHOICE APPLIES TO EVERY MISSION. ONLY THE DRAWING CHANGES.' : 'AUTO DRAWS CREATURES IN SPECIAL OPS AND SHIPS IN ALL OTHER MISSIONS.', x, y, 21, U.fg) + 4;
    fill(x, y, 128, 66, U.bg); box(x, y, 128, 66, U.line);
    if (opts.e) {
      const A = getArt(G.T, opts.e), boss = A.spr.goblinChief;
      lineup(A, y + 14); ctx.drawImage(boss, x + 64 - (boss.width >> 1), y + 44 - (boss.height >> 1));
    } else {
      tinyC('MISSIONS', x + 64, y + 4, U.dim); lineup(getArt(G.T, 'ships'), y + 20);
      tinyC('SPECIAL OPS', x + 64, y + 34, U.dim); lineup(getArt(G.T, 'creatures'), y + 51);
    }
    tiny('THE SENTRY IS THE SAME IN BOTH', x, y + 71, U.dim);
    return;
  }
  txt('LOOK', x, y, U.hi); y += 12;
  y = para('AUTO GIVES EACH MISSION ITS OWN LOOK. ANY OTHER CHOICE APPLIES TO ALL OF THEM.', x, y, 21, U.fg) + 5;
  tiny('NOW: ' + G.T.dname + ' + ' + G.T.pname, x, y, U.hi); y += 9;
  G.T.sw.forEach((c, i) => fill(x + i * 9, y, 9, 7, c)); box(x - 1, y - 1, G.T.sw.length * 9 + 2, 9, U.line); y += 14;
  if (touchUi) return;
  tiny('ANY TIME, EVEN IN FLIGHT:', x, y, U.dim); y += 8;
  tiny('[ ]  PALETTE', x, y, U.fg); y += 7;
  tiny('- =  DETAIL', x, y, U.fg); y += 7;
  tiny('0    BACK TO AUTO', x, y, U.fg);
}
function drawPause(U) {
  dither(0, 0, VW, VH, U.bg);
  const rows = [['RESUME', resume], ['AUTOFIRE: ' + (opts.autofire ? 'ON' : 'OFF'), toggleAuto], ['SOUND: ' + (opts.mute ? 'OFF' : 'ON'), toggleMute]].concat(VOLS.map(([k, label]) => [label.split(' ')[0], null, k]), [['ABORT MISSION', abort]]);
  const w = 150, h = rows.length * 15 + 27, x = (VW - w) / 2, y0 = Math.round((VH - h) / 2);
  panel(x, y0, w, h, U); txtC('PAUSED', VW / 2, y0 + 8, U.hi);
  rows.forEach((r, i) => {
    const y = y0 + 22 + i * 15; if (!r[2]) { menuRow(r[0], VW / 2, y, w - 10, r[1], U); return; }
    const bx = x + w - 71, sel = row(x + 5, y, w - 10, 13, volAct(r[2], bx)); if (sel) { fill(x + 5, y, w - 10, 13, U.sel); volKeys(r[2]); }
    txt(r[0], x + 12, y + 3, sel ? U.selfg : U.fg); volBar(r[2], bx, y + 3, sel ? U.selfg : opts.mute ? U.dim : U.hi, sel ? U.selfg : U.dim);
  });
  ui.onBack = resume;
}
function report(U, title, tcol, lines, rows) {
  dither(0, 0, VW, VH, U.bg);
  const w = 204, h = 34 + lines.length * 14 + rows.length * 15 + 14, x = (VW - w) / 2, y0 = Math.round((VH - h) / 2);
  panel(x, y0, w, h, U); txtC(title, VW / 2, y0 + 9, tcol);
  fill(x + 10, y0 + 22, w - 20, 1, U.line);
  let y = y0 + 30;
  for (const l of lines) { txt(l[0], x + 12, y, U.dim); txtR(l[1], x + w - 12, y, l[2] || U.fg); y += 14; }
  y += 4;
  rows.forEach(r => { menuRow(r[0], VW / 2, y, w - 24, r[1], U); y += 15; });
}
const newFiles = (R, U) => R.intel ? [['NEW INTEL FILES', String(R.intel), U.hi]] : [];
function drawDebrief(U) {
  const R = G.report;
  report(U, 'MISSION COMPLETE', U.hi, [
    ['TARGETS', R.kills + ' / ' + R.total], ['EARNED', 'CR ' + fmtCr(R.earned)],
    [R.first ? 'CLEAR BONUS' : 'REPLAY BONUS', 'CR ' + fmtCr(R.bonus)], ['WALLET', 'CR ' + fmtCr(save.credits), U.hi]].concat(newFiles(R, U)),
    [['CONTINUE', afterDebrief]]);
}
function drawFailed(U) {
  const R = G.report;
  report(U, 'SHIP LOST', U.warn, [
    ['TARGETS', R.kills + ' / ' + R.total], ['EARNED, AND KEPT', 'CR ' + fmtCr(R.earned)], ['WALLET', 'CR ' + fmtCr(save.credits), U.hi]].concat(newFiles(R, U)),
    [['RETRY', () => launch(G.cur)], ['HANGAR', () => { Sfx.ui(); goHangar(); }]]);
}
/* ---------- the chapter map ---------- */
/* Every chapter as a box, in four columns: One, then each pair it leads to, with the Core last. A line joins each pair to the pair it opens, and lights once it has.
   A chapter that isn't open keeps its name to itself. The panel under the map tells of the one picked: its land, its Shard Guardian and how its ship stands.
   There are always seven places on it, whether or not their chapters are built yet. Up and down walk the chapters in order; left and right step a column. */
const SLOTS = SHARD.of + 1, NODE_W = 68, NODE_H = 36;
const slotXY = i => [12 + Math.ceil(i / 2) * 78, i === 0 ? 69 : i % 2 ? 42 : 96];
const before = i => { const t = Math.ceil(i / 2); return t === 1 ? [0] : [2 * t - 3, 2 * t - 2]; }; // the chapters that open place i: finish any one of them
/* a Core Shard's mark, r pixels from its centre to a point: solid when held, an outline when not */
function diamond(x, y, r, on, col, off) {
  for (let j = -r; j <= r; j++) { const w = r - Math.abs(j); if (on || !w) fill(x - w, y + j, w * 2 + 1, 1, on ? col : off); else { fill(x - w, y + j, 1, 1, off); fill(x + w, y + j, 1, 1, off); } }
}
function drawChapters(U) {
  dither(0, 0, VW, VH, U.bg);
  fill(0, 0, VW, 17, U.bg); fill(0, 17, VW, 1, U.line);
  txt('CHAPTERS', 8, 5, U.hi);
  const held = shards(), done = i => !!CHAPTERS[i] && !!save.cleared[lastOf(CHAPTERS[i]).id], sel = Math.min(getSel(), SLOTS - 1);
  for (let i = 0; i < SHARD.of; i++) diamond(VW - 12 - (SHARD.of - 1 - i) * 9, 8, 3, i < held, PICKUP.shard, U.dim);
  tinyR(SHARD.name + 'S', VW - 21 - SHARD.of * 9, 6, U.dim);
  tiny('EACH WIN OPENS THE NEXT PAIR', 64, 7, U.dim);
  /* the lines: gate g joins column g to column g + 1, and is lit once a chapter in column g is finished */
  for (let g = 0; g < 3; g++) {
    const x0 = 12 + g * 78 + NODE_W, xm = x0 + 5, c = (g ? done(2 * g - 1) || done(2 * g) : done(0)) ? U.hi : U.line;
    if (g) { fill(x0, 59, 6, 2, c); fill(x0, 113, 6, 2, c); } else fill(x0, 86, 6, 2, c);
    fill(xm - 1, 59, 2, 56, c); fill(xm, 59, 5, 2, c); fill(xm, 113, 5, 2, c);
  }
  for (let i = 0; i < SLOTS; i++) {
    const C = CHAPTERS[i], [x, y] = slotXY(i), open = !!C && chapterOpen(i), core = i === SLOTS - 1, on = row(x, y, NODE_W, NODE_H, () => enterChapter(i));
    const ink = on ? U.selfg : open ? U.fg : core ? PICKUP.shard : U.dim;
    if (open) { fill(x, y, NODE_W, NODE_H, on ? U.sel : U.panel); box(x, y, NODE_W, NODE_H, on ? U.selfg : U.line); fill(x + 1, y + 1, NODE_W - 2, 3, byId(PALETTES, C.missions[0].look.p).ter[2].a); }
    else { // not open: a dashed outline
      fill(x, y, NODE_W, NODE_H, on ? U.sel : U.bg);
      for (let k = 0; k < NODE_W; k += 4) { fill(x + k, y, 2, 1, ink); fill(x + k, y + NODE_H - 1, 2, 1, ink); }
      for (let k = 0; k < NODE_H; k += 4) { fill(x, y + k, 1, 2, ink); fill(x + NODE_W - 1, y + k, 1, 2, ink); }
    }
    txt(String(i + 1), x + 5, y + 8, on ? U.selfg : open ? U.hi : ink);
    if (core) tinyR(held + '/' + SHARD.of, x + NODE_W - 5, y + 9, ink);
    else if (done(i)) diamond(x + NODE_W - 9, y + 11, 3, true, PICKUP.shard);
    else if (open) tinyR(C.missions.filter(m => save.cleared[m.id]).length + '/' + C.missions.length, x + NODE_W - 5, y + 9, on ? U.selfg : U.dim);
    tiny(open ? C.name : core ? 'THE CORE' : '???', x + 5, y + 20, ink);
    tiny(done(i) ? 'CLEAR' : open ? 'OPEN' : core ? 'NEEDS ' + SHARD.of + ' SHARDS' : !C && before(i).some(done) ? 'NOT BUILT YET' : 'LOCKED', x + 5, y + 28, on ? U.selfg : done(i) ? U.hi : open ? U.dim : ink);
  }
  ui.onLR = d => { const s = getSel(), t = d > 0 ? (s ? Math.min(SLOTS - 1, s + 2) : 1) : s <= 2 ? 0 : s - 2; if (t !== s) { setSel(t); Sfx.ui(); } };
  ui.onBack = () => { Sfx.ui(); goHangar(); };
  /* the one picked */
  const C = CHAPTERS[sel], open = !!C && chapterOpen(sel), core = sel === SLOTS - 1, x = 14;
  panel(6, 140, 308, 62, U);
  tiny('CHAPTER ' + NUMBERS[sel], x, 146, U.dim);
  if (open) {
    const kit = sel === save.chapter ? save : save.kits[sel], n = C.missions.filter(m => save.cleared[m.id]).length;
    txt(C.name, x, 155, U.hi);
    tiny(C.land, x, 168, U.fg); tiny('SHARD GUARDIAN: ' + C.guardian, x, 177, U.fg);
    tiny((kit ? 'CR ' + fmtCr(kit.credits) : 'A FRESH SHIP') + ' - ' + n + ' OF ' + C.missions.length + ' MISSIONS CLEAR', x, 190, U.dim);
    button('ENTER', 236, 163, 70, () => enterChapter(sel), U);
  } else {
    const need = before(sel), gate = need.some(done); let y = 168;
    txt(core ? 'THE CORE' : '???', x, 155, core ? PICKUP.shard : U.dim);
    if (!gate) { tiny('FINISH CHAPTER ' + need.map(k => NUMBERS[k]).join(' OR ') + ' TO OPEN IT', x, y, U.warn); y += 9; }
    if (core && held < SHARD.of) { tiny((gate ? 'HOLD' : 'AND HOLD') + ' ALL ' + SHARD.of + ' ' + SHARD.name + 'S. YOU HAVE ' + held + '.', x, y, U.warn); y += 9; }
    if (!C) tiny('THIS CHAPTER IS NOT BUILT YET', x, y, U.dim);
  }
  fill(0, 206, VW, 18, U.bg); fill(0, 206, VW, 1, U.line);
  tinyC(touchUi ? 'TAP A CHAPTER, THEN ENTER' : 'ARROWS PICK - ENTER GO IN - ESC HANGAR', VW / 2, 213, U.dim);
}
function drawEnding(U) {
  dither(0, 0, VW, VH, U.bg);
  const ch = G.cur.ch, lastId = lastOf(CHAPTERS[ch]).id, lines = CHAPTERS[ch].ending.flatMap(s => wrapText(s, 32).concat(''));
  /* what this win opened: the chapters that were waiting on it and that no other finished chapter had opened already. Then where to go next:
     the chapter map, with the lowest-numbered chapter that is open and not finished picked on it, which is the order they are meant to be played in. */
  const opened = CHAPTERS.map((c, i) => i).filter(i => { const need = [].concat(CHAPTERS[i].missions[0].need || []); return need.includes(lastId) && !need.some(id => id !== lastId && save.cleared[id]) && chapterOpen(i); });
  const next = CHAPTERS.findIndex((c, i) => i !== ch && chapterOpen(i) && !save.cleared[lastOf(c).id]), notes = [];
  if (lastOf(CHAPTERS[ch]).shard) notes.push([SHARD.name + ' ' + shards() + ' OF ' + SHARD.of, U.hi]);
  if (opened.length) notes.push([(opened.length > 1 ? 'CHAPTERS ' : 'CHAPTER ') + opened.map(i => NUMBERS[i]).join(' AND ') + (opened.length > 1 ? ' ARE' : ' IS') + ' NOW OPEN', U.hi]);
  notes.push([next >= 0 ? 'EVERY CHAPTER STARTS FROM NOTHING' : 'EVERY MISSION STAYS OPEN FOR REPLAY', U.dim]);
  const w = 220, h = 66 + lines.length * 10 + Math.max(0, notes.length - 2) * 9, x = (VW - w) / 2, y0 = (VH - h) >> 1;
  panel(x, y0, w, h, U); txtC('CHAPTER ' + NUMBERS[ch] + ' COMPLETE', VW / 2, y0 + 10, U.hi);
  fill(x + 10, y0 + 23, w - 20, 1, U.line);
  let y = y0 + 32;
  for (const ln of lines) { txtC(ln, VW / 2, y, U.fg); y += 10; }
  if (notes.length > 1) y -= 9; // the first note sits in the gap the last paragraph leaves
  for (const [s, col] of notes) { tinyC(s, VW / 2, y, col); y += 9; }
  menuRow(next >= 0 ? 'CHOOSE THE NEXT CHAPTER' : 'BACK TO HANGAR', VW / 2, y0 + h - 22, w - 24, () => { Sfx.ok(); G.tab = 0; if (next >= 0) goChapters(next); else goHangar(); }, U);
}

/* ---------- frame ---------- */
const PICK_WAIT = 0.35; // seconds a mission has to stay picked in the hangar before its song is sent for
const songOf = m => m.music || CHAPTERS[m.ch].music || (m.special ? 'special' : 'mission'); // the slot a mission flies to
function musicKey() {
  if (G.state === 'intro') return G.intro.hit == null ? 'title' : 'hangar'; // the music dies with the sun
  if (!inFlight()) return G.state === 'title' || (G.state === 'hangar' && G.tab === 3 && ui.foot) ? 'title' : 'hangar'; // the hangar is quiet, except while a volume is being set
  if (G.mission && G.mission.boss && !G.cur.sync) return 'boss'; // a mission scripted to its song keeps that song through its boss
  return songOf(G.cur);
}
function step(dt) {
  applyLook();
  clearUi();
  if (G.state === 'play') {
    const M = G.mission, I = M.input;
    I.kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    I.ky = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
    I.fire = opts.autofire || !!keys[' '] || G.ptr.down;
    M.update(dt);
    if (M.result) finish(M.result);
  }
  const U = G.T.ui;
  switch (G.state) {
    case 'title': G.bg.update(dt); G.bg.render(ctx); drawTitle(U); break;
    case 'intro': drawIntro(U, dt); break;
    case 'hangar': G.bg.update(dt); G.bg.render(ctx); drawHangar(U); break;
    case 'chapters': G.bg.update(dt); G.bg.render(ctx); drawChapters(U); break;
    case 'ending': G.bg.update(dt); G.bg.render(ctx); drawEnding(U); break;
    case 'play': G.mission.render(ctx); break;
    case 'pause': G.mission.render(ctx); drawPause(U); break;
    case 'debrief': G.mission.render(ctx); drawDebrief(U); break;
    case 'failed': G.mission.render(ctx); drawFailed(U); break;
  }
  if (ui.n && getSel() >= ui.n) setSel(ui.n - 1);
  if (G.toast) {
    G.toast.t -= dt;
    if (G.toast.t <= 0) G.toast = null;
    else { const s = G.toast.s, w = tinyW(s) + 10, x = Math.round((VW - w) / 2), y = G.state === 'play' ? 36 : VH - 34; fill(x, y, w, 11, U.bg); box(x, y, w, 11, U.line); tiny(s, x + 5, y + 3, U.fg); }
  }
  if (G.T.bloom) bloomCtx.drawImage(cv, 0, 0);
  if (touchUi) {
    dim('left', !ui.onLR); dim('right', !ui.onLR); dim('back', !ui.onBack);
    if (G.state === 'play') { let own = 0; for (const k of SEC_ORDER) if (G.lo.sec[k] > 0) own++; dim('swap', own < 2); dim('nova', G.lo.nova <= 0); }
  }
  Music.play(musicKey());
  /* Songs are fetched as they are needed. The one for the mission picked in the hangar is sent for once it has stayed picked for a moment, so it is there by launch. */
  if (G.state !== 'hangar') G.pick = null;
  else { const m = lookDef(); if (m !== G.pick) { G.pick = m; G.pickT = 0; } else if (G.pickT < PICK_WAIT && (G.pickT += dt) >= PICK_WAIT && isOpen(m)) Music.ready(songOf(m)); }
}
let last = performance.now();
function frame(now) { const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000)); last = now; step(dt); requestAnimationFrame(frame); }

/* ---------- input ---------- */
const ptrPos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * VW / r.width, y: (e.clientY - r.top) * VH / r.height }; };
function itemAt(x, y) { for (let i = ui.items.length - 1; i >= 0; i--) { const it = ui.items[i]; if (x >= it.x && x < it.x + it.w && y >= it.y && y < it.y + it.h) return it; } return null; }
/* browsers only let sound start from a key press or from the end of a click or tap */
const wake = () => { Sfx.init(); Music.kick(); };
const TOUCH_GAIN = 1.35; // game pixels the ship moves for each CSS pixel a finger travels
addEventListener('pointermove', e => {
  if (G.state === 'play' && G.mission) {
    const I = G.mission.input;
    if (e.pointerType === 'touch') {
      if (e.pointerId !== dragId) return;
      const w = Math.abs(G.mission.push); I.x = clamp(I.x + (e.clientX - dragX) * TOUCH_GAIN, 9 - w, VW - 9 + w); // room to lean into the wind
      I.y = clamp(I.y + (e.clientY - dragY) * TOUCH_GAIN, 22, VH - 12); I.ptr = true;
      dragX = e.clientX; dragY = e.clientY; return;
    }
    const q = ptrPos(e); I.x = q.x; I.y = q.y; I.ptr = true; G.ptr.x = q.x; G.ptr.y = q.y; return;
  }
  const q = ptrPos(e); G.ptr.x = q.x; G.ptr.y = q.y;
  if (e.pointerType === 'touch') return;
  const it = itemAt(q.x, q.y); if (it && it.k >= 0 && it.k !== getSel()) { setSel(it.k); G.confirmNew = false; }
});
addEventListener('pointerdown', e => {
  lastType = e.pointerType; if (e.pointerType === 'touch') setTouch(true);
  wake();
  if (e.target.closest && e.target.closest('.pb')) return;
  if (e.target === cv) { cv.focus(); const q = ptrPos(e); G.ptr.x = q.x; G.ptr.y = q.y; }
  if (G.state !== 'play') return;
  if (e.pointerType === 'touch') {
    /* a finger steers by dragging from wherever it lands, on the screen or off it, so it never has to cover the ship */
    if (dragId == null) { dragId = e.pointerId; dragX = e.clientX; dragY = e.clientY; G.ptr.down = true; const I = G.mission.input, p = G.mission.p; I.x = p.x; I.y = p.y; I.ptr = true; }
    return;
  }
  if (e.target !== cv) return;
  if (e.button === 2) G.mission.input.nova = true; else G.ptr.down = true;
  e.preventDefault();
});
const lift = e => { wake(); if (e.pointerType !== 'touch') G.ptr.down = false; else if (e.pointerId === dragId) { dragId = null; G.ptr.down = false; } };
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
/* menus act when the click or tap ends. A finger is less exact than a mouse, so its first tap on a row only picks it; a second tap, or OK, acts. */
cv.addEventListener('click', e => {
  if (G.state === 'play') return;
  const q = ptrPos(e); G.ptr.x = q.x; G.ptr.y = q.y;
  const it = itemAt(q.x, q.y); if (!it) return;
  const moved = it.k >= 0 && it.k !== getSel();
  if (it.k >= 0) setSel(it.k);
  if (moved && lastType === 'touch') { G.confirmNew = false; Sfx.ui(); return; }
  if (it.dis) Sfx.no(); else it.act(q);
});
addEventListener('contextmenu', e => { if (touchUi || e.target === cv) e.preventDefault(); });

/* ---------- touch deck: the same actions as the keys, as buttons ---------- */
function menuMove(d) { if (!ui.n) return; setSel(mod(getSel() + d, ui.n)); G.confirmNew = false; Sfx.ui(); }
/* the wheel walks a hangar list one row at a time, and stops at its ends */
let wheel = 0;
addEventListener('wheel', e => {
  if (G.state !== 'hangar' || !ui.n) return; wheel += e.deltaY * (e.deltaMode ? 24 : 1); const d = Math.trunc(wheel / 48); if (!d) return;
  wheel -= d * 48; const v = clamp(getSel() + d, 0, ui.n - 1); if (v !== getSel()) { setSel(v); Sfx.ui(); }
}, { passive: true });
function menuOk() { const it = ui.items.find(i => i.k === getSel()); if (it) { if (it.dis) Sfx.no(); else it.act(); } }
const DECK = {
  up: () => menuMove(-1), down: () => menuMove(1),
  left: () => { if (ui.onLR) ui.onLR(-1); }, right: () => { if (ui.onLR) ui.onLR(1); },
  ok: menuOk, back: () => { if (ui.onBack) ui.onBack(); },
  pause, swap: swapSec, nova: () => { G.mission.input.nova = true; },
};
const IN_FLIGHT = { pause: 1, swap: 1, nova: 1 }, padBtn = {}, padOff = {};
function dim(act, off) { if (padOff[act] !== off) { padOff[act] = off; padBtn[act].setAttribute('aria-disabled', off ? 'true' : 'false'); } }
document.querySelectorAll('.pb').forEach(b => {
  const act = b.dataset.act, fly = !!IN_FLIGHT[act]; padBtn[act] = b;
  const run = () => { if ((G.state === 'play') !== fly) return; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 120); DECK[act](); };
  /* flight buttons answer the moment they are touched; menu buttons wait for the tap to end, like the rows on the screen */
  if (fly) b.addEventListener('pointerdown', e => { e.preventDefault(); run(); });
  else b.addEventListener('click', () => { run(); b.blur(); });
});

const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  wake();
  const k = keyOf(e);
  if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ' || k === 'Tab') e.preventDefault();
  if (!e.repeat) {
    if (k === 'm') { toggleMute(); return; }
    if (k === '[') { cycleLook('p', -1); return; }
    if (k === ']') { cycleLook('p', 1); return; }
    if (k === '-') { cycleLook('d', -1); return; }
    if (k === '=') { cycleLook('d', 1); return; }
    if (k === '0') { autoLook(); return; }
    if (k === 'h' || k === 'g') { cycleHit(k === 'h' ? 1 : -1); return; } // TEMPORARY: see cycleHit
  }
  if (G.state === 'play') {
    keys[k] = true; if (e.repeat) return;
    if (k === 'Escape' || k === 'p' || k === 'Enter') pause();
    else if (k === 'x' || k === 'Shift' || k === 'Tab') swapSec();
    else if (k === 'b') G.mission.input.nova = true;
    else if (k === 'f') toggleAuto();
    return;
  }
  const up = k === 'ArrowUp' || k === 'w', down = k === 'ArrowDown' || k === 's';
  if (up || down) menuMove(down ? 1 : -1);
  else if ((k === 'ArrowLeft' || k === 'a') && ui.onLR) ui.onLR(-1);
  else if ((k === 'ArrowRight' || k === 'd') && ui.onLR) ui.onLR(1);
  else if ((k === 'Enter' || k === ' ') && !e.repeat) menuOk();
  else if ((k === 'Escape' || k === 'p') && ui.onBack && !e.repeat) ui.onBack();
});
addEventListener('keyup', e => { delete keys[keyOf(e)]; });
addEventListener('blur', () => { for (const k in keys) delete keys[k]; pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- boot ---------- */
function start(data) {
  readStore();
  if (data && data.save) adopt(data.save);
  Sfx.setMuted(opts.mute); Music.setMuted(opts.mute); applyVolumes();
  if (opts.hit && Sfx.takes('hit').includes(opts.hit)) Sfx.take('hit', opts.hit); // TEMPORARY: see cycleHit
  document.body.classList.toggle('nofx', !opts.fx);
  /* a phone or tablet starts with the touch layout; any other device switches to it on its first touch. Add ?touch to the address to try it with a mouse. */
  setTouch(matchMedia('(pointer: coarse)').matches || /[?&]touch\b/.test(location.search));
  applyLook(); fit();
  const ro = new ResizeObserver(fit); ro.observe(stage); ro.observe(document.body);
  addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);
  requestAnimationFrame(frame);
}
const hotApi = window.claude && window.claude.hot;
if (hotApi && hotApi.snapshot) hotApi.snapshot(() => ({ save: hasSave ? save : null }));
if (hotApi && hotApi.ready) hotApi.ready(start); else start((hotApi && hotApi.data) || {});

/* handle for tuning from the console: BR.G.mission, BR.launch(BR.MISSIONS[2]), BR.give(50000), BR.intel() to open every intel file, BR.intro() to replay the opening, or BR.intro(1) for Chapter Two's */
window.BR = { G, MISSIONS, opts, intro: goIntro, launch: m => { swapKit(m.ch); G.cur = m; G.lo = loadout(); G.T = null; go('play'); applyLook(); G.mission = fly(m); }, give: n => { save.credits += n; storeSave(); }, intel: () => { for (const f of FILES) if (save.intel[f.id] == null) save.intel[f.id] = 0; storeSave(); }, get save() { return save; } };
})();
