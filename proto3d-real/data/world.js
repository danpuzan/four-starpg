// The First Star map as data: key places, paths, fragments, enemy packs and rewards.
// 1 world unit = 1 meter. North = -Z.

export const START = { x: 0, z: 35 };
export const CAMP = { x: 0.6, z: 30.5 };
export const LUMEN_POS = { x: -1.6, z: 30.2 };
export const RUINS = { x: 0, z: -1 };
export const WEST = { x: -13, z: 21 };
export const EAST = { x: 13.5, z: 11 };
export const GATE = { x: 0, z: -10 };
export const ARENA = { x: 0, z: -41, r: 12.5 };
export const STAR_POS = { x: 0, z: -48.5 };
export const BOUNDS = { minX: -19, maxX: 19, minZ: -54, maxZ: 40 };
export const SOUTH_PATH = [[0, 39], [0.6, 30], [-1.2, 22], [0.5, 14], [0, 7.5]];
export const NORTH_PATH = [[0, -10.5], [0.8, -18], [-0.6, -25], [0, -31]];
export const FRAGMENTS = [[-13.5, 22.3], [5.8, -7.6], [14, 12.6]];

// Elevation (Dan 12/09: "elevation and irregular layouts, maybe one of the stars being up a hill in a raised clearing").
// Hills: a flat-topped rise (plateau of radius r * flat, sloping out to r) of height h. The east star fragment sits up
// on the first one, with an old shrine. Beyond the playable edges the forest floor rolls up into hills too.
export const HILLS = [
  { x: 14.2, z: 12.4, r: 8.5, h: 2.4, flat: 0.55 },
];
export const EDGE_ROLL = { amp: 2.6, scale: 0.09, rise: 7 };   // how high and how wide the hills beyond the edges are

// packs: the west clearing, the lone lurker by the road, the ruins, the east stones, the ravine.
// dormant = hidden until the boss calls them in phase 2.
export const PACKS = [
  { pack: 'west', type: 'hollow', at: [[-11, 19.5], [-15, 20.5], [-13, 24.5]] },
  { pack: 'lurker', type: 'hollow', at: [[7.5, 25]] },
  { pack: 'ruins', type: 'wisp', at: [[6.5, -4.5], [-5.5, -6.5], [2.5, -8.4]] },
  { pack: 'ruins', type: 'hollow', at: [[-6.5, 2.5]] },
  { pack: 'east', type: 'hollow', at: [[12, 13.8], [15.5, 9.8]] },
  { pack: 'east', type: 'wisp', at: [[13.5, 15.5]] },
  { pack: 'ravine', type: 'hollow', at: [[2.5, -19], [-2.2, -21.5]] },
];
export const BOSS_ADDS = { type: 'wisp', at: [[-7, -40], [7, -40]] };

// rewards. dropChance = odds a normal kill drops an item; champions ("Starstruck", glowing gold) always drop two,
// Glimmering or better. Pack level = item level of what drops there, so the far side of the map drops better gear.
export const REWARD = {
  xp: { wisp: 15, hollow: 20, boss: 350, fragment: 30, gate: 50 },
  dropChance: { wisp: 0.3, hollow: 0.35 },
  dust: { wisp: [1, 3], hollow: [2, 4] },
  champion: { chance: 0.12, hp: 2.5, xp: 3 },
  packLevel: { west: 1, lurker: 2, ruins: 2, east: 3, ravine: 4, boss: 5 },
  bossLevel: 6,
  bag: 24,
};
