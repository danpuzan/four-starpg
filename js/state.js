// Player progress. Saved in the player's own browser (localStorage) - no server needed.

const SAVE_KEY = 'fourstarpg-save-v1';

const GameState = {
  data: null,

  fresh(cls) {
    return {
      cls: cls || 'vanguard',
      x: START.x, y: START.y,
      hp: 30, maxHp: 30,
      mp: 20, maxMp: 20,
      atk: 5,
      lvl: 1, xp: 0,
      potions: 2,
      quest: 0, kills: 0,
      shards: 0,
    };
  },

  newGame(cls) {
    this.data = this.fresh(cls);
    this.save();
  },

  load() {
    // Merging over fresh() fills in any fields an older save didn't have.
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
