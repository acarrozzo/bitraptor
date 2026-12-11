'use strict';
/* Bit Raptor · data: enemies, bosses, the armory, and Chapter One's missions. Tune numbers here. */

/* hp, half-width, half-height, credits, explosion size; coin/cell are drop chances */
const FOE = {
  drone: { hp: 2, hw: 5, hh: 5, cr: 40, boom: 's' },
  dart: { hp: 3, hw: 4, hh: 5, cr: 60, boom: 's' },
  orb: { hp: 7, hw: 5, hh: 5, cr: 90, boom: 'm', coin: 0.15 },
  gun: { hp: 10, hw: 8, hh: 6, cr: 200, boom: 'm', coin: 0.5 },
  heavy: { hp: 34, hw: 12, hh: 8, cr: 600, boom: 'l', coin: 1, coins: 2, cell: 0.35 },
  turret: { hp: 6, hw: 6, hh: 6, cr: 120, boom: 'm', coin: 0.3 },
  crawler: { hp: 9, hw: 6, hh: 5, cr: 150, boom: 'm', coin: 0.4 },
};

/* Boss attack steps: wait s | fan n spread speed | ring n speed | twin speed | stream s rate speed | spiral s rate | drones n | darts n.
   A boss moves to the next phase as its health drops through equal bands. */
const BOSSES = {
  bulwark: { name: 'BULWARK', spr: 'boss1', hp: 240, hw: 24, hh: 12, cr: 2500, y: 0.24, sway: 0.26,
    guns: [[-21, 12], [21, 12], [-10, 14], [10, 14]],
    phases: [
      [['fan', 3, 0.5], ['wait', 1.3], ['twin'], ['wait', 1.1]],
      [['fan', 5, 0.8], ['wait', 1], ['twin'], ['wait', 0.5], ['twin'], ['wait', 1], ['drones', 4], ['wait', 1.5]]] },
  thresher: { name: 'THRESHER', spr: 'boss2', hp: 380, hw: 27, hh: 16, cr: 3500, y: 0.26, sway: 0.3,
    guns: [[-17, 18], [17, 18]],
    phases: [
      [['stream', 1.4, 0.14], ['wait', 0.9], ['ring', 10], ['wait', 1.2]],
      [['spiral', 2.2, 0.08], ['wait', 0.8], ['fan', 5, 0.9], ['wait', 0.8], ['darts', 3], ['wait', 1.2]]] },
  whiteout: { name: 'WHITEOUT', spr: 'boss6', hp: 340, hw: 28, hh: 14, cr: 3500, y: 0.26, sway: 0.3,
    guns: [[-26, 8], [26, 8], [-12, 17], [12, 17]],
    phases: [
      [['ring', 10], ['wait', 1], ['twin'], ['wait', 0.9]],
      [['spiral', 2.2, 0.075], ['wait', 0.7], ['fan', 5, 0.9], ['wait', 0.8], ['drones', 4], ['wait', 1.2]]] },
  anvil: { name: 'ANVIL', spr: 'boss3', hp: 560, hw: 30, hh: 16, cr: 5000, y: 0.25, sway: 0.22,
    guns: [[-29, 14], [29, 14], [-14, 18], [14, 18]],
    phases: [
      [['twin', 130], ['wait', 0.6], ['twin', 130], ['wait', 0.9], ['fan', 5, 1], ['wait', 1.2]],
      [['ring', 14], ['wait', 0.7], ['ring', 14], ['wait', 1], ['stream', 1.6, 0.11], ['wait', 0.8]],
      [['spiral', 2.6, 0.07], ['wait', 0.5], ['twin', 150], ['fan', 7, 1.3], ['wait', 1], ['drones', 5], ['wait', 1]]] },
  prism: { name: 'PRISM', spr: 'boss5', hp: 440, hw: 20, hh: 18, cr: 4000, y: 0.27, sway: 0.34,
    guns: [[-22, 2], [22, 2]],
    phases: [
      [['ring', 12], ['wait', 0.8], ['fan', 3, 0.4, 130], ['wait', 0.8]],
      [['spiral', 2.4, 0.06], ['wait', 0.6], ['ring', 16], ['wait', 0.6], ['darts', 4], ['wait', 1]]] },
  crown: { name: 'CROWN', spr: 'boss4', hp: 900, hw: 32, hh: 18, cr: 8000, y: 0.27, sway: 0.24,
    guns: [[-26, 14], [26, 14], [-12, 20], [12, 20]],
    phases: [
      [['fan', 5, 0.9], ['wait', 0.9], ['twin', 130], ['wait', 0.9], ['ring', 12], ['wait', 1.1]],
      [['spiral', 2.5, 0.07], ['wait', 0.6], ['stream', 1.5, 0.1], ['wait', 0.6], ['drones', 5], ['wait', 1.2]],
      [['ring', 16], ['wait', 0.5], ['ring', 16], ['wait', 0.5], ['fan', 7, 1.4], ['wait', 0.7], ['spiral', 3, 0.055], ['wait', 0.6], ['darts', 5], ['wait', 0.8]]] },
};

/* Intel: the hangar's enemy files, in the order it lists them. A file opens the first time you destroy one of that type.
   Armor, bounty, drops, attack phases and "seen in" are read from FOE, BOSSES and MISSIONS, so they follow any retuning.
   Only the names, the weapon line (25 letters at most) and the notes (about 140) are written here. Bosses take their name from BOSSES. */
const INTEL = [
  { id: 'drone', name: 'SKIFF', cls: 'LIGHT FIGHTER', gun: 'ONE AIMED SHOT EACH',
    note: "THE RAIDERS' WORKHORSE. FLIES A SET ROUTE IN LINES, VEES, ARCS AND WALLS. EACH ONE FIRES ONCE, THEN JUST KEEPS FLYING." },
  { id: 'dart', name: 'NEEDLE', cls: 'DIVE RAMMER', gun: 'NONE. IT RAMS',
    note: 'LINES UP ABOVE YOU, THEN LOCKS AND DIVES STRAIGHT DOWN. IT CANNOT TURN ONCE IT COMMITS, SO STEP ASIDE LATE.' },
  { id: 'orb', name: 'DRIFT MINE', cls: 'FLOATING MINE', gun: 'RINGS OF 6 TO 8',
    note: 'SINKS SLOWLY, THROWING RINGS OF SHOT. BURSTS INTO ONE MORE RING WHEN DESTROYED, SO KILL IT FROM A DISTANCE.' },
  { id: 'gun', name: 'PICKET', cls: 'ESCORT GUNSHIP', gun: 'TWIN BOLTS, STRAIGHT DOWN',
    note: 'COMES IN PAIRS THAT HOLD STATION UP TOP, OR ALONE ON A STRAFING RUN ACROSS THE SCREEN. ITS BOLTS ARE NEVER AIMED.' },
  { id: 'heavy', name: 'MAULER', cls: 'HEAVY GUNSHIP', gun: 'DOWNWARD FAN OF 3 TO 5',
    note: 'SLOW AND THICK-SKINNED. PARKS UP TOP AND RAKES THE LANES BELOW IT. ALWAYS DROPS TWO CREDIT CHIPS.' },
  { id: 'turret', name: 'SENTRY', cls: 'GROUND EMPLACEMENT', gun: 'AIMED SHOTS',
    note: 'A FIXED GUN ON HIGH GROUND. FIRES ONLY WHILE IT IS STILL AHEAD OF YOU. YOU FLY OVER IT, SO IT CANNOT BE RAMMED.' },
  { id: 'crawler', name: 'CRAWLER', cls: 'GROUND ARMOR', gun: 'AIMED SHOTS',
    note: 'HOVER ARMOR THAT CROSSES THE SCREEN IN A STAGGERED COLUMN. LIKE THE SENTRY, IT STOPS FIRING ONCE YOU DRAW LEVEL.' },
  { id: 'bulwark' }, { id: 'thresher' }, { id: 'whiteout' }, { id: 'anvil' }, { id: 'prism' }, { id: 'crown' },
];
/* which enemy a mission wave or a boss call brings in */
const WAVE_FOE = { snake: 'drone', vee: 'drone', swoop: 'drone', wall: 'drone', drones: 'drone', darts: 'dart', orbs: 'orb', pair: 'gun', strafe: 'gun', heavy: 'heavy', hovers: 'crawler' };

/* Armory. `start` is the level a new pilot has; `prices[n]` buys the step from level start+n. */
const SHOP = [
  { id: 'cannon', name: 'PULSE CANNON', start: 1, max: 4, prices: [2500, 7000, 16000],
    desc: 'YOUR MAIN GUN. ALWAYS FIRING.', lv: ['TWIN BOLTS', 'TRIPLE BOLTS', 'FOUR BOLTS', 'FOUR HEAVY BOLTS, FASTER'] },
  { id: 'seek', name: 'SEEKERS', sec: true, start: 0, max: 3, prices: [3000, 6000, 12000],
    desc: 'HOMING MISSILES THAT CHASE THE NEAREST TARGET.', lv: ['TWO MISSILES', 'FASTER RELOAD', 'FOUR MISSILES'] },
  { id: 'scat', name: 'SCATTER', sec: true, start: 0, max: 3, prices: [4000, 8000, 14000],
    desc: 'A WIDE FAN OF PELLETS. CLEARS SWARMS.', lv: ['THREE-WAY FAN', 'FIVE-WAY FAN', 'SEVEN-WAY, HEAVIER'] },
  { id: 'lance', name: 'LANCE', sec: true, start: 0, max: 3, prices: [9000, 14000, 22000],
    desc: 'A CONSTANT BEAM THAT CUTS THROUGH EVERYTHING IN LINE.', lv: ['THIN BEAM', 'STRONGER BEAM', 'WIDE HEAVY BEAM'] },
  { id: 'plating', name: 'PLATING', start: 0, max: 4, prices: [2000, 4500, 9000, 16000],
    desc: 'ADDS 2 SHIELD UNITS PER LEVEL. YOU START WITH 10.', lv: ['12 UNITS', '14 UNITS', '16 UNITS', '18 UNITS'] },
  { id: 'regen', name: 'REGENERATOR', start: 0, max: 2, prices: [5000, 11000],
    desc: 'SLOWLY REPAIRS YOUR SHIELD IN FLIGHT.', lv: ['SLOW REPAIR', 'FASTER REPAIR'] },
  { id: 'nova', name: 'NOVA CHARGE', start: 1, max: 5, prices: [1500], consumable: true,
    desc: 'WIPES ENEMY FIRE AND HITS EVERYTHING ON SCREEN. B OR RIGHT CLICK.' },
];
const SEC_ORDER = ['seek', 'scat', 'lance'];
const SEC_NAME = { seek: 'SEEKERS', scat: 'SCATTER', lance: 'LANCE' };

/* Missions. script rows are [seconds, wave, args...]:
   snake dir n | vee x | pair | heavy x | darts n | orbs n | swoop dir n | wall gapX | hovers n dir | strafe dir   (x values are 0..1 across the screen)
   look is the mission's own detail + palette; ter is its terrain: noise seed, height thresholds, turret density, scroll speed. */
const CHAPTER = 'CHAPTER ONE: STATIC DAWN';
const MISSIONS = [
  { id: 'm1', tag: '1', name: 'TIDEWATER', look: { d: '16bit', p: 'dusk' }, lv: 1, hp: 1, bonus: 1000, boss: 'bulwark',
    desc: 'RAIDERS HAVE DUG IN ALONG THE COAST. SWEEP THE SHORELINE AND BREAK THEIR GUNSHIP.',
    ter: { seed: 5, th: [0.45, 0.52, 0.63], tur: 0.16, speed: 24 },
    script: [
      [2, 'snake', -1], [6.5, 'snake', 1], [11, 'vee', 0.5], [15, 'pair'], [20, 'swoop', 1, 4], [23, 'swoop', -1, 4],
      [28, 'vee', 0.3], [30, 'vee', 0.7], [35, 'heavy', 0.5], [41, 'snake', -1], [43, 'snake', 1], [48, 'pair'], [52, 'darts', 3],
      [57, 'wall', 0.5], [62, 'heavy', 0.3], [65, 'heavy', 0.7], [71, 'vee', 0.5], [73, 'darts', 4]] },

  { id: 'm2', tag: '2', name: 'GREENBELT', look: { d: '16bit', p: 'primary' }, need: 'm1', lv: 2, hp: 1.3, bonus: 1500, boss: 'thresher',
    desc: 'THE SUPPLY LINE RUNS THROUGH FARM COUNTRY. EXPECT MINES AND HOVER ARMOR.',
    ter: { seed: 11, th: [0.36, 0.43, 0.6], tur: 0.22, speed: 26 },
    script: [
      [2, 'swoop', 1, 5], [5, 'swoop', -1, 5], [9, 'orbs', 3], [14, 'pair'], [17, 'darts', 4], [21, 'hovers', 2, 1], [24, 'vee', 0.3], [26, 'vee', 0.7],
      [31, 'heavy', 0.5], [34, 'snake', -1, 6], [38, 'orbs', 4], [43, 'strafe', 1], [46, 'strafe', -1], [50, 'wall', 0.3], [53, 'wall', 0.7],
      [58, 'heavy', 0.25], [60, 'heavy', 0.75], [64, 'hovers', 3, -1], [68, 'darts', 5], [72, 'pair'], [76, 'snake', 1, 6], [80, 'orbs', 3]] },

  { id: 's1', tag: 'S1', special: true, name: 'DEAD SIGNAL', look: { d: '1bit', p: 'mono' }, need: 'm2', lv: 2, hp: 1.4, bonus: 3000, boss: 'whiteout',
    desc: 'A JAMMING STORM HAS BLINDED YOUR SENSORS. FIND THE SHIP BEHIND IT AND SHUT IT DOWN.',
    ter: { seed: 31, th: [0.5, 0.56, 0.66], tur: 0.2, speed: 30 },
    script: [
      [1.5, 'snake', -1, 6], [3.5, 'snake', 1, 6], [7, 'darts', 4], [10, 'wall', 0.2], [12.5, 'wall', 0.8], [16, 'orbs', 4], [20, 'swoop', 1, 6], [22, 'swoop', -1, 6],
      [26, 'pair'], [28, 'darts', 5], [32, 'heavy', 0.5], [35, 'vee', 0.2], [36, 'vee', 0.8], [40, 'wall', 0.5], [43, 'strafe', 1], [45, 'strafe', -1],
      [49, 'orbs', 5], [53, 'darts', 6], [57, 'heavy', 0.3], [58, 'heavy', 0.7], [62, 'snake', -1, 7], [63, 'snake', 1, 7]] },

  { id: 'm3', tag: '3', name: 'ASHFALL', look: { d: '16bit', p: 'blackout' }, need: 'm2', lv: 3, hp: 1.8, bonus: 2500, boss: 'anvil',
    desc: 'THE FOUNDRY BURNS DAY AND NIGHT. PUNCH THROUGH THE ASH AND CRACK THE ANVIL.',
    ter: { seed: 23, th: [0.3, 0.38, 0.58], tur: 0.28, speed: 26 },
    script: [
      [2, 'darts', 4], [5, 'strafe', 1], [8, 'hovers', 3, 1], [11, 'orbs', 4], [15, 'heavy', 0.3], [18, 'swoop', -1, 6], [20, 'swoop', 1, 6],
      [25, 'pair'], [27, 'darts', 5], [31, 'wall', 0.5], [34, 'heavy', 0.7], [37, 'hovers', 3, -1], [41, 'orbs', 5], [45, 'strafe', -1], [46.5, 'strafe', 1],
      [51, 'vee', 0.25], [52, 'vee', 0.5], [53, 'vee', 0.75], [58, 'heavy', 0.2], [59.5, 'heavy', 0.5], [61, 'heavy', 0.8], [67, 'darts', 6], [70, 'pair'],
      [73, 'wall', 0.3], [75, 'wall', 0.7], [80, 'orbs', 5], [84, 'snake', -1, 7], [85, 'snake', 1, 7]] },

  { id: 's2', tag: 'S2', special: true, name: 'DEEP GRID', look: { d: 'glow', p: 'neon' }, need: 'm3', lv: 3, hp: 1.8, bonus: 3500, boss: 'prism',
    desc: 'A HIGH-SPEED RUN THROUGH THE ENEMY RELAY GRID. TURRETS EVERYWHERE.',
    ter: { seed: 47, th: [0.42, 0.5, 0.6], tur: 0.4, speed: 60 },
    script: [
      [2, 'darts', 4], [4.5, 'swoop', 1, 6], [7, 'swoop', -1, 6], [10, 'hovers', 3, 1], [13, 'orbs', 4], [17, 'wall', 0.5], [20, 'darts', 6], [24, 'strafe', 1],
      [26, 'strafe', -1], [30, 'heavy', 0.5], [34, 'vee', 0.3], [35, 'vee', 0.7], [39, 'hovers', 3, -1], [42, 'orbs', 5], [46, 'darts', 6], [50, 'wall', 0.25], [52, 'wall', 0.75],
      [56, 'pair'], [59, 'swoop', 1, 7], [61, 'swoop', -1, 7]] },

  { id: 'm4', tag: '4', name: 'VIOLET CROWN', look: { d: '16bit', p: 'neon' }, need: 'm3', lv: 4, hp: 2.4, bonus: 5000, boss: 'crown',
    desc: 'THE FLAGSHIP HANGS OVER THE CAPITAL. END IT.',
    ter: { seed: 71, th: [0.4, 0.48, 0.6], tur: 0.32, speed: 30 },
    script: [
      [2, 'swoop', 1, 7], [4, 'swoop', -1, 7], [8, 'orbs', 5], [12, 'heavy', 0.3], [13.5, 'heavy', 0.7], [18, 'darts', 6], [21, 'strafe', 1], [22.5, 'strafe', -1],
      [26, 'hovers', 4, 1], [29, 'wall', 0.5], [32, 'pair'], [34, 'vee', 0.2], [35, 'vee', 0.8], [39, 'orbs', 6], [43, 'darts', 7], [47, 'heavy', 0.5], [49, 'pair'],
      [53, 'wall', 0.3], [55, 'wall', 0.7], [59, 'snake', -1, 8], [60, 'snake', 1, 8], [64, 'hovers', 4, -1], [67, 'strafe', 1], [68, 'strafe', -1],
      [72, 'heavy', 0.2], [73, 'heavy', 0.5], [74, 'heavy', 0.8], [80, 'darts', 8], [84, 'orbs', 6], [88, 'vee', 0.3], [89, 'vee', 0.5], [90, 'vee', 0.7]] },
];
