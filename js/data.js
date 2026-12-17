'use strict';
/* Bit Raptor · data: enemies, bosses, the armory, and Chapter One's missions. Tune numbers here. */

/* hp, half-width, half-height, credits, explosion size; coin/cell are drop chances */
const FOE = {
  goblin: { hp: 2, hw: 5, hh: 5, cr: 40, boom: 's' },
  dartwing: { hp: 3, hw: 4, hh: 5, cr: 60, boom: 's' },
  squid: { hp: 7, hw: 5, hh: 5, cr: 90, boom: 'm', coin: 0.15 },
  orc: { hp: 10, hw: 8, hh: 6, cr: 200, boom: 'm', coin: 0.5 },
  ogre: { hp: 34, hw: 12, hh: 8, cr: 600, boom: 'l', coin: 1, coins: 2, cell: 0.35 },
  sentry: { hp: 6, hw: 6, hh: 6, cr: 120, boom: 'm', coin: 0.3 },
  scorpion: { hp: 9, hw: 6, hh: 5, cr: 150, boom: 'm', coin: 0.4 },
};

/* Boss attack steps: wait s | fan n spread speed | ring n speed | twin speed | stream s rate speed | spiral s rate | goblins n | dartwings n | beam.
   A boss moves to the next phase as its health drops through equal bands.
   beam charges, then fires one column straight down from the boss's `eye` (an offset from its centre). It follows the boss as it sways,
   so it sweeps. Its timing, width and damage are BEAM in mission.js. */
const BOSSES = {
  goblinChief: { name: 'GOBLIN CHIEF', hp: 240, hw: 24, hh: 12, cr: 2500, y: 0.24, sway: 0.26,
    guns: [[-21, 12], [21, 12], [-10, 14], [10, 14]],
    phases: [
      [['fan', 3, 0.5], ['wait', 1.3], ['twin'], ['wait', 1.1]],
      [['fan', 5, 0.8], ['wait', 1], ['twin'], ['wait', 0.5], ['twin'], ['wait', 1], ['goblins', 4], ['wait', 1.5]]] },
  hillOgre: { name: 'HILL OGRE', hp: 380, hw: 27, hh: 16, cr: 3500, y: 0.26, sway: 0.3,
    guns: [[-17, 18], [17, 18]],
    phases: [
      [['stream', 1.4, 0.14], ['wait', 0.9], ['ring', 10], ['wait', 1.2]],
      [['spiral', 2.2, 0.08], ['wait', 0.8], ['fan', 5, 0.9], ['wait', 0.8], ['dartwings', 3], ['wait', 1.2]]] },
  cyclops: { name: 'CYCLOPS', hp: 340, hw: 28, hh: 14, cr: 3500, y: 0.26, sway: 0.3,
    guns: [[-26, 8], [26, 8], [-12, 17], [12, 17]], eye: [0, 0],
    phases: [
      [['ring', 10], ['wait', 1], ['beam'], ['wait', 0.6], ['twin'], ['wait', 0.9]],
      [['spiral', 2.2, 0.075], ['wait', 0.7], ['beam'], ['wait', 0.5], ['fan', 5, 0.9], ['wait', 0.8], ['goblins', 4], ['wait', 1.2]]] },
  lizardKing: { name: 'LIZARD KING', hp: 560, hw: 30, hh: 16, cr: 5000, y: 0.25, sway: 0.22,
    guns: [[-29, 14], [29, 14], [-14, 18], [14, 18]],
    phases: [
      [['twin', 130], ['wait', 0.6], ['twin', 130], ['wait', 0.9], ['fan', 5, 1], ['wait', 1.2]],
      [['ring', 14], ['wait', 0.7], ['ring', 14], ['wait', 1], ['stream', 1.6, 0.11], ['wait', 0.8]],
      [['spiral', 2.6, 0.07], ['wait', 0.5], ['twin', 150], ['fan', 7, 1.3], ['wait', 1], ['goblins', 5], ['wait', 1]]] },
  fallenAngel: { name: 'FALLEN ANGEL', hp: 440, hw: 20, hh: 18, cr: 4000, y: 0.27, sway: 0.34,
    guns: [[-22, 2], [22, 2]],
    phases: [
      [['ring', 12], ['wait', 0.8], ['fan', 3, 0.4, 130], ['wait', 0.8]],
      [['spiral', 2.4, 0.06], ['wait', 0.6], ['ring', 16], ['wait', 0.6], ['dartwings', 4], ['wait', 1]]] },
  darkPrince: { name: 'DARK PRINCE', hp: 900, hw: 32, hh: 18, cr: 8000, y: 0.27, sway: 0.24,
    guns: [[-26, 14], [26, 14], [-12, 20], [12, 20]],
    phases: [
      [['fan', 5, 0.9], ['wait', 0.9], ['twin', 130], ['wait', 0.9], ['ring', 12], ['wait', 1.1]],
      [['spiral', 2.5, 0.07], ['wait', 0.6], ['stream', 1.5, 0.1], ['wait', 0.6], ['goblins', 5], ['wait', 1.2]],
      [['ring', 16], ['wait', 0.5], ['ring', 16], ['wait', 0.5], ['fan', 7, 1.4], ['wait', 0.7], ['spiral', 3, 0.055], ['wait', 0.6], ['dartwings', 5], ['wait', 0.8]]] },
};

/* Intel: the hangar's enemy files, in the order it lists them. A file opens the first time you slay one of that type.
   Armor, bounty, drops, attack phases and "seen in" are read from FOE, BOSSES and MISSIONS, so they follow any retuning.
   Only the names, the weapon line (25 letters at most) and the notes (about 140) are written here. Bosses take their name from BOSSES. */
const INTEL = [
  { id: 'goblin', name: 'GOBLIN', cls: 'HORDE FOOT SOLDIER', gun: 'ONE AIMED SHOT EACH',
    note: "THE HORDE'S RANK AND FILE. FLIES A SET ROUTE IN LINES, VEES, ARCS AND WALLS. EACH ONE FIRES ONCE, THEN JUST KEEPS FLYING." },
  { id: 'dartwing', name: 'DARTWING', cls: 'DIVE RAMMER', gun: 'NONE. IT RAMS',
    note: 'LINES UP ABOVE YOU, THEN LOCKS AND DIVES STRAIGHT DOWN. IT CANNOT TURN ONCE IT COMMITS, SO STEP ASIDE LATE.' },
  { id: 'squid', name: 'SQUID', cls: 'SLOW DRIFTER', gun: 'RINGS OF 6 TO 8',
    note: 'SINKS SLOWLY, SPITTING RINGS OF SHOT. BURSTS INTO ONE MORE RING WHEN IT DIES, SO KILL IT FROM A DISTANCE.' },
  { id: 'orc', name: 'ORC', cls: 'ESCORT GUNNER', gun: 'TWIN BOLTS, STRAIGHT DOWN',
    note: 'COMES IN PAIRS THAT HOLD STATION UP TOP, OR ALONE ON A STRAFING RUN ACROSS THE SCREEN. ITS BOLTS ARE NEVER AIMED.' },
  { id: 'ogre', name: 'OGRE', cls: 'HEAVY BRUTE', gun: 'DOWNWARD FAN OF 3 TO 5',
    note: 'SLOW AND THICK-SKINNED. PARKS UP TOP AND RAKES THE LANES BELOW IT. ALWAYS DROPS TWO CREDIT CHIPS.' },
  { id: 'sentry', name: 'SENTRY', cls: 'GROUND EMPLACEMENT', gun: 'AIMED SHOTS',
    note: 'A FIXED GUN ON HIGH GROUND. FIRES ONLY WHILE IT IS STILL AHEAD OF YOU. YOU FLY OVER IT, SO IT CANNOT BE RAMMED.' },
  { id: 'scorpion', name: 'SCORPION', cls: 'GROUND CRAWLER', gun: 'AIMED SHOTS',
    note: 'CRAWLS OVER THE GROUND IN A STAGGERED COLUMN. LIKE THE SENTRY, IT STOPS FIRING ONCE YOU DRAW LEVEL.' },
  { id: 'goblinChief' }, { id: 'hillOgre' }, { id: 'cyclops' }, { id: 'lizardKing' }, { id: 'fallenAngel' }, { id: 'darkPrince' },
];
/* which enemy a mission wave or a boss call brings in */
const WAVE_FOE = { snake: 'goblin', vee: 'goblin', swoop: 'goblin', wall: 'goblin', goblins: 'goblin', dartwings: 'dartwing', squids: 'squid', pair: 'orc', strafe: 'orc', ogre: 'ogre', scorpions: 'scorpion' };

/* The song's tempo in beats per minute. The cannon fires one volley on every sixteenth note, following the song itself while it plays and this tempo when it doesn't. */
const TEMPO = 144.05, SIXTEENTH = 15 / TEMPO;
/* An enemy left with less armor than this is finished off. The cannon's bolts do a little under 1 damage to make up for how fast the beat fires them;
   this keeps an enemy that one volley used to kill dying to one volley. Weapons that deal whole points never leave such a sliver. */
const FINISH = 0.7;

/* Player gear by level. The flight code fires from these and the armory's stat table prints them, so retune here.
   d is damage per hit in enemy armor points, cool is seconds between volleys, speed is pixels per second.
   cannon x: where each bolt leaves the ship; its cool is set by the beat, so retune its d instead. seek pairs: missiles launch two at a time. scat spread: the fan's full angle in radians.
   lance w: the beam's half-width in pixels; it burns everything in line for dps. shield is in points, 10 to a unit. regen is points per second. */
const GEAR = {
  cannon: { speed: 330, lv: [{ x: [-3, 3], d: 5 / 6, cool: SIXTEENTH }, { x: [-4, 0, 4], d: 5 / 6, cool: SIXTEENTH }, { x: [-6, -2, 2, 6], d: 5 / 6, cool: SIXTEENTH }, { x: [-6, -2, 2, 6], d: 1.5625, cool: SIXTEENTH }] },
  seek: { speed: 290, lv: [{ pairs: 1, d: 4, cool: 1.1 }, { pairs: 1, d: 5, cool: 0.75 }, { pairs: 2, d: 5, cool: 0.8 }] },
  scat: { speed: 260, lv: [{ n: 3, d: 1, cool: 0.3, spread: 0.44 }, { n: 5, d: 1, cool: 0.28, spread: 0.72 }, { n: 7, d: 1.5, cool: 0.26, spread: 1 }] },
  lance: { lv: [{ dps: 14, w: 2 }, { dps: 22, w: 3 }, { dps: 34, w: 4 }] },
  shield: { base: 100, per: 20 },
  regen: [0, 1.5, 3],
  nova: { d: 40 },
};

/* Armory, grouped by how the gear is used. `start` is the level a new pilot has; `prices[n]` buys the step from level start+n.
   `foot` is one small line under the item's stat table, 32 letters at most. */
const SHOP_CATS = [
  { id: 'main', name: 'MAIN GUN', note: 'ALWAYS FIRING' },
  { id: 'sec', name: 'SECONDARY', note: 'ONE FIRES AT A TIME' },
  { id: 'ship', name: 'SHIP SYSTEMS', note: 'ALWAYS ON' },
  { id: 'use', name: 'SUPPLIES', note: 'USED UP IN FLIGHT' },
];
const SHOP = [
  { id: 'cannon', cat: 'main', name: 'PULSE CANNON', start: 1, max: 4, prices: [2500, 7000, 16000],
    desc: 'YOUR MAIN GUN. ALWAYS FIRING.', foot: 'DAMAGE 1 TAKES 1 ENEMY ARMOR' },
  { id: 'seek', cat: 'sec', name: 'SEEKERS', start: 0, max: 3, prices: [3000, 6000, 12000],
    desc: 'HOMING MISSILES THAT CHASE THE NEAREST TARGET.', foot: 'HOLDS FIRE WITH NO TARGET' },
  { id: 'scat', cat: 'sec', name: 'SCATTER', start: 0, max: 3, prices: [4000, 8000, 14000],
    desc: 'A WIDE FAN OF PELLETS. CLEARS SWARMS.', foot: 'PER SEC IF EVERY PELLET HITS' },
  { id: 'lance', cat: 'sec', name: 'LANCE', start: 0, max: 3, prices: [9000, 14000, 22000],
    desc: 'A CONSTANT BEAM THAT CUTS THROUGH EVERYTHING IN LINE.', foot: 'DAMAGE TO EACH TARGET IN LINE' },
  { id: 'plating', cat: 'ship', name: 'PLATING', start: 0, max: 4, prices: [2000, 4500, 9000, 16000],
    desc: 'A BIGGER SHIELD. EACH LEVEL ADDS TWO UNITS.', foot: 'A SHOT COSTS 1 UNIT, A RAM 2' },
  { id: 'regen', cat: 'ship', name: 'REGENERATOR', start: 0, max: 2, prices: [5000, 11000],
    desc: 'SLOWLY REPAIRS YOUR SHIELD IN FLIGHT.' },
  { id: 'nova', cat: 'use', name: 'NOVA CHARGE', start: 1, max: 5, prices: [1500], consumable: true,
    desc: 'A BLAST THAT WIPES ENEMY FIRE AND HITS EVERYTHING ON SCREEN.', foot: 'B OR RIGHT CLICK IN FLIGHT', footTouch: 'TAP NOVA IN FLIGHT' },
];
const SEC_ORDER = ['seek', 'scat', 'lance'];
const SEC_NAME = { seek: 'SEEKERS', scat: 'SCATTER', lance: 'LANCE' };

/* Missions. script rows are [seconds, wave, args...]:
   snake dir n | vee x | pair | ogre x | dartwings n | squids n | swoop dir n | wall gapX | scorpions n dir | strafe dir   (x values are 0..1 across the screen)
   look is the mission's own detail + palette; ter is its terrain: noise seed, height thresholds, sentry density, scroll speed. */
const CHAPTER = 'CHAPTER ONE: STATIC DAWN';
const MISSIONS = [
  { id: 'm1', tag: '1', name: 'TIDEWATER', look: { d: '16bit', p: 'dusk' }, lv: 1, hp: 1, bonus: 1000, boss: 'goblinChief',
    desc: 'GOBLINS HAVE DUG IN ALONG THE COAST. SWEEP THE SHORELINE AND BREAK THEIR CHIEF.',
    ter: { seed: 5, th: [0.45, 0.52, 0.63], tur: 0.16, speed: 24 },
    script: [
      [2, 'snake', -1], [6.5, 'snake', 1], [11, 'vee', 0.5], [15, 'pair'], [20, 'swoop', 1, 4], [23, 'swoop', -1, 4],
      [28, 'vee', 0.3], [30, 'vee', 0.7], [35, 'ogre', 0.5], [41, 'snake', -1], [43, 'snake', 1], [48, 'pair'], [52, 'dartwings', 3],
      [57, 'wall', 0.5], [62, 'ogre', 0.3], [65, 'ogre', 0.7], [71, 'vee', 0.5], [73, 'dartwings', 4]] },

  { id: 'm2', tag: '2', name: 'GREENBELT', look: { d: '16bit', p: 'primary' }, need: 'm1', lv: 2, hp: 1.3, bonus: 1500, boss: 'hillOgre',
    desc: "THE HORDE'S SUPPLY LINE RUNS THROUGH FARM COUNTRY. EXPECT SQUIDS AND SCORPIONS.",
    ter: { seed: 11, th: [0.36, 0.43, 0.6], tur: 0.22, speed: 26 },
    script: [
      [2, 'swoop', 1, 5], [5, 'swoop', -1, 5], [9, 'squids', 3], [14, 'pair'], [17, 'dartwings', 4], [21, 'scorpions', 2, 1], [24, 'vee', 0.3], [26, 'vee', 0.7],
      [31, 'ogre', 0.5], [34, 'snake', -1, 6], [38, 'squids', 4], [43, 'strafe', 1], [46, 'strafe', -1], [50, 'wall', 0.3], [53, 'wall', 0.7],
      [58, 'ogre', 0.25], [60, 'ogre', 0.75], [64, 'scorpions', 3, -1], [68, 'dartwings', 5], [72, 'pair'], [76, 'snake', 1, 6], [80, 'squids', 3]] },

  { id: 's1', tag: 'S1', special: true, name: 'DEAD SIGNAL', look: { d: '1bit', p: 'mono' }, need: 'm2', lv: 2, hp: 1.4, bonus: 3000, boss: 'cyclops',
    desc: 'A JAMMING STORM HAS BLINDED YOUR SENSORS. FIND THE EYE BEHIND IT AND PUT IT OUT.',
    ter: { seed: 31, th: [0.5, 0.56, 0.66], tur: 0.2, speed: 30 },
    script: [
      [1.5, 'snake', -1, 6], [3.5, 'snake', 1, 6], [7, 'dartwings', 4], [10, 'wall', 0.2], [12.5, 'wall', 0.8], [16, 'squids', 4], [20, 'swoop', 1, 6], [22, 'swoop', -1, 6],
      [26, 'pair'], [28, 'dartwings', 5], [32, 'ogre', 0.5], [35, 'vee', 0.2], [36, 'vee', 0.8], [40, 'wall', 0.5], [43, 'strafe', 1], [45, 'strafe', -1],
      [49, 'squids', 5], [53, 'dartwings', 6], [57, 'ogre', 0.3], [58, 'ogre', 0.7], [62, 'snake', -1, 7], [63, 'snake', 1, 7]] },

  { id: 'm3', tag: '3', name: 'ASHFALL', look: { d: '16bit', p: 'blackout' }, need: 'm2', lv: 3, hp: 1.8, bonus: 2500, boss: 'lizardKing',
    desc: 'THE FOUNDRY BURNS DAY AND NIGHT. PUNCH THROUGH THE ASH AND SLAY THE LIZARD KING.',
    ter: { seed: 23, th: [0.3, 0.38, 0.58], tur: 0.28, speed: 26 },
    script: [
      [2, 'dartwings', 4], [5, 'strafe', 1], [8, 'scorpions', 3, 1], [11, 'squids', 4], [15, 'ogre', 0.3], [18, 'swoop', -1, 6], [20, 'swoop', 1, 6],
      [25, 'pair'], [27, 'dartwings', 5], [31, 'wall', 0.5], [34, 'ogre', 0.7], [37, 'scorpions', 3, -1], [41, 'squids', 5], [45, 'strafe', -1], [46.5, 'strafe', 1],
      [51, 'vee', 0.25], [52, 'vee', 0.5], [53, 'vee', 0.75], [58, 'ogre', 0.2], [59.5, 'ogre', 0.5], [61, 'ogre', 0.8], [67, 'dartwings', 6], [70, 'pair'],
      [73, 'wall', 0.3], [75, 'wall', 0.7], [80, 'squids', 5], [84, 'snake', -1, 7], [85, 'snake', 1, 7]] },

  { id: 's2', tag: 'S2', special: true, name: 'DEEP GRID', look: { d: 'glow', p: 'neon' }, need: 'm3', lv: 3, hp: 1.8, bonus: 3500, boss: 'fallenAngel',
    desc: 'A HIGH-SPEED RUN THROUGH THE ENEMY RELAY GRID. SENTRIES EVERYWHERE.',
    ter: { seed: 47, th: [0.42, 0.5, 0.6], tur: 0.4, speed: 60 },
    script: [
      [2, 'dartwings', 4], [4.5, 'swoop', 1, 6], [7, 'swoop', -1, 6], [10, 'scorpions', 3, 1], [13, 'squids', 4], [17, 'wall', 0.5], [20, 'dartwings', 6], [24, 'strafe', 1],
      [26, 'strafe', -1], [30, 'ogre', 0.5], [34, 'vee', 0.3], [35, 'vee', 0.7], [39, 'scorpions', 3, -1], [42, 'squids', 5], [46, 'dartwings', 6], [50, 'wall', 0.25], [52, 'wall', 0.75],
      [56, 'pair'], [59, 'swoop', 1, 7], [61, 'swoop', -1, 7]] },

  { id: 'm4', tag: '4', name: 'VIOLET CROWN', look: { d: '16bit', p: 'neon' }, need: 'm3', lv: 4, hp: 2.4, bonus: 5000, boss: 'darkPrince',
    desc: 'THE DARK PRINCE HOLDS THE SKY OVER THE CAPITAL. END HIS REIGN.',
    ter: { seed: 71, th: [0.4, 0.48, 0.6], tur: 0.32, speed: 30 },
    script: [
      [2, 'swoop', 1, 7], [4, 'swoop', -1, 7], [8, 'squids', 5], [12, 'ogre', 0.3], [13.5, 'ogre', 0.7], [18, 'dartwings', 6], [21, 'strafe', 1], [22.5, 'strafe', -1],
      [26, 'scorpions', 4, 1], [29, 'wall', 0.5], [32, 'pair'], [34, 'vee', 0.2], [35, 'vee', 0.8], [39, 'squids', 6], [43, 'dartwings', 7], [47, 'ogre', 0.5], [49, 'pair'],
      [53, 'wall', 0.3], [55, 'wall', 0.7], [59, 'snake', -1, 8], [60, 'snake', 1, 8], [64, 'scorpions', 4, -1], [67, 'strafe', 1], [68, 'strafe', -1],
      [72, 'ogre', 0.2], [73, 'ogre', 0.5], [74, 'ogre', 0.8], [80, 'dartwings', 8], [84, 'squids', 6], [88, 'vee', 0.3], [89, 'vee', 0.5], [90, 'vee', 0.7]] },
];
