# Four-StaRPG

*Four stars fell. Bring them home.*

A small browser RPG prototype: explore a village, take a quest from Elder Lumen,
fight shadow creatures in turn-based battles, level up, and restore the first fallen star.

## Play
- **Online:** see the GitHub Pages link in this repo's About section.
- **Locally:** download the repo and double-click `index.html`. No install or build step.

| Key | Action |
|---|---|
| Arrows / WASD | Move, menu up/down |
| Space / Enter | Talk, advance text, choose in battle |

Progress saves automatically in your browser.

## How it's built
- [Phaser 3](https://phaser.io) game engine (`js/lib/phaser.min.js`), plain JavaScript, no build tools.
- All art is drawn in code (`js/art.js`), with no image files.

| File | What it holds |
|---|---|
| `js/data.js` | Map, enemies, balance numbers, story text - **start here to change the game** |
| `js/state.js` | Player stats and browser save/load |
| `js/art.js` | Pixel-art sprites and tiles |
| `js/scenes/title.js` | Title screen |
| `js/scenes/world.js` | Overworld: movement, NPC, enemies |
| `js/scenes/hud.js` | Stats bar, quest line, dialogue box |
| `js/scenes/battle.js` | Turn-based battles |
| `docs/DESIGN.md` | Story, systems, and roadmap |

Dev shortcuts: `index.html?start=world` skips the title; `?start=battle` jumps into a fight.
