# Bit Raptor

An original retro vertical scrolling shooter that runs in the browser. Plain HTML, canvas and JavaScript: no build step and no dependencies.

## What's here

| Path | What it is |
|---|---|
| `index.html`, `js/` | The game. Chapter One has six missions, six bosses, a hangar shop and a look switcher. |
| `sound-lab/` | A page for auditioning every sound effect in four synth voices and tuning pitch, length and volume. |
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

## Where to change things

All of it lives in `js/`.

| File | Holds |
|---|---|
| `data.js` | Missions and their wave timings, enemy stats, boss attack patterns, shop prices. |
| `looks.js` | Palettes, detail styles and every sprite. Sprites are drawn in code, so there are no image files. |
| `audio.js` | The sound effects and the music slots. |
| `mission.js` | The flight sim: terrain, weapons, enemies, bosses, pickups, HUD. |
| `main.js` | Menus, save data, input and the frame loop. |
| `core.js` | Shared math, color helpers and the pixel fonts. |

## Music

The game has slots for title, hangar, mission, special and boss tracks, and they are silent until filled. Put MP3s in a `music/` folder beside `index.html` and name them in the `MUSIC` table at the top of `js/audio.js`. A mission can also name its own track with a `music` key in `data.js`.

## Sound effects

Effects are synthesized at run time by a small layered synth, the same one the sound lab uses. To change one, pick and tune it in `sound-lab/`, then copy its layers into `SOUNDS` in `js/audio.js`.
