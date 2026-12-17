# Bit Raptor: Shadow Core

An original retro vertical scrolling shooter that runs in the browser. Plain HTML, canvas and JavaScript: no build step and no dependencies.

## What's here

| Path | What it is |
|---|---|
| `index.html`, `js/` | The game. Chapter One has six missions, six bosses, a hangar shop, enemy intel files and a look switcher. |
| `STORY.md` | The story, the seven chapters with their lands and tether lords, and the rules for writing it. |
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
| `[` and `]` | Change palette |
| `-` and `=` | Change detail style |
| 0 | Back to the mission's own look |

A new game opens with a short story scene. Enter moves it on and Esc skips it. To replay it without starting over, run `BR.intro()` in the browser console.

Progress is saved in the browser's local storage.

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

The hangar's INTEL tab keeps a file on each of the seven enemy types and the six warlords who lead them. A file opens the first time you slay one, whether or not you finish the mission, and the report at the end of a sortie says how many new files it opened.

A file shows the enemy's name, armor, bounty, drop chances, weapon and behavior, the missions it appears in, and how many you have slain. A warlord's file lists its attacks phase by phase. An unopened file says where that enemy was first reported.

The numbers are read from the game data, so they follow any retuning. The names, weapon lines and behavior notes are written in the `INTEL` list in `js/data.js`. To open every file while testing, run `BR.intel()` in the browser console.

## Enemy art

Every enemy except the Sentry has two drawings: a ship and a creature. By default the special missions (S1 and S2) use the creatures and the numbered missions use the ships. Setup's ENEMY ART row can fix one set for every mission instead: AUTO is the default, then SHIPS or CREATURES. The choice is saved with the other options, and the 0 key puts it back to AUTO along with the palette and detail style.

On AUTO, an intel file shows the enemy as it looks in the mission where it first appears, so the Cyclops and the Fallen Angel are creatures there and the rest are ships.

Only the drawing changes. Armor, attacks, hit areas and scoring are the same either way, and both sets use the same palette colours, so every look works with both. The creature sprites are `CREATURES` in `js/looks.js`; a drawing left out of it falls back to the ship.

## Armory

The hangar's ARMORY tab groups gear by how it is used: the main gun, which always fires; the secondary weapons, of which one fires at a time; ship systems, which are always on; and supplies, which are used up in flight.

Each item shows a table of its numbers at the level you own and at the next one, with an arrow against every number the upgrade changes: bolts, damage, volleys per second, damage per second, speed and so on. Damage is in enemy armor points, the same unit the intel files use. The table and the flight code both read the `GEAR` table in `js/data.js`, so retuning a weapon there changes both.

## Pickups

A credit chip is always gold and a repair cell is always green, in every palette and detail style. The two colours are `PICKUP` in `js/looks.js`.

## Where to change things

All of it lives in `js/`.

| File | Holds |
|---|---|
| `data.js` | Missions and their wave timings, enemy stats, boss attack patterns, intel names and notes, weapon numbers, shop prices. |
| `looks.js` | Palettes, detail styles and every sprite, including the creature versions of the enemies. Sprites are drawn in code, so there are no image files. |
| `synth.js` | Every sound effect, which take of each the game plays, and the mix. The sound lab loads it too. |
| `audio.js` | The music slots, each song's beat map, and playing sounds on the beat. |
| `mission.js` | The flight sim: terrain, weapons, enemies, bosses, pickups, HUD. |
| `title.js` | The title card (the wordmark, the Shadow Core behind it and the subhead) and the eclipse in the opening. Both are drawn in code and follow every palette and detail style. |
| `main.js` | Menus, the opening's words, save data, input and the frame loop. |
| `core.js` | Shared math, color helpers and the pixel fonts. |

## Music

The game has slots for title, hangar, mission, special and boss tracks. NESCORE, made with Suno, fills all of them for now except the hangar, which is silent. It is `music/nescore.mp3`. When two slots share a song it plays on without restarting, so it runs straight from a mission into its boss.

To add a track, put an MP3 in `music/` and name it in the `MUSIC` table at the top of `js/audio.js`. An empty slot stays silent. A mission can also name its own track with a `music` key in `data.js`.

## Sound effects

Effects are built in code, so there are no sound files. `js/synth.js` holds them all, and the game and the sound lab both load it, so what you hear in the lab is what the game plays.

To change one, pick it in `sound-lab/`, then put its name in `PICKS` at the top of `js/synth.js`. The recipes are in `METAL` below that, with their levels in `TRIM` and how far each one ducks the music in `DUCK`. Slider settings have to be worked into the recipe by hand. The lab's older house voices and your own samples can be auditioned there, but the game can't play them yet.

The game renders each sound once, at the first click, and plays it back as a recording, which keeps a busy fight cheap on a phone.

### On the beat

Sounds in flight wait for the next sixteenth note of the song, at most a tenth of a second. The boss alarm and the victory riff wait for a full beat. `SNAP` in `js/audio.js` sets which.

The cannon keeps its own rate, set in `GEAR` in `js/data.js`, so a song's tempo never changes how strong it is. It is silent by choice, since it never stops: `shot` is set to `OFF`, an empty take, in `PICKS`.

To add a song, load it in the lab, which measures its tempo, beat, key and loudness and follows the beat when the song drifts, as NESCORE does. `SoundLab.state` in the browser console then has the numbers for its entry in `SONGS` in `js/audio.js`. A song without an entry still plays, but nothing locks to it.

Opened straight from disk, the game plays the song and the effects, but a browser won't let the page read the song file, so nothing ducks or locks to the beat. Serve the folder to get both.

The script links in `index.html` carry a version, such as `?v=6`. Raise it on all of them, and on the lab's link to `synth.js`, when you publish a change to any script. Otherwise a returning player's browser can mix old and new files, and the game won't start.
