// New game: pick one of the four starting classes.
class ClassSelectScene extends Phaser.Scene {
  constructor() {
    super('ClassSelect');
  }

  create() {
    const { width, height } = this.scale;
    drawStarfield(this, 80);

    this.add.text(width / 2, 44, 'Choose your path', {
      fontFamily: FONT, fontSize: '32px', color: '#ffd84a', fontStyle: 'bold',
    }).setOrigin(0.5);
    this.add.text(width / 2, 80, 'Each fallen star answered a different kind of hero.', {
      fontFamily: FONT, fontSize: '15px', color: '#9fd3ff',
    }).setOrigin(0.5);

    this.index = 0;
    this.cards = CLASSES.map((cls, i) => this.makeCard(cls, 24 + i * 186, 116));

    this.notice = this.add.text(width / 2, height - 56, '', {
      fontFamily: FONT, fontSize: '16px', color: '#ff9f9f',
    }).setOrigin(0.5);
    this.add.text(width / 2, height - 26, '←/→ choose      Enter select', {
      fontFamily: FONT, fontSize: '15px', color: '#ffffff',
    }).setOrigin(0.5).setAlpha(0.8);

    const kb = this.input.keyboard;
    kb.on('keydown-LEFT', () => this.select(-1));
    kb.on('keydown-A', () => this.select(-1));
    kb.on('keydown-RIGHT', () => this.select(1));
    kb.on('keydown-D', () => this.select(1));
    kb.on('keydown-ENTER', () => this.confirm());
    kb.on('keydown-SPACE', () => this.confirm());

    this.cameras.main.fadeIn(300);
    this.highlight();
  }

  makeCard(cls, x, y) {
    const w = 174;
    const h = 380;
    const hex = '#' + cls.color.toString(16).padStart(6, '0');
    const card = this.add.container(x, y);
    const box = this.add.rectangle(0, 0, w, h, 0x0b1026, 0.92).setOrigin(0);
    const text = (ty, str, size, color, extra = {}) =>
      this.add.text(w / 2, ty, str, {
        fontFamily: FONT, fontSize: size, color, align: 'center', wordWrap: { width: w - 20 }, ...extra,
      }).setOrigin(0.5, 0);

    card.add([
      box,
      text(14, '★', '40px', hex),
      text(70, cls.name, '20px', hex, { fontStyle: 'bold' }),
      text(98, cls.genre, '13px', '#9fd3ff'),
      text(126, cls.tagline, '14px', '#ffffff'),
      text(190, 'Best at', '12px', '#8a9ac8'),
      text(206, cls.best, '13px', '#ffffff'),
      text(250, 'Quirk', '12px', '#8a9ac8'),
      text(266, cls.quirk, '13px', '#ffffff'),
      text(310, 'Weakness', '12px', '#8a9ac8'),
      text(326, cls.weak, '13px', '#ffffff'),
    ]);
    if (!cls.available) {
      card.add(text(h - 22, 'COMING SOON', '12px', '#8a9ac8'));
      card.setAlpha(0.55);
    }
    return { cls, card, box, baseX: x, baseY: y };
  }

  select(step) {
    this.index = (this.index + step + this.cards.length) % this.cards.length;
    this.notice.setText('');
    this.highlight();
  }

  highlight() {
    this.cards.forEach((c, i) => {
      const selected = i === this.index;
      c.box.setStrokeStyle(selected ? 5 : 2, selected ? 0xffffff : c.cls.color);
      c.card.y = c.baseY - (selected ? 8 : 0);
    });
  }

  confirm() {
    const chosen = this.cards[this.index];
    if (!chosen.cls.available) {
      this.notice.setText(`The ${chosen.cls.name} path is coming soon - try the Vanguard!`);
      this.tweens.add({ targets: chosen.card, x: chosen.baseX + 6, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    this.input.keyboard.removeAllListeners();
    GameState.newGame(chosen.cls.id);
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('World'));
  }
}
