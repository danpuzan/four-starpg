# Four-StaRPG - Design Notes

The living design doc. Update it whenever a decision is made, so every work session starts from here.

## Vision
- **Four starting classes, one per fallen star**, each a different genre of game. Pick the one that matches the kind of game you like; replay with another.
- **Skill expression** matters in every class: the better you play, the better you do - not just the higher your level.
- **Feel:** snappy and responsive - instant movement, clear hit feedback, buffered inputs, no mushy delays.
- **World:** much larger than the v0.1 village, built region by region (one region per star) once the core feels right.

## The four classes

| Class | Genre | Where fights happen | Skill expression | Status |
|---|---|---|---|---|
| **Vanguard** | Action (button pressing) | In the overworld, real time | Spell choice and timing, dodging, positioning, dash usage | **Playable (v0.2)** |
| **Brawler** | Fighting game | Separate battle screen | Correct inputs/combos, reading and dodging enemy attacks | Planned |
| **Duelist** | Card game (early Hearthstone / Yu-Gi-Oh feel) | Separate battle screen | Building the right deck and playing it well | Planned - Dan designs the card game |
| **Beastbinder** | Monster tamer (Pokemon-like) | Separate battle screen | Catching the right creatures, choosing the right moves | Planned - Dan designs the creatures |

### Overworld utility per class (brainstorm - nothing decided)
Each class should also change how you *explore*, not just how you fight:
- **Vanguard:** learns movement spells (blink, leap, speed) to cross maps faster and reach shortcuts.
- **Beastbinder:** uses caught creatures in the overworld - e.g. fly over areas, swim, dig.
- **Duelist:** briefly summons a creature or spell from a card for an overworld effect (bridge, light, key).
- **Brawler:** open. Ideas: smash boulders/walls to open paths, climb or wall-jump ledges, scare weak enemies away to skip fights.

Engine plan: touching an enemy in the overworld calls the chosen class's battle handler. Vanguard fights in place;
the other three open their own battle scene, then return to the overworld with the result (win / run / lose).
The v0.1 turn-based battle screen (git history, commit bd489b7) is a starting point for those scenes.

### Subclasses (Dan's ideas, 12/06 - for a later version)
Goal: subclasses that feel unique, not like WoW or PoE classes.
- **Mirror:** built on blocks and parries. A successful block/parry lets you use a modified version of that
  enemy's skill for a short time. Rewards reading enemies and timing (skill expression).
- **Elemental (name open):** instead of one element (fire mage, lightning mage), you learn every element and
  *fuse* them into attacks with unique effects (e.g. fire + ice = steam cloud, lightning + water = chain shock).
- Skills are *learned* in the world somehow (trainers, tomes, quests, shrines, defeating enemies) - not
  auto-granted on level up. Exact method open.

## Art direction
- **Twilight "starfall" mood:** blue-violet wash, teal foliage, indigo water with star reflections, vignette.
- **Light sources pop:** fallen-star crystals, glowing flowers, fireflies, wisps, the shrine star, a soft light around the hero.
- **Base art (placeholder):** CC0 pack by ArMM1998, recolored in code so it doesn't read as Zelda
  (blue-cloaked hero, violet Shadow Stumps with cyan leaves). Dan's hand-drawn sprites replace it over time.
- Art pipeline: PNGs in `assets/` -> `tools/embed-assets.sh` -> `js/assets.js` -> recolored in `js/art.js`.

## Story
- Four stars once watched over the land. One night they fell, and shadows crept out of the dark.
- The hero restores the stars one by one. Each star = one chapter / region.
- Chapter 1 (built): Elder Lumen's village. Defeat 3 shadows -> first star shard returns to the shrine.
- Chapters 2-4: open.

## Vanguard systems (v0.2)
- **Movement:** free 8-direction, instant start/stop. Each step hops with dust and a squash on landing.
- **Abilities:** Slash (Space, free), Star Bolt (J, 3 MP), Nova (K, 8 MP, unlocks Lv 2), Dash (Shift/L, brief invulnerability).
- **Feel:** 40-70ms hit-stop on impact, 150ms input buffer on cooldowns, knockback, screen shake, damage numbers.
- **Enemies:** Shadow Stump (sleeps until you come close, then chases), Star Wisp (keeps distance, shoots orbs). Respawn after 25s. Never enter the village.
- **Resources:** HP/MP bars with numbers, XP bar, HP bar over the hero when hurt, red screen edge under 30% HP.
- **Loot:** potions drop on the ground (35%) and are picked up by walking over them. Inventory panel on I / Tab.
- **Growth:** XP to next level = level x 10. Level up: +5 HP, +3 MP, +2 ATK, full heal.
- **Save:** automatic, browser localStorage.

## 3D quest test: "The First Star" (/proto3d-real/, 12/06)
- **Quest:** Elder Lumen (camp, south) -> 3 star fragments (west clearing, ruins, east stones) -> sealed gate takes
  them -> ravine -> arena -> the Hollow Warden boss -> the freed star rises -> back to Lumen.
- **Guiding:** a cobbled road, side trails to the clearings, a quest tracker, and faint starlight motes that drift
  toward the current goal (no minimap arrow). Open to roam, but the path leads.
- **Aggro (WoW-style):** enemies notice you only within ~6-7 m; nearby packmates join; dragged >16 m from home they
  evade, walk back and heal. Respawn after 45 s, only when you are far away. Healing is slow in combat and fast after 3 s out of it.
- **Telegraphs:** red ground shapes fill up before a blow lands (hollow claw cone, boss cleave cone, boss leap circle).
- **Boss:** 900 HP. Cleave, leaping slam, and at 50% a roar that summons 2 wisps and adds blood-orb volleys and faster attacks.
  It resets if you leave the arena or die.
- **Camera:** anything between the camera and the hero (trees, walls, columns, cliffs) dissolves in a dithered circle, so a free camera never loses the hero.
- **Performance:** forest and ferns are instanced (1 draw call per batch); camera far plane ends at the fog; Quality
  Low/Medium/High (resolution, shadows, glow/blur, particles); a "running slow?" hint after 5 s under 28 fps.

## Roadmap ideas
1. Dan play-tests v0.2 feel; tune speeds, hit-stop, dash distance
2. More Vanguard spells (Dan's ideas) and a boss
3. Bigger world: more regions and map transitions
4. Dan's hand-drawn art: sprite sheets (4-6 frames per walk direction)
5. Brawler / Duelist / Beastbinder battle scenes
6. Sound and music, touch controls, cloud saves later

## Decisions log
- 2026-12-03: Phaser 3 + plain JavaScript, no build step; hosted free on GitHub Pages.
- 2026-12-03: All art drawn in code for now; Dan will hand-draw frames later.
- 2026-12-04: Four genre classes chosen. Vanguard = real-time overworld combat; the other three get separate battle screens.
- 2026-12-04: Card class is named Duelist; fighting-game class is Brawler.
- 2026-12-04: Feel goals: snappy movement, pronounced steps, skill expression, clear resource and loot visibility.
- 2026-12-04: Art = CC0 pack recolored + code-drawn atmosphere; "not super Zelda-like" - own palette and unique light-based pieces.
- 2026-12-06: Controls = PoE-style click-to-move, spells aimed at the cursor (QWERT), WASD as an option.
- 2026-12-06: Asset-pack test (KayKit) rejected as childish; Moonlit Ruins test (Poly Haven scans, one source) liked.
  Dan is between realistic + ARPG camera and HD-2D + low camera -> built "Hybrid" look + combat-aware auto camera
  (low while exploring, rises in fights) + WoW-style right-drag camera. Awaiting his verdict.
- 2026-12-06: Dan prefers WoW-style aggro (small radius, packs, leashing) over being swarmed from far away.
- 2026-12-06: Built the "First Star" quest test (Lumen, fragments, gate, Hollow Warden). Camera/style still open:
  Dan likes Hybrid (E), and also HD-2D pixel hero in 3D for how big the world feels.
- Next up (agreed): Diablo-style gear and rarity loot for the Vanguard.
