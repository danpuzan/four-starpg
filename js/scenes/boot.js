// Draws all the art once, then shows the title screen.
class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    makeAllTextures(this);

    // Dev shortcut: index.html?start=world skips the title screen.
    const start = new URLSearchParams(window.location.search).get('start');
    if (start) {
      if (GameState.hasSave()) GameState.load();
      else GameState.newGame();
      this.scene.start('World');
    } else {
      this.scene.start('Title');
    }
  }
}
