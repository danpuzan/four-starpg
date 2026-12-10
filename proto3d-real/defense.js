// The answers to attack heights: jump (Space) clears low, duck-and-weave (V) clears high, a parry tap (B) meets mid.
// None can be held (Dan 12/09): each is a timed move with a short recovery, and V and B never overlap.
// A perfect parry (B just before the parry bar's marker reaches the centre) has to feel satisfying (Dan): a hard
// freeze, then a beat of slow motion (solo only), a white flash, a gold shockwave and sparks, the guard snapping into a
// deflecting sweep; the attacker reels, your next hit within 1.6 s is a Riposte (x2.5), every cooldown drops 1 s.
//
// main.js hands in the hero and a few effects; this module owns the stance state and decides what a blow does.
import * as THREE from 'three';
import { HEIGHT, JUMP, DUCK, GUARD, PARRY } from './data/combat.js';

export const RIPOSTE = { seconds: 1.6, mult: 2.5, refund: 1 };

export function createDefense(g) {
  const { scene, hero, time, fx } = g;
  const stance = { jump: null, jumpReady: 0, duckAt: -9, duckReady: 0, blockAt: -9, guardReady: 0, crouch: 0, guard: 0, weave: 0,
    parryAt: -9, riposteUntil: 0 };

  function jumpHeight(now) {
    if (stance.jump === null) return 0;
    const u = (now - stance.jump) / JUMP.time;
    if (u >= 1) {
      stance.jump = null;
      stance.jumpReady = now + JUMP.recover;
      fx.landDust(hero.holder.position);
      return 0;
    }
    return 4 * JUMP.height * u * (1 - u);
  }
  const airborne = now => stance.jump !== null && jumpHeight(now) > JUMP.clear;
  const isDucking = now => now - stance.duckAt < DUCK.time;
  const isGuarding = now => now - stance.blockAt < GUARD.time;

  // a soft shadow under the hero while in the air, so a jump reads from the top-down camera
  const jumpShadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
  jumpShadow.position.y = 0.03;
  scene.add(jumpShadow);

  const flashEl = document.createElement('div');
  flashEl.style.cssText = 'position:absolute;inset:0;background:#fff8e0;opacity:0;pointer-events:none;z-index:15;transition:opacity 0.35s ease-out';
  document.body.appendChild(flashEl);

  function label(text, height) {
    const p = hero.holder.position;
    fx.label(p, 2.2, text, height ? HEIGHT[height].css : '#c9cce0');
  }

  function parried(src, now) {
    const p = hero.holder.position;
    fx.label(p, 2.4, 'PARRY', '#fff1c2', true);
    fx.hitStop(110);
    if (!g.shared()) fx.slowMo(110 + 380);   // a shared world can't slow down for one player
    fx.shake(0.3);
    fx.light(p, 0xffe7a0, 8, 0.4);
    flashEl.style.transition = 'none';
    flashEl.style.opacity = 0.55;
    requestAnimationFrame(() => {
      flashEl.style.transition = 'opacity 0.35s ease-out';
      flashEl.style.opacity = 0;
    });
    stance.parryAt = now;
    stance.riposteUntil = now + RIPOSTE.seconds;
    const cds = g.cooldowns();
    for (const k in cds) cds[k] = Math.max(now, cds[k] - RIPOSTE.refund);
    fx.ring(p, 2.6, [2.6, 2.0, 0.7], 0.45);
    if (src) {
      const s = src.root.position;
      fx.sparks((p.x + s.x) / 2, 1.3, (p.z + s.z) / 2);
      if (src.type !== 'boss') {
        src.stunUntil = now + 1.4;   // the attacker reels, open for a punish
        src.stunShake = 0.5;
        const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
        src.kb = { x: (s.x - p.x) / d * 3, z: (s.z - p.z) / d * 3 };
      }
      src.pulse = 1;
    }
  }

  return {
    stance,
    isDucking,
    isGuarding,
    // a key went down (keys are lowercased); returns true if it was a defense key
    press(k, now) {
      if (k === ' ') {
        if (stance.jump === null && now >= stance.jumpReady) stance.jump = now;   // works while running too
        return true;
      }
      // V and B never overlap: you can't guard mid-duck or duck mid-guard
      if (k === 'v') {
        if (now >= stance.duckReady && !isGuarding(now)) {
          stance.duckAt = now;
          stance.duckReady = now + DUCK.time + DUCK.cooldown;
        }
        return true;
      }
      if (k === 'b') {
        if (now >= stance.guardReady && !isDucking(now)) {
          stance.blockAt = now;
          stance.guardReady = now + GUARD.cooldown;
        }
        return true;
      }
      return false;
    },
    update(dt, now) {
      const h = jumpHeight(now);
      const ground = g.groundAt ? g.groundAt(hero.holder.position) : 0;   // terraces and stairs
      hero.holder.position.y = ground + h;
      jumpShadow.position.y = ground + 0.03;
      jumpShadow.position.x = hero.holder.position.x;
      jumpShadow.position.z = hero.holder.position.z;
      jumpShadow.material.opacity = h > 0.01 ? 0.45 * (1 - h / (JUMP.height * 1.6)) : 0;
      jumpShadow.scale.setScalar(1 - h * 0.25);
      // the duck dips fast, holds under the blow and weaves to one side and back, then rises
      const du = (now - stance.duckAt) / DUCK.time;
      stance.crouch = du >= 0 && du < 1 ? Math.min(1, du / 0.15, (1 - du) / 0.25) : 0;
      stance.weave = du >= 0 && du < 1 ? Math.sin(du * Math.PI * 2) * stance.crouch : 0;
      stance.guard += ((isGuarding(now) ? 1 : 0) - stance.guard) * Math.min(1, dt * 22);
    },
    // what the hero's answer does to an incoming blow: returns the damage left (0 = avoided or parried).
    // opt.height: 'low' | 'mid' | 'high' (or none: get out of it); opt.parry: this blow offered a parry; opt.src: who swung
    resolve(amount, opt, now) {
      if (opt.height === 'low' && airborne(now)) {
        label('Jumped', 'low');
        return 0;
      }
      if (opt.height === 'high' && isDucking(now)) {
        label('Ducked', 'high');
        return 0;
      }
      if (opt.height === 'mid') {
        if (opt.parry && now - stance.blockAt < PARRY.window) {
          parried(opt.src, now);
          return 0;
        }
        if (isGuarding(now)) {
          label('Blocked', 'mid');
          fx.blockSparks();
          return amount * GUARD.taken;   // a mistimed parry still takes the edge off; only a perfect one takes nothing
        }
      }
      return amount;
    },
    // the first hit after a perfect parry is a Riposte: returns the damage multiplier for this hit
    riposte(now) {
      if (stance.riposteUntil <= now) return 1;
      stance.riposteUntil = 0;
      return RIPOSTE.mult;
    },
  };
}
