// Player progress. Saved in the player's own browser (localStorage) - no server needed.

const SAVE_KEY = 'fourstarpg-save-v1';

const GameState = {
  data: null,

  fresh() {
    return {
      x: START.x, y: START.y,
      hp: 20, maxHp: 20,
      sp: 8, maxSp: 8,
      atk: 6, def: 2,
      lvl: 1, xp: 0,
      potions: 2,
      quest: 0, kills: 0,
      shards: 0,
      steps: 0,
    };
  },

  newGame() {
    this.data = this.fresh();
    this.save();
  },

  load() {
    this.data = Object.assign(this.fresh(), this.read() || {});
  },

  hasSave() {
    return this.read() !== null;
  },

  peekShards() {
    const saved = this.read();
    return saved ? saved.shards || 0 : 0;
  },

  read() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      // Storage blocked (private window etc.) - the game still plays, it just won't remember.
    }
  },
};
