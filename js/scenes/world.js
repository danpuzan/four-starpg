// The overworld: walking, the elder, wandering enemies.
class WorldScene extends Phaser.Scene {
  constructor() {
    super('World');
  }

  create() {
    const s = GameState.data;
    this.moving = false;
    this.inBattle = false;
    this.talking = false;
    this.graceUntil = 0;    // after running away, enemies leave you alone briefly

    this.drawMap();
    this.elder = this.add.image(ELDER.x * TS, ELDER.y * TS, 'elder').setOrigin(0).setScale(SCALE).setDepth(5);
    this.hero = this.add.image(s.x * TS, s.y * TS, 'hero').setOrigin(0).setScale(SCALE).setDepth(6);

    this.enemies = [];
    SPAWNS.forEach((spawn, i) => this.spawnEnemy(i));

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * TS, MAP_H * TS);
    cam.startFollow(this.hero, true);
    cam.fadeIn(400);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D');
    this.input.keyboard.on('keydown-SPACE', this.onAction, this);
    this.input.keyboard.on('keydown-ENTER', this.onAction, this);

    this.time.addEvent({ delay: 900, loop: true, callback: this.wanderEnemies, callbackScope: this });
    this.time.addEvent({ delay: 600, loop: true, callback: this.animateWater, callbackScope: this });

    this.events.on('resume', this.onBattleOver, this);
    this.scene.launch('HUD');

    if (new URLSearchParams(window.location.search).get('start') === 'battle') {
      this.time.delayedCall(300, () => this.startBattle(this.enemies[0]));
    }
  }

  get hud() {
    return this.scene.get('HUD');
  }

  drawMap() {
    this.waterTiles = [];
    this.waterFrame = 0;
    MAP.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        let key = TILE_KEYS[ch] || 'grass';
        if (ch === 'S' && GameState.data.shards > 0) key = 'shrineLit';
        const img = this.add.image(x * TS, y * TS, key).setOrigin(0).setScale(SCALE);
        if (ch === '~') this.waterTiles.push(img);
        if (ch === 'S') this.shrineTile = img;
      });
    });
  }

  animateWater() {
    this.waterFrame = 1 - this.waterFrame;
    for (const tile of this.waterTiles) tile.setTexture('water' + this.waterFrame);
  }

  isWalkable(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
    if (x === ELDER.x && y === ELDER.y) return false;
    return WALKABLE.has(MAP[y][x]);
  }

  inSafeZone(x, y) {
    return x <= SAFE_ZONE.maxX && y <= SAFE_ZONE.maxY;
  }

  update() {
    if (this.moving || this.inBattle || this.talking) return;
    const c = this.cursors;
    const k = this.keys;
    let dx = 0;
    let dy = 0;
    if (c.left.isDown || k.A.isDown) dx = -1;
    else if (c.right.isDown || k.D.isDown) dx = 1;
    else if (c.up.isDown || k.W.isDown) dy = -1;
    else if (c.down.isDown || k.S.isDown) dy = 1;
    if (dx || dy) this.tryMove(dx, dy);
  }

  tryMove(dx, dy) {
    const s = GameState.data;
    if (dx) this.hero.setFlipX(dx < 0);
    const nx = s.x + dx;
    const ny = s.y + dy;
    if (!this.isWalkable(nx, ny)) return;

    this.moving = true;
    s.x = nx;
    s.y = ny;
    this.tweens.add({
      targets: this.hero,
      x: nx * TS,
      y: ny * TS,
      duration: 140,
      onComplete: () => {
        this.moving = false;
        s.steps++;
        if (s.steps % 6 === 0 && s.sp < s.maxSp) {
          s.sp++;
          this.refreshHud();
        }
        GameState.save();
        this.checkEncounter();
      },
    });
  }

  onAction() {
    if (this.inBattle) return;
    if (this.talking) {
      this.advanceDialog();
      return;
    }
    if (this.moving) return;
    const s = GameState.data;
    if (Math.abs(s.x - ELDER.x) + Math.abs(s.y - ELDER.y) === 1) this.talkToElder();
  }

  // ---------- dialogue ----------

  showDialog(name, lines, onDone) {
    this.talking = true;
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
        this.shrineTile.setTexture('shrineLit');
        this.cameras.main.flash(500, 255, 216, 74);
        this.hud.toast('A star shard returns!  ★ 1/4');
      }
      s.hp = s.maxHp;
      s.sp = s.maxSp;
      GameState.save();
      this.refreshHud();
    });
  }

  // ---------- enemies ----------

  spawnEnemy(i) {
    const spawn = SPAWNS[i];
    const sprite = this.add.image(spawn.x * TS, spawn.y * TS, ENEMIES[spawn.type].tex)
      .setOrigin(0).setScale(SCALE).setDepth(5);
    this.enemies[i] = { id: i, type: spawn.type, x: spawn.x, y: spawn.y, sprite, alive: true };
  }

  respawnEnemy(i) {
    const s = GameState.data;
    const spawn = SPAWNS[i];
    if (s.x === spawn.x && s.y === spawn.y) {
      this.time.delayedCall(3000, () => this.respawnEnemy(i));
      return;
    }
    this.spawnEnemy(i);
  }

  enemyAt(x, y) {
    return this.enemies.find(e => e && e.alive && e.x === x && e.y === y);
  }

  wanderEnemies() {
    if (this.inBattle || this.talking) return;
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const e of this.enemies) {
      if (!e || !e.alive || Math.random() < 0.5) continue;
      const [dx, dy] = Phaser.Utils.Array.GetRandom(directions);
      const nx = e.x + dx;
      const ny = e.y + dy;
      if (!this.isWalkable(nx, ny) || this.inSafeZone(nx, ny) || this.enemyAt(nx, ny)) continue;
      e.x = nx;
      e.y = ny;
      this.tweens.add({ targets: e.sprite, x: nx * TS, y: ny * TS, duration: 300 });
    }
    this.checkEncounter();
  }

  checkEncounter() {
    if (this.inBattle || this.talking || this.time.now < this.graceUntil) return;
    const s = GameState.data;
    const enemy = this.enemyAt(s.x, s.y);
    if (enemy) this.startBattle(enemy);
  }

  // ---------- battle hand-off ----------

  startBattle(enemy) {
    this.inBattle = true;
    this.battleEnemy = enemy;
    this.cameras.main.flash(250, 255, 255, 255);
    this.time.delayedCall(250, () => {
      this.scene.pause();
      this.scene.launch('Battle', { type: enemy.type });
    });
  }

  // Called when the Battle scene resumes this scene: result = { outcome: 'win' | 'run' | 'lose' }
  onBattleOver(sys, result) {
    const s = GameState.data;
    const enemy = this.battleEnemy;
    this.inBattle = false;

    if (result.outcome === 'win') {
      enemy.alive = false;
      enemy.sprite.destroy();
      this.time.delayedCall(25000, () => this.respawnEnemy(enemy.id));
      if (s.quest === 1) {
        s.kills++;
        if (s.kills >= 3) {
          s.quest = 2;
          this.hud.toast('The shadows weaken... return to Elder Lumen!');
        }
      }
    } else if (result.outcome === 'run') {
      this.graceUntil = this.time.now + 2500;
    } else {
      s.x = START.x;
      s.y = START.y;
      s.hp = s.maxHp;
      s.sp = s.maxSp;
      this.hero.setPosition(s.x * TS, s.y * TS);
      this.graceUntil = this.time.now + 2500;
      this.showDialog('', ['You collapse... and wake by the shrine, healed by starlight.']);
    }
    GameState.save();
    this.refreshHud();
  }

  refreshHud() {
    this.game.events.emit('hud');
  }
}
