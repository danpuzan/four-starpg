// The cue over an attacker: the blow's height and the key that answers it ("LOW Space", "MID B", "HIGH Z").
// A mid blow that can be parried also shows the parry bar: the marker reaches the centre notch as the blow lands;
// the bright stretch before the notch is when B counts as a perfect parry. Styles: .hcue / .pbar in index.html.
import { HEIGHT, PARRY } from './data/combat.js';

// overlay = the HTML layer over the game; toScreen(x, y, z) -> pixels; alive(e); defaultWindup when an attack has none
export function createCues({ overlay, toScreen, alive, defaultWindup }) {
  const cues = [];
  return {
    show(src, attack) {
      const H = HEIGHT[attack.height];
      const el = document.createElement('div');
      el.className = 'hcue';
      el.style.color = H.css;
      el.innerHTML = '<span><b>' + H.label + '</b> ' + H.key + '</span>' + (attack.parry ? '<div class="pbar"><i class="zone"></i><i class="mark"></i></div>' : '');
      overlay.appendChild(el);
      const windup = attack.windup || defaultWindup;
      const zone = el.querySelector('.zone');
      if (zone) {
        const z0 = Math.max(0, 1 - PARRY.window / windup) * 50;
        zone.style.left = z0 + '%';
        zone.style.width = (50 - z0) + '%';
      }
      cues.push({ el, src, attack, windup, mark: el.querySelector('.mark') });
    },
    update(now) {
      for (let i = cues.length - 1; i >= 0; i--) {
        const c = cues[i];
        if (c.src.attack !== c.attack || !alive(c.src)) {
          c.el.remove();
          cues.splice(i, 1);
          continue;
        }
        const g = c.src.root.position;
        const s = toScreen(g.x, c.src.type === 'boss' ? 5.6 : 2.35, g.z);
        c.el.style.left = s.x + 'px';
        c.el.style.top = s.y + 'px';
        if (c.mark) c.mark.style.left = Math.min(1, (now - c.attack.start) / c.windup) * 50 + '%';
      }
    },
  };
}
