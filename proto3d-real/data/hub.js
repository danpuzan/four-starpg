// The hub town (Dan 12/09): a home base in the style of a PoE/Diablo town, outdoors, dark wet brick under the stars,
// with four portals to the North, East, West and South stars. Each portal leads to the world of one major star whose
// balance must be restored (story tie-in). The North star is the current map (The First Star). NPCs and shops grow here.
// Same world as the first map, far to the east, so no loading: portals fade out and move you. Coordinates are relative
// to CENTER unless noted. 1 unit = 1 meter, north = -Z.

export const HUB = {
  center: { x: 200, z: 0 },
  half: 21,                        // the walkable square: center +-half
  spawn: { x: 0, z: 9 },           // where you arrive from a portal or wake after dying here
};

// the four star portals. `to` = the map they open; null = that star is still dark (not built yet)
export const PORTALS = [
  { id: 'north', name: 'The North Star', at: [0, -17.5], face: 0, color: [0.55, 0.8, 1.6], to: 'ruins' },
  { id: 'east', name: 'The East Star', at: [17.5, 0], face: -Math.PI / 2, color: [1.6, 0.75, 0.35], to: null },
  { id: 'south', name: 'The South Star', at: [0, 17.5], face: Math.PI, color: [0.6, 1.5, 0.8], to: null },
  { id: 'west', name: 'The West Star', at: [-17.5, 0], face: Math.PI / 2, color: [1.3, 0.55, 1.6], to: null },
];

// the portal in the first map that leads home (absolute coordinates, near Elder Lumen's camp)
export const RUINS_HOME_PORTAL = { at: [-5, 37.6], face: Math.PI, color: [1.5, 1.3, 0.8] };

// people and things you can use (F or click when close)
export const NPCS = [
  { id: 'merchant', name: 'Stardust Merchant', at: [-7, -6], prompt: 'Trade' },
  { id: 'stash', name: 'Stash', at: [7, -6.5], prompt: 'Stash' },
];

// buildings around the square: x, z = centre; w x d footprint; h = wall height; facing = where the door looks
export const BUILDINGS = [
  { at: [-13, -13], w: 7, d: 6, h: 6.5, door: [1, 0] },
  { at: [13, -13], w: 7, d: 6, h: 7.5, door: [-1, 0] },
  { at: [-13, 13], w: 7, d: 6, h: 6, door: [1, 0] },
  { at: [13, 13], w: 7, d: 6, h: 7, door: [-1, 0] },
  { at: [-7.5, -19], w: 6, d: 4, h: 5.5, door: [0, 1] },
  { at: [7.5, -19], w: 6, d: 4, h: 5.5, door: [0, 1] },
  { at: [-7.5, 19], w: 6, d: 4, h: 5, door: [0, -1] },
  { at: [7.5, 19], w: 6, d: 4, h: 5, door: [0, -1] },
];

// lanterns on posts; the first four also cast real light (lights are expensive in the browser)
export const LANTERNS = [[-4, -4], [4, -4], [-4, 4], [4, 4], [-10, 0], [10, 0], [0, -10], [0, 10]];

// the merchant's gamble: pay stardust for a random item of the slot you pick (your level decides the item level)
export const SHOP = { basePrice: 14, perLevel: 3 };
export const STASH_SIZE = 24;
