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
  house_A: { w: 7.0, d: 5.6 },   // two floors, chimney, hanging sign
  house_B: { w: 6.0, d: 5.0 },   // two floors, steep roof
  house_C: { w: 8.0, d: 5.6 },   // one floor, long, chimney
  house_D: { w: 5.2, d: 5.4 },   // three floors, narrow and tall
};
// kind, centre, and the direction the front door faces (into the square). Each quadrant is an L of houses;
// the gaps on the axes are the four streets to the portals.
export const BUILDINGS = [
  // north-west
  { kind: 'house_A', at: [-7.8, -18.6], door: [0, 1] },
  { kind: 'house_D', at: [-13.8, -18.4], door: [0, 1] },
  { kind: 'house_B', at: [-18.4, -12.2], door: [1, 0] },
  { kind: 'house_C', at: [-18.9, -5.4], door: [1, 0] },
  // north-east
  { kind: 'house_B', at: [7.6, -18.3], door: [0, 1] },
  { kind: 'house_C', at: [14.6, -18.7], door: [0, 1] },
  { kind: 'house_D', at: [18.6, -11.6], door: [-1, 0] },
  { kind: 'house_A', at: [18.9, -5.2], door: [-1, 0] },
  // south-east
  { kind: 'house_C', at: [8.4, 18.6], door: [0, -1] },
  { kind: 'house_A', at: [15.4, 18.6], door: [0, -1] },
  { kind: 'house_B', at: [18.4, 11.8], door: [-1, 0] },
  { kind: 'house_D', at: [18.6, 5.6], door: [-1, 0] },
  // south-west
  { kind: 'house_D', at: [-7.2, 18.6], door: [0, -1] },
  { kind: 'house_B', at: [-13.2, 18.3], door: [0, -1] },
  { kind: 'house_A', at: [-18.9, 12.0], door: [1, 0] },
  { kind: 'house_C', at: [-18.9, 5.0], door: [1, 0] },
];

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
  // benches around the star dais
  { id: 'painted_wooden_bench', at: [0, 4.6], rot: 0, h: 0.9 },
  { id: 'painted_wooden_bench', at: [-4.6, 0], rot: 1.57, h: 0.9 },
  { id: 'painted_wooden_bench', at: [4.6, 0], rot: -1.57, h: 0.9 },
  // iron gates closing the corner alleys
  { id: 'large_iron_gate', at: [-16.2, -16.2], rot: 0.78, h: 3.2 },
  { id: 'large_iron_gate', at: [16.2, -16.2], rot: -0.78, h: 3.2 },
  { id: 'large_iron_gate', at: [-16.2, 16.2], rot: -0.78, h: 3.2 },
  { id: 'large_iron_gate', at: [16.2, 16.2], rot: 0.78, h: 3.2 },
];

// the merchant gambles: pay stardust for a random item of the slot you pick (your level decides the item level)
export const SHOP = { basePrice: 14, perLevel: 3 };
export const STASH_SIZE = 24;
