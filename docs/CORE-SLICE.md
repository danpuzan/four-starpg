# Core game in one map - gap analysis (12/09)

> Dan's goal (12/09): "have all of the core game down in this one map before we go on to making more maps and
> npcs and characters and mobs." This file compares the current build with successful games in the genre and
> with common RPG design guides, then lists what is left. **Everything here is Claude's analysis and proposal**
> unless marked as Dan's. It builds on `GAME-PLAN.md` (milestones) and `DESIGN-PRINCIPLES.md` section G.

The industry name for "all of the core game in one map" is a **vertical slice**: one small piece of the game at
close to final quality that contains every core system (combat, progression, loot, UI, sound, saving, a first
taste of story). Studios build it before scaling content, because adding maps multiplies every unsolved problem.

## 1. What the one map has today
| Area | In the build now |
|---|---|
| World | Moonlit ruins: camp, Elder Lumen, 3 fragments, sealed gate, boss arena |
| Combat | Click-to-move, skillshots with aim previews, Vanguard sword kit, 3 spell classes (test kits), dash |
| Defense | Attack heights (jump / duck / block), rare parry bar, perfect parry + riposte |
| Enemies | Hollows or slimes (mid/low/high pattern), wisps (missiles), Starstruck champions, the Warden / Smoke Wraith (cleave, slam, volley, roar, phase 2) |
| Rewards | XP + levels, 5 star rarities, item powers, bad-luck protection, inventory, salvage to stardust |
| UI | Waning Moon HUD, skill arc, tooltips with star count, pickup feed, ground labels |
| Feel | Hit-stop, shake, recoil, knockback, slow-mo on parry, layered spell VFX |
| Missing outright | Sound/music, saving, a reason to spend stardust, skill/build choices, healing items, settings/keybinds, pause menu, map, quest log, tutorial |

## 2. Compared with successful games in the genre
| System | Diablo IV | Path of Exile 2 | Last Epoch | Hades | Sekiro | **Four-StaRPG now** |
|---|---|---|---|---|---|---|
| Defense | Evade on a cooldown | Dodge roll, no cooldown | Traversal skill per class | Dash with i-frames | Deflect, jump sweeps, Mikiri counter thrusts | Heights + parry + dash (dash may become a class movement spell) |
| Readability | Ground telegraphs | Ground telegraphs, boss wind-ups | Ground telegraphs | Clear wind-up colors | One red "perilous" symbol; animation tells which | Height colors + key cue (clearer than Sekiro from top-down) |
| Defense feeds offense | - | - | - | Some boons | **Posture bar**: good defense breaks the enemy | Riposte x2.5, cooldown refund (no posture yet) |
| Healing pressure | Limited potions refilled by kills | Flasks charged by kills | Potions | Very little healing; rooms are tense | Healing gourd, limited | Regen only; no healing decision |
| Skill resource | Per-class resource (fury, mana...) | Mana | Mana | Cast cooldowns, dash | Spirit emblems | Cooldowns only |
| Build choices | Skill tree + Paragon + legendary aspects | Passive tree + socketed support gems | Per-skill specialization trees | 3-choice boons every room | Prosthetic tools, skill tree | **None yet**: fixed kits |
| Loot | Affixes + legendaries | Affixes + uniques + currency crafting | Affixes + forging potential | Boons (no gear) | Few items | Rarities, affixes, 6 powers |
| Economy sink | Gold, crafting materials | Currency orbs are the crafting | Crafting shards | Darkness/gems meta upgrades | - | Stardust earned, **never spent** |
| Death | Corpse run-ish, durability | XP loss in maps | None | Death is the loop, story moves on | Lose half money/xp | Wake at last fire, nothing lost |
| Enemy variety per area | 6-10 types, each with a role | Many, each with a role | Many | 4-6 per biome, each one question | Few, each tests a skill | 3 (melee, missile wisp, boss) |
| Sound | Every hit, every drop sound | Same | Same | Iconic | Deflect "clang" is the game | **None** |

**Takeaways (Claude):**
1. The combat identity (heights + parry) already looks closer to Sekiro than to other ARPGs, and the color-coded
   heights solve Sekiro's problem of reading animations from far away. This is the strongest part of the game.
2. The biggest gap versus every successful ARPG is **build choice**: all of them give the player a decision
   about how to grow (tree, gems, boons). Today the player only gets bigger numbers.
3. Second biggest: **no sound**. Every game-feel guide and every game above treats sound as half of "impact".
4. **Nothing spends stardust** and **nothing makes healing a decision**: both loops are open-ended.
5. Enemies don't yet each "ask one question" (Hades / readability rule): hollows and slimes do everything.

## 3. Checked against design guides
| Guide | Rule | Status |
|---|---|---|
| MDA (Hunicke et al.) | Pick the feelings first | Partial: Action + Mastery target, pillars still unconfirmed |
| 30 seconds of fun (Halo) | The smallest loop must be fun alone | Close: test = 10 min fighting with no loot still fun |
| Interesting decisions (Sid Meier) | Every loop needs a choice | Moment: yes (which answer). Run: no. Long term: no |
| Fun is learning (Raph Koster) | Teach a pattern, then twist it | Heights pattern exists; nothing teaches it yet |
| Game feel (Swink; "Juice it or lose it" GDC talk) | Input response, simulated weight, polish incl. sound | Visual juice strong; sound missing |
| Readability (ARPG telegraph articles) | One glossary, readable with sound off | Colors set; glossary not written down |
| Every game is a learning experience (Hodent) | Onboard one idea at a time | No tutorial; panel text only |
| Vertical slice practice | All core systems at near-final quality | Missing: save, sound, menus, progression |
| Engineering (GAME-PLAN 12b) | Data-driven, simulation separate from rendering | `main.js` is ~4,200 lines; content is code, not data |

## 4. What is left for the core, in recommended order (Claude's proposal)
**A. Finish the combat core (M1)**
1. Real animations for jump / duck / block / parry (Mixamo clips Dan downloads).
2. **Posture bar** on elites and the boss: blocks and parries fill it; when full the enemy breaks open
   for a big hit. Makes defense build offense (Sekiro).
3. **Three enemy roles**, each asking one question: a melee brute (low/high), a ranged caster (mid missiles,
   parryable), a fast skirmisher (punishes standing still). Slimes keep all three heights for now (Dan).
4. **Sound pass**: hits, parry clang, jumps, drops by rarity, spells, ambience. Free CC0 sound packs exist.
5. Decide Dash vs per-class movement spells (Dan, open).
6. Game pace test (run speed, enemy speed, wind-ups), offered on 12/09.

**B. Progression spine (M3-lite, in this map)**
7. **Stats design** (Dan wants it to make sense and not copy other games): which stats exist, why, how they read.
8. **Build choice**: how skills are gained and changed (Dan's star chips socketed in gear), plus one small
   choice per level or per chip.
9. **Stardust sink**: a vendor or crafting at Lumen's camp (reroll, upgrade, socket).
10. **Healing decision**: a few refillable star flasks (or similar), refilled by kills or at fires.
11. **Saving** (local first; the online plan is already chosen).
12. Death stakes that fit the story (wake at the fire, Lumen reacts; maybe lose unspent stardust).

**C. Structure before more maps**
13. Split `main.js` into modules and move enemies, attacks, items and spells into data files, so the second map
    is data, not code. This is the single biggest cost saver before scaling.
14. A debug panel for live tuning (spawn enemies, change wind-ups, give items, show hitboxes).

**D. Player experience**
15. Onboarding beats in this map: teach low, then high, then mid, then parry, one at a time, with Lumen.
16. Pause menu, settings (keybinds, volume, quality), quest log, simple map.
17. One outside playtester at the end (Hodent).

**Already done this week (for reference):** skillshots, aim previews, boss camera, pickup feel, HUD, spell
look pass, attack heights, parry, enemy damage tuning.
