// The hub town (Dan 12/09): a home base in the style of a PoE/Diablo town, outdoors, dark wet brick under the stars,
// with four portals to the North, East, West and South stars. Each portal leads to the world of one major star whose
// balance must be restored (story tie-in). The North star is the current map (The First Star). NPCs and shops grow here.
// Same world as the first map, far to the east, so no loading: portals ask, fade out and move you.
// Coordinates are relative to `center` unless noted. 1 unit = 1 meter, north = -Z.
//
// Layout v2 (Dan: "make the hub look way better - reference other professional games' hub-like maps"): like PoE's
// towns and Diablo IV's Kyovashad - a compact square walled in by tightly packed houses, each portal at the end of a
// short street flanked by braziers, warm light pools against the cold moonlight, and dressing along every wall.

export const HUB = {
  center: { x: 200, z: 0 },
  half: 15,                        // the walkable square: center +-half
  spawn: { x: 0, z: 7 },           // where you arrive from a portal or wake after dying here
};

// the four star portals, each closing a street. `to` = the map it opens; null = that star is still dark (not built yet)
export const PORTALS = [
  { id: 'north', name: 'The North Star', at: [0, -15.5], face: 0, color: [0.55, 0.8, 1.6], to: 'ruins' },
  { id: 'east', name: 'The East Star', at: [15.5, 0], face: -Math.PI / 2, color: [1.6, 0.75, 0.35], to: null },
  { id: 'south', name: 'The South Star', at: [0, 15.5], face: Math.PI, color: [0.6, 1.5, 0.8], to: null },
  { id: 'west', name: 'The West Star', at: [-15.5, 0], face: Math.PI / 2, color: [1.3, 0.55, 1.6], to: null },
];

// the portal in the first map that leads home (absolute coordinates, near Elder Lumen's camp)
export const RUINS_HOME_PORTAL = { at: [-5, 37.6], face: Math.PI, color: [1.5, 1.3, 0.8] };

// people and things you can use (F or click when close)
export const NPCS = [
  { id: 'merchant', name: 'Stardust Merchant', at: [-7.5, -6], prompt: 'Trade' },
  { id: 'stash', name: 'Stash', at: [7.5, -6.5], prompt: 'Stash' },
];

// buildings from the building kit (art/hubkit.glb, made by tools/blender/hubkit.py); w x d = ground floor footprint
export const KIT = {
  house_A: { w: 7.0, d: 5.6 },   // two floors, chimney, hanging sign, balcony, plaster patches
  house_B: { w: 6.0, d: 5.0 },   // two floors, steep sagging roof, outside stair on the right
  house_C: { w: 8.0, d: 5.6 },   // one floor, long, chimney, lean-to shed on the left
  house_D: { w: 5.2, d: 5.4 },   // three floors, narrow, tall, leaning
  house_E: { w: 6.5, d: 5.2 },   // two floors, patched, sagging, leaning the other way
  house_F: { w: 7.5, d: 6.0 },   // two floors, balcony, lean-to
  house_G: { w: 5.6, d: 5.0 },   // two floors, steep, outside stair, sagging and leaning
  house_H: { w: 6.8, d: 5.4 },   // three floors, balcony
};
// kind, centre, the direction the front door faces (into the square), and `turn`: a few degrees off square, so the
// streets bend a little and nothing lines up like a grid (12/09 review: "flat and symmetrical")
export const BUILDINGS = [
  // north-west
  { kind: 'house_A', at: [-7.6, -18.9], door: [0, 1], turn: 0.05 },
  { kind: 'house_G', at: [-14.2, -19.6], door: [0, 1], turn: -0.08 },
  { kind: 'house_E', at: [-19.2, -12.6], door: [1, 0], turn: 0.06 },
  { kind: 'house_C', at: [-19.6, -5.2], door: [1, 0], turn: -0.04 },
  // north-east
  { kind: 'house_B', at: [7.2, -18.2], door: [0, 1], turn: -0.06 },
  { kind: 'house_F', at: [15.0, -20.4], door: [0, 1], turn: 0.1 },
  { kind: 'house_D', at: [19.0, -11.0], door: [-1, 0], turn: -0.05 },
  { kind: 'house_H', at: [19.8, -4.4], door: [-1, 0], turn: 0.07 },
  // south-east
  { kind: 'house_C', at: [8.6, 19.4], door: [0, -1], turn: 0.04 },
  { kind: 'house_E', at: [16.0, 18.4], door: [0, -1], turn: -0.12 },
  { kind: 'house_G', at: [19.4, 11.2], door: [-1, 0], turn: 0.05 },
  { kind: 'house_A', at: [19.9, 4.6], door: [-1, 0], turn: -0.03 },
  // south-west
  { kind: 'house_H', at: [-7.4, 19.2], door: [0, -1], turn: -0.05 },
  { kind: 'house_F', at: [-14.6, 19.8], door: [0, -1], turn: 0.09 },
  { kind: 'house_B', at: [-19.6, 12.4], door: [1, 0], turn: -0.07 },
  { kind: 'house_D', at: [-19.2, 5.8], door: [1, 0], turn: 0.04 },
];

// the raised heart of the square (12/09 review: "flat"): a round terrace on a retaining wall, a step up from the
// streets, with a flight of stairs toward each portal. The star dais, lamps and benches stand on it.
export const TERRACE = { r: 7.6, h: 0.75, stairWidth: 3.2, run: 1.7 };

// the skyline beyond the roofs: a town wall all round with towers, the observatory as the landmark, cliffs and firs
export const SKYLINE = {
  wallHalf: 29,                  // the wall is a square of this half-size around the centre
  observatory: [12.5, -26.5],    // the star-tower: the town's landmark, seen over the north roofs from everywhere
};

// generic working spaces (Dan: their purpose gets decided later): a market row and a well
export const STALLS = [
  { at: [9.2, 6.6], face: -0.9, stripes: ['#7a5a2a', '#2a2438'] },
  { at: [6.4, 10.0], face: -0.55, stripes: ['#2a4a3a', '#cfc3a6'] },
];
export const WELL = [-9.8, 8.8];

// fire bowls on iron stands either side of each portal; one real light per portal (lights are costly in browsers)
export const BRAZIERS = [
  [-3.6, -13.4], [3.6, -13.4], [13.4, -3.6], [13.4, 3.6], [-3.6, 13.4], [3.6, 13.4], [-13.4, -3.6], [-13.4, 3.6],
];

// banners: midnight-blue cloth with a gold star, hanging from tall poles along the north street
export const BANNERS = [[-3.2, -10.2], [3.2, -10.2], [-10.2, 3.2], [10.2, 3.2]];

// lanterns on posts around the star dais; the first two also cast real light
export const LANTERNS = [[-4.2, -4.2], [4.2, 4.2], [4.2, -4.2], [-4.2, 4.2]];

// props (Poly Haven CC0 models): id, at, rot (radians), h = height in metres, y = lift (on a table)
export const PROPS = [
  // the merchant's corner: crates and a table with a jug and a pot (Poly Haven's barrels are painted oil drums: not used)
  { id: 'old_military_crate', at: [-10.4, -7.4], rot: 0.3, h: 0.55 },
  { id: 'old_military_crate', at: [-10.2, -8.3], rot: -0.2, h: 0.55 },
  { id: 'old_military_crate', at: [-10.3, -7.85], rot: 0.1, h: 0.55, y: 0.55 },
  { id: 'WoodenTable_01', at: [-4.6, -7.4], rot: 0, h: 0.8 },
  { id: 'jug_01', at: [-4.4, -7.3], rot: 0, h: 0.3, y: 0.8 },
  { id: 'ceramic_pot', at: [-4.9, -7.5], rot: 0, h: 0.28, y: 0.8 },
  // along the house fronts
  { id: 'old_military_crate', at: [11.5, -14.6], rot: 0.1, h: 0.55 },
  { id: 'old_military_crate', at: [-11.8, 14.6], rot: -0.4, h: 0.55 },
  { id: 'planter_box_01', at: [-10.6, -14.9], rot: 0, h: 0.6 },
  { id: 'planter_box_01', at: [10.5, -14.9], rot: 0, h: 0.6 },
  { id: 'planter_box_01', at: [-14.9, -9.2], rot: 1.57, h: 0.6 },
  { id: 'planter_box_01', at: [14.9, 9.0], rot: 1.57, h: 0.6 },
  { id: 'planter_box_01', at: [10.8, 14.9], rot: 0, h: 0.6 },
  { id: 'potted_plant_01', at: [-14.6, 8.6], rot: 0, h: 1.1 },
  { id: 'potted_plant_01', at: [14.6, -8.6], rot: 0, h: 1.1 },
  { id: 'potted_plant_01', at: [-4.8, 14.8], rot: 0, h: 1.1 },
  // benches around the star dais, up on the terrace
  { id: 'painted_wooden_bench', at: [2.6, 4.6], rot: -0.5, h: 0.9, y: 0.75 },
  { id: 'painted_wooden_bench', at: [-4.6, 2.4], rot: 1.1, h: 0.9, y: 0.75 },
  { id: 'painted_wooden_bench', at: [4.8, -2.2], rot: -2.0, h: 0.9, y: 0.75 },
  // the market row's goods
  { id: 'old_military_crate', at: [10.6, 5.6], rot: 0.5, h: 0.55 },
  { id: 'ceramic_pot', at: [9.0, 6.7], rot: 0, h: 0.3, y: 0.9 },
  { id: 'jug_01', at: [6.3, 10.1], rot: 0, h: 0.3, y: 0.9 },
  { id: 'planter_box_01', at: [-10.8, 10.4], rot: 0.4, h: 0.6 },
  // iron gates closing the corner alleys
  { id: 'large_iron_gate', at: [-16.2, -16.2], rot: 0.78, h: 3.2 },
  { id: 'large_iron_gate', at: [16.2, -16.2], rot: -0.78, h: 3.2 },
  { id: 'large_iron_gate', at: [-16.2, 16.2], rot: -0.78, h: 3.2 },
  { id: 'large_iron_gate', at: [16.2, 16.2], rot: 0.78, h: 3.2 },
];

// the merchant gambles: pay stardust for a random item of the slot you pick (your level decides the item level)
export const SHOP = { basePrice: 14, perLevel: 3 };
export const STASH_SIZE = 24;
