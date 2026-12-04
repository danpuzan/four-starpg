// Screen overlay: stats bar, quest line, dialogue box, pop-up messages.
// Runs on top of the World scene with its own camera, so it never scrolls.
class HUDScene extends Phaser.Scene {
  constructor() {
    super('HUD');
  }

  create() {
    const { width, height } = this.scale;
    const text = (x, y, size, color) =>
      this.add.text(x, y, '', { fontFamily: FONT, fontSize: size, color });

    this.add.rectangle(0, 0, width, 54, 0x0b1026, 0.82).setOrigin(0);
    this.stats = text(12, 8, '16px', '#ffffff');
    this.quest = text(12, 31, '14px', '#9fd3ff');
    this.stars = text(width - 12, 10, '22px', '#ffd84a').setOrigin(1, 0);
    this.help = text(width - 10, height - 8, '13px', '#ffffff')
      .setOrigin(1, 1).setAlpha(0.7).setText('Arrows/WASD: move    Space: talk');

    // Dialogue box
    this.dialog = this.add.container(0, 0).setVisible(false);
    const box = this.add.rectangle(24, height - 150, width - 48, 126, 0x0b1026, 0.94)
      .setOrigin(0).setStrokeStyle(3, 0xffd84a);
    this.dialogName = text(44, height - 140, '18px', '#ffd84a').setFontStyle('bold');
    this.dialogText = text(44, height - 112, '18px', '#ffffff')
      .setWordWrapWidth(width - 100).setLineSpacing(6);
    const hint = text(width - 44, height - 34, '14px', '#9fd3ff').setOrigin(1, 0.5).setText('[Space]');
    this.dialog.add([box, this.dialogName, this.dialogText, hint]);

    this.toastText = this.add.text(width / 2, 90, '', {
      fontFamily: FONT, fontSize: '20px', color: '#ffd84a', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setAlpha(0);

    this.refresh();
    this.game.events.on('hud', this.refresh, this);
    this.events.once('shutdown', () => this.game.events.off('hud', this.refresh, this));
  }

  refresh() {
    const s = GameState.data;
    this.stats.setText(
      `LV ${s.lvl}   HP ${s.hp}/${s.maxHp}   SP ${s.sp}/${s.maxSp}   XP ${s.xp}/${xpToNext(s.lvl)}   Potions ${s.potions}`);
    this.quest.setText(questText(s));
    this.stars.setText('★'.repeat(s.shards) + '☆'.repeat(4 - s.shards));
  }

  showDialog(name, line) {
    this.dialogName.setText(name);
    this.dialogText.setText(line);
    this.dialog.setVisible(true);
    this.help.setVisible(false);
  }

  hideDialog() {
    this.dialog.setVisible(false);
    this.help.setVisible(true);
  }

  toast(message) {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(message).setAlpha(1);
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: 2500, duration: 600 });
  }
}
