// The 2D pixel hero (Claude's build, 12/10), shared by the 2D feel test (proto2d/) and the 3D world (?look=pixel).
// Drawn from whole-pixel rectangles every frame, so poses never blur: squash and stretch remove or add pixel rows
// instead of scaling, and the run cycle is driven by distance walked, so the feet never slide.
// Poses (Dan 12/10: "animations for each spell, an animation for picking up an item"): every spell family has its own
// cast pose and hand effect, picking an item up raises it overhead in a big hand, and there are hurt and fallen poses.
// No three.js in here: it only needs a 2D canvas context.

export const PAL = {
  ink: '#16111f', skin: '#f0c49a', hair: '#3b2850', hairL: '#5a3f78',
  cloak: '#2f4486', cloakL: '#4b6cc4', cloakD: '#1f2b5a', gold: '#e8c15a', pants: '#3a3049', boot: '#231a2c',
  white: '#fff7e6', glow: '#bfe4ff', steel: '#dfe6f3',
};

// Pose kinds (opts.pose = { kind, u: 0..1 progress, color: css, dirX, dirY (facing on screen), item: { color, icon } }):
//  bolt   - throws a projectile: hand draws back, snaps forward, a burst leaves the palm
//  beam   - holds the palm out while a ray pours from it
//  volley - flicks the hand forward (coins, small shots)
//  raise  - both arms up, an orb grows overhead and is thrown down (ground-target spells)
//  nova   - crouches, then flings both arms wide as a ring bursts out
//  slash  - a sword swing with a smear arc in the facing direction
//  ward   - arms forward, a glass pane in front
//  blink  - flickers out as glass and back in
//  pickup - holds the item high in a big hand, Zelda-style
//  hurt   - recoils back
//  dead   - lies on the ground
export const POSES = ['bolt', 'beam', 'volley', 'raise', 'nova', 'slash', 'ward', 'blink', 'pickup', 'hurt', 'dead'];

// s: { face: 'down' | 'up' | 'side', flip, stride (px walked), squash (rows, + squashed), crouch 0..1, z (px up),
//      airborne, roll: { t, dur } | null }
// opts: { moving, breath, flash, ghost (a flat colour for afterimages), cast (old name for a raise pose), pose }
export function drawPixelHero(ctx, x, y, s, opts = {}) {
  const rect = (rx, ry, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(rx), Math.round(ry), w, h); };
  const pose = opts.pose || (opts.cast ? { kind: 'raise', u: 0.5 } : null);
  const kind = pose ? pose.kind : null;
  const u = pose ? Math.max(0, Math.min(1, pose.u)) : 0;
  const glowC = (pose && pose.color) || PAL.glow;
  let ghost = opts.ghost;
  if (kind === 'blink' && u < 0.55) {
    if (Math.floor(u * 20) % 2) return;   // flickers out
    ghost = '#cfe8ff';
  }
  x = Math.round(x); y = Math.round(y);
  const crouchExtra = kind === 'nova' ? (u < 0.35 ? u / 0.35 : Math.max(0, 1 - (u - 0.35) * 4)) * 0.8 : 0;
  const sq = Math.max(-3, Math.min(5, Math.round(s.squash + (s.crouch + crouchExtra) * 5)));
  const k = (20 - sq) / 20;                         // vertical scale for part offsets, then rounded
  const widen = sq > 1 ? 1 : 0;
  const lift = Math.round(s.z || 0);
  const flip = s.flip;
  const col = c => ghost || (opts.flash ? PAL.white : c);
  const parts = [];
  const add = (xo, yo, w, h, c, outline = true) => parts.push({ xo, yo, w, h, c, outline });
  const fx = [];   // effects drawn after the body, in screen pixels: [x, y, w, h, colour]
  const dot = (px, py, r, c) => {   // an outlined disc
    for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= r + 0.5) fx.push([px + dx, py + dy, 1, 1, d <= r * 0.45 ? PAL.white : c]);
      else if (d <= r + 1.3) fx.push([px + dx, py + dy, 1, 1, PAL.ink, true]);
    }
  };
  const fwd = flip ? -1 : 1;
  const recoil = kind === 'hurt' ? Math.round((1 - u) * 2) * -fwd : 0;   // knocked back a pixel or two

  if (kind === 'dead') {
    // lying on the ground, cloak spread, head to one side
    add(-7, 0, 12, 4, PAL.cloak); add(-7, 1, 12, 1, PAL.gold, false); add(-7, 3, 12, 1, PAL.cloakL, false);
    add(5, 0, 5, 5, PAL.hair); add(6, 1, 3, 3, PAL.skin, false);
    add(-10, 0, 3, 2, PAL.boot);
  } else if (s.roll) {
    // a tucked ball spinning through 4 frames, the head orbiting its edge
    const f = Math.floor(s.roll.t / s.roll.dur * 8) % 4;
    add(-5, 1, 10, 9, PAL.cloak); add(-4, 2, 8, 7, PAL.cloakL, false); add(-4, 1, 8, 1, PAL.cloakD, false);
    const hp = [[-2, 7], [2, 4], [-2, 1], [-6, 4]][f];
    add(hp[0], hp[1], 4, 4, PAL.hair); add(hp[0] + 1, hp[1] + 1, 2, 2, PAL.skin, false);
    add(-5 + ((f + 2) % 4 < 2 ? 0 : 8), 3 + (f % 2) * 3, 2, 2, PAL.gold, false);
  } else {
    const run = s.stride / 11 * Math.PI;           // one leg cycle every two steps (22 px)
    const moving = opts.moving && !kind;
    const legA = moving && !s.airborne ? Math.round(Math.sin(run) * 1.6) : 0;
    const bob = moving && !s.airborne ? (Math.abs(Math.sin(run)) > 0.7 ? 1 : 0) : (opts.breath && !kind ? 1 : 0);
    const tuck = s.airborne ? 1 : 0;
    const Y = v => Math.round(v * k);
    const B = v => Y(v) - bob;                     // upper-body rows bob with the stride
    // how far the casting hand reaches: draws back, then snaps out
    const reach = kind === 'bolt' ? (u < 0.3 ? -1 : u < 0.45 ? 5 : 4)
      : kind === 'volley' ? (u < 0.25 ? 0 : u < 0.45 ? 5 : 3)
      : kind === 'beam' || kind === 'ward' ? 4 : kind === 'slash' ? 3 : 0;
    const armsUp = kind === 'raise' || kind === 'pickup' || (s.airborne && !kind);
    const armsWide = kind === 'nova' && u > 0.35;
    if (s.face === 'side') {
      add(-2 + legA, Y(0) + tuck + (legA > 0 && moving ? 1 : 0), 3, Y(4), PAL.pants);
      add(-1 - legA, Y(0) + tuck + (legA < 0 && moving ? 1 : 0), 3, Y(4), PAL.pants);
      add(-2 + legA, Y(0) + tuck, 4, 2, PAL.boot, false); add(-1 - legA, Y(0) + tuck, 4, 2, PAL.boot, false);
      add(-4 + recoil, B(4), 8 + widen, Y(7), PAL.cloak);
      add(-4 + recoil, B(4), 3, Y(7), PAL.cloakD, false);                    // cloak back fold
      add(-4 + recoil, B(6), 8 + widen, 1, PAL.gold, false);                 // belt
      if (armsUp) {
        // the raised arm is added after the head (below), so it reads in front of the face
      } else if (reach || armsWide) {
        const r = armsWide ? 5 : reach;
        add(r < 0 ? -2 : 1, B(9), Math.abs(r) + 2, 2, PAL.cloakL);           // arm out in front (or drawn back)
        add(r < 0 ? -4 : 3 + r, B(9), 2, 2, PAL.skin, false);                // the hand
      } else {
        add(-legA + (kind === 'hurt' ? -2 : 0), B(6), 2, Y(4), PAL.cloakL);   // arm swings opposite the leg
      }
      add(-4 + recoil, B(11), 8, Y(8), PAL.hair);                            // head
      add(0 + recoil, B(12), 4, Y(5), PAL.skin, false);
      add(2 + recoil, B(14), 1, 1, kind === 'hurt' ? PAL.white : PAL.ink, false);   // eye (squeezed shut when hurt)
      add(-4 + recoil, B(16), 7, 2, PAL.hairL, false);
      add(-5 + recoil, B(12), 2, Y(5), PAL.hair);                            // hair tail
      if (armsUp) {
        const h = kind === 'pickup' ? 11 : 9;
        add(3, B(8), 2, Y(h), PAL.cloakL);                                   // arm straight up past the face
        add(3, B(8) + Y(h), 2, 2, PAL.skin, false);
      }
      // the hand effect sits at the end of the arm
      const hx = x + fwd * (4 + Math.max(0, reach)) + (flip ? -1 : 0), hy = y - lift - B(9) - 1;
      handFx(hx, hy);
      if (armsUp) overhead(x + fwd * 4, y - lift - B(kind === 'pickup' ? 20 : 17) - 3);
    } else {
      const back = s.face === 'up';
      add(-4, Y(0) + tuck + (legA > 0 ? 1 : 0), 3, Y(4), PAL.pants);
      add(1, Y(0) + tuck + (legA < 0 ? 1 : 0), 3, Y(4), PAL.pants);
      add(-4, Y(0) + tuck + (legA > 0 ? 1 : 0), 3, 2, PAL.boot, false);
      add(1, Y(0) + tuck + (legA < 0 ? 1 : 0), 3, 2, PAL.boot, false);
      add(-5 - widen, B(4), 10 + widen * 2, Y(7), back ? PAL.cloakD : PAL.cloak);
      if (!back) add(-1, B(5), 2, Y(5), PAL.cloakL, false);                 // front opening
      else add(-4, B(5), 8, Y(5), PAL.cloak, false);                        // cape
      add(-5 - widen, B(6), 10 + widen * 2, 1, PAL.gold, false);
      if (armsUp) {
        const h = kind === 'pickup' ? 9 : 6;
        add(-7 - widen, B(11), 2, Y(h), PAL.cloakL); add(5 + widen, B(11), 2, Y(h), PAL.cloakL);
      } else if (armsWide) {
        add(-11 - widen, B(9), 6, 2, PAL.cloakL); add(5 + widen, B(9), 6, 2, PAL.cloakL);
        add(-13 - widen, B(9), 2, 2, PAL.skin, false); add(11 + widen, B(9), 2, 2, PAL.skin, false);
      } else if (reach > 0 && !back) {
        // reaching toward the camera: the casting arm crosses in front of the body, palm out
        add(-7 - widen, B(6), 2, Y(4), PAL.cloakL);
        add(1, B(7), 4, 2, PAL.cloakL); add(-1, B(8), 3, 3, PAL.skin, false);
      } else {
        const armUp = s.airborne ? 2 : 0;
        add(-7 - widen, B(6) + armUp + (legA < 0 ? 1 : 0), 2, Y(4), PAL.cloakL);
        add(5 + widen + (reach > 0 ? 1 : 0), B(6) + armUp + (legA > 0 ? 1 : 0) + (reach > 0 ? 3 : 0), 2, Y(4), PAL.cloakL);
      }
      add(-4, B(11), 8, Y(8), PAL.hair);
      if (!back) {
        add(-3, B(11), 6, Y(5), PAL.skin, false);
        const eye = kind === 'hurt' ? PAL.white : PAL.ink;
        add(-2, B(13), 1, 1, eye, false); add(1, B(13), 1, 1, eye, false);
        add(-3, B(15), 6, 1, PAL.hair, false);                               // fringe
      } else add(-3, B(16), 6, 2, PAL.hairL, false);
      add(-4, B(17), 8, 2, PAL.hairL, false);
      if (reach > 0) handFx(back ? x + 6 : x, y - lift - B(9) - (back ? 2 : 0), back);
      if (armsUp) overhead(x, y - lift - B(kind === 'pickup' ? 20 : 17) - 3);
    }
  }

  // the casting hand: what each spell family does at the palm
  function handFx(hx, hy, hidden = false) {
    if (!kind || hidden && kind !== 'beam') return;
    if (kind === 'bolt' || kind === 'volley') {
      if (u < 0.3) dot(hx, hy, 1, glowC);                                    // gathering
      else if (u < 0.55) dot(hx + (opts.pose.dirX > 0 ? 1 : opts.pose.dirX < 0 ? -1 : 0), hy, kind === 'bolt' ? 3 : 2, glowC);   // release burst
    } else if (kind === 'beam') {
      dot(hx, hy, 2 + (Math.floor(u * 30) % 2), glowC);
    } else if (kind === 'slash') {
      sword(hx, hy);
    } else if (kind === 'ward') {
      // a glass pane held in front: white edge, pale body, ink outline
      const px = s.face === 'side' ? hx + fwd * 2 : hx - 6, py = s.face === 'side' ? hy - 6 : hy - 2;
      const w = s.face === 'side' ? 2 : 13, h = s.face === 'side' ? 13 : 3;
      fx.push([px - 1, py - 1, w + 2, h + 2, PAL.ink, true], [px, py, w, h, '#cfe8ff'], [px, py, w, 1, PAL.white]);
    }
  }
  // over the head: an orb for raised spells, the big hand holding the item for a pickup
  function overhead(ox, oy) {
    if (kind === 'raise') {
      const r = u < 0.6 ? 1 + Math.round(u / 0.6 * 3) : 4;
      if (u < 0.8) dot(ox, oy - r, r, glowC);
    } else if (kind === 'pickup' && pose.item) {
      // a big hand (twice the hero's own) holding the item up, with a sparkle that turns
      const it = pose.item;
      const iy = oy - 10;
      fx.push([ox - 5, iy - 1, 11, 10, PAL.ink, true]);
      if (it.icon === 'blade') {
        fx.push([ox - 1, iy, 3, 6, PAL.steel], [ox, iy, 1, 6, PAL.white], [ox - 3, iy + 6, 7, 1, it.color], [ox - 1, iy + 7, 3, 1, PAL.boot]);
      } else {
        fx.push([ox - 3, iy + 1, 7, 7, it.color], [ox - 2, iy + 2, 2, 2, PAL.white], [ox - 3, iy + 7, 7, 1, PAL.ink]);
      }
      fx.push([ox - 5, iy + 8, 11, 5, PAL.ink, true], [ox - 4, iy + 8, 9, 4, PAL.skin], [ox - 4, iy + 8, 1, 2, PAL.white],
        [ox - 2, iy + 8, 1, 1, '#c98f6b'], [ox, iy + 8, 1, 1, '#c98f6b'], [ox + 2, iy + 8, 1, 1, '#c98f6b']);
      const a = u * Math.PI * 4;
      for (let i = 0; i < 4; i++) {
        const sx = ox + Math.round(Math.cos(a + i * Math.PI / 2) * 9), sy = iy + 4 + Math.round(Math.sin(a + i * Math.PI / 2) * 6);
        fx.push([sx - 1, sy, 3, 1, it.color], [sx, sy - 1, 1, 3, it.color], [sx, sy, 1, 1, PAL.white]);
      }
    }
  }
  // the sword swing: the blade sweeps through an arc, with a smear behind it for the first frames
  function sword(cx, cy) {
    const dx = pose.dirX || fwd, dy = pose.dirY || 0;
    const base = Math.atan2(dy, dx);
    const a0 = base - 1.5, a1 = base + 1.3;
    const e = 1 - Math.pow(1 - Math.min(1, u * 2.2), 3);
    const a = a0 + (a1 - a0) * e;
    const len = 13;
    if (u < 0.45) {
      for (let i = 0; i <= 16; i++) {
        const aa = a0 + (a - a0) * (i / 16);
        for (let r = len - 5; r <= len + 1; r++) {
          fx.push([cx + Math.cos(aa) * r, cy + Math.sin(aa) * r * 0.75, 1, 1, r > len - 1 ? PAL.white : '#cfe0ff']);
        }
      }
    }
    for (let r = 2; r <= len; r++) {
      fx.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.75, r < 4 ? 2 : 1, r < 4 ? 2 : 1, r < 4 ? PAL.gold : r === len ? PAL.white : PAL.steel]);
    }
  }
  // nova: a ring of pixels bursting out at the feet
  if (kind === 'nova' && u > 0.35) {
    const rr = 4 + (u - 0.35) / 0.65 * 18;
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2;
      fx.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.5, i % 2 ? 1 : 2, 1, i % 3 ? glowC : PAL.white]);
    }
  }

  const px = (xo, w) => flip ? x - xo - w : x + xo;
  const top = (yo, h) => y - lift - yo - h;
  if (!ghost) for (const p of parts) if (p.outline) rect(px(p.xo, p.w) - 1, top(p.yo, p.h) - 1, p.w + 2, p.h + 2, PAL.ink);
  for (const p of parts) rect(px(p.xo, p.w), top(p.yo, p.h), p.w, p.h, col(p.c));
  if (!ghost) for (const f of fx) rect(f[0], f[1], f[2], f[3], f[4]);
}
