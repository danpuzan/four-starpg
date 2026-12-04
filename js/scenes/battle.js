// Turn-based battle. Launched by the World scene with { type: 'slime' | 'wisp' }.
class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  create(data) {
    const { width, height } = this.scale;
    this.enemy = ENEMIES[data.type];
    this.enemyHp = this.enemy.hp;
    this.cursor = 0;
    this.busy = true;       // ignore keys while animations play
    this.over = false;

    this.add.rectangle(0, 0, width, height, 0x0b1026).setOrigin(0);
    drawStarfield(this, 70);
    this.add.ellipse(width * 0.72, 330, 260, 50, 0x1d2a55);
    this.add.ellipse(width * 0.27, 400, 240, 46, 0x1d2a55);

    this.heroSprite = this.add.image(width * 0.27, 400, 'hero').setOrigin(0.5, 1).setScale(7);
    this.enemySprite = this.add.image(width * 0.72, 330, this.enemy.tex).setOrigin(0.5, 1).setScale(8);

    const style = (size, color) => ({ fontFamily: FONT, fontSize: size, color });
    this.add.text(width * 0.72, 150, this.enemy.name, style('20px', '#ffffff')).setOrigin(0.5);
    this.add.rectangle(width * 0.72 - 80, 176, 160, 12, 0x33203f).setOrigin(0);
    this.enemyBar = this.add.rectangle(width * 0.72 - 80, 176, 160, 12, 0xff6f6f).setOrigin(0);
    this.playerInfo = this.add.text(width * 0.27, 250, '', style('18px', '#ffffff')).setOrigin(0.5);

    this.add.rectangle(16, 424, 240, 136, 0x0b1026, 0.95).setOrigin(0).setStrokeStyle(3, 0xffd84a);
    this.menuText = this.add.text(32, 440, '', style('18px', '#ffffff')).setLineSpacing(10);
    this.add.rectangle(270, 424, width - 286, 136, 0x0b1026, 0.95).setOrigin(0).setStrokeStyle(3, 0x5fd3ff);
    this.logText = this.add.text(290, 440, '', style('17px', '#ffffff'))
      .setWordWrapWidth(width - 326).setLineSpacing(6);

    const kb = this.input.keyboard;
    kb.on('keydown-UP', () => this.moveCursor(-1));
    kb.on('keydown-W', () => this.moveCursor(-1));
    kb.on('keydown-DOWN', () => this.moveCursor(1));
    kb.on('keydown-S', () => this.moveCursor(1));
    kb.on('keydown-ENTER', () => this.confirm());
    kb.on('keydown-SPACE', () => this.confirm());

    this.cameras.main.fadeIn(250);
    this.log(`A ${this.enemy.name} appears!`);
    this.updatePanels();
    this.time.delayedCall(500, () => { this.busy = false; });
  }

  menuOptions() {
    return ['Attack', `Star Strike (${STAR_STRIKE_COST} SP)`, `Potion (${GameState.data.potions})`, 'Run'];
  }

  updatePanels() {
    const s = GameState.data;
    this.enemyBar.width = 160 * (this.enemyHp / this.enemy.hp);
    this.playerInfo.setText(`HP ${s.hp}/${s.maxHp}   SP ${s.sp}/${s.maxSp}`);
    this.menuText.setText(this.menuOptions()
      .map((option, i) => (i === this.cursor ? '▶ ' : '  ') + option).join('\n'));
  }

  log(message) {
    this.logText.setText(message);
  }

  moveCursor(step) {
    if (this.busy || this.over) return;
    this.cursor = (this.cursor + step + 4) % 4;
    this.updatePanels();
  }

  confirm() {
    if (this.busy || this.over) return;
    const s = GameState.data;

    switch (this.cursor) {
      case 0:
        this.busy = true;
        this.playerAttack(false);
        break;
      case 1:
        if (s.sp < STAR_STRIKE_COST) {
          this.log('Not enough SP! Walk around to recover some.');
          return;
        }
        this.busy = true;
        s.sp -= STAR_STRIKE_COST;
        this.playerAttack(true);
        break;
      case 2: {
        if (s.potions <= 0) {
          this.log('No potions left!');
          return;
        }
        this.busy = true;
        s.potions--;
        const healed = Math.min(POTION_HEAL, s.maxHp - s.hp);
        s.hp += healed;
        this.log(`You drink a potion and recover ${healed} HP.`);
        this.updatePanels();
        this.time.delayedCall(800, () => this.enemyTurn());
        break;
      }
      default:
        this.busy = true;
        if (Math.random() < 0.6) {
          this.log('You got away safely!');
          this.finish('run', 900);
        } else {
          this.log("Couldn't escape!");
          this.time.delayedCall(800, () => this.enemyTurn());
        }
    }
  }

  playerAttack(starStrike) {
    const s = GameState.data;
    let damage = starStrike
      ? s.atk * 2
      : Math.max(1, s.atk - this.enemy.def + Phaser.Math.Between(0, 2));
    const critical = !starStrike && Math.random() < 0.1;
    if (critical) damage = Math.round(damage * 1.5);

    this.tweens.add({ targets: this.heroSprite, x: this.heroSprite.x + 40, duration: 120, yoyo: true });
    if (starStrike) this.cameras.main.flash(300, 255, 216, 74);

    this.time.delayedCall(150, () => {
      this.enemyHp = Math.max(0, this.enemyHp - damage);
      this.hitEffect(this.enemySprite);
      if (starStrike) this.log(`Star Strike! ${damage} damage!`);
      else this.log(`${critical ? 'Critical hit! ' : ''}You deal ${damage} damage.`);
      this.updatePanels();
      if (this.enemyHp <= 0) this.time.delayedCall(700, () => this.win());
      else this.time.delayedCall(800, () => this.enemyTurn());
    });
  }

  enemyTurn() {
    const s = GameState.data;
    this.tweens.add({ targets: this.enemySprite, x: this.enemySprite.x - 40, duration: 120, yoyo: true });

    this.time.delayedCall(150, () => {
      if (Math.random() < 0.15) {
        this.log(`The ${this.enemy.name} misses!`);
      } else {
        const damage = Math.max(1, this.enemy.atk - s.def + Phaser.Math.Between(0, 2));
        s.hp = Math.max(0, s.hp - damage);
        this.hitEffect(this.heroSprite);
        this.log(`The ${this.enemy.name} hits you for ${damage}.`);
      }
      this.updatePanels();

      if (s.hp <= 0) {
        this.time.delayedCall(700, () => {
          this.log('You collapse...');
          this.finish('lose', 1400);
        });
      } else {
        this.time.delayedCall(400, () => { this.busy = false; });
      }
    });
  }

  win() {
    const s = GameState.data;
    this.tweens.add({ targets: this.enemySprite, alpha: 0, scaleX: 0, duration: 400 });

    s.xp += this.enemy.xp;
    const messages = [`The ${this.enemy.name} fades away! +${this.enemy.xp} XP.`];
    if (Math.random() < 0.3) {
      s.potions++;
      messages.push('It dropped a potion!');
    }
    while (s.xp >= xpToNext(s.lvl)) {
      s.xp -= xpToNext(s.lvl);
      s.lvl++;
      s.maxHp += 5;
      s.maxSp += 2;
      s.atk += 2;
      s.def += 1;
      s.hp = s.maxHp;
      s.sp = s.maxSp;
      messages.push(`Level up! You are now level ${s.lvl}.`);
    }
    this.log(messages.join('\n'));
    this.updatePanels();
    this.finish('win', 1800);
  }

  hitEffect(sprite) {
    sprite.setTintFill(0xffffff);
    this.time.delayedCall(90, () => sprite.clearTint());
    this.cameras.main.shake(120, 0.006);
  }

  finish(outcome, delay) {
    this.over = true;
    this.time.delayedCall(delay, () => {
      this.scene.resume('World', { outcome });
      this.scene.stop();
    });
  }
}
