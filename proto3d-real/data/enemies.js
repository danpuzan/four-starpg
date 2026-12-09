// Enemies as data: stats, attack patterns and the boss's numbers. Adding or retuning an enemy starts here.

// WoW-style aggro: enemies only notice you inside `aggro`, call packmates within `social`,
// and give up (evade, heal to full) when dragged further than `leash` from home
export const ENEMY = {
  wisp: { hp: 30, aggro: 7, social: 6, leash: 16, orbitRange: 5.5, shotEvery: 2.2, orbSpeed: 6.5, orbDamage: 10, respawn: 45, hitR: 0.5, hitY: 1.4 },
  hollow: { hp: 46, aggro: 6, social: 6, leash: 16, speed: 3.4, reach: 1.9, windup: 0.55, damage: 12, attackEvery: 1.5, respawn: 45, hitR: 0.6, hitY: 1.0 },
};

// Melee attack patterns: each enemy cycles through its list in order, so there is a pattern to learn.
//   height  low | mid | high (decides the answer: jump / block-parry / duck)
//   windup  seconds from the warning appearing to the blow landing (omitted = the enemy's own windup)
//   reach   extra reach over the enemy's base reach;  arc = half-angle of the warning cone (radians)
//   damage  multiplier on the enemy's damage;  recover = multiplier on the pause before its next attack
//   parry   this blow may offer the parry bar (PARRY.chance of the time)
//   slimeHeavy  with slime mobs on, this is the slime's heavy slam (its own captured move)
export const ATTACKS = {
  hollow: [
    { height: 'mid', reach: 0.4, arc: 0.9, parry: true },
    { height: 'low', windup: 0.7, reach: 0.4, arc: 0.9 },
    { height: 'high', windup: 0.7, reach: 0.4, arc: 0.9,
      slimeHeavy: { windup: 1.15, reach: 1.4, arc: 0.75, damage: 2, recover: 1.6 } },
    { height: 'mid', reach: 0.4, arc: 0.9, parry: true },
  ],
};

// The Warden (or the Smoke Wraith wearing its rig). Phase 2 starts below `phase2.below` of its life with a roar:
// wind-ups shorter, moves faster, rests less between attacks.
export const BOSS = { hp: 900, wake: 13.5, speed: 2.6, rest: 1.0, keepAway: 3.6,
  phase2: { below: 0.5, windup: 0.75, speed: 1.25, rest: 0.6 } };

// The boss's moves. It picks the first in `order` whose `when` fits (distance, phase, chance); otherwise `fallback`.
//   height: the answer (none = a red area, get out);  range/arc: the warning cone;  hit*: the real reach of the blow
export const BOSS_ATTACKS = {
  roar: { windup: 1.8, at: 0.3 },   // the phase change, once
  cleave: { windup: 1.0, height: 'low', range: 6, arc: 0.95, hitRange: 6.4, hitArc: 1.0, damage: 28, when: { maxDist: 6, chance: 0.6 } },
  volley: { windup: 0.7, height: 'mid', count: 7, spread: 1.4, speed: 7, damage: 10, when: { phase: 2, minDist: 6, chance: 0.55 } },
  slam: { windup: 1.4, radius: 3.2, hitRadius: 3.4, damage: 32, leapClamp: 9 },   // leaps onto where you stand
  order: ['cleave', 'volley'],
  fallback: 'slam',
};
