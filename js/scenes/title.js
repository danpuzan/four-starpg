class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    const { width, height } = this.scale;
    drawStarfield(this, 120);

    this.add.text(width / 2, 170, 'FOUR-STARPG', {
      fontFamily: FONT, fontSize: '64px', color: '#ffd84a', fontStyle: 'bold',
      stroke: '#3b2a00', strokeThickness: 6,
    }).setOrigin(0.5);

    const shards = GameState.peekShards();
    this.add.text(width / 2, 250, '★'.repeat(shards) + '☆'.repeat(4 - shards), {
      fontSize: '40px', color: '#ffd84a',
    }).setOrigin(0.5);

    this.add.text(width / 2, 305, 'Four stars fell. Bring them home.', {
      fontFamily: FONT, fontSize: '20px', color: '#9fd3ff',
    }).setOrigin(0.5);

    const hasSave = GameState.hasSave();
    const prompt = this.add.text(width / 2, 420,
      hasSave ? 'Enter: Continue      N: New Game' : 'Press Enter to begin', {
        fontFamily: FONT, fontSize: '22px', color: '#ffffff',
      }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    this.add.text(width / 2, height - 30, 'v0.1 prototype', {
      fontFamily: FONT, fontSize: '14px', color: '#5a6a9a',
    }).setOrigin(0.5);

    this.input.keyboard.once('keydown-ENTER', () => {
      if (hasSave) {
        GameState.load();
        this.goTo('World');
      } else {
        this.goTo('ClassSelect');
      }
    });
    if (hasSave) {
      this.input.keyboard.once('keydown-N', () => this.goTo('ClassSelect'));
    }
  }

  goTo(sceneKey) {
    this.input.keyboard.removeAllListeners();
    this.cameras.main.fadeOut(300);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(sceneKey));
  }
}
