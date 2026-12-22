'use strict';
/* Bit Raptor · data: enemies, bosses, the armory, and the chapters with their missions. Tune numbers here. */

/* hp, half-width, half-height, credits, explosion size; coin/cell are drop chances.
   flat: its armor is the same in every mission, however tough the mission makes the rest. ram: shield points it costs to fly into, 20 if left out. */
const FOE = {
  goblin: { hp: 2, hw: 5, hh: 5, cr: 40, boom: 's' },
  dartwing: { hp: 3, hw: 4, hh: 5, cr: 60, boom: 's' },
  squid: { hp: 7, hw: 5, hh: 5, cr: 90, boom: 'm', coin: 0.15 },
  orc: { hp: 10, hw: 8, hh: 6, cr: 200, boom: 'm', coin: 0.5 },
  ogre: { hp: 34, hw: 12, hh: 8, cr: 600, boom: 'l', coin: 1, coins: 2, cell: 0.35 },
  sentry: { hp: 6, hw: 6, hh: 6, cr: 120, boom: 'm', coin: 0.3 },
  scorpion: { hp: 9, hw: 6, hh: 5, cr: 150, boom: 'm', coin: 0.4 },
  hammerhead: { hp: 5, hw: 10, hh: 6, cr: 140, boom: 'm', coin: 0.25 },
  jellyfish: { hp: 8, hw: 7, hh: 7, cr: 130, boom: 'm', coin: 0.2 },
  snowOwl: { hp: 8, hw: 10, hh: 6, cr: 170, boom: 'm', coin: 0.3 },
  krakenArm: { hp: 24, hw: 9, hh: 15, cr: 400, boom: 'l', coin: 1, cell: 0.25 },
  beetle: { hp: 1, flat: true, hw: 4, hh: 4, cr: 20, boom: 's', ram: 10 },
  wisp: { hp: 6, hw: 6, hh: 6, cr: 220, boom: 'm', coin: 0.4 },
  falcon: { hp: 4, hw: 7, hh: 6, cr: 180, boom: 'm', coin: 0.35 },
  decoy: { hp: 1, flat: true, hw: 20, hh: 19, cr: 0, boom: 'm' }, // a copy of the Glass Wizard: always a mirage
};

/* Boss attack steps: wait s | fan n spread speed | ring n speed | twin speed | stream s rate speed | spiral s rate | goblins n | dartwings n | hammers n | owls n | jellies spin | slam n | lob n | scream n secs | dive | fade | leap | arms n | beam.
   slam breaks the ice open in n places around the player. lob throws n boulders. scream is a ring of n with a wind behind it. dive, fade and leap move the boss:
   under the ice and up at the player, out of sight and back elsewhere, and across to the other side. arms raises n arms once in each phase, and the boss can't be
   hurt while one stands; a boss that uses them has arms: true.
   A boss moves to the next phase as its health drops through equal bands.
   beam charges, then fires one column straight down from the boss's `eye` (an offset from its centre). It follows the boss as it sways,
   so it sweeps. Its timing, width and damage are BEAM in mission.js.
   riddle n speed is a ring of n in which every other shot is a mirage, and which half is real changes each time. beetles n sends a swarm.
   spikes n throws n spikes from the boss's `tail` (an offset from its centre). They land ahead of the player, ride the ground down for one bar of the song, and burst as they
   reach the player's row, each into a ring of shot. spikes n 1 makes every other one a mirage: it casts no shadow and bursts into nothing. Their numbers are SPIKE in mission.js.
   wisp calls a Wisp, and never more than two at once.
   gaze w is a column of light down from the boss's `eye` to where the ship was when it looked, w pixels to each side (30 if left out). It lands one line of the song later,
   and a ship still in it is stone for a moment: it can't move or fire. glare sends a band of light across the fight: see the note on Chapter Three's missions.
   curtain is a row of fire right across the screen with one gap in it, a little to one side of the ship. falcons n sends n Falcons, and falcons n 1 makes every other one false.
   split trades the boss's place with its copies and makes good any that were shot away; how many copies it keeps in each phase is the boss's `copies`.
   A boss with a `turn` does not change phase in a moment. It stops, can't be hurt, and the song cuts to a quiet stretch (the phase's entry in the mission's `sync.stages`); the new
   phase starts as that stretch ends. turn 'ashes' burns it down to a heap of ash and raises it again, and `rise` then gives each phase its own armor bar, as a life of its own.
   turn 'split' sends it out of sight and brings it back among copies. `swing` is the phase from which every shadow on the screen swings from side to side.
   beat can be a list, one for each phase.
   A boss with a `beat` belongs to a mission scripted to its song. It acts only as a line of the song arrives, that many sixteenths apart (8 is half a bar),
   so each step of a phase is one line long: a wait is a rest, and no step needs a wait after it. */
const REST = ['wait', 0.1]; // for a boss on the beat: one line of the song with nothing in it
const BOSSES = {
  /* Tidewater is scripted to its song, so the Chief acts on its beats: each step below is one beat, and a wait is a beat's rest. At first it attacks every third beat.
     Its second phase is a figure three bars long. Both keep the pace the Chief had before it was put on the beat: about 34 seconds for a new pilot's ship. */
  goblinChief: { name: 'GOBLIN CHIEF', hp: 240, hw: 24, hh: 12, cr: 2500, y: 0.24, sway: 0.26, beat: 4,
    guns: [[-21, 12], [21, 12], [-10, 14], [10, 14]],
    phases: [
      [['fan', 3, 0.5], ['wait', 0.1], ['wait', 0.1], ['twin'], ['wait', 0.1], ['wait', 0.1]],
      [['fan', 5, 0.8], ['wait', 0.1], ['twin'], ['twin'], ['wait', 0.1], ['wait', 0.1], ['fan', 5, 0.8], ['wait', 0.1], ['twin'], ['wait', 0.1], ['goblins', 4], ['wait', 0.1]]] },
  /* The rest of Chapter One's bosses act on the beats of their own missions' songs in the same way: a step is one beat, and REST is a beat's rest.
     A stream, a spiral or a beam takes as many beats as it lasts, and the step after it waits for the first beat once it is over, so each is a little shorter than a whole
     number of beats. The length of each figure, in beats, is given beside it; each keeps the pace its phase had before the boss was put on the beat. */
  hillOgre: { name: 'HILL OGRE', hp: 380, hw: 27, hh: 16, cr: 3500, y: 0.26, sway: 0.3, beat: 4,
    guns: [[-17, 18], [17, 18]],
    phases: [
      [['stream', 1.4, 0.14], REST, REST, ['ring', 10], REST, REST], // 9
      [['spiral', 2.2, 0.08], REST, ['fan', 5, 0.9], REST, REST, ['dartwings', 3], REST, REST]] }, // 13
  /* its beam warms up for two beats, so the beam itself starts on a beat */
  cyclops: { name: 'CYCLOPS', hp: 340, hw: 28, hh: 14, cr: 3500, y: 0.26, sway: 0.3, beat: 4,
    guns: [[-26, 8], [26, 8], [-12, 17], [12, 17]], eye: [0, 0],
    phases: [
      [['ring', 10], REST, REST, ['beam'], REST, ['twin'], REST, REST], // 13
      [['spiral', 2.2, 0.075], REST, ['beam'], REST, ['fan', 5, 0.9], REST, ['goblins', 4], REST, REST, REST]] }, // 20, five bars
  lizardKing: { name: 'LIZARD KING', hp: 560, hw: 30, hh: 16, cr: 5000, y: 0.25, sway: 0.22, beat: 4,
    guns: [[-29, 14], [29, 14], [-14, 18], [14, 18]],
    phases: [
      [['twin', 130], REST, ['twin', 130], REST, REST, ['fan', 5, 1], REST, REST], // 8, two bars
      [['ring', 14], REST, ['ring', 14], REST, REST, ['stream', 1.5, 0.11], REST, REST, REST], // 12, three bars
      [['spiral', 2.7, 0.07], REST, ['twin', 150], ['fan', 7, 1.3], REST, REST, ['goblins', 5], REST, REST, REST]] }, // 16, four bars
  fallenAngel: { name: 'FALLEN ANGEL', hp: 440, hw: 20, hh: 18, cr: 4000, y: 0.27, sway: 0.34, beat: 4,
    guns: [[-22, 2], [22, 2]],
    phases: [
      [['ring', 12], REST, REST, ['fan', 3, 0.4, 130], REST], // 5
      [['spiral', 2.35, 0.06], REST, ['ring', 16], REST, ['dartwings', 4], REST, REST]] }, // 12, three bars
  darkPrince: { name: 'DARK PRINCE', hp: 900, hw: 32, hh: 18, cr: 8000, y: 0.27, sway: 0.24, beat: 4,
    guns: [[-26, 14], [26, 14], [-12, 20], [12, 20]],
    phases: [
      [['fan', 5, 0.9], REST, ['twin', 130], REST, ['ring', 12], REST, REST], // 7
      [['spiral', 2.5, 0.07], REST, ['stream', 1.5, 0.1], REST, ['goblins', 5], REST], // 12, three bars
      [['ring', 16], REST, ['ring', 16], ['fan', 7, 1.4], REST, ['spiral', 3, 0.055], ['dartwings', 5], REST, REST]] }, // 14
  /* Chapter Two's five are on the beat of their songs too, at the pace they always kept. A beat is 0.4 s in all five songs. What is new to them:
     the holes of a slam and the boulders of a lob open one to a beat, the first on the third beat after the throw. A fade takes four beats. A leap is two beats in the air,
     comes down on the beat, and is free on the next. Raising arms takes three beats, and that step is one beat's rest once they are up. A dive is as long as the chase
     makes it, and the boss carries on from the first beat after it is home.
     The number after each phase is how many beats its figure takes to come round, not counting a dive. */
  heavyWalrus: { name: 'HEAVY WALRUS', hp: 280, hw: 29, hh: 18, cr: 7000, y: 0.24, sway: 0.2, beat: 4,
    guns: [[-26, 14], [26, 14], [-6, 22], [6, 22]],
    phases: [
      [['fan', 3, 0.6], REST, REST, ['slam', 2], REST, REST, REST, REST, ['twin', 120], REST, REST, REST], // 12, three bars
      [['slam', 4], REST, REST, REST, REST, REST, ['twin', 120], REST, REST, ['hammers', 2], REST, REST, REST, REST, REST, ['ring', 12], REST, REST]] }, // 18
  greatWhite: { name: 'GREAT WHITE', hp: 420, hw: 14, hh: 25, cr: 7500, y: 0.25, sway: 0.3, beat: 4,
    guns: [[-9, 22], [9, 22]],
    phases: [
      [['fan', 5, 0.9], REST, REST, ['twin', 140], REST, ['twin', 140], REST, ['dive'], REST, REST], // 10 and a dive
      [['dive'], REST, REST, ['hammers', 2], REST, REST, REST, ['stream', 1.5, 0.12], REST, REST, ['dive'], REST, ['fan', 7, 1.2], REST, REST, REST]] }, // 17 and two dives
  banshee: { name: 'BANSHEE', hp: 620, hw: 14, hh: 19, cr: 8000, y: 0.27, sway: 0.08, beat: 4,
    guns: [[-21, -6], [21, -6]],
    phases: [
      [['scream', 14, 2], REST, ['fan', 3, 0.5, 120], REST, REST, ['fade'], ['fan', 5, 0.8, 120], REST, ['fan', 5, 0.8, 120], REST, REST, ['fade']], // 18
      [['fade'], ['scream', 16, 2.2], REST, ['scream', 16, 1.6], REST, ['spiral', 2.2, 0.065], REST, ['fade'], ['fan', 7, 1.2, 120], REST, ['dartwings', 5], REST, REST]] }, // 24, six bars
  yeti: { name: 'YETI', hp: 850, hw: 28, hh: 20, cr: 8500, y: 0.25, sway: 0.07, beat: 4,
    guns: [[-25, 14], [25, 14]],
    phases: [
      [['lob', 3], REST, REST, REST, REST, ['fan', 5, 1], REST, REST, ['leap'], REST, REST, REST, REST, ['ring', 12], REST, REST], // 18
      [['lob', 5], REST, REST, REST, REST, REST, ['leap'], REST, REST, REST, ['leap'], REST, REST, REST, ['owls', 3], REST, REST, ['stream', 1.5, 0.12], REST, REST, REST]] }, // 28, seven bars
  kraken: { name: 'THE KRAKEN', hp: 1000, hw: 32, hh: 18, cr: 14000, y: 0.25, sway: 0.07, arms: true, beat: 4,
    guns: [[-28, 16], [28, 16], [-10, 22], [10, 22]],
    phases: [
      [['arms', 2], ['fan', 5, 0.9], REST, ['ring', 16], REST, ['stream', 1.1, 0.13], REST, ['twin', 130], REST, REST], // 12, three bars
      [['arms', 3], ['spiral', 2.2, 0.075], REST, ['slam', 3], REST, REST, REST, ['fan', 7, 1.2], REST, ['ring', 18], REST, ['dartwings', 4], REST], // 18
      [['arms', 4], ['ring', 16], REST, ['ring', 16], REST, REST, ['hammers', 2], REST, REST, ['spiral', 2.6, 0.06], REST, ['slam', 4], REST, REST, REST, ['stream', 1.5, 0.1], REST, ['fan', 7, 1.3], REST]] }, // 28, seven bars
  stoneSphinx: { name: 'STONE SPHINX', hp: 360, hw: 31, hh: 20, cr: 9000, y: 0.25, sway: 0, beat: 8,
    guns: [[-16, 22], [16, 22], [-5, 16], [5, 16]],
    phases: [
      [['fan', 5, 0.9], ['riddle', 14], ['twin', 125], ['riddle', 14], ['wait', 0.1]],
      [['riddle', 18], ['stream', 1.2, 0.12], ['fan', 7, 1.2], ['beetles', 8], ['riddle', 18, 88], ['twin', 135]]] },
  /* It prowls from side to side and acts on the half bars. A spike it throws on one line bursts on the line two after it, one bar later. */
  manticore: { name: 'MANTICORE', hp: 500, hw: 31, hh: 19, cr: 9500, y: 0.25, sway: 0.16, beat: 8, tail: [0, -21],
    guns: [[-11, 22], [11, 22], [-3, 14], [3, 14]],
    phases: [
      [['spikes', 3], ['fan', 5, 0.9], ['twin', 125], ['wait', 0.1], ['spikes', 4], ['ring', 12], ['fan', 5, 0.9], ['wait', 0.1]],
      [['wisp'], ['spikes', 5, 1], ['fan', 7, 1.2], ['stream', 1.2, 0.12], ['spikes', 4], ['twin', 135], ['ring', 14], ['beetles', 8], ['spikes', 6, 1], ['fan', 7, 1.2], ['twin', 135], ['wait', 0.1]]] },
  /* She sways a little and acts on the half bars of her song, which are slower than the others': about a second apart. Her gaze lands as her next attack leaves, so a ship that is
     stone takes it. In her second phase a glare crosses the fight, and inside it the false half of a riddle can't be told from the real half. */
  medusa: { name: 'MEDUSA', hp: 900, hw: 30, hh: 21, cr: 10000, y: 0.26, sway: 0.1, beat: 8, eye: [0, -6],
    guns: [[-27, -8], [27, -8], [-25, 6], [25, 6]],
    phases: [
      [['gaze'], ['fan', 5, 0.9], ['riddle', 14], ['wait', 0.1], ['gaze'], ['twin', 120], ['ring', 12], ['beetles', 8]],
      [['glare'], ['riddle', 18], ['gaze', 40], ['fan', 7, 1.2], ['twin', 130], ['gaze', 40], ['riddle', 18, 88], ['stream', 1, 0.12], ['dartwings', 4], ['wait', 0.1]]] },
  /* It is fought twice. Its first life is slow and heavy, and acts on the half bars. When that is spent it burns down to ash and the song falls quiet with it. It rises where
     the lead comes back, and its second life acts on every beat. */
  phoenix: { name: 'PHOENIX', hp: 920, hw: 34, hh: 20, cr: 10500, y: 0.25, sway: 0.16, beat: [8, 4], turn: 'ashes', rise: true,
    guns: [[-30, 2], [30, 2], [-14, 10], [14, 10]],
    phases: [
      [['fan', 5, 0.9], ['curtain'], ['twin', 125], ['falcons', 2], ['ring', 12], ['curtain'], ['fan', 5, 1], ['wait', 0.1]],
      [['curtain'], ['wait', 0.1], ['fan', 7, 1.2], ['twin', 140], ['wait', 0.1], ['ring', 14], ['falcons', 3, 1], ['wait', 0.1], ['curtain'], ['fan', 5, 0.9], ['stream', 0.8, 0.12], ['wait', 0.1]]] },
  /* Three phases, each to its own stretch of the song, with a quiet turn between them. Alone, he vanishes and comes back somewhere else. Then he splits: every wizard looks solid
     and fires, but only the real one casts a shadow, and only his shots are real. A copy comes apart at one hit. In the last phase the Core moves, and every shadow swings. */
  glassWizard: { name: 'THE GLASS WIZARD', hp: 1500, hw: 22, hh: 21, cr: 15000, y: 0.27, sway: 0.06, beat: 8, turn: 'split', copies: [0, 2, 3], swing: 2,
    guns: [[-21, 1], [21, 1], [-7, 20], [7, 20]],
    phases: [
      [['fan', 5, 0.9], ['riddle', 14], ['fade'], ['twin', 125], ['riddle', 16], ['wisp'], ['fan', 7, 1.2], ['fade'], ['ring', 12], ['beetles', 8]],
      [['fan', 5, 0.9], ['ring', 12], ['twin', 130], ['split'], ['riddle', 16], ['fan', 7, 1.2], ['stream', 1, 0.12], ['split'], ['ring', 14], ['falcons', 2]],
      [['riddle', 18], ['fan', 7, 1.2], ['twin', 140], ['split'], ['spiral', 1.6, 0.08], ['ring', 16], ['fan', 7, 1.3], ['split'], ['stream', 1.2, 0.1], ['falcons', 3, 1]]] },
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
  { id: 'hammerhead', name: 'HAMMERHEAD', cls: 'UNDER THE ICE', gun: 'NONE. IT RAMS',
    note: 'BREAKS OUT LEVEL WITH YOU, THEN CHARGES STRAIGHT ACROSS. WHEN THE ICE CRACKS AT ONE SIDE, CLIMB OR DROP.' },
  { id: 'jellyfish', name: 'JELLYFISH', cls: 'LIVE WIRE', gun: 'THE SPARK BETWEEN A PAIR',
    note: 'DRIFTS DOWN IN PAIRS WITH A SPARK STRUNG BETWEEN THEM. KILL EITHER ONE AND THE SPARK GOES OUT.' },
  { id: 'snowOwl', name: 'SNOW OWL', cls: 'QUIET HUNTER', gun: 'AIMED FAN OF 5 FEATHERS',
    note: 'GLIDES IN, HANGS FOR A MOMENT, DROPS ONE WIDE FAN AND IS GONE. SHOOT IT WHILE IT IS STILL DECIDING.' },
  { id: 'heavyWalrus' }, { id: 'greatWhite' }, { id: 'banshee' }, { id: 'yeti' }, { id: 'kraken' },
  { id: 'beetle', name: 'DUNG BEETLE', cls: 'SWARM', gun: 'NONE. THEY RAM',
    note: 'TINY, FAST AND NEVER ALONE. A CLOUD OF THEM WEAVES DOWN THE SCREEN. ONE HIT KILLS ONE, SO BRING SOMETHING WIDE.' },
  { id: 'stoneSphinx' },
  { id: 'wisp', name: 'WISP', cls: 'MIRAGE CASTER', gun: 'NONE. IT CASTS MIRAGES',
    note: 'HANGS AT THE BACK AND THROWS WHOLE WAVES THAT ARE NOT THERE. KILL IT AND EVERYTHING IT THREW GOES WITH IT.' },
  { id: 'manticore' }, { id: 'medusa' },
  { id: 'falcon', name: 'FALCON', cls: 'STRIKES FROM BEHIND', gun: 'NONE. IT RAMS',
    note: 'ITS SHADOW CROSSES THE GROUND FIRST, TOP TO BOTTOM. THEN IT COMES UP THE SAME LINE FROM BEHIND YOU. A FALSE ONE SENDS NO SHADOW AHEAD.' },
  { id: 'phoenix' }, { id: 'glassWizard' },
];
/* which enemy a mission wave or a boss call brings in */
const WAVE_FOE = { snake: 'goblin', vee: 'goblin', swoop: 'goblin', wall: 'goblin', goblins: 'goblin', dartwings: 'dartwing', squids: 'squid', pair: 'orc', strafe: 'orc', ogre: 'ogre', scorpions: 'scorpion', hammers: 'hammerhead', hatch: 'goblin', jellies: 'jellyfish', owls: 'snowOwl', beetles: 'beetle', wisp: 'wisp', falcons: 'falcon' };

/* Player gear by level. The flight code fires from these and the armory's stat table prints them, so retune here.
   d is damage per hit in enemy armor points, cool is seconds between volleys, speed is pixels per second.
   cannon x: where each bolt leaves the ship. seek pairs: missiles launch two at a time. scat spread: the fan's full angle in radians.
   flail d: damage of the first hit, and each jump after it does `fall` times the one before. hops: how many times it jumps on, jump: how far it can jump in pixels,
   reach: how far off the first target can be. It is the close-range weapon: it finds its own targets on any side, but only near the ship, and it fades as it spreads.
   lance w: the beam's half-width in pixels; it burns everything in line for dps. shield is in points, 10 to a unit. Nothing repairs it in flight but a cell.
   The cannon's first four levels are what a chapter is balanced around. Its fifth and sixth are there for credits left over late in a chapter.
   overcharge comes after those and has no last level. Every step adds to the cannon's damage, each one `keep` times the size of the step before, so the total creeps up on `cap`
   (1 is +100%, the cannon's damage doubled) and never reaches it. price is what the first step costs, and each later one costs `rise` times the one before.
   It is the one thing a pilot carries from chapter to chapter, and in each it sleeps until that chapter's cannon reaches its last level (`shared` and `after` in SHOP).
   magnet is how near a pickup must be before it flies to the ship, in pixels, by level; the first number is a ship without one.
   talon turn: how fast the repeater swings round to face its target, in radians a second, by level. It fires one bolt at a time, straight at whatever is nearest. */
const GEAR = {
  cannon: { speed: 330, lv: [{ x: [-3, 3], d: 1, cool: 0.125 }, { x: [-4, 0, 4], d: 1, cool: 0.125 }, { x: [-6, -2, 2, 6], d: 1, cool: 0.125 }, { x: [-6, -2, 2, 6], d: 1.5, cool: 0.1 },
    { x: [-6, -2, 2, 6], d: 1.62, cool: 0.1 }, { x: [-6, -2, 2, 6], d: 1.75, cool: 0.1 }] }, // the last two are the late ones: 8% more each, for a great deal more money
  overcharge: { cap: 1, keep: 0.95, price: 25000, rise: 1.15 },
  magnet: [40, 60, 85, 115],
  seek: { speed: 290, lv: [{ pairs: 1, d: 4, cool: 1.1 }, { pairs: 1, d: 5, cool: 0.75 }, { pairs: 2, d: 5, cool: 0.8 }] },
  scat: { speed: 260, lv: [{ n: 3, d: 1, cool: 0.3, spread: 0.44 }, { n: 5, d: 1, cool: 0.28, spread: 0.72 }, { n: 7, d: 1.5, cool: 0.26, spread: 1 }] },
  lance: { lv: [{ dps: 14, w: 2 }, { dps: 22, w: 3 }, { dps: 34, w: 4 }] },
  flail: { reach: 64, fall: 0.5, lv: [{ d: 4, cool: 0.9, hops: 2, jump: 48 }, { d: 6, cool: 0.8, hops: 3, jump: 56 }, { d: 9, cool: 0.7, hops: 4, jump: 64 }] },
  talon: { speed: 380, turn: [3.5, 5, 7], lv: [{ d: 0.5, cool: 0.1 }, { d: 0.75, cool: 0.085 }, { d: 1, cool: 0.07 }] },
  shield: { base: 100, per: 20 },
  nova: { d: 40 },
};
/* what overcharge level n adds to the cannon's damage, as a fraction, and what the step up from level n costs */
const overcharge = n => GEAR.overcharge.cap * (1 - Math.pow(GEAR.overcharge.keep, n));
const overchargePrice = n => Math.round(GEAR.overcharge.price * Math.pow(GEAR.overcharge.rise, n) / 500) * 500;

/* Armory, grouped by how the gear is used. `start` is the level a new pilot has; `prices[n]` buys the step from level start+n.
   `foot` is one small line under the item's stat table, 32 letters at most. An item with a `need` stays out of the armory until that mission is cleared.
   `after: [id, level]` keeps an item out until other gear reaches that level. An `endless` item has no last level and no price list: its prices come from GEAR.
   Every chapter starts a pilot with nothing but the `start` levels, and sells only three of the secondary weapons: the ones its entry in CHAPTERS lists as `sec`.
   A `shared` item is the one exception: its level belongs to the whole game, and any chapter's credits buy the next step. With an `after`, it still does nothing in a chapter,
   and stays out of that chapter's armory, until the chapter's own gear gets there. */
const SHOP_CATS = [
  { id: 'main', name: 'MAIN GUN', note: 'ALWAYS FIRING' },
  { id: 'sec', name: 'SECONDARY', note: 'ONE FIRES AT A TIME' },
  { id: 'ship', name: 'SHIP SYSTEMS', note: 'ALWAYS ON' },
  { id: 'use', name: 'SUPPLIES', note: 'USED UP IN FLIGHT' },
];
const SHOP = [
  { id: 'cannon', cat: 'main', name: 'PULSE CANNON', start: 1, max: 6, prices: [2500, 7000, 16000, 40000, 80000],
    desc: 'YOUR MAIN GUN. ALWAYS FIRING.', foot: 'DAMAGE 1 TAKES 1 ENEMY ARMOR' },
  { id: 'overcharge', cat: 'main', name: 'OVERCHARGE', start: 0, max: Infinity, endless: true, shared: true, after: ['cannon', 6],
    desc: 'PUSHES THE CANNON PAST ITS LIMIT. KEPT IN EVERY CHAPTER.', foot: 'NEVER QUITE REACHES THE CEILING' },
  { id: 'seek', cat: 'sec', name: 'SEEKERS', start: 0, max: 3, prices: [3000, 6000, 12000],
    desc: 'HOMING MISSILES THAT CHASE THE NEAREST TARGET.', foot: 'HOLDS FIRE WITH NO TARGET' },
  { id: 'scat', cat: 'sec', name: 'SCATTER', start: 0, max: 3, prices: [4000, 8000, 14000],
    desc: 'A WIDE FAN OF PELLETS. CLEARS SWARMS.', foot: 'PER SEC IF EVERY PELLET HITS' },
  { id: 'lance', cat: 'sec', name: 'LANCE', start: 0, max: 3, prices: [9000, 14000, 22000],
    desc: 'A CONSTANT BEAM THAT CUTS THROUGH EVERYTHING IN LINE.', foot: 'DAMAGE TO EACH TARGET IN LINE' },
  { id: 'flail', cat: 'sec', name: 'ARC FLAIL', start: 0, max: 3, prices: [5000, 12000, 20000],
    desc: 'FORGED FROM A CORE SHARD. HITS ONE, JUMPS TO MORE.', foot: 'PER SEC IF EVERY JUMP LANDS' },
  { id: 'talon', cat: 'sec', name: 'TALON REPEATER', start: 0, max: 3, prices: [5000, 13000, 21000],
    desc: 'FROM THE KRAKEN SHARD. AIMS ITSELF. NO MIRAGE FOOLS IT.', foot: 'ONE TARGET AT A TIME' },
  { id: 'plating', cat: 'ship', name: 'PLATING', start: 0, max: 4, prices: [2000, 4500, 9000, 16000],
    desc: 'A BIGGER SHIELD. EACH LEVEL ADDS TWO UNITS.', foot: 'A SHOT COSTS 1 UNIT, A RAM 2' },
  { id: 'magnet', cat: 'ship', name: 'CELL MAGNET', start: 0, max: 3, prices: [3000, 7000, 14000],
    desc: 'PULLS REPAIR CELLS AND CREDIT CHIPS IN FROM FARTHER AWAY.', foot: 'WORKS ON EVERY PICKUP' },
  { id: 'nova', cat: 'use', name: 'NOVA CHARGE', start: 1, max: 5, prices: [1500], consumable: true,
    desc: 'A BLAST THAT WIPES ENEMY FIRE AND HITS EVERYTHING ON SCREEN.', foot: 'B OR RIGHT CLICK IN FLIGHT', footTouch: 'TAP NOVA IN FLIGHT' },
];
const SEC_ORDER = ['seek', 'scat', 'lance', 'flail', 'talon'];
const SEC_NAME = { seek: 'SEEKERS', scat: 'SCATTER', lance: 'LANCE', flail: 'ARC FLAIL', talon: 'TALON REPEATER' };

/* Missions. The story behind each desc is in STORY.md; a desc fits 8 lines of 21 letters. script rows are [seconds, wave, args...], or [bar, wave, args...] in a mission
   scripted to its song (one with `sync`: see the note above CHAPTER_THREE):
   snake dir n | vee x | pair | ogre x | dartwings n | squids n | swoop dir n | wall gapX | scorpions n dir | strafe dir | hammers n dir | hatch x y n | jellies x gap spin | owls n dir | gust dir secs   (x and y values are 0..1 across and down the screen)
   hammers and hatch come up through the ice, or through open water. A mission's snow, 0 to 1, is how thickly it falls. ash is the same for flakes of ash, some still alight,
   and haze is heat haze: how many pixels the ground sways by, a row of tiles at a time.
   look is the mission's own detail + palette; ter is its terrain: noise seed, height thresholds, sentry density, scroll speed. */
const CHAPTER_ONE = [
  /* Scripted to its song, Tidewater, the way Chapter Three's missions are: its rows start with a bar of the song, and a bar is 2.2 s. The waves are the ones the mission always had,
     in the same order, moved onto the song. The warning shows at bar 30 (1:05), where the low end drops out, and the Chief settles on bar 34 (1:14), the heaviest part.
     Bars 34 to 68 go round while it lives. When it dies the song cuts to bar 69, its last bar, and the Chief's last blast lands where the song stops dead. */
  { id: 'm1', tag: '1', name: 'TIDEWATER', look: { d: '16bit', p: 'dusk' }, lv: 1, hp: 1, bonus: 1000, boss: 'goblinChief',
    music: 'tide', sync: { warn: 30, boss: 34, loop: [34, 69], out: 69 },
    desc: 'A BLACK DISC HAS TAKEN THE SUN, AND GOBLINS HAVE LANDED IN THE DARK. SWEEP THE COAST AND BREAK THEIR CHIEF.',
    ter: { seed: 5, th: [0.45, 0.52, 0.63], tur: 0.16, speed: 24 },
    script: [
      /* bars 0 to 3, the intro: two hits with a rest after each, and a snake in each rest. Bar 4 (0:09), the groove: a vee is on the screen as it starts. */
      [0.75, 'snake', -1], [2.75, 'snake', 1], [3.75, 'vee', 0.5], [5.75, 'pair'],
      /* bar 8 (0:18), the main riff, after half a bar of near silence: the swoops, then three vees a bar apart */
      [7.75, 'swoop', 1, 4], [9.25, 'swoop', -1, 4], [11.75, 'vee', 0.3], [12.75, 'vee', 0.7], [13.75, 'vee', 0.5],
      /* bar 16 (0:35), the lead, after another stop: the first ogre is on the screen as it lands */
      [15.5, 'ogre', 0.5], [16, 'jolt', 0.2], [18.5, 'snake', -1], [19.5, 'snake', 1], [21, 'pair'],
      /* the end of bar 22 is a stop: dartwings dive out of it. Bars 24 to 29 (0:52), the lead melody: the heaviest stretch of the run. */
      [22.9, 'dartwings', 3], [24.5, 'wall', 0.5], [26, 'ogre', 0.3], [27, 'ogre', 0.7], [29, 'dartwings', 4]
      /* bars 30 to 33: the low end drops out. An empty sky and the warning. */] },

  /* The other five are scripted to their songs in the same way, each with the waves it always had, in the same order.
     Greenbelt: a bar is 1.65 s. The warning shows at bar 44 (1:13), where the song breaks down, and the Hill Ogre settles on bar 48 (1:20), the heaviest part, eleven seconds
     sooner than it used to. Bars 48 to 83 go round while it lives. When it dies the song cuts to bar 87, and its last blast lands on the long last chord at bar 88. */
  { id: 'm2', tag: '2', name: 'GREENBELT', look: { d: '16bit', p: 'primary' }, need: 'm1', lv: 2, hp: 1.3, bonus: 1500, boss: 'hillOgre',
    music: 'green', sync: { warn: 44, boss: 48, loop: [48, 84], out: 87 },
    desc: 'THE FIELDS OF VEGA ARE DYING IN THE DARK. THE HORDE HAULS SUPPLIES INLAND THROUGH THEM. EXPECT SQUIDS AND SCORPIONS.',
    ter: { seed: 11, th: [0.36, 0.43, 0.6], tur: 0.22, speed: 26 },
    script: [
      /* bars 0 and 1, the riff alone: the first swoop. Bar 2 (0:04), where the drums come in: the second. Bar 4, the groove: squids are up as it starts. */
      [0.75, 'swoop', 1, 5], [2, 'swoop', -1, 5], [3.75, 'squids', 3],
      /* bar 6 is a hit and a stop: the orcs drift in through the stop, and the riff starts again at bar 8 (0:14). The second vee comes through the stop in bar 13. */
      [6.5, 'pair'], [8.5, 'dartwings', 4], [10, 'scorpions', 2, 1], [11.75, 'vee', 0.3], [13.25, 'vee', 0.7],
      /* bar 16 (0:27), the main riff, after one more stop: the first ogre is on the screen as it lands */
      [15.5, 'ogre', 0.5], [16, 'jolt', 0.2], [18, 'snake', -1, 6], [20.5, 'squids', 4], [23, 'strafe', 1],
      /* bars 24 to 27, gaps in the low end: a strafe and a wall. Bar 28 (0:47), a kick on every beat: the second wall is falling as it starts. */
      [24.5, 'strafe', -1], [26, 'wall', 0.3], [27.75, 'wall', 0.7],
      /* two ogres a bar apart lead into bar 32 (0:53), the steady stretch and the heaviest of the run */
      [30, 'ogre', 0.25], [31, 'ogre', 0.75], [33, 'scorpions', 3, -1], [35, 'dartwings', 5], [37, 'pair'], [39.5, 'snake', 1, 6], [41.75, 'squids', 3]
      /* bars 44 to 47: the breakdown. An empty sky and the warning. */] },

  /* Dead Signal: a bar is 1.7 s. The warning shows at bar 36 (1:01) and the Cyclops settles on bar 40 (1:08), the heaviest part, six seconds sooner than it used to.
     Bars 40 to 63 go round while it lives. When it dies the song cuts to the riff alone, and its last blast lands on the song's last hit, a sixteenth after bar 70. */
  { id: 's1', tag: 'S1', special: true, name: 'DEAD SIGNAL', look: { d: '1bit', p: 'mono' }, need: 'm2', lv: 2, hp: 1.4, bonus: 3000, boss: 'cyclops',
    music: 'signal', sync: { warn: 36, boss: 40, loop: [40, 64], out: 69.06 },
    desc: 'EVERY CHANNEL IS STATIC. SOMETHING OUT HERE IS JAMMING THEM TO HIDE WHAT IT GUARDS. FIND THE EYE AND PUT IT OUT.',
    ter: { seed: 31, th: [0.5, 0.56, 0.66], tur: 0.2, speed: 30 },
    script: [
      /* bars 0 to 3, the riff alone: a snake down each side. Bar 4 (0:07), where the drums come in: dartwings. */
      [0.75, 'snake', -1, 6], [2, 'snake', 1, 6], [3.75, 'dartwings', 4],
      /* bar 6 is one heavy hit and a stop: a wall is falling as it lands, and another comes out of the stop. Bar 8 (0:14), the main riff. */
      [5.75, 'wall', 0.2], [7.25, 'wall', 0.8], [9, 'squids', 4], [11, 'swoop', 1, 6], [12, 'swoop', -1, 6],
      /* bars 14 and 15, no low end: the orcs drift in. Bar 16 (0:27), the double kick and the biggest change in the song: dartwings dive out of the quiet as it hits. */
      [14, 'pair'], [15.75, 'dartwings', 5], [16, 'jolt', 0.2], [17.5, 'ogre', 0.5], [19, 'vee', 0.2], [19.5, 'vee', 0.8], [21.5, 'wall', 0.5],
      /* bar 24 (0:41), the lead */
      [23.75, 'strafe', 1], [24.75, 'strafe', -1], [26.5, 'squids', 5], [28.5, 'dartwings', 6],
      /* bars 32 to 35 (0:54), half time and sparse: two ogres arrive as it starts, and the last snakes run through it */
      [31, 'ogre', 0.3], [31.6, 'ogre', 0.7], [33.5, 'snake', -1, 7], [34.1, 'snake', 1, 7]
      /* bar 36: the full band comes back under the warning */] },

  /* Ashfall: a bar is 1.6 s, start to end. The warning shows at bar 52 (1:23), over the song's build, and the Lizard King settles on bar 56 (1:30), the heaviest part,
     seven seconds sooner than it used to. Bars 56 to 87 go round while it lives. When it dies the song cuts to bar 95, a hit and a silence, and its last blast lands
     on the last chord at bar 96. */
  { id: 'm3', tag: '3', name: 'ASHFALL', look: { d: '16bit', p: 'blackout' }, need: 'm2', lv: 3, hp: 1.8, bonus: 2500, boss: 'lizardKing',
    music: 'ashfall', sync: { warn: 52, boss: 56, loop: [56, 88], out: 95 },
    desc: 'A TETHER RUNS FROM THE GROUND TO THE BLACK DISC. THIS FOUNDRY FORGES ITS LINKS. SLAY THE LIZARD KING.',
    ter: { seed: 23, th: [0.3, 0.38, 0.58], tur: 0.28, speed: 26 },
    script: [
      /* the intro is hits and stops: dartwings dive on the first hit, at bar 2 (0:03), and the rest come in between the stops */
      [1.75, 'dartwings', 4], [3.25, 'strafe', 1], [4.5, 'scorpions', 3, 1], [6.25, 'squids', 4],
      /* bar 8 (0:13), the main riff: the first ogre is on the screen as it lands */
      [7.5, 'ogre', 0.3], [8, 'jolt', 0.2], [10.5, 'swoop', -1, 6], [11.75, 'swoop', 1, 6], [15.5, 'pair'], [16.5, 'dartwings', 5], [18.5, 'wall', 0.5],
      [19.5, 'ogre', 0.7], [22, 'scorpions', 3, -1],
      /* bars 24 to 27 (0:38), stops with a hit on each first beat: squids, then the strafes. Bar 28, a kick on every beat, and three vees in a row before the lead. */
      [24.25, 'squids', 5], [26.5, 'strafe', -1], [27.5, 'strafe', 1], [30, 'vee', 0.25], [30.6, 'vee', 0.5], [31.2, 'vee', 0.75],
      /* bar 32 (0:51), the lead: three ogres a bar apart, the heaviest stretch of the run */
      [34.5, 'ogre', 0.2], [35.5, 'ogre', 0.5], [36.5, 'ogre', 0.8], [39.75, 'dartwings', 6], [41.5, 'pair'], [43.25, 'wall', 0.3], [44.5, 'wall', 0.7],
      /* bar 47 (1:15) is a stop: squids come up through it, and the last snakes run under the heavy build that follows */
      [47, 'squids', 5], [49.75, 'snake', -1, 7], [50.4, 'snake', 1, 7]] },

  /* Deep Grid: a bar is 1.66 s. This is the one whose boss comes later than it used to, by five seconds: the song's half-time part starts at bar 46 (1:17), so the run's
     twenty waves are spread a tenth wider. The warning shows at bar 42 (1:10). Bars 46 to 73 go round while the Fallen Angel lives, which takes in the song's heaviest bars,
     70 to 73. When it dies the song cuts to its last stops and starts, and its last blast lands where the last chord comes in, at bar 77.62. */
  { id: 's2', tag: 'S2', special: true, name: 'DEEP GRID', look: { d: 'glow', p: 'neon' }, need: 'm3', lv: 3, hp: 1.8, bonus: 3500, boss: 'fallenAngel',
    music: 'grid', sync: { warn: 42, boss: 46, loop: [46, 74], out: 76.62 },
    desc: "THIS RELAY GRID POWERS THE TETHER'S ANCHOR. GO IN FAST AND CUT THE FEED. SENTRIES EVERYWHERE.",
    ter: { seed: 47, th: [0.42, 0.5, 0.6], tur: 0.4, speed: 60 },
    script: [
      /* the first ten bars are hits and stops, and something comes in on every other bar */
      [0.75, 'dartwings', 4], [2, 'swoop', 1, 6], [4, 'swoop', -1, 6], [6, 'scorpions', 3, 1], [8, 'squids', 4],
      /* bar 10 (0:17), the main riff: a wall is falling as it lands */
      [9.75, 'wall', 0.5], [10, 'jolt', 0.2], [12.5, 'dartwings', 6], [15, 'strafe', 1], [16.5, 'strafe', -1], [19.25, 'ogre', 0.5],
      /* the back half of bar 21 is a stop: two vees come out of it into the new part at bar 22 (0:37) */
      [21.75, 'vee', 0.3], [22.4, 'vee', 0.7], [25.5, 'scorpions', 3, -1], [27.25, 'squids', 5], [29.75, 'dartwings', 6],
      /* two walls before the break at bar 35 (0:59), and the orcs after it */
      [32.5, 'wall', 0.25], [33.9, 'wall', 0.75], [36.5, 'pair'], [38.5, 'swoop', 1, 7], [39.9, 'swoop', -1, 7]
      /* bars 42 and 43, gaps in the low end: the warning */] },

  /* Violet Crown: a slower song, 113 BPM, so a bar is 2.1 s. The warning shows at bar 44 (1:33), over hits with gaps between them, and the Dark Prince settles on bar 48 (1:42),
     the heaviest part, which is when he always came. Bars 48 to 73 go round while he lives. When he dies the song cuts to bar 73 and his last blast lands on its last hit,
     at bar 74. Three seconds of silence follow, and the song's last long chord then swells in under the debrief. */
  { id: 'm4', tag: '4', name: 'VIOLET CROWN', look: { d: '16bit', p: 'neon' }, need: 'm3', lv: 4, hp: 2.4, bonus: 5000, boss: 'darkPrince',
    music: 'crown', sync: { warn: 44, boss: 48, loop: [48, 74], out: 73 },
    desc: "THE TETHER IS ANCHORED HERE, UNDER THE DARK PRINCE'S CROWN. END HIS REIGN AND CUT IT.",
    ter: { seed: 71, th: [0.4, 0.48, 0.6], tur: 0.32, speed: 30 },
    script: [
      /* bars 0 and 1, the riff alone: a swoop from each side. Bar 4 (0:09), the groove: squids, then two ogres. */
      [0.75, 'swoop', 1, 7], [1.75, 'swoop', -1, 7], [3.75, 'squids', 5], [5.5, 'ogre', 0.3], [6.25, 'ogre', 0.7],
      /* bar 8 (0:18), the main riff: dartwings dive as it starts */
      [7.75, 'dartwings', 6], [9.75, 'strafe', 1], [10.5, 'strafe', -1], [12, 'scorpions', 4, 1], [13.5, 'wall', 0.5], [15, 'pair'],
      /* bar 16 (0:34), heavier: two vees across the bar line */
      [15.75, 'vee', 0.2], [16.25, 'vee', 0.8], [18, 'squids', 6], [20, 'dartwings', 7], [22, 'ogre', 0.5],
      /* bar 23 ends in a stop: the orcs drift in through it. Bar 24 (0:51), the lead. */
      [23, 'pair'], [24.5, 'wall', 0.3], [25.5, 'wall', 0.7], [27.5, 'snake', -1, 8], [28, 'snake', 1, 8], [30, 'scorpions', 4, -1],
      [31.5, 'strafe', 1], [32, 'strafe', -1], [33.75, 'ogre', 0.2], [34.25, 'ogre', 0.5], [34.75, 'ogre', 0.8],
      /* bars 36 to 38 (1:17), a drum roll with no low end: dartwings dive out of it. Bar 40 (1:25), heavy and half time: squids are up as it drops, and three vees end the run. */
      [38, 'dartwings', 8], [39.75, 'squids', 6], [40, 'jolt', 0.2], [41.5, 'vee', 0.3], [42, 'vee', 0.5], [42.5, 'vee', 0.7]] },
];

/* Chapter Two flies over the Frozen Sea.
   Every chapter is a fresh start: the pilot arrives with a bare ship. So a chapter's first mission goes back to slow shots (lv), thin armor (hp), light waves and a boss
   that the first cannon can bring down in about twenty seconds, and the chapter climbs from there as the ship is built up again. Each chapter starts a little above
   where the one before it started, and its own tricks make it harder than the numbers say.

   All five are scripted to their songs, as Chapter One's are: the waves each mission always had, in the same order, moved onto the bars of its song. In each song the boss
   comes on the heavy part that follows the breakdown, and the warning shows over the breakdown. A crack in the ice takes a second to open, which is 0.6 of a bar here,
   so a row at x.4 breaks the ice on the bar line after it. */
const CHAPTER_TWO = [
  /* Cold Boot: a bar is 1.66 s falling to 1.60 s. The warning shows at bar 64 (1:45), where everything but the melody stops, and the Heavy Walrus settles on bar 68 (1:51),
     as the low end comes back in half time, six seconds later than it used to. Bars 68 to 83 go round while it lives. When it dies the song cuts to bar 89, and its last blast
     lands on the long last chord at bar 90. */
  { id: 'c2m1', tag: '1', name: 'COLD BOOT', look: { d: '16bit', p: 'frost' }, lv: 2, hp: 1.1, bonus: 3000, boss: 'heavyWalrus',
    music: 'boot', sync: { warn: 64, boss: 68, loop: [68, 84], out: 89 },
    desc: 'THE SEA FROZE OVERNIGHT AND THINGS ARE MOVING UNDER IT. WHEN THE ICE CRACKS, MOVE. SLAY THE HEAVY WALRUS.',
    ter: { seed: 19, th: [0.34, 0.4, 0.66], tur: 0.26, speed: 26 },
    script: [
      /* bars 0 to 7, the intro: the riff alone, then the drums. The first hammerhead breaks through on bar 4, as the groove starts, and the second on bar 6. */
      [0.75, 'snake', -1, 5], [3.4, 'hammers', 1, -1], [5.4, 'hammers', 1, 1],
      /* bar 8 (0:13), the main riff: a vee is on the screen as it starts */
      [7.75, 'vee', 0.5], [10.4, 'hatch', 0.5, 0.35, 5], [13, 'pair'], [15.4, 'hammers', 2, 1], [18, 'dartwings', 3], [20.5, 'squids', 3],
      /* bar 24 (0:40): a nest hatches on the bar line. Bar 28 is fuller, and the ogre arrives with it. */
      [23.4, 'hatch', 0.3, 0.35, 5], [26, 'scorpions', 2, 1], [27.75, 'ogre', 0.5], [30.4, 'hammers', 2, -1], [33, 'dartwings', 4], [35, 'strafe', 1], [37.4, 'hatch', 0.7, 0.4, 6],
      /* bar 39 is a stop, and bar 40 (1:06) has the heaviest low end of the run: squids are already drifting down as it lands */
      [39.75, 'squids', 3], [40, 'jolt', 0.2], [41.4, 'hammers', 2, 1], [44, 'wall', 0.5], [46.5, 'pair'], [49.4, 'hatch', 0.5, 0.35, 6], [52.5, 'dartwings', 4],
      /* three hammerheads from bar 56, then two vees into the stops and starts of bars 60 and 61 */
      [55.4, 'hammers', 3, -1], [58.5, 'vee', 0.3], [59.75, 'vee', 0.7]
      /* bars 62 and 63 build, and bars 64 to 67 are the melody alone: an empty sky and the warning */] },

  /* Black Ice: a bar is 1.6 s all the way through. The warning shows at bar 60 (1:36) and the Great White settles on bar 64 (1:42), straight after a one-bar stop,
     where the last riff starts: within a second or two of where it always was. Bars 64 to 87 go round while it lives, and they take in the song's second breakdown.
     When it dies the song cuts to bar 89, and its last blast lands on the last hit at bar 90. */
  { id: 'c2m2', tag: '2', name: 'BLACK ICE', look: { d: '16bit', p: 'blackout' }, need: 'c2m1', lv: 2, hp: 1.4, bonus: 6000, boss: 'greatWhite',
    music: 'ice', sync: { warn: 60, boss: 64, loop: [64, 88], out: 89 },
    desc: 'NO LIGHT GETS DOWN HERE. JELLYFISH STRING LIVE WIRES ACROSS THE CHANNEL. A FIN IS FOLLOWING YOU.',
    ter: { seed: 52, th: [0.42, 0.48, 0.64], tur: 0.24, speed: 27 },
    script: [
      /* bars 0 to 7, the intro: one pair of jellyfish while the riff is alone, a snake as the band comes in at bar 4, and two more pairs into the main riff at bar 8 (0:13) */
      [0.75, 'jellies', 0.5, 100], [3.75, 'snake', 1, 6], [5.75, 'jellies', 0.3, 110], [7.75, 'jellies', 0.7, 110], [11.4, 'hammers', 2, -1], [13.5, 'squids', 4],
      /* bar 15 is a stop, and the lead starts at bar 16 (0:26): the first pair that turns comes out of the stop */
      [15.5, 'jellies', 0.5, 150, 0.5], [18.5, 'pair'], [20.4, 'hatch', 0.5, 0.4, 7], [23, 'jellies', 0.35, 120, 0.7], [24.25, 'dartwings', 5], [26.75, 'ogre', 0.5], [28.4, 'hammers', 3, 1],
      /* bar 31 is a stop and bar 32 (0:51) a heavy chug: two pairs side by side come out of the stop */
      [31.5, 'jellies', 0.25, 90], [32, 'jolt', 0.2], [32.25, 'jellies', 0.75, 90], [34.75, 'strafe', 1], [35.75, 'strafe', -1], [37.4, 'hatch', 0.3, 0.35, 6], [38.4, 'hatch', 0.7, 0.35, 6],
      [41.25, 'jellies', 0.5, 200, 0.4], [43.75, 'dartwings', 6], [45.5, 'ogre', 0.25], [46.5, 'ogre', 0.75], [49.25, 'jellies', 0.5, 130, -0.8],
      /* bars 52 to 54 (1:23) are a breakdown: four hammerheads break through as the band drops out, and squids drift down through the quiet */
      [51.4, 'hammers', 4, -1], [54.25, 'squids', 5], [56.25, 'jellies', 0.3, 100, 0.6], [57.25, 'jellies', 0.7, 100, -0.6]
      /* bars 60 to 62 chug and bar 63 is a stop: the warning, and the last jellyfish drifting off */] },

  /* White Noise: a bar is 1.66 s falling to 1.58 s. The warning shows at bar 60 (1:38), where the low end and the top both stop, and the Banshee settles on bar 64 (1:44),
     the heaviest part: fifteen seconds later than it used to, so the same waves have a fifth more room. Bars 64 to 77 go round while it lives. The song has no last chord.
     When the Banshee dies it cuts to bar 79, and the last blast lands on bar 80, the hit the band drops out on; the riff then plays out alone. */
  { id: 'c2s1', tag: 'S1', special: true, name: 'WHITE NOISE', look: { d: '1bit', p: 'frost' }, need: 'c2m2', lv: 3, hp: 1.9, bonus: 7000, boss: 'banshee', snow: 1,
    music: 'noise', sync: { warn: 60, boss: 64, loop: [64, 78], out: 79 },
    desc: 'A BLIZZARD THAT SCREAMS ON EVERY CHANNEL. FLY INTO THE WIND, FIND THE VOICE AND SHUT IT UP.',
    ter: { seed: 88, th: [0.36, 0.42, 0.66], tur: 0.2, speed: 32 },
    script: [
      /* bars 0 to 5 are the riff alone: the first gust and a snake. The second gust comes on bar 7 (0:12), one bar of heavy hits, and a wall is on the screen as the main riff starts at bar 8. */
      [0.75, 'vee', 0.5], [3, 'gust', 1, 2.4], [3.75, 'snake', -1, 6], [7, 'gust', -1, 2.4], [7.75, 'wall', 0.5], [12, 'dartwings', 5],
      /* a gust blows through the stop at bar 15 and into the heavy chug at bar 16 (0:27), with a wall either side of the bar line */
      [14, 'gust', 1, 3], [14.75, 'wall', 0.2], [16, 'wall', 0.8], [16, 'jolt', 0.2], [17.75, 'ogre', 0.5], [19.4, 'hatch', 0.5, 0.4, 7],
      /* a gust through the break at bar 23, and a pair on the screen as the lead starts at bar 24 (0:40) */
      [22, 'gust', -1, 2.6], [23.75, 'pair'], [26.5, 'jellies', 0.5, 130], [28, 'gust', 1, 2.6], [30.4, 'hammers', 2, 1], [33.5, 'ogre', 0.5],
      /* bars 36 and 37 (0:59) are a break: a gust and dartwings go through it. Bar 38 is the second chug. */
      [35, 'gust', -1, 3], [35.75, 'dartwings', 6], [37.75, 'strafe', 1], [39.5, 'swoop', 1, 6], [41, 'gust', 1, 3], [41.5, 'swoop', -1, 6], [44.75, 'squids', 5],
      /* a gust over the fill at bar 47, and walls either side of bar 48 (1:19), where the lead comes in */
      [46.75, 'gust', -1, 3], [47.75, 'wall', 0.35], [49, 'wall', 0.65], [50.5, 'pair'], [52.4, 'hammers', 3, -1], [55, 'gust', 1, 3], [55.75, 'snake', 1, 7], [56.5, 'snake', -1, 7]
      /* bars 60 to 63: the breakdown. An empty sky and the warning. */] },

  /* Icebreaker: a bar is 1.66 s falling to 1.63 s. The warning shows at bar 72 (2:00), where everything but the melody stops, and the Yeti settles on bar 76 (2:06), as the
     low end comes back as a steady chug: nineteen seconds later than it used to, so the same waves have a fifth more room. Bars 76 to 87 go round while it lives.
     When it dies the song cuts to a beat before bar 88, the band stops, and the Yeti's last blast lands on the last chord, at bar 88.75. */
  { id: 'c2m3', tag: '3', name: 'ICEBREAKER', look: { d: '16bit', p: 'frost' }, need: 'c2m2', lv: 4, hp: 2.4, bonus: 7500, boss: 'yeti', snow: 0.35,
    music: 'breaker', sync: { warn: 72, boss: 76, loop: [76, 88], out: 87.75 },
    desc: 'THE LAST SHELF BEFORE THE TETHER. OWLS WATCH IT FROM ABOVE AND A YETI THROWS WHAT IT BREAKS.',
    ter: { seed: 64, th: [0.26, 0.31, 0.6], tur: 0.26, speed: 28 },
    script: [
      /* bars 0 to 7, the intro: owls while the riff is alone, a snake as the drums come in at bar 4, hammerheads on bar 6. Owls are settling as the main riff starts at bar 8 (0:14). */
      [1, 'owls', 2, 1], [3.75, 'snake', -1, 7], [5.4, 'hammers', 2, 1], [7.75, 'owls', 3, -1], [11.4, 'hatch', 0.3, 0.35, 6], [12.4, 'hatch', 0.7, 0.35, 6],
      [16, 'jellies', 0.5, 140, 0.5], [18.25, 'scorpions', 4, 1], [20.5, 'owls', 3, 1],
      /* the low end stops for bar 23, and two ogres come down through the quiet. They are in place as the heavy chug hits at bar 24 (0:40). */
      [23.25, 'ogre', 0.3], [24, 'jolt', 0.2], [24.25, 'ogre', 0.7], [26.4, 'hammers', 3, -1], [29.75, 'dartwings', 6], [32, 'jellies', 0.3, 100], [32.75, 'jellies', 0.7, 100],
      [34.75, 'owls', 4, -1], [38.25, 'strafe', 1], [39.25, 'strafe', -1], [40.4, 'hatch', 0.5, 0.45, 8],
      /* bars 44 and 45 (1:14) are a break: three hammerheads break through as the low end drops out. The heavy stutter starts at bar 48 (1:20), with owls already overhead. */
      [43.4, 'hammers', 3, 1], [46.25, 'squids', 5], [47.75, 'owls', 4, 1], [51.25, 'ogre', 0.2], [52, 'ogre', 0.5], [52.75, 'ogre', 0.8],
      /* bar 56 (1:34): the lead, at full power, and the hardest stretch of the run */
      [56.25, 'jellies', 0.5, 180, 0.6], [58.4, 'hammers', 4, -1], [62, 'owls', 5, 1], [64.4, 'hatch', 0.25, 0.3, 7], [65.4, 'hatch', 0.75, 0.3, 7], [68.5, 'dartwings', 7]
      /* bars 72 to 75: the melody alone. An empty sky and the warning. */] },

  /* The Deep: a bar is 1.66 s falling to 1.62 s before the Kraken, and 1.56 s by the end. The song builds to a near stop and its heaviest chug lands on bar 32 (0:53): the Kraken
     settles there, eighteen seconds sooner than it used to, and the warning shows at bar 28 (0:46). So the run is short, with the same eighteen waves about a quarter closer
     together, and the fight has nearly two minutes of song, bars 32 to 103, before any of it comes round again. When the Kraken dies the song cuts to the middle of bar 107,
     where the riff is alone, and the last blast lands on the last hit of the song, half way through bar 108. */
  { id: 'c2m4', tag: '4', name: 'THE DEEP', look: { d: 'glow', p: 'frost' }, need: 'c2m3', lv: 4, hp: 2.8, bonus: 11000, boss: 'kraken',
    music: 'deep', sync: { warn: 28, boss: 32, loop: [32, 104], out: 107.5 },
    desc: 'THE TETHER GOES DOWN HERE. SOMETHING WITH MANY ARMS HAS HOLD OF IT. CUT THE ARMS FIRST.',
    ter: { seed: 33, th: [0.58, 0.63, 0.72], tur: 0.16, speed: 24 },
    script: [
      /* bars 0 to 7, the intro: jellyfish while the riff is alone, hammerheads through the ice on bar 4 as the groove starts. A nest hatches on bar 8 (0:14), with the main riff. */
      [0.5, 'jellies', 0.3, 110, 0.5], [1.5, 'jellies', 0.7, 110, -0.5], [3.4, 'hammers', 3, 1], [6, 'owls', 4, 1], [7.4, 'hatch', 0.5, 0.4, 8], [9.5, 'squids', 5],
      [11.4, 'hammers', 4, -1], [13.5, 'jellies', 0.5, 190, 0.5], [15, 'dartwings', 7],
      /* bar 16 (0:27), the lead: two ogres, then a nest on each of bars 20 and 21 */
      [16.5, 'ogre', 0.3], [17.25, 'ogre', 0.7], [19.4, 'hatch', 0.25, 0.35, 7], [20.4, 'hatch', 0.75, 0.35, 7], [21.75, 'pair'], [22.75, 'owls', 4, -1],
      /* bars 24 to 27 (0:40) are a break with gaps in the low end: four hammerheads break through as it starts, and the last jellyfish and squids drift down through it */
      [23.4, 'hammers', 4, 1], [25, 'jellies', 0.5, 160, 0.7], [26, 'squids', 5]
      /* bars 28 to 31 build to a near stop: the warning */] },
];

/* Chapter Three flies over the Glass Expanse. Half the sun is back, so real things cast shadows, and mirages don't.
   Each mission has a palette of its own, and every one of them keeps the ground light enough for a shadow to read. So the looks with no shadows, 1-bit and glow, are not used here.
   A row that starts 'mirage' is a wave that is not there, and 'mix' makes every other one of it false: ['mix', 'wall', 0.5]. 'dispel' takes apart every mirage on the screen.
   Also: beetles n dir | jolt strength (the ground shakes) | cache x n cell (n credit chips fall in a row, with a repair cell unless cell is 0).
   falcons n: n Falcons, the first on the ship's own line. A Falcon's shadow crosses the ground from top to bottom, then it comes up the same line from behind.
   A false Falcon has no shadow to send ahead: it is simply there, and can't hurt.
   glare dir bars: a band of light crosses the screen, taking that many bars of the song. Inside it nothing casts a shadow and everything is a dark shape against the light,
   so a mirage and the real thing look the same there, and so do their shots.
   wisp x secs: a Wisp at x, which stays secs seconds (ten if left out). It hangs at the back and throws whole waves that are not there, one as it arrives and one on every second
   bar line after that. Kill it, or let it leave, and everything it threw goes with it. What it throws is WISP in js/mission.js.

   A mission with `sync` is scripted to its song, which `music` names. Its script rows start with a BAR of the song, counted from 0 with four beats to the bar, in place of seconds:
   7.75 is one beat before bar 8. The song's beat map in js/audio.js turns bars into seconds, so the rows stay on the music even where the song changes tempo.
   sync, also in bars: warn is when the warning shows, boss is the bar the boss settles on, loop is the stretch of the song that repeats while the boss lives,
   and out is where the song cuts to when it dies. The boss's last blast lands one bar after that cut. Without sound the same script runs on the frame clock.
   stages is for a boss with a `turn`, one entry for each phase after the first: when the boss reaches that phase the song cuts to bar via[0] at its next bar line and plays to via[1],
   which is the quiet stretch the boss turns in, and from then on it repeats `loop`. If via[1] is not where that loop starts, the song cuts there too. */
const CHAPTER_THREE = [
  { id: 'c3m1', tag: '1', name: 'SAND AND SHADOW', look: { d: '16bit', p: 'glass' }, lv: 2, hp: 1.2, bonus: 4000, boss: 'stoneSphinx',
    music: 'sand', sync: { warn: 70, boss: 72, loop: [72, 88], out: 87 },
    desc: 'THE SUN IS COMING BACK, AND THE GLASS EXPANSE IS FULL OF THINGS THAT ARE NOT THERE. WHAT IS REAL CASTS A SHADOW.',
    ter: { seed: 77, th: [0.3, 0.36, 0.64], tur: 0.2, speed: 28 },
    script: [
      /* bars 0 to 7, the intro: nothing but the title card. Bar 8 (0:13): the groove starts, and so does the first wave. */
      [7.75, 'beetles', 10, 1], [10, 'snake', -1, 5], [12, 'beetles', 8, -1], [14, 'vee', 0.5],
      /* bar 16 (0:27), an accent: the first mirage, beside a real wave */
      [15.75, 'mirage', 'vee', 0.3], [15.75, 'vee', 0.7], [18, 'beetles', 10, 1], [20, 'pair'], [20, 'mirage', 'snake', 1, 6],
      /* bar 23 (0:38), the drum fill: a wall that is half false, taken apart on the downbeat of bar 24 */
      [23, 'mix', 'wall', 0.5], [24, 'dispel'],
      /* bars 24 to 37, the fuller stretch: real ones hidden among false ones */
      [24.75, 'mix', 'snake', -1, 8], [26, 'dartwings', 3], [27.75, 'mix', 'vee', 0.3], [28, 'mix', 'vee', 0.7], [30, 'squids', 2], [30, 'mirage', 'squids', 4],
      [32, 'beetles', 10, -1], [32.5, 'strafe', 1], [34, 'mix', 'wall', 0.3], [35.5, 'pair'], [36, 'mirage', 'swoop', 1, 6], [37, 'dartwings', 4],
      /* bars 38 and 39, the dip: nothing. Bar 40 (1:06), the big hit: two ogres are on the screen as it lands. */
      [39.5, 'ogre', 0.3], [39.5, 'ogre', 0.7], [40, 'jolt', 0.35],
      /* bars 40 to 47, the busiest drums: the swarms */
      [40.75, 'beetles', 12, 1], [42, 'swoop', -1, 5], [42.75, 'beetles', 10, -1], [44, 'mix', 'snake', 1, 8], [44.75, 'dartwings', 4], [46, 'beetles', 12, 1], [46.5, 'strafe', -1], [47, 'mix', 'vee', 0.5],
      /* bars 48 to 63 (1:19), where the bass comes up: the heavy ones */
      [47.6, 'ogre', 0.5], [48, 'jolt', 0.25], [49, 'scorpions', 2, 1], [50.5, 'squids', 3], [52, 'pair'], [52.75, 'beetles', 10, -1], [54, 'mix', 'wall', 0.7],
      [55.6, 'ogre', 0.3], [56, 'jolt', 0.25], [57.5, 'scorpions', 3, -1], [58.5, 'dartwings', 4],
      [60, 'mirage', 'ogre', 0.5], [60, 'strafe', 1], [61.5, 'beetles', 12, 1], [62.5, 'mix', 'snake', -1, 8],
      /* bar 64 (1:45), a held note: what is false goes. Bars 65 to 69, the breakdown: an empty sky, and something to pick up before the Sphinx. */
      [64, 'dispel'], [65, 'cache', 0.3, 4], [67, 'cache', 0.7, 4, 0]] },

  /* Scripted to its song, Heat Sink, which holds 145 BPM from start to end: a bar is 1.655 s. The song has a stop or a stutter between its sections, and the script turns on each one.
     The warning shows at bar 48 (1:19) and the Manticore settles on the hit at bar 50 (1:23), where the lead returns. Bars 50 to 65 go round while it lives. When it dies the song
     cuts to bar 65, which ends in a dead stop, and its last blast lands on the hit that follows, as the song's last section starts. */
  { id: 'c3m2', tag: '2', name: 'HEAT SINK', look: { d: '16bit', p: 'ember' }, haze: 1, need: 'c3m1', lv: 2, hp: 1.5, bonus: 7000, boss: 'manticore',
    music: 'heat', sync: { warn: 48, boss: 50, loop: [50, 66], out: 65 },
    desc: 'THE GLASS HOLDS THE HEAT AND THE AIR BENDS OVER IT. WISPS HANG AT THE BACK AND THROW WHOLE WAVES THAT ARE NOT THERE. KILL THE WISP.',
    ter: { seed: 41, th: [0.34, 0.4, 0.62], tur: 0.24, speed: 30 },
    script: [
      /* bars 0 to 6, the riff alone: nothing but the title card. Bar 7 (0:12), the band comes in, and so does the first Wisp, with nothing real beside it. */
      [6.75, 'wisp', 0.5],
      /* bars 10 to 23, the main riff: real waves under what the Wisps throw */
      [10, 'snake', -1, 5], [12, 'beetles', 10, 1], [13.75, 'wisp', 0.25], [14, 'vee', 0.7], [16, 'pair'], [18, 'beetles', 10, -1],
      [19.75, 'wisp', 0.75], [20, 'dartwings', 3], [22, 'squids', 2],
      /* bar 23.75 (0:39), a short stop: every mirage goes. A Wisp that is still up throws again. */
      [23.75, 'dispel'],
      /* bars 24 to 37 (0:40), the lead melody: Wisps in pairs, and real ones under them. The slow ones come early, so that the sky is clear of real things by bar 38. */
      [24, 'wisp', 0.3], [24, 'wisp', 0.7], [25.75, 'strafe', 1], [27, 'dartwings', 4], [28, 'beetles', 12, 1], [29.5, 'ogre', 0.5], [30.5, 'scorpions', 2, 1],
      [31.75, 'wisp', 0.5], [32, 'vee', 0.3], [33, 'pair'], [33.5, 'strafe', -1], [35, 'dartwings', 4], [35.75, 'wisp', 0.2, 9], [36.25, 'beetles', 10, -1],
      /* bars 38 to 41 (1:03), where the low end stutters: nothing real at all. A sky full of whole waves that are not there. */
      [37.75, 'mirage', 'wall', 0.5], [38.5, 'mirage', 'vee', 0.3], [38.5, 'mirage', 'vee', 0.7], [39.25, 'mirage', 'snake', 1, 8], [39.75, 'mirage', 'ogre', 0.5],
      [40.25, 'mirage', 'swoop', -1, 6], [40.75, 'mirage', 'wall', 0.3],
      /* bar 42 (1:10), the drop: it all comes apart, and two ogres are already on the screen behind it */
      [41.4, 'ogre', 0.3], [41.4, 'ogre', 0.7], [42, 'dispel'], [42, 'jolt', 0.4],
      /* bars 42 to 46, the heaviest stretch, with no lead: the swarms and the crawlers, under one more Wisp */
      [42.5, 'scorpions', 2, -1], [43, 'beetles', 12, 1], [43.5, 'wisp', 0.5, 5.5], [44.75, 'strafe', 1], [45.5, 'dartwings', 4], [46, 'jolt', 0.25], [46, 'beetles', 12, -1],
      /* bar 47: something to pick up, and the last of what is false goes, before the warning */
      [47, 'cache', 0.5, 4], [47.75, 'dispel']] },

  /* Scripted to its song, Lens Flare, which is slower than the others: a bar is 2.2 s. It has shadows, so it is not one of the looks that leave them out.
     The warning shows at bar 32 (1:10), where the low end drops out, and Medusa settles on bar 36 (1:18), the heaviest hit in the song. Bars 36 to 59 go round while she lives.
     When she dies the song cuts to bar 61, a run of accents, and her last blast lands on the song's last hit, with silence after it. */
  { id: 'c3s1', tag: 'S1', special: true, name: 'LENS FLARE', look: { d: '8bit', p: 'sunset' }, need: 'c3m2', lv: 3, hp: 1.9, bonus: 7500, boss: 'medusa',
    music: 'lens', sync: { warn: 32, boss: 36, loop: [36, 60], out: 61 },
    desc: 'A WHITE GLARE SWEEPS THE GLASS. INSIDE IT NOTHING CASTS A SHADOW, SO TRUST NOTHING THERE. SOMETHING IS LOOKING FOR YOU. WHEN SHE LOOKS, MOVE.',
    ter: { seed: 58, th: [0.4, 0.46, 0.66], tur: 0.18, speed: 30 },
    script: [
      /* bars 0 to 3, the intro: nothing but the title card. Bar 4 (0:08): the first waves, light ones, while the song is still thin. */
      [3.75, 'snake', -1, 5], [5.5, 'beetles', 8, 1], [6.5, 'vee', 0.5],
      /* bar 8 (0:17), the groove, after half a bar of near silence: the first glare crosses, taking two bars, and a wall that is half false comes down through it */
      [8, 'glare', 1, 2], [8.25, 'mix', 'wall', 0.5], [10, 'dartwings', 3], [10.5, 'pair'],
      [12, 'glare', -1, 2], [12.25, 'mix', 'vee', 0.3], [12.5, 'mix', 'vee', 0.7], [14, 'beetles', 10, -1], [14.5, 'strafe', 1],
      /* bar 16 (0:35), the lead: a Wisp, and the glare over what it throws */
      [15.75, 'wisp', 0.5, 9], [16.5, 'snake', 1, 6], [18, 'glare', 1, 2], [18.25, 'squids', 3], [19.5, 'mix', 'snake', -1, 8], [20.5, 'scorpions', 2, 1],
      [21.5, 'glare', -1, 2], [21.75, 'ogre', 0.5], [22, 'mirage', 'ogre', 0.25],
      /* bar 23.5 (0:51): the low end drops out, and on bar 24 it lands again: what is false goes */
      [24, 'dispel'], [24, 'jolt', 0.3],
      /* bars 24 to 31 (0:52), the riff again and fuller: glare both ways, and real ones among false ones all the way. The slow ones come early, so the sky is clear by bar 32. */
      [24.5, 'beetles', 12, 1], [25, 'mix', 'wall', 0.3], [26, 'glare', 1, 2], [26.25, 'dartwings', 4], [26.5, 'squids', 2], [26.5, 'mirage', 'squids', 4], [27, 'mix', 'vee', 0.5],
      [27.75, 'wisp', 0.25, 7], [28, 'strafe', -1], [28.5, 'glare', -1, 2], [28.75, 'mix', 'snake', 1, 8], [30.25, 'beetles', 10, -1], [30.75, 'dartwings', 4],
      /* bar 32 (1:10): the low end drops out for three bars. An empty sky, something to pick up, and the warning. */
      [31.6, 'cache', 0.5, 4], [32, 'dispel']] },

  /* Scripted to its song, From the Ashes: a bar is 1.65 s. The warning shows at bar 54 (1:29), which is one hit and a rest, and the Phoenix settles on bar 56 (1:32), where the
     slowest and heaviest part of the song starts. Bars 56 to 67 go round through its first life. When that is spent the song cuts back to the rest at bar 54, and the Phoenix rises
     two bars later, as the song cuts on to bar 68 (1:52), where the lead comes back, faster and brighter. Bars 68 to 83 go round through its second life. When it dies for good
     the song cuts to bar 83, and its last blast lands on bar 84 (2:18), where the outro starts. */
  { id: 'c3m3', tag: '3', name: 'FROM THE ASHES', look: { d: '16bit', p: 'ash' }, ash: 0.4, need: 'c3m2', lv: 4, hp: 2.2, bonus: 8500, boss: 'phoenix',
    music: 'ashes', sync: { warn: 54, boss: 56, loop: [56, 68], out: 83, stages: [null, { via: [54, 56], loop: [68, 84] }] },
    desc: 'WATCH THE GROUND. A FALCON SENDS ITS SHADOW AHEAD, THEN COMES UP BEHIND YOU ON THE SAME LINE. WHAT GUARDS THIS ROAD HAS BURNED BEFORE.',
    ter: { seed: 93, th: [0.28, 0.34, 0.64], tur: 0.18, speed: 32 },
    script: [
      /* bars 0 to 5, the intro, all stops and starts: nothing but the title card. Bar 6 (0:10) is one hit and then silence: the first Falcon's shadow crosses in it. */
      [6, 'falcons', 1],
      /* bar 8 (0:13), the groove: Falcons one and two at a time, among ordinary waves */
      [8, 'snake', -1, 6], [9.5, 'falcons', 1], [10.5, 'vee', 0.5], [12, 'beetles', 10, 1], [13, 'falcons', 2], [14, 'pair'], [15, 'dartwings', 4],
      /* bars 16 to 23 (0:27): the first false ones */
      [16, 'mirage', 'falcons', 2], [16.75, 'strafe', 1], [18, 'mix', 'falcons', 4], [19, 'squids', 3], [20, 'mix', 'wall', 0.5], [21, 'falcons', 3], [22, 'scorpions', 2, 1], [22.75, 'beetles', 12, -1],
      /* bars 24 to 31 (0:40): everything the chapter has, mixed */
      [24, 'wisp', 0.3], [24, 'ogre', 0.7], [25, 'falcons', 2], [26, 'mix', 'snake', 1, 8], [27, 'dartwings', 4], [27.75, 'wisp', 0.75, 6], [28.5, 'mix', 'falcons', 4], [29.25, 'strafe', -1],
      [30, 'beetles', 12, 1], [30.5, 'mix', 'vee', 0.5],
      /* bar 32 (0:53): the low end drops out for three bars. What is false goes, and a flight of shadows crosses the quiet. They strike as the low end comes back. */
      [32, 'dispel'], [33.25, 'falcons', 3],
      /* bars 36 to 39 (1:00), the groove again */
      [36, 'pair'], [36.5, 'beetles', 12, -1], [37.5, 'mix', 'falcons', 4], [38.5, 'dartwings', 5],
      /* bars 40 to 51 (1:06), the long push: heavy ones under Wisps, and Falcons real and false through all of it */
      [40, 'ogre', 0.3], [40, 'jolt', 0.3], [41, 'wisp', 0.7], [41.5, 'falcons', 3], [42.5, 'scorpions', 2, -1], [43.5, 'mix', 'wall', 0.3], [45, 'mix', 'falcons', 4],
      [45.75, 'ogre', 0.7], [46.5, 'strafe', 1], [47, 'beetles', 12, 1], [47.75, 'wisp', 0.25, 6], [49, 'falcons', 2], [49.75, 'dartwings', 5],
      [50.5, 'mix', 'snake', -1, 8], [51, 'mix', 'falcons', 4],
      /* bars 52 and 53: something to pick up, and what is false goes, before the warning */
      [52.25, 'cache', 0.5, 4], [53.75, 'dispel']] },

  /* Scripted to its song, Prism Break: a bar is 2.2 s. The run is short. The warning shows half way through bar 9 and the Glass Wizard settles on bar 12 (0:27), where the lead starts.
     The song then follows the fight. Bars 12 to 35 go round while he is alone. When he turns, it cuts to the breakdown at bar 36 (1:19), and he comes back among his copies
     on bar 38 (1:24), the heaviest part; bars 38 to 57 go round. When he turns again it cuts to bar 58 (2:06), one hit and a stop, in which the Core moves, and the last phase
     starts on bar 60 (2:10); bars 60 to 69 go round. When he dies the song cuts to bar 69, and his last blast lands on bar 70 (2:32), a hit that rings on with nothing over it. */
  { id: 'c3m4', tag: '4', name: 'PRISM BREAK', look: { d: '16bit', p: 'prism' }, need: 'c3m3', lv: 4, hp: 2.9, bonus: 12000, boss: 'glassWizard',
    music: 'prism', sync: { warn: 9.5, boss: 12, loop: [12, 36], out: 69, stages: [null, { via: [36, 38], loop: [38, 58] }, { via: [58, 60], loop: [60, 70] }] },
    desc: 'THE TETHER RISES OUT OF THE GLASS AHEAD. THE WIZARD WHO HOLDS IT IS NEVER IN ONE PLACE. ONLY ONE OF HIM CASTS A SHADOW.',
    ter: { seed: 27, th: [0.46, 0.52, 0.7], tur: 0.2, speed: 26 },
    script: [
      /* bars 0 and 1 are one hit each and silence. Then a short run at everything the chapter has. */
      [1.75, 'mix', 'wall', 0.5], [2.75, 'beetles', 12, 1], [3.25, 'falcons', 2], [4, 'wisp', 0.5, 7], [4, 'pair'], [5, 'mix', 'falcons', 4], [5.5, 'dartwings', 4],
      [6.25, 'mix', 'vee', 0.3], [6.5, 'mix', 'vee', 0.7], [7, 'beetles', 10, -1], [8, 'falcons', 2],
      /* bar 9: something to pick up before a long fight, and what is false goes */
      [8.75, 'cache', 0.5, 5], [9.5, 'dispel']] },
];

/* Chapters, in order. How to add one is in README.md.
   name is 16 letters at most, to fit the title card. ending is one entry per paragraph, shown when the chapter's last mission is first cleared; a chapter still being built has none.
   opening is the story screen before the chapter, and can be left out: pages of two lines, 50 letters a line at most. sun is how far the core covers
   the sun as the first page starts and as it ends, 0 for clear and 1 for covered. ship sends the Raptor up on the last page.
   land and guardian are for the chapter map: where the chapter is fought, and the Shard Guardian at the end of it.
   sec is the chapter's armory of secondary weapons, three of them: the one that is new with the chapter, and two from before that suit what the chapter does. */
const CHAPTERS = [
  { name: 'STATIC DAWN', land: 'FIELDS OF VEGA', guardian: 'THE DARK PRINCE', missions: CHAPTER_ONE, sec: ['seek', 'scat', 'lance'],
    opening: { sun: [0, 1], ship: true, pages: [
      ['DAWN OVER THE FIELDS OF VEGA.', 'SOMETHING IS MOVING IN FRONT OF THE SUN.'],
      ['IT STOPS THERE. EVERY CHANNEL TURNS TO STATIC.', 'THE FLEET RAN ON SUNLIGHT. IT WILL NOT FLY TODAY.'],
      ['YOUR RAPTOR IS OLD. IT BURNS FUEL.', 'IT STARTS ON THE THIRD TRY.'],
    ] },
    ending: ['THE DARK PRINCE FALLS AND THE TETHER SNAPS. A SLIVER OF SUN COMES BACK.', "HIS LAST WORDS: YOU DON'T KNOW WHAT YOU'VE CUT."] },
  /* the Arc Flail is new: what comes up through the ice comes up close. Seekers and the Lance stay; the Scatter sits this one out. */
  { name: 'COLD MORNING', land: 'THE FROZEN SEA', guardian: 'THE KRAKEN', missions: CHAPTER_TWO, sec: ['flail', 'seek', 'lance'],
    opening: { sun: [1, 0.82], pages: [
      ['A SLIVER OF SUN IS BACK. IT IS NOT WARM YET.', 'THE SEA FROZE WHILE IT WAS GONE.'],
      ['THE NEXT TETHER RUNS DOWN THROUGH THE ICE.', 'SOMETHING IS HOLDING THE OTHER END.'],
    ] },
    ending: ['THE KRAKEN HAS NO LAST WORDS. IT JUST LETS GO.', 'THE TETHER SLIDES UP OUT OF THE SEA. THERE IS ENOUGH SUN NOW TO SEE YOUR OWN SHADOW.'] },
  /* The Talon Repeater is new, and the one weapon a mirage can't fool. The Scatter is back for the beetle swarms. Seekers are the trap: they chase mirages. */
  { name: 'NEON DESERT', land: 'THE GLASS EXPANSE', guardian: 'THE GLASS WIZARD', missions: CHAPTER_THREE, sec: ['talon', 'scat', 'seek'],
    opening: { sun: [0.82, 0.5], pages: [
      ['THE SUN IS COMING BACK. THE DESERT REMEMBERS HEAT.', 'ITS SAND MELTED TO GLASS LONG AGO.'],
      ['ANOTHER TETHER RISES FROM THE GLASS EXPANSE.', 'NOT EVERYTHING OUT THERE IS REAL.'],
      ['THERE IS SUN ENOUGH FOR SHADOWS NOW.', 'TRUST WHAT CASTS ONE.'],
    ] },
    ending: ['THE GLASS WIZARD BREAKS AND THE TETHER FALLS. HALF THE SUN IS BACK.', 'BUT IN THE FIGHT THE SHADOWS MOVED. NOTHING WAS PULLING THE CORE. IT MOVED BY ITSELF.'] },
];
const NUMBERS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN'];
/* Every mission in play order. ch is its chapter's place in CHAPTERS.
   Chapters open in pairs. Finishing Chapter One opens Two and Three, finishing either of those opens Four and Five, and finishing either of those opens Six and Seven.
   So the first mission of a chapter needs the last mission of any one chapter in the pair before it: its `need` is a list, and one of them cleared is enough.
   The numbers are still the order to play them in, since each chapter starts a little harder than the one before. */
const lastOf = c => c.missions[c.missions.length - 1];
const opensAfter = i => { const t = Math.ceil(i / 2); return (t === 1 ? [0] : [2 * t - 3, 2 * t - 2]).filter(k => CHAPTERS[k]); };
CHAPTERS.forEach((c, i) => { for (const m of c.missions) m.ch = i; if (i) c.missions[0].need = opensAfter(i).map(k => lastOf(CHAPTERS[k]).id); });
const MISSIONS = CHAPTERS.flatMap(c => c.missions);

/* Every Shard Guardian leaves a Core Shard behind when it falls: it drops from the Guardian and flies to the ship. There are six Guardians, and the Core opens only to a pilot
   who holds all six shards, whatever else has opened it. A shard is held once its chapter's last mission is cleared, so nothing extra is saved. The Guardian of a chapter still being built leaves none.
   The chapter that is the Core itself is marked `core: true` in CHAPTERS, and stays shut until `of` shards are held. name is what the game calls one. */
const SHARD = { name: 'CORE SHARD', of: 6 };
CHAPTERS.forEach(c => { if (c.ending && !c.core) lastOf(c).shard = true; });
