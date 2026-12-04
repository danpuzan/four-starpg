# Four-StaRPG - Design Notes

The living design doc. Update it whenever a decision is made, so every work session starts from here.

## Story
- Four stars once watched over the land. One night they fell, and shadows crept out of the dark.
- The hero restores the stars one by one. Each star = one chapter / region.
- Chapter 1 (built): Elder Lumen's village. Defeat 3 shadows -> first star shard returns to the shrine.
- Chapters 2-4: open. Ideas: a sunken star in the lake, a star in a mountain, a star that fell into space itself.

## Systems (v0.1)
- **World:** 30x20 tile map, grid movement, village safe zone, wandering enemies that respawn after 25s.
- **Battle:** turn-based. Attack, Star Strike (4 SP, double damage, ignores defense), Potion (+12 HP), Run (60%).
- **Growth:** XP to next level = level x 10. Level up: +5 HP, +2 SP, +2 ATK, +1 DEF, full heal.
- **Recovery:** +1 SP every 6 steps; Elder Lumen fully heals you. Losing a battle = wake at the shrine, no penalty.
- **Save:** automatic, browser localStorage (key `fourstarpg-save-v1`).

## Roadmap ideas
1. Sound effects and music
2. More enemy types and a boss
3. Inventory screen and equipment
4. Second region (chapter 2)
5. Touch controls for phones
6. Cloud saves (accounts) - only once people are playing

## Decisions log
- 2026-12-03: Phaser 3 + plain JavaScript, no build step, so it runs by opening `index.html` and hosts free on GitHub Pages.
- 2026-12-03: All art drawn in code for now; swap in CC0 art packs or commissioned art later.
