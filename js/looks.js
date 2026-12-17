'use strict';
/* Bit Raptor · looks: sprites, palettes, detail styles, and the baking that turns a (detail, palette) pair into drawable art.
   A palette is colors only. A detail style is shading, terrain treatment and screen filter. Any pair works. */

/* ---------- sprites. Tones: 0 outline, 1 dark, 2 mid, 3 light, 4 highlight, 5 accent, 6 glow ---------- */
const mirror = rows => rows.map(r => r + r.slice(0, -1).split('').reverse().join(''));
function inPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/* Big ships are assembled from mirrored shapes: r rect, e ellipse, p polygon; t is the tone (0 cuts a hole). */
function forge(W, H, parts) {
  const g = new Uint8Array(W * H);
  for (const p of parts) {
    const inside = p.r ? (x, y) => x >= p.r[0] && x < p.r[0] + p.r[2] && y >= p.r[1] && y < p.r[1] + p.r[3]
      : p.e ? (x, y) => { const dx = (x + 0.5 - p.e[0]) / p.e[2], dy = (y + 0.5 - p.e[1]) / p.e[3]; return dx * dx + dy * dy <= 1; }
      : (x, y) => inPoly(x + 0.5, y + 0.5, p.p);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      let t = p.t;
      if (t > 0 && t < 5 && p.bev !== false) { if (!inside(x, y - 1)) t = Math.min(4, t + 1); else if (!inside(x, y + 1)) t = Math.max(1, t - 1); }
      g[y * W + x] = t; g[y * W + (W - 1 - x)] = t;
    }
  }
  const rows = [];
  for (let y = 0; y < H; y++) {
    let s = '';
    for (let x = 0; x < W; x++) {
      const t = g[y * W + x]; if (!t) { s += '.'; continue; }
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1 || !g[y * W + x - 1] || !g[y * W + x + 1] || !g[(y - 1) * W + x] || !g[(y + 1) * W + x];
      s += edge ? '0' : String(t);
    }
    rows.push(s);
  }
  return rows;
}

const SPR = {
  player: mirror([
    '.......0', '......04', '......03', '.....035', '.....035', '.....025', '....0123', '0...0123',
    '0..01223', '00011233', '03112233', '02112223', '00001223', '...01102', '...06600', '....66..']),
  goblin: mirror(['0.....', '00..00', '020013', '021123', '.02225', '..0235', '...023', '...023', '....04', '.....0']),
  dartwing: mirror(['0....', '00..0', '02001', '.0213', '.0225', '..025', '..023', '...03', '...04', '....0']),
  squid: mirror(['.....0', '...002', '..0122', '.01223', '.01235', '001255', '.01235', '.01223', '..0122', '...002', '.....0']),
  orc: mirror([
    '..66...00', '.0210.013', '.02100123', '002111223', '032212255', '032212255',
    '002111223', '.02100123', '.0210.023', '.0210.012', '..00...04', '..0.....0']),
  ogre: mirror([
    '...66....66..', '..0110..0110.', '.001100001100', '0012211112213', '0122222222223', '0123222222235',
    '0012322222355', '.001232222355', '..00123222235', '....001232223', '......0012323', '........00123',
    '..........013', '..........014', '...........04', '............0']),
  sentry: mirror([
    '....000', '..00111', '.011222', '.012222', '0122333', '0122344', '0122345',
    '0122344', '0122333', '.012222', '.011222', '..00111', '....000']),
  scorpion: mirror(['.00.000', '0110222', '0110233', '0110234', '0110245', '0110245', '0110234', '0110233', '0110222', '.00.000']),
  missile: ['.4.', '343', '323', '323', '121', '6.6'],
  coin: mirror(['...0', '..03', '.034', '0344', '.023', '..02', '...0']),
  cell: mirror(['.000', '0222', '0235', '0255', '0235', '0222', '.000']),
  novap: mirror(['...3', '.0.3', '..34', '3345', '..34', '.0.3', '...3']),
};
/* the enemies above and the bosses below are the ship drawings; CREATURES further down redraws them as monsters */
/* bosses face down: engines glow along the top edge, guns along the bottom */
SPR.goblinChief = forge(57, 31, [
  { p: [[1, 9], [20, 3], [28.5, 3], [28.5, 22], [12, 24], [1, 17]], t: 2 },
  { r: [7, 1, 6, 9], t: 1 }, { r: [8, 0, 4, 2], t: 6, bev: false },
  { r: [4, 17, 5, 10], t: 1 }, { r: [15, 20, 4, 10], t: 1 },
  { e: [28.5, 13, 8, 12], t: 3 },
  { r: [13, 11, 8, 2], t: 1, bev: false },
  { e: [28.5, 19, 3, 4], t: 5, bev: false },
]);
SPR.hillOgre = forge(61, 39, [
  { p: [[1, 11], [7, 6], [7, 26], [1, 21]], t: 1 },
  { e: [14, 19, 8, 18], t: 2 },
  { r: [11, 0, 6, 2], t: 6, bev: false },
  { r: [12, 30, 5, 9], t: 1 },
  { r: [16, 11, 15, 11], t: 3 },
  { e: [30.5, 16.5, 7, 7], t: 4 },
  { e: [30.5, 16.5, 3, 3], t: 6, bev: false },
  { r: [9, 14, 6, 1], t: 1, bev: false },
]);
SPR.lizardKing = forge(65, 37, [
  { r: [0, 10, 7, 17], t: 1 },
  { r: [4, 6, 29, 22], t: 2 },
  { p: [[14, 28], [32.5, 28], [32.5, 37], [24, 37]], t: 2 },
  { r: [12, 2, 21, 11], t: 3 },
  { r: [14, 0, 5, 3], t: 6, bev: false }, { r: [24, 0, 5, 3], t: 6, bev: false },
  { r: [8, 16, 5, 5], t: 5, bev: false },
  { r: [19, 17, 7, 7], t: 1 },
  { e: [32.5, 18, 5, 5], t: 6, bev: false },
  { r: [2, 22, 3, 4], t: 5, bev: false },
]);
SPR.darkPrince = forge(69, 46, [
  { p: [[9, 12], [16, 8], [11, 0]], t: 3 }, { p: [[21, 8], [28, 6], [25, 0]], t: 3 },
  { e: [34.5, 22, 33, 17], t: 2 },
  { e: [34.5, 22, 23, 9], t: 0 },
  { r: [12, 20, 14, 4], t: 1 },
  { p: [[5, 29], [12, 27], [9, 45]], t: 1 }, { p: [[19, 35], [27, 34], [23, 46]], t: 1 },
  { e: [34.5, 22, 9, 8], t: 3 },
  { e: [34.5, 22, 4, 4], t: 6, bev: false },
  { r: [4, 20, 4, 5], t: 5, bev: false },
]);
SPR.fallenAngel = forge(49, 41, [
  { r: [0, 17, 7, 7], t: 1 },
  { p: [[24.5, 0], [3, 20.5], [24.5, 41]], t: 2 },
  { p: [[24.5, 8], [11, 20.5], [24.5, 33]], t: 3 },
  { e: [24.5, 20.5, 4, 5], t: 6, bev: false },
  { r: [13, 20, 6, 1], t: 1, bev: false },
]);
SPR.cyclops = forge(63, 35, [
  { p: [[17, 15], [21, 15], [23, 1], [20, 1]], t: 2 },
  { p: [[18, 20], [22, 20], [21, 35], [18, 35]], t: 1 },
  { r: [3, 14, 29, 6], t: 2 },
  { e: [5.5, 17, 5.5, 8], t: 1 },
  { e: [31.5, 17, 12, 12], t: 3 },
  { e: [31.5, 17, 7, 7], t: 1 },
  { e: [31.5, 17, 3, 3], t: 6, bev: false },
  { r: [3, 16, 4, 2], t: 5, bev: false },
]);
/* The same enemies drawn as creatures. Special missions use these and the rest use the ships, unless Setup's ENEMY ART row fixes one set for all;
   nothing else about an enemy changes.
   Each one is about the size of its ship and painted with the same palette material, and its attacks still leave from the same places:
   the Cyclops's eye is dead centre, where the beam fires. The Sentry, a gun emplacement, has only the one drawing. */
const CREATURES = {
  goblin: mirror(['....000', '0..0233', '0002333', '0322663', '.032603', '..02233', '...0211', '...0241', '....022', '.....00']),
  dartwing: mirror(['0.....', '00....', '030...', '0230.0', '.02302', '..0232', '...023', '...063', '...023', '....04', '....04', '.....0']),
  squid: mirror(['...000', '..0233', '.02433', '022333', '025533', '025033', '012222', '.2.2.2', '.2.2.2', '2..1.2', '.....1']),
  orc: mirror([
    '.....0000', '....02333', '....02333', '....01113', '.00.02553', '023002333',
    '022304333', '022204111', '.02200222', '.0660.000', '..00.....']),
  ogre: forge(25, 17, [
    { e: [5, 8, 5, 5], t: 3 }, { e: [3.5, 12.5, 3.3, 3.8], t: 2 },
    { e: [12.5, 10.5, 8, 6.5], t: 2 }, { e: [12.5, 12, 4.5, 4], t: 3 },
    { e: [12.5, 5, 4, 4.5], t: 3 },
    { p: [[8.5, 3.5], [9.5, 0], [11, 3]], t: 4 },
    { r: [10, 4, 2, 1], t: 6, bev: false }, { r: [11, 7, 3, 1], t: 1, bev: false }, { r: [10, 6, 1, 2], t: 4, bev: false },
    { e: [12.5, 13, 1.6, 1.6], t: 6, bev: false },
  ]),
  scorpion: mirror([
    '......00', '......05', '......02', '..0.0233', '...00123', '.0..0234', '..000123',
    '.0..0233', '..000123', '.00.0233', '0230.062', '03.30.00', '0..0....']),
  /* big ears, a crown, and a fist either side of the jaw */
  goblinChief: forge(57, 31, [
    { p: [[19, 12], [1, 3], [7, 17], [18, 19]], t: 2 }, { p: [[17, 13], [6, 7], [9, 15]], t: 1, bev: false },
    { e: [28.5, 25, 20, 6], t: 1 }, { e: [8.5, 25, 4.5, 5], t: 2 }, { e: [18.5, 27.5, 3.5, 3.5], t: 3 },
    { e: [28.5, 13, 11.5, 12], t: 3 },
    { p: [[21, 4], [21, 0], [24, 2], [26.5, 0], [29.5, 2], [29.5, 5]], t: 6, bev: false },
    { r: [20, 8, 7, 1], t: 1, bev: false }, { r: [21, 9, 5, 3], t: 6, bev: false }, { r: [24, 10, 2, 2], t: 1, bev: false },
    { e: [28.5, 15, 2, 3], t: 4 },
    { r: [22, 19, 13, 3], t: 1, bev: false }, { r: [24, 20, 1, 2], t: 4, bev: false }, { r: [27, 19, 1, 2], t: 4, bev: false },
  ]),
  /* the Ogre grown huge: horned head, belly, and a club-fist on each side */
  hillOgre: forge(61, 39, [
    { e: [12, 17, 11, 12], t: 2 }, { p: [[4, 12], [2, 5], [9, 8]], t: 4 },
    { e: [13.5, 31, 7, 7], t: 3 }, { r: [9, 34, 9, 1], t: 1, bev: false },
    { e: [30.5, 22, 17, 15], t: 2 }, { e: [30.5, 25, 11, 10], t: 3 },
    { r: [20, 33, 21, 3], t: 1 }, { e: [30.5, 34.5, 2.5, 2.5], t: 6, bev: false },
    { e: [30.5, 10, 8, 8.5], t: 3 }, { p: [[24, 6], [21, 0], [27, 4]], t: 4 },
    { r: [25, 8, 5, 1], t: 1, bev: false }, { r: [26, 9, 3, 2], t: 6, bev: false },
    { r: [26, 14, 9, 2], t: 1, bev: false }, { r: [26, 12, 1, 3], t: 4, bev: false },
  ]),
  /* one eye, in the middle of the sprite */
  cyclops: forge(63, 35, [
    { r: [8, 14, 16, 8], t: 1 }, { e: [7, 22, 6.5, 8], t: 2 }, { e: [19.5, 31.5, 4, 3], t: 1 },
    { e: [31.5, 17, 19, 16], t: 2 }, { e: [31.5, 18, 14, 12], t: 3 },
    { p: [[27, 4], [32.5, 0], [32.5, 5]], t: 4 },
    { e: [31.5, 17, 9, 6.5], t: 4 }, { e: [31.5, 17, 5, 5], t: 6, bev: false }, { e: [31.5, 17, 2.5, 2.5], t: 1, bev: false },
    { p: [[20, 8], [32.5, 11], [32.5, 9], [21, 6]], t: 1, bev: false },
    { r: [24, 27, 15, 3], t: 1, bev: false }, { r: [25, 27, 2, 2], t: 4, bev: false }, { r: [29, 27, 2, 2], t: 4, bev: false },
  ]),
  /* frill, crown, snout pointing down, a claw each side */
  lizardKing: forge(65, 37, [
    { p: [[10, 14], [2, 1], [14, 7], [19, 0], [25, 6], [33.5, 1], [33.5, 14]], t: 1 },
    { p: [[13, 12], [7, 5], [15, 9]], t: 5, bev: false }, { p: [[21, 10], [20, 3], [25, 8]], t: 5, bev: false },
    { p: [[15, 14], [3, 19], [1, 30], [7, 31], [9, 23], [18, 21]], t: 2 }, { p: [[0, 30], [3.5, 37], [7, 30]], t: 4 },
    { p: [[13, 11], [33.5, 9], [33.5, 37], [28, 37], [25, 31], [23, 24], [15, 19]], t: 2 },
    { p: [[20, 12], [33.5, 11], [33.5, 35], [30, 35], [27, 27], [24, 20]], t: 3 },
    { p: [[17, 24], [18.5, 37], [22, 28]], t: 4 },
    { p: [[25, 11], [25, 4], [28, 8], [30.5, 3], [33.5, 8], [33.5, 12]], t: 6, bev: false },
    { p: [[16, 14], [22, 15], [22, 18], [17, 17]], t: 6, bev: false }, { r: [19, 15, 1, 3], t: 1, bev: false },
    { r: [30, 33, 1, 2], t: 6, bev: false },
    { r: [32, 16, 1, 1], t: 1, bev: false }, { r: [32, 20, 1, 1], t: 1, bev: false }, { r: [32, 24, 1, 1], t: 1, bev: false },
  ]),
  /* layered wings, a halo, a hooded figure holding a sword point down */
  fallenAngel: forge(49, 41, [
    { p: [[22, 14], [12, 2], [3, 6], [0, 18], [2, 26], [8, 22], [10, 30], [15, 26], [17, 33], [22, 24]], t: 2 },
    { p: [[21, 14], [12, 5], [5, 8], [3, 17], [12, 16], [20, 20]], t: 3 },
    { p: [[20, 14], [13, 7], [8, 9], [14, 13]], t: 4 },
    { r: [1, 21, 2, 2], t: 5, bev: false },
    { e: [24.5, 3.5, 7, 3], t: 6, bev: false },
    { p: [[20, 12], [25.5, 10], [25.5, 41], [18, 38], [19, 24]], t: 1 },
    { e: [24.5, 11, 4.5, 5], t: 2 }, { e: [24.5, 12, 2.5, 3], t: 1, bev: false }, { r: [23, 12, 1, 1], t: 6, bev: false },
    { r: [24, 20, 1, 18], t: 4, bev: false }, { r: [22, 19, 5, 1], t: 6, bev: false }, { r: [24, 16, 1, 3], t: 5, bev: false },
  ]),
  /* bat wings, horns and a crown */
  darkPrince: forge(69, 46, [
    { p: [[30, 10], [14, 2], [2, 8], [0, 26], [6, 22], [8.5, 40], [14, 30], [18, 38], [22.5, 44], [28, 30]], t: 1 },
    { p: [[28, 12], [14, 5], [5, 10], [3, 20], [10, 20], [14, 27], [20, 26], [26, 24]], t: 2 },
    { p: [[24, 16], [35.5, 14], [35.5, 46], [28, 42], [25, 30]], t: 2 },
    { p: [[27, 18], [35.5, 17], [35.5, 34], [30, 32]], t: 3 },
    { e: [34.5, 26, 3, 3], t: 5, bev: false },
    { e: [24, 17, 5, 4], t: 3 },
    { p: [[29, 9], [22, 0], [26, 1], [32, 7]], t: 4 },
    { e: [34.5, 12, 6, 7], t: 3 },
    { p: [[30, 6], [30, 2], [32, 5], [35.5, 1], [35.5, 7]], t: 6, bev: false },
    { r: [31, 11, 2, 1], t: 6, bev: false }, { r: [32, 15, 5, 1], t: 1, bev: false },
  ]),
};
/* the enemy drawings Setup offers. A set lists only what it redraws; everything else falls back to SPR. */
const ENEMY_ART = [{ id: 'ships', name: 'SHIPS', spr: {} }, { id: 'creatures', name: 'CREATURES', spr: CREATURES }];
let enemyArt = 'ships'; // the set on screen now; main.js sets it along with the rest of the look
function setEnemyArt(id) { enemyArt = id; }
/* which palette material each sprite is painted with (defaults to its own name) */
const SPRMAT = { dartwing: 'goblin', squid: 'ogre', scorpion: 'sentry', missile: 'player', novap: 'nova', goblinChief: 'orc', hillOgre: 'ogre', lizardKing: 'sentry', darkPrince: 'ogre', fallenAngel: 'orc', cyclops: 'orc' };

/* ---------- palettes. Each material is a full ramp [outline, dark, mid, light, highlight, accent, glow].
   beam is a boss's eye beam: [core, body, edge]. No detail style repaints it, so it stays red even in 1-bit. ---------- */
/* Pickups keep one colour in every look, so they always read the same at a glance: a credit chip is gold, a repair cell is green.
   No palette sets them and no detail style recolours them, the black-and-white and all-green looks included. */
const PICKUP = { coin: '#ffc820', cell: '#34e062' };
const G0 = '#0f2a14', G1 = '#2f5c33', G2 = '#84a62c', G3 = '#c6d75a';
const MK = '#0a0a0d', MW = '#f1ecdf';
const PALETTES = [
  { id: 'primary', name: 'PRIMARY',
    ink: '#000000', duo: ['#0000bc', '#f8f8f8'], shade: '#000000',
    ter: [{ a: '#0000bc', b: '#0058f8', hi: '#0058f8' }, { a: '#0058f8', b: '#3cbcfc', hi: '#3cbcfc' }, { a: '#00a800', b: '#005800', hi: '#58d854' }, { a: '#ac7c00', b: '#503000', hi: '#f8b800' }],
    mats: {
      player: ['#000000', '#7c7c7c', '#bcbcbc', '#f8f8f8', '#ffffff', '#f83800', '#f8b800'],
      goblin: ['#000000', '#a81000', '#f83800', '#fca044', '#f8d878', '#f8f8f8', '#f8b800'],
      orc: ['#000000', '#4428bc', '#6844fc', '#9878f8', '#d8b8f8', '#f8f8f8', '#f8b800'],
      ogre: ['#000000', '#940084', '#d800cc', '#f878f8', '#f8b8f8', '#f8f8f8', '#f8b800'],
      sentry: ['#000000', '#7c7c7c', '#bcbcbc', '#f8f8f8', '#ffffff', '#f83800', '#f83800'] },
    pad: ['#000000', '#7c7c7c'], shot: ['#f8f8f8', '#f8b800'], eshot: ['#f8f8f8', '#f878f8'], beam: ['#f8f8f8', '#f83800', '#a81000'],
    boom: ['#f8f8f8', '#f8d878', '#f83800', '#a81000'], smoke: '#bcbcbc', flash: '#f8f8f8',
    hud: { fg: '#f8f8f8', sh: '#000000', dim: '#7c7c7c', lab: '#f8f8f8', bar: '#58f898', warn: '#f83800' },
    ui: { bg: '#000000', panel: '#000040', line: '#0058f8', fg: '#f8f8f8', dim: '#9c9cac', hi: '#f8b800', warn: '#f83800', sel: '#0058f8', selfg: '#ffffff' },
    sw: ['#000000', '#0000bc', '#0058f8', '#3cbcfc', '#00a800', '#ac7c00', '#f83800', '#f8b800', '#6844fc', '#d800cc', '#bcbcbc', '#f8f8f8'] },

  { id: 'dusk', name: 'DUSK',
    ink: '#0a0a18', duo: ['#10205c', '#a8c0e0'], shade: '#040820',
    ter: [{ a: '#10205c', b: '#182c78', hi: '#182c78' }, { a: '#2050a0', b: '#183888', hi: '#3c78cc' }, { a: '#2a7a4c', b: '#3c9c5c', hi: '#6cd088' }, { a: '#566078', b: '#6c7890', hi: '#a4b0c8' }],
    mats: {
      player: ['#0a0a18', '#3a4a78', '#6c86b8', '#a8c0e0', '#f0f8ff', '#f8a020', '#40e8f8'],
      goblin: ['#180808', '#802018', '#c84028', '#f08048', '#f8d0a0', '#f8e060', '#f8e060'],
      orc: ['#101008', '#5a5a20', '#8c8c30', '#c0c050', '#f0f0a0', '#e03030', '#f8a040'],
      ogre: ['#100818', '#48286c', '#7040a0', '#a068d0', '#d8b0f8', '#40f0c0', '#f86060'],
      sentry: ['#080c10', '#404858', '#687488', '#98a4b8', '#d0d8e8', '#f04030', '#f04030'] },
    pad: ['#262e3e', '#465066'], shot: ['#ffffff', '#58e0f8'], eshot: ['#fff0b0', '#f85020'], beam: ['#fff0b0', '#f04030', '#802018'],
    boom: ['#ffffff', '#f8e060', '#f07020', '#802010', '#402020'], smoke: '#a8c0e0', flash: '#ffffff',
    hud: { fg: '#e8f0ff', sh: '#080c20', dim: '#5a6a94', lab: '#a8c0e0', bar: '#40e8a0', warn: '#f85030' },
    ui: { bg: '#080c20', panel: '#10183c', line: '#3a4a78', fg: '#e8f0ff', dim: '#7c92c0', hi: '#40e8a0', warn: '#f85030', sel: '#2050a0', selfg: '#ffffff' },
    sw: ['#10205c', '#2050a0', '#2a7a4c', '#566078', '#3a4a78', '#6c86b8', '#a8c0e0', '#f0f8ff', '#c84028', '#f8a020', '#8c8c30', '#7040a0', '#40e8f8'] },

  { id: 'neon', name: 'NEON',
    ink: '#05020c', duo: ['#05020c', '#00f0ff'], shade: '#000000',
    ter: [{ a: '#0a0420', b: '#140a38', hi: '#2b6bff' }, { a: '#1a0c4c', b: '#24126a', hi: '#2b6bff' }, { a: '#3a1688', b: '#4c20a8', hi: '#b026ff' }, { a: '#6a1aa0', b: '#8a28c0', hi: '#ff2bd6' }],
    mats: {
      player: ['#05020c', '#0a6a8a', '#00b4cc', '#00f0ff', '#bffcff', '#ffffff', '#ff2bd6'],
      goblin: ['#05020c', '#8a1438', '#d42a55', '#ff3b6b', '#ffc0d0', '#ffffff', '#ffe14a'],
      orc: ['#05020c', '#8a7014', '#d4b82a', '#ffe14a', '#fff6c0', '#ffffff', '#ff3b6b'],
      ogre: ['#05020c', '#8a3a0a', '#d4621a', '#ff8a2b', '#ffd9b0', '#ffffff', '#00f0ff'],
      sentry: ['#05020c', '#147a38', '#28c866', '#3bff8a', '#c0ffd8', '#ffffff', '#ffffff'] },
    pad: ['#05020c', '#0c3a20'], shot: ['#ffffff', '#00f0ff'], eshot: ['#ffffff', '#ff2bd6'], beam: ['#ffffff', '#ff3b6b', '#8a1438'],
    boom: ['#ffffff', '#ffe14a', '#ff2bd6', '#b026ff', '#2b1a6b'], smoke: '#2b6bff', flash: '#ffffff',
    hud: { fg: '#00f0ff', sh: '#000000', dim: '#22306e', lab: '#b026ff', bar: '#3bff8a', warn: '#ff3b6b' },
    ui: { bg: '#05020c', panel: '#0e0626', line: '#b026ff', fg: '#bffcff', dim: '#7a68c8', hi: '#3bff8a', warn: '#ff3b6b', sel: '#ff2bd6', selfg: '#05020c' },
    sw: ['#05020c', '#1a0c4c', '#3a1688', '#6a1aa0', '#2b6bff', '#b026ff', '#ff2bd6', '#ff3b6b', '#ff8a2b', '#ffe14a', '#3bff8a', '#00f0ff', '#ffffff'] },

  { id: 'blackout', name: 'BLACKOUT',
    ink: '#000000', duo: ['#0a0a0c', '#e0283e'], shade: '#000000',
    ter: [{ a: '#0a0a0c', b: '#15161a', hi: '#1c1d22' }, { a: '#15161a', b: '#1c1d22', hi: '#22242a', line: '#4a4e59' }, { a: '#1c1d22', b: '#2a2c33', hi: '#33363f', line: '#8d919c' }, { a: '#2a2c33', b: '#3a3d46', hi: '#565a66', line: '#e0283e' }],
    mats: {
      player: ['#000000', '#6f7480', '#a9a79c', '#e6dfcf', '#ffffff', '#b3122a', '#ff5a1f'],
      goblin: ['#000000', '#5a0a16', '#b3122a', '#e0283e', '#ff8a7a', '#e6dfcf', '#ff5a1f'],
      orc: ['#000000', '#2a2c33', '#4a4e59', '#6f7480', '#a9adb8', '#b3122a', '#ff5a1f'],
      ogre: ['#000000', '#2a2c33', '#454954', '#636875', '#9499a5', '#e0283e', '#ff5a1f'],
      sentry: ['#000000', '#33363f', '#4a4e59', '#6f7480', '#a9adb8', '#b3122a', '#b3122a'] },
    pad: ['#000000', '#3a3d46'], shot: ['#ffffff', '#e6dfcf'], eshot: ['#ffd9b8', '#e0283e'], beam: ['#ffd9b8', '#e0283e', '#5a0a16'],
    boom: ['#ffffff', '#ffc070', '#ff5a1f', '#b3122a', '#3a0a10'], smoke: '#6f7480', flash: '#ffffff',
    hud: { fg: '#e6dfcf', sh: '#000000', dim: '#3a3d46', lab: '#6f7480', bar: '#e6dfcf', warn: '#e0283e' },
    ui: { bg: '#000000', panel: '#121317', line: '#3a3d46', fg: '#e6dfcf', dim: '#8d919c', hi: '#ff5a1f', warn: '#e0283e', sel: '#b3122a', selfg: '#ffffff' },
    sw: ['#0a0a0c', '#1c1d22', '#3a3d46', '#6f7480', '#a9a79c', '#e6dfcf', '#b3122a', '#e0283e', '#ff5a1f'] },

  { id: 'mono', name: 'MONO', strict: true,
    ink: MK, duo: [MK, MW], shade: MK,
    ter: [{ a: MK, b: '#1a1a1e', hi: '#2c2c30' }, { a: '#1a1a1e', b: '#2c2c30', hi: '#3a3a3e', line: '#55555a' }, { a: '#3a3a3e', b: '#55555a', hi: '#8a8a8c' }, { a: '#6a6a6c', b: '#8a8a8c', hi: '#bdbab0', line: MW }],
    mats: {
      player: [MK, '#6a6a6c', '#a8a69e', '#dedad0', '#ffffff', '#2c2c30', '#ffffff'],
      goblin: [MK, '#2c2c30', '#55555a', '#8a8a8c', '#bdbab0', MW, MW],
      orc: [MK, '#2c2c30', '#4a4a4e', '#77777a', '#a8a69e', MW, MW],
      ogre: [MK, '#1a1a1e', '#3a3a3e', '#6a6a6c', '#9a9a98', MW, MW],
      sentry: [MK, '#2c2c30', '#55555a', '#8a8a8c', '#bdbab0', MK, MK] },
    pad: [MK, '#4a4a4e'], shot: ['#ffffff', '#bdbab0'], eshot: [MW, '#55555a'], beam: ['#ffffff', '#e0283e', '#5a0a16'], // the one red in a grey palette
    boom: ['#ffffff', MW, '#bdbab0', '#55555a', '#2c2c30'], smoke: '#8a8a8c', flash: '#ffffff',
    hud: { fg: MW, sh: MK, dim: '#3a3a3e', lab: '#8a8a8c', bar: MW, warn: '#ffffff' },
    ui: { bg: MK, panel: '#1a1a1e', line: '#55555a', fg: MW, dim: '#8a8a8c', hi: '#ffffff', warn: '#ffffff', sel: MW, selfg: MK },
    sw: [MK, '#2c2c30', '#55555a', '#8a8a8c', '#bdbab0', MW] },

  { id: 'green', name: 'GREEN', strict: true,
    ink: G0, duo: [G0, G3], shade: G1,
    ter: [{ a: G3, b: G2, hi: G3 }, { a: G3, b: G2, hi: G3, line: G1 }, { a: G2, b: G1, hi: G3, line: G2 }, { a: G1, b: G2, hi: G2, line: G3 }],
    mats: {
      player: [G0, G1, G2, G3, G3, G0, G3], goblin: [G0, G0, G1, G2, G3, G3, G3], orc: [G0, G1, G1, G2, G3, G0, G3],
      ogre: [G0, G0, G1, G2, G3, G3, G3], sentry: [G0, G1, G2, G3, G3, G0, G0] },
    pad: [G0, G2], shot: [G0, G3], eshot: [G3, G0], beam: [G3, G0, G1], boom: [G3, G3, G0, G1], smoke: G1, flash: G0,
    hud: { fg: G0, sh: G3, dim: G1, lab: G0, bar: G0, warn: G0 },
    ui: { bg: G3, panel: G3, line: G0, fg: G0, dim: G1, hi: G0, warn: G0, sel: G0, selfg: G3 },
    sw: [G0, G1, G2, G3] },
];

/* ---------- detail styles. All run at 320x224 in the game so a look can change mid-flight. ---------- */
const mapMats = (P, fn) => { const o = {}; for (const k in P.mats) o[k] = fn(P.mats[k], k); return o; };
const tilesOf = (P, pats) => P.ter.map((t, i) => ({ a: t.a, b: t.b, p: pats[i] }));
const bevel = (P, i, bh) => ({ t: P.ter[i].hi, b: P.strict ? P.ink : mix(P.ter[i].a, P.ink, 0.72), bh, s: P.strict ? null : mix(P.ter[i].a, P.ink, 0.35) });
const DETAILS = [
  { id: '16bit', name: '16-BIT', fx: 'scan',
    make: P => ({
      tiles: tilesOf(P, ['waves', 'checker', 'dots2', 'lines']),
      edges: [null, { t: P.ter[1].hi }, bevel(P, 2, 2), bevel(P, 3, 3)],
      mats: mapMats(P, r => r),
      shadow: P.strict ? { c: P.shade, dither: true } : { c: P.shade, alpha: 0.42 },
      clouds: { c: P.strict ? P.shade : rgba(P.shade, 0.5) } }) },
  { id: '1bit', name: '1-BIT', fx: 'none',
    make: P => {
      const K = P.duo[0], W = P.duo[1];
      return {
        tiles: [{ a: K, b: W, p: 'sparse' }, { a: K, b: W, p: 'dots' }, { a: K, b: W, p: 'dots2' }, { a: K, b: W, p: 'hatch' }],
        edges: [null, null, { t: W, b: W, s: W }, { t: W, b: W, s: W }],
        mats: mapMats(P, (r, k) => k === 'player' ? [K, [W, K], W, W, W, K, W] : k === 'sentry' ? [K, K, [W, K], W, W, K, K]
          : (k === 'coin' || k === 'cell') ? [K, r[3], r[3], r[3], r[3], K, r[3]] : k === 'nova' ? [K, W, W, W, W, K, W] : [K, K, [W, K], W, W, K, W]),
        pad: [W, K], shot: [W, W], eshot: [K, W], boom: [W, W, [W, K], K], smoke: W, flash: K, shadow: null,
        hud: { fg: W, sh: K, dim: K, lab: W, bar: W, warn: W },
        ui: { bg: K, panel: K, line: W, fg: W, dim: W, hi: W, warn: W, sel: W, selfg: K } };
    } },
  { id: 'glow', name: 'GLOW', fx: 'scan', bloom: true,
    make: P => {
      const key = k => P.mats[k][3], ln = i => P.ter[i].line || P.ter[i].hi, line = i => ({ t: ln(i), b: ln(i), s: ln(i) });
      return {
        tiles: P.ter.map((t, i) => i ? { a: dim(t.a, 0.016 + 0.014 * i), b: dim(t.b, 0.05 + 0.035 * i), p: ['', 'dots', 'grid', 'lines'][i] } : { a: dim(t.a, 0.016) }),
        edges: [null, line(1), line(2), line(3)],
        mats: mapMats(P, r => [r[3], mul(r[3], 0.15), mul(r[3], 0.26), mul(r[3], 0.48), r[4], '#ffffff', r[6]]),
        pad: [key('sentry'), mul(key('sentry'), 0.08)], shot: ['#ffffff', key('player')], eshot: ['#ffffff', P.eshot[1]],
        flash: '#ffffff', shadow: null,
        hud: { fg: key('player'), sh: '#000000', dim: mul(ln(1), 0.45), lab: ln(2), bar: key('sentry'), warn: key('goblin') },
        ui: { bg: '#000000', panel: mul(ln(1), 0.14), line: ln(2), fg: mix(key('player'), '#ffffff', 0.5), dim: mix(key('player'), '#000000', 0.35), hi: key('sentry'), warn: key('goblin'), sel: ln(3), selfg: '#000000' } };
    } },
  { id: '8bit', name: '8-BIT', fx: 'scan',
    make: P => ({
      tiles: tilesOf(P, ['waves', 'waves', 'dots2', 'dots']),
      edges: [null, null, { b: P.ink, bh: 2 }, { b: P.ink, bh: 2, t: P.ter[3].hi }],
      mats: mapMats(P, r => [r[0], r[2], r[2], r[3], r[3], r[5], r[5]]),
      shadow: { c: P.shade, dither: true } }) },
];
const themeCache = new Map();
function theme(d, p) {
  const id = d + '-' + p; let T = themeCache.get(id); if (T) return T;
  const D = byId(DETAILS, d), P0 = byId(PALETTES, p);
  const ramp = c => P0.strict ? [P0.ink, P0.ink, c, c, c, c, c] : [P0.ink, mix(c, P0.ink, 0.55), mix(c, P0.ink, 0.25), c, mix(c, '#ffffff', 0.55), '#ffffff', c];
  const P = Object.assign({}, P0, { mats: Object.assign({}, P0.mats, { coin: ramp(PICKUP.coin), cell: ramp(PICKUP.cell), nova: ramp(P0.strict ? P0.duo[1] : P0.hud.warn) }) });
  T = Object.assign({ id, d, p, dname: D.name, pname: P.name, fx: D.fx, bloom: !!D.bloom, sw: P.sw,
    pad: P.pad, shot: P.shot, eshot: P.eshot, beam: P.beam, boom: P.boom, smoke: P.smoke, flash: P.flash, shadow: null, hud: P.hud, ui: P.ui }, D.make(P));
  themeCache.set(id, T); return T;
}

/* ---------- baking: sprites, tiles and explosions are drawn once per theme ---------- */
function bakeSprite(rows, mat) {
  const h = rows.length, w = rows[0].length, [c, x] = mk(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ch = rows[j][i]; if (ch === '.') continue;
    let col = mat[+ch]; if (Array.isArray(col)) col = col[(i + j) & 1];
    x.fillStyle = col; x.fillRect(i, j, 1, 1);
  }
  return c;
}
function bakeFlat(rows, color, dither, alpha) {
  const h = rows.length, w = rows[0].length, [c, x] = mk(w, h); x.fillStyle = color; x.globalAlpha = alpha || 1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (rows[j][i] === '.') continue; if (dither && ((i + j) & 1)) continue; x.fillRect(i, j, 1, 1); }
  return c;
}
function bakeTile(d, ph) {
  const [c, x] = mk(8, 8); x.fillStyle = d.a; x.fillRect(0, 0, 8, 8);
  if (!d.p || !d.b) return c;
  x.fillStyle = d.b;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    let on = false;
    switch (d.p) {
      case 'checker': on = ((i + j) & 1) === 0; break;
      case 'dots': on = (i === 1 && j === 1) || (i === 5 && j === 5); break;
      case 'dots2': on = (i % 4 === 0 && j % 4 === 0) || (i % 4 === 2 && j % 4 === 2); break;
      case 'hatch': on = (i + j) % 4 === 0; break;
      case 'lines': on = j % 4 === 1; break;
      case 'grid': on = i === 0 || j === 0; break;
      case 'sparse': on = ph ? (i === 6 && j === 2) : (i === 2 && j === 5); break;
      case 'waves': { const k = (i + 8 - ph * 2) % 8; on = (j === 2 && k >= 1 && k <= 3) || (j === 6 && k >= 5 && k <= 7); break; }
    }
    if (on) x.fillRect(i, j, 1, 1);
  }
  return c;
}
function bakeBoom(R, ramp, seed) {
  const N = 9, frames = [], size = R * 2 + 5, mid = size / 2;
  for (let f = 0; f < N; f++) {
    const t = f / (N - 1), [c, x] = mk(size, size);
    const ro = R * (0.3 + 0.7 * Math.pow(t, 0.55)), ri = t < 0.4 ? 0 : R * 1.02 * Math.pow((t - 0.4) / 0.6, 0.8);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const dx = i + 0.5 - mid, dy = j + 0.5 - mid, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const lump = 1 + 0.16 * Math.sin(a * 5 + seed) + 0.1 * Math.sin(a * 9 + seed * 2.3 + f);
      if (d > ro * lump || d < ri * (2 - lump)) continue;
      if (t > 0.7 && ((i + j) & 1)) continue;
      const v = d / (ro * lump) * 0.9 + t * 1.4;
      const k = Math.min(ramp.length - 1, v < 0.45 ? 0 : v < 0.95 ? 1 : v < 1.5 ? 2 : v < 1.95 ? 3 : 4);
      let col = ramp[k]; if (Array.isArray(col)) col = col[(i + j) & 1];
      x.fillStyle = col; x.fillRect(i, j, 1, 1);
    }
    frames.push(c);
  }
  return frames;
}
function bakeCloud(w, h, color, seed) {
  const [c, x] = mk(w, h), r = rng32(seed * 31 + 11), blobs = []; x.fillStyle = color;
  for (let i = 0; i < 5; i++) blobs.push([w * (0.22 + 0.56 * r()), h * (0.3 + 0.4 * r()), w * (0.16 + 0.14 * r()), h * (0.22 + 0.16 * r())]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if ((i + j) & 1) continue;
    for (const b of blobs) { const dx = (i - b[0]) / b[2], dy = (j - b[1]) / b[3]; if (dx * dx + dy * dy < 1) { x.fillRect(i, j, 1, 1); break; } }
  }
  return c;
}
/* Art is baked once per look and enemy set, and handed out from the cache after that. It is the set on screen unless the caller names one. */
const artCache = new Map();
function getArt(T, set = enemyArt) {
  const id = T.id + '/' + set, redrawn = byId(ENEMY_ART, set).spr; let A = artCache.get(id); if (A) return A;
  A = { spr: {}, flash: {}, shadow: {}, clouds: [] };
  for (const k in SPR) {
    const rows = redrawn[k] || SPR[k];
    A.spr[k] = bakeSprite(rows, T.mats[SPRMAT[k] || k] || T.mats.player);
    A.flash[k] = bakeFlat(rows, T.flash);
    if (T.shadow) A.shadow[k] = bakeFlat(rows, T.shadow.c, T.shadow.dither, T.shadow.alpha);
  }
  A.tiles = T.tiles.map(d => [bakeTile(d, 0), bakeTile(d, 1)]);
  A.booms = { s: bakeBoom(7, T.boom, 1), m: bakeBoom(11, T.boom, 2.1), l: bakeBoom(17, T.boom, 4.2) };
  if (T.clouds) for (let n = 0; n < 3; n++) A.clouds.push(bakeCloud(44 + n * 16, 24 + n * 8, T.clouds.c, n));
  artCache.set(id, A); return A;
}
