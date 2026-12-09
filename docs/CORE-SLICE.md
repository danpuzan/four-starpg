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

## 5. Critical review of everything built so far (12/09)
Dan: "review EVERY part of it - what is missing, and what is bad about what we have so far". Claude's review,
checked against the code. Severity: High = undermines the core, Med = noticeable, Low = polish.

### Combat and controls
| Sev | Problem |
|---|---|
| High | **The defensive answers can be held forever.** Holding Z dodges every high blow, holding B cuts every mid blow to 30%, and both can be held at once; Space can be re-pressed on landing, so you are airborne about 85% of the time. Reading heights stops mattering. Needs costs: duck as a short timed action with a brief recovery, block drains a stamina/posture meter, a small recovery after a jump, no block while ducking. |
| High | **Game clock bug:** hit-stop and the parry slow motion freeze movement and effects but not enemy wind-ups or cooldowns (those read real time), so enemies keep winding up during your freeze. Needs one game clock. |
| High | **Click-to-move vs precise defense.** Dodging telegraphs by clicking the ground is imprecise; Path of Exile 2 moved to WASD for this reason. Worth a WASD test (an option noted on 12/06). |
| Med | B is a stretch for the left hand while it also covers Q W E R T G, Space and Z (Dan picked B; test it). |
| Med | Hold-to-aim, release-to-cast adds a beat of delay to every spell; many games offer quick cast (cast on press, preview only while held). |
| Med | Slash roots you for 0.5 s and Nova for 0.4 s: you can jump but not step out, which can feel unfair against heights. |
| Med | The hero has no hit reaction (no flinch or stagger) when struck; only numbers and a shake. |
| Med | Each enemy's height pattern is fixed (mid, low, high, mid): good for learning, predictable after a minute. |
| Low | Parry only exists on hollows and slimes; the boss and missiles offer none. |

### Enemies and the boss
| Sev | Problem |
|---|---|
| High | **Three enemy types with one behavior each.** Hollows and slimes walk straight in and swing; wisps orbit and shoot. None asks a distinct question, flanks, retreats, guards or reacts to your stance. |
| Med | Champions are only bigger, tougher and (now) harder-hitting; no special ability. |
| Med | **The boss predates attack heights:** one low (cleave), one red area (slam), mid missiles; no high, no parry, no designed punish windows, no posture. |
| Med | The Smoke Wraith is a skin over the Warden's hidden rig; its hunched, offset body may not match where hits register. |
| Low | WoW-style leash and evade make kiting cheap, and enemies heal to full. |

### Classes and spells
| Sev | Problem |
|---|---|
| High | **Only Vanguard is a class.** Elementalist (5 spells), Fortune (3) and Mirror (3) are visual tests: no progression, no resource, no passive, picked from a debug button. |
| High | **Spell effects use the same colors as attack warnings.** Fire and scorch marks are orange like LOW, Solar Lance's gold circle looks like MID, Eclipse is violet like HIGH. In a busy fight your own spells can hide or fake an enemy warning. Needs a rule: player effects never use telegraph colors on the ground, or telegraphs draw on top with a distinct edge. |
| Med | Mirror Ward only reflects missiles, but this map is mostly melee, so it rarely does anything. |
| Med | Fortune's Luck builds from only one spell; the Orrery's big outcome still blows the screen white. |
| Med | Mirror has two overlapping movement abilities (Dash and Glass Step); Dash's future is open (Dan). |
| Low | Glacial Arc's fork and Prism Lance's splits still auto-target (fine as secondary effects, but inconsistent). |

### Loot, items and progression
| Sev | Problem |
|---|---|
| High | **No build choices.** Leveling only raises numbers; skills never change; no tree, chips or sockets yet. |
| High | **Half the item powers only work for Vanguard** (Twin Moon = Slash, Shattered Sky = Starbolt, Ember Heart = Nova). For the other classes those chase items do nothing. |
| High | **Stardust has no use.** Salvage gives it; nothing spends it. |
| Med | Item stats are generic "+X damage / +X%" lines (Dan already flagged the borrowed look); ten affixes, mostly flat numbers. |
| Med | Items have no visuals (a floating diamond), and equipping never changes how the hero looks. |
| Med | Ground item labels are still black PoE-style boxes; the pickup effects may be overdone (Dan's note). |
| Med | Level cap 20, but the map's content ends around level 5; the XP curve and item levels aren't tuned to a run. |
| Low | The bag is 24 text cells with no icons. |

### Health, death and stakes
| Sev | Problem |
|---|---|
| High | **No healing decision.** Life refills quickly 3 s after combat, so every fight starts full; no potions or flasks. |
| Med | **Death costs nothing:** you wake at the fire with everything, and the boss resets. |

### World, quest and story
| Sev | Problem |
|---|---|
| Med | Small linear map (about 38 x 94 m, 6 packs, about 14 enemies plus the boss); a full run takes around 10 minutes. |
| Med | The quest is fetch-three-then-boss; one NPC, click-through dialogue, no choices, no secrets worth finding. |
| Med | The theme (wishes on stars) barely shows in play; the hero has no name, voice or motive on screen. |
| Med | **Mixed art sources clash:** photo-scanned rocks, code-built hollows and hero, AI-textured slime and wraith. Dan rejected the KayKit test for the same reason. |
| Low | No interactables besides fragments, nothing breakable, little ambient life. |

### UI and onboarding
| Sev | Problem |
|---|---|
| High | **No tutorial:** the controls live in the small print of a debug panel. |
| Med | **The debug panel is open by default** and covers the left side, including the new moon HUD. |
| Med | Fights get cluttered: damage numbers, labels, height cues, the parry bar, ground marks and big spell effects all compete. |
| Med | No pause menu, settings (keys, volume, quality), quest log or map; panel settings reset on reload. |
| Low | Small text (10-12 px) in several places. |

### Sound
| Sev | Problem |
|---|---|
| High | **No sound or music at all.** Every reference game and game-feel guide treats sound as half of impact; a parry without a clang is half a parry. |

### Tech
| Sev | Problem |
|---|---|
| High | `main.js` is about 4,200 lines; enemies, attacks, items and spells are code, not data. Every new map or mob costs more than it should. |
| Med | Heavy for a browser: about 3.2M triangles a frame, a first-load shader stall, an 8.8 MB wraith, physical-material slimes, no level of detail. |
| Med | No saving. |
| Low | Only headless CPU tests on the VM; real performance and feel are only checked by Dan. |

### Decisions still open
Pillars, stats, Dash vs movement spells, Brawler, the parry unlock level, stardust's role, the hero's look, saving.
Each one blocks part of the list above.

### What is strong (keep)
- Attack heights with colored cues: a real identity, more readable than Sekiro from this camera.
- Hit feel (hit-stop, recoil, the parry beat) and the moonlit look.
- The drawing -> Hunyuan -> Blender -> Mixamo -> game pipeline works.
- Skillshots with aim previews, star-count rarity, the moon HUD.

### Fix order (proposal)
1. Defense costs + one game clock (the two High combat problems; small code).
2. Telegraph vs spell color rule; debug panel closed by default.
3. Sound pass (CC0 packs).
4. Three enemy roles + a boss rework around heights + posture.
5. Stats + build choice (chips) + a stardust sink + healing flasks + class-neutral item powers.
6. Tutorial beats with Lumen.
7. Refactor into data + modules, then saving.
8. An art-consistency decision (one source per element), then new maps.
