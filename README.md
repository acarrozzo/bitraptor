# Bit Raptor

An original retro vertical scrolling shooter that runs in the browser. Plain HTML, canvas and JavaScript: no build step and no dependencies.

## What's here

| Path | What it is |
|---|---|
| `index.html`, `js/` | The game. Chapter One has six missions, six bosses, a hangar shop, enemy intel files and a look switcher. |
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
| `audio.js` | The sound effects and the music slots. |
| `mission.js` | The flight sim: terrain, weapons, enemies, bosses, pickups, HUD. |
| `main.js` | Menus, save data, input and the frame loop. |
| `core.js` | Shared math, color helpers and the pixel fonts. |

## Music

The game has slots for title, hangar, mission, special and boss tracks, and they are silent until filled. Put MP3s in a `music/` folder beside `index.html` and name them in the `MUSIC` table at the top of `js/audio.js`. A mission can also name its own track with a `music` key in `data.js`.

## Sound effects

Effects are synthesized at run time by a small layered synth, the same one the sound lab uses. To change one to a house voice or an extra take, pick and tune it in `sound-lab/`, then copy its layers into `SOUNDS` in `js/audio.js`, and any slider settings into `SOUND_TUNE` below it.

The lab also has a METAL set, made to sit with heavy, modern-sounding music. **The game can't play it yet:** it needs the lab's newer synth and mix (`part`, `dip` and the `new` chain in the lab's `Engine`), which `js/audio.js` doesn't have. Until it does, the GAME NOW button in the lab plays the sounds and mix exactly as the game does, for comparison.

Loading a track in the lab measures its tempo, beat, key and loudness. The METAL sounds retune to the key, scenes lock to the beat, and the effects level follows the track. The dials correct anything it gets wrong. Any sound can also take a sample of your own. Tracks and samples stay in the browser.
