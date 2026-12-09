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

export const BOSS = { hp: 900, wake: 13.5, speed: 2.6, cleave: 28, slam: 32, orbDamage: 10 };
