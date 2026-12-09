// Combat tuning: the hero, the Vanguard kit and the attack-height answers. Plain data; main.js reads it.
// Change numbers here to tune, no code changes needed.

export const HERO = { speed: 5.2, maxHp: 100, regenCombat: 1, regenRest: 12, restDelay: 3 };

// Pacing sits between WoW and PoE: every swing is a committed, readable move (windup, strike, follow-through),
// but each one hits hard and wide, so a pack of normal enemies falls in a few seconds.
// Slash: `windup` seconds of raising the sword, the hit lands at the end, `lock` = total time you are rooted.
// `aim` = the ground preview shown while the key is held (see the skill aim preview in main.js).
export const SKILLS = {
  q: { cooldown: 0.75, lock: 0.5, windup: 0.17, damage: 24, range: 2.9, aim: { shape: 'cone', range: 2.9, half: 1.65 } },
  w: { cooldown: 1.2, lock: 0.3, damage: 26, speed: 17, range: 16, aim: { shape: 'line', range: 16, width: 0.8 } },
  e: { cooldown: 2.5, lock: 0.24, distance: 5.5 },
  r: { cooldown: 6, lock: 0.4, damage: 22, radius: 5, aim: { shape: 'self', radius: 5 } },
};

// Attack heights (Dan's idea, 12/07; built 12/09). Every enemy blow has a height, shown by the color of its ground
// telegraph and a cue over the attacker: low (sweeps) -> jump (Space), mid (swipes, thrusts, missiles) -> parry (B),
// high (overheads) -> duck (V). Keys (Dan 12/09): Space, B and V sit under the thumb with three fingers on Q-R. Some mid blows can be parried: a bar pops up over the attacker and its marker
// reaches the centre as the blow lands; press B right then (Dan: rare, not on every attack).
export const HEIGHT = {
  low: { color: [1.7, 0.4, 0.12], css: '#ff7a4a', label: 'LOW', key: 'Space' },
  mid: { color: [1.7, 1.1, 0.18], css: '#f1d98a', label: 'MID', key: 'B' },
  high: { color: [1.2, 0.5, 2.3], css: '#b48cff', label: 'HIGH', key: 'V' },
};

// None of the three can be held (Dan 12/09): each is a timed move with a short recovery, and V and B never overlap.
export const JUMP = { time: 0.6, height: 0.95, recover: 0.25 };   // airborne (clears a low blow) while more than 0.25 m up
export const DUCK = { time: 0.6, cooldown: 0.5 };                   // V: one bob-and-weave under the blow, then a short cooldown
export const GUARD = { time: 0.35, cooldown: 0.6, taken: 0.6 };     // B: a single parry attempt; a mistimed one still takes 40% off
export const PARRY = { chance: 0.3, window: 0.18 };  // share of mid blows that offer a parry; how early B may be pressed
