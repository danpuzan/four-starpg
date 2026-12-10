# Four-StaRPG - Design Notes

The living design doc. Update it whenever a decision is made, so every work session starts from here.
**The organized plan (pillars, loops, scope, milestones) lives in `docs/GAME-PLAN.md`; professional design rules to check ideas against are in `docs/DESIGN-PRINCIPLES.md`.**

## Vision
- **Four starting classes, one per fallen star**, each a different genre of game. Pick the one that matches the kind of game you like; replay with another.
- **Skill expression** matters in every class: the better you play, the better you do - not just the higher your level.
- **Feel:** snappy and responsive - instant movement, clear hit feedback, buffered inputs, no mushy delays.
- **World:** much larger than the v0.1 village, built region by region (one region per star) once the core feels right.

## Strategy v1: the spine (12/07 draft - SUPERSEDED by docs/GAME-PLAN.md; kept for history)
Story, art, combat and loot are intertwined, so they can't be designed one at a time. Fix: **one theme that
every system has to answer to.** Each new idea gets checked against the theme and the pillars; if it fits none, it waits.

### Theme (Dan's idea): wishes on stars
- People wish on the stars. Too many wishes were made and the stars broke under the weight; that's the imbalance.
- Unfinished wishes and imaginations leak out as **rifts**: pocket worlds built from someone's daydream, fear or memory.
- The hero mends the stars by entering rifts and resolving the wish behind each one (grant it, break it, or change it).
- Open question that gives the story its bite: is the hero a wish too? (It would explain a pixel hero in a 3D world.)

### Pillars (the filter for every feature)
1. **Every wish has a price.** Power, luck and loot come from wishes, and wishes push the world off balance.
2. **Skill over stats.** Reading, dodging, parrying and timing beat grinding levels.
3. **Every world is someone's imagination.** A new rift is a new look, new rules and a new story. That is the exploration reward.
4. **Play together, privately.** Your sky, your invited friends (the online plan already chosen).

### How the theme ties each system together
| System | Tie-in |
|---|---|
| Classes | Each class is a kind of wish: Vanguard = to protect, Elementalist = to command nature, Fortune = to be lucky/rich, Mirror = to be someone else |
| Currency | Stardust = crystallized wishes; spent to "wish" on gear (reroll, upgrade, add a power) |
| Loot rarity | The 5 star tiers already fit (Dull to Celestial) |
| Luck | Fortune's Luck meter, bad-luck protection and lucky events are wishes "coming true" |
| Difficulty / endgame | Open. *Imbalance meter PARKED (Dan 12/07: doesn't like it, unclear with several players).* If something like it returns, it would be per run, set by whoever opens the rift, like a WoW Mythic+ key or a PoE map's modifiers |
| Boss timer | **Collapsing star** behind each boss (see "Ideas 12/07" below) |
| Star items | Stardust (currency) < Star shards (temporary buffs) < Star chips (socketed into gear) |
| Art | Home world keeps one look; each rift keeps the look of the mind that made it (see below) |
| Online | Each private world is "your sky"; inviting friends = sharing your constellation |
| Bosses | Each boss is a wish gone wrong (the Hollow Warden: a wish to keep something safe forever) |

### Mixing art styles without it looking like a mess
Rifts give the story reason for mixed styles (like Spider-Verse, where every hero keeps their own art style). Rules that keep it intentional:
- **Home world = one style** (the Hybrid moonlit look). It is the anchor the player returns to.
- **One style per rift, decided by its dreamer:** a child's wish = painted/storybook; an old gamer's = pixel-3D; a poet's = ink and wash.
  Two of these were already built as look tests (ink and wash, pixel-3D) and can come back.
- **Shared across every style:** the same palette rules, lighting direction, UI and VFX language, so it still feels like one game.
- **The hero keeps one look everywhere** (pixel or Hybrid, still undecided) and so becomes the visual constant.
- **Splash art on triggers**, like Persona 5's full-screen cut-ins: crits, Luck spends, perfect parries, boss phase changes, ultimates.
  Dan can draw these (2D stills), and they need no rigging. Use them rarely so they stay special.

### Ideas 12/07 (Dan, not decided)
- **Attack heights (low / mid / high):** each enemy attack has a height, shown by its telegraph.
  - Low (sweeps, ground waves): jump over.
  - High (overhead swings, beams at head height): duck, or bob and weave.
  - Mid (thrusts, projectiles): parry or block, which feeds Mirror's "steal the move".
  - Precedents: Sekiro (jump the sweep, counter the thrust), For Honor (directional guard), boxing games (bob and weave).
  - Doable. The hard part is reading height from a top-down camera, so each height needs its own telegraph color and shape,
    plus a shadow under a jumping hero. Dodge-roll stays as the "always works but costs a cooldown" answer.
  - Could become the shared defensive layer for all classes; bob and weave also suits the Brawler.
- **Collapsing star timer:** behind each map's boss, a star is collapsing (the real terms: gravitational collapse, then supernova).
  It shrinks inward while sparks, dust and shards spray off its edges. Beat the boss and dive into the star before it implodes,
  and it becomes the portal to the next world.
  - Precedents: Majora's Mask (falling moon), Diablo 3 Greater Rifts and WoW Mythic+ (timed runs).
  - Suggested softening: the timer starts at the boss area, not on map entry. Missing it means the star implodes and you are
    thrown back out with your loot (retry), instead of losing progress. Beating it with time left gives bonus drops.
  - The visual is doable with the existing particle and shader system.
- **Star items, three tiers:**
  - **Stardust:** currency (already in the game, from salvage).
  - **Star shards:** temporary, used up (a timed buff, like PoE flasks or Diablo shrines). They spray out of collapsing stars.
  - **Star chips:** permanent, socketed into gear to grant a spell or power, like PoE skill gems, FF7 materia or Diablo gems.
    This also answers "where do skills come from?": you find chips in the world, which fits "learned in the world".
  - Naming clash to fix: the first quest's "star fragments" are quest items; rename one.

### Scope plan (to keep it finishable)
- **Release 1 = home world + 2 rifts + 4 classes + private online play.** Everything else is a later update.
- Build order: finish one rift fully (look, enemies, boss, story) before starting another; the first rift is the template.
- New ideas go in a "later" list, not into the current phase.
- Each phase still ends with a build Dan plays and judges (see the roadmap below).

### Decisions for Dan
- OK with the wishes theme and the four pillars?
- Is the hero a wish (yes/no/hidden twist)?
- First rift's dreamer and style?
- Brawler: keep it (a 5th wish, "to be strongest") or drop it?

## The four classes

| Class | Genre | Where fights happen | Skill expression | Status |
|---|---|---|---|---|
| **Vanguard** | Action (button pressing) | In the overworld, real time | Spell choice and timing, dodging, positioning, dash usage | **Playable (v0.2)** |
| **Brawler** | Fighting game | Separate battle screen | Correct inputs/combos, reading and dodging enemy attacks | Planned |
| **Elementalist** | Action caster | In the overworld, real time | Picking the right element mix for the moment | Spell graphics test (12/07) |
| **Fortune** | Action caster, gold and luck | In the overworld, real time | Building Luck and choosing when to spend it | Spell graphics test (12/07) |
| **Mirror** | Action, glass and reflection | In the overworld, real time | Reading enemy attacks; parry/reflect timing | Spell graphics test (12/07) |

**12/07 change (Dan):** the card Duelist and the monster-tamer Beastbinder are scrapped; Elementalist, Fortune and Mirror
are the choosable classes next to Vanguard. Brawler's place is open (Dan to decide). The overworld-utility and
separate-battle-screen notes below are from the old four-genre plan. Real spell kits come later; the current spells
are a graphics test of possible ideas (see "Class spell test" below).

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
- **Fortune / Gambler (name open, Dan 12/07):** built on luck. Higher base luck for drops and random events
  (shrines, champions, crits). Luck *builds up* like the "Fortune building" meter and can be *spent* on abilities
  that hit harder or roll better effects - bank it for a big moment or spend it often. Fits the star/luck theme.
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

### Loot, levels and inventory (phase 2 start, 12/07)
Code: `proto3d-real/loot.js` (pure data and dice, no 3D) + the loot/inventory sections of `main.js`.
- **Levels:** XP from kills (wisp 15, hollow 20, Warden 350), fragments (30) and the gate (50). Curve 50 -> 90 -> 136 -> ...
  so the First Star ends around level 5-6. Each level: +6% damage, +12 life, full heal, gold burst + "LEVEL N" title. XP bar above the skills.
- **Rarity tiers (star-themed):** Dull (white) 64%, Glimmering (blue) 27%, Bright (gold) 7.7%, Radiant (orange) 1.2%,
  Celestial (violet) 0.16%. Beams on the ground in the rarity color; Radiant/Celestial drops flash, shake and announce themselves.
- **Luck:** a Luck stat on gear multiplies every tier above Dull (and normal drop chance a little).
  **Bad-luck protection ("Fortune building"):** each drop that is not Bright+ adds 8% to the next one's odds; resets on Bright.
  Shown on the stat sheet so the player sees luck building.
- **Starstruck champions:** 12% of enemies spawn gold-lit, bigger, 2.5x life, 3x XP, always drop 2 Glimmering+ items.
- **Warden hoard:** first kill always drops a Radiant, plus 3 Glimmering+ and 40 stardust.
- **Items:** 7 slots (weapon, helm, chest, gloves, boots, amulet, ring), 15 bases with a fixed implicit stat, 10 random affixes
  (damage, % damage, life, armor, move speed, cooldowns, crit, life per hit, regen, luck). Item level = area level, so the far
  side of the map drops better gear.
- **Powers (Radiant/Celestial only): rule changes, not bigger numbers.** Twin Moon (slash echoes for half damage),
  Shattered Sky (Starbolt splits in 3), Comet's Wake (dash burns what it passes), Ember Heart (Nova heals per enemy hit),
  Gravewalker (kills reset Dash), Lantern of Fortune (+50% luck). This is the chase-item layer; more powers per boss later.
- **Inventory (I):** paper doll + 24-slot bag + stat sheet. Hover = tooltip with "if equipped" green/red comparison;
  click = equip/swap; right-click = salvage into **stardust** (Radiant+ needs a second right-click). Walk over loot to pick it up;
  click a ground label to walk to it. Labels stack so they never overlap.
- **Stardust** = the future crafting currency (reroll / upgrade / add a stat), not spendable yet. Vendor comes next.
- Walking into a wall or the map edge now stops the hero instead of running in place; clicking inside a rock walks to its edge.

### Class spell test (12/07, /proto3d-real/, `spells.js`)
Pick a class in the panel. E stays Dash for everyone. Everything is code-drawn (particles, light ribbons, a few meshes,
three shared lights), so it costs nothing and runs on weak graphics cards; Quality Low cuts the particle count.
- **Elementalist** (two-element fusions): Q Stormbrand (Fire + Lightning: lightning ropes coil and lock the target,
  it convulses, flames climb off it, arcs jump to the ground). W Glacial Arc (Lightning + Ice: chains through 3, ice
  spears burst up and hold them). R Eclipse (Light + Shadow: a shadow trails the light, drinks its trail and swells;
  the light hits first, then the shadow swallows the target in an eclipse and collapses). T Steamburst (Fire + Ice:
  burning ice spear shatters, bouncing shards, a venting steam cloud). G Solar Lance (Fire + Light: an engraved circle
  burns in, then a column of sunfire).
- **Fortune** (gold): Q Gilded Volley (5 spinning coins curve in; Lucky hits), W Midas Ray (charge, then a beam that casts
  the target in gold and holds it), R Orrery (brass astrolabe rings spin and lock; spends all Luck; Golden Ruin / Starfall /
  Tarnish, better odds with more Luck). Luck meter above the XP bar.
- **Mirror**: Q Mirror Ward (7 glass panes form a shield; enemy spells that hit it turn silver and fly back; panes are
  flung forward when it ends), W Glass Step (blink, leaving a glass copy that shatters), R Prism Lance (beam that splits
  into refracted beams; stronger after a reflect).
- Every hit has weight: knockback that slides to a stop, a stagger lean, brief hit-stop on big impacts, camera shake,
  and the caster rocks back on release. Stuns hold enemies in place (bosses ignore stuns and knockback).
- **Dan's Mirror idea (later):** parry or slash an enemy's attack/projectile at the right moment and it becomes a stronger
  version of that move, maybe via class items (mirror sword / mirror shield). Needs a readable parry window: e.g. a ring
  that closes on the attacker or a flash on the incoming projectile (like Sekiro / Batman Arkham counters), not a
  button prompt. The Ward already reflects projectiles; a timed parry is the next step.

### Gear changing the character's look (later)
Like WoW: each equipped item swaps or adds a mesh on the character (helmet, shoulders, chest, weapon). Medium difficulty,
not hard: it needs a character model built for it (separate parts that share one skeleton) and one model per item look,
plus color/material variants for rarities. The art is the big cost, not the code. Plan: decide the final art style
first, then build the hero as swappable parts.

### Balance (later, open)
Overleveling: common fixes are XP/drop falloff against low-level enemies (WoW grey mobs), level-scaled zones (newer WoW,
Elden Ring style keeps fixed zones), or a level cap per area. Damage math today: base x level x gear %, armor = armor /
(armor + 60). A spreadsheet of "time to kill" per area is the usual tool. Decide later; nothing locked.

### Saving: options to discuss (not built yet)
How big a save is (items are stored compactly: base, rarity, item level, affix ids + values):
- One character: ~7 KB now (31 items + quest flags); ~25 KB with a 100-slot stash later; about a third of that compressed.
- 3 characters per player, worst case ~75 KB. 1,000 players ~75 MB; 10,000 ~750 MB; 100,000 ~7.5 GB.

| Option | Cost | Good | Bad |
|---|---|---|---|
| A. Browser storage (localStorage) | Free, no server | Instant, works offline, ~5 MB per site (room for ~100+ characters) | Lives in one browser on one device; clearing browser data deletes it; easy to edit (fine single-player) |
| A+. Same + "export save code" | Free | Copy a text code to back up or move to another PC | Manual |
| B. Free cloud database (Supabase / Firebase free tiers) | Free up to limits (roughly 0.5-1 GB storage; daily write caps) | Login, any device, survives cleared browsers | Accounts, privacy and security work; free tiers have caps (and Supabase pauses idle projects); past a few thousand active players it costs money |
| C. Real game server (co-op, trading, shared world) | Monthly hosting, always on | Concurrent players, trading, anti-cheat | Big rewrite: the server must own loot and combat, or trading gets cheated; ongoing cost and upkeep |

- **Concurrent players change everything:** single-player can trust the browser; the moment players trade or share a world,
  the server has to roll the loot and check the fights. That decision should be made before chapter 1 grows big.
- **One account on two devices:** needs a version number on every save so an old device can't overwrite newer progress.
- **Recommendation:** build A + A+ now (versioned save format, autosave, export code). Keep game rules in pure modules
  (like `loot.js`) so they could run on a server later. Add B only if the game gets shared. Avoid C unless real-time co-op becomes
  a core goal; cheaper social features (leaderboards, sharing a build code) give some of the fun without a server.
- Open questions for Dan: single-player forever, or co-op/trading someday? Is losing a save to "cleared browser data" acceptable
  with an export code as backup? Should death cost something (stardust, durability) or stay free?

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
5. **Real class kits** for Elementalist, Fortune and Mirror (replacing the 12/07 graphics test), plus the first rift (see "Strategy v1").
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
- 2026-12-07: Phone controls tried and reverted (PC-first). Clicking an NPC or the Talk prompt talks.
- 2026-12-07: Phase 2 started: levels, 5 star-themed rarities, luck + visible bad-luck protection, Starstruck champions,
  item powers as chase items, inventory with comparison tooltips, stardust from salvage. Saving: options written up, not built.
- 2026-12-07: Online direction: cross-device saves + multiplayer at launch, all on free tiers. Private worlds (Diablo/PoE
  style, invite-only parties of ~1-4), not one shared world. Leaning: Supabase (login + saves) + Cloudflare Durable Objects
  (one object per private world) + nightly backup via GitHub Actions. Not built yet; no export codes.
- 2026-12-07: Classes are now Vanguard, Elementalist, Fortune, Mirror (Duelist and Beastbinder scrapped; Brawler open). Spell graphics test in spells.js, playable in the quest map.
- Next up: Dan plays the loot loop; then the saving decision, a vendor/crafting use for stardust, and a skill-tree or learned-skills plan.
- 2026-12-07: Strategy v1 drafted (wishes-on-stars theme, 4 pillars, rifts with their own art styles, Persona-style splash art, Imbalance meter). Draft until Dan approves.
- 2026-12-07: Imbalance meter parked. New ideas logged: attack heights (jump/duck/parry), collapsing-star boss timer and portal, star shards (temporary) and star chips (socketed spells).
- 2026-12-07: docs/GAME-PLAN.md written: pitch, experience goals, revised pillars, loops, systems map, combat heights, release-1 scope, milestones M0-M6, sourced review. Draft until Dan approves.
- 2026-12-08: DESIGN-PRINCIPLES.md written (22 sources, most read in full, each with what it means for us). GAME-PLAN gained an engineering strategy (data-driven content, simulation separate from rendering, in-game tools). Dan's vision: PoE-level ambition with Claude as the programming team; wants strategic as well as tactical help. Ideas from principles to discuss: posture bar on elites/bosses, re-slottable chips, reactive NPC lines after failed dives, companion cue for exploring.
- 2026-12-08: Dan asked about telegraphs. Live now: one red ground shape that fills up (enemy swing, boss cleave/slam). Proposal (not decided): shape = where, fill = when, color = height (low/mid/high); mid/high also glow on the weapon. Dan will test the live build before more combat code. Dan agrees decisions beyond classes + chips are thin (needs levels/stats/skill trees); story still open, more brainstorming to come.
- 2026-12-08: Dan: pillars must be shared by every player, not class identities. Reworded 'Read it, beat it' -> 'Every attack is readable' (windups + dodge for all; parry stays Mirror's unless shared) and 'Luck you can see' -> 'Loot worth chasing' (Luck meter stays Fortune's unless shared). Shared parry / shared luck = open decisions. Pillars still unconfirmed.
- 2026-12-08: Dan corrected the record: his ideas = star shards (temporary bonuses) and star chips/pieces (slot into gear to learn spells or power-ups). Stardust as currency was Claude's addition in the 12/07 loot test; its role is open.
- 2026-12-08: Dan noted rifts and the collapsing star are known concepts (other worlds, timed challenges). Agreed; close prior art: Psychonauts (entering minds, each with its own style), Kingdom Hearts (worlds in different styles), Majora's Mask and Mythic+ (timers). What sets the game apart has to come from the combination, theme and execution; still open.
- 2026-12-08 (Dan's direction): all class identities unique; attack-height reading is a keeper; story = universe's balance crumbling because stars took too many wishes (explains a pixelated hero if chosen); look = serene mature moonlit 3D world + traditional strongly contoured paper art. Rifts/dream worlds/dreamers NOT decided (Claude's proposals only). Recorded as section 0 of GAME-PLAN.md.
- 2026-12-08: Dan's art aim: heavy black ink outlines or Persona-style graphic art; Demon Slayer animation as aspiration. Claude's proposal (not decided): ink-outline shader over the 3D world; characters/bosses from Dan's drawn parts (cutout rig, Darkest Dungeon style) or drawn sprite sheets in 4-8 directions (works because the camera is fixed); spells = Dan's hand-drawn flipbook frames + code particles; Persona-style cut-ins and UI straight from Dan's drawings. The Warden looked chunky because Claude rebuilt the sketch from code boxes/cylinders with no outlines. Offered 2 small tests: outline shader on the current map, and one drawing as a cutout.
- 2026-12-08: Dan's art plan (leaning): test a cut-out rig first; if he doesn't like it, use drawn frames. Likely drawn frames only for spells, bosses, cutscenes, splash cut-ins and portraits. Warden sketch can't be used as-is for a rig (parts not drawn separately); a test needs a layered redraw.
- 2026-12-08: Ink Warden built (c8949a2, local only): Dan's actual drawing photo cleaned in-browser into black ink + flat fills (1050x1660, every hatch kept), shown as a camera-facing cut-out on the boss with gentle mesh warp; the 3D rig runs hidden for hits. Dan's priority: crisp, high-contrast, detailed linework that stays intact in movement, over poses. Not pushed: the drawing would become public; waiting on Dan's OK.
- 2026-12-08: Dan clarified: he wants a boss Claude creates in his style, animated seamlessly, not his drawing pasted in. No hatching needed: graphic, dark, high-contrast shading (heavy black shadow, light only on abs/upper chest). Built 'Graphic ink 3D' Warden (inkstyle.js): hard two-tone shader (black shadows, a narrow lit band from a top-front key light), thin black contour outlines, all on the existing animated 3D rig. Ink drawing cut-out button hidden until Dan OKs publishing his drawing. Dan may draw a reference in this shading style later.
- 2026-12-08: Stormbrand look test: 'Spell look' switch (Current / Pro / Ink) in the panel. Pro (stormfx.js): noise-shaded fireball that burns away with a hot rim, fire trail, tapered branching lightning, streak sparks, rock debris, cooling cracks, smoke column. Ink: hard-edged toon fire with black outlines, inked bolts, B/W impact frame, speed lines, outlined smoke, ink splat. Same damage/timing. Dan then asked for BotW-like loose, dynamic hero animation (OK to redesign the hero model).
- 2026-12-08: Dan: hero too stiff and blocky, wants Breath of the Wild looseness (OK to redesign the model). Code-built hero now has procedural locomotion (distance-driven stride, springs for lean/rock-back/bank, lagging arms/head/cape, idle breathing/weight shift/glances, footstep dust, 0.1 s acceleration). Added 'Hero: Mocap test' - a skinned Mixamo mannequin (three.js sample X Bot, loaded at runtime from GitHub, not copied into the repo) with motion-captured idle/walk/run blended by speed, plus the same procedural layers. Finding: real looseness needs a skinned model + captured animation; primitive blocks can't get there. Path: VRoid Studio (free, anime-style) or Blender model + Mixamo (free) animations, procedural layers on top. Dan also asked graphics limits vs remake-level visuals (answered in chat: art assets, baked lighting, post FX, WebGPU, engine switch).
- 2026-12-08: Hero model tests: 'Mocap wanderer' = the X Bot mannequin's skinned body + capture, dressed as the wanderer with gear hung on its bones (hood, mantle, cape with speed sway, pauldrons, vambraces/greaves/boots aimed along each bone, belt, leather strips, tabard, sword on the back). 'Real model (sample soldier)' = a fully textured Mixamo character with captured idle/walk/run. Both load from three.js's GitHub only when clicked (not stored in this repo). This is the big-game pipeline in miniature: skinned body + mocap + outfit on bones + procedural layers. Next options offered to Dan: baked lighting + post-processing pass (doable now), real hero model via VRoid/Blender + Mixamo.
- 2026-12-08: Dan open to moving dev to his own PC for bigger graphics jumps. Claude's recommendation: yes - Blender (free, scriptable headless: modeling via Python, auto-rigging to the mocap skeleton, Cycles lightmap baking), a real GPU for fast tests, local image-to-3D (drawing -> mesh) models. Baked lighting not done yet (placeholder map, needs lightmap UVs; better baked in Blender on a GPU PC). Pending: Dan's PC specs (GPU).
- 2026-12-08: HANDOFF.md written + test harness copied to tools/test/ so a session on Dan's PC can pick up.
- 2026-12-08: Ink cut-out now shows the two oval gaps between the arms and the body (Dan spotted them filled in). First Blender pass (tools/blender/warden.py: metaball muscles, mask, horns, spikes, rocks, loincloth; ink render with Freestyle lines) - Dan: 'looks very unprofessional; I want it better than any other boss, graphics and art-wise'. Claude's honest view: scripted modeling won't reach top-tier boss art; that needs sculpting by a skilled artist (Dan, a hired artist, or AI image-to-3D from Dan's drawing + cleanup). Portable Blender 4.5.17 LTS sits in C:\bl on the VM (delete when done).
- 2026-12-08: Blender Warden ceiling attempt (tools/blender/warden.py): proportions measured off the drawing and checked by overlay; Dan's own pen lines projected onto the 3D form from the front; renders in ink style and moonlit with ember cracks. Verdict (Claude): much closer to Dan's art than code primitives, still clearly below PoE/Hades/BotW boss art - anatomy and silhouette from scripted blobs are the limit; a sculpt (Dan / artist / AI image-to-3D) would be the jump.
- 2026-12-08 (post-compaction catch-up, Dan's exact words): art: "probably something like heavy black ink outlines, or something like persona's graphic art"; "even something like demon slayer, with beautiful animation, is an aspiration of mine"; "i don't care as much for the poses as having the contrasted, detailed muscle-y traditional contoured dark and thin lines drawings" and "making sure the linework and crispness is seamless in animations and movement". Verdicts: hero "way too stiff", "stiff and blocky even while still", wants a real look not the "wooden-figure-looking skeleton"; Blender Warden "very unprofessional". Graphics benchmark Dan named: the Ocarina of Time Switch 2 remake.
- 2026-12-08 (Claude's answers in chat): an image-to-3D GPU is needed only to CREATE models, not for players to run the game. Claude suggested a personal Claude account on Dan's PC to keep the game separate from work. Dan's current workflow: RDP into the work VM, run the .bat that opens Claude Code, then use the Claude desktop app.
- 2026-12-08: Dan's first AI image-to-3D test (Meshy, shape only - no texture, no smart topology; the free plan blocks the GLB download, so Dan will retry on Hunyuan3D): a new boss from another of Dan's (colored) drawings - horned skull mask, long hair, spiked hunched back, muscular arms, jagged blade. Dan's idea: the bottom half is smoky, ever-changing material. Result came back shape-only (no color). Claude's view: anatomy/silhouette far beyond the scripted Blender Warden. Plan (Claude's): cut the mesh at the waist, drop the pedestal, replace the legs with a live smoke shader, ink-shade + outline the top half, rig it for animation.
- 2026-12-08: Second AI test, Hunyuan3D-2 free Hugging Face page (shape only; texture unavailable there): 1.26M faces but lumpy, mushy face and blade, broken bits around the smoke base. Dan + Claude agree it is clearly worse than Meshy. Next to try: Hunyuan 3D Studio (Tencent's newer models, reported ~20 free generations/day at launch) and Tripo (free plan reportedly allows GLB download).
- 2026-12-08: Third AI test, Hunyuan 3D Studio global site (free, with texture): 1.5M faces + 4K color/normal/roughness maps. Best so far: Dan's purple skin, ink linework and blood carried into the texture; skull mask, horns, spikes, muscles read well. Weak spots: back and sides guessed (plain), a solid base slab, smoke turned into flat sheets, blade thin. Tripo was out (exports paywalled, models public). Source file kept OUTSIDE the repo at C:\Projects\models\smokeboss_hunyuan.glb (92 MB; Dan's art, unpublished).
- 2026-12-08: Smoke Wraith test built (smokeboss.js + tools/blender/smokeboss.py): Dan's Hunyuan model cut at the waist, slimmed to ~166k faces, skinned to a 14-bone skeleton (spine, neck, head, both arms, blade), 2K textures, 8.8 MB GLB. In the fight it stands in for the Warden (?warden=smoke), driven by the Warden's poses through per-joint springs (lagging forearms/hands, hunch, breathing, head tracks the hero, flinch). Lower half = live smoke: two dense purple cores + two pale lilac mists (Dan: the first purple-only smoke looked small/unfinished; pair it with lighter smoke), a mist pool on the ground, drifting puffs that trail when it moves. Dan kept the AI colors (no ink shading). Fixes on the way: glTF splits vertices at UV seams (import with merge_vertices) - without it the cleanup deleted the back spikes (Dan spotted the holes). The GLB is NOT committed (Dan's art); the panel button stays hidden until Dan OKs publishing. Dan asked about finger joints: possible (claw curl bones), but fluid motion comes mostly from how joints are driven (springs, overlap, timing), not their count.
- 2026-12-08: Dan OK'd publishing the Smoke Wraith model (art/smokeboss.glb, made with Hunyuan 3D from his drawing). Panel button 'Smoke wraith (AI)' is live. The Warden drawing (art/warden-sketch.jpg) is still unpublished.
- 2026-12-09: Dan's first A-pose test (Hunyuan 3D Studio, 'Standardized A-pose' on, 500k faces) from a mob-enemy drawing (black body, white eye, darker pupil): a hooded, ribbed shadow creature, arms raised with claws, legs apart - rig-ready shape. The FBX export has no color (shape only) and lies on its back in Blender (rotate +90 deg X). Source kept at C:\Projects\models\mob_apose.fbx (unpublished). Next: Texture Painting for color, then Hunyuan's own Bone Binding / Animation Effects or Mixamo.
- 2026-12-09: Dan clarified the mob: a slime homunculus, half-humanoid (not a hooded figure). Textured + retopologized version (6k faces, black body, pale eye) at C:\Projects\models\mob_textured.fbx. Hunyuan Bone Binding fails with HTTP 524 (server timeout); next try Mixamo (No Fingers skeleton). Claude's idea for the slime: base walk/attack from mocap + a wobble/squash-stretch/drip layer in code.
- 2026-12-09: Retarget test (tools/blender/retarget_wraith.py): the slime's Mixamo idle + heavy zombie attack played on the hunched smoke wraith with no remodel (each Mixamo joint's turn since the clip's first frame, applied on top of the wraith's own pose, turned to its facing). Result: works - idle subtle, heavy attack reads clearly (rears up, slams down, recovers); the wind-up over-stretches the torso into a tall column (tone down spine/hips). Dan's death clip added to the slime (7 moves). Slime look rebuilt per Dan: wet black clear-coat gloss, stronger wobble, stretching drips + splats, death clip falls back and a domed, ragged, shiny puddle wells up under the hips, body sinks in. Not pushed yet (VM test pending).
- 2026-12-09: Slime mobs pushed as opt-in (panel Mobs: Slime homunculus, or ?mobs=slime; classic hollows stay default). The VM's CPU-only browser could not finish a test past the first slime death (minutes per frame after the death starts), so Dan tests it on his laptop's GPU first; watch fps when one dies.
- 2026-12-09: Fixes from Dan's playtest: slimes snapped backwards each walk cycle (root motion locked on the wrong axis - now uses the hips' resting up axis); the Mocap wanderer ran backwards (X Bot already faces +z; only the sample soldier needs turning). Smoke wraith now plays Mixamo moves retargeted onto its own hunched rig (Dan OK'd the test): a breathing idle under the springs, and the heavy zombie attack on its Slam, timed so the blade lands as the slam's windup ends (spine/hips turns softened so the wind-up no longer stretches into a column).
- 2026-12-09: Dan: delete the old pages. Removed the 2D Phaser game (root index.html, js/, assets/, tools/embed-assets.sh) and the first 3D test (proto3d/); they stay in git history. The site root now redirects to proto3d-real/. README rewritten for the 3D game.
- 2026-12-09: Dan: the wraith's death rolled/spun. Replaced the scripted kneel with the slime's Mixamo death retargeted onto the wraith (keeps more hips/spine turn so it really goes down), played over the boss's 3 s dying while it sinks into the smoke.
- 2026-12-09 (catch-up after compaction): AI model pipeline chosen = Hunyuan 3D Studio global (free, ~100 uses/day, with texture). Meshy (GLB download needs a subscription) and Tripo (exports paywalled, models public) are out; Dan pays nothing. Its 'Standardized A-pose' toggle makes any character humanoid (it gave the hunched smoke wraith legs), so use it only for humanoids. Mixamo flow: upload a clean mesh-only FBX (else "unable to map your existing skeleton"), No Fingers skeleton, first clip With Skin, later clips Without Skin, FBX download (not "Send to Aero").
- 2026-12-09: Hero drawing for AI-to-3D (Claude's proposal; Dan asked "should the hero just be naked? and draw gear separate?"): draw a base body in a tight base layer, then gear pieces traced over it in the same pose; A-pose, all five fingers spread, front + side + back views, light shading, weapon drawn separately. Plan: base body first, then one test outfit. Dan has no straight-on full-body drawings yet, so he will redraw.
- 2026-12-09: Non-humanoid motion (answered in chat, Claude): other games hand-key odd bodies, put performers in rigs/suits, or drive motion procedurally; for us: retarget human capture onto custom rigs (proven on the wraith), plus video-to-mocap (Rokoko Vision / DeepMotion free tiers) for Dan's own motion.
- 2026-12-09: Slime attacks (Claude's design, tied to Dan's attack heights): a quick swipe plus a heavy overhead; every third attack is heavy (longer windup, more reach, 2x damage, camera shake).
- 2026-12-09: Wraith animations now: captured (Mixamo, retargeted) idle, slam, death; still scripted springs: roar, cleave, volley, hover, hit flinch. Offered Mixamo picks: Zombie Scream / Mutant Roaring (roar), Mutant Swiping (cleave), a two-handed cast (volley); reuse the slime's hit reactions. Waiting on Dan.
- 2026-12-09: Skillshots (Dan: "make them skillshots, no switch"): nothing locks on any more. Projectiles fly straight along the aim and hit the first enemy or wall they touch (can miss); Glacial Arc's bolt takes the first enemy on its line before forking; Solar Lance / Orrery land at the cursor clamped to range; Gilded Volley is a straight 5-coin fan; reflected spells go straight back. Hold a skill key to see its reach on the ground (lane / cone / ring / range ring + landing circle), release to cast; Dash still fires on press. Spell speed test in the panel (100/80/65%, default 80%, ?speed=) scales projectile travel only.
- 2026-12-09: Boss intro camera: depth of field now focuses on the cutscene subject (the wraith was blurred), and the shot frames the wraith's chest/head instead of a fixed point on the Warden's root.
- 2026-12-09: Item pickup feel: drops arc out tumbling, bounce twice, kick up dust; the rarity beam rises after landing. Dan's idea: a colored circle under each item whose size shows its footprint (weapon biggest, ring smallest). Hover lights the circle/label and changes the cursor (browser hand until Dan draws cursors). Pickup: item lifts, zips into the hero, a token flies into the Bag, the Bag pulses in the rarity color, a "+ name" feed line appears. Next (Dan): item models via the AI pipeline, hand-drawn cursors (neutral / pick up / attack / talk / aiming; 64x64 PNG + click point).
- 2026-12-09: Dan on the pickup effects: "we may have done over-effects for the items - it may be that simpler is better"; revisit after his playtest. HUD/bag: 3 directions mocked up for Dan to pick (A Waning Moon: life as a moon shadow over the portrait, star-count rarity; B Ink and Paper: brush-stroke life, inked portrait card, seal-stamp tooltips; C Constellation: 10 life stars). Claude's lean: B + A's star-count rarity. Not built until Dan picks.
- 2026-12-09: Dan picked HUD direction A (Waning Moon), built in game: bottom-left moon portrait (placeholder bust until Dan draws one), a shadow slides across it as life drops, a life number under it (Dan wants the number visible), XP as a starlight ring, level badge, low-life pulse; skills are round sockets on a shallow arc joined by a faint line, cooldown dial + a glint when ready; round Bag socket bottom-right; tooltips restyled moonlit with rarity as a star count (Dull 1 ... Celestial 5) as well as color. Dan liked C's stars visually but not functionally (prefers bottom-left HP + number). Still to do (Dan): polish pass; decide how stats work so item stats make sense and don't copy other games' look.
- 2026-12-09: Spell look pass (Dan: "add some definition and/or layer with a few more colors"), done at the shared level so every spell gets it: particles and lightning/beam strips are layered (white-hot centre, the color, a deeper same-hue edge); fire mixes gold-white and crimson tongues into the orange; lightning sparks partly cool to violet; spell heads (glowBall) get a hot inner core, deeper halo and a faint dark ring behind them; every shockwave gets a dark ring just outside the glow so blasts have an edge against the bloom. Result vs before (Medium quality): more color, less white blow-out. Golden Ruin (Orrery's big outcome) still blows out - tune if Dan wants.
- 2026-12-09: Attack heights built (Dan's idea). Keys (Dan): Space = jump (works anywhere, also while running), Z = duck/bob-weave, B = block/parry. Every enemy blow has a height: telegraph color (orange low, gold mid, violet high; red = no height, just get out) + a cue over the attacker ("LOW Space" / "MID B" / "HIGH Z"). Hollows/slimes cycle mid, low sweep, high overhead (the slime's heavy slam), mid; the Warden's cleave is a low sweep; missiles are mid; the slam stays a get-out area. Jumping clears low, ducking clears high, holding B takes 30% from mid. Parry (Dan): rare - 30% of mid blows show a parry bar over the attacker; its marker reaches the centre notch as the blow lands; pressing B in the bright stretch just before = perfect parry. Dan: "it should feel satisfying to perfect parry; animation wise and gameplay-mechanic wise" -> freeze + slow-mo beat, white flash, gold shockwave + sparks, a deflecting sweep pose; attacker reels 1.4 s; next hit within 1.6 s is a Riposte (x2.5); all cooldowns -1 s. Placeholder animations (code hero poses, mocap squat) until captured clips.
- 2026-12-09 (Dan, not built yet): parry is probably a class unlock around level 10. Mirror's perfect parry steals the move as a temporary new button/spell (~5 uses, replaced by the next perfect parry). For ordinary mobs the stolen move depends on the mob - Dan's example: parry a slime -> a mirror appears in front of you and a slime arm slings out of it and slams/punches the enemy, dripping slime. Dash may go away; each class likely gets its own movement spell. Dan wants good animations for jump/duck/block (Mixamo clips next).
- 2026-12-09: Dan: mobs feel too easy -> "Enemy damage" panel row (x1 / x1.5 / x2, default x1.5, ?dmg=); Starstruck champions (the gold-glowing mobs: 2.5x life, always drop 2 items) now also hit 1.3x harder. Dan: later most enemies get only one or two attack heights; slimes keep all three for now. Red telegraph = no height, every answer fails, only leaving the area (or Dash) works. Pace: so far only spell travel speed is slowed (80%); a whole-game pace test (run speed, enemy speed, windups) is offered, not built.
- 2026-12-09: Defense rework (Dan): Z and B can't be held or used together. Z = one timed bob-and-weave (0.6 s: dip, weave to one side and back, rise) then a 0.5 s cooldown. B = a single parry tap: on a parry-bar blow, pressing just before the marker hits the centre = perfect parry; any other B that lands while the blow hits takes 40% off; 0.6 s before the next B. Jump gets a 0.25 s landing recovery. Test: timed answers mostly avoid; spamming every key mostly gets hit. Also fixed: one game clock - hit-stop and the parry slow motion now pause/slow enemy wind-ups, cooldowns and timers too.
- 2026-12-09: Dan: multiplayer can't freeze the whole world -> plan: hit-stop becomes visual-only and local (the simulation keeps running), parry slow motion stays solo-only with a local effect in co-op; do it as the first step of separating game state from drawing. The single game clock stays (it becomes the shared game time).
- 2026-12-09: Dan doesn't like the ink grading; he prefers the world as it is (no ink/outline pass over the environment).
- 2026-12-09: Telegraph vs spell colors (review item 3): enemy warnings now have their own shape language - a dark outline, a bright rim that pulses faster as the blow nears, drawn after all spell marks and lifted above them (still depth-tested so bodies hide them). Player ground marks are soft glows at 65% brightness; Solar Lance and Orrery circles moved from gold to pale tones (gold on the ground = MID).
- 2026-12-09: Content-as-data, step 1: proto3d-real/data/combat.js (hero, Vanguard kit, heights, jump/duck/guard/parry), data/enemies.js (enemy stats, ATTACKS patterns per enemy, boss numbers), data/world.js (places, paths, fragments, PACKS, boss adds, rewards). Hollow/slime attacks now come from the ATTACKS list (height, windup, reach, arc, damage, recover, parry, slime heavy variant). Same behavior, verified by the scripted fight. Next steps: boss attacks as data, items/affixes already data in loot.js, then split main.js into modules and separate game state from drawing (visual-only hit-stop).
- 2026-12-09: Keys (Dan): Space = jump, B = parry, V = duck/weave (thumb reach with three fingers on Q-R); Z dropped.
- 2026-12-09: Refactor steps done: (1) boss moves as data (data/enemies.js BOSS + BOSS_ATTACKS: cleave/volley/slam/roar, phase 2 numbers, pick order); (2) first modules split out of main.js: gfx.js (shared materials), telegraph.js (enemy warnings), aimview.js (skill aim preview), defense.js (jump/duck/parry/riposte + stance), cues.js (height cues + parry bar); (3) simulation vs presentation clocks per frame: update(simDt, viewDt). ?shared simulates a shared world: the simulation never pauses, hit-stop only holds the view, no parry slow motion. Solo unchanged. Still in main.js (next splits): hero + animation, enemies AI, boss, loot drops, HUD, world building, camera.
- 2026-12-09: Hub town v0 (Dan's idea: a home base like Orgrimmar but PoE/Diablo-style outdoors, dark brick, four portals to the North/East/West/South stars whose balance you restore). Built: hub.js + data/hub.js, far east in the same world (no loading; portals fade and move you). Square of wet brick (Poly Haven CC0 brick_pavement / castle_brick_07, puddle shader), 8 box buildings with doors and lit windows, star dais with statue and floating star, 8 lanterns (4 real lights), 4 brick-arch portals (North = the first map, others dark), Stardust Merchant (stardust sink: pay for a random item of a chosen slot at your level, luck applies), Stash (24 slots, click to move bag <-> stash). Game now starts in the hub (?map=ruins starts at the camp). A home portal sits by Lumen's camp. Dan's verdict on the look: "does not look professional enough, it looks like flat pieces placed" - art path to be decided (options in chat).
- 2026-12-09 (Dan): when the boss dies a portal to the hub opens; you click a portal and a prompt appears. Built for every portal: click (or F beside it) -> "Travel to X? Travel / Stay"; clicking from afar walks there first; walking into the veil does nothing. Rift portal (Dan's look): ring with four star points, orbiting sparks, a streaky glimpse of the hub inside, shuddering; opens where the Warden falls.
- 2026-12-09 (Dan's brainstorm, not built): use this map to test the collapsing-star timer. Lumen wished for a hero - us; we spawn into a world that shakes, cracks and rumbles; Lumen says the way out is the portal past the guardian, opened by star pieces: the 3 pieces open the gate to the Warden, the Warden drops the 4th that opens the portal. The world shakes now and then, cracks spread in the terrain, maybe a timer top-right. Portal: four star points, rotating sparks, WoW-like but more detailed/rumbly, a blurred streaky view of the hub inside.
- 2026-12-09: Asset licensing check: Poly Haven = CC0 (fine to sell). Mixamo = royalty-free in commercial games if embedded (no redistributing raw files). three.js = MIT; Google Fonts = OFL. The X Bot / sample soldier are Mixamo models loaded from three.js's GitHub (would need bundling in a release). RISK: Hunyuan 3D outputs (smoke wraith, slime): the open model's community license excludes the EU, UK and South Korea and has limits; reports say the hosted global site marks content "for reference only". Treat Hunyuan models as prototypes until the terms are confirmed by Dan (not legal advice); alternatives with clear licenses: TRELLIS (Microsoft, MIT, runs locally on a GPU), paid tiers of Meshy/Tripo, or hand-made models.
- 2026-12-09: Dan: trees cluttered the screen near the left/right/bottom edges. Now (like PoE/Diablo): (1) level design - border trees south of the play area are short stumps-height firs, trees within ~9 m beyond the side edges are a third thinner and much shorter; (2) a Diablo-style wide cutaway - anything taller than ~1.5 m between the camera and the hero (south of him, within ~9 m to either side) is dithered away to stumps; (3) the existing close oval + silhouette stay. Dan's art choice for the hub: option 1 (a detailed building kit built in Blender) + 3 (free models from anywhere with usable licenses), more fleshed-out shiny bricks.
- 2026-12-09: Hub art pass (Dan: option 1 + 3, "make the hub look way better - reference professional hubs", "floor too flat ... runescape-y", "the way the architecture is set down"): building kit (tools/blender/hubkit.py -> art/hubkit.glb: 4 houses with stone plinths, quoins, brick ground floors, jettied timber-framed plaster upper floors, tiled gable roofs with ridge/chimney, framed windows with shutters, arched doors, wall-lamp brackets; a carved portal arch) with Poly Haven CC0 textures (castle_brick_07, granite_wall, grey_plaster_02, dark_wooden_planks, grey_roof_tiles, brown_planks_05) + CC0 props (crates, table, jug, pot, planters, potted plants, benches, iron gates; Poly Haven's barrels are oil drums, dropped). Layout v2 like PoE towns / Diablo IV's Kyovashad: compact square walled by 16 houses, portals at four street ends with braziers, banners, merchant awning, chimney smoke. Street: parallax occlusion mapping from the brick scan's height map, mossy/dirty mortar, AO, patches of old cobbles, large colour drift, puddles. Houses sit on raised flagstone sidewalks with granite kerbs, grime and mossy rubble at the corners. Houses on the camera side dither away (cutaway). Forest mist hidden in the hub; thinner fog there; hub lights only exist while you are in the hub. Dan's star lamps: a lamp post taken apart - open iron cage, a star of light inside, the cap floating and slowly bobbing above.
- 2026-12-09 (Dan, to brainstorm later): focus more on UTILITY than other games - abilities have real-world effects in the overworld/terrain, so players can be more flexible (e.g. freeze water to cross, burn thorns, lift/blink to ledges, light dark areas).
- 2026-12-09: Dan: "make the bricks look better, and add a slight rained-on shine to each brick". Street and brick walls are now physical materials with a clear-coat water film that follows each brick's normal map (lamps and braziers glint off every brick; the stone under it stays matte); the film is thicker and glassier in the mortar and puddles. Brick-size colour variation on all wet stone; brick walls get darker, glossier rain streaks running down. Deeper brick relief (normal scale up).
- 2026-12-09: Hub v3 (Dan: go with 1-6 of the hub review; townsfolk wait for his models; working spaces generic until he decides): 8 house variants from the kit (balconies, outside stairs, lean-to sheds, dormers, plaster patches, sagging ridges, slight leans, roof moss), irregular layout (each house a few degrees off square, uneven spacing), a raised cobbled terrace with a retaining wall, coping and four stair flights (the hero walks up: ground height per point, click-aim follows it), skyline: town wall with towers all round + an observatory star-tower with a turning armillary of light as the landmark, window/door light pooling on the street, ground story (gutters + grates, mud, cracks, leaves, weeds, cart ruts), a generic market row + a well, the north braziers' light casts real shadows. Kit is Draco-compressed (lib3d now vendors three r149's DRACOLoader + decoder): 13.8 MB -> 1.6 MB.
- 2026-12-09 (Dan): wants the first map improved the same way: elevation, irregular layout, maybe one star fragment up a hill in a raised clearing, more lighting variety, shine and shadows. Queued after the hub. Dan's goal: reach the detail of PoE's towns and modern ARPG towns (reference shots shared 12/09: big individual stone slabs, hard torch shadows, non-repeating texture detail, grass and flower beds) - keep iterating.
- 2026-12-09: Hub iteration toward Dan's PoE/modern-ARPG references: street now Poly Haven's large irregular stone blocks (cobblestone_large_01) with parallax depth + AO, brick patches; firelit balance in the hub (moon dimmed to 0.7, braziers 3.4/15 m, lamps 2.2/13 m, window spill brighter); wet film toned down (PoE's stones stay mostly matte); terrace in wet old cobbles; north braziers cast shadows.
- 2026-12-09: First map (Dan: same concepts - elevation, irregular, a fragment up a hill, lighting variety, shine, shadows): terrain height (data/world.js HILLS + EDGE_ROLL; terrainAt in main.js) - the ground mesh, trees, scattered plants, placed models, enemies (hollows walk the slopes, wisps float above them), fragments, drops, telegraphs, spells (projectiles at chest height over hills, marks on slopes), clicks and the camera all follow it. The east fragment now sits on a 2.4 m raised clearing with rock outcrops round its slope, stepping stones up the west side, three standing stones and a cold blue shrine light; the forest beyond the edges rolls up into hills. Lighting variety: the campfire casts real shadows, silver light by the west fragment's pool, dark reflective puddles along the road and clearings, the cobbled road and plazas have the rain film.
- 2026-12-09 (Dan's laptop playtest): two "page not responding" freezes; the screen froze when the Smoke Wraith died while Eclipse was in flight; defense timings "too high" and the keys (Space/B/V) "didn't feel as natural as I hoped". Fixes: the hub's lights are no longer added/removed on travel (a light-count change recompiles every material in the game at once) - they are dimmed instead; the two shadow-casting fires' shadow range is limited to 14 m (the default 500 m re-rendered the whole forest six times a frame); every shader (incl. the spells' on-the-fly materials) is compiled during loading, and the building kit's when it arrives.
- 2026-12-09: Dan: defense timing "too strict / too hard" -> windows widened (parry 0.3 s, block 0.5 s, duck 0.75 s, jump clears low blows from 0.15 m). Keys: Dan is "not sure if I want to keep them" - unchanged for now (Space / B / V); options offered: right-click parry + Shift duck, Shift/Ctrl/Space, one context key, or a rebinding setting.
- 2026-12-09 (back-filled after a context compaction; Dan's words): on the review - "4 is fine we're still testing and building out classes, and we're still deciding on what items will do + special powers on items"; "agreed that the look is mixed... i am not sure how we will reconcile this"; "the quest is just something we're using for testing"; flinch needs a Mixamo Hit Reaction clip (a code flinch works meanwhile); item icons: Dan draws them or we render them from his item models ("i'll want to create models for them too, right?" - yes). Pace: Dan "prefer[s] when games are faster". Answers given in chat: game feel = responsiveness + weight + sound + camera (mocap is only part of it); a minimap isn't essential for small maps (Tab overlay later); PoE hides roofs by level design (tall buildings north) plus fade/cutaway; interiors = separate small maps behind facades; the mocap wanderer has no jump clip. Dan's idea (to brainstorm later): abilities with real effects on the overworld/terrain - utility over pure damage.
- 2026-12-10 PIVOT (Dan): "i think i was too ambitious with this- i don't think i can make an arpg alone, and i'm implementing too many mechanics from the get go. i want to go for a more indie route, more simplified than the extremely complex systems of arpg's. so likely a single player rpg." He asked to see how far game feel can go with a 2D pixel character (movement, jumps, ducking, weaving). Claude built proto2d/ (plain canvas, no engine): a top-down pixel hero with tuned acceleration, variable jump, roll, duck/weave, a 3-hit swing on a dummy, a sparring launcher (low rocks / high bolts), sound, and a Juice on/off switch to compare. proto3d-real stays as it is (not deleted).
- 2026-12-10: Dan: "i want to see what the 2d character looks like in the world we already created, along with the models for bosses." -> new Look "3: 2D pixel hero" (?look=pixel, key 3) in proto3d-real: the same drawn pixel hero (proto3d-real/pixelhero.js, shared with proto2d/) stands in the 3D world as a camera-facing sprite (1 px = 9 cm), driven by the 3D stride, jump, duck/weave, guard, casting and dash (drawn as a roll); flashes white when hit. Look 1 (the 3D hooded wanderer rendered as a pixel sprite, HD-2D) is still there and still the default.
- 2026-12-10 STORY IDEA (Dan's, brainstorm, not decided): to explain three art styles (pixel hero, 3D scanned world, AI-made boss models), maybe move away from the stars theme toward "games invaded real life": some people are turning pixelated and for some reason have to fight these models. Claude's notes: it turns the mixed look (which Dan wasn't sure how to reconcile) into the premise; nearby works to stay distinct from: Pixels (2015 film), Wreck-It Ralph, Scott Pilgrim, Ready Player One.
- 2026-12-10: Dan: "can you just make him the playable character in the 3d world? and can you try making ink versions of all of the spells that i can toggle like the fire-lightning spell?" and "make him have animations for each spell, an animation for picking up an item (maybe like a bigger hand above him holding the item), etc - basically brainstorming and mocking up 2d character in 3d world with drawing-to-model bosses and mobs". Built: the drawn pixel hero is now the DEFAULT look (?look=hd2d / hybrid for the old ones). Spell look row: Ink now inks EVERY spell (Elementalist, Fortune, Mirror, and Vanguard's sparks) by restyling the shared pieces - particles become flat discs with black edges that shrink instead of fading, ribbons get a white core / colour / black outline, glowing balls get a hard black outline, beams and rims go flat-banded, ground marks wear away instead of fading; Pro stays Stormbrand-only. Pixel hero poses (pixelhero.js POSES): bolt, beam, volley, raise (orb overhead), nova (crouch then ring), slash (sword + smear), ward (glass pane, also used for B guard), blink (flickers), pickup (item held high in a big hand with sparkles, 0.9 s), hurt (recoil, eyes shut), dead (lying down). Each class skill maps to one (main.js SPELL_POSE).
- 2026-12-10: Dan: "work on the pixellated hooded hero, the one we already had in the 3d game, and give it all the animations and actions and crisp snappy game-feel mechanics ... as optimized as possible ... before turning it into a knight when it was more of a hooded wizard guy". The original hooded wanderer (first 3D tests, 629d84b: dark robe, big pointed hood, black face with glowing eyes, red scarf) is back as an outfit on the animated rig ('Hooded wanderer', now the default hero, in Look 1 = the HD-2D pixel sprite, now the default look; the armoured one is 'Code-built knight'). New on the rig: the dash is a forward roll (Shift also rolls), arms-up pickup with the item lifted overhead, a flinch when hit plus a white flash, squash and stretch on takeoff / landing / roll, and synthesized sounds (proto3d-real/sfx.js, shared with proto2d: steps, jump, land, roll, duck, swing, cast, hit, hurt, parry, pickup chime - placeholders made in code, no sound files). The pixel sprite gets a 1-px dark outline, follows terrain height and jumps (it was pinned at ground level), and no longer loses its feet in the ground. Removed panel buttons: sample soldier, bare mocap (Dan: "soldier model probably unnecessary").
- 2026-12-10 DIMENSION IDEA (Dan's brainstorm): "maybe as you get hit or if you use a strong ultimate spell it reverts you to more 2d, as a 'weaker' version ... when you are in that 2d form you can only dodge stuff left right up down, and when you have the more 3d-looking pixellation you can actually dodge with ducking, then maybe as you progress you 3d-ify more and can jump over stuff too". Prototype (panel "Dimension shift (test)", ?dim): 2D = drawn sprite, roll only in 4 directions, no duck/jump/parry; Pixel 3D = hooded HD-2D sprite, + duck, weave, parry; 3D = full 3D hero, + jump. A blow of 20%+ max HP or casting R drops one level; for the test you climb back one level after 12 s. Second brainstorm (Dan): "maybe its a toggle to 3d-ify more as a power-up or temporary spell, but it causes the world to 2d-ify, as if youre drawing energy from the world, introducing the 'world as a character' trope a bit". Dan: "we'll have to polish and sharpen my brainstorms and choose a direction". Fits his "games invaded real life / people turning pixelated" story idea.
- 2026-12-10: Dan: "the hooded character im thinking of ... looked more pixelly and less defined but had more pixels of different darkness rather than gradating directly like that. but please make all of the different versions testable." Now testable side by side: Hero row = Hooded wanderer (rig) / Original hooded (first test, the exact 629d84b bell-cloak model, moves as one piece) / Code-built knight / Mocap wanderer. New "Pixel hero style (Look 1)" row = Smooth / Stepped shades (brightness snapped to 9 flat steps with an ordered dither, 22 px per metre) / Chunky (7 steps, 15 px per metre). Look 4 "Pixel 3D world" is back (the first tests' whole-scene effect: a third of the resolution, 7 colour levels, dither, depth outlines) - our best guess for the look Dan remembers. URL: ?hero=original &sprite=stepped|chunky &look=pixel3d.
- 2026-12-10: Dan cleared old toggles: "you can get rid of old warden models, classic hollows mobs, auto camera" (and Pro looked like the regular Stormbrand). Defaults now: Smoke wraith Warden, slime mobs, fixed PoE camera; old ones only by URL (?warden=3d|graphic|ink, ?mobs=classic, ?cam=auto, ?fx=pro).
- 2026-12-10: Dan: "polish the non-ink spells so they all look more professional, maybe add layers of more colors". Done through shared pieces so every spell gains it: each impact (any spell light flash) adds a coloured light pool on the ground, a quick four-point flare plus a larger second flare in a neighbouring hue, and a thin ring in that hue; every spell head gets a slowly turning flare and an outer halo in a neighbouring hue; ~22% of glowing sparks cool toward a neighbouring hue; ribbons (lightning, beams) get a faint hue fringe.
- 2026-12-10: Dan: "what level of snappiness/crisp movement can you give the pixel 3d hero- i want to see the best you can do ... and fluidity/dynamic motion". Added: full speed in ~0.06 s (was 0.1), turning almost twice as fast, skids with dust on hard turns, the roll cancels the end of a swing or cast once it has landed/fired, afterimages trailing the roll in Look 1, on top of the earlier roll, squash and stretch, flinch, pickup and sounds. Dan asked how the sounds are made: Web Audio in the browser - oscillators (tones that sweep in pitch) and filtered white-noise bursts with fast volume envelopes, all written in code (sfx.js), no recordings.
- 2026-12-10: Dan: "what does loading scanned models actually do- does it download them to my pc? its still loading very slowly". Answer: the browser downloads ~90 MB each visit (15 Poly Haven scans ~48 MB, ground/wall textures ~28 MB, smoke wraith 8.9 MB, slime + hub kit 3 MB, night sky 1.7 MB) into its temporary cache, not installed; Ctrl+Shift+R skips that cache and re-downloads everything, and GitHub Pages only lets the cache be trusted for 10 minutes. Then every shader compiles before the game starts. Claude's proposal (not built): shrink textures to 512 px, drop unused ones, load the hub/boss lazily; the pixel-art direction doesn't need 1k photo scans.
