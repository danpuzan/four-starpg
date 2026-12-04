// Starts the game. Scene order = draw order (later scenes draw on top).
const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 768,
  height: 576,
  pixelArt: true,
  backgroundColor: '#0b1026',
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, ClassSelectScene, WorldScene, HUDScene],
};

window.game = new Phaser.Game(config);
