// World data: map layout, classes, abilities, enemies, story text.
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
const SHRINE = { x: 9, y: 2 };

// The village (top-left) is a safe zone: enemies never enter it or chase you inside.
const SAFE_ZONE = { maxX: 12, maxY: 6 };

function tileCenter(t) {
  return t * TS + TS / 2;
}

// ---------- the four starting classes (one per fallen star) ----------

const CLASSES = [
  {
    id: 'vanguard', name: 'Vanguard', genre: 'Action', color: 0xffd84a, available: true,
    tagline: 'Real-time spells and dashes.',
    best: 'Mobility and spell combos', quirk: 'Abilities run on cooldowns', weak: 'Fragile when cornered',
  },
  {
    id: 'brawler', name: 'Brawler', genre: 'Fighting game', color: 0xff6f6f, available: false,
    tagline: 'Read your foe. Land the combo.',
    best: 'Huge single-target damage', quirk: 'Timing-based inputs', weak: 'Struggles against groups',
  },
  {
    id: 'duelist', name: 'Duelist', genre: 'Card game', color: 0xb98cff, available: false,
    tagline: 'Build a deck. Draw your fate.',
    best: 'Flexible strategies', quirk: 'Random card draws', weak: 'Slow to start a fight',
  },
  {
    id: 'beastbinder', name: 'Beastbinder', genre: 'Monster tamer', color: 0x6fe08a, available: false,
    tagline: 'Befriend creatures to fight beside you.',
    best: 'A team of allies', quirk: 'Creatures level up on their own', weak: 'Weak on your own',
  },
];

// ---------- Vanguard abilities ----------

const ABILITIES = {
  slash: { name: 'Slash', label: 'Spc', icon: '⚔', cooldown: 380, mana: 0, level: 1 },
  bolt: { name: 'Star Bolt', label: 'J', icon: '✦', cooldown: 450, mana: 3, level: 1 },
  nova: { name: 'Nova', label: 'K', icon: '✺', cooldown: 3000, mana: 8, level: 2 },
  dash: { name: 'Dash', label: 'Shift', icon: '»', cooldown: 1100, mana: 0, level: 1 },
};
const ABILITY_ORDER = ['slash', 'bolt', 'nova', 'dash'];

const HERO_SPEED = 170;       // pixels per second
const MANA_REGEN = 2;         // mana per second
const NOVA_RADIUS = 2.5 * TS;
const POTION_HEAL = 12;
const POTION_DROP_CHANCE = 0.35;

// ---------- enemies ----------

const SPAWNS = [
  { x: 25, y: 5, type: 'wisp' },
  { x: 14, y: 10, type: 'slime' },
  { x: 5, y: 16, type: 'slime' },
  { x: 24, y: 16, type: 'wisp' },
  { x: 19, y: 12, type: 'slime' },
  { x: 12, y: 17, type: 'slime' },
];

// body = physics hitbox in art pixels: [width, height, offsetX, offsetY]
const ENEMIES = {
  slime: { name: 'Void Slime', tex: 'slime', hp: 12, speed: 70, contact: 3, xp: 5, sparks: 'purple', body: [12, 8, 2, 7] },
  wisp: { name: 'Star Wisp', tex: 'wisp', hp: 9, speed: 80, contact: 2, xp: 7, sparks: 'cyan', shoots: true, body: [10, 10, 3, 3] },
};
const ORB_DAMAGE = 4;

function xpToNext(level) {
  return level * 10;
}

// ---------- story ----------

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
