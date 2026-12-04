// The overworld with real-time (Vanguard) combat: free movement, spells, dash, enemies that chase.
class WorldScene extends Phaser.Scene {
  constructor() {
    super('World');
  }

  create() {
    const s = GameState.data;
    this.talking = false;
    this.dead = false;
    this.facing = new Phaser.Math.Vector2(0, 1);
    this.heroDir = 'down';
    this.invulnUntil = 0;
    this.inputLockUntil = 0;     // dash / knockback: movement keys ignored until then
    this.cooldowns = {};         // ability id -> time it is ready again
    this.buffered = null;        // an ability pressed slightly early, waiting to fire
    this.hitStopUntil = 0;
    this.shadowed = [];

    this.drawMap();
    this.physics.world.setBounds(0, 0, MAP_W * TS, MAP_H * TS);
    this.walls = this.physics.add.staticGroup();
    MAP.forEach((row, y) => [...row].forEach((ch, x) => {
      if (!WALKABLE.has(ch)) this.addWall(x, y);
    }));
    this.addWall(ELDER.x, ELDER.y);

    // Sprites from the art pack have their shadow drawn in; origin = feet.
    this.elder = this.add.sprite(tileCenter(ELDER.x), (ELDER.y + 1) * TS - 4, 'elder')
      .setOrigin(0.5, 1).setScale(SCALE);
    this.elder.setDepth(this.elder.y);
    if (s.shards > 0) this.lightShrine();

    // Two parts: an invisible physics body (where the hero really is) and the visible art,
    // which can bounce, squash and stretch without affecting collisions.
    this.hero = this.physics.add.sprite(0, 0, 'blank16').setScale(SCALE).setVisible(false);
    this.hero.body.setSize(8, 6).setOffset(4, 10);   // hitbox = feet only
    this.hero.setCollideWorldBounds(true);
    if (!this.isWalkableTile(s.x, s.y)) {
      s.x = START.x;
      s.y = START.y;
    }
    this.placeHero(s.x, s.y);
    this.physics.add.collider(this.hero, this.walls);
    this.heroArt = this.add.sprite(this.hero.x, this.hero.y, 'hero', 0).setOrigin(0.5, 0.97).setScale(SCALE);
    this.attackingUntil = 0;
    this.stepClock = 0;
    this.lastStep = 0;
    this.bob = 0;          // pixels the art is lifted mid-step
    this.squash = 0;       // 1 = just landed a step, decays to 0
    this.dashUntil = 0;
    this.heroBar = this.add.rectangle(0, 0, 36, 5, 0xff6f6f).setOrigin(0, 0.5).setDepth(9601);
    this.heroBarBg = this.add.rectangle(0, 0, 36, 5, 0x000000, 0.6).setOrigin(0, 0.5).setDepth(9600);
    this.createAtmosphere();

    this.loot = this.physics.add.group();
    this.physics.add.overlap(this.hero, this.loot, (hero, item) => this.pickUp(item));
    this.inventoryOpen = false;

    this.enemies = this.physics.add.group();
    this.physics.add.collider(this.enemies, this.walls);
    this.physics.add.collider(this.enemies, this.enemies);
    SPAWNS.forEach((spawn, i) => this.spawnEnemy(i));
    this.physics.add.overlap(this.hero, this.enemies,
      (hero, enemy) => this.hurtHero(ENEMIES[enemy.kind].contact, enemy));

    this.bolts = this.physics.add.group();
    this.physics.add.overlap(this.bolts, this.walls, (bolt) => this.removeBolt(bolt));
    this.physics.add.overlap(this.bolts, this.enemies, (bolt, enemy) => {
      if (!bolt.active) return;
      this.hitEnemy(enemy, Math.round(GameState.data.atk * 1.2), bolt.body.velocity.angle(), 160);
      this.removeBolt(bolt);
    });

    this.orbs = this.physics.add.group();
    this.physics.add.overlap(this.orbs, this.walls, (orb) => orb.destroy());
    this.physics.add.overlap(this.hero, this.orbs, (hero, orb) => {
      orb.destroy();
      this.hurtHero(ORB_DAMAGE, orb);
    });

    this.sparks = {};
    for (const color of ['gold', 'cyan', 'purple', 'white']) {
      this.sparks[color] = this.add.particles(0, 0, 'spark-' + color, {
        lifespan: 450, speed: { min: 60, max: 200 }, scale: { start: 3, end: 0 }, emitting: false,
      }).setDepth(9500);
    }
    this.dust = this.add.particles(0, 0, 'dust', {
      lifespan: 380, speed: { min: 15, max: 50 }, angle: { min: 190, max: 350 },
      scale: { start: 2.5, end: 0 }, alpha: { start: 0.8, end: 0 }, emitting: false,
    }).setDepth(2);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * TS, MAP_H * TS);
    cam.startFollow(this.hero, true);
    cam.fadeIn(400);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D');
    const kb = this.input.keyboard;
    kb.on('keydown-SPACE', () => this.onSpace());
    kb.on('keydown-ENTER', () => { if (this.talking) this.advanceDialog(); });
    kb.on('keydown-J', () => this.cast('bolt'));
    kb.on('keydown-K', () => this.cast('nova'));
    kb.on('keydown-SHIFT', () => this.cast('dash'));
    kb.on('keydown-L', () => this.cast('dash'));
    kb.on('keydown-E', () => this.drinkPotion());
    kb.addCapture('TAB');
    kb.on('keydown-I', () => this.toggleInventory());
    kb.on('keydown-TAB', () => this.toggleInventory());
    kb.on('keydown-ESC', () => { if (this.inventoryOpen) this.toggleInventory(); });

    this.time.addEvent({ delay: 600, loop: true, callback: this.animateWater, callbackScope: this });
    this.time.addEvent({ delay: 3000, loop: true, callback: this.autosave, callbackScope: this });

    this.scene.launch('HUD');
  }

  get hud() {
    return this.scene.get('HUD');
  }

  // ---------- map ----------

  drawMap() {
    this.waterTiles = [];
    this.waterFrame = 0;
    this.flowerSpots = [];
    const pick = (frames, x, y) => frames[(x * 7 + y * 13) % frames.length];   // stable "random" variety
    const tile = (x, y, frame) => this.add.image(x * TS, y * TS, 'ow', frame).setOrigin(0).setScale(SCALE);

    MAP.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        switch (ch) {
          case ',': tile(x, y, GROUND.tufts); break;
          case '*':
            tile(x, y, pick(GROUND.grass, x, y));            // flower tiles are see-through overlays
            tile(x, y, pick(GROUND.flowers, x, y));
            this.flowerSpots.push({ x, y });
            break;
          case '=': tile(x, y, GROUND.path); break;
          case '~': this.waterTiles.push(tile(x, y, pick(GROUND.water, x, y))); break;
          case '#':
          case 'S': tile(x, y, GROUND.wall); break;
          default: tile(x, y, pick(GROUND.grass, x, y));
        }
        if (ch === 'T') {
          // Trees are 2x2 tiles drawn over each tree spot; neighbours overlap into a dense forest.
          this.add.image(tileCenter(x), (y + 1) * TS + 6, 'tree').setOrigin(0.5, 1).setScale(SCALE).setDepth((y + 1) * TS);
        }
      });
    });

    this.add.image(HOUSE.x * TS, HOUSE.y * TS, 'house').setOrigin(0).setScale(SCALE).setDepth((HOUSE.y + 5) * TS);
    this.add.image(tileCenter(SHRINE.x), (SHRINE.y + 1) * TS, 'statue').setOrigin(0.5, 1).setScale(SCALE)
      .setDepth((SHRINE.y + 1) * TS);
  }

  isWalkableTile(x, y) {
    return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && WALKABLE.has(MAP[y][x]);
  }

  addWall(x, y) {
    const zone = this.add.zone(tileCenter(x), tileCenter(y), TS, TS);
    this.physics.add.existing(zone, true);
    this.walls.add(zone);
  }

  // A restored star shard floats above the statue.
  lightShrine() {
    const x = tileCenter(SHRINE.x);
    const y = SHRINE.y * TS - 40;
    const glow = this.add.image(x, y, 'glow').setScale(3).setTint(0xffd84a)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(8001).setAlpha(0.7);
    const star = this.add.image(x, y, 'starbit').setScale(SCALE * 1.4).setDepth(8002);
    this.tweens.add({ targets: [star, glow], y: y - 8, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({ targets: glow, alpha: 0.35, scale: 3.6, duration: 1400, yoyo: true, repeat: -1 });
  }

  // Twilight mood: a blue-violet wash, darker screen edges, and glowing light sources on top.
  createAtmosphere() {
    const { width, height } = this.scale;
    const add = Phaser.BlendModes.ADD;
    this.add.rectangle(0, 0, width, height, 0x1a1450, 0.22).setOrigin(0).setScrollFactor(0).setDepth(8000);
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(30000);

    this.heroLight = this.add.image(0, 0, 'glow').setScale(5).setTint(0xfff1c8).setAlpha(0.22)
      .setBlendMode(add).setDepth(8001);

    for (const c of CRYSTALS) {
      const x = tileCenter(c.x);
      const y = (c.y + 1) * TS - 6;
      this.add.image(x, y, 'crystal').setOrigin(0.5, 1).setScale(SCALE).setDepth(y);
      const glow = this.add.image(x, y - 20, 'glow').setScale(2.2).setTint(0x7fd8ff).setAlpha(0.6)
        .setBlendMode(add).setDepth(8001);
      this.tweens.add({ targets: glow, alpha: 0.25, scale: 2.8, duration: 1600 + Math.random() * 800, yoyo: true, repeat: -1 });
    }

    for (const f of this.flowerSpots) {
      const glow = this.add.image(tileCenter(f.x), tileCenter(f.y), 'glow').setScale(1.2)
        .setTint(Math.random() < 0.5 ? 0xb98cff : 0x7fffd4).setAlpha(0.5).setBlendMode(add).setDepth(8001);
      this.tweens.add({ targets: glow, alpha: 0.15, duration: 1200 + Math.random() * 1200, yoyo: true, repeat: -1 });
    }

    // Stars reflected in the water
    for (const tile of this.waterTiles) {
      if (Math.random() < 0.55) {
        const dot = this.add.rectangle(tile.x + Math.random() * TS, tile.y + Math.random() * TS, 3, 3, 0xffffff)
          .setDepth(1).setAlpha(0.8);
        this.tweens.add({ targets: dot, alpha: 0.1, duration: 700 + Math.random() * 1500, yoyo: true, repeat: -1, delay: Math.random() * 1000 });
      }
    }

    // Fireflies drifting over the whole map
    this.add.particles(0, 0, 'glow', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, MAP_W * TS, MAP_H * TS) },
      frequency: 90,
      lifespan: { min: 3000, max: 6000 },
      speedX: { min: -12, max: 12 },
      speedY: { min: -14, max: 6 },
      scale: { min: 0.08, max: 0.16 },
      tint: [0xfff27a, 0xc8ff8a, 0x9fe8ff],
      alpha: { onUpdate: (particle, key, t) => Math.sin(t * Math.PI) * 0.9 },
      blendMode: 'ADD',
    }).setDepth(8001);
  }

  animateWater() {
    this.waterFrame = 1 - this.waterFrame;
    this.waterTiles.forEach((tile, i) => tile.setFrame(GROUND.water[(i + this.waterFrame) % 2]));
  }

  inSafeZone(px, py) {
    return Math.floor(px / TS) <= SAFE_ZONE.maxX && Math.floor(py / TS) <= SAFE_ZONE.maxY;
  }

  // The hero's hitbox is at its feet, so "standing on a tile" means the feet are on it.
  placeHero(tx, ty) {
    this.hero.body.reset(tileCenter(tx), tileCenter(ty) - 15);
  }

  heroTile() {
    return { x: Math.floor(this.hero.body.center.x / TS), y: Math.floor(this.hero.body.center.y / TS) };
  }

  autosave() {
    if (this.dead) return;
    const s = GameState.data;
    const tile = this.heroTile();
    s.x = tile.x;
    s.y = tile.y;
    GameState.save();
  }

  // ---------- every frame ----------

  update(time, delta) {
    // Depth = where the feet are, so things lower on screen draw in front.
    for (const obj of this.shadowed) {
      if (!obj.active) continue;
      const feet = obj.body ? obj.body.bottom : obj.y;
      if (obj.shadow) obj.shadow.setPosition(obj.x, feet).setDepth(feet - 1);
      if (obj.glow) obj.glow.setPosition(obj.x, obj.y);
      obj.setDepth(feet);
    }
    this.shadowed = this.shadowed.filter(obj => obj.active);
    this.drawHero(time, delta);

    if (this.talking || this.dead || this.inventoryOpen) return;

    const s = GameState.data;
    s.mp = Math.min(s.maxMp, s.mp + MANA_REGEN * delta / 1000);

    if (this.buffered && time >= this.buffered.readyAt) {
      const id = this.buffered.id;
      this.buffered = null;
      this.cast(id);
    }
    if (this.hitStopUntil > time) return;   // hit-stop: freeze-frame on impact
    if (this.hitStopUntil) {
      this.hitStopUntil = 0;
      this.physics.resume();
    }

    this.moveHero(time, delta);
    this.updateEnemies(time);
  }

  // A tiny freeze when a hit lands - makes impacts feel heavy and snappy.
  hitStop(ms) {
    if (this.hitStopUntil) return;
    this.hitStopUntil = this.time.now + ms;
    this.physics.pause();
  }

  moveHero(time, delta) {
    if (time < this.inputLockUntil) return;
    const c = this.cursors;
    const k = this.keys;
    const dx = (c.left.isDown || k.A.isDown ? -1 : 0) + (c.right.isDown || k.D.isDown ? 1 : 0);
    const dy = (c.up.isDown || k.W.isDown ? -1 : 0) + (c.down.isDown || k.S.isDown ? 1 : 0);

    const attacking = time < this.attackingUntil;
    if (dx === 0 && dy === 0) {
      this.hero.setVelocity(0, 0);
      if (!attacking) this.standStill();
      this.bob *= 0.6;
      return;
    }

    this.facing.set(dx, dy).normalize();
    this.hero.setVelocity(this.facing.x * HERO_SPEED, this.facing.y * HERO_SPEED);

    if (dy < 0) this.heroDir = 'up';
    else if (dy > 0) this.heroDir = 'down';
    else this.heroDir = dx > 0 ? 'right' : 'left';
    if (!attacking) this.heroArt.anims.play('hero-walk-' + this.heroDir, true);

    // Each step is a little hop; landing a step kicks up dust and squashes the hero.
    this.stepClock += delta * 0.018;
    this.bob = Math.abs(Math.sin(this.stepClock)) * 6;
    const step = Math.floor(this.stepClock / Math.PI);
    if (step !== this.lastStep) {
      this.lastStep = step;
      this.squash = 1;
      this.dust.explode(3, this.hero.body.center.x, this.hero.body.bottom);
    }
  }

  // First frame of the current direction's walk = standing pose.
  standStill() {
    const standFrame = { down: 0, right: 17, up: 34, left: 51 };
    this.heroArt.anims.stop();
    this.heroArt.setTexture('hero', standFrame[this.heroDir]);
  }

  // Positions the visible hero art on top of the physics body, with bounce / squash / stretch.
  drawHero(time, delta) {
    this.squash = Math.max(0, this.squash - delta / 110);
    let sx = 1 + 0.12 * this.squash;
    let sy = 1 - 0.14 * this.squash;
    if (time < this.dashUntil) {
      sx = 1.3;
      sy = 0.8;
    }
    // Origin is at the feet, so squash and stretch happen from the ground up.
    const feet = this.hero.body.bottom;
    this.heroArt.setScale(SCALE * sx, SCALE * sy);
    this.heroArt.setPosition(this.hero.x, feet + 4 - this.bob);
    this.heroArt.setDepth(feet + 0.5);
    this.heroLight.setPosition(this.hero.x, feet - 30);

    const s = GameState.data;
    const hurt = s.hp < s.maxHp;
    const barY = feet - 84 - this.bob;
    this.heroBarBg.setVisible(hurt).setPosition(this.hero.x - 18, barY);
    this.heroBar.setVisible(hurt).setPosition(this.hero.x - 18, barY);
    this.heroBar.setSize(36 * s.hp / s.maxHp, 5);
  }

  // ---------- dialogue ----------

  onSpace() {
    if (this.dead || this.inventoryOpen) return;
    if (this.talking) {
      this.advanceDialog();
    } else if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y, this.elder.x, this.elder.y) < TS * 1.5) {
      this.talkToElder();
    } else {
      this.cast('slash');
    }
  }

  showDialog(name, lines, onDone) {
    this.talking = true;
    this.physics.pause();
    this.heroArt.anims.stop();
    this.bob = 0;
    this.dialogLines = lines;
    this.dialogIndex = 0;
    this.dialogDone = onDone;
    this.dialogName = name;
    this.hud.showDialog(name, lines[0]);
  }

  advanceDialog() {
    this.dialogIndex++;
    if (this.dialogIndex < this.dialogLines.length) {
      this.hud.showDialog(this.dialogName, this.dialogLines[this.dialogIndex]);
      return;
    }
    this.hud.hideDialog();
    this.talking = false;
    this.physics.resume();
    if (this.dialogDone) this.dialogDone();
  }

  talkToElder() {
    const s = GameState.data;
    this.showDialog('Elder Lumen', elderLines(s), () => {
      if (s.quest === 0) {
        s.quest = 1;
        s.kills = 0;
      } else if (s.quest === 2) {
        s.quest = 3;
        s.shards = 1;
        s.potions += 2;
        this.lightShrine();
        this.cameras.main.flash(500, 255, 216, 74);
        this.hud.toast('A star shard returns!  ★ 1/4');
      }
      s.hp = s.maxHp;
      s.mp = s.maxMp;
      GameState.save();
      this.refreshHud();
    });
  }

  // ---------- abilities ----------

  cast(id) {
    if (this.talking || this.dead || this.inventoryOpen) return;
    const s = GameState.data;
    const ability = ABILITIES[id];
    const now = this.time.now;
    if (s.lvl < ability.level) {
      this.hud.toast(`${ability.name} unlocks at level ${ability.level}`);
      return;
    }
    const readyAt = this.cooldowns[id] || 0;
    if (now < readyAt) {
      // Input buffer: a press up to 150ms early still fires the moment the ability is ready.
      if (readyAt - now <= 150) this.buffered = { id, readyAt };
      return;
    }
    if (s.mp < ability.mana) {
      this.hud.toast('Not enough mana');
      return;
    }
    s.mp -= ability.mana;
    this.cooldowns[id] = now + ability.cooldown;

    switch (id) {
      case 'slash': this.slash(); break;
      case 'bolt': this.starBolt(); break;
      case 'nova': this.nova(); break;
      case 'dash': this.dash(); break;
    }
  }

  slash() {
    const angle = this.facing.angle();
    this.attackingUntil = this.time.now + 190;
    this.heroArt.play('hero-attack-' + this.heroDir);
    this.heroArt.once('animationcomplete', () => this.standStill());
    const arc = this.add.graphics().setDepth(9000);
    arc.lineStyle(7, 0xffffff, 0.9);
    arc.beginPath();
    arc.arc(this.hero.x, this.hero.y + 6, 46, angle - 1, angle + 1);
    arc.strokePath();
    this.tweens.add({ targets: arc, alpha: 0, duration: 180, onComplete: () => arc.destroy() });

    for (const enemy of this.enemies.getChildren().slice()) {
      const dist = Phaser.Math.Distance.Between(this.hero.x, this.hero.y, enemy.x, enemy.y);
      const toEnemy = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, enemy.x, enemy.y);
      const off = Math.abs(Phaser.Math.Angle.Wrap(toEnemy - angle));
      if (dist < 72 && (off < 1.2 || dist < 30)) {
        this.hitEnemy(enemy, GameState.data.atk + Phaser.Math.Between(0, 1), toEnemy, 220);
      }
    }
  }

  starBolt() {
    const bolt = this.bolts.create(this.hero.x, this.hero.y + 4, 'starbit').setScale(SCALE).setDepth(9000);
    bolt.body.setCircle(3);
    this.physics.velocityFromRotation(this.facing.angle(), 420, bolt.body.velocity);
    bolt.setAngularVelocity(720);
    bolt.trail = this.add.particles(0, 0, 'spark-gold', {
      lifespan: 250, speed: 15, scale: { start: 2, end: 0 }, frequency: 25, follow: bolt,
    }).setDepth(8999);
    this.time.delayedCall(1200, () => this.removeBolt(bolt));
  }

  removeBolt(bolt) {
    if (!bolt.active) return;
    const trail = bolt.trail;
    trail.stopFollow();
    trail.stop();
    this.time.delayedCall(300, () => trail.destroy());
    bolt.destroy();
  }

  nova() {
    const ring = this.add.circle(this.hero.x, this.hero.y + 10, 12)
      .setStrokeStyle(5, 0xffd84a).setDepth(9000);
    this.tweens.add({ targets: ring, scale: NOVA_RADIUS / 12, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
    this.cameras.main.shake(150, 0.008);
    this.sparks.gold.explode(24, this.hero.x, this.hero.y + 10);

    for (const enemy of this.enemies.getChildren().slice()) {
      if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y, enemy.x, enemy.y) < NOVA_RADIUS) {
        const away = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, enemy.x, enemy.y);
        this.hitEnemy(enemy, Math.round(GameState.data.atk * 1.6), away, 320);
      }
    }
  }

  dash() {
    const now = this.time.now;
    const feet = () => [this.hero.body.center.x, this.hero.body.bottom];
    this.hero.setVelocity(this.facing.x * 600, this.facing.y * 600);
    this.inputLockUntil = now + 170;
    this.dashUntil = now + 170;
    this.invulnUntil = Math.max(this.invulnUntil, now + 250);
    this.bob = 0;
    this.dust.explode(12, ...feet());
    this.cameras.main.shake(80, 0.004);
    for (let i = 0; i < 8; i++) this.time.delayedCall(i * 22, () => this.afterimage());
    this.time.delayedCall(180, () => {
      this.dust.explode(8, ...feet());
      this.squash = 1;
    });
  }

  afterimage() {
    const ghost = this.add.image(this.heroArt.x, this.heroArt.y, this.heroArt.texture.key, this.heroArt.frame.name)
      .setOrigin(this.heroArt.originX, this.heroArt.originY)
      .setScale(this.heroArt.scaleX, this.heroArt.scaleY).setFlipX(this.heroArt.flipX)
      .setTint(0x5fd3ff).setAlpha(0.6).setDepth(this.heroArt.depth - 1);
    this.tweens.add({ targets: ghost, alpha: 0, duration: 280, onComplete: () => ghost.destroy() });
  }

  drinkPotion() {
    const s = GameState.data;
    if (this.talking || this.dead || this.inventoryOpen || s.potions <= 0 || s.hp >= s.maxHp) return;
    s.potions--;
    const healed = Math.min(POTION_HEAL, s.maxHp - s.hp);
    s.hp += healed;
    this.floatText(this.hero.x, this.hero.y - 30, `+${healed}`, '#6fe08a');
    this.refreshHud();
  }

  // ---------- enemies ----------

  spawnEnemy(i) {
    const spawn = SPAWNS[i];
    const def = ENEMIES[spawn.type];
    const isWisp = spawn.type === 'wisp';
    const enemy = this.enemies.create(tileCenter(spawn.x), tileCenter(spawn.y), isWisp ? 'wisp-0' : 'stump', 0)
      .setScale(SCALE);
    const [w, h, ox, oy] = def.body;
    enemy.body.setSize(w, h).setOffset(ox, oy);
    enemy.kind = spawn.type;
    enemy.spawnId = i;
    enemy.hp = def.hp;
    enemy.nextThink = 0;
    enemy.stunUntil = 0;
    enemy.nextShot = this.time.now + 1500;
    enemy.play(isWisp ? 'wisp-idle' : 'stump-sleep');
    enemy.barBg = this.add.rectangle(0, 0, 32, 5, 0x000000, 0.6).setOrigin(0, 0.5).setDepth(9600).setVisible(false);
    enemy.bar = this.add.rectangle(0, 0, 32, 5, 0xff6f6f).setOrigin(0, 0.5).setDepth(9601).setVisible(false);
    if (isWisp) {
      // Wisps are light creatures: code-drawn, with their own glow and a ground shadow.
      enemy.shadow = this.add.image(enemy.x, enemy.y, 'shadow').setScale(SCALE);
      enemy.glow = this.add.image(enemy.x, enemy.y, 'glow').setScale(2.4).setTint(0x5fd3ff).setAlpha(0.55)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(8001);
    }
    this.shadowed.push(enemy);
  }

  // Stumps sleep until they notice you, then walk in the direction they're moving.
  animateEnemy(enemy, chasing) {
    if (enemy.kind !== 'stump') {
      if (enemy.body.velocity.x !== 0) enemy.setFlipX(enemy.body.velocity.x < 0);
      return;
    }
    const v = enemy.body.velocity;
    if (!chasing && v.lengthSq() < 1) {
      enemy.play('stump-sleep', true);
      return;
    }
    let dir;
    if (Math.abs(v.x) > Math.abs(v.y)) dir = v.x > 0 ? 'right' : 'left';
    else dir = v.y < 0 ? 'up' : 'down';
    enemy.play('stump-walk-' + dir, true);
  }

  respawnEnemy(i) {
    const spawn = SPAWNS[i];
    const near = Phaser.Math.Distance.Between(this.hero.x, this.hero.y, tileCenter(spawn.x), tileCenter(spawn.y)) < 3 * TS;
    if (near || this.dead) {
      this.time.delayedCall(3000, () => this.respawnEnemy(i));
      return;
    }
    this.spawnEnemy(i);
  }

  updateEnemies(time) {
    const heroSafe = this.inSafeZone(this.hero.body.center.x, this.hero.body.center.y);

    for (const enemy of this.enemies.getChildren()) {
      const def = ENEMIES[enemy.kind];
      const hurt = enemy.hp < def.hp;
      const barY = enemy.kind === 'stump' ? enemy.y - 40 : enemy.y - 30;
      enemy.barBg.setVisible(hurt).setPosition(enemy.x - 16, barY);
      enemy.bar.setVisible(hurt).setPosition(enemy.x - 16, barY);
      enemy.bar.setSize(32 * Math.max(0, enemy.hp) / def.hp, 5);

      if (time < enemy.stunUntil) continue;

      const dist = Phaser.Math.Distance.Between(enemy.x, enemy.y, this.hero.x, this.hero.y);
      const chasing = !heroSafe && dist < 5 * TS;
      if (chasing) {
        const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.hero.x, this.hero.y);
        let speed = def.speed;
        if (def.shoots && dist < 3 * TS) speed = -def.speed * 0.6;   // wisps keep their distance
        this.physics.velocityFromRotation(angle, speed, enemy.body.velocity);
        if (def.shoots && time > enemy.nextShot) {
          this.shootOrb(enemy, angle);
          enemy.nextShot = time + 2200;
        }
      } else if (time > enemy.nextThink) {
        enemy.nextThink = time + Phaser.Math.Between(1000, 2200);
        if (Math.random() < 0.4) enemy.setVelocity(0, 0);
        else this.physics.velocityFromRotation(Math.random() * Math.PI * 2, def.speed * 0.4, enemy.body.velocity);
      }

      // Never step into the village.
      const v = enemy.body.velocity;
      if (this.inSafeZone(enemy.x + v.x * 0.15, enemy.y + v.y * 0.15)) enemy.setVelocity(0, 0);
      this.animateEnemy(enemy, chasing);
    }
  }

  shootOrb(enemy, angle) {
    const orb = this.orbs.create(enemy.x, enemy.y, 'orb').setScale(SCALE).setDepth(9000);
    orb.body.setCircle(3);
    this.physics.velocityFromRotation(angle, 170, orb.body.velocity);
    this.time.delayedCall(2500, () => { if (orb.active) orb.destroy(); });
  }

  hitEnemy(enemy, damage, angle, knockback) {
    if (!enemy.active) return;
    enemy.hp -= damage;
    this.floatText(enemy.x, enemy.y - 34, String(damage), '#ffffff');
    this.sparks.white.explode(6, enemy.x, enemy.y);
    enemy.setTintFill(0xffffff);
    this.time.delayedCall(80, () => { if (enemy.active) enemy.clearTint(); });
    this.physics.velocityFromRotation(angle, knockback, enemy.body.velocity);
    enemy.stunUntil = this.time.now + 180;
    this.hitStop(enemy.hp <= 0 ? 70 : 40);
    if (enemy.hp <= 0) this.killEnemy(enemy);
  }

  killEnemy(enemy) {
    const s = GameState.data;
    const def = ENEMIES[enemy.kind];
    this.sparks[def.sparks].explode(20, enemy.x, enemy.y);
    if (enemy.shadow) enemy.shadow.destroy();
    if (enemy.glow) enemy.glow.destroy();
    enemy.bar.destroy();
    enemy.barBg.destroy();
    const spawnId = enemy.spawnId;
    enemy.destroy();
    this.time.delayedCall(25000, () => this.respawnEnemy(spawnId));

    if (Math.random() < POTION_DROP_CHANCE) this.dropPotion(enemy.x, enemy.y);
    if (s.quest === 1) {
      s.kills++;
      if (s.kills >= 3) {
        s.quest = 2;
        this.hud.toast('The shadows weaken... return to Elder Lumen!');
      }
    }
    this.gainXp(def.xp);
    GameState.save();
    this.refreshHud();
  }

  gainXp(amount) {
    const s = GameState.data;
    s.xp += amount;
    this.floatText(this.hero.x, this.hero.y - 36, `+${amount} XP`, '#ffd84a');
    while (s.xp >= xpToNext(s.lvl)) {
      s.xp -= xpToNext(s.lvl);
      s.lvl++;
      s.maxHp += 5;
      s.maxMp += 3;
      s.atk += 2;
      s.hp = s.maxHp;
      s.mp = s.maxMp;
      this.cameras.main.flash(300, 255, 216, 74);
      const learned = ABILITY_ORDER.map(id => ABILITIES[id]).find(a => a.level === s.lvl);
      this.hud.toast(learned
        ? `Level ${s.lvl}! New spell: ${learned.name} (${learned.label})`
        : `Level ${s.lvl}!`);
    }
  }

  // ---------- loot & inventory ----------

  dropPotion(x, y) {
    // Loot draws above the twilight wash (depth 8000) so drops always stand out.
    const item = this.loot.create(x, y, 'potion').setScale(SCALE).setDepth(8500);
    item.body.setSize(8, 8);
    item.pickableAt = this.time.now + 350;
    item.glow = this.add.circle(x, y, 18, 0xff4f6f, 0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(8499);
    this.tweens.add({ targets: item.glow, alpha: 0.1, scale: 1.4, duration: 600, yoyo: true, repeat: -1 });

    // Pop out of the enemy and land nearby.
    const landX = x + Phaser.Math.Between(-30, 30);
    const landY = y + Phaser.Math.Between(10, 30);
    this.tweens.add({ targets: [item, item.glow], x: landX, duration: 350 });
    this.tweens.add({ targets: [item, item.glow], y: landY - 30, duration: 175, ease: 'Quad.Out', yoyo: false,
      onComplete: () => this.tweens.add({ targets: [item, item.glow], y: landY, duration: 175, ease: 'Quad.In' }) });

    this.time.delayedCall(30000, () => {
      if (!item.active) return;
      item.glow.destroy();
      item.destroy();
    });
  }

  pickUp(item) {
    if (!item.active || this.time.now < item.pickableAt) return;
    const s = GameState.data;
    s.potions++;
    this.sparks.gold.explode(12, item.x, item.y);
    this.floatText(item.x, item.y - 20, '+1 Potion', '#ff9fd0');
    this.hud.toast(`Picked up a potion  (${s.potions} total - press E to drink)`);
    this.hud.flashSlot('potion');
    item.glow.destroy();
    item.destroy();
    GameState.save();
    this.refreshHud();
  }

  toggleInventory() {
    if (this.talking || this.dead) return;
    this.inventoryOpen = !this.inventoryOpen;
    if (this.inventoryOpen) {
      this.physics.pause();
      this.heroArt.anims.stop();
    } else {
      this.physics.resume();
    }
    this.hud.showInventory(this.inventoryOpen);
  }

  // ---------- taking damage ----------

  hurtHero(damage, source) {
    const now = this.time.now;
    if (now < this.invulnUntil || this.dead || this.talking || this.inventoryOpen) return;
    const s = GameState.data;
    s.hp = Math.max(0, s.hp - damage);
    this.invulnUntil = now + 900;
    this.floatText(this.hero.x, this.hero.y - 34, `-${damage}`, '#ff6f6f');
    this.cameras.main.shake(120, 0.006);

    const away = Phaser.Math.Angle.Between(source.x, source.y, this.hero.x, this.hero.y);
    this.physics.velocityFromRotation(away, 300, this.hero.body.velocity);
    this.inputLockUntil = now + 120;
    this.tweens.add({
      targets: this.heroArt, alpha: 0.3, duration: 90, yoyo: true, repeat: 4,
      onComplete: () => this.heroArt.setAlpha(1),
    });
    this.refreshHud();
    if (s.hp <= 0) this.die();
  }

  die() {
    this.dead = true;
    this.physics.pause();
    this.heroArt.anims.stop();
    const cam = this.cameras.main;
    cam.fadeOut(600, 0, 0, 0);
    cam.once('camerafadeoutcomplete', () => {
      const s = GameState.data;
      s.hp = s.maxHp;
      s.mp = s.maxMp;
      s.x = START.x;
      s.y = START.y;
      this.placeHero(START.x, START.y);
      this.heroArt.setAlpha(1);
      this.dead = false;
      GameState.save();
      this.refreshHud();
      cam.fadeIn(500);
      this.showDialog('', ['You collapse... and wake by the shrine, healed by starlight.']);
    });
  }

  // ---------- helpers ----------

  floatText(x, y, message, color) {
    const text = this.add.text(x, y, message, {
      fontFamily: FONT, fontSize: '16px', color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10000);
    this.tweens.add({ targets: text, y: y - 30, alpha: 0, duration: 800, onComplete: () => text.destroy() });
  }

  refreshHud() {
    this.game.events.emit('hud');
  }
}
