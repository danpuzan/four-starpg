# Four-StaRPG - Design Principles (the reference shelf)

What professional designers have learned, boiled down to rules, each with **what it means for this game**.
Read before designing a new system. Companion files: `GAME-PLAN.md` (what we're building), `DESIGN.md` (log).

Reading depth (12/08): items marked **[full]** were read in full; **[summary]** = read via summaries/excerpts only.

---

## A. How to think about a game

### 1. Design from the feeling backward (MDA) [full]
- Hunicke, LeBlanc, Zubek: **Mechanics** (rules, data, code) create **Dynamics** (what happens in play) which create
  **Aesthetics** (what the player feels). The designer builds M -> D -> A; the player experiences A -> D -> M.
- "The content of a game is its behavior - not the media that streams out of it." Graphics serve behavior.
- Their 8 kinds of fun: Sensation, Fantasy, Narrative, Challenge, Fellowship, Discovery, Expression, Submission (pastime).
  Final Fantasy hits Fantasy, Narrative, Expression, Discovery, Challenge, Submission. Diablo-likes lean Challenge +
  Expression (builds) + Submission (the comfortable grind).
- **Feedback loops:** Monopoly's rich-get-richer loop kills tension for everyone behind. Fix with help for whoever's
  behind or friction for whoever's ahead. Tune by iterating numbers, but keep the math readable to the player.
- *For us:* every feature starts with "which feeling is this for?" Our list: Challenge, Sensation, Discovery,
  Fellowship, Fantasy (+ Expression through builds). Watch for runaway loops in co-op: a strong friend shouldn't make the weaker one irrelevant.

### 2. Ten things every game needs (Mark Rosewater, Magic: The Gathering) [full]
| # | Need | For Four-StaRPG |
|---|---|---|
| 1 | **Clear goal** - "if a player has to ask 'Did I win?'" it's lacking | Each rift: reach the collapsing star. Long term: restore the stars |
| 2 | **Rules** - restrictions that make the goal hard; no ambiguity | Every attack height has exactly one "right" answer + dodge |
| 3 | **Interaction** - players react to each other | Co-op combos: Mirror reflects into Elementalist fields, etc. |
| 4 | **Catch-up** - "players always have something to hope for" | Bad-luck protection; Fortune's Luck build-up; low-level friend still useful |
| 5 | **Inertia** - push toward an end; end before they want to stop | The collapsing star ends every run on a high |
| 6 | **Surprise** - things players can't predict | Random rift modifiers, champions, lucky events |
| 7 | **Strategy** - room to improve with repeat play | Skill (heights/parry) + build (chips) |
| 8 | **Fun** - test with strangers; anything short of "again!" is a problem | Outside play-test each milestone |
| 9 | **Flavor** - "Flavor lowers barrier to entry" | The wish theme explains every rule |
| 10 | **A hook** - simple and easy to grasp | "Dive into the collapsing star before the world implodes" |

### 3. A game is a series of interesting decisions (Sid Meier, GDC 2012) [full article]
- Decision types: tradeoff, situational, playstyle, persistent, risk/reward, short vs long term, multi-level, customization.
- **Find the uninteresting decisions first** - if players always pick the same option, it isn't a decision.
- "Err on the side of providing the player with too much information." Always acknowledge a choice (even a sound).
- **Reinforce the fantasy:** tell the player they're great when they are.
- Setbacks: the player must understand why, and what to do differently.
- **Cut ruthlessly:** about a third of what Firaxis tries gets removed.
- *For us:* risk/reward = push for the star timer bonus; persistent = which chip goes in which socket (make
  sockets re-slottable so early choices can't ruin a build); situational = which answer for which attack height.

### 4. Fun is learning patterns (Raph Koster, *A Theory of Fun*) [summary]
- Fun is the brain enjoying mastering a pattern; boredom = nothing left to learn.
- *For us:* each rift must teach one new pattern (new enemy height mix, new rule), or it's "more of the same".

### 5. Find the 30 seconds of fun (Jaime Griesemer, Halo) [summary]
- Nail a short loop that's fun repeated and varied; "if you don't nail those 30 seconds" nothing else saves it.
- *For us:* milestone M1 is exactly this: fighting must be fun with zero loot.

---

## B. Combat and feel

### 6. Readability is information (Alex Kubodera, "Readability in ARPGs") [full]
- Two halves: **telegraphing** (signal before) + **expectations** (what the signal means). The biggest source of
  player frustration when broken.
- **One visual language, never broken:** a red-glowing hammer is unblockable on *every* enemy.
- **Damage must match how dangerous it looks;** a scary attack that tickles makes the boss feel weak.
- Players get bored if patterns come faster than they can learn them, and quit if they run out of answers.
- Sekiro's 危 kanji + sound marks perilous attacks: thrust -> counter, sweep -> jump, grab -> sidestep. If a pattern
  is hard to read, give the player a crutch.
- **Difficulty levers instead of hiding telegraphs:** chain learned patterns, shorten windows of opportunity,
  add range/damage-type modifiers, raise speed (only after patterns are learned), add a partner boss (only after
  both are learned solo), clones, timers that "force deliberate choices", resource pressure.
- "Don't compromise readability as a means to increase difficulty."
- *For us:* this is the rulebook for attack heights. Write the telegraph glossary before enemy #2.

### 7. Every enemy asks a question (Game Developer, "Enemy attacks and telegraphing") [full]
- Frame each enemy as a question: "Can you avoid my damage?" Players can only answer if they see it coming.
- Attack = telegraph phase -> attack phase (-> recovery/punish window). Melee: big windup. Projectile: particles
  gather, sound builds, flash, then fire.
- Use several channels together: animation, sound, VFX, voice.
- Hardness should come from juggling many clear questions at once, not from unclear ones.
- *For us:* each enemy design doc = its question + its telegraph + its punish window.

### 8. Sekiro: defense that builds offense [summary of analysis]
- Deflects and attacks both drain enemy **posture**; break it -> deathblow. A missed deflect becomes a block, so
  the timing is forgiving but rewarding. Waiting lets enemies recover; reckless attacks get punished.
- Encounters are "skill tests as well as tutorials".
- *For us:* consider a posture/stagger bar on elites and bosses, filled by perfect answers to attack heights.
  Missed parry -> block (chip damage), never a full whiff. Mirror's steal triggers on a posture break or perfect parry.

### 9. Game feel (Steve Swink, *Game Feel* / "Principles of Virtual Sensation") [full article]
- Predictable results (same input, same outcome), a little novelty (small variation keeps repetition fresh),
  traction (instant clear feedback), low skill floor + high ceiling, context (spacing matters),
  **impact** (exaggerate weight: particles, shake - "faking it"), **appealing reaction** (motion fun even with no goal; failure fun to watch).
- *For us:* we already do hit-stop, shake, recoil. Add: small random variation per hit, fun death/fail animations,
  low floor (one button parry) + high ceiling (perfect timing, steals, chains).

---

## C. Loot, items and economy

### 10. Diablo II postmortem (Erich Schaefer, Game Developer 2000) [full]
- **Right:** a constantly reinforced kill -> reward loop "with near-goals"; the **skill tree** (per-class spellbooks
  would have made every character identical); randomness making each player's story theirs; a playable build early;
  ideas from anyone (socketed gems came from the team); "could Mom figure this out without reading a manual?"
- **Wrong:** tools that didn't run inside the engine (slow art iteration); outdated resolution; Battle.net load
  surprises that a 100k beta didn't reveal; world state not saved; a year-long crunch; "we made two or three games
  and pared them down to the best one."
- *For us:* build debug/tuning tools *into the game page*; plan the save model early; online load-test before release;
  every class gets real build choices, not a fixed kit.

### 11. Seven Diablo lessons (Game Developer) [full]
- Everyone contributes; **playable as soon as possible** (Diablo was playable 90% of the time); **polish the
  moment-to-moment** (animation and audio keep clicking from feeling repetitive); nothing is sacred (late cuts
  improved D2); ask "who is this for?"; make it accessible; Jay Wilson: "Don't just solve problems... weigh their
  impact" (the D3 auction house solved one problem and created worse ones).
- *For us:* keep the live GitHub Pages build always playable; be careful with trading/markets (D3 AH lesson).

### 12. Path of Exile: currency that is also crafting (GGG dev diary, 2011) [full]
- Gold needs forced sinks (repairs, potions) that feel like chores; gold is easy to bot-farm; it makes wealth =
  time played; and a fixed price makes every off-price trade feel like a rip-off.
- Good currency traits: interchangeable, **useful**, scarce, stackable. Currency items that are **consumed when
  used** are "their own sink". Repairs removed, flasks refill instead of being bought, death doesn't take money.
- PoE's GDC 2019 talk: multiple overlapping axes of randomness for replayability; procedural content to stay fresh;
  seasons with predictable dates and scope. [summary]
- *For us:* stardust should be **spent by using it** (crafting on gear), never a repair tax. No gold-for-repairs.
  Later, "seasons" = new rifts on a schedule.

### 13. Personal loot and scaling in co-op (Diablo 4 dev interview) [summary]
- Same enemies for everyone, but each player's health/damage numbers and rewards scale to *their* level; world
  progress follows the party leader.
- *For us:* adopt as-is for private worlds; friends of different levels can always play together.

---

## D. Story, world and exploration

### 14. Pillars decide what gets cut (God of War, Santa Monica Studio) [full]
- Three pillars (Combat, Father/Son, Exploration) shaped every decision. Side quests were written around the
  Father/Son theme ("Kratos teaching his son a lesson").
- "Not having content for the sake of having content"; the first quest was cut as "a glorified fetch quest".
- **Reward quality predicted quest scores** in play-tests; weak quests were fixed by better rewards, not rewrites.
- Tell players early what a quest chain leads to (they failed to say armor sets were the payoff).
- Mix a little of everything into each space; quests never expire; companion lines ("Let's explore!") signaled
  when it's safe to leave the main path and measurably increased exploring.
- *For us:* every side quest ties to a dreamer's wish; show the reward up front; a companion voice (Lumen?) cues exploration.

### 15. Story that rides the loop (Hades, Greg Kasavin) [full article]
- Goal: "take the pain out of dying and having to restart". Every run should feel worth it even when lost.
- Story events are triggered by in-run state (e.g., low health when someone appears), weighted so frequency is
  controlled, so each player's order differs; reactivity makes players feel "the game is paying attention".
- *For us:* after a failed star dive, the home sky reacts (NPC lines about what you fought, how you died).
  A pool of small reactive lines per rift is cheap to write and huge for feel.

### 16. Make story and play agree (Clint Hocking, "ludonarrative dissonance") [summary]
- BioShock's story praised selflessness while its gameplay rewarded self-interest; the clash breaks immersion.
- *For us:* if wishes have a cost in the story, spending Luck / socketing chips should have a felt cost in play.

### 17. Tiny team, focused scope (Hollow Knight, Team Cherry) [full]
- Started as a game-jam idea; **movement first**, modeled on Mega Man, so the player feels "totally in control";
  "Keep it simple" as the visual rule (hand-drawn, scanned in); a joke death mechanic became the "shade" lore.
- The map (suggest, don't overwhelm) was the hardest problem; revisiting old areas changed over time.
- **They cut a whole area (Boneforest)** to protect the rest. Modest goal: sell enough to make another game.
- *For us:* mechanics can generate lore (stolen moves -> "echoes" in the Mirror story); cut whole rifts rather than thin all of them.

### 18. Scope is everything (Tim Cain; J. Claypool) [summary]
- Cain: "a game that includes everything is about nothing." Players must *want* a quest's goal; vary quest types;
  never assume play order; main quests completable by any build.
- Claypool: scope = what you can do with the energy, resources and time you have; designs balloon, then you cut, repeat.
- *For us:* the MoSCoW table in GAME-PLAN is the scope contract; ideas go to "Later" by default.

---

## E. Art, presentation and UX

### 19. Style comes from character (Spider-Verse) [summary]
- Production designer Justin K. Thompson: design "from the standpoint of character", not style. Each Spider-Person
  kept their own look, palette, even frame rate.
- *For us:* each rift's look comes from its dreamer; the hero stays constant.

### 20. Splash moments with a tiny palette (Persona 5, Atlus) [summary]
- Black/white/red with almost no secondary colors so the red pops; All-Out Attack ends on a comic-style portrait.
  Even Atlus says these menus are "really annoying" to build: budget for it.
- *For us:* splash art on rare triggers only; pick 3 UI colors and stick to them.

### 21. Every game is a learning experience (Celia Hodent, *The Gamer's Brain*) [summary]
- Onboarding = teaching; spread new ideas out; usability + "engage-ability" (motivation, emotion, flow).
- *For us:* first rift teaches one height at a time (low, then high, then mid/parry) before mixing them.

### 22. Who is this for? (Quantic Foundry motivation model) [summary]
- 12 motives in 3 clusters: Action-Social, Mastery-Achievement, Immersion-Creativity.
- *For us:* primary = Action + Mastery; secondary = Immersion. Social is private co-op, not competition.

---

## F. The short checklist (use on every new idea)
1. Which feeling (MDA) and which pillar does it serve? None -> "Later".
2. What's the decision for the player? Is it interesting (Meier)?
3. Is it readable? One meaning per signal (Kubodera).
4. Does the story agree with it (Hocking)?
5. What does it cost to build, and what gets cut to pay for it (Cain, Hollow Knight)?
6. Can we prototype it in a week, ugly, and test it with someone else (Diablo, Rosewater)?

## Sources (links)
- MDA paper: https://users.cs.northwestern.edu/~hunicke/MDA.pdf
- Rosewater part 1: https://magic.wizards.com/en/news/making-magic/ten-things-every-game-needs-part-1-2011-10-24
- Rosewater part 2: https://magic.wizards.com/en/news/making-magic/ten-things-every-game-needs-part-1-part-2-2011-12-19
- Sid Meier: https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions
- Koster: https://www.oreilly.com/library/view/theory-of-fun/9781449363208
- Griesemer: https://www.engadget.com/2011-07-14-half-minute-halo-an-interview-with-jaime-griesemer.html
- ARPG readability: https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs
- Telegraphing: https://gamedeveloper.com/design/enemy-attacks-and-telegraphing
- Sekiro: https://www.superjumpmagazine.com/the-art-and-science-of-sekiros-combat/
- Swink: https://www.gamedeveloper.com/design/principles-of-virtual-sensation
- Diablo II postmortem: https://www.cs.hmc.edu/~markk/SWE_copies/postmortem__diablo_ii.html
- Diablo lessons: https://gamedeveloper.com/design/7-design-lessons-from-the-history-of-diablo
- PoE currency: https://pathofexile.com/forum/view-thread/55102
- PoE GDC 2019: https://80.lv/articles/gdc-designing-path-of-exile
- Diablo 4 scaling: https://www.windowscentral.com/gaming/diablo-4-dev-sheds-light-on-campaign-co-op-progression-party-scaling
- God of War: https://blog.playstation.com/2018/12/05/how-santa-monica-studios-nailed-exploration-in-god-of-war/
- Hades: https://gamedeveloper.com/design/how-supergiant-weaves-narrative-rewards-into-i-hades-i-cycle-of-perpetual-death
- Ludonarrative dissonance: https://en.wikipedia.org/wiki/Ludonarrative_dissonance
- Hollow Knight: https://www.gameinformer.com/2018/10/16/the-making-of-hollow-knight
- Tim Cain: https://www.pcgamer.com/gaming-industry/fallout-co-creator-tim-cain-says-less-is-often-more-in-game-design-as-a-very-wise-designer-once-said-to-me-a-game-that-includes-everything-is-about-nothing
- Scope: https://jclaypool.substack.com/p/thoreau-was-right-why-scope-matters
- Spider-Verse: https://www.cartoonbrew.com/feature-film/spider-man-into-the-spider-verse-production-design-is-about-character-not-style-168137.html
- Persona: https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design
- Hodent: https://www.gamedeveloper.com/design/games-psychology-and-ux-with-celia-hodent---gdc-podcast-ep-8
- Quantic Foundry: https://quanticfoundry.com/wp-content/uploads/2019/04/Gamer-Motivation-Model-Reference.pdf

**Worth reading/watching yourself (best return):** Schell, *The Art of Game Design: A Book of Lenses*; Swink, *Game Feel*;
the Diablo II postmortem (short, linked above); Sid Meier's "Interesting Decisions" talk (free on GDC Vault/YouTube);
Tim Cain's YouTube channel; Chris Wilson's "Designing Path of Exile to be Played Forever" (GDC 2019).

---

## G. Gap analysis: principles vs Dan's brainstorm (12/08)
Strength: Strong / Partial / Missing. Opinion column = what to work on.

| # | Principle | What Dan's brainstorm already answers | Strength | What's missing / to improve |
|---|---|---|---|---|
| 1 | Know the feeling + player (MDA, Quantic) | Pillars draft; Action + Mastery target | Partial | Dan hasn't confirmed pillars or target player |
| 2 | 30 seconds of fun / core loop | Weighty slash, spell VFX, recoil, hit-stop; attack heights idea | Partial | Untested; enemies don't yet "ask questions" |
| 3 | Readability | Attack heights with distinct answers; Mirror parry cue idea | Partial | Telegraph glossary not written |
| 4 | Interesting decisions | Fortune bank-or-spend Luck; Elementalist fusions; Mirror steals; chips | Partial | Few decisions outside combat; loot mostly "bigger number" |
| 5 | **Build expression / progression (RPG core)** | Rarities, chips grant spells, "learned in the world" | **Weakest** | No level/stat/tree plan, no power curve, no build archetypes per class |
| 6 | Economy sources and sinks | Stardust, shards, chips; no-gold-repair idea | Partial | No sinks defined beyond crafting; no numbers |
| 7 | Story and play agree | Wishes theme; classes = kinds of wishes; bosses = wishes gone wrong | Strong (concept) | Hero's motivation, first dreamer, what the player *does* in the story |
| 8 | Difficulty curve + balance | Over-leveling worry; per-player scaling; Imbalance parked | Partial | No difficulty curve, no time-to-kill targets |
| 9 | Onboarding | Nothing yet | Missing | Teach one height at a time in the first rift |
| 10 | **Endgame / replay** (PoE's core) | 4 classes; more rifts later | **Missing** | Nothing after the story; Imbalance was the only idea and it's parked |
| 11 | Co-op interaction | Private worlds; personal loot | Partial | Why friends *need* each other: class combos |
| 12 | Hook / identity | Collapsing star dive, rifts, mixed styles, attack heights | Strong | Pick one sentence and keep it |
| 13 | Game feel | Hit-stop, shake, recoil, knockback | Strong | Sound (none yet) |
| 14 | Art cohesion | Rift-style rules; hero constant | Partial | Hero look (pixel vs Hybrid) still undecided |
| 15 | Scope | MoSCoW, milestones, cut rule | Partial | Not yet agreed by Dan; PoE-sized ambition vs one person |

### Top-down vs bottom-up (method)
- Story-first top-down is good for the **vision** (theme, pillars, world). Pros don't design action combat that way:
  Diablo, Hollow Knight and Halo started from a playable core ("find the fun").
- Recommended: **meet in the middle.** Top-down: theme -> pillars -> world -> rift outlines. Bottom-up: combat
  prototype -> progression. Story shapes *flavor and structure*; prototypes decide *mechanics*.

### The five big things to complete, in order
1. **One-page vision lock:** pitch, pillars, target player, hero look. (Top-down; days.)
2. **Combat core proven:** attack heights, parry/posture, 3 enemies with telegraph glossary. (Bottom-up; M1.)
3. **Progression spine:** levels or not, stats, chips/sockets, per-class build archetypes, power curve. (Biggest gap.)
4. **First rift written + built as the template:** dreamer, want/fear, beats, boss, onboarding. (M2.)
5. **Endgame concept:** what you do after the story (repeatable rifts with modifiers? star-tier maps? seasons?). Needed for PoE ambition; can be decided by M3.
