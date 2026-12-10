// The 2D pixel hero (Claude's build, 12/10), shared by the 2D feel test (proto2d/) and the 3D world (?look=pixel).
// Drawn from whole-pixel rectangles every frame, so poses never blur: squash and stretch remove or add pixel rows
// instead of scaling, and the run cycle is driven by distance walked, so the feet never slide.
// No three.js in here: it only needs a 2D canvas context.

export const PAL = {
  ink: '#16111f', skin: '#f0c49a', hair: '#3b2850', hairL: '#5a3f78',
  cloak: '#2f4486', cloakL: '#4b6cc4', cloakD: '#1f2b5a', gold: '#e8c15a', pants: '#3a3049', boot: '#231a2c',
  white: '#fff7e6', glow: '#bfe4ff',
};

// s: { face: 'down' | 'up' | 'side', flip, stride (px walked), squash (rows, + squashed), crouch 0..1, z (px up),
//      airborne, roll: { t, dur } | null }
// opts: { moving, breath, flash, ghost (a flat colour for afterimages), cast }
export function drawPixelHero(ctx, x, y, s, opts = {}) {
  const rect = (rx, ry, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(rx), Math.round(ry), w, h); };
  const ghost = opts.ghost;
  x = Math.round(x); y = Math.round(y);
  const sq = Math.max(-3, Math.min(5, Math.round(s.squash + s.crouch * 5)));
  const k = (20 - sq) / 20;                         // vertical scale for part offsets, then rounded
  const widen = sq > 1 ? 1 : 0;
  const lift = Math.round(s.z || 0);
  const flip = s.flip;
  const col = c => ghost || (opts.flash ? PAL.white : c);
  const parts = [];
  const add = (xo, yo, w, h, c, outline = true) => parts.push({ xo, yo, w, h, c, outline });

  if (s.roll) {
    // a tucked ball spinning through 4 frames, the head orbiting its edge
    const f = Math.floor(s.roll.t / s.roll.dur * 8) % 4;
    add(-5, 1, 10, 9, PAL.cloak); add(-4, 2, 8, 7, PAL.cloakL, false); add(-4, 1, 8, 1, PAL.cloakD, false);
    const hp = [[-2, 7], [2, 4], [-2, 1], [-6, 4]][f];
    add(hp[0], hp[1], 4, 4, PAL.hair); add(hp[0] + 1, hp[1] + 1, 2, 2, PAL.skin, false);
    add(-5 + ((f + 2) % 4 < 2 ? 0 : 8), 3 + (f % 2) * 3, 2, 2, PAL.gold, false);
  } else {
    const run = s.stride / 11 * Math.PI;           // one leg cycle every two steps (22 px)
    const moving = opts.moving;
    const legA = moving && !s.airborne ? Math.round(Math.sin(run) * 1.6) : 0;
    const bob = moving && !s.airborne ? (Math.abs(Math.sin(run)) > 0.7 ? 1 : 0) : (opts.breath ? 1 : 0);
    const tuck = s.airborne ? 1 : 0;
    const armUp = s.airborne ? 2 : opts.cast ? 5 : 0;
    const Y = v => Math.round(v * k);
    if (s.face === 'side') {
      add(-2 + legA, Y(0) + tuck + (legA > 0 && moving ? 1 : 0), 3, Y(4), PAL.pants);
      add(-1 - legA, Y(0) + tuck + (legA < 0 && moving ? 1 : 0), 3, Y(4), PAL.pants);
      add(-2 + legA, Y(0) + tuck, 4, 2, PAL.boot, false); add(-1 - legA, Y(0) + tuck, 4, 2, PAL.boot, false);
      add(-4, Y(4) - bob, 8 + widen, Y(7), PAL.cloak);
      add(-4, Y(4) - bob, 3, Y(7), PAL.cloakD, false);                         // cloak back fold
      add(-4, Y(6) - bob, 8 + widen, 1, PAL.gold, false);                      // belt
      add((opts.cast ? 2 : 0) - legA, Y(6) - bob + armUp, 2, Y(4), PAL.cloakL); // arm swings opposite the leg
      if (opts.cast) add(3, Y(10) - bob + armUp, 2, 2, PAL.glow, false);
      add(-4, Y(11) - bob, 8, Y(8), PAL.hair);                                 // head
      add(0, Y(12) - bob, 4, Y(5), PAL.skin, false);
      add(2, Y(14) - bob, 1, 1, PAL.ink, false);                               // eye
      add(-4, Y(16) - bob, 7, 2, PAL.hairL, false);
      add(-5, Y(12) - bob, 2, Y(5), PAL.hair);                                 // hair tail
    } else {
      const back = s.face === 'up';
      add(-4, Y(0) + tuck + (legA > 0 ? 1 : 0), 3, Y(4), PAL.pants);
      add(1, Y(0) + tuck + (legA < 0 ? 1 : 0), 3, Y(4), PAL.pants);
      add(-4, Y(0) + tuck + (legA > 0 ? 1 : 0), 3, 2, PAL.boot, false);
      add(1, Y(0) + tuck + (legA < 0 ? 1 : 0), 3, 2, PAL.boot, false);
      add(-5 - widen, Y(4) - bob, 10 + widen * 2, Y(7), back ? PAL.cloakD : PAL.cloak);
      if (!back) add(-1, Y(5) - bob, 2, Y(5), PAL.cloakL, false);              // front opening
      else add(-4, Y(5) - bob, 8, Y(5), PAL.cloak, false);                     // cape
      add(-5 - widen, Y(6) - bob, 10 + widen * 2, 1, PAL.gold, false);
      add(-7 - widen, Y(6) - bob + armUp + (legA < 0 ? 1 : 0), 2, Y(4), PAL.cloakL);
      add(5 + widen, Y(6) - bob + armUp + (legA > 0 ? 1 : 0), 2, Y(4), PAL.cloakL);
      if (opts.cast) { add(-7 - widen, Y(10) - bob + armUp, 2, 2, PAL.glow, false); add(5 + widen, Y(10) - bob + armUp, 2, 2, PAL.glow, false); }
      add(-4, Y(11) - bob, 8, Y(8), PAL.hair);
      if (!back) {
        add(-3, Y(11) - bob, 6, Y(5), PAL.skin, false);
        add(-2, Y(13) - bob, 1, 1, PAL.ink, false); add(1, Y(13) - bob, 1, 1, PAL.ink, false);
        add(-3, Y(15) - bob, 6, 1, PAL.hair, false);                           // fringe
      } else add(-3, Y(16) - bob, 6, 2, PAL.hairL, false);
      add(-4, Y(17) - bob, 8, 2, PAL.hairL, false);
    }
  }
  const px = (xo, w) => flip ? x - xo - w : x + xo;
  const top = (yo, h) => y - lift - yo - h;
  if (!ghost) for (const p of parts) if (p.outline) rect(px(p.xo, p.w) - 1, top(p.yo, p.h) - 1, p.w + 2, p.h + 2, PAL.ink);
  for (const p of parts) rect(px(p.xo, p.w), top(p.yo, p.h), p.w, p.h, col(p.c));
}
