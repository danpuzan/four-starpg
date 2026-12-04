// Draws all the art once, then shows the title screen.
class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    makeAllTextures(this);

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
