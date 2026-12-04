// World data: map layout, enemies, story text.
// Edit this file to change the map, balance, or dialogue - no engine code needed.

const TILE = 16;            // art is drawn at 16x16 pixels
const SCALE = 3;            // ...and shown 3x bigger
const TS = TILE * SCALE;    // 48 screen pixels per tile
const FONT = '"Lucida Console", "Courier New", monospace';

// Legend:  . grass   , tall grass   * flowers   = path      (walkable)
//          T tree    ~ water        # wall      S shrine    (blocked)
const MAP = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T.....,......T.......~~~~~~..T',
  'T..*...##S##.T.......~~~~~~..T',
  'T..............,......~~~~...T',
  'T.........=========.....~~...T',
  'T...,.....=.......=..........T',
  'T.....TT..=.......=....TT....T',
  'T.....TT..=...*...=....TT..*.T',
  'T.........=.......==========.T',
  'T..*......=..,...............T',
  'T.........=.........TT.......T',
  'T~~~......=.........TT...*...T',
  'T~~~~.....=..................T',
  'T~~~~.....======......,......T',
  'T~~~...........=.....TT......T',
  'T.....TT.......=.....TT...*..T',
  'T.....TT..*....=.............T',
  'T..............=......,......T',
  'T............................T',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];
const MAP_W = MAP[0].length;
const MAP_H = MAP.length;

const WALKABLE = new Set(['.', ',', '*', '=']);
const TILE_KEYS = {
  '.': 'grass', ',': 'grass2', '*': 'flowers', '=': 'path',
  '~': 'water0', 'T': 'tree', '#': 'wall', 'S': 'shrine',
};

const START = { x: 9, y: 5 };
const ELDER = { x: 9, y: 3 };

// The village (top-left) is a safe zone: enemies never wander into it.
const SAFE_ZONE = { maxX: 12, maxY: 6 };

const SPAWNS = [
  { x: 25, y: 5, type: 'wisp' },
  { x: 14, y: 10, type: 'slime' },
  { x: 5, y: 16, type: 'slime' },
  { x: 24, y: 16, type: 'wisp' },
  { x: 19, y: 12, type: 'slime' },
  { x: 12, y: 17, type: 'slime' },
];

const ENEMIES = {
  slime: { name: 'Void Slime', tex: 'slime', hp: 12, atk: 5, def: 1, xp: 5 },
  wisp: { name: 'Star Wisp', tex: 'wisp', hp: 9, atk: 7, def: 0, xp: 7 },
};

const STAR_STRIKE_COST = 4;
const POTION_HEAL = 12;

function xpToNext(level) {
  return level * 10;
}

// Quest stages: 0 = not started, 1 = hunting, 2 = return to elder, 3 = first star restored
function elderLines(s) {
  switch (s.quest) {
    case 0:
      return [
        'Ah... a traveler, under a sky missing four stars.',
        'Long ago, four stars watched over this land. One night they fell, and shadows crept out of the dark.',
        'Void Slimes and Star Wisps now roam where the starlight faded.',
        'Defeat 3 of them and I may sense where the first star fell. Come back to me whenever you need healing.',
      ];
    case 1:
      return [
        `You have defeated ${s.kills} of 3. The shadows still stir.`,
        'Rest a moment... there. Your wounds are healed.',
      ];
    case 2:
      return [
        'You did it! The shadows grow thin, and look -',
        'A fragment of the first star has returned to the shrine!',
        'Take these potions. Three stars are still lost... your journey is only beginning.',
      ];
    default:
      return [
        'The first star shines again. Three more lie somewhere beyond these lands...',
        '(More of the story is coming soon!)',
      ];
  }
}

function questText(s) {
  switch (s.quest) {
    case 0: return 'Quest: Speak with Elder Lumen at the shrine';
    case 1: return `Quest: Defeat the shadows (${s.kills}/3)`;
    case 2: return 'Quest: Return to Elder Lumen';
    default: return 'Quest: The first star is restored - more coming soon';
  }
}
