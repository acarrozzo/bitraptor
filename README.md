# Bit Raptor: Shadow Core

An original retro vertical scrolling shooter that runs in the browser. Plain HTML, canvas and JavaScript: no build step and no dependencies.

## What's here

| Path | What it is |
|---|---|
| `index.html`, `js/` | The game. Two chapters, with eleven missions and a boss for each. Around them are a hangar shop, enemy intel files and a look switcher. |
| `STORY.md` | The story, the seven chapters with their lands and Shard Guardians, and the rules for writing it. |
| `sound-lab/` | A page for auditioning every sound effect over your own music, in a produced metal set and several older synth voices, and tuning pitch, length, volume and shot-to-shot variation. |
| `style-options/` | The visual style mixer: five detail styles crossed with six palettes, on a live scene. |

The game sits at the top of the repo so that a static host serves it at the site's home address, with the two tools at `/sound-lab/` and `/style-options/`.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8791
```

## Controls

| Key | Action |
|---|---|
| Mouse or arrow keys | Fly |
| X | Swap secondary weapon |
| B or right click | Fire a nova charge |
| Esc | Pause |
| F | Toggle autofire |
| M | Toggle sound |
| Left and right, in Setup or the pause menu | Change the master, music or effects volume |
| `[` and `]` | Change palette |
| `-` and `=` | Change detail style |
| 0 | Back to the mission's own look |

A new game opens with a short story scene. Enter moves it on and Esc skips it. To replay it without starting over, run `BR.intro()` in the browser console, or `BR.intro(1)` for Chapter Two's once it has one.

Master, music and effects each have their own volume, in Setup and in the pause menu. Music and effects start at 8 of 10, the balance the game was mixed at, so either one can go up as well as down.

Progress is saved in the browser's local storage.

To test without playing through, add `?test` to the address. Every mission is open, every chapter starts with 60,000 credits to spend in place of none, and it keeps its own save, so a real game is not touched.

### On a phone or tablet

A touch device gets an edge-to-edge screen and a deck of buttons: under the screen when the device is upright, either side of it when turned sideways. Sideways gives the bigger picture.

| Touch | Action |
|---|---|
| Drag anywhere, on the screen or off it | Fly. The ship moves with the finger from wherever it lands, so the finger never has to cover it. |
| NOVA, SWAP, PAUSE | The same as B, X and Esc |
| Arrows, OK, BACK | Work the menus |
| Tap a menu row | Picks it. A second tap, or OK, acts on it. The LAUNCH and BUY buttons act at once. |

Setup has a FULL SCREEN row in browsers that allow it. To try the touch layout with a mouse, add `?touch` to the address.

## Intel

The hangar's INTEL tab keeps a file on each enemy type and each of the warlords who lead them, chapter by chapter. A file opens the first time you slay one, whether or not you finish the mission, and the report at the end of a sortie says how many new files it opened.

A file shows the enemy's name, armor, bounty, drop chances, weapon and behavior, the missions it appears in, and how many you have slain. A warlord's file lists its attacks phase by phase. An unopened file says where that enemy was first reported.

The numbers are read from the game data, so they follow any retuning. The names, weapon lines and behavior notes are written in the `INTEL` list in `js/data.js`. To open every file while testing, run `BR.intel()` in the browser console.

## Enemy art

Every enemy except the Sentry has two drawings: a ship and a creature. By default the special missions (S1 and S2) use the creatures and the numbered missions use the ships. Setup's ENEMY ART row can fix one set for every mission instead: AUTO is the default, then SHIPS or CREATURES. The choice is saved with the other options, and the 0 key puts it back to AUTO along with the palette and detail style.

On AUTO, an intel file shows the enemy as it looks in the mission where it first appears, so the Cyclops and the Fallen Angel are creatures there and the rest are ships.

Only the drawing changes. Armor, attacks, hit areas and scoring are the same either way, and both sets use the same palette colours, so every look works with both. The creature sprites are `CREATURES` in `js/looks.js`; a drawing left out of it falls back to the ship.

## Armory

The hangar's ARMORY tab groups gear by how it is used: the main gun, which always fires; the secondary weapons, of which one fires at a time; ship systems, which are always on; and supplies, which are used up in flight.

Each item shows a table of its numbers at the level you own and at the next one, with an arrow against every number the upgrade changes: bolts, damage, volleys per second, damage per second, speed and so on. Damage is in enemy armor points, the same unit the intel files use. The table and the flight code both read the `GEAR` table in `js/data.js`, so retuning a weapon there changes both.

### A fresh start every chapter

A pilot comes to each chapter with no credits and no upgrades, and builds the ship up again over its missions. Each chapter then keeps its own credits and gear: go back to an earlier chapter and its ship is as you left it. Finishing a chapter opens more chapters and gives nothing else.

The overcharge is the one exception. Its level belongs to the whole game, so it is the same in every chapter and any chapter's credits buy the next step. It still leaves a new chapter a fresh start: in each chapter it stays out of the armory and adds nothing until that chapter's cannon reaches level 6. See "Late in a chapter" below.

In the save, the chapter the hangar shows has its credits and gear as plain keys, and the other chapters' are in `kits`. `swapKit` in `js/main.js` is the only place they change over. A save from before this rule keeps its cleared missions and intel, and starts every chapter fresh. The overcharge level is a plain key that no kit holds; a save from when each chapter had its own gets the highest of them.

Each chapter sells three secondary weapons: the one that is new with it, and two earlier ones that suit what the chapter does. They are the `sec` list in the chapter's entry in `CHAPTERS`.

| Chapter | Its three |
|---|---|
| 1 Static Dawn | Seekers, Scatter, Lance |
| 2 Cold Morning | Arc Flail (new), Seekers, Lance |
| 3 Neon Desert | Talon Repeater (new), Scatter, Seekers |

Because every chapter starts from a bare ship, its first mission is tuned for one: slow shots, thin armor, and a boss the first cannon can bring down in about twenty seconds. The chapter climbs from there.

### The chapter map

Once a second chapter is open, the row above the mission list opens the chapter map, and so does the button on a chapter-complete screen. It shows all seven chapters as boxes in four columns: One, then each pair it leads to, with the Core last. A line joins each pair to the pair it opens and lights once it has. A chapter that isn't open shows `???` in place of its name, and the screen wears the look of whichever chapter is picked.

The panel under the map gives the picked chapter's land, its Shard Guardian, its credits and how many of its missions are cleared. Entering a chapter for the first time plays its opening, then goes to its hangar. The land and the Guardian's name are the `land` and `guardian` keys of the chapter's entry in `CHAPTERS`.

### Late in a chapter

The main gun keeps growing after the four levels a chapter is balanced around, to give late credits somewhere to go:

- **Levels 5 and 6.** Each is 8% more damage, for 40,000 and then 80,000 credits. They are in the cannon's lists in `GEAR` and `SHOP` like any other level.
- **Overcharge.** It appears once the cannon is at level 6 and has no last level. The first step adds 5% to the cannon's damage for 25,000 credits. Every step after adds a little less than the one before (95% of it) and costs 15% more, so the total creeps up on a ceiling (+100%, double damage) and never reaches it: ten steps come to about +40% for about 500,000 credits, and twenty to about +64% for about 2.6 million. The four numbers are `GEAR.overcharge` in `js/data.js`. It is carried from chapter to chapter: once bought, the same level waits in every chapter, and switches on there the moment that chapter's cannon reaches level 6 (the armory says `OVERCHARGE ONLINE`). That is `shared` and `after` on its entry in `SHOP`.

The Cell Magnet widens the distance at which pickups fly to the ship; its ranges are `GEAR.magnet`.

Nothing repairs the shield in flight except a repair cell, which gives back three units.

## Pickups

A credit chip is always gold, a repair cell is always green and a Core Shard is always violet, in every palette and detail style. The colours are `PICKUP` in `js/looks.js`.

### Core Shards

Each of the six Shard Guardians leaves a Core Shard when it falls. It drops from the Guardian at its last blast, hangs for a moment, then flies to the ship from wherever it is, so it can't be missed. The chapter-complete screen counts it, and from the first one on the hangar shows all six as diamonds beside the credits.

A shard is held once its chapter's last mission is cleared, so the save holds nothing extra. The Core's chapter, marked `core: true` in `CHAPTERS`, stays shut until all six are held, whatever else has opened it. `SHARD` in `js/data.js` sets the name and the number. The lord of a chapter with no `ending` yet leaves none.

## Where to change things

All of it lives in `js/`.

| File | Holds |
|---|---|
| `data.js` | Chapters, missions and their wave timings, story text, enemy stats, boss attack patterns, intel names and notes, weapon numbers, shop prices. |
| `looks.js` | Palettes, detail styles and every sprite, including the creature versions of the enemies. Sprites are drawn in code, so there are no image files. |
| `synth.js` | Every sound effect, which take of each the game plays, and the mix. The sound lab loads it too. |
| `audio.js` | The music slots, each song's beat map, and playing sounds on the beat. |
| `mission.js` | The flight sim: terrain, weapons, enemies, bosses, pickups, HUD. |
| `title.js` | The title card (the wordmark, the Shadow Core behind it and the subhead) and the eclipse in the opening. Both are drawn in code and follow every palette and detail style. |
| `main.js` | Menus, save data, input and the frame loop. |
| `core.js` | Shared math, color helpers and the pixel fonts. |

## Adding a chapter

The game is a list of chapters, `CHAPTERS` in `js/data.js`. Each has its name, its missions, the story screen before it and the text after it. Add an entry and the rest follows: finishing a chapter leads to the next one's opening, the hangar gains a row for switching between chapters, the title card shows the chapter you are in, and mission numbers in the intel files become 1-3 or 2-S1.

1. **Missions.** Write them in a list beside `CHAPTER_ONE`, with ids no other chapter uses. Give every mission but the first a `need`. The first one's is set for it: chapters open in pairs, so finishing Chapter One opens Two and Three, finishing either of those opens Four and Five, and finishing either of those opens Six and Seven.
2. **Enemies.** Each new one needs numbers in `FOE` (or `BOSSES`), a file in `INTEL`, a drawing in `SPR` in `js/looks.js` with its material in `SPRMAT`, and, in `js/mission.js`, how it arrives (`wave`), moves (`update`) and shoots (`foeFire`). List its wave in `WAVE_FOE` so the intel files know where it appears. Files for a chapter's enemies stay out of the list until that chapter opens.
3. **Weapons.** A secondary weapon needs numbers in `GEAR`, an item in `SHOP`, a place in `SEC_ORDER` and `SEC_NAME`, its firing in `fireSecondary` in `js/mission.js`, and its table in `STATS` and `DPS` in `js/main.js`. Then name it in the `sec` list of each chapter that sells it: a chapter sells three.
4. **Chapter Two's tricks, to reuse.** In a mission's script, `hammers` and `hatch` bring enemies up through a crack, `jellies` strings a spark between two of them, and `gust` blows the ship sideways. A mission's `snow` sets how thickly it falls. Bosses can also `slam`, `lob`, `dive`, `fade`, `leap`, `scream` or raise `arms`. The list is above `BOSSES` in `js/data.js`. Anything new that comes out of the ground can use the same warning through `crack` in `js/mission.js`.
5. **Chapter Three's tricks, to reuse.** A script row that starts `mirage` is a wave that is not there, and `mix` makes every other one of it false; `dispel` takes every mirage on the screen apart. A mirage shimmers, casts no shadow and can't hurt the ship, and neither can what it fires. `beetles` sends a swarm, `jolt` shakes the ground and `cache` drops credit chips and a repair cell. A boss can fire a `riddle`, a ring that is half mirage. `wisp` puts a Wisp at the back, which throws whole waves that are not there until it is killed or leaves; what it throws is `WISP` in `js/mission.js`. A boss can throw `spikes` from its `tail`, which stick in the ground ahead of the ship and burst a bar later, and can call a `wisp`. In `FOE`, `flat` keeps an enemy's armor the same in every mission and `ram` sets what it costs to fly into. `falcons` sends Falcons: each one's shadow crosses the ground first, then it comes up the same line from behind, and a false one sends no shadow. `glare` sends a band of light across the screen, in which nothing casts a shadow and everything is a dark shape, real or not. A boss can `gaze` from its `eye`, which turns a ship caught in the column to stone for a moment; drop a `curtain` of fire with one gap in it; and `split`, trading places with copies of itself that cast no shadow. A boss with a `turn` stops between phases while the song plays a quiet stretch, and `rise` shows each of its phases as a life of its own. Their numbers are `GLARE`, `GAZE`, `FALCON`, `CURTAIN` and `TURN` in `js/mission.js`.
6. **Look.** A new palette in `PALETTES` in `js/looks.js` works with every detail style. A mission names its look, and each mission should have one of its own: Chapter Three's five use GLASS, EMBER, SUNSET, ASH and PRISM. A mission can also set `snow` or `ash`, how thickly either falls from 0 to 1, and `haze`, how many pixels the ground sways by in the heat. A chapter that turns on shadows, as Chapter Three does, can't use the 1-bit or glow styles, which draw none.
7. **Music.** A chapter can name its own slot of the `MUSIC` table with a `music` key. Boss fights keep the boss track, unless the mission is scripted to its song.

Chapters One, Two and Three are complete. A chapter without an `ending` counts as still being built: clearing its last mission goes back to the hangar, and its Guardian leaves no Core Shard. Mark the Core's own chapter `core: true`: it has no shard to give, and opens only when every other chapter's is held.

The armory and intel lists scroll once they outgrow the panel. The mouse wheel works on them too.

## Music

The game has slots for title, hangar, mission, special and boss tracks. NESCORE, made with Suno, fills all of them for now except the hangar, which is silent. It is `music/nescore.mp3`. When two slots share a song it plays on without restarting, so it runs straight from a mission into its boss.

Every mission of Chapters One, Two and Three now names a song of its own, sixteen in all, so the mission, special and boss slots are only what a new mission plays until it has one.

To add a track, put an MP3 in `music/` and name it in the `MUSIC` table at the top of `js/audio.js`. An empty slot stays silent. A mission can also name its own track with a `music` key in `data.js`.

Songs are fetched as they are needed, so adding more does not slow the page's first load:

- Only the title's song is fetched when the page opens.
- A mission's song is fetched once the mission has stayed picked in the hangar for a third of a second, or at launch if it was never picked.
- A mission scripted to its song stands still until the song starts, so the two always begin together. If that takes more than 0.4 s the screen says `LOADING SONG`, with a percentage while the file is arriving. After 20 seconds (`WAIT` in `js/mission.js`), or at once if the file can't be had, the mission flies without its song's clock.
- An unpacked song takes about 55 MB of memory, so only two are kept: the title's song and the one last started. A song that was let go is fetched again when it is next wanted, which the browser answers from its own cache.

### A mission scripted to its song

Sand and Shadow, the first mission of Chapter Three, is built around its song, Rocky Flats (`music/rocky-flats.mp3`, the `sand` slot). Its waves arrive on the song's bars, the boss settles on the song's biggest hit and attacks on its half bars, and the song ends with the fight.

Heat Sink, the second mission, is built the same way around its own song (`music/heat-sink.mp3`, the `heat` slot). That song holds 145 BPM from start to end and has a stop or a stutter between its sections, so the script turns on each one: the Manticore settles where the lead returns, and its last blast lands on the hit that starts the song's last section.

The other three missions of the chapter are built the same way, each around its own song:

| Mission | Song | Boss settles | What the song does to the fight |
|---|---|---|---|
| Lens Flare | `music/lens-flare.mp3`, the `lens` slot | Bar 36 (1:18), the heaviest hit | Medusa's last blast lands on the song's last hit, with silence after it |
| From the Ashes | `music/from-the-ashes.mp3`, the `ashes` slot | Bar 56 (1:32), the slow heavy part | The Phoenix falls to ash in the song's rest and rises where the lead comes back, at bar 68 |
| Prism Break | `music/prism-break.mp3`, the `prism` slot | Bar 12 (0:27), where the lead starts | Each of the Glass Wizard's three phases has its own stretch of the song, with the breakdown and the stop between them |

Lens Flare and Prism Break run at about 108 BPM, not 145, so their bars are 2.2 s long. In both, the first beat the sound lab finds is not the first beat of a bar, so `beat0` in their entries was moved by one beat to put the bar lines where the chords change. Check this for any new song before scripting to it: if the song's sections start a beat away from the map's bar lines, move `beat0` by that beat.

Chapter One's six missions have been moved onto their own songs the same way. Each keeps the waves it always had, in the same order, placed on the song's bars, and each boss settles on the heaviest part of its song.

| Mission | Song | Boss settles | It used to settle at | Its last blast lands on |
|---|---|---|---|---|
| Tidewater | `music/tidewater.mp3`, the `tide` slot | Bar 34 (1:14) | 1:24 | Bar 70, where the song stops dead |
| Greenbelt | `music/greenbelt.mp3`, the `green` slot | Bar 48 (1:20) | 1:31 | Bar 88, a long last chord |
| Dead Signal | `music/dead-signal.mp3`, the `signal` slot | Bar 40 (1:08) | 1:14 | The song's last hit, a sixteenth after bar 70 |
| Ashfall | `music/ashfall.mp3`, the `ashfall` slot | Bar 56 (1:30) | 1:36 | Bar 96, the last chord, after a bar of silence |
| Deep Grid | `music/deep-grid.mp3`, the `grid` slot | Bar 46 (1:17) | 1:12 | Bar 77.62, where the last chord comes in early |
| Violet Crown | `music/violet-crown.mp3`, the `crown` slot | Bar 48 (1:42) | 1:41 | Bar 74, the last hit. Three seconds of silence follow, and the song's closing chord swells in under the debrief |

Deep Grid is the only one whose boss comes later than it did, so its waves are spread a tenth wider. In the others the run is a little shorter. All six songs are in E minor. The sound lab heard Greenbelt in B, the fifth of its key; its bass sits on E, so its entry says E.

The six bosses act on the beat. Each step of a phase is one beat, `REST` is a beat with nothing in it, and a stream, a spiral or a beam takes the beats it lasts. Each phase is a figure a set number of beats long, chosen to match how long the phase's cycle took before:

| Boss | Beats in each phase's figure |
|---|---|
| Goblin Chief | 6, 12 |
| Hill Ogre | 9, 13 |
| Cyclops | 13, 20 |
| Lizard King | 8, 12, 16 |
| Fallen Angel | 5, 12 |
| Dark Prince | 7, 12, 14 |

The Cyclops's beam warms up for two beats when the boss is on the beat, so the beam itself starts on a beat.

To move an existing mission onto a song:

1. Measure the song in the sound lab, then check where its chords change. If they change a beat away from the map's bar lines, move `beat0` by that beat.
2. Find the bar its boss section starts on, and write the mission's rows as bars. Keep the waves and their order, and let the song's stops fall between groups of them.
3. Look at the loudness around the song's last hit in small steps. Where a song ends on a riff with no drums, or on a silence, the beat map only coasts, and the hit can fall off the bar line. `out` can be a fraction of a bar to put the last blast on it, as in Dead Signal and Deep Grid.
4. To put the boss on the beat, give it a `beat` and write each wait as a `REST`. Keep a stream or a spiral a little shorter than a whole number of beats, so the step after it starts on the next beat at any frame rate.
5. Compare the mission before and after with a scripted pilot: games won, shield lost in the run and in the fight, and how long the fight lasts.

The pilot's numbers move a lot by themselves. Violet Crown's waves each moved by less than a second, and its averages still shifted by half a shield unit and seven wins in 84. So fly at least 84 flights for each setup (four pilots, seven small shifts of where each one looks, three reaction speeds), and read a difference under one shield unit or under about eight wins in 84 as no change. To tell what the boss's new timing did from what the waves did, also fly the new waves against the old boss.

Chapter Two's five missions are on their own songs too, with the same waves in the same order. All five songs are in F sharp minor, and all but Black Ice speed up as they go, by up to ten beats a minute. In each one the warning shows over the song's breakdown and the boss settles on the heavy part that follows it.

| Mission | Song | Boss settles | It used to settle at | Its last blast lands on |
|---|---|---|---|---|
| Cold Boot | `music/cold-boot.mp3`, the `boot` slot | Bar 68 (1:51), as the low end comes back in half time | 1:45 | Bar 90, a long last chord |
| Black Ice | `music/black-ice.mp3`, the `ice` slot | Bar 64 (1:42), the last riff, straight after a one-bar stop | 1:44 | Bar 90, the last hit |
| White Noise | `music/white-noise.mp3`, the `noise` slot | Bar 64 (1:44), the heaviest part | 1:29 | Bar 80, the hit the band drops out on. The song has no last chord: the riff plays out alone after it |
| Icebreaker | `music/icebreaker.mp3`, the `breaker` slot | Bar 76 (2:06), a steady chug | 1:47 | Bar 88.75, where the last chord comes in a beat early |
| The Deep | `music/the-deep.mp3`, the `deep` slot | Bar 32 (0:53), the song's big drop | 1:11 | Half way through bar 108, the last hit of the song |

- **White Noise and Icebreaker** have their bosses fifteen and nineteen seconds later than before, so their waves are spread a fifth wider.
- **The Deep** has the Kraken eighteen seconds sooner, on the drop, so its eighteen waves sit about a quarter closer together. The fight then has nearly two minutes of song, bars 32 to 103, before any of it repeats.
- **Icebreaker** opens on a one-beat pickup, so its `beat0` was moved by a beat, as in Prism Break and Tidewater.
- **A crack in the ice** takes a second to open, which is 0.6 of a bar in these songs. A `hammers` or `hatch` row at `x.4` breaks the ice on the bar line after it.

The five bosses act on the beat, as Chapter One's do:

| Boss | Beats in each phase's figure |
|---|---|
| Heavy Walrus | 12, 18 |
| Great White | 10 and a dive, 17 and two dives |
| Banshee | 18, 24 |
| Yeti | 18, 28 |
| The Kraken | 12, 18, 28 |

Their own moves keep time as well, through `lineLen` and `onLine` in `js/mission.js`:

- **Slam and lob:** the holes of a slam and the boulders of a lob open one to a beat, the first on the third beat after the throw.
- **Fade:** four beats from going to being back.
- **Leap:** two beats in the air, down on the beat, and free on the next, so three beats in a figure.
- **Arms:** three beats to raise, and that step is one beat's rest once they are up.
- **Dive:** as long as the chase makes it. The boss carries on from the first beat after it is home, so a figure with a dive in it has no fixed length.

A scripted pilot for this chapter has to fly up and down as well as across, and read what the ice does: a crack about to open, the lane a hammerhead will charge along, the spark between two jellyfish, and the row an arm is about to strike. Flown 84 times a setup, before and after, it found no change in any of the five missions. A longer run does meet more ground guns (Icebreaker's went from 64 to 71), but thinning them to match made no difference the pilot could measure, so `tur` was left alone.

A mission becomes one of these with two keys in `js/data.js`: `music`, naming the slot, and `sync`. Its script rows then start with a bar of the song in place of seconds, counted from 0 with four beats to the bar, so `7.75` is one beat before bar 8. `sync` holds four moments, also in bars: `warn`, when the warning shows; `boss`, the bar the boss settles on; `loop`, the stretch that repeats for as long as the boss lives; and `out`, where the song cuts to when the boss dies. Its last blast lands one bar after that cut. Give the boss a `beat` in `BOSSES` and each step of its attack waits for a line of the song, that many sixteenths apart. `beat` can be a list, one for each phase: the Phoenix acts on the half bars in its first life and on every beat in its second.

A boss with a `turn` can also move the song along as the fight goes. `sync.stages` has one entry for each phase after the first, `{ via: [a, b], loop: [c, d] }`. When the boss reaches that phase it stops and can't be hurt, the song cuts to bar `a` at its next bar line and plays to bar `b`, and the new phase starts there, with bars `c` to `d` repeating from then on. If `b` is not `c`, the song cuts once more, from `b` to `c`. The song's own clock decides when the phase starts, so it lands on the bar even if the game drops frames.

The song needs an entry in `SONGS` in `js/audio.js` with `through: true`, which makes it play once from start to end. Its beat map turns bars into seconds, so rows stay on the music even where the song changes tempo, as Rocky Flats does. The mission then runs on the song's clock:

- The song starts again from the top whenever the mission starts, and pauses with the game. The mission waits for it: nothing moves until the song does.
- The boss's arrival, the turns between its phases and its last blast are all timed by the song's own clock, so they land on their bars even when the game drops frames.
- With no sound, or if the song fails to load, the same script runs on the frame clock.
- To find a song's bars, measure it in the sound lab for its entry, then count: bar `n` starts at sixteenth `16 * n`, and `Synth.lineTime(SONGS[...], 16 * n)` in the browser console gives its time.

## Sound effects

Effects are built in code, so there are no sound files. `js/synth.js` holds them all, and the game and the sound lab both load it, so what you hear in the lab is what the game plays.

To change one, pick it in `sound-lab/`, then put its name in `PICKS` at the top of `js/synth.js`. The recipes are in `METAL` below that, with their levels in `TRIM` and how far each one ducks the music in `DUCK`. Slider settings have to be worked into the recipe by hand. The lab's older house voices and your own samples can be auditioned there, but the game can't play them yet.

The game renders each sound once, at the first click, and plays it back as a recording, which keeps a busy fight cheap on a phone.

### On the beat

Sounds in flight wait for the next sixteenth note of the song, at most a tenth of a second. The boss alarm waits for a full beat. `SNAP` in `js/audio.js` sets which.

No riff plays when a boss falls. The mission's song is still playing then, and a riff on top of it clashed, so `clear` is set to `OFF` in `PICKS`, as the cannon's `shot` is. Its two takes are still in the sound lab.

The cannon keeps its own rate, set in `GEAR` in `js/data.js`, so a song's tempo never changes how strong it is. It is silent by choice, since it never stops: `shot` is set to `OFF`, an empty take, in `PICKS`.

To add a song, load it in the lab, which measures its tempo, beat, key and loudness and follows the beat when the song drifts, as NESCORE does, or changes tempo outright, as Rocky Flats does (144.5 BPM at the start, 151 by the end). `SoundLab.state` in the browser console then has the numbers for its entry in `SONGS` in `js/audio.js`. A song without an entry still plays, but nothing locks to it.

The effects are built in the key and at the tempo of whichever measured song is playing, so a song in another key gets its own set the first time it plays. NESCORE is in E minor, Rocky Flats in F sharp minor and Heat Sink in G sharp minor.

Opened straight from disk, the game plays the song and the effects, but a browser won't let the page read the song file, so nothing ducks or locks to the beat. Serve the folder to get both.

The script links in `index.html` carry a version, such as `?v=9`. Raise it on all of them, and on the lab's link to `synth.js`, when you publish a change to any script. Otherwise a returning player's browser can mix old and new files, and the game won't start.
