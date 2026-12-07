// Four-StaRPG loot, levels and character stats. Pure data and dice: no Three.js, no DOM.
// main.js drops what this rolls, draws it, and asks computeStats() what the hero can do.
// Items are stored as small plain objects (base index, rarity index, item level, affix ids + rolled values),
// so a whole bag fits in a few kilobytes when saving arrives.

// ---------- levels ----------
export const MAX_LEVEL = 20;
// level 1 -> 2 takes 50 xp; the steps grow gently, so the First Star takes you to about level 5 or 6
export function xpToNext(level) {
  return Math.round(50 + 40 * Math.pow(level - 1, 1.4));
}

// ---------- rarity ----------
// weight = how often it drops at 0 luck. Luck and the dry streak multiply every tier above Dull.
// At 0 luck: Dull 64%, Glimmering 27%, Bright 7.7%, Radiant 1.2%, Celestial 0.16%.
export const RARITIES = [
  { id: 'dull', name: 'Dull', color: '#c9c4b6', weight: 1000, affixes: [0, 0], beam: null, salvage: 1 },
  { id: 'glimmer', name: 'Glimmering', color: '#86aaff', weight: 420, affixes: [1, 2], beam: [0.5, 0.9, 2.6], salvage: 3 },
  { id: 'bright', name: 'Bright', color: '#f4d35e', weight: 120, affixes: [3, 4], beam: [2.6, 2.0, 0.6], salvage: 8 },
  { id: 'radiant', name: 'Radiant', color: '#ff8b3d', weight: 18, affixes: [3, 4], power: true, beam: [3.2, 1.2, 0.3], salvage: 25 },
  { id: 'celestial', name: 'Celestial', color: '#e690ff', weight: 2.5, affixes: [5, 5], power: true, boost: 1.25, beam: [2.4, 0.9, 3.4], salvage: 80 },
];
export const BRIGHT = 2;   // rarity index that ends a dry streak
// every item drop that is not Bright or better adds 8% to the odds of the next one (bad-luck protection)
export const DRY_STEP = 0.08;

// ---------- gear ----------
export const SLOTS = ['weapon', 'helm', 'chest', 'gloves', 'boots', 'amulet', 'ring'];
export const SLOT_NAMES = { weapon: 'Weapon', helm: 'Helm', chest: 'Chest', gloves: 'Gloves', boots: 'Boots', amulet: 'Amulet', ring: 'Ring' };
// implicit = the stat every copy of this base has; it grows with item level
export const BASES = [
  { slot: 'weapon', name: 'Wayfarer Blade', lvl: 1, implicit: { damage: 3 } },
  { slot: 'weapon', name: 'Moonsteel Sword', lvl: 3, implicit: { damage: 6 } },
  { slot: 'weapon', name: 'Starforged Greatblade', lvl: 5, implicit: { damage: 9 } },
  { slot: 'helm', name: 'Traveler\'s Hood', lvl: 1, implicit: { armor: 3 } },
  { slot: 'helm', name: 'Warden Mask', lvl: 4, implicit: { armor: 6 } },
  { slot: 'chest', name: 'Padded Coat', lvl: 1, implicit: { armor: 5, life: 5 } },
  { slot: 'chest', name: 'Plated Tabard', lvl: 3, implicit: { armor: 9, life: 8 } },
  { slot: 'gloves', name: 'Wrapped Gloves', lvl: 1, implicit: { armor: 2 } },
  { slot: 'gloves', name: 'Ashen Gauntlets', lvl: 3, implicit: { armor: 4, damage: 1 } },
  { slot: 'boots', name: 'Worn Boots', lvl: 1, implicit: { armor: 2, speedPct: 3 } },
  { slot: 'boots', name: 'Pathfinder Boots', lvl: 3, implicit: { armor: 3, speedPct: 6 } },
  { slot: 'amulet', name: 'Ember Pendant', lvl: 1, implicit: { damagePct: 4 } },
  { slot: 'amulet', name: 'Star Locket', lvl: 4, implicit: { luckPct: 10 } },
  { slot: 'ring', name: 'Iron Band', lvl: 1, implicit: { life: 6 } },
  { slot: 'ring', name: 'Moonstone Ring', lvl: 3, implicit: { critPct: 3 } },
];

// random stats. min..max at item level 0, plus `per` for every item level. Each affix rolls at most once per item.
export const AFFIXES = [
  { id: 'dmg', stat: 'damage', label: '+{v} damage to every hit', min: 1, max: 3, per: 0.5, slots: ['weapon', 'gloves', 'ring', 'amulet'] },
  { id: 'dmgPct', stat: 'damagePct', label: '+{v}% damage', min: 4, max: 9, per: 1, slots: ['weapon', 'gloves', 'amulet', 'ring'] },
  { id: 'life', stat: 'life', label: '+{v} maximum life', min: 6, max: 12, per: 3, slots: ['helm', 'chest', 'gloves', 'boots', 'amulet', 'ring'] },
  { id: 'armor', stat: 'armor', label: '+{v} armor', min: 3, max: 7, per: 2, slots: ['helm', 'chest', 'gloves', 'boots'] },
  { id: 'speed', stat: 'speedPct', label: '+{v}% movement speed', min: 4, max: 9, per: 0.3, slots: ['boots'] },
  { id: 'cdr', stat: 'cdrPct', label: '{v}% faster cooldowns', min: 3, max: 7, per: 0.3, slots: ['helm', 'gloves', 'amulet', 'ring'] },
  { id: 'crit', stat: 'critPct', label: '+{v}% critical strike chance', min: 2, max: 5, per: 0.2, slots: ['weapon', 'gloves', 'helm', 'amulet', 'ring'] },
  { id: 'leech', stat: 'lifeOnHit', label: '+{v} life for every enemy hit', min: 1, max: 2, per: 0.3, slots: ['weapon', 'gloves', 'ring'] },
  { id: 'regen', stat: 'regen', label: '+{v} life per second', min: 0.5, max: 1.2, per: 0.2, decimals: 1, slots: ['chest', 'helm', 'amulet'] },
  { id: 'luck', stat: 'luckPct', label: '+{v}% luck (better drops)', min: 5, max: 12, per: 1, slots: ['helm', 'boots', 'amulet', 'ring'] },
];

// Radiant and Celestial items carry one power: a rule change, not just bigger numbers. These are the chase.
export const POWERS = {
  twinMoon: { name: 'Twin Moon', text: 'A ghost blade repeats every slash a moment later for half damage.', slots: ['weapon', 'gloves'] },
  shatteredSky: { name: 'Shattered Sky', text: 'Starbolt splits into three.', slots: ['weapon', 'amulet', 'helm'] },
  cometWake: { name: 'Comet\'s Wake', text: 'Dash burns every enemy you pass through.', slots: ['boots', 'chest'] },
  emberHeart: { name: 'Ember Heart', text: 'Nova heals you 5% of your life for each enemy it hits.', slots: ['chest', 'amulet', 'ring'] },
  gravewalker: { name: 'Gravewalker', text: 'Every kill makes Dash ready again.', slots: ['boots', 'ring', 'helm'] },
  fortune: { name: 'Lantern of Fortune', text: '+50% luck. The stars like you.', slots: ['amulet', 'ring', 'helm'] },
};

const PREFIXES = ['Ashen', 'Gloam', 'Pale', 'Ember', 'Moonlit', 'Duskward', 'Lantern', 'Hollow', 'Quiet', 'Wanderer\'s', 'Starlit', 'Thorned'];
const SUFFIXES = ['of the Fox', 'of Embers', 'of the Long Night', 'of Quiet Stars', 'of the Warden', 'of Ash', 'of the Lantern',
  'of Falling Light', 'of the Ravine', 'of Old Roads'];

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// ---------- rolling ----------
export function rollRarity(luckPct, dry, minRarity = 0, rand = Math.random) {
  const boost = (1 + luckPct / 100) * (1 + dry * DRY_STEP);
  const weights = RARITIES.map((r, i) => (i < minRarity ? 0 : i === 0 ? r.weight : r.weight * boost));
  let roll = rand() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return 0;
}

let nextUid = 1;
export function rollItem(ilvl, rarity, rand = Math.random, slot = null) {
  const bases = BASES.map((b, i) => i).filter(i => BASES[i].lvl <= ilvl + 1 && (!slot || BASES[i].slot === slot));
  const base = pick(bases, rand);
  const b = BASES[base];
  const R = RARITIES[rarity];
  const item = { uid: nextUid++, base, rarity, ilvl, affixes: [] };
  const pool = AFFIXES.filter(a => a.slots.includes(b.slot));
  const count = R.affixes[0] + Math.floor(rand() * (R.affixes[1] - R.affixes[0] + 1));
  for (let i = 0; i < count && pool.length; i++) {
    const a = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    const raw = (a.min + rand() * (a.max - a.min) + a.per * ilvl) * (R.boost || 1);
    const f = Math.pow(10, a.decimals || 0);
    item.affixes.push({ id: a.id, v: Math.max(1 / f, Math.round(raw * f) / f) });
  }
  if (R.power) {
    const fits = Object.keys(POWERS).filter(k => POWERS[k].slots.includes(b.slot));
    item.power = pick(fits.length ? fits : Object.keys(POWERS), rand);
  }
  item.name = nameItem(item, rand);
  return item;
}

function nameItem(item, rand) {
  const b = BASES[item.base];
  if (item.power) return (item.rarity === 4 ? 'Celestial ' : '') + POWERS[item.power].name + ' ' + b.name;
  if (item.rarity === 2) return pick(PREFIXES, rand) + ' ' + b.name + ' ' + pick(SUFFIXES, rand);
  if (item.rarity === 1) return rand() < 0.5 ? pick(PREFIXES, rand) + ' ' + b.name : b.name + ' ' + pick(SUFFIXES, rand);
  return b.name;
}

// implicit values scale 15% per item level
export function implicitOf(item) {
  const out = {};
  const imp = BASES[item.base].implicit;
  for (const k in imp) out[k] = Math.round(imp[k] * (1 + item.ilvl * 0.15) * (RARITIES[item.rarity].boost || 1));
  return out;
}

const AFFIX_BY_ID = Object.fromEntries(AFFIXES.map(a => [a.id, a]));
export const STAT_LABELS = {
  damage: '+{v} damage to every hit', damagePct: '+{v}% damage', life: '+{v} maximum life', armor: '+{v} armor',
  speedPct: '+{v}% movement speed', cdrPct: '{v}% faster cooldowns', critPct: '+{v}% critical strike chance',
  lifeOnHit: '+{v} life for every enemy hit', regen: '+{v} life per second', luckPct: '+{v}% luck (better drops)',
};

// tooltip lines: [{ text, kind }] where kind is 'implicit' | 'affix' | 'power'
export function describe(item) {
  const lines = [];
  const imp = implicitOf(item);
  for (const k in imp) lines.push({ text: STAT_LABELS[k].replace('{v}', imp[k]), kind: 'implicit' });
  for (const a of item.affixes) lines.push({ text: AFFIX_BY_ID[a.id].label.replace('{v}', a.v), kind: 'affix' });
  if (item.power) lines.push({ text: POWERS[item.power].name + ': ' + POWERS[item.power].text, kind: 'power' });
  return lines;
}

// ---------- the hero's numbers ----------
// level: +6% damage and +12 life per level. Gear adds on top. Returns ready-to-use multipliers.
export function computeStats(level, equip) {
  const s = { level, damage: 0, damagePct: 6 * (level - 1), life: 100 + 12 * (level - 1), armor: 0, speedPct: 0, cdrPct: 0,
    critPct: 5, lifeOnHit: 0, regen: 0, luckPct: 0, powers: new Set() };
  for (const slot of SLOTS) {
    const item = equip[slot];
    if (!item) continue;
    const imp = implicitOf(item);
    for (const k in imp) s[k] += imp[k];
    for (const a of item.affixes) s[AFFIX_BY_ID[a.id].stat] += a.v;
    if (item.power) s.powers.add(item.power);
  }
  if (s.powers.has('fortune')) s.luckPct += 50;
  s.maxHp = Math.round(s.life);
  s.dmgMult = 1 + s.damagePct / 100;
  s.reduction = s.armor / (s.armor + 60);                 // 20 armor = 25% less damage taken, 60 armor = 50%
  s.speedMult = 1 + s.speedPct / 100;
  s.cdMult = 1 - Math.min(40, s.cdrPct) / 100;            // capped at 40% faster
  s.crit = Math.min(75, s.critPct) / 100;
  return s;
}
