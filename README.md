# Four-StaRPG

*Four stars fell. Bring them home.*

A small browser RPG prototype: choose a class, explore a village, take a quest from Elder Lumen,
fight shadow creatures in real time with spells and dashes, level up, and restore the first fallen star.

## Play
- **Online:** see the GitHub Pages link in this repo's About section.
- **Locally:** download the repo and double-click `index.html`. No install or build step.

| Key | Action |
|---|---|
| Arrows / WASD | Move |
| Space | Slash, talk, advance text |
| J | Star Bolt |
| K | Nova (unlocks at level 2) |
| Shift / L | Dash |
| E | Drink a potion |
| I / Tab | Inventory |

Progress saves automatically in your browser.

## How it's built
- [Phaser 3](https://phaser.io) game engine (`js/lib/phaser.min.js`), plain JavaScript, no build tools.
- Base art: ["Zelda-like tilesets and sprites" by ArMM1998](https://opengameart.org/content/zelda-like-tilesets-and-sprites) (CC0),
  recolored at load time into the game's own twilight palette (`js/art.js`).
  Wisps, crystals, lighting and effects are drawn in code.
- After adding or changing a PNG in `assets/`, run `bash tools/embed-assets.sh` to rebuild `js/assets.js`.

| File | What it holds |
|---|---|
| `js/data.js` | Map, enemies, balance numbers, story text - **start here to change the game** |
| `js/state.js` | Player stats and browser save/load |
| `js/art.js` | Pixel-art sprites and tiles |
| `js/scenes/title.js` | Title screen |
| `js/scenes/classselect.js` | Choose one of the four classes |
| `js/scenes/world.js` | Overworld: movement, spells, enemies, loot |
| `js/scenes/hud.js` | Bars, hotbar, quest line, dialogue box, inventory |
| `docs/DESIGN.md` | Vision, classes, systems, and roadmap |

Dev shortcuts: `index.html?start=world` skips the title; `?start=classes` opens class select.
