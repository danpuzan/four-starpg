(function () {
  const params = new URLSearchParams(location.search);
  const log = (m) => console.log('AUTOTEST ' + m);
  window.addEventListener('error', (e) => log('ERROR ' + e.message + ' @' + e.filename + ':' + e.lineno));
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  let tries = 0;
  const iv = setInterval(async () => {
    if (!window.proto) { if (++tries > 1200) { clearInterval(iv); log('NO PROTO'); } return; }
    clearInterval(iv);
    const p = window.proto;
    const grid = document.createElement('canvas');
    grid.width = +(params.get("gw") || 800); grid.height = Math.round(grid.width * 9 / 32) * (params.get("part") === "h" ? 3 : 2);
    const CW = grid.width / 2, CH = Math.round(grid.width * 9 / 32);
    const g = grid.getContext('2d');
    let n = 0;
    const snap = (label) => {
      const c = p.renderer.domElement;
      g.drawImage(c, (n % 2) * CW, Math.floor(n / 2) * CH, CW, CH);
      g.fillStyle = '#ff0'; g.font = '12px monospace'; g.fillText(label, (n % 2) * CW + 4, Math.floor(n / 2) * CH + 14);
      n++;
      log('snap ' + label + ' fps=' + document.getElementById('fps').textContent);
    };
    const aimAt = (x, y, z) => {
      const v = p.camera.position.clone().set(x, y, z).project(p.camera);
      p.pointer.x = (v.x * 0.5 + 0.5) * innerWidth; p.pointer.y = (-v.y * 0.5 + 0.5) * innerHeight;
    };
    try {
      if (params.get('part') === 'h') {
        // hero locomotion: idle, running (two phases), a hard turn, right after stopping
        p.setLook('hybrid');
        p.setClass('vanguard');
        p.teleport(0, 20);
        p.cam.dist = +(params.get('dist') || 4);
        p.cam.pitch = 28;
        await wait(800);
        // warm-up lap so every shader is compiled and the frame rate is real before the shots
        p.moveTo(3, 24);
        await wait(1500);
        p.teleport(0, 20);
        p.hero.target = null;
        await wait(1500);
        snap('idle');
        const h = p.hero.holder.position;
        p.moveTo(h.x - 8, h.z);
        await wait(520);
        snap('run a');
        await wait(150);
        snap('run b');
        p.moveTo(h.x - 3, h.z + 8);
        await wait(140);
        snap('turning');
        await wait(500);
        p.hero.target = null;
        await wait(120);
        snap('just stopped');
        await wait(300);
        snap('settling');
        grid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
        document.body.appendChild(grid);
        window.__stop = true;
        log('DONE');
        return;
      } else if (params.get('part') === 'm') {
        // Stormbrand in one look (fx=current|pro|ink): in flight, impact, blast, shackle
        p.setLook('hybrid');
        p.setClass('elementalist');
        p.setSpellLook(params.get('fx') || 'current');
        p.cam.dist = +(params.get('dist') || 7);
        p.teleport(-7.5, 21.5);
        await wait(900);
        const t = p.enemies.filter(e => e.pack === 'west' && e.state !== 'dead').sort((a, b) =>
          a.root.position.distanceTo(p.hero.holder.position) - b.root.position.distanceTo(p.hero.holder.position))[0];
        t.hp = 999;
        const q = t.root.position;
        log('target dist ' + q.distanceTo(p.hero.holder.position).toFixed(1));
        aimAt(q.x, 0, q.z);
        p.hero.lockUntil = 0;
        log('cast=' + p.useSkill('q'));
        for (const [ms, label] of [[260, 'in flight'], [150, 'impact'], [200, 'blast'], [900, 'shackle']]) {
          await wait(ms);
          p.hero.hp = 500;
          snap(label);
        }
        grid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
        document.body.appendChild(grid);
        window.__stop = true;
        log('DONE');
        return;
      } else if (params.get('part') === 'k') {
        // the cleaned ink drawing itself, full frame (left) and a 1:1 crop of the chest (right)
        for (let i = 0; i < 100 && !p.inkWarden.image; i++) await wait(100);
        const im = p.inkWarden.image;
        log('ink image ' + (im ? im.width + 'x' + im.height : 'missing'));
        g.fillStyle = '#3a3f4a'; g.fillRect(0, 0, grid.width, grid.height);
        const h = grid.height, w = h * im.width / im.height;
        g.drawImage(im, 0, 0, w, h);
        g.drawImage(im, +(params.get('zx') || 330), +(params.get('zy') || 380), 420, 420 * grid.height / (grid.width - w), w, 0, grid.width - w, grid.height);
        grid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
        document.body.appendChild(grid);
        window.__stop = true;
        log('DONE');
        return;
      } else if (params.get('part') === 's') {
        // class spells: cast four of a class's spells at the west pack and snap each mid-effect
        const cls = params.get('cls') || 'elementalist';
        const plan = {
          elementalist: [['q', 650, 'Stormbrand'], ['w', 300, 'Glacial Arc'], ['r', 1250, 'Eclipse'], ['g', 950, 'Solar Lance']],
          elementalist2: [['t', 420, 'Steamburst'], ['r', 700, 'Eclipse flight'], ['q', 1500, 'Stormbrand late'], ['w', 900, 'Glacial late']],
          fortune: [['q', 380, 'Gilded Volley'], ['w', 650, 'Midas Ray'], ['r', 1750, 'Orrery lock'], [null, 1000, 'Orrery outcome']],
          mirror: [['q', 300, 'Mirror Ward'], ['w', 350, 'Glass Step'], ['r', 420, 'Prism Lance'], ['q', 1750, 'Ward shatter']],
        }[cls];
        p.setLook('hybrid');
        p.setClass(cls === 'elementalist2' ? 'elementalist' : cls);
        p.cam.dist = +(params.get('dist') || 9);
        p.teleport(-7.5, 21.5);
        await wait(900);
        const target = () => p.enemies.filter(e => e.pack === 'west' && e.state !== 'dead').sort((a, b) =>
          a.root.position.distanceTo(p.hero.holder.position) - b.root.position.distanceTo(p.hero.holder.position))[0];
        for (let i = 0; i < plan.length; i++) {
          const [key, ms, label] = plan[i];
          p.hero.hp = 500;
          const t = target();
          if (t) { t.hp = 999; const q = t.root.position; aimAt(q.x, 0, q.z); }
          if (key) {
            p.hero.lockUntil = 0;
            log(label + ' cast=' + p.useSkill(key));
          }
          await wait(ms);
          snap(label);
          if (plan[i + 1] && plan[i + 1][0]) await wait(1600);
        }
        log('luck=' + p.spells.luck);
        grid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
        document.body.appendChild(grid);
        window.__stop = true;
        log('DONE');
        return;
      } else if (params.get('part') === 'f') {
        // loot, levels, inventory, and walking into a wall
        p.setLook('hybrid');
        p.teleport(0, 20);
        await wait(600);
        const hpos = p.hero.holder.position;
        for (let i = 0; i < 6; i++) p.dropItem(hpos.x + 1.5, hpos.z - 1.5, 3, i < 2 ? 3 : 1);
        p.gainXp(120, hpos);
        await wait(900);
        snap('drops + level up');
        p.moveTo(hpos.x + 1.5, hpos.z - 1.5);
        for (let i = 0; i < 6; i++) { await wait(300); p.moveTo(hpos.x + 1.5 + Math.sin(i * 2) * 1.2, hpos.z - 1.5 + Math.cos(i * 2) * 1.2); }
        await wait(500);
        log('bag=' + p.player.bag.filter(Boolean).map(it => it.rarity + ':' + it.name).join(' | '));
        log('level=' + p.player.level + ' xp=' + p.player.xp + ' maxHp=' + p.stats().maxHp);
        p.toggleInventory(true);
        const cell = document.querySelector('#bag .cell.r3') || document.querySelector('#bag .cell.r1');
        if (cell) { const r = cell.getBoundingClientRect(); cell.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.x + 5, clientY: r.y + 5 })); }
        await wait(200);
        if (params.has('ui')) { window.__stop = true; log('DONE'); return; }   // leave the real page (labels, inventory, tooltip) on screen
        snap('inventory + tooltip');
        if (cell) { const r = cell.getBoundingClientRect(); cell.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.x + 5, clientY: r.y + 5 })); }
        log('equipped=' + Object.values(p.player.equip).map(it => it.name).join(' | ') + ' dmg=' + p.stats().damage + ' powers=' + [...p.stats().powers]);
        await wait(200);
        snap('after equip');
        p.toggleInventory(false);
        // walk into the map edge: should stop instead of running in place
        p.teleport(17.5, 0);
        p.moveTo(30, 0);
        await wait(800);
        log('stuck test: target=' + (p.hero.target ? 'still walking' : 'stopped') + ' x=' + hpos.x.toFixed(2));
        snap('stopped at edge');
        grid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
        document.body.appendChild(grid);
        window.__stop = true;
        log('DONE');
        return;
      } else if (params.get('part') === 'e') {
        // one full-frame portrait of the awake Warden
        p.setLook('hybrid');
        p.quest.stage = 3;
        p.teleport(1.2, -36.8);
        p.boss.state = 'fight';
        p.boss.nextAttack = 1e9;
        p.cam.dist = 6.5;
        p.cam.pitch = 6;
        await wait(1500);
        p.boss.nextAttack = 1e9;
        log('boss at ' + p.boss.root.position.toArray().map(v => v.toFixed(1)));
        g.drawImage(p.renderer.domElement, 0, 0, 800, 450);
        grid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
        document.body.appendChild(grid);
        window.__stop = true;
        log('DONE');
        return;
      }
      if (params.get('part') === 'g') {
        // slime mobs: closing in / attacking, then dying into a puddle (kept short: skinned slimes are slow on the VM)
        p.setLook('hybrid');
        p.setMobs('slime');
        const pack = p.enemies.filter(e => e.type === 'hollow' && e.pack === 'west');
        const hold = () => { p.hero.hp = 100; };
        p.teleport(-9.5, 21.5);
        p.cam.dist = +(params.get('dist') || 7);
        p.cam.pitch = +(params.get('pitch') || 22);
        await wait(+(params.get('w1') || 1800));
        hold();
        snap('fight ' + pack.map(e => e.attack ? (e.attack.heavy ? 'H' : 's') : '-').join(''));
        p.damageEnemy(pack[0], 9999);
        log('t ' + p.now().toFixed(1));
        await wait(+(params.get('w2') || 1500));
        snap('falling');
        await wait(+(params.get('w3') || 1800));
        snap('puddle');
        await wait(1500);
        snap('melted');
      } else
      if (params.get('part') === 'w') {
        // the Warden's body in the fight, framed whole: waiting, then an attack windup and strike
        p.setLook('hybrid');
        p.quest.stage = 3;
        p.teleport(+(params.get('hx') || 0), +(params.get('hz') || -30));
        p.boss.state = 'fight';
        p.boss.nextAttack = 1e9;
        p.cam.dist = +(params.get('dist') || 13);
        p.cam.pitch = +(params.get('pitch') || 16);
        await wait(2500);
        p.hero.hp = 100;
        log('boss pos ' + p.boss.root.position.toArray().map(v => v.toFixed(2)) + ' veils ' + p.smokeBoss.group.children.length);
        snap('fight idle');
        await wait(700);
        snap('fight idle b');
        p.boss.nextAttack = 0;
        await wait(450);
        p.hero.hp = 100;
        snap('attack ' + (p.boss.attack && p.boss.attack.kind));
        await wait(450);
        p.hero.hp = 100;
        snap('attack later');
      } else
if (params.get('part') === 'd') {
        // close-ups of the Warden: asleep, the intro roar, the fight stance, a slam windup
        p.setLook('hybrid');
        p.teleport(0, -36.5);
        p.cam.dist = 8;
        p.cam.pitch = 12;
        await wait(900);
        snap('asleep');
        p.quest.stage = 3;
        p.boss.state = 'wake';
        p.boss.stateAt = p.now();
        await wait(2300);
        snap('intro roar');
        await wait(1600);
        p.hero.hp = 100;
        snap('fight stance');
        for (let i = 0; i < 50 && !(p.boss.attack && p.boss.attack.kind === 'slam'); i++) {
          if (p.boss.attack && p.boss.attack.kind !== 'slam') { p.boss.attack.tele && p.boss.attack.tele.remove(); p.boss.attack = null; p.boss.nextAttack = 0; }
          p.hero.hp = 100;
          p.teleport(0, -32.5);
          await wait(100);
        }
        await wait(500);
        snap('slam ' + (p.boss.attack && p.boss.attack.kind));
      } else if (params.get('part') === 'c') {
        // close-ups of the hero: idle, windup, strike, walking
        p.setLook('hybrid');
        p.teleport(0, 20);
        p.cam.dist = 3.2;
        p.cam.pitch = 25;
        await wait(800);
        snap('idle');
        aimAt(-3, 0, 20);
        p.useSkill('q');
        await wait(110);
        snap('windup');
        await wait(90);
        snap('strike');
        p.moveTo(-6, 20);
        await wait(250);
        snap('walk');
      } else if (params.get('part') !== 'b') {
        p.teleport(0.5, 33.5);
        await wait(1200);
        snap('camp pixel+PoE');
        p.teleport(-12.5, 25.8);
        await wait(900);
        snap('west edge pixel');
        p.setLook('hybrid');
        p.teleport(0, 20);
        await wait(700);
        aimAt(3, 0, 20);
        log('Q=' + p.useSkill('q'));
        await wait(230);
        snap('slash hybrid');
        p.teleport(0, -11.9);
        await wait(900);
        snap('behind gate wall');
      } else {
        p.setLook('hybrid');
        p.quest.fragments = 3; p.quest.stage = 3;
        p.teleport(0, -31);
        await wait(2000);
        log('boss state=' + p.boss.state);
        snap('intro cutscene');
        for (let i = 0; i < 30 && p.boss.state !== 'fight'; i++) await wait(100);
        p.teleport(0, -37);
        for (let i = 0; i < 40 && !p.boss.attack; i++) await wait(100);
        await wait(500);
        log('attack=' + (p.boss.attack && p.boss.attack.kind));
        snap('boss attack');
        p.boss.hp = 400;
        for (let i = 0; i < 40 && !(p.boss.attack && p.boss.attack.kind === 'roar'); i++) await wait(100);
        await wait(700);
        log('phase=' + p.boss.phase);
        snap('phase 2 roar');
        p.setLook('hd2d');
        await wait(400);
        snap('pixel hero vs boss');
      }
    } catch (err) { log('ERROR ' + err.message + ' ' + err.stack); }
    grid.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50';
    document.body.appendChild(grid);
    window.__stop = true;
    log('DONE');
  }, 50);
})();
