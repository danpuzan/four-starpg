// Loads and recolors all the art once, then shows the title screen.
class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.add.text(this.scale.width / 2, this.scale.height / 2, 'Loading...', {
      fontFamily: FONT, fontSize: '18px', color: '#9fd3ff',
    }).setOrigin(0.5);
    loadEmbeddedImages((images) => {
      makeAllTextures(this, images);
      this.startGame();
    });
  }

  startGame() {
    // Dev shortcuts: index.html?start=world skips the title, ?start=classes opens class select.
    const start = new URLSearchParams(window.location.search).get('start');
    if (start === 'classes') {
      this.scene.start('ClassSelect');
    } else if (start) {
      if (GameState.hasSave()) GameState.load();
      else GameState.newGame('vanguard');
      this.scene.start('World');
    } else {
      this.scene.start('Title');
    }
  }
}
