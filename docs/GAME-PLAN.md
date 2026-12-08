# Four-StaRPG - Game Plan (scope v1, 12/07 DRAFT)

> **Status: brainstorm, nothing locked.** Dan is not settled on these mechanics yet (12/07). Treat every system here as a proposal to test.

The organized, one-place plan. `DESIGN.md` stays the running notebook and decision log; this file is the
"what are we making and in what order" answer. Sources are listed at the bottom; the method used here is the
standard one most studios follow: **experience goal -> pillars -> core loops -> systems -> scope -> milestones.**

---

## 0. Dan's direction so far (his words, 12/08) - this outranks everything below
- **Every class identity must be unique.**
- **Reading attack heights** is a unique feature Dan likes.
- **Story core:** the balance of the universe is shifting and crumbling because the stars took too many wishes
  (playing on people wishing upon a star). Because everything is out of whack, the hero could be pixelated (if Dan goes that route).
- **Look:** a beautiful, mature, serene, moonlit 3D world, plus some traditional, strongly contoured paper-style art.
- **Not decided:** rifts, dream worlds, dreamers, how wishes work in play. Everything about rifts below is
  **Claude's proposal**, kept only as options to brainstorm.

## 1. The pitch (one sentence)
> A dark-fantasy action RPG where wishes made on fallen stars tear open worlds built from people's imaginations;
> you and your invited friends fight through them, read and counter every attack, and dive into each collapsing
> star before it implodes.

## 2. What the player should feel (experience goals)
Uses the MDA framework (Hunicke, LeBlanc, Zubek): pick the *feelings* first, then build mechanics that produce them.

| Feeling (MDA "aesthetic") | Where it comes from |
|---|---|
| **Challenge / mastery** | Reading attack heights, parrying, timing spells (skill over stats) |
| **Sensation** | Weighty hits, hit-stop, recoil, splash-art moments |
| **Discovery** | Every rift is a new world with its own look and rules |
| **Fellowship** | Private worlds with friends; shared collapsing-star dives |
| **Fantasy** | Being the one who mends broken wishes |

Target player (Quantic Foundry motivation clusters): **Action + Mastery first, Immersion second.** Not aimed at
pure social or creativity players. This is a filter: features for other player types go to "later".

## 3. Pillars (each one says what it rules OUT)
Pillars are the filter for every idea (God of War used three: combat, father/son, exploration). Refined from the 12/07 draft:

**Status: NOT confirmed.** Dan (12/08): pillars must be shared by every player, not one class's identity.
Parry belongs to Mirror and Luck to Fortune unless they are later made shared systems (undecided), so
those two are reworded below to only the parts every class already has.

1. **Every attack is readable.** Enemy windups and ground warnings for everyone; dodge works for every class.
   *Rules out:* unavoidable damage, hidden mechanics, winning purely by out-leveling.
   *Not implied:* a shared parry (Mirror's thing unless Dan decides otherwise).
2. **Every star is a new world.** Each rift changes the look, enemies and one rule of play.
   *Rules out:* reskinned copy-paste zones.
3. **Loot worth chasing.** Every class gets rarities, drop beams, bad-luck protection and star items.
   *Rules out:* invisible drop odds, pay-to-win, long dry streaks.
   *Not implied:* a Luck meter for everyone (Fortune's thing unless Dan decides otherwise).
4. **Together, privately.** Built for your invited circle, not strangers.
   *Rules out:* global markets, PvP ladders, public matchmaking (in release 1).

*Changed from the draft:* "Every wish has a price" was dropped with the Imbalance meter; the price idea lives on
inside the collapsing-star timer and Fortune's Luck spending instead.

## 4. Core loops at three timescales
Halo's designers talked about "30 seconds of fun" repeated and varied: nail the smallest loop first.

| Loop | Length | What happens | Reward |
|---|---|---|---|
| **Moment** | 10-30 s | See telegraph -> answer it (jump / duck / parry / dodge) -> punish with spells | Damage, Luck, stolen moves (Mirror) |
| **Run (one rift)** | 20-40 min | Enter rift -> clear packs, find secrets -> boss -> collapsing star starts -> dive in | Gear, stardust, star shards, chance at a star chip |
| **Long term** | weeks | Restore stars (chapters), build gear + chips, learn the story of each dreamer | New rifts, new spells, the story's end |

Rule of thumb (Sid Meier): every loop needs an **interesting decision**. Moment: which answer, which spell.
Run: push for the timer bonus or play safe. Long term: which chips in which sockets.

## 5. Systems map (what feeds what)
```
 kill / explore ──> loot (gear, 5 star rarities) ──> equip ──> stronger runs
        │                     │
        │                     └─ salvage ──> STARDUST (currency) ──> craft on gear (reroll, upgrade)
        │
        ├─> STAR SHARDS (temporary buffs, from collapsing stars, elites)  ──> used up in a run
        └─> STAR CHIPS (rare, from bosses/secrets/quests) ──> socket in gear ──> new spell or power
```
- **Sinks matter** (Path of Exile's lesson): stardust is spent on crafting, so drops stay valuable.
  PoE has no gold at all; its currency items are consumed when used.
- Star chips replace "auto-unlock on level up". Skills are found in the world (Dan's 12/06 rule).
- **Who said what (12/08):** star shards (temporary bonuses) and star chips / "star pieces" (slot into gear to
  learn new spells or get power-ups) are **Dan's ideas**. Stardust as a salvage/crafting currency was **Claude's**
  addition when building the loot test (12/07); Dan only mentioned star dust as sparks flying off the collapsing
  star. Stardust's role is open: keep, rename or drop.
- **Name rule (proposal):** dust = money, shard = temporary, chip = permanent. Rename the first quest's "star fragments" (suggest: "Lumen's embers").

## 6. Combat model
### Attack heights (shared by every class)
| Height | Examples | Answer | Telegraph (draft) |
|---|---|---|---|
| Low | Sweeps, ground waves | **Jump** | Ground-hugging red ring / ripple |
| Mid | Thrusts, projectiles | **Parry / block** | White-gold flash on the weapon or missile |
| High | Overheads, head-height beams | **Duck / bob and weave** | Violet line above the enemy |
| Any | Everything | **Dodge** (cooldown, always works) | - |

- Sekiro is the main reference: jump sweeps, counter thrusts, and a posture bar so good defense also builds offense.
- **Readability rules** (from ARPG telegraph writing): one shared telegraph glossary, never break it; each telegraph
  readable with the sound off; harder content shortens windows, never hides telegraphs; test = "after dying, does
  the player know what they should have done?"
- Top-down camera problem: show a ground shadow under a jumping hero and keep high/low colors very different.
- **Classes differ in offense, share defense.** Keeps 4 classes affordable: one defense system, four spell kits.
  Mirror is the exception that *upgrades* parry (perfect parry steals the move).

### Class identity (one line each)
| Class | Wish | Offense | Twist on the shared defense |
|---|---|---|---|
| Vanguard | To protect | Sword + movement spells | Perfect dodge resets dash |
| Elementalist | To command nature | Element fusion | Perfect answers charge the next fusion |
| Fortune | To be lucky | Gold, Luck spend | Perfect answers build Luck |
| Mirror | To be someone else | Glass, reflection | Perfect parry steals the enemy move |
| Brawler | (open) | Fists, combos | Bob and weave is native | 

### Collapsing star (boss timer)
- Starts when the boss falls (or at boss arena on harder rifts), not on map entry. Majora's Mask shows a timer
  creates real tension but also splits players, so keep it short and generous.
- Fail = the star implodes, everyone is thrown back to the home sky **with loot kept**; the rift can be retried.
- Time left on the dive = bonus drops (WoW Mythic+ / Diablo Greater Rift idea).
- Multiplayer: one shared timer; anyone diving in pulls the group after a short countdown.
- First rift: no timer, or a tutorial version. Introduce it after players trust the combat.

## 7. Story structure
- **Theme:** wishes on stars broke them; unfinished wishes become rifts.
- **Each rift = one dreamer** with a want, a fear and a resolution (grant, break or change the wish). The boss is
  the wish gone wrong.
- **Story and play must agree** (Clint Hocking's "ludonarrative dissonance" warning): if the story says wishes
  are dangerous, the game should make players *feel* that - e.g., Fortune's big Luck spend has a visible risk.
- **Death belongs to the story** (Hades): after a wipe you wake in the home sky and NPCs react to what happened.
- **Quests the player wants** (Tim Cain): give a reason to want each goal; vary quest types; never assume order.
- **Build just enough world** (Tim Cain): write each rift's dreamer well; leave the rest as hints.
- Open: is the hero a wish too? (Good late twist; explains a pixel hero in a 3D world.)

## 8. Art direction rules
- Spider-Verse's production designer said he designs "from character, not style". Same here: **each rift's look
  comes from its dreamer.**
- Home world = one anchor look (Hybrid moonlit). The hero looks the same everywhere.
- **Cheap style changes first:** rift styles are mostly *post-process shaders + palette + lighting* on shared models
  (the ink-and-wash and pixel-3D tests already worked this way). New models only where needed.
- Shared across all styles: UI, telegraph colors, VFX language, light direction.
- **Splash art** like Persona 5's All-Out Attack cut-ins: Dan-drawn 2D stills on perfect parries, big Luck spends,
  boss phase changes, ultimates. Persona's UI keeps a tiny palette (black, white, red) so it reads fast - pick ours
  (suggest: night-blue, white, star-gold) and keep it.

## 9. Multiplayer rules (private worlds)
- **Personal loot** - each player gets their own drops. (Diablo II's shared free-for-all loot is widely blamed for player friction; later ARPGs moved to personal loot.)
- **Per-player scaling** like Diablo 4: same enemies, numbers scale to each player's level; world progress follows the host.
- Party size: up to 4. Enemy health scales with party size.
- Server: Supabase (accounts, saves) + Cloudflare Durable Objects (one per world), already chosen.

## 10. Scope: Release 1 (MoSCoW)
| Must | Should | Could | Later |
|---|---|---|---|
| Home sky hub + 2 rifts | 3rd rift | Brawler class | Imbalance-style difficulty |
| 4 classes (shared defense, own kits) | Splash art on 5 triggers | Cosmetic transmog | Gear changes look (WoW-style) |
| Attack heights + parry + dodge | Collapsing-star bonus tiers | Photo mode | Public matchmaking, trading |
| Loot (5 rarities), stardust, shards, chips | Sound + music pass | Daily rifts | More rifts as updates |
| Collapsing star on each boss | Key rebinding, quality presets | | Mobile |
| Saves + private online (2-4 players) | Tutorial rift | | |

**Cut rule:** anything new goes in "Later" unless something of equal size comes out (the most common reason indie games never ship is adding without cutting).

## 11. Milestones (each ends with a build Dan plays and judges)
| # | Milestone | Exit test |
|---|---|---|
| M0 | Look + camera + spell test | **Done** (12/07) |
| M1 | **Combat core:** attack heights, parry, dodge, telegraph glossary, 1 enemy of each height, Mirror steal | Fighting 3 enemy types for 10 minutes is fun with no loot at all |
| M2 | **One rift, finished:** dreamer story, its own style, 4-6 enemy types, boss, collapsing star | Dan would show it to a friend |
| M3 | **Progression:** shards, chips + sockets, crafting with stardust, local save | 1 hour of play feels like real growth |
| M4 | **Online:** accounts, cloud saves, 2-4 player private worlds | Two people finish the rift together without bugs |
| M5 | **Classes 2-4 to full kits** + second rift | Each class plays differently in the same rift |
| M6 | **Release polish:** sound, tutorial, settings, weak-laptop test, itch.io page | A stranger learns it with no help |

Why this order: combat is the "30 seconds" everything else hangs on; one finished rift becomes the template
(Team Cherry works area by area, one focus area per month); online comes after the game is fun alone but before
the content is big, so nothing has to be rebuilt.

## 12. Suggested improvements (professional-practice review of the current plan)
1. **Prototype the riskiest ideas cheaply first:** attack heights from a top-down camera and the collapsing-star
   timer. Gray boxes, no art. Keep or kill within a week each.
2. **Shared defense, different offense** for classes - one system instead of four (biggest cost saver).
3. **Rift styles as shaders, not new art sets** - mixing styles stays affordable.
4. **Telegraph glossary** written before any new enemy is made.
5. **One vocabulary:** dust / shard / chip; rift / dreamer / home sky; write a glossary (below).
6. **Personal loot + per-player scaling** decided now, so online doesn't rewrite loot later.
7. **Keep a "Later" list** in DESIGN.md and only pull from it between milestones.
8. **Play-test with one outside person** at the end of M2 (Celia Hodent: every game is a learning experience;
   the designer can't see their own onboarding problems).
9. **Fun is learning** (Raph Koster): each rift should teach one new pattern (a new enemy height mix, a new rule),
   or it will feel like more of the same.

## 12b. Engineering strategy (Dan + Claude as the "studio")
Goal: a PoE-ambition game built by one designer with Claude as the programming team. That only works if the code
is built so content is cheap and nothing has to be rewritten later.
- **Data-driven content.** Enemies, attacks (with height + telegraph), spells, items, affixes, chips and rifts live
  in data files (JS/JSON). Code = systems that read data. Adding an enemy = adding data, not code.
- **Simulation separate from rendering.** Game state (positions, HP, cooldowns, loot) in plain objects updated by a
  fixed-step simulation; Three.js only draws it. This is what makes online play (server checks the state) and
  saves (state serializes to JSON) possible without a rewrite. Biggest structural task before M4.
- **Module boundaries:** `combat` (heights, parry, posture), `spells`, `enemies/ai`, `loot` (already exists),
  `progression` (chips, crafting), `save`, `net`, `ui`, `world/rifts`. Each module has a small interface.
- **Tools in the game page** (the Diablo II lesson): a debug panel to spawn enemies, change attack timings, give
  items, show hitboxes and telegraph windows, and slow time. Tuning happens live, not by editing code.
- **Automated checks:** the headless test harness already exists; add one scripted fight per milestone and a
  balance sheet generated from the data files (time-to-kill per enemy per level).
- **Always playable:** the live GitHub Pages build should always work; risky work goes on a branch.
- **Session ritual:** start by reading `GAME-PLAN.md` + `DESIGN.md` log; end by logging decisions there.
  Principles to check ideas against: `DESIGN-PRINCIPLES.md`.

## 13. Glossary
| Term | Meaning |
|---|---|
| Home sky | The hub world; your private world others can be invited to |
| Rift | A pocket world made from one person's wish |
| Dreamer | The person whose wish made the rift |
| Collapsing star | The timer and portal behind each rift's boss |
| Stardust | (Claude's proposal, open) Currency from salvage; spent on crafting |
| Star shard | Temporary buff item |
| Star chip (or star piece) | Slots into gear to learn a new spell or get a power-up (Dan's idea) |
| Luck | Fortune's build-and-spend meter, plus a small stat for everyone |
| Attack height | Low / mid / high; decides the right answer |

## 14. Sources
*Note (12/08): the most important of these were then read in full and distilled, with "what it means for us", in `DESIGN-PRINCIPLES.md`.*
- MDA framework - Hunicke, LeBlanc, Zubek (2004): https://users.cs.northwestern.edu/~hunicke/MDA.pdf
- Gamer motivation model - Quantic Foundry: https://quanticfoundry.com/wp-content/uploads/2019/04/Gamer-Motivation-Model-Reference.pdf
- God of War pillars (combat, father/son, exploration): https://blog.playstation.com/2018/12/05/how-santa-monica-studios-nailed-exploration-in-god-of-war/
- "30 seconds of fun" - Jaime Griesemer interview: https://www.engadget.com/2011-07-14-half-minute-halo-an-interview-with-jaime-griesemer.html
- Sid Meier, "Interesting Decisions" (GDC 2012): https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions
- Mark Rosewater, "Ten Things Every Game Needs": https://magic.wizards.com/en/news/making-magic/ten-things-every-game-needs-part-1-2011-10-24
- Raph Koster, *A Theory of Fun*: https://www.oreilly.com/library/view/theory-of-fun/9781449363208
- Steve Swink, *Game Feel*: https://www.gamedeveloper.com/design/principles-of-virtual-sensation
- Celia Hodent, *The Gamer's Brain* / onboarding: https://gdconf.com/news/quick-ux-lesson-gdc-masterclass-teacher-celia-hodent
- Ludonarrative dissonance (Clint Hocking): https://en.wikipedia.org/wiki/Ludonarrative_dissonance
- Hades narrative + loop (Greg Kasavin): https://gamedeveloper.com/design/how-supergiant-weaves-narrative-rewards-into-i-hades-i-cycle-of-perpetual-death
- Tim Cain on scope ("a game that includes everything is about nothing"): https://www.pcgamer.com/gaming-industry/fallout-co-creator-tim-cain-says-less-is-often-more-in-game-design-as-a-very-wise-designer-once-said-to-me-a-game-that-includes-everything-is-about-nothing
- Diablo design lessons: https://gamedeveloper.com/design/7-design-lessons-from-the-history-of-diablo
- Diablo II postmortem: https://www.cs.hmc.edu/~markk/SWE_copies/postmortem__diablo_ii.html
- Path of Exile currency (no gold): https://pathofexile.com/forum/view-thread/55102
- Path of Exile GDC 2019, "Designing PoE to be Played Forever": https://gdconf.com/news/see-how-path-exile-was-built-be-played-forever-gdc-2019
- ARPG readability: https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs
- Telegraphing: https://gamedeveloper.com/design/enemy-attacks-and-telegraphing
- Sekiro combat analysis: https://www.superjumpmagazine.com/the-art-and-science-of-sekiros-combat/
- Majora's Mask timer: https://ds.nintendolife.com/news/2020/12/feature_zelda_majoras_mask_at_20_-_the_enduring_appeal_of_nintendos_strangest_game
- Diablo 4 party scaling: https://www.windowscentral.com/gaming/diablo-4-dev-sheds-light-on-campaign-co-op-progression-party-scaling
- Spider-Verse, "character, not style": https://www.cartoonbrew.com/feature-film/spider-man-into-the-spider-verse-production-design-is-about-character-not-style-168137.html
- Persona 5 UI/art: https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design
- Hollow Knight development: https://www.gameinformer.com/2018/10/16/the-making-of-hollow-knight
- Scope creep: https://gamedev.net/news/4388-mistake-doing-too-much-in-indie-game-dev-part-3/
