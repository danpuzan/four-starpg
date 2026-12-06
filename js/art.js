// Art: the CC0 base pack (assets/zelda-like) is recolored at load time into the game's own
// twilight "starfall" palette, and the unique pieces (wisps, crystals, glows, effects) are drawn in code.

const OUTLINE = '#1b1b2f';

// Overworld.png is a 40-column grid of 16x16 tiles; OW(col, row) = frame number.
const OW = (col, row) => row * 40 + col;
const GROUND = {
  grass: [OW(0, 0), OW(0, 9)],
  tufts: OW(1, 9),
  flowers: [OW(0, 8), OW(1, 8)],
  path: OW(1, 30),
  water: [OW(4, 4), OW(4, 3)],
  wall: OW(23, 4),
};
// Multi-tile pieces glued into single images: [startCol, startRow, widthInTiles, heightInTiles]
const COMPOSITES = {
  tree: [5, 16, 2, 2],
  statue: [8, 31, 2, 2],
  house: [6, 0, 5, 5],
};

// The Star Wisp stays fully hand-made in code - it is a creature of light, not part of the base pack.
const WISP = {
  palette: { c: '#5fd3ff', w: '#d8f6ff', k: OUTLINE },
  rows: [
    '................',
    '.......c........',
    '.......c........',
    '......cwc.......',
    '..c..cwwwc..c...',
    '...ccwwwwwcc....',
    '....cwwkwkwc....',
    '...cwwwwwwwwc...',
    '.ccwwwwwwwwwwcc.',
    '...cwwwwwwwwc...',
    '....cwwwwwwc....',
    '.....cwwwwc.....',
    '....cc.cc.cc....',
    '...c...cc...c...',
    '................',
    '................',
  ],
};

const CRYSTAL = {
  palette: { c: '#7fd8ff', w: '#effcff', v: '#b98cff', d: '#2a2350' },
  rows: [
    '....w.....',
    '...cwc....',
    '...cwc..v.',
    '..cwwc.vwv',
    '..cwcc.vwv',
    '.cwwcc.vwv',
    '.cwccc.vv.',
    'cwwccccv..',
    'cwccccvv..',
    'ccccccvv..',
    '.dddddd...',
  ],
};

const STAR_PATTERN = [
  '...y...',
  '...y...',
  'yyyyyyy',
  '.yyyyy.',
  '..yyy..',
  '.yy.yy.',
  'yy...yy',
];

// ---------- loading ----------

// Images are embedded as data URIs (js/assets.js) so the game also works when opened from disk.
function loadEmbeddedImages(onDone) {
  const keys = Object.keys(EMBEDDED_IMAGES);
  const images = {};
  let remaining = keys.length;
  for (const key of keys) {
    const img = new Image();
    img.onload = () => {
      images[key] = img;
      remaining--;
      if (remaining === 0) onDone(images);
    };
    img.src = EMBEDDED_IMAGES[key];
  }
}

// ---------- recoloring ----------

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  s = Math.min(1, Math.max(0, s));
  l = Math.min(1, Math.max(0, l));
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [hue(h + 1 / 3) * 255, hue(h) * 255, hue(h - 1 / 3) * 255];
}

// Returns a canvas copy of the image with every pixel passed through recolor(h, s, l) -> [h, s, l].
function recolorImage(img, recolor) {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const [h, s, l] = recolor(...rgbToHsl(px[i], px[i + 1], px[i + 2]));
    const [r, g, b] = hslToRgb(h, s, l);
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = Math.min(255, b * 1.03 + 5);   // everything leans a little toward twilight blue
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

const PALETTES = {
  // Foliage -> teal, water -> deep indigo, wood and stone -> muted and darker.
  twilight(h, s, l) {
    if (s > 0.15 && h >= 60 && h <= 170) return [h + 24, s * 0.8, l * 0.86];
    if (s > 0.15 && h >= 175 && h <= 250) return [h + 20, s * 0.9, l * 0.78];
    return [h, s * 0.8, l * 0.9];
  },
  // The hero's red shirt becomes a star-blue cloak.
  hero(h, s, l) {
    if (s > 0.35 && (h < 14 || h > 335)) return [222, s * 0.85, l * 1.05];
    return [h, s, l];
  },
  // Bark -> shadowy violet, leaves -> glowing cyan.
  shadowStump(h, s, l) {
    if (s > 0.12 && h >= 5 && h <= 50) return [268, s * 0.6, l * 0.8];
    if (s > 0.2 && h >= 70 && h <= 170) return [186, 0.95, Math.min(0.78, l * 1.3)];
    return [h, s, l];
  },
};

// ---------- building textures ----------

// Adds a canvas as a texture cut into numbered frames (left to right, top to bottom).
function addSheet(scene, key, canvas, frameW, frameH) {
  const tex = scene.textures.addCanvas(key, canvas);
  const cols = Math.floor(canvas.width / frameW);
  const rows = Math.floor(canvas.height / frameH);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) tex.add(r * cols + c, 0, c * frameW, r * frameH, frameW, frameH);
  }
  return tex;
}

function addComposite(scene, key, sheet, [col, row, w, h]) {
  const canvas = document.createElement('canvas');
  canvas.width = w * TILE;
  canvas.height = h * TILE;
  canvas.getContext('2d').drawImage(sheet, col * TILE, row * TILE, w * TILE, h * TILE, 0, 0, w * TILE, h * TILE);
  scene.textures.addCanvas(key, canvas);
}

// Draws a letter-grid sprite onto a new canvas (shared by the 2D game and the 3D test).
function pixelCanvas(sprite) {
  const canvas = document.createElement('canvas');
  canvas.width = sprite.rows[0].length;
  canvas.height = sprite.rows.length;
  const ctx = canvas.getContext('2d');
  sprite.rows.forEach((row, y) => {
    for (let x = 0; x < canvas.width; x++) {
      const color = sprite.palette[row[x]];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  return canvas;
}

function makePixelTexture(scene, key, sprite) {
  scene.textures.addCanvas(key, pixelCanvas(sprite));
}

function makeCanvasTexture(scene, key, w, h, draw) {
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  const px = (x, y, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  };
  draw(ctx, px);
  tex.refresh();
}

function drawStar(px, ox, oy, color) {
  STAR_PATTERN.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === 'y') px(ox + x, oy + y, color);
    }
  });
}

// Moves the whole drawing down (dy > 0) or up (dy < 0) - a cheap bounce frame.
function shiftRows(rows, dy) {
  const blank = '.'.repeat(rows[0].length);
  if (dy > 0) return [...Array(dy).fill(blank), ...rows.slice(0, rows.length - dy)];
  return [...rows.slice(-dy), ...Array(-dy).fill(blank)];
}

// Elder Lumen: painted over the pack's blank NPC template (front-facing frame).
function makeElderTexture(scene, npcImage) {
  scene.textures.addCanvas('elder', elderCanvas(npcImage));
}

function elderCanvas(npcImage) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(npcImage, 0, 0, 16, 32, 0, 0, 16, 32);
  const data = ctx.getImageData(0, 0, 16, 32);
  const px = data.data;
  const set = (i, hex) => {
    px[i] = parseInt(hex.slice(1, 3), 16);
    px[i + 1] = parseInt(hex.slice(3, 5), 16);
    px[i + 2] = parseInt(hex.slice(5, 7), 16);
  };
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4;
      if (px[i + 3] < 200) continue;                        // transparent or baked shadow
      const light = (px[i] + px[i + 1] + px[i + 2]) / 765;
      if (light < 0.3) continue;                            // keep the outline
      if (y <= 9) set(i, '#6a44b0');                        // hood
      else if (y >= 13 && y <= 19 && x >= 4 && x <= 11) set(i, '#eeeeee');   // beard
      else if (y >= 18) set(i, light > 0.75 ? '#8e5bd6' : '#5e3a9a');         // robe
    }
  }
  set((11 * 16 + 6) * 4, OUTLINE);   // eyes
  set((11 * 16 + 9) * 4, OUTLINE);
  ctx.putImageData(data, 0, 0);
  // staff with a star on top
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(13, 9, 1, 20);
  ctx.fillStyle = '#ffd84a';
  ctx.fillRect(12, 7, 3, 1);
  ctx.fillRect(13, 6, 1, 3);
  return canvas;
}

function makeEffectTextures(scene) {
  makeCanvasTexture(scene, 'blank16', 16, 16, () => {});

  const sparkColors = { gold: '#ffd84a', cyan: '#5fd3ff', purple: '#b98cff', white: '#ffffff' };
  for (const [name, color] of Object.entries(sparkColors)) {
    makeCanvasTexture(scene, 'spark-' + name, 2, 2, (ctx) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 2, 2);
    });
  }
  makeCanvasTexture(scene, 'dust', 2, 2, (ctx) => {
    ctx.fillStyle = '#d8cfe8';
    ctx.fillRect(0, 0, 2, 2);
  });
  makeCanvasTexture(scene, 'starbit', 7, 7, (ctx, px) => {
    drawStar(px, 0, 0, '#ffd84a');
    px(3, 3, '#ffffff');
  });
  makeCanvasTexture(scene, 'orb', 6, 6, (ctx, px) => {
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        const d = Math.hypot(x - 2.5, y - 2.5);
        if (d < 3) px(x, y, d < 1.5 ? '#ffffff' : '#5fd3ff');
      }
    }
  });

  // Potion bottle (loot drop)
  const bottle = {
    palette: { k: OUTLINE, t: '#8a5a2b', w: '#ffffff', r: '#ff4f6f' },
    rows: ['..kkkk..', '..kttk..', '...kk...', '..kwwk..', '.krrrrk.', 'krwrrrrk', 'krwrrrrk', 'krrrrrrk', '.krrrrk.', '..kkkk..'],
  };
  makePixelTexture(scene, 'potion', bottle);

  makeCanvasTexture(scene, 'shadow', 14, 5, (ctx) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(7, 2.5, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft round light, tinted per use (hero light, shrine, wisps, crystals, fireflies)
  makeCanvasTexture(scene, 'glow', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

  // Darkened screen edges
  makeCanvasTexture(scene, 'vignette', 768, 576, (ctx) => {
    const g = ctx.createRadialGradient(384, 288, 180, 384, 288, 520);
    g.addColorStop(0, 'rgba(6,6,30,0)');
    g.addColorStop(1, 'rgba(6,6,30,0.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 768, 576);
  });
}

function makeAnimations(scene) {
  // character.png: 16x32 walk frames, 17 per row. Rows: down, right, up, left.
  const walkRows = { down: 0, right: 1, up: 2, left: 3 };
  for (const [dir, row] of Object.entries(walkRows)) {
    scene.anims.create({
      key: 'hero-walk-' + dir,
      frames: scene.anims.generateFrameNumbers('hero', { start: row * 17, end: row * 17 + 3 }),
      frameRate: 8,
      repeat: -1,
    });
  }
  // Sword swings: 32x32 frames, 8 per row, rows 4-7 = down, up, right, left.
  const attackRows = { down: 4, up: 5, right: 6, left: 7 };
  for (const [dir, row] of Object.entries(attackRows)) {
    scene.anims.create({
      key: 'hero-attack-' + dir,
      frames: scene.anims.generateFrameNumbers('heroAttack', { start: row * 8, end: row * 8 + 3 }),
      frameRate: 22,
      repeat: 0,
    });
  }
  // log.png: 32x32 frames, 6 per row. Rows: down, up, right, left; column 4 = sleeping.
  const stumpRows = { down: 0, up: 1, right: 2, left: 3 };
  for (const [dir, row] of Object.entries(stumpRows)) {
    scene.anims.create({
      key: 'stump-walk-' + dir,
      frames: scene.anims.generateFrameNumbers('stump', { start: row * 6, end: row * 6 + 3 }),
      frameRate: 7,
      repeat: -1,
    });
  }
  scene.anims.create({ key: 'stump-sleep', frames: scene.anims.generateFrameNumbers('stump', { frames: [4, 10, 16, 22] }), frameRate: 2, repeat: -1 });
  scene.anims.create({ key: 'wisp-idle', frames: [{ key: 'wisp-0' }, { key: 'wisp-1' }], frameRate: 4, repeat: -1 });
}

function makeAllTextures(scene, images) {
  const world = recolorImage(images.Overworld, PALETTES.twilight);
  addSheet(scene, 'ow', world, TILE, TILE);
  for (const [key, area] of Object.entries(COMPOSITES)) addComposite(scene, key, world, area);

  const hero = recolorImage(images.character, PALETTES.hero);
  addSheet(scene, 'hero', hero, 16, 32);
  const heroCopy = document.createElement('canvas');
  heroCopy.width = hero.width;
  heroCopy.height = hero.height;
  heroCopy.getContext('2d').drawImage(hero, 0, 0);
  addSheet(scene, 'heroAttack', heroCopy, 32, 32);
  addSheet(scene, 'stump', recolorImage(images.log, PALETTES.shadowStump), 32, 32);
  makeElderTexture(scene, images.NPC_test);

  makePixelTexture(scene, 'wisp-0', WISP);
  makePixelTexture(scene, 'wisp-1', { palette: WISP.palette, rows: shiftRows(WISP.rows, -1) });
  makePixelTexture(scene, 'crystal', CRYSTAL);
  makeEffectTextures(scene);
  makeAnimations(scene);
}

// Twinkling night-sky background used by the title and class screens.
function drawStarfield(scene, count) {
  const { width, height } = scene.scale;
  for (let i = 0; i < count; i++) {
    const size = Math.random() < 0.15 ? 3 : 2;
    const star = scene.add.rectangle(
      Math.random() * width, Math.random() * height, size, size, 0xffffff, Math.random() * 0.6 + 0.3);
    scene.tweens.add({
      targets: star,
      alpha: 0.1,
      duration: 800 + Math.random() * 1600,
      yoyo: true,
      repeat: -1,
      delay: Math.random() * 1500,
    });
  }
}
