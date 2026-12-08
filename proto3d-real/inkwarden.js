// The Hollow Warden as Dan drew it (ink on paper), brought into the 3D world as-is.
// The photo of the drawing is cleaned into ink lines + flat fills once at load, then the drawing itself is bent
// like a puppet (Live2D-style mesh warp): arms swing from the shoulders, the head lifts to roar, the body squats
// and breathes. Nothing is redrawn, so his linework stays exactly his. The 3D rig keeps running hidden underneath
// for hit boxes and effects; this only replaces what you see.
import * as THREE from 'three';

// crop of the 1512 x 2016 photo around the figure, and the landmarks used to bend it (photo pixels)
const SRC = { x: 240, y: 200, w: 1050, h: 1660 };
const SKETCH = { shoulderL: [445, 640], shoulderR: [1055, 630], armInL: 528, armInR: 990, neck: [735, 560], hip: 1000,
  mask: [722, 395, 125, 145], eyes: [[658, 414], [800, 410]], eyeR: 26,
  gaps: [[545, 870], [1010, 880]] };   // the two oval openings between the arms and the body (fully enclosed by lines)
const HEIGHT = 4.7;                                  // world units, horn tip to toe
const WIDTH = HEIGHT * SRC.w / SRC.h;
// photo pixels -> world units on the plane (feet at y = 0, centered on x = 0)
const wx = px => ((px - SRC.x) / SRC.w - 0.5) * WIDTH;
const wy = py => (1 - (py - SRC.y) / SRC.h) * HEIGHT;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// photo -> clean ink texture: lines stay black, the inside of the figure gets flat graphic-novel fills
function cleanDrawing(img) {
  // full photo resolution: every hatch and contour line kept (what matters most is Dan's linework, not the poses)
  const H = SRC.h;
  const W = SRC.w;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, SRC.x, SRC.y, SRC.w, SRC.h, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H);
  const d = px.data;
  const N = W * H;
  const L = new Float32Array(N);
  for (let i = 0; i < N; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];

  // the paper is not evenly lit (phone photo): brightest value per block, widened so solid-ink blocks borrow a neighbour's paper
  const B = 24;
  const bw = Math.ceil(W / B);
  const bh = Math.ceil(H / B);
  const blockMax = new Float32Array(bw * bh);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y / B | 0) * bw + (x / B | 0);
    if (L[y * W + x] > blockMax[k]) blockMax[k] = L[y * W + x];
  }
  const pass = (src, fn) => {
    const out = new Float32Array(bw * bh);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      const vals = [];
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const x = bx + ox;
        const y = by + oy;
        if (x >= 0 && y >= 0 && x < bw && y < bh) vals.push(src[y * bw + x]);
      }
      out[by * bw + bx] = fn(vals);
    }
    return out;
  };
  const maxOf = v => Math.max(...v);
  const meanOf = v => v.reduce((a, b) => a + b, 0) / v.length;
  // widen (so solid-ink blocks borrow paper from a neighbour), then smooth so the estimate has no block steps
  const paperB = pass(pass(pass(pass(blockMax, maxOf), maxOf), meanOf), meanOf);
  const paperAt = (x, y) => {
    const fx = Math.min(bw - 1.001, Math.max(0, x / B - 0.5));
    const fy = Math.min(bh - 1.001, Math.max(0, y / B - 0.5));
    const x0 = fx | 0;
    const y0 = fy | 0;
    const tx = fx - x0;
    const ty = fy - y0;
    const p = (xx, yy) => paperB[Math.min(bh - 1, yy) * bw + Math.min(bw - 1, xx)];
    return (p(x0, y0) * (1 - tx) + p(x0 + 1, y0) * tx) * (1 - ty) + (p(x0, y0 + 1) * (1 - tx) + p(x0 + 1, y0 + 1) * tx) * ty;
  };
  const ink = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    // pen ink sits far below the paper; paper grain and the photo's shading only dip a little, so they drop out
    ink[i] = smooth(0.3, 0.5, 1 - L[i] / Math.max(1, paperAt(x, y)));
  }

  // the figure's silhouette: thicken the lines to close small gaps, flood the paper in from the border,
  // whatever the flood can't reach is inside him; then thin it back so the fill doesn't spill past the outline
  const R = 3;
  const minMax = (src, isMax) => {
    const tmp = new Uint8Array(N);
    const out = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = isMax ? 0 : 1;
      for (let o = -R; o <= R; o++) {
        const xx = Math.min(W - 1, Math.max(0, x + o));
        v = isMax ? Math.max(v, src[y * W + xx]) : Math.min(v, src[y * W + xx]);
      }
      tmp[y * W + x] = v;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = isMax ? 0 : 1;
      for (let o = -R; o <= R; o++) {
        const yy = Math.min(H - 1, Math.max(0, y + o));
        v = isMax ? Math.max(v, tmp[yy * W + x]) : Math.min(v, tmp[yy * W + x]);
      }
      out[y * W + x] = v;
    }
    return out;
  };
  const line = new Uint8Array(N);
  for (let i = 0; i < N; i++) line[i] = ink[i] > 0.35 ? 1 : 0;
  const wall = minMax(line, true);
  const outside = new Uint8Array(N);
  const stack = [];
  const push = (x, y) => {
    const i = y * W + x;
    if (!outside[i] && !wall[i]) { outside[i] = 1; stack.push(i); }
  };
  for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
  for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
  const flood = () => {
    while (stack.length) {
      const i = stack.pop();
      const x = i % W;
      const y = (i / W) | 0;
      if (x > 0) push(x - 1, y);
      if (x < W - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < H - 1) push(x, y + 1);
    }
  };
  flood();
  // the two arm gaps are see-through too, but fully enclosed by lines, so no flood from the border reaches them.
  // Near each marked spot, find the enclosed pockets of paper and clear the one that is gap-sized (never a big
  // body region like the torso, which is also enclosed paper).
  const label = new Int32Array(N);
  const pocket = (sx, sy) => {   // size and pixels of the enclosed region containing (sx, sy)
    const id = sy * W + sx;
    const px = [id];
    label[id] = 1;
    for (let k = 0; k < px.length && px.length < 40000; k++) {
      const i = px[k];
      const x = i % W;
      const y = (i / W) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (j >= 0 && !label[j] && !wall[j] && !outside[j]) {
          label[j] = 1;
          px.push(j);
        }
      }
    }
    return px;
  };
  for (const [gx, gy] of SKETCH.gaps) {
    const cx = Math.round((gx - SRC.x) * W / SRC.w);
    const cy = Math.round((gy - SRC.y) * H / SRC.h);
    let best = null;
    for (let oy = -70; oy <= 70; oy += 6) for (let ox = -60; ox <= 60; ox += 6) {
      const x = cx + ox;
      const y = cy + oy;
      const i = y * W + x;
      if (x <= 0 || y <= 0 || x >= W || y >= H || wall[i] || outside[i] || label[i]) continue;
      const px = pocket(x, y);
      // an arm gap: a few thousand pixels; the torso or a thigh is tens of thousands
      if (px.length >= 1500 && px.length < 30000 && (!best || Math.hypot(ox, oy) < best.d)) best = { px, d: Math.hypot(ox, oy) };
    }
    label.fill(0);
    if (best) for (const i of best.px) outside[i] = 1;
  }
  const inside0 = new Uint8Array(N);
  for (let i = 0; i < N; i++) inside0[i] = outside[i] ? 0 : 1;
  const inside = minMax(inside0, false);

  // flat fills: ash-grey stone-flesh darkening toward the feet, a bone-white mask
  const s = H / SRC.h;
  const mx = (SKETCH.mask[0] - SRC.x) * s;
  const my = (SKETCH.mask[1] - SRC.y) * s;
  const mrx = SKETCH.mask[2] * s;
  const mry = SKETCH.mask[3] * s;
  // light fills so the black contours and hatching keep the paper's contrast
  const SKIN_TOP = [156, 150, 141];
  const SKIN_LOW = [138, 132, 125];
  const BONE = [224, 216, 198];
  const INK = [12, 10, 14];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const a = ink[i];
    let fill = null;
    if (inside[i] || (inside0[i] && a > 0.2)) {
      const inMask = ((x - mx) / mrx) ** 2 + ((y - my) / mry) ** 2 < 1;
      if (inMask) fill = BONE;
      else {
        const t = smooth(0.25, 0.95, y / H);
        fill = SKIN_TOP.map((v, k) => v + (SKIN_LOW[k] - v) * t);
      }
    }
    const o = i * 4;
    if (fill) {
      for (let k = 0; k < 3; k++) d[o + k] = fill[k] + (INK[k] - fill[k]) * a;
      d[o + 3] = 255;
    } else {
      for (let k = 0; k < 3; k++) d[o + k] = INK[k];
      d[o + 3] = a > 0.5 ? 255 : 0;   // stray pencil-free ink outside the figure (none expected) stays crisp
    }
  }
  g.putImageData(px, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  return tex;
}

export function createInkWarden({ scene, boss, camera, radialTexture }) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  group.visible = false;
  boss.root.add(group);

  const U = {
    uTime: { value: 0 }, uR: { value: 0 }, uL: { value: 0 }, uOut: { value: 0 }, uCrouch: { value: 0 }, uKneel: { value: 0 },
    uJaw: { value: 0 }, uLean: { value: 0 }, uWalk: { value: 0 }, uWalking: { value: 0 }, uPulse: { value: 0 },
    uSL: { value: new THREE.Vector2(wx(SKETCH.shoulderL[0]), wy(SKETCH.shoulderL[1])) },
    uSR: { value: new THREE.Vector2(wx(SKETCH.shoulderR[0]), wy(SKETCH.shoulderR[1])) },
    uArmIn: { value: new THREE.Vector2(wx(SKETCH.armInL), wx(SKETCH.armInR)) },
    uNeck: { value: new THREE.Vector2(wx(SKETCH.neck[0]), wy(SKETCH.neck[1])) },
    uHip: { value: wy(SKETCH.hip) },
    uEye0: { value: new THREE.Vector2((SKETCH.eyes[0][0] - SRC.x) / SRC.w, 1 - (SKETCH.eyes[0][1] - SRC.y) / SRC.h) },
    uEye1: { value: new THREE.Vector2((SKETCH.eyes[1][0] - SRC.x) / SRC.w, 1 - (SKETCH.eyes[1][1] - SRC.y) / SRC.h) },
    uEyeR: { value: SKETCH.eyeR / SRC.h },
    uAspect: { value: SRC.w / SRC.h },
    uEyeColor: { value: new THREE.Color(1.6, 1.6, 1.5) },
    uFlash: { value: 0 },
    uTint: { value: new THREE.Color(0.62, 0.65, 0.78) },
  };

  // no fog: the scene's night haze greys out the ink, and the contrast of the lines is the point
  const mat = new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, fog: false });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `
      uniform float uTime, uR, uL, uOut, uCrouch, uKneel, uJaw, uLean, uWalk, uWalking, uPulse, uHip;
      uniform vec2 uSL, uSR, uArmIn, uNeck;
      vec2 turn(vec2 p, vec2 c, float a) { p -= c; float s = sin(a), k = cos(a); return c + vec2(k * p.x - s * p.y, s * p.x + k * p.y); }
    ` + sh.vertexShader.replace('#include <begin_vertex>', `
      vec2 p = position.xy;
      vec2 q = p;
      // kept gentle on purpose: big bends stretch the ink, and the linework is the point (Dan 12/08)
      // arms: everything outboard of the torso and below the shoulder swings around the shoulder; the lower
      // down the arm, the more it turns, so the arm bends softly instead of tearing at a seam
      float wL = smoothstep(uArmIn.x + 0.12, uArmIn.x - 0.12, q.x) * smoothstep(uSL.y + 0.35, uSL.y - 0.25, q.y);
      float wR = smoothstep(uArmIn.y - 0.12, uArmIn.y + 0.12, q.x) * smoothstep(uSR.y + 0.35, uSR.y - 0.25, q.y);
      float swing = uWalking * sin(uWalk) * 0.09;
      float raiseL = max(-0.1, (clamp(-uR, 0.0, 3.2) - 0.3) * 0.14) + uOut * 0.15 + swing;
      float raiseR = max(-0.1, (clamp(-uL, 0.0, 3.2) - 0.3) * 0.14) + uOut * 0.15 - swing;
      float fL = clamp((uSL.y - q.y) / 1.9, 0.0, 1.0);
      float fR = clamp((uSR.y - q.y) / 1.9, 0.0, 1.0);
      p = mix(p, turn(p, uSL, -raiseL * mix(0.45, 1.0, fL)), wL);
      p = mix(p, turn(p, uSR, raiseR * mix(0.45, 1.0, fR)), wR);
      // head: lifts and swells when it roars, sways a little while idle
      float wH = smoothstep(uNeck.y - 0.1, uNeck.y + 0.3, q.y) * (1.0 - max(wL, wR));
      vec2 hp = turn(p, uNeck, sin(uTime * 0.7) * 0.025 + uWalking * sin(uWalk) * 0.04);
      hp = uNeck + (hp - uNeck) * (1.0 + uJaw * 0.03) + vec2(0.0, uJaw * 0.06);
      p = mix(p, hp, wH);
      // legs: alternate steps while walking (the lower, the more it lifts)
      float wLeg = smoothstep(uHip, uHip * 0.4, q.y);
      float lift = uWalking * wLeg * 0.14 * (q.x < 0.0 ? max(0.0, sin(uWalk)) : max(0.0, -sin(uWalk)));
      p.y += lift;
      // breathing in the chest, a jolt when hit
      float wT = smoothstep(uHip - 0.2, uHip + 0.3, q.y) * (1.0 - wH);
      p.x *= 1.0 + wT * (sin(uTime * 1.4) * 0.012 + uPulse * 0.03);
      // squat / kneel / lean: squash toward the ground, spread a little
      float sy = 1.0 - 0.05 * uCrouch - 0.06 * uKneel - 0.02 * uLean + sin(uTime * 1.4) * 0.006;
      p.y *= sy;
      p.x *= 1.0 + 0.02 * uCrouch + 0.03 * uKneel;
      vec3 transformed = vec3(p, position.z);
    `);
    sh.fragmentShader = `
      uniform vec2 uEye0, uEye1;
      uniform float uEyeR, uAspect, uFlash;
      uniform vec3 uEyeColor, uTint;
    ` + sh.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 ea = (vUv - uEye0) * vec2(uAspect, 1.0);
      vec2 eb = (vUv - uEye1) * vec2(uAspect, 1.0);
      float eye = max(1.0 - smoothstep(uEyeR * 0.4, uEyeR, length(ea)), 1.0 - smoothstep(uEyeR * 0.4, uEyeR, length(eb)));
      eye *= smoothstep(0.25, 0.55, dot(diffuseColor.rgb, vec3(0.333)));   // only the hollow, never the ink around it
      // seen from far away, thin lines blur to grey; push anything darker than the fills back to ink black
      float lum = dot(diffuseColor.rgb, vec3(0.333));
      diffuseColor.rgb = mix(vec3(0.03, 0.025, 0.035), diffuseColor.rgb, smoothstep(0.1, 0.21, lum));   // (fills sit at 0.24+ in linear)
      diffuseColor.rgb *= uTint;
      diffuseColor.rgb = mix(diffuseColor.rgb, uEyeColor, eye);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uFlash);
    `);
  };

  const geo = new THREE.PlaneGeometry(WIDTH, HEIGHT, 26, 40);
  geo.translate(0, HEIGHT / 2, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;   // until the drawing has loaded and been cleaned
  group.add(mesh);

  // a soft contact shadow, since a flat drawing casts no real one
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshBasicMaterial({
    map: radialTexture, transparent: true, depthWrite: false, opacity: 0.85,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.25, 0.7, 1);
  shadow.visible = false;
  scene.add(shadow);

  const img = new Image();
  img.onload = () => {
    mat.map = cleanDrawing(img);
    mat.needsUpdate = true;
    mesh.visible = true;
  };
  img.src = 'art/warden-sketch.jpg';

  const tmp = new THREE.Vector3();
  return {
    group,
    get image() { return mat.map && mat.map.image; },
    get visible() { return group.visible; },
    set visible(v) {
      group.visible = v;
      shadow.visible = v;
    },
    update(now, walking, pose) {
      if (!group.visible) return;
      const g = boss.root.position;
      U.uTime.value = now;
      U.uR.value = pose.rArm;
      U.uL.value = pose.lArm;
      U.uOut.value = pose.armsOut;
      U.uCrouch.value = pose.crouch;
      U.uKneel.value = pose.kneel;
      U.uJaw.value = pose.jaw;
      U.uLean.value = pose.lean;
      U.uWalk.value = now * 4.2;
      U.uWalking.value = walking ? 1 : 0;
      U.uPulse.value = boss.pulse;
      U.uFlash.value = Math.min(1, boss.pulse) * 0.45;
      const dead = boss.state === 'dead' || boss.state === 'dying';
      if (dead) U.uEyeColor.value.setRGB(0.25, 0.24, 0.22);
      else if (boss.phase === 2) U.uEyeColor.value.setRGB(3.6, 0.6, 0.3);
      else if (boss.state === 'sleep') U.uEyeColor.value.setRGB(0.9, 0.9, 0.85);
      else U.uEyeColor.value.setRGB(1.6, 1.6, 1.5);
      // always face the camera; lean back a little toward it so the steep ARPG view doesn't squash the drawing
      camera.getWorldPosition(tmp);
      const yaw = Math.atan2(tmp.x - g.x, tmp.z - g.z);
      const elev = Math.atan2(tmp.y - 2, Math.hypot(tmp.x - g.x, tmp.z - g.z));
      group.rotation.set(elev * 0.55, yaw - boss.root.rotation.y, 0);
      shadow.position.set(g.x, 0.03, g.z);
      shadow.material.opacity = 0.85 / (1 + g.y * 0.5);
    },
  };
}
