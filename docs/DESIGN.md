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

### Camera, look and seeing the hero (12/06 evening)
- **Looks:** only two remain: **Pixel hero** (HD-2D, default) and **Hybrid 3D**. Realistic, ink and pixel-3D were removed.
- **Camera:** **PoE (fixed, default)** or **Auto** (low while exploring, rises in fights). The camera never rotates (no right-drag,
  no Z/C); the wheel zooms a little. The pixel hero is now rendered from the camera's own angle, so it works from above.
- **Cutscenes** borrow the camera for a few seconds with letterbox bars: the gate opening, and the Warden's intro (low angle,
  looking up at it while it rises and roars). This is where the low cinematic angle lives now.
- **Seeing the hero** (how fixed-camera ARPGs do it): (1) level design: any tree just south of open ground grows short,
  because the camera always looks north; (2) anything still in the way is cut in a soft oval around the hero; (3) if he is hidden
  anyway, his flat blue silhouette shows through (Diablo / WoW style).

### The Hollow Warden, rebuilt from Dan's sketch
- Hunched brute: squat legs, huge knuckle-dragging forearms with broken shackles, rock growths on the shoulders, ragged loincloth.
- Bone mask painted like the sketch (ink cracks and hatching), hollow white eyes, two swept horns and black spikes fanning out.
- Ash-grey stone flesh with ember cracks; the cracks and eyes burn red in phase 2. Breathing, jaw that drops to roar.
- Fully jointed and animated in code (feet stay planted while it squats, walks, leaps and smashes). When Dan's drawn version
  exists, this rig is what the cutout parts attach to.

### Combat pacing (between WoW and PoE)
- Rule of thumb: each swing is a committed, readable move, but hits hard and wide, so packs die fast.
- **Slash (Q):** windup 0.17 s, hits at the end, wide arc, 24-30 dmg, 0.75 s cooldown. A half step forward, hit-stop, and a soft
  blade trail instead of a bright flash.
- **Bolt (W)** 26 dmg / 1.2 s. **Dash (E)** 2.5 s. **Nova (R)** 22 dmg AoE / 6 s.
- Targets: normal enemy dies in 2 hits; a 3-4 enemy pack in about 5-8 s; the boss in about 2-3 minutes.
- Open question for Dan after playing: is the slash too slow, and do packs feel fast enough?

## The gameplay loop (strategic plan)

### One base loop, four flavors
Every class shares the same skeleton; each class changes what fighting, loot and growth *mean*.

| Layer | Shared skeleton | Vanguard (action) | Brawler (fighting) | Duelist (cards) | Beastbinder (tamer) |
|---|---|---|---|---|---|
| Moment (10-60 s) | Read enemy, act, avoid, finish | Dodge telegraphs, aim spells | Inputs, combos, blocks | Play the right card at the right time | Pick moves, swap creatures |
| Encounter reward | XP, drops, a little gold | Gear with rarities | Techniques / stances, wraps | Cards (rarity, foils) | Catches, creature gear, treats |
| Session (15-40 min) | Quest -> area -> boss | Build toward a spell combo | Learn a new move list | Improve the deck | Train the team |
| Long term | Stars (chapters), regions, story | Skill tree + gear build | Moveset mastery | Collection + deck archetypes | Collection + evolutions |
| Exploration tool | Each class opens different paths | Blink / leap | Smash walls, climb | Summon a bridge / light | Ride, swim, dig |

### Pillars to plan for (beyond kill / loot / level / buy-sell)
- **Luck and loot:** rarity tiers (common, magic, rare, epic, legendary, star-touched); visible drop beams by rarity; a small
  "luck" stat; **bad-luck protection** (each miss raises the next chance, so nobody goes 200 kills without an upgrade);
  guaranteed boss drops plus a rare chase item per boss; rare "lucky" events (a golden enemy, a shrine that doubles drops).
- **Economy:** gold for vendors and repairs is boring. Better: crafting materials as the currency (PoE orbs idea, single-player):
  reroll, upgrade, add a stat. Sinks keep loot valuable; a vendor that buys junk keeps bags clean.
- **Build choices:** skill tree or learned skills (Dan's idea: learned in the world), item affixes that change how skills work,
  not just bigger numbers.
- **Difficulty and pacing:** regions with level bands, elites with modifiers, optional harder versions of bosses.
- **Exploration rewards:** secrets, shrines, lore stones, shortcuts that unlock (Dark Souls style), map fragments.
- **Story beats:** one per star; NPCs who change as stars return.
- **Replay / endgame:** 4 classes = 4 playthroughs; later: harder world tier, challenge rifts, collections to complete.
- **Feel and settings:** hit-stop, screen shake, sound; quality presets; key rebinding; colorblind-safe telegraphs.
- **Saves:** local first (localStorage), maybe cloud later; never lose progress.

### Roadmap (phases, each ends with a playable build Dan judges)
1. **Vertical slice (now):** one region, one quest, one boss, final camera and look. *Exit:* Dan picks look and camera, combat feels good.
2. **Core systems:** loot with rarities + inventory + equipment, XP and levels, gold/materials, save/load, one vendor.
   *Exit:* killing things is rewarding for 30+ minutes.
3. **Content pipeline:** Dan's art in the game (cutout rig for bosses, sprite sheets or rigs for characters), a simple region
   editor or data files, region streaming (load the next area while you walk). *Exit:* a new area takes days, not weeks.
4. **Chapter 1 complete:** 3-4 areas, side quests, 3 bosses, the first star story. *Exit:* 1-2 hours of game Dan is proud of.
5. **Second class** (probably Beastbinder or Duelist), reusing the loop with its own battle screen. Then the other two.
6. **Polish and release:** sound and music, settings menu, tutorial, performance pass on a weak laptop, itch.io page.

### Good references for planning an RPG
- **Book:** *The Art of Game Design: A Book of Lenses* (Jesse Schell): a checklist of 100+ "lenses" (questions to ask about any design).
- **Book:** *Level Up! The Guide to Great Video Game Design* (Scott Rogers): very practical; has a game design document template.
- **YouTube:** Tim Cain (co-creator of Fallout) has hundreds of short videos on making RPGs, from loot to quests to scope.
- **GDC talks (free on YouTube):** the Diablo 1 / Diablo 2 postmortems, Path of Exile talks by Chris Wilson (loot and economy),
  "The Design of Hades" (Supergiant), and "Juice it or lose it" (game feel).
- **Practice:** keep this file as the game design document; every decision goes in the log below.

## Roadmap ideas (older list, see phases above)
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
- 2026-12-06 (evening): Dan narrowed it down: Pixel hero or Hybrid look; PoE fixed camera (likely) or Auto; the low cinematic angle
  only for cutscenes. Other looks and the free camera were removed. Dan wants to keep the camera un-adjustable.
- 2026-12-06: Combat pacing between WoW and PoE: slower, weightier slash (real windup and follow-through), longer cooldowns,
  bigger hits, so packs still die fast. Dan's first boss sketch (horned, spiked mask; huge forearms) became the Hollow Warden.
- 2026-12-06: Dan may draw bosses as cutout parts (about 14-22 pieces per view, front + side) rigged in code; see the
  boss section above. Not decided yet whether he will draw them.
- Next up (agreed): Diablo-style gear and rarity loot for the Vanguard (phase 2 of the roadmap).
