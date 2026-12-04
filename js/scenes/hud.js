// Screen overlay: HP/MP bars, quest line, ability hotbar, dialogue box, pop-up messages.
// Runs on top of the World scene with its own camera, so it never scrolls.
class HUDScene extends Phaser.Scene {
  constructor() {
    super('HUD');
  }

  create() {
    const { width, height } = this.scale;
    const text = (x, y, size, color) =>
      this.add.text(x, y, '', { fontFamily: FONT, fontSize: size, color });

    // Low-health warning: red glow around the screen edge
    this.danger = this.add.rectangle(width / 2, height / 2, width, height).setStrokeStyle(28, 0xff2040, 1).setAlpha(0);
    this.tweens.add({ targets: this.danger, alpha: { from: 0.15, to: 0.55 }, duration: 500, yoyo: true, repeat: -1 });
    this.danger.setVisible(false);

    // Top bar
    this.add.rectangle(0, 0, width, 62, 0x0b1026, 0.85).setOrigin(0);
    this.level = text(12, 8, '20px', '#ffd84a').setFontStyle('bold');
    this.hpBar = this.makeBar(78, 0xff4f6f, 'HP');
    this.mpBar = this.makeBar(318, 0x4fb8ff, 'MP');
    this.quest = text(12, 38, '14px', '#9fd3ff');
    this.stars = text(width - 12, 8, '22px', '#ffd84a').setOrigin(1, 0);
    this.add.text(width - 12, 40, 'I: Inventory', { fontFamily: FONT, fontSize: '12px', color: '#9fd3ff' })
      .setOrigin(1, 0).setAlpha(0.85);

    // XP bar along the bottom edge of the top bar
    this.add.rectangle(0, 62, width, 6, 0x000000, 0.7).setOrigin(0);
    this.xpFill = this.add.rectangle(0, 62, 0, 6, 0xffd84a).setOrigin(0);
    this.xp = this.add.text(width / 2, 69, '', {
      fontFamily: FONT, fontSize: '11px', color: '#ffd84a', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5, 0);

    // Ability hotbar: 4 abilities + potion
    this.slots = [];
    const slotIds = [...ABILITY_ORDER, 'potion'];
    const size = 52;
    const gap = 8;
    const left = (width - (slotIds.length * size + (slotIds.length - 1) * gap)) / 2;
    slotIds.forEach((id, i) => {
      const x = left + i * (size + gap);
      const y = height - size - 10;
      const ability = ABILITIES[id];
      const slot = { id, ability };
      slot.bg = this.add.rectangle(x, y, size, size, 0x0b1026, 0.85).setOrigin(0).setStrokeStyle(2, 0xffd84a);
      slot.icon = this.add.text(x + size / 2, y + size / 2 + 2, ability ? ability.icon : '♥', {
        fontSize: '26px', color: ability ? '#ffffff' : '#ff6f9f',
      }).setOrigin(0.5);
      slot.key = this.add.text(x + 3, y + 1, ability ? ability.label : 'E', {
        fontFamily: FONT, fontSize: '11px', color: '#9fd3ff',
      });
      slot.shade = this.add.rectangle(x, y + size, size, size, 0x000000, 0.65).setOrigin(0, 1);
      slot.note = this.add.text(x + size - 3, y + size - 2, '', {
        fontFamily: FONT, fontSize: '12px', color: '#ffffff', fontStyle: 'bold',
      }).setOrigin(1, 1);
      slot.size = size;
      this.slots.push(slot);
    });

    // Dialogue box
    this.dialog = this.add.container(0, 0).setVisible(false);
    const box = this.add.rectangle(24, height - 150, width - 48, 126, 0x0b1026, 0.94)
      .setOrigin(0).setStrokeStyle(3, 0xffd84a);
    this.dialogName = text(44, height - 140, '18px', '#ffd84a').setFontStyle('bold');
    this.dialogText = text(44, height - 112, '18px', '#ffffff')
      .setWordWrapWidth(width - 100).setLineSpacing(6);
    const hint = text(width - 44, height - 34, '14px', '#9fd3ff').setOrigin(1, 0.5).setText('[Space]');
    this.dialog.add([box, this.dialogName, this.dialogText, hint]);

    // Inventory panel (I / Tab)
    this.inventory = this.add.container(0, 0).setVisible(false);
    const panel = this.add.rectangle(width / 2, height / 2, 460, 420, 0x0b1026, 0.96).setStrokeStyle(3, 0xffd84a);
    this.inventoryTitle = this.add.text(width / 2, height / 2 - 192, 'INVENTORY', {
      fontFamily: FONT, fontSize: '22px', color: '#ffd84a', fontStyle: 'bold',
    }).setOrigin(0.5, 0);
    this.inventoryBody = this.add.text(width / 2 - 200, height / 2 - 150, '', {
      fontFamily: FONT, fontSize: '15px', color: '#ffffff', lineSpacing: 7,
    });
    const close = this.add.text(width / 2, height / 2 + 200, 'I / Esc to close', {
      fontFamily: FONT, fontSize: '12px', color: '#9fd3ff',
    }).setOrigin(0.5, 1);
    this.inventory.add([panel, this.inventoryTitle, this.inventoryBody, close]);

    this.toastText = this.add.text(width / 2, 100, '', {
      fontFamily: FONT, fontSize: '20px', color: '#ffd84a', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setAlpha(0);

    this.refresh();
    this.game.events.on('hud', this.refresh, this);
    this.events.once('shutdown', () => this.game.events.off('hud', this.refresh, this));
  }

  makeBar(x, color, label) {
    const w = 200;
    this.add.text(x, 10, label, { fontFamily: FONT, fontSize: '14px', color: '#ffffff', fontStyle: 'bold' });
    this.add.rectangle(x + 30, 8, w, 20, 0x000000, 0.65).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.5);
    const fill = this.add.rectangle(x + 30, 8, w, 20, color).setOrigin(0);
    const value = this.add.text(x + 30 + w / 2, 18, '', {
      fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5);
    return { fill, value, width: w };
  }

  setBar(bar, current, max) {
    bar.fill.setSize(bar.width * Math.max(0, current) / max, 20);
    const label = `${Math.floor(current)} / ${max}`;
    if (bar.value.text !== label) bar.value.setText(label);
  }

  // Text that rarely changes: redrawn only when the World sends a 'hud' event.
  refresh() {
    const s = GameState.data;
    this.level.setText(`LV ${s.lvl}`);
    this.xp.setText(`XP ${s.xp} / ${xpToNext(s.lvl)}`);
    this.xpFill.setSize(this.scale.width * s.xp / xpToNext(s.lvl), 6);
    this.quest.setText(questText(s));
    this.stars.setText('★'.repeat(s.shards) + '☆'.repeat(4 - s.shards));
    if (this.inventory.visible) this.fillInventory();
  }

  showInventory(show) {
    if (show) this.fillInventory();
    this.inventory.setVisible(show);
  }

  fillInventory() {
    const s = GameState.data;
    const cls = CLASSES.find(c => c.id === s.cls) || CLASSES[0];
    const spells = ABILITY_ORDER.map(id => {
      const a = ABILITIES[id];
      const status = s.lvl >= a.level ? (a.mana ? `${a.mana} MP` : 'free') : `unlocks at Lv ${a.level}`;
      return `  ${a.icon} ${a.name.padEnd(10)} [${a.label}]  ${status}`;
    });
    this.inventoryBody.setText([
      `Class    ${cls.name} (${cls.genre})`,
      `Level    ${s.lvl}      XP ${s.xp} / ${xpToNext(s.lvl)}`,
      `Health   ${Math.floor(s.hp)} / ${s.maxHp}`,
      `Mana     ${Math.floor(s.mp)} / ${s.maxMp}`,
      `Attack   ${s.atk}`,
      '',
      `♥ Potions      x${s.potions}   (E: heal ${POTION_HEAL})`,
      `★ Star shards  ${s.shards} / 4`,
      '',
      'Spells',
      ...spells,
    ].join('\n'));
  }

  flashSlot(id) {
    const slot = this.slots.find(sl => sl.id === id);
    if (!slot) return;
    this.tweens.add({ targets: slot.icon, scale: 1.6, duration: 120, yoyo: true, repeat: 1 });
    slot.bg.setStrokeStyle(4, 0xffffff);
    this.time.delayedCall(500, () => slot.bg.setStrokeStyle(2, 0xffd84a));
  }

  // Bars and cooldowns change constantly, so they update every frame.
  update() {
    const s = GameState.data;
    const world = this.scene.get('World');
    this.setBar(this.hpBar, s.hp, s.maxHp);
    this.setBar(this.mpBar, s.mp, s.maxMp);
    this.danger.setVisible(s.hp > 0 && s.hp <= s.maxHp * 0.3);

    const now = world.time.now;
    for (const slot of this.slots) {
      let shadeFraction = 0;
      let note = '';
      if (slot.ability) {
        const readyAt = world.cooldowns[slot.id] || 0;
        if (s.lvl < slot.ability.level) {
          shadeFraction = 1;
          note = 'Lv' + slot.ability.level;
        } else if (now < readyAt) {
          shadeFraction = (readyAt - now) / slot.ability.cooldown;
        } else if (s.mp < slot.ability.mana) {
          shadeFraction = 1;
        }
      } else {
        note = String(s.potions);
        if (s.potions === 0) shadeFraction = 1;
      }
      slot.shade.setSize(slot.size, slot.size * shadeFraction);
      if (slot.note.text !== note) slot.note.setText(note);
    }
  }

  showDialog(name, line) {
    this.dialogName.setText(name);
    this.dialogText.setText(line);
    this.dialog.setVisible(true);
  }

  hideDialog() {
    this.dialog.setVisible(false);
  }

  toast(message) {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(message).setAlpha(1);
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: 2500, duration: 600 });
  }
}
