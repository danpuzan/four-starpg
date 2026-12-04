// All art is drawn in code - no image files. Each sprite is a 16x16 grid of letters;
// each letter maps to a color in its palette ('.' = transparent).

const OUTLINE = '#1b1b2f';

const SPRITES = {
  hero: {
    palette: { k: OUTLINE, h: '#5a3a22', s: '#f2c9a0', b: '#3b6fd8', B: '#24489c', y: '#ffd84a', g: '#4a3020' },
    rows: [
      '................',
      '......kkkk......',
      '.....khhhhk.....',
      '....khhhhhhk....',
      '....khsssshk....',
      '....kskssksk....',
      '....kssssssk....',
      '.....kssssk.....',
      '....kbbbbbbk....',
      '...kbbbyybbbk...',
      '...kbbyyyybbk...',
      '...kbbbyybbbk...',
      '....kBBBBBBk....',
      '....kBBkkBBk....',
      '....kggk.kggk...',
      '....kkk...kkk...',
    ],
  },
  elder: {
    palette: { k: OUTLINE, p: '#7b4bb3', s: '#f2c9a0', w: '#f4f4f4', t: '#8a5a2b', y: '#ffd84a' },
    rows: [
      '................',
      '......kkkk......',
      '.....kppppk.....',
      '....kppppppk....',
      '....kpsssspk....',
      '....kskssksk....',
      '....kwwwwwwk....',
      '.....kwwwwk.....',
      '....kppwwppk....',
      '...kppppppppk.y.',
      '...kppppppppkty.',
      '...kppppppppk.t.',
      '....kppppppk..t.',
      '....kppppppk..t.',
      '....kppppppk..t.',
      '....kkkkkkkk..t.',
    ],
  },
  slime: {
    palette: { k: OUTLINE, v: '#4b2a7a', V: '#8e5bd6', y: '#ffd84a' },
    rows: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '......kkkk......',
      '....kkvvvvkk....',
      '...kvvVVvvvvk...',
      '..kvvVvvvvvvvk..',
      '..kvvyvvvvyvvk..',
      '.kvvvvvvvvvvvvk.',
      '.kvvvvvvvvvvvvk.',
      '.kvvvvvvvvvvvvk.',
      '..kkvvvvvvvvkk..',
      '....kkkkkkkk....',
      '................',
    ],
  },
  wisp: {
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
  },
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

// Same seed = same "random" pixels every time, so tiles don't change between visits.
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeSpriteTexture(scene, key, sprite) {
  const tex = scene.textures.createCanvas(key, TILE, TILE);
  const ctx = tex.getContext();
  sprite.rows.forEach((row, y) => {
    for (let x = 0; x < TILE; x++) {
      const color = sprite.palette[row[x]];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  tex.refresh();
}

function makeTileTexture(scene, key, draw) {
  const tex = scene.textures.createCanvas(key, TILE, TILE);
  const ctx = tex.getContext();
  const px = (x, y, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  };
  const fill = (color) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, TILE, TILE);
  };
  draw(px, fill);
  tex.refresh();
}

function drawGrass(px, fill, seed) {
  fill('#3f8f3a');
  const r = seededRandom(seed);
  for (let i = 0; i < 20; i++) {
    px(Math.floor(r() * TILE), Math.floor(r() * TILE), r() < 0.5 ? '#4fa84a' : '#357a31');
  }
}

function drawStar(px, ox, oy, color) {
  STAR_PATTERN.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === 'y') px(ox + x, oy + y, color);
    }
  });
}

function drawWall(px, fill) {
  fill('#7d7d8a');
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const offset = Math.floor(y / 4) % 2 ? 4 : 0;
      if (y % 4 === 3 || (x + offset) % 8 === 7) px(x, y, '#5a5a66');
    }
  }
}

function makeAllTextures(scene) {
  for (const [key, sprite] of Object.entries(SPRITES)) {
    makeSpriteTexture(scene, key, sprite);
  }

  makeTileTexture(scene, 'grass', (px, fill) => drawGrass(px, fill, 1));

  makeTileTexture(scene, 'grass2', (px, fill) => {
    drawGrass(px, fill, 5);
    for (const [x, y] of [[3, 5], [8, 9], [12, 4], [5, 13], [13, 12]]) {
      px(x, y, '#6cc260');
      px(x, y + 1, '#6cc260');
      px(x + 1, y + 1, '#6cc260');
    }
  });

  makeTileTexture(scene, 'flowers', (px, fill) => {
    drawGrass(px, fill, 3);
    for (const [x, y, petal] of [[3, 4, '#ff6fa8'], [11, 3, '#ffffff'], [6, 11, '#ff6fa8'], [12, 11, '#9fd3ff']]) {
      px(x, y, '#ffe066');
      px(x - 1, y, petal);
      px(x + 1, y, petal);
      px(x, y - 1, petal);
      px(x, y + 1, petal);
    }
  });

  makeTileTexture(scene, 'path', (px, fill) => {
    fill('#c9a66b');
    const r = seededRandom(9);
    for (let i = 0; i < 14; i++) {
      px(Math.floor(r() * TILE), Math.floor(r() * TILE), r() < 0.5 ? '#b08d55' : '#dcbf86');
    }
  });

  // Two water frames, swapped on a timer so the water ripples.
  for (const frame of [0, 1]) {
    makeTileTexture(scene, 'water' + frame, (px, fill) => {
      fill('#2f6fbf');
      for (const [wx, wy] of [[2, 3], [9, 7], [4, 12], [11, 13]]) {
        const sx = (wx + frame * 2) % TILE;
        px(sx, wy, '#6aa9ec');
        px((sx + 1) % TILE, wy, '#6aa9ec');
        px((sx + 2) % TILE, wy - 1, '#6aa9ec');
      }
    });
  }

  makeTileTexture(scene, 'tree', (px, fill) => {
    drawGrass(px, fill, 7);
    for (let y = 11; y < TILE; y++) {
      px(7, y, '#6b4423');
      px(8, y, '#6b4423');
    }
    for (let y = 0; y < 13; y++) {
      for (let x = 0; x < TILE; x++) {
        const d = Math.hypot(x - 7.5, y - 6.5);
        if (d >= 6.6) continue;
        let color = '#2d6b2a';
        if (d > 5.6) color = '#1b3d1a';
        else if (x < 7 && y < 6 && (x + y) % 3 === 0) color = '#4fa84a';
        px(x, y, color);
      }
    }
  });

  makeTileTexture(scene, 'wall', drawWall);

  makeTileTexture(scene, 'shrine', (px, fill) => {
    drawWall(px, fill);
    drawStar(px, 4, 5, '#8a7a3a');
  });

  makeTileTexture(scene, 'shrineLit', (px, fill) => {
    drawWall(px, fill);
    drawStar(px, 4, 5, '#ffd84a');
    px(7, 8, '#ffffff');
  });
}

// Twinkling night-sky background used by the title and battle screens.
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
