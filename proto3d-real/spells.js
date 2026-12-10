// Class spell effects: Elementalist, Fortune and Mirror. A graphics test for future spells, playable in the quest map.
// main.js hands in the scene, the camera and a few game hooks (hit, stun, knock back, enemies near a point).
// Everything here is GPU-cheap: two particle pools, camera-facing ribbons for lightning and beams,
// a few shared meshes, and three reusable lights (a fixed light count avoids shader-recompile stutter).
import * as THREE from 'three';
import { createStormVariants } from './stormfx.js';

export const CLASSES = {
  vanguard: { name: 'Vanguard', blurb: 'Sword and starlight: Slash, Starbolt, Dash, Nova.' },
  elementalist: {
    name: 'Elementalist',
    blurb: 'Fuses two elements into one spell; each mix has its own effect.',
    skills: {
      q: { name: 'Stormbrand', mix: 'Fire + Lightning', cooldown: 3, lock: 0.45, kick: 1, aim: { shape: 'line', range: 14, width: 0.6 } },
      w: { name: 'Glacial Arc', mix: 'Lightning + Ice', cooldown: 4, lock: 0.4, kick: 0.8, aim: { shape: 'line', range: 12, width: 0.7 } },
      r: { name: 'Eclipse', mix: 'Light + Shadow', cooldown: 6, lock: 0.5, kick: 1.2, aim: { shape: 'line', range: 13, width: 0.6 } },
      t: { name: 'Steamburst', mix: 'Fire + Ice', cooldown: 3.5, lock: 0.45, kick: 1, aim: { shape: 'line', range: 13, width: 0.6 } },
      g: { name: 'Solar Lance', mix: 'Fire + Light', cooldown: 7, lock: 0.6, kick: 0.6, aim: { shape: 'ground', range: 12, radius: 2 } },
    },
  },
  fortune: {
    name: 'Fortune',
    blurb: 'Gold and luck. Hits build Luck; the Orrery spends it, and more Luck means better outcomes.',
    skills: {
      q: { name: 'Gilded Volley', mix: 'builds Luck', cooldown: 1.2, lock: 0.4, kick: 0.7, aim: { shape: 'cone', range: 11, half: 0.22 } },
      w: { name: 'Midas Ray', mix: 'gilds the target', cooldown: 5, lock: 0.95, kick: 1.4, aim: { shape: 'line', range: 14, width: 0.7 } },
      r: { name: 'Orrery', mix: 'spends all Luck', cooldown: 8, lock: 0.5, kick: 0.6, aim: { shape: 'ground', range: 12, radius: 3.2 } },
    },
  },
  mirror: {
    name: 'Mirror',
    blurb: 'Glass and reflection. The Ward throws enemy spells back; a reflected spell powers up the Prism.',
    skills: {
      q: { name: 'Mirror Ward', mix: 'reflects spells', cooldown: 4, lock: 0.3, kick: 0.5, aim: { shape: 'cone', range: 5, half: 1.3 } },
      w: { name: 'Glass Step', mix: 'blink + decoy', cooldown: 3.5, lock: 0.2, kick: 0.3, aim: { shape: 'ground', range: 7, radius: 0.6 } },
      r: { name: 'Prism Lance', mix: 'splits on hit', cooldown: 6, lock: 0.55, kick: 1.3, aim: { shape: 'line', range: 15, width: 0.5 } },
    },
  },
};

// colors are HDR (above 1 glows through the bloom pass); kept a little muted so nothing looks like candy
const C = {
  fire: [3.4, 1.35, 0.32], fireHot: [4.4, 2.5, 0.95], ember: [1.0, 0.14, 0.02],
  bolt: [1.25, 1.8, 4.0], ice: [0.85, 1.8, 2.7], frost: [1.5, 2.1, 2.5],
  light: [3.3, 2.85, 2.0], shadowRim: [0.7, 0.2, 1.45], dusk: [0.38, 0.1, 0.75],
  gold: [3.0, 1.85, 0.5], goldDeep: [1.3, 0.6, 0.08], goldWhite: [4.0, 3.2, 1.6], silver: [1.8, 2.1, 2.5],
  violet: [1.5, 0.75, 3.6],
};

const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const easeBack = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
function rsphere(r = 1) {
  const u = Math.random() * 2 - 1;
  const a = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return V(Math.cos(a) * s * r, u * r, Math.sin(a) * s * r);
}
const groundOf = p => V(p.x, 0, p.z);

export function createSpells(ctx) {
  const { scene, camera, renderer } = ctx;
  let T = 0;   // spell time: stands still during hit-stop because main passes dt = 0
  const fx = [];
  const timers = [];
  const after = (s, fn) => timers.push({ at: T + s, fn });
  const addFx = update => fx.push({ t0: T, update });

  // ---------- textures (drawn in code, nothing to download) ----------
  function canvasTex(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return new THREE.CanvasTexture(c);
  }
  function radial(g, x, y, r, stops) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, col] of stops) gr.addColorStop(at, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  }
  const glowTex = canvasTex(64, (g, s) => radial(g, s / 2, s / 2, s / 2, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']]));
  const smokeTex = canvasTex(128, (g, s) => {
    // a lumpy puff: overlapping soft blobs, so rotated copies never look like the same circle
    for (let i = 0; i < 16; i++) {
      const x = s / 2 + rand(-1, 1) * s * 0.17;
      const y = s / 2 + rand(-1, 1) * s * 0.17;
      const r = s * rand(0.12, 0.3);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.32)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  });
  const ringTex = canvasTex(128, (g, s) => radial(g, s / 2, s / 2, s / 2,
    [[0, 'rgba(255,255,255,0)'], [0.62, 'rgba(255,255,255,0.05)'], [0.86, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]));
  const scorchTex = canvasTex(128, (g, s) => {
    radial(g, s / 2, s / 2, s / 2, [[0, 'rgba(8,6,5,0.9)'], [0.45, 'rgba(10,8,6,0.65)'], [1, 'rgba(10,8,6,0)']]);
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = rand(0.2, 0.38) * s;
      const x = s / 2 + Math.cos(a) * d;
      const y = s / 2 + Math.sin(a) * d;
      const gr = g.createRadialGradient(x, y, 0, x, y, s * rand(0.06, 0.12));
      gr.addColorStop(0, 'rgba(8,6,5,0.6)');
      gr.addColorStop(1, 'rgba(8,6,5,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    }
  });
  // a thin engraved circle: rings, tick marks, a hexagram and small arcs. Reads as craft, not as a cartoon sigil.
  const runeTex = canvasTex(256, (g, s) => {
    const c = s / 2;
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    const circle = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); };
    circle(s * 0.47, 2.5);
    circle(s * 0.43, 1);
    circle(s * 0.24, 1.5);
    g.lineWidth = 1;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r0 = i % 4 === 0 ? s * 0.4 : s * 0.415;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      g.lineTo(c + Math.cos(a) * s * 0.43, c + Math.sin(a) * s * 0.43);
      g.stroke();
    }
    g.lineWidth = 1.5;
    for (let t = 0; t < 2; t++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i / 3) * Math.PI * 2 + t * Math.PI / 3 - Math.PI / 2;
        const x = c + Math.cos(a) * s * 0.4;
        const y = c + Math.sin(a) * s * 0.4;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      g.beginPath();
      g.arc(c + Math.cos(a) * s * 0.32, c + Math.sin(a) * s * 0.32, s * 0.025, 0, Math.PI * 2);
      g.stroke();
    }
  });

  // ---------- particles: one additive pool (fire, sparks, light) and one blended pool (smoke, steam, shadow) ----------
  const scaleU = { value: 600 };
  const pointVert = `
    attribute vec4 rgba;
    attribute float size;
    attribute float rot;
    uniform float uScale;
    varying vec4 vC;
    varying float vRot;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = size * uScale / max(0.2, -mv.z);
      vC = rgba;
      vRot = rot;
    }`;
  const glowFrag = `
    varying vec4 vC;
    varying float vRot;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float d = dot(q, q);
      if (d > 1.0) discard;
      float soft = (1.0 - d) * (1.0 - d);
      float core = exp(-d * 10.0);
      // definition (Dan 12/09: "add some definition and layer a few more colors"): each spark is layered,
      // a white-hot centre, its own color, and a deeper, more saturated edge of the same hue
      float m = max(max(vC.r, vC.g), max(vC.b, 1e-4));
      vec3 deep = vC.rgb * (vC.rgb / m);
      vec3 hot = mix(vC.rgb, vec3(m), 0.55);
      gl_FragColor = vec4((deep * soft * 0.3 + vC.rgb * soft * soft * 0.12 + hot * core * 0.42) * vC.a, 1.0);
    }`;
  const smokeFrag = `
    uniform sampler2D map;
    varying vec4 vC;
    varying float vRot;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float c = cos(vRot);
      float s = sin(vRot);
      uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) + 0.5;
      gl_FragColor = vec4(vC.rgb, texture2D(map, uv).a * vC.a);
    }`;
  // ---------- the ink look (Dan 12/10: "ink versions of all of the spells", toggled like Stormbrand's) ----------
  // Hard edges, flat colour bands and black outlines, in normal blending so the black can cover. Every spell is built
  // from the same pieces (particles, ribbons, glowing meshes, sprites, beams, ground marks), so inking the pieces inks
  // every spell. Fading becomes shrinking: nothing turns see-through, it gets smaller and is gone.
  const isInk = () => look === 'ink';
  const hue = (c) => { const m = Math.max(c[0], c[1], c[2], 1e-4); return c.map(v => v / m); };
  const inkGlowFrag = `
    varying vec4 vC;
    varying float vRot;
    void main() {
      float r = length(gl_PointCoord * 2.0 - 1.0);
      float edge = clamp(vC.a * 1.3, 0.0, 1.0);
      if (edge < 0.25 || r > edge) discard;
      float m = max(max(vC.r, vC.g), max(vC.b, 1e-4));
      vec3 h = vC.rgb / m;
      vec3 c = r > edge - 0.28 ? vec3(0.0) : r < edge * 0.35 ? mix(h, vec3(1.0), 0.7) : h;
      gl_FragColor = vec4(c, 1.0);
    }`;
  const inkSmokeFrag = `
    uniform sampler2D map;
    varying vec4 vC;
    varying float vRot;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float c = cos(vRot);
      float s = sin(vRot);
      uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) + 0.5;
      float a = texture2D(map, uv).a * vC.a * 2.4;
      if (a < 0.3) discard;
      // smoke stays a mid grey tinted by its colour (dark smoke inked solid black buried the fight)
      vec3 fill = mix(vec3(0.3, 0.29, 0.33), min(vC.rgb, vec3(1.0)), 0.45) + 0.06;
      gl_FragColor = vec4(a < 0.37 ? vec3(0.0) : fill, 1.0);
    }`;
  class Pool {
    constructor(max, frag, blending, fadeIn, extra = {}, inkFrag = null) {
      this.max = max;
      this.n = 0;
      this.fadeIn = fadeIn;
      this.pos = new Float32Array(max * 3);
      this.rgba = new Float32Array(max * 4);
      this.size = new Float32Array(max);
      this.rot = new Float32Array(max);
      this.vel = new Float32Array(max * 3);
      this.c0 = new Float32Array(max * 3);
      this.c1 = new Float32Array(max * 3);
      this.k = new Float32Array(max * 10);   // age, life, size0, size1, alpha, drag, gravity, turbulence, seed, spin
      const g = new THREE.BufferGeometry();
      const attr = (arr, n) => new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', attr(this.pos, 3));
      g.setAttribute('rgba', attr(this.rgba, 4));
      g.setAttribute('size', attr(this.size, 1));
      g.setAttribute('rot', attr(this.rot, 1));
      g.setDrawRange(0, 0);
      this.geo = g;
      const mat = new THREE.ShaderMaterial({ uniforms: { uScale: scaleU, ...extra }, vertexShader: pointVert, fragmentShader: frag,
        blending, transparent: true, depthWrite: false });
      const pts = new THREE.Points(g, mat);
      pts.frustumCulled = false;
      pts.renderOrder = blending === THREE.AdditiveBlending ? 6 : 5;
      scene.add(pts);
      this.pts = pts;
      this.vary = blending === THREE.AdditiveBlending;
      this.mats = {
        normal: mat,
        ink: new THREE.ShaderMaterial({ uniforms: mat.uniforms, vertexShader: pointVert, fragmentShader: inkFrag || frag,
          blending: THREE.NormalBlending, transparent: true, depthWrite: false }),
      };
    }
    setInk(on) { this.pts.material = on ? this.mats.ink : this.mats.normal; }
    spawn(o) {
      if (this.n >= this.max) return;
      const i = this.n++;
      const i3 = i * 3;
      const j = i * 10;
      const p = o.p;
      const v = o.v;
      this.pos[i3] = p.x; this.pos[i3 + 1] = p.y; this.pos[i3 + 2] = p.z;
      this.vel[i3] = v ? v.x : 0; this.vel[i3 + 1] = v ? v.y : 0; this.vel[i3 + 2] = v ? v.z : 0;
      this.c0.set(o.color, i3);
      // polish: a share of glowing sparks cool toward a neighbouring hue, so no effect is a single flat colour
      const c1 = o.color1 || o.color;
      this.c1.set(this.vary && !isInk() && Math.random() < 0.22 ? shiftHue(c1, 0.35) : c1, i3);
      const k = this.k;
      k[j] = 0; k[j + 1] = o.life; k[j + 2] = o.size; k[j + 3] = o.size1 ?? o.size * 0.3; k[j + 4] = o.alpha ?? 1;
      k[j + 5] = o.drag || 0; k[j + 6] = o.grav || 0; k[j + 7] = o.turb || 0; k[j + 8] = Math.random() * 100; k[j + 9] = o.spin ?? rand(-0.8, 0.8);
      this.rgba[i * 4 + 3] = 0;
      this.size[i] = 0;
    }
    kill(i) {
      const last = --this.n;
      if (i === last) return;
      for (const [arr, s] of [[this.pos, 3], [this.vel, 3], [this.c0, 3], [this.c1, 3], [this.k, 10]]) arr.copyWithin(i * s, last * s, last * s + s);
    }
    update(dt) {
      const { pos, vel, k, c0, c1, rgba, size, rot } = this;
      for (let i = 0; i < this.n;) {
        const j = i * 10;
        const i3 = i * 3;
        const age = (k[j] += dt);
        if (age >= k[j + 1]) {
          this.kill(i);
          continue;
        }
        const t = age / k[j + 1];
        const drag = Math.max(0, 1 - k[j + 5] * dt);
        vel[i3] *= drag;
        vel[i3 + 1] = vel[i3 + 1] * drag - k[j + 6] * dt;
        vel[i3 + 2] *= drag;
        const tb = k[j + 7];
        if (tb) {
          // cheap curl-ish wobble: flames lick and smoke curls instead of moving in straight lines
          const s = k[j + 8];
          vel[i3] += Math.sin(pos[i3 + 1] * 2.3 + T * 3.1 + s) * tb * dt;
          vel[i3 + 2] += Math.cos(pos[i3] * 1.9 + T * 2.7 + s) * tb * dt;
          vel[i3 + 1] += Math.sin(T * 4 + s * 1.3) * tb * 0.3 * dt;
        }
        pos[i3] += vel[i3] * dt;
        pos[i3 + 1] += vel[i3 + 1] * dt;
        pos[i3 + 2] += vel[i3 + 2] * dt;
        const i4 = i * 4;
        rgba[i4] = c0[i3] + (c1[i3] - c0[i3]) * t;
        rgba[i4 + 1] = c0[i3 + 1] + (c1[i3 + 1] - c0[i3 + 1]) * t;
        rgba[i4 + 2] = c0[i3 + 2] + (c1[i3 + 2] - c0[i3 + 2]) * t;
        rgba[i4 + 3] = k[j + 4] * Math.min(1, t * this.fadeIn) * (1 - t);
        size[i] = k[j + 2] + (k[j + 3] - k[j + 2]) * t;
        rot[i] = k[j + 8] + age * k[j + 9];
        i++;
      }
      this.geo.setDrawRange(0, this.n);
      for (const name of ['position', 'rgba', 'size', 'rot']) this.geo.attributes[name].needsUpdate = true;
    }
  }
  const glow = new Pool(3500, glowFrag, THREE.AdditiveBlending, 14, {}, inkGlowFrag);
  const smoke = new Pool(700, smokeFrag, THREE.NormalBlending, 4, { map: { value: smokeTex } }, inkSmokeFrag);
  // spawn `rate * dt` particles this frame (fractions carry over by chance), scaled by the quality setting
  function many(n, fn) {
    n *= ctx.quality();
    let c = Math.floor(n);
    if (Math.random() < n - c) c++;
    for (let i = 0; i < c; i++) fn(i);
  }
  function burst(n, fn) {
    const c = Math.max(1, Math.round(n * ctx.quality()));
    for (let i = 0; i < c; i++) fn(i);
  }
  // fire is never one orange: most tongues run hot-orange to ember, some burn gold-white, a few go crimson
  const FLAMES = [[C.fireHot, C.ember, 0.7], [[3.8, 3.0, 1.4], [2.0, 0.55, 0.06], 0.18], [[2.6, 0.6, 0.3], [0.55, 0.05, 0.05], 0.12]];
  const pickFlame = () => { let r = Math.random(); for (const f of FLAMES) { if ((r -= f[2]) <= 0) return f; } return FLAMES[0]; };
  const flame = (p, v, s = 1) => {
    const [c0, c1] = pickFlame();
    glow.spawn({ p, v, life: rand(0.35, 0.75) * s, size: rand(0.24, 0.4) * s, size1: 0.04, color: c0, color1: c1, drag: 1.2, grav: -1.5, turb: 5 });
  };
  // lightning sparks: blue-white, with a share cooling to violet
  const spark = (p, v, color = C.bolt, life = 0.35) => glow.spawn({ p, v, life: rand(life * 0.5, life), size: rand(0.045, 0.08), size1: 0.01,
    color: [3, 3.3, 4.2], color1: color === C.bolt && Math.random() < 0.3 ? C.violet : color, drag: 2.2, grav: 6 });
  const puff = (p, v, color, size, life, alpha = 0.5) => smoke.spawn({ p, v, life, size, size1: size * 2.6, color, alpha,
    drag: 1.4, grav: -0.6, turb: 1.2 });

  // ---------- ribbons: camera-facing strips for lightning, beams and coils ----------
  const ribbonVert = `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const ribbonFrag = `
    uniform vec3 uColor;
    uniform float uAlpha;
    uniform float uCore;
    varying vec2 vUv;
    void main() {
      float d = abs(vUv.y - 0.5) * 2.0;
      float glow = (1.0 - d) * (1.0 - d);
      float core = exp(-d * d * 22.0);
      float ends = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);
      // three layers across the strip: deep-hued outer glow, the color itself, a thin white-hot core
      float m = max(max(uColor.r, uColor.g), max(uColor.b, 1e-4));
      vec3 deep = uColor * (uColor / m);
      // polish: a faint fringe in a neighbouring hue along the outer edge of the glow
      vec3 fringe = (uColor * 0.6 + uColor.brg * 0.4) * smoothstep(0.35, 0.8, d) * glow * 0.6;
      gl_FragColor = vec4((deep * glow * 0.5 + uColor * glow * glow * 0.35 + fringe + vec3(0.6) * core * uCore) * uAlpha * ends, 1.0);
    }`;
  // ink: a white core, the flat colour, a black outline; it thins instead of fading
  const inkRibbonFrag = `
    uniform vec3 uColor;
    uniform float uAlpha;
    uniform float uCore;
    varying vec2 vUv;
    void main() {
      float w = clamp(uAlpha, 0.0, 1.0) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
      float d = abs(vUv.y - 0.5) * 2.0 / max(w, 0.001);
      if (w < 0.2 || d > 0.8) discard;
      float m = max(max(uColor.r, uColor.g), max(uColor.b, 1e-4));
      vec3 c = d > 0.55 ? vec3(0.0) : d < 0.12 + 0.1 * min(uCore, 1.5) ? vec3(1.0) : uColor / m;
      gl_FragColor = vec4(c, 1.0);
    }`;
  const _tan = V();
  const _view = V();
  const _side = V();
  class Ribbon {
    constructor(max, color, core = 1.2, inked = null) {
      this.max = max;
      this.pos = new Float32Array(max * 6);
      this.uv = new Float32Array(max * 4);
      const idx = [];
      for (let i = 0; i < max - 1; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
      g.setIndex(idx);
      g.setDrawRange(0, 0);
      this.geo = g;
      const ink = inked ?? isInk();
      this.mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(...color) }, uAlpha: { value: 1 }, uCore: { value: core } },
        vertexShader: ribbonVert, fragmentShader: ink ? inkRibbonFrag : ribbonFrag,
        transparent: true, blending: ink ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      this.mesh = new THREE.Mesh(g, this.mat);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = 7;
      scene.add(this.mesh);
    }
    set(pts, width) {
      const n = Math.min(pts.length, this.max);
      if (n < 2) return;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        _tan.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]);
        _view.subVectors(camera.position, p);
        _side.crossVectors(_tan, _view).normalize().multiplyScalar(typeof width === 'function' ? width(i / (n - 1)) : width);
        this.pos[i * 6] = p.x + _side.x; this.pos[i * 6 + 1] = p.y + _side.y; this.pos[i * 6 + 2] = p.z + _side.z;
        this.pos[i * 6 + 3] = p.x - _side.x; this.pos[i * 6 + 4] = p.y - _side.y; this.pos[i * 6 + 5] = p.z - _side.z;
        const u = i / (n - 1);
        this.uv[i * 4] = u; this.uv[i * 4 + 1] = 0; this.uv[i * 4 + 2] = u; this.uv[i * 4 + 3] = 1;
      }
      this.geo.setDrawRange(0, (n - 1) * 6);
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.uv.needsUpdate = true;
    }
    set alpha(v) { this.mat.uniforms.uAlpha.value = v; }
    get alpha() { return this.mat.uniforms.uAlpha.value; }
    dispose() {
      scene.remove(this.mesh);
      this.geo.dispose();
      this.mat.dispose();
    }
  }
  // a jagged lightning path: midpoint displacement, each level half as rough as the last
  function boltPath(a, b, depth = 4, rough = 0.3) {
    let pts = [a.clone(), b.clone()];
    let amp = a.distanceTo(b) * rough;
    for (let d = 0; d < depth; d++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const seg = pts[i + 1].clone().sub(pts[i]).normalize();
        const off = rsphere(1);
        off.addScaledVector(seg, -off.dot(seg));
        next.push(pts[i].clone().lerp(pts[i + 1], 0.5).addScaledVector(off, amp * Math.random()), pts[i + 1]);
      }
      pts = next;
      amp *= 0.5;
    }
    return pts;
  }

  // ---------- lights: three shared point lights ----------
  const lights = [0, 1, 2].map(() => {
    const l = new THREE.PointLight(0xffffff, 0, 9, 2);
    l.layers.enableAll();
    scene.add(l);
    return { l, held: false, t0: 0, dur: 0, i0: 0 };
  });
  function tint(l, c) {
    const m = Math.max(c[0], c[1], c[2]);
    l.color.setRGB(c[0] / m, c[1] / m, c[2] / m);
  }
  // the night scene is dark, so even small lights read strongly; every intensity below is scaled by this
  const LIGHT = 0.4;
  function flash(p, color, intensity, dur = 0.3, dist = 9) {
    if (!isInk() && intensity >= 3) impactPolish(p, color, intensity, dur);
    const s = lights.filter(x => !x.held).sort((a, b) => a.l.intensity - b.l.intensity)[0];
    if (!s) return;
    intensity *= LIGHT;
    s.l.position.copy(p);
    tint(s.l, color);
    s.l.distance = dist;
    s.l.intensity = intensity;
    Object.assign(s, { t0: T, dur, i0: intensity });
  }
  // Polish layer for the regular look (Dan 12/10: "polish the non-ink spells so they all look more professional,
  // maybe add layers of more colors"). Every spell flashes a light where it lands, so that one spot adds, for all of
  // them: a pool of coloured light on the ground, a brief four-point flare with a second hue in its long arms, and a
  // thin ring in a neighbouring hue. Spell heads get the same flare (see glowBall).
  const flareTex = canvasTex(128, (g, s) => {
    const c = s / 2;
    const streak = (w, h, a) => {
      g.save();
      g.translate(c, c);
      g.rotate(a);
      const gr = g.createLinearGradient(-s / 2, 0, s / 2, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,' + h + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(-s / 2, -w / 2, s, w);
      g.restore();
    };
    streak(3, 1, 0);
    streak(3, 1, Math.PI / 2);
    streak(2, 0.45, Math.PI / 4);
    streak(2, 0.45, -Math.PI / 4);
    radial(g, c, c, s * 0.16, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
  });
  // a neighbouring hue: the colour with its channels nudged round (fire leans crimson-violet, ice leans teal-green)
  const shiftHue = (c, k = 0.4) => [c[0] * (1 - k) + c[2] * k, c[1] * (1 - k) + c[0] * k, c[2] * (1 - k) + c[1] * k];
  function impactPolish(p, color, intensity, dur) {
    const size = Math.min(2.0, 0.8 + intensity * 0.14);
    decal(glowTex, p, size * 1.6, color.map(c => c * 0.55), Math.max(0.45, dur * 1.8), { curve: k => (1 - k) * (1 - k) });
    decal(ringTex, p, 0.4, shiftHue(color), 0.35, { grow: size * 1.2 / 0.4, curve: k => (1 - k) * 0.8 });
    const m = Math.max(...color);
    const fl = new THREE.Sprite(spriteMat(flareTex, color.map(c => (c + m) * 0.12)));
    fl.position.copy(p);
    fl.scale.setScalar(size * 1.4);
    const fl2 = new THREE.Sprite(spriteMat(flareTex, shiftHue(color, 0.55).map(c => c * 0.18)));
    fl2.position.copy(p);
    fl2.material.rotation = Math.PI / 4;
    fl2.scale.setScalar(size * 2.1);
    scene.add(fl, fl2);
    addFx((dt, age) => {
      const k = age / 0.16;
      if (k >= 1) {
        drop(fl);
        drop(fl2);
        return false;
      }
      fl.material.opacity = 1 - k;
      fl2.material.opacity = (1 - k) * 0.8;
      fl.scale.setScalar(size * 1.4 * (1 + k * 0.5));
      fl2.scale.setScalar(size * 2.1 * (1 - k * 0.3));
      return true;
    });
  }
  function holdLight(color, intensity, dist = 8) {
    const s = lights.find(x => !x.held);
    if (!s) return null;
    s.held = true;
    s.dur = 0;
    tint(s.l, color);
    s.l.intensity = intensity * LIGHT;
    s.l.distance = dist;
    // spells set .intensity every frame on held lights; route it through the same scale
    return {
      position: s.l.position, color: s.l.color, light: s.l,
      set intensity(v) { s.l.intensity = v * LIGHT; },
      get intensity() { return s.l.intensity / LIGHT; },
    };
  }
  function release(h) {
    if (!h) return;
    const s = lights.find(x => x.l === h.light);
    if (s) {
      s.held = false;
      s.dur = 0;
      s.l.intensity = 0;
    }
  }

  // ---------- shared meshes and materials ----------
  const SPH = new THREE.SphereGeometry(1, 24, 16);
  const OCTA = new THREE.OctahedronGeometry(1, 0);
  const CONE = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, 0.5, 0);
  const COIN = new THREE.CylinderGeometry(1, 1, 0.14, 20);
  const HEXG = new THREE.CircleGeometry(1, 6);
  const HEXRING = new THREE.RingGeometry(0.82, 1, 6, 1);
  const TORUS = new THREE.TorusGeometry(1, 0.022, 6, 96);
  const PLANE = new THREE.PlaneGeometry(1, 1);
  const BEAM = new THREE.CylinderGeometry(1, 1, 18, 28, 1, true).translate(0, 9, 0);
  const keep = m => { m.userData.keep = true; return m; };
  const iceMat = keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.5, 0.75, 0.9), emissive: new THREE.Color(0.05, 0.16, 0.3),
    metalness: 0.15, roughness: 0.06, transparent: true, opacity: 0.85, envMapIntensity: 2.5 }));
  const goldMat = keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.95, 0.62, 0.2), emissive: new THREE.Color(0.22, 0.11, 0.01),
    metalness: 1, roughness: 0.26, envMapIntensity: 2 }));
  const brassMat = keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.6, 0.42, 0.18), emissive: new THREE.Color(0.18, 0.1, 0.02),
    metalness: 1, roughness: 0.35, envMapIntensity: 1.8 }));
  const mirrorMat = keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.85, 0.9, 0.95), emissive: new THREE.Color(0.05, 0.07, 0.1),
    metalness: 1, roughness: 0.04, envMapIntensity: 3.2, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
  const ghostMat = keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.8, 0.88, 0.95), emissive: new THREE.Color(0.12, 0.17, 0.24),
    metalness: 1, roughness: 0.08, envMapIntensity: 3, transparent: true, opacity: 0.85 }));
  function addMat(color, opacity = 1, ink = isInk()) {
    if (ink) {
      return new THREE.MeshBasicMaterial({ color: new THREE.Color(...hue(color)), transparent: true, opacity,
        depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
    }
    return new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  }
  function spriteMat(tex, color, ink = isInk()) {
    if (ink) {
      // the soft glow cut at a hard edge: a flat disc or ring
      return new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(...hue(color)), alphaTest: 0.45,
        transparent: true, depthWrite: false, toneMapped: false, fog: false });
    }
    return new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(...color), blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false, fog: false });
  }
  function drop(obj) {
    scene.remove(obj);
    obj.traverse((o) => {
      if (o.material && !o.material.userData.keep) o.material.dispose();
    });
  }
  // a bright core with a soft halo around it
  // layered: a white-hot centre, the colored core, a deeper-hued halo, and a faint dark ring behind it all
  // so the head of a spell keeps a readable edge on bright ground
  function glowBall(color, r, halo) {
    const g = new THREE.Group();
    const m = Math.max(...color);
    const dark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x050408, transparent: true, opacity: 0.4,
      depthWrite: false, fog: false }));
    dark.scale.setScalar(halo * 0.75);
    dark.renderOrder = 4;
    const core = new THREE.Mesh(SPH, addMat(color));
    core.scale.setScalar(r);
    const hot = new THREE.Mesh(SPH, addMat(color.map(c => (c + m) * 0.5)));
    hot.scale.setScalar(r * 0.55);
    const h = new THREE.Sprite(spriteMat(glowTex, color.map(c => c * (c / m) * 0.45)));
    h.scale.setScalar(halo);
    if (isInk()) {
      // ink: the dark halo becomes a hard black outline just outside the core, drawn behind it; no glow
      dark.material.alphaTest = 0.2;
      dark.material.opacity = 1;
      dark.scale.setScalar(r * 4.2);
      dark.renderOrder = 3;
      core.renderOrder = 5;
      hot.renderOrder = 6;
      hot.material.color.setRGB(1, 1, 1).lerp(core.material.color, 0.3);
      h.visible = false;
    }
    g.add(dark, core, hot, h);
    if (!isInk()) {
      // polish: a slowly turning flare and an outer halo in a neighbouring hue, so the head of a spell has layers
      const fl = new THREE.Sprite(spriteMat(flareTex, color.map(c => (c + m) * 0.35)));
      fl.scale.setScalar(halo * 1.5);
      const h2 = new THREE.Sprite(spriteMat(glowTex, shiftHue(color, 0.5).map(c => c * (c / m) * 0.25)));
      h2.scale.setScalar(halo * 1.7);
      g.add(fl, h2);
      addFx((dt, age) => {
        if (!g.parent || age > 12) return false;
        fl.material.rotation += dt * 1.6;
        return true;
      });
    }
    scene.add(g);
    return g;
  }
  const rimVert = `
    varying vec3 vN;
    varying vec3 vV;
    varying vec2 vUv;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      vUv = uv;
      gl_Position = projectionMatrix * mv;
    }`;
  // glow only at the silhouette edge (a dark orb's corona)
  function rimMat(color, power, ink = isInk()) {
    if (ink) {
      // ink: a flat coloured rim with a black outer line
      return new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(...hue(color)) }, uPow: { value: power }, uAlpha: { value: 1 } },
        vertexShader: rimVert,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uPow;
          uniform float uAlpha;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPow);
            if (uAlpha < 0.2 || f < 0.3) discard;
            gl_FragColor = vec4(f > 0.75 ? vec3(0.0) : uColor, 1.0);
          }`,
        transparent: true, depthWrite: false,
      });
    }
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(...color) }, uPow: { value: power }, uAlpha: { value: 1 } },
      vertexShader: rimVert,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uPow;
        uniform float uAlpha;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPow);
          gl_FragColor = vec4(uColor * f * uAlpha, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
  }
  // a pillar of light: brightest in its middle, streaks running down it, fading out high above
  function beamMat(color, bright, ink = isInk()) {
    if (ink) {
      // ink: a white heart, flat colour bands with darker streaks running down, a black edge
      return new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(...hue(color)) }, uTime: { value: 0 }, uBright: { value: bright } },
        vertexShader: rimVert,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uTime;
          uniform float uBright;
          varying vec3 vN;
          varying vec3 vV;
          varying vec2 vUv;
          void main() {
            float body = pow(abs(dot(normalize(vN), normalize(vV))), 1.8) * min(uBright, 1.0);
            float fade = smoothstep(1.0, 0.2, vUv.y) * smoothstep(0.0, 0.015, vUv.y);
            if (fade < 0.4 || body < 0.12) discard;
            float streak = sin(vUv.x * 50.0 + vUv.y * 8.0 - uTime * 28.0) * sin(vUv.x * 19.0 + uTime * 7.0);
            vec3 c = body < 0.24 ? vec3(0.0) : body > 0.8 ? vec3(1.0) : streak > 0.35 ? uColor * 0.72 : uColor;
            gl_FragColor = vec4(c, 1.0);
          }`,
        transparent: true, depthWrite: false,
      });
    }
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(...color) }, uTime: { value: 0 }, uBright: { value: bright } },
      vertexShader: rimVert,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uBright;
        varying vec3 vN;
        varying vec3 vV;
        varying vec2 vUv;
        void main() {
          float body = pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
          float streak = 0.68 + 0.32 * sin(vUv.x * 50.0 + vUv.y * 8.0 - uTime * 28.0) * sin(vUv.x * 19.0 + uTime * 7.0);
          float fade = smoothstep(1.0, 0.2, vUv.y) * smoothstep(0.0, 0.015, vUv.y);
          // deeper hue at the beam's edges, whiter down its middle
          float m = max(max(uColor.r, uColor.g), max(uColor.b, 1e-4));
          vec3 col = mix(uColor * (uColor / m), mix(uColor, vec3(m), 0.45), body);
          gl_FragColor = vec4(col * body * streak * fade * uBright, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
  }
  // flat marks on the ground: shockwave rings, scorch, glow, engraved circles
  let lift = 0;
  // the player's ground marks stay soft and a little dimmer than they were, so enemy warnings (outlined, pulsing,
  // drawn on top in main.js) always read first in a busy fight
  const GROUND_GLOW = 0.65;
  function decal(tex, p, size, color, dur, { spin = 0, grow = 0, blending = THREE.AdditiveBlending, curve = null } = {}) {
    const ink = isInk();
    if (ink && blending === THREE.AdditiveBlending) {
      // ink: glowing marks become flat painted ones that wear away (alpha test) instead of fading
      color = hue(color);
      blending = THREE.NormalBlending;
    } else if (blending === THREE.AdditiveBlending) color = color.map(c => c * GROUND_GLOW);
    const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(...color), transparent: true, blending,
      depthWrite: false, toneMapped: false, fog: blending !== THREE.AdditiveBlending, alphaTest: ink ? 0.3 : 0 }));
    m.rotation.x = -Math.PI / 2;
    lift = (lift + 1) % 20;
    m.position.set(p.x, 0.035 + lift * 0.002 + (ctx.groundAt ? ctx.groundAt(p) : 0), p.z);
    m.scale.setScalar(size);
    m.renderOrder = 3;
    scene.add(m);
    addFx((dt, age) => {
      const k = age / dur;
      if (k >= 1) {
        drop(m);
        return false;
      }
      m.material.opacity = curve ? curve(k) : 1 - k;
      if (spin) m.rotation.z += spin * dt;
      if (grow) m.scale.setScalar(size * (1 + grow * easeOut(k)));
      return true;
    });
    return m;
  }
  // a glowing ring with a dark ring just outside it, so the blast has an edge against the bloom
  const shockwave = (p, color, radius, dur = 0.5) => {
    decal(ringTex, p, 0.5, [0.03, 0.025, 0.035], dur * 0.8, { grow: (radius * 2.25) / 0.5 - 1, curve: k => 0.55 * (1 - k), blending: THREE.NormalBlending });
    return decal(ringTex, p, 0.5, color, dur, { grow: (radius * 2) / 0.5 - 1, curve: k => (1 - k) * (1 - k) });
  };

  // ---------- helpers for aiming and moving things ----------
  // Skillshots (Dan 12/09): nothing locks on. Projectiles fly straight along the aim and hit the first thing they
  // touch, so they can miss; ground spells land where the cursor is, clamped to their range.
  const targetNear = (aim, r = 2.5) => ctx.enemiesNear(aim, r)[0] || null;
  const aimPoint = (aim, e) => (e ? ctx.centerOf(e) : V(aim.x, 1.0, aim.z));
  const pace = () => (ctx.spellSpeed ? ctx.spellSpeed() : 1);   // the panel's spell speed test
  function clampAim(aim, range) {
    const hp = ctx.heroPos();
    const d = Math.hypot(aim.x - hp.x, aim.z - hp.z);
    const k = d > range ? range / d : 1;
    return V(hp.x + (aim.x - hp.x) * k, 0, hp.z + (aim.z - hp.z) * k);
  }
  // the first enemy (or wall) touched between d0 and d1 metres along a flat line from `from`
  function sweep(from, v, d0, d1, radius) {
    for (let d = d0; ; d = Math.min(d1, d + 0.2)) {
      const p = V(from.x + v.x * d, 0, from.z + v.z * d);
      const e = ctx.enemiesNear(p, radius)[0];
      if (e) return { d, e };
      if (ctx.blocked && ctx.blocked(p)) return { d, e: null };
      if (d >= d1) return null;
    }
  }
  // a projectile that flies straight (settling to chest height) and calls onHit(p, enemy or null) on contact,
  // on a wall, or at the end of its range
  function shot({ from, dir, speed, range, radius = 0.3, arc = 0, onStep, onHit }) {
    const v = V(dir.x, 0, dir.z).normalize();
    const pos = from.clone();
    const prev = from.clone();
    const step = V();
    let d = 0;
    addFx((dt) => {
      const nd = Math.min(range, d + speed * pace() * dt);
      const h = sweep(from, v, d, nd, radius);
      d = h ? h.d : nd;
      prev.copy(pos);
      const gx = from.x + v.x * d;
      const gz = from.z + v.z * d;
      const ground = ctx.groundAt ? ctx.groundAt({ x: gx, z: gz }) : 0;   // chest height over hills too
      pos.set(gx, lerp(from.y, 1.05 + ground, Math.min(1, d / 3)) + Math.sin((d / range) * Math.PI) * arc, gz);
      step.subVectors(pos, prev);
      if (step.lengthSq() > 1e-8) step.normalize();
      onStep(pos, step, dt, d / range);
      if (h || d >= range) {
        onHit(pos.clone(), h ? h.e : null);
        return false;
      }
      return true;
    });
  }
  function bodyPoint(b) {
    const a = Math.random() * Math.PI * 2;
    return V(b.center.x + Math.cos(a) * b.radius, b.center.y + rand(-0.45, 0.45) * b.height, b.center.z + Math.sin(a) * b.radius);
  }
  function pathAt(a, b, k, arc, out) {
    out.lerpVectors(a, b, k);
    out.y += Math.sin(k * Math.PI) * arc;
    return out;
  }
  // a projectile that homes on to() and calls onHit when it arrives
  function fly({ from, to, speed, arc = 0.4, onStep, onHit }) {
    const start = from.clone();
    const pos = start.clone();
    const prev = start.clone();
    const dir = V();
    let k = 0;
    addFx((dt) => {
      const target = to();
      k += dt * speed * pace() / Math.max(0.5, start.distanceTo(target));
      const kk = Math.min(1, k);
      prev.copy(pos);
      pathAt(start, target, kk, arc, pos);
      dir.subVectors(pos, prev);
      if (dir.lengthSq() > 1e-8) dir.normalize();
      onStep(pos, dir, dt, kk);
      if (k >= 1) {
        onHit(pos.clone());
        return false;
      }
      return true;
    });
  }
  // the first enemy along a flat ray from `start`
  function firstAlong(start, dir, maxLen) {
    let hit = null;
    let len = maxLen;
    for (const e of ctx.enemiesNear(start, maxLen + 2)) {
      const c = ctx.centerOf(e);
      const rx = c.x - start.x;
      const rz = c.z - start.z;
      const along = rx * dir.x + rz * dir.z;
      if (along < 0 || along > len) continue;
      if (Math.hypot(rx - dir.x * along, rz - dir.z * along) < (e.hitR || 0.6) + 0.35) {
        len = along;
        hit = e;
      }
    }
    return { e: hit, end: hit ? ctx.centerOf(hit) : start.clone().addScaledVector(dir, len) };
  }
  function flatDir(aim) {
    const hp = ctx.heroPos();
    const d = V(aim.x - hp.x, 0, aim.z - hp.z);
    return d.lengthSq() > 1e-6 ? d.normalize() : V(0, 0, 1);
  }
  // a short release flare at the hand
  function castFlash(p, colors, n = 18) {
    burst(n, (i) => glow.spawn({ p: p.clone(), v: rsphere(rand(1, 3)), life: rand(0.2, 0.4), size: rand(0.05, 0.11), size1: 0,
      color: colors[i % colors.length], drag: 3 }));
    flash(p, colors[0], 2.5, 0.2, 6);
  }
  // what a hit does to the body: damage, a shove away from the blast and a stagger
  function strike(e, base, from, force, mult = 1) {
    ctx.hit(e, base, mult);
    if (force && ctx.isAlive(e)) ctx.knock(e, from, force);
  }
  function area(p, r, base, force, mult = 1) {
    for (const e of ctx.enemiesNear(p, r)) strike(e, base, p, force, mult);
  }
  // physical coins: tumble out, bounce twice, settle and fade
  function coinShower(p, n, up = 4, spread = 3) {
    const coins = [];
    burst(n, () => {
      const m = new THREE.Mesh(COIN, goldMat);
      m.scale.setScalar(rand(0.06, 0.085));
      m.position.copy(p);
      m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
      scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const s = rand(0.5, spread);
      coins.push({ m, v: V(Math.cos(a) * s, rand(up * 0.6, up), Math.sin(a) * s), spin: rsphere(rand(8, 16)) });
    });
    addFx((dt, age) => {
      for (const c of coins) {
        c.v.y -= 9.8 * dt;
        c.m.position.addScaledVector(c.v, dt);
        if (c.m.position.y < 0.012) {
          c.m.position.y = 0.012;
          c.v.y *= -0.32;
          c.v.x *= 0.55;
          c.v.z *= 0.55;
          c.spin.multiplyScalar(0.4);
          if (Math.abs(c.v.y) < 0.5) c.m.rotation.x = lerp(c.m.rotation.x, 0, 0.3);   // settles flat
        }
        c.m.rotation.x += c.spin.x * dt;
        c.m.rotation.z += c.spin.z * dt;
        if (age > 2.6) c.m.scale.multiplyScalar(Math.exp(-dt * 4));
      }
      if (age > 3.4) {
        coins.forEach(c => scene.remove(c.m));
        return false;
      }
      return true;
    });
  }

  // =====================================================================================
  // ELEMENTALIST
  // =====================================================================================

  // Fire + Lightning: a fireball caged in arcs. On contact, lightning ropes coil around the target and lock it
  // in place, it convulses, and flames climb off it while arcs jump to the ground.
  function stormbrand(aim) {
    const from = ctx.castPoint();
    castFlash(from, [C.fireHot, C.bolt]);
    const orb = glowBall(C.fireHot, 0.13, 1.1);
    const lt = holdLight([1, 0.55, 0.2], 2.5, 7);
    const arcs = [new Ribbon(17, C.bolt, 1.6), new Ribbon(17, C.bolt, 1.6)];
    let rejag = 0;
    shot({
      from, dir: flatDir(aim), speed: 12, range: CLASSES.elementalist.skills.q.aim.range,
      onStep(p, dir, dt) {
        orb.position.copy(p);
        if (lt) lt.position.copy(p);
        if ((rejag -= dt) <= 0) {
          rejag = 1 / 30;
          for (const r of arcs) {
            r.set(boltPath(p.clone().add(rsphere(0.3)), p.clone().add(rsphere(0.3)), 4, 0.45), 0.018);
            r.alpha = Math.random() < 0.3 ? 0 : 1;
          }
        }
        many(dt * 110, () => flame(p.clone().add(rsphere(0.08)), rsphere(0.5).addScaledVector(dir, -2), 0.7));
        many(dt * 30, () => spark(p.clone(), rsphere(2.5)));
      },
      onHit(p, e) {
        drop(orb);
        release(lt);
        arcs.forEach(r => r.dispose());
        shackle(e, p);
      },
    });
  }
  function shackle(e, p) {
    ctx.shake(0.25);
    ctx.hitStop(0.05);
    flash(p, [0.55, 0.7, 1], 7, 0.35);
    shockwave(groundOf(p), C.bolt, 2.2, 0.45);
    burst(70, () => spark(p.clone(), rsphere(rand(3, 7)), C.bolt, 0.45));
    burst(40, () => flame(p.clone().add(rsphere(0.2)), rsphere(rand(1, 3))));
    if (!e || !ctx.isAlive(e)) {
      area(p, 1.8, 24, 3);
      return;
    }
    strike(e, 20, ctx.heroPos(), 1.5);
    const DUR = 2.8;
    ctx.stun(e, DUR, 1);
    const strands = [0, 1, 2, 3].map(() => new Ribbon(48, C.bolt, 1.8));
    const groundArc = new Ribbon(17, C.bolt, 1.6);
    const lt = holdLight([0.6, 0.75, 1], 3, 6);
    let rej = 0;
    let arcT = 0;
    let tick = 0.45;
    const pts = [];
    addFx((dt, age) => {
      if (age >= DUR || !ctx.isAlive(e)) {
        strands.forEach(r => r.dispose());
        groundArc.dispose();
        release(lt);
        const c = ctx.centerOf(e);
        burst(40, () => spark(c.clone(), rsphere(rand(2, 5))));
        return false;
      }
      const b = ctx.bodyOf(e);
      const c = b.center;
      const fade = age > DUR - 0.3 ? (DUR - age) / 0.3 : 1;
      const coil = easeOut(Math.min(1, age / 0.35));   // the ropes whip in from wide and cinch tight
      if ((rej -= dt) <= 0) {
        rej = 1 / 40;
        strands.forEach((r, s) => {
          const turn = s % 2 ? 1 : -1;
          const phase = s * Math.PI / 2 + age * 2.5 * turn;
          const rad = lerp(b.radius * 3.5, b.radius * 1.08, coil);
          pts.length = 0;
          for (let i = 0; i < 48; i++) {
            const h = i / 47;
            const a = phase + h * 2.6 * Math.PI * 2 * turn;
            const rr = rad * rand(0.92, 1.08);
            pts.push(V(c.x + Math.cos(a) * rr, c.y - b.height / 2 + 0.1 + h * (b.height - 0.15), c.z + Math.sin(a) * rr).add(rsphere(0.025)));
          }
          r.set(pts, 0.032 + 0.016 * Math.random());
          r.alpha = rand(0.55, 1) * fade;
          // sparks crawl along the ropes
          if (Math.random() < 0.5) spark(pts[Math.floor(Math.random() * 48)].clone(), rsphere(rand(0.5, 2)), C.bolt, 0.25);
        });
      }
      if ((arcT -= dt) <= 0) {
        arcT = rand(0.07, 0.18);
        const a = Math.random() * Math.PI * 2;
        const to = V(c.x + Math.cos(a) * rand(0.8, 1.6), 0.03, c.z + Math.sin(a) * rand(0.8, 1.6));
        groundArc.set(boltPath(bodyPoint(b), to, 4, 0.35), 0.02);
        groundArc.alpha = fade;
        burst(5, () => spark(to.clone(), V(rand(-1, 1), rand(1, 3), rand(-1, 1))));
      } else {
        groundArc.alpha *= Math.exp(-dt * 20);
      }
      many(dt * 90 * fade, () => {
        const bp = bodyPoint(b);
        flame(bp, V((bp.x - c.x) * 0.6, rand(0.8, 2), (bp.z - c.z) * 0.6));
      });
      many(dt * 10 * fade, () => puff(V(c.x, c.y + b.height / 2, c.z).add(rsphere(0.2)), V(0, 0.8, 0), [0.05, 0.045, 0.05], 0.4, 1.6, 0.45));
      if (lt) {
        lt.position.copy(c);
        lt.intensity = rand(1.5, 4) * fade;
        tint(lt, Math.random() < 0.5 ? [0.6, 0.75, 1] : [1, 0.55, 0.25]);
      }
      if ((tick -= dt) <= 0) {
        tick = 0.45;
        ctx.hit(e, 5);
      }
      return true;
    });
  }

  // Lightning + Ice: a forked bolt that chains through up to three enemies; ice spears burst up around each one
  // and hold it frozen, then shatter.
  function glacialArc(aim) {
    const from = ctx.castPoint();
    castFlash(from, [C.bolt, C.ice]);
    // the bolt is instant but straight: it takes the first enemy on its line, then forks on from there
    const range = CLASSES.elementalist.skills.w.aim.range;
    const dir = flatDir(aim);
    const line = sweep(from, dir, 0.3, range, 0.35);
    const first = line && line.e;
    if (!first) {
      const d = line ? line.d : range;
      const b = V(from.x + dir.x * d, 0.05, from.z + dir.z * d);
      bolt(from, b, 0.45);
      iceBloom(b, null);
      area(b, 1.4, 16, 2);
      return;
    }
    const chain = [first];
    for (let n = 0; n < 2; n++) {
      const next = ctx.enemiesNear(ctx.centerOf(chain[chain.length - 1]), 6).find(x => !chain.includes(x));
      if (!next) break;
      chain.push(next);
    }
    chain.forEach((e, i) => after(i * 0.13, () => {
      if (!ctx.isAlive(e)) return;
      const src = i === 0 ? ctx.castPoint() : ctx.centerOf(chain[i - 1]);
      const dst = ctx.centerOf(e);
      bolt(src, dst, 0.45);
      iceBloom(groundOf(dst), e);
      strike(e, 22, src, 2);
      if (ctx.isAlive(e)) ctx.stun(e, 1.7);
    }));
  }
  function bolt(a, b, dur, color = C.bolt) {
    const main = new Ribbon(33, color, 2.2);
    const branches = [new Ribbon(9, color, 1.4), new Ribbon(9, color, 1.4)];
    let rej = 0;
    flash(b, [0.6, 0.8, 1], 6, 0.25);
    ctx.shake(0.14);
    burst(30, () => spark(b.clone(), rsphere(rand(2, 6))));
    addFx((dt, age) => {
      if (age >= dur) {
        main.dispose();
        branches.forEach(r => r.dispose());
        return false;
      }
      const fade = 1 - age / dur;
      if ((rej -= dt) <= 0) {
        rej = 1 / 30;
        const pts = boltPath(a, b, 5, 0.18);
        main.set(pts, 0.05 * (0.6 + fade * 0.4));
        main.alpha = fade * rand(0.6, 1);
        branches.forEach((r) => {
          const s = pts[Math.floor(rand(4, pts.length - 4))];
          r.set(boltPath(s, s.clone().add(rsphere(rand(0.5, 1.1))), 3, 0.4), 0.02);
          r.alpha = fade * Math.random();
        });
      }
      return true;
    });
  }
  function iceBloom(base, e) {
    const spikes = [];
    const b = e ? ctx.bodyOf(e) : null;
    const r0 = b ? b.radius : 0.3;
    const big = b && b.height > 3 ? 2 : 1;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rand(-0.3, 0.3);
      const tilt = rand(0.12, 0.55);
      const m = new THREE.Mesh(CONE, iceMat);
      const r = r0 * rand(0.5, 1.3);
      m.position.set(base.x + Math.cos(a) * r, 0, base.z + Math.sin(a) * r);
      m.quaternion.setFromUnitVectors(UP, V(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)));
      m.userData.h = rand(0.6, 1.5) * big;
      m.userData.w = rand(0.08, 0.17) * big;
      m.userData.delay = rand(0, 0.08);
      m.scale.set(m.userData.w, 0.001, m.userData.w);
      scene.add(m);
      spikes.push(m);
    }
    decal(glowTex, base, 3, [0.3, 0.6, 0.9], 2.2);
    burst(30, () => glow.spawn({ p: base.clone().add(V(rand(-0.6, 0.6), rand(0, 1.5), rand(-0.6, 0.6))), v: rsphere(0.5), life: rand(0.6, 1.2),
      size: rand(0.04, 0.08), size1: 0, color: C.frost, drag: 1, grav: 0.3 }));
    burst(6, () => puff(base.clone().add(V(rand(-0.5, 0.5), 0.2, rand(-0.5, 0.5))), V(0, 0.3, 0), [0.45, 0.55, 0.65], 0.6, 1.6, 0.3));
    addFx((dt, age) => {
      const end = age > 1.7 ? Math.min(1, (age - 1.7) / 0.22) : 0;
      for (const m of spikes) {
        const g = easeBack(Math.min(1, Math.max(0, age - m.userData.delay) / 0.22));
        m.scale.set(m.userData.w * (1 - end * 0.3), Math.max(0.001, m.userData.h * g * (1 - end)), m.userData.w * (1 - end * 0.3));
      }
      if (end >= 1) {
        spikes.forEach(m => scene.remove(m));
        burst(40, () => glow.spawn({ p: base.clone().add(V(rand(-0.5, 0.5), rand(0.1, 1.2), rand(-0.5, 0.5))), v: V(rand(-2, 2), rand(1, 3), rand(-2, 2)),
          life: rand(0.4, 0.8), size: rand(0.05, 0.1), size1: 0.01, color: C.frost, grav: 7, drag: 0.5 }));
        return false;
      }
      return true;
    });
  }

  // Light + Shadow: a ball of light flies out with a shadow trailing it. The shadow drinks the light's trail and
  // swells; the light strikes first, then the shadow swallows the target in an eclipse and collapses into a blast.
  function eclipse(aim) {
    const from = ctx.castPoint();
    castFlash(from, [C.light, C.shadowRim]);
    const light = glowBall(C.light, 0.16, 1.4);
    const lt = holdLight([1, 0.9, 0.7], 3, 8);
    const shade = shadowOrb();
    shade.visible = false;
    const v = flatDir(aim);
    const RANGE = CLASSES.elementalist.skills.r.aim.range;
    const GAP = 1.8;   // how far the shadow trails the light
    const SPEED = 9;
    let d = 0;
    let sd = 0;
    let end = -1;   // where the light stopped, once it has
    let e = null;
    let lightDone = false;
    const at = (dd, out) => out.set(from.x + v.x * dd, lerp(from.y, 1.1, Math.min(1, dd / 3)), from.z + v.z * dd);
    const lp = V();
    const sp = V();
    addFx((dt) => {
      const step = SPEED * pace() * dt;
      if (!lightDone) {
        const nd = Math.min(RANGE, d + step);
        const h = sweep(from, v, d, nd, 0.3);
        d = h ? h.d : nd;
        if (h || d >= RANGE) {
          end = d;
          e = h && h.e;
        }
      }
      sd = end >= 0 ? Math.min(end, sd + step) : Math.max(0, d - GAP);
      const ks = Math.min(1, sd / 6);
      at(d, lp);
      at(sd, sp);
      if (!lightDone) {
        light.position.copy(lp);
        if (lt) lt.position.copy(lp);
        many(dt * 60, () => glow.spawn({ p: lp.clone().add(rsphere(0.06)), v: rsphere(0.4), life: rand(0.3, 0.6), size: rand(0.06, 0.12), size1: 0,
          color: C.light, color1: [1.2, 0.8, 0.4], drag: 2 }));
        if (sd > 0) {
          // the shadow drinks the light: a stream of motes pulled back from the light into the dark
          many(dt * 140, () => glow.spawn({ p: lp.clone().add(rsphere(0.05)), v: sp.clone().sub(lp).multiplyScalar(rand(2.5, 4)).add(rsphere(0.4)),
            life: 0.25, size: rand(0.06, 0.1), size1: 0.02, color: C.light, color1: C.dusk }));
        }
        if (end >= 0) {
          lightDone = true;
          drop(light);
          release(lt);
          flash(lp, [1, 0.92, 0.75], 8, 0.35);
          burst(60, () => glow.spawn({ p: lp.clone(), v: rsphere(rand(2, 6)), life: rand(0.3, 0.6), size: rand(0.08, 0.16), size1: 0,
            color: C.light, color1: [1.4, 0.9, 0.4], drag: 3 }));
          shockwave(groundOf(lp), C.light, 1.8, 0.4);
          if (e && ctx.isAlive(e)) strike(e, 14, ctx.heroPos(), 1.2);
        }
      }
      if (sd > 0) {
        shade.visible = true;
        shade.position.copy(sp);
        const s = 0.08 + 0.3 * ks;
        shade.scale.setScalar(s);
        many(dt * 40, () => puff(sp.clone().add(rsphere(s * 0.6)), rsphere(0.3), [0.02, 0.008, 0.035], s * 1.4, 0.7, 0.75));
      }
      if (lightDone && sd >= end) {
        engulf(shade, e && ctx.isAlive(e) ? ctx.centerOf(e) : sp.clone(), e);
        return false;
      }
      return true;
    });
  }
  function shadowOrb() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
    const rim = new THREE.Mesh(SPH, rimMat(C.shadowRim, 2.2));
    rim.scale.setScalar(1.12);
    g.add(core, rim);
    scene.add(g);
    return g;
  }
  // the eclipse corona: a thin hot ring with uneven streamers flickering off it, never a clean donut
  function coronaMat(color) {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(...color) }, uTime: { value: 0 }, opacity: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        uniform float opacity;
        varying vec2 vUv;
        void main() {
          vec2 q = vUv * 2.0 - 1.0;
          float r = length(q);
          float a = atan(q.y, q.x);
          float ring = exp(-pow((r - 0.5) / 0.022, 2.0));
          float n = 0.5 + 0.5 * sin(a * 13.0 + uTime * 1.3) * sin(a * 7.0 - uTime * 0.9) * sin(a * 29.0 + uTime * 2.1);
          float rays = pow(n, 3.0) * smoothstep(0.48, 0.52, r) * exp(-(r - 0.5) * 4.5);
          float haze = smoothstep(0.48, 0.5, r) * exp(-(r - 0.5) * 9.0) * 0.35;
          gl_FragColor = vec4(uColor * (ring * 0.6 + rays * 0.35 + haze * 0.4) * smoothstep(1.0, 0.75, r) * opacity, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
  }
  function engulf(shade, p, e) {
    const corona = new THREE.Mesh(PLANE, coronaMat(C.light));
    scene.add(corona);
    const R = e ? Math.max(1.0, ctx.bodyOf(e).height * 0.55) : 1.1;
    const s0 = shade.scale.x;
    const lt = holdLight([0.6, 0.3, 1], 2, 7);
    const right = V();
    const up = V();
    if (e && ctx.isAlive(e)) ctx.stun(e, 1.25);
    addFx((dt, age) => {
      let s;
      if (age < 0.3) s = lerp(s0, R, easeOut(age / 0.3));
      else if (age < 1.0) s = R * (1 + 0.03 * Math.sin(age * 18));
      else s = R * Math.max(0, 1 - easeIn((age - 1.0) / 0.18));
      shade.position.copy(p);
      shade.scale.setScalar(Math.max(0.001, s));
      corona.position.copy(p);
      corona.quaternion.copy(camera.quaternion);
      corona.scale.setScalar(Math.max(0.001, s * 4.15));
      corona.material.uniforms.opacity.value = Math.min(1, age / 0.3) * (age > 1 ? s / R : 1);
      corona.material.uniforms.uTime.value = T;
      if (lt) {
        lt.position.copy(p);
        lt.intensity = 2 * (s / R);
      }
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      if (age > 0.25 && age < 1.0) {
        // flares licking off the rim of the eclipse, and dusk being drawn into it
        many(dt * 90, () => {
          const a = Math.random() * Math.PI * 2;
          const d = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
          glow.spawn({ p: p.clone().addScaledVector(d, s * 1.02), v: d.multiplyScalar(rand(0.3, 1.2)), life: rand(0.3, 0.7), size: rand(0.08, 0.18),
            size1: 0.02, color: C.light, color1: [0.9, 0.5, 0.2], drag: 1.5 });
        });
        many(dt * 60, () => {
          const from = p.clone().add(rsphere(rand(2.2, 3.2)));
          glow.spawn({ p: from, v: p.clone().sub(from).multiplyScalar(2.2), life: 0.42, size: rand(0.05, 0.1), size1: 0.01, color: C.dusk, color1: C.shadowRim });
        });
      }
      if (age >= 1.18) {
        drop(shade);
        drop(corona);
        release(lt);
        flash(p, [0.8, 0.6, 1], 9, 0.5);
        ctx.shake(0.45);
        ctx.hitStop(0.07);
        shockwave(groundOf(p), C.shadowRim, 3.2, 0.6);
        shockwave(groundOf(p), C.light, 2.4, 0.45);
        burst(40, () => puff(p.clone().add(rsphere(0.3)), rsphere(rand(2, 4.5)).setY(rand(0, 1.5)), [0.02, 0.01, 0.03], rand(0.5, 0.9), rand(0.8, 1.4), 0.7));
        burst(90, () => glow.spawn({ p: p.clone(), v: rsphere(rand(3, 8)), life: rand(0.3, 0.7), size: rand(0.06, 0.14), size1: 0,
          color: C.light, color1: C.dusk, drag: 2.5 }));
        decal(scorchTex, p, 3.2, [1, 1, 1], 4, { blending: THREE.NormalBlending });
        area(p, 2.6, 40, 4.5);
        return false;
      }
      return true;
    });
  }

  // Fire + Ice: an ice spear with a burning core. It shatters on impact: glass-like shards bounce across the ground
  // and the clash of heat and cold blows out a cloud of steam that keeps venting.
  function steamburst(aim) {
    const from = ctx.castPoint();
    castFlash(from, [C.fireHot, C.ice]);
    const shard = new THREE.Mesh(OCTA, iceMat);
    shard.scale.set(0.1, 0.1, 0.42);
    scene.add(shard);
    const core = glowBall(C.fireHot, 0.05, 0.6);
    const lt = holdLight([1, 0.6, 0.35], 2, 6);
    let spin = 0;
    shot({
      from, dir: flatDir(aim), speed: 12, range: CLASSES.elementalist.skills.t.aim.range, arc: 0.2,
      onStep(p, dir, dt) {
        shard.position.copy(p);
        shard.lookAt(p.clone().add(dir));
        spin += dt * 14;
        shard.rotateZ(spin);
        core.position.copy(p);
        if (lt) lt.position.copy(p);
        many(dt * 70, () => glow.spawn({ p: p.clone().add(rsphere(0.08)), v: rsphere(0.3).addScaledVector(dir, -1), life: rand(0.3, 0.6),
          size: rand(0.04, 0.08), size1: 0, color: C.frost, drag: 1, grav: 0.8 }));
        many(dt * 40, () => flame(p.clone(), rsphere(0.4).addScaledVector(dir, -1.5), 0.5));
        many(dt * 14, () => puff(p.clone(), rsphere(0.2), [0.55, 0.6, 0.65], 0.18, 0.6, 0.3));
      },
      onHit(p, e) {
        scene.remove(shard);
        drop(core);
        release(lt);
        steamBlast(p, e);
      },
    });
  }
  function steamBlast(p, e) {
    flash(p, [1, 0.7, 0.45], 7, 0.3);
    flash(p, [0.5, 0.8, 1], 5, 0.6);
    ctx.shake(0.3);
    ctx.hitStop(0.05);
    shockwave(groundOf(p), C.ice, 2.6, 0.5);
    decal(glowTex, groundOf(p), 3.5, [0.25, 0.5, 0.7], 2.5);
    const shards = [];
    burst(16, () => {
      const m = new THREE.Mesh(OCTA, iceMat);
      const s = rand(0.04, 0.09);
      m.scale.set(s, s, s * rand(2, 3.5));
      m.position.copy(p);
      m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
      scene.add(m);
      shards.push({ m, v: rsphere(rand(3, 6)).add(V(0, 2, 0)), spin: rsphere(12) });
    });
    burst(35, () => flame(p.clone().add(rsphere(0.2)), rsphere(rand(1.5, 4))));
    burst(40, () => puff(p.clone().add(rsphere(0.35)), rsphere(rand(1, 2.6)).add(V(0, 0.8, 0)), [0.62, 0.66, 0.7], rand(0.5, 0.9), rand(2, 3.4), 0.42));
    if (e && ctx.isAlive(e)) strike(e, 10, ctx.heroPos(), 1.5);
    area(p, 2.6, 26, 3.5);
    addFx((dt, age) => {
      for (const s of shards) {
        s.v.y -= 9.8 * dt;
        s.m.position.addScaledVector(s.v, dt);
        if (s.m.position.y < 0.04) {
          s.m.position.y = 0.04;
          s.v.y *= -0.3;
          s.v.x *= 0.6;
          s.v.z *= 0.6;
          s.spin.multiplyScalar(0.6);
        }
        s.m.rotation.x += s.spin.x * dt;
        s.m.rotation.y += s.spin.y * dt;
        s.m.rotation.z += s.spin.z * dt;
        if (age > 1.4) s.m.scale.multiplyScalar(Math.exp(-dt * 5));
      }
      // the ground keeps venting steam for a moment
      if (age < 1.4) many(dt * 16, () => puff(V(p.x + rand(-0.8, 0.8), 0.2, p.z + rand(-0.8, 0.8)), V(0, rand(0.6, 1.2), 0), [0.6, 0.64, 0.68], 0.5, 2.4, 0.3));
      if (age > 2.2) {
        shards.forEach(s => scene.remove(s.m));
        return false;
      }
      return true;
    });
  }

  // Fire + Light: an engraved circle burns into the ground at the cursor, then a column of sunfire comes down on it.
  function solarLance(aim) {
    const at = clampAim(aim, CLASSES.elementalist.skills.g.aim.range);
    castFlash(ctx.castPoint(), [C.light, C.fireHot]);
    // pale sunlight, not gold: gold on the ground is the enemy MID warning
    decal(runeTex, at, 3.4, [1.5, 1.4, 1.15], 1.6, { spin: 0.7, curve: k => Math.min(1, k * 6) * (1 - k) });
    addFx((dt, age) => {
      if (age > 0.6) return false;
      many(dt * 50, () => {
        const a = Math.random() * Math.PI * 2;
        const r = rand(0.3, 1.5);
        glow.spawn({ p: V(at.x + Math.cos(a) * r, 0.05, at.z + Math.sin(a) * r), v: V(0, rand(1.5, 3.5), 0), life: rand(0.4, 0.7),
          size: rand(0.05, 0.1), size1: 0, color: C.light, color1: C.fire });
      });
      return true;
    });
    after(0.6, () => beamStrike(at));
  }
  function beamStrike(at) {
    const outer = new THREE.Mesh(BEAM, beamMat(C.light, 0.22));
    const inner = new THREE.Mesh(BEAM, beamMat([5, 4.6, 4], 0.3));
    outer.position.copy(at);
    inner.position.copy(at);
    outer.scale.set(0.001, 1, 0.001);
    inner.scale.set(0.001, 1, 0.001);
    scene.add(outer, inner);
    const lt = holdLight([1, 0.85, 0.55], 4, 10);
    if (lt) lt.position.set(at.x, 2, at.z);
    const mid = V(at.x, 1, at.z);
    flash(mid, [1, 0.8, 0.5], 6, 0.5);
    ctx.shake(0.55);
    ctx.hitStop(0.07);
    shockwave(at, C.light, 3.2, 0.5);
    after(0.08, () => shockwave(at, C.fire, 2.4, 0.6));
    decal(scorchTex, at, 3, [1, 1, 1], 5, { blending: THREE.NormalBlending });
    decal(glowTex, at, 3.2, [0.9, 0.35, 0.08], 2.5);   // the ground glows molten
    burst(60, () => {
      const a = Math.random() * Math.PI * 2;
      glow.spawn({ p: V(at.x, 0.1, at.z), v: V(Math.cos(a) * rand(4, 9), rand(0.5, 2.5), Math.sin(a) * rand(4, 9)), life: rand(0.3, 0.7),
        size: rand(0.05, 0.1), size1: 0, color: C.fireHot, color1: C.ember, drag: 2.5, grav: 6 });
    });
    area(mid, 2.0, 55, 5);
    const DUR = 1.0;
    addFx((dt, age) => {
      const k = age / DUR;
      if (k >= 1) {
        drop(outer);
        drop(inner);
        release(lt);
        return false;
      }
      const w = age < 0.08 ? easeOut(age / 0.08) * 1.25 : (k < 0.8 ? 1 + 0.06 * Math.sin(age * 40) : Math.max(0.001, 1 - (k - 0.8) / 0.2));
      outer.scale.set(0.6 * w, 1, 0.6 * w);
      inner.scale.set(0.2 * w, 1, 0.2 * w);
      outer.material.uniforms.uTime.value = inner.material.uniforms.uTime.value = T;
      if (lt) lt.intensity = 4 * w;
      many(dt * 70 * w, () => {
        const a = Math.random() * Math.PI * 2;
        const r = rand(0, 0.7);
        glow.spawn({ p: V(at.x + Math.cos(a) * r, rand(0, 0.5), at.z + Math.sin(a) * r), v: V(Math.cos(a) * rand(0.5, 1.5), rand(3, 7), Math.sin(a) * rand(0.5, 1.5)),
          life: rand(0.5, 1), size: rand(0.08, 0.2), size1: 0.02, color: C.fireHot, color1: C.ember, turb: 4, drag: 0.6 });
      });
      many(dt * 12, () => puff(V(at.x + rand(-1, 1), 0.2, at.z + rand(-1, 1)), V(0, rand(1, 2), 0), [0.06, 0.05, 0.045], 0.6, 1.8, 0.4));
      return true;
    });
  }

  // =====================================================================================
  // FORTUNE
  // =====================================================================================
  let luck = 0;
  function addLuck(n) {
    luck = Math.min(100, luck + n);
    ctx.onLuck(luck);
  }

  // five spinning gold coins fan out in a narrow spread, each flying straight. Each hit has a chance to be Lucky
  // (more Luck, more often). Close up most of the fan lands on one enemy; far away the coins spread out.
  function gildedVolley(aim) {
    const fwd = flatDir(aim);
    const { range, half } = CLASSES.fortune.skills.q.aim;
    const base = Math.atan2(fwd.x, fwd.z);
    castFlash(ctx.castPoint(), [C.gold, C.goldWhite]);
    for (let i = 0; i < 5; i++) {
      after(i * 0.055, () => {
        const a = base + ((i - 2) / 2) * half;
        const coin = new THREE.Mesh(COIN, goldMat);
        coin.scale.setScalar(0.12);
        scene.add(coin);
        shot({
          from: ctx.castPoint(), dir: V(Math.sin(a), 0, Math.cos(a)), speed: 22, range, radius: 0.2, arc: rand(0.2, 0.5),
          onStep(p, dir, dt) {
            coin.position.copy(p);
            coin.rotation.x += dt * 22;
            coin.rotation.y += dt * 9;
            many(dt * 90, () => glow.spawn({ p: p.clone().add(rsphere(0.03)), v: rsphere(0.2), life: rand(0.2, 0.4), size: rand(0.05, 0.09), size1: 0,
              color: C.gold, color1: C.goldDeep, drag: 2 }));
          },
          onHit(p, e) {
            scene.remove(coin);
            coinHit(p, e);
          },
        });
      });
    }
  }
  function coinHit(p, e) {
    const lucky = Math.random() < 0.1 + luck * 0.004;
    burst(lucky ? 50 : 14, () => glow.spawn({ p: p.clone(), v: rsphere(rand(1.5, lucky ? 6 : 3.5)), life: rand(0.25, 0.55), size: rand(0.04, 0.1), size1: 0,
      color: C.gold, color1: C.goldDeep, drag: 2.5, grav: 4 }));
    if (lucky) {
      flash(p, [1, 0.75, 0.3], 6, 0.3);
      shockwave(groundOf(p), C.gold, 1.6, 0.35);
      ctx.shake(0.12);
      ctx.label(p.clone().add(V(0, 0.9, 0)), 'Lucky', '#e2c06a');
    }
    if (e && ctx.isAlive(e)) {
      strike(e, 7, ctx.heroPos(), lucky ? 1.6 : 0.5, lucky ? 2.5 : 1);
      addLuck(lucky ? 1 : 3);
    } else {
      area(p, 0.8, 7, 0.8);
    }
  }

  // molten gold drawn into the hand while a ring of coins turns, then a beam that gilds what it hits:
  // the target is cast in gold for a moment (held in place), then the gold flakes off.
  function midasRay(aim) {
    const dir = flatDir(aim);
    const side = V(-dir.z, 0, dir.x);
    const lt = holdLight([1, 0.75, 0.3], 1, 7);
    const ring = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(COIN, goldMat);
      m.scale.setScalar(0.07);
      m.quaternion.setFromUnitVectors(UP, dir);
      scene.add(m);
      ring.push(m);
    }
    const CHARGE = 0.45;
    addFx((dt, age) => {
      const c = ctx.castPoint();
      if (lt) {
        lt.position.copy(c);
        lt.intensity = 1 + age * 8;
      }
      const r = lerp(0.6, 0.22, age / CHARGE);
      ring.forEach((m, i) => {
        const a = (i / 8) * Math.PI * 2 + age * 6;
        m.position.copy(c).addScaledVector(side, Math.cos(a) * r).add(V(0, Math.sin(a) * r, 0)).addScaledVector(dir, 0.15);
      });
      many(dt * 120, () => {
        const from = c.clone().add(rsphere(rand(0.8, 1.3)));
        glow.spawn({ p: from, v: c.clone().sub(from).multiplyScalar(3), life: 0.32, size: rand(0.04, 0.08), size1: 0.02, color: C.gold, color1: C.goldWhite });
      });
      if (age >= CHARGE) {
        ring.forEach(m => scene.remove(m));
        release(lt);
        fireMidas(dir);
        return false;
      }
      return true;
    });
  }
  function fireMidas(dir) {
    const start = ctx.castPoint();
    const { e, end } = firstAlong(start, dir, CLASSES.fortune.skills.w.aim.range);
    const outer = new Ribbon(24, C.gold, 1.2);
    const inner = new Ribbon(24, C.goldWhite, 2.5);
    const lt = holdLight([1, 0.75, 0.3], 6, 9);
    ctx.shake(0.2);
    ctx.recoil(1.4);
    flash(start, [1, 0.8, 0.4], 5, 0.2);
    let hitDone = false;
    const DUR = 0.55;
    const pts = [];
    addFx((dt, age) => {
      const k = age / DUR;
      if (k >= 1) {
        outer.dispose();
        inner.dispose();
        release(lt);
        return false;
      }
      const s = ctx.castPoint();
      if (e && ctx.isAlive(e)) end.copy(ctx.centerOf(e));
      pts.length = 0;
      for (let i = 0; i < 24; i++) {
        const u = i / 23;
        pts.push(s.clone().lerp(end, u).add(V(0, Math.sin(u * 20 - age * 40) * 0.015, 0)));
      }
      const w = age < 0.06 ? age / 0.06 : 1 - Math.max(0, (k - 0.6) / 0.4);
      outer.set(pts, 0.22 * w * (1 + 0.1 * Math.sin(age * 60)));
      inner.set(pts, 0.07 * w);
      if (lt) {
        lt.position.lerpVectors(s, end, 0.5);
        lt.intensity = 6 * w;
      }
      many(dt * 150 * w, () => glow.spawn({ p: s.clone().lerp(end, Math.random()).add(rsphere(0.12)), v: rsphere(0.6).add(V(0, 0.5, 0)), life: rand(0.3, 0.6),
        size: rand(0.04, 0.09), size1: 0, color: C.gold, color1: C.goldDeep, drag: 1.5, grav: 2 }));
      many(dt * 40, () => glow.spawn({ p: end.clone(), v: rsphere(rand(2, 5)), life: rand(0.2, 0.4), size: rand(0.05, 0.1), size1: 0,
        color: C.goldWhite, color1: C.goldDeep, drag: 2, grav: 5 }));
      if (!hitDone && age > 0.06) {
        hitDone = true;
        flash(end, [1, 0.75, 0.3], 8, 0.4);
        shockwave(groundOf(end), C.gold, 2.2, 0.45);
        ctx.hitStop(0.06);
        coinShower(end.clone(), 10, 3.5, 2.5);
        if (e && ctx.isAlive(e)) {
          strike(e, 38, start, 2.5);
          addLuck(12);
          if (ctx.isAlive(e)) gild(e, 1.6);
        } else {
          area(end, 1.4, 30, 3);
        }
      }
      return true;
    });
  }
  function gild(e, dur) {
    ctx.stun(e, dur);
    const undo = ctx.overrideMaterial(e, goldMat);
    addFx((dt, age) => {
      const b = ctx.bodyOf(e);
      if (age > dur || !ctx.isAlive(e)) {
        undo();
        burst(36, () => glow.spawn({ p: bodyPoint(b), v: V(rand(-1.5, 1.5), rand(0.5, 2), rand(-1.5, 1.5)), life: rand(0.5, 0.9), size: rand(0.04, 0.08),
          size1: 0, color: C.gold, color1: C.goldDeep, grav: 6 }));
        return false;
      }
      many(dt * 30, () => glow.spawn({ p: bodyPoint(b), v: V(0, rand(-0.3, 0.1), 0), life: rand(0.3, 0.6), size: rand(0.04, 0.08), size1: 0.01,
        color: C.goldWhite, color1: C.goldDeep }));
      return true;
    });
  }

  // the Orrery: brass rings of an astrolabe appear over the target and spin, then lock into line.
  // What they reveal depends on Luck: Golden Ruin (rare, huge), Starfall (common), or Tarnish (a dud, rarer with Luck).
  function orrery(aim) {
    const at = clampAim(aim, CLASSES.fortune.skills.r.aim.range);
    const spent = luck;
    luck = 0;
    ctx.onLuck(0);
    const pRuin = Math.min(0.6, 0.12 + spent * 0.005);
    const pTarnish = Math.max(0.05, 0.35 - spent * 0.003);
    const r = Math.random();
    const outcome = r < pRuin ? 'ruin' : r < pRuin + pTarnish ? 'tarnish' : 'starfall';
    const coreCol = { ruin: C.goldWhite, starfall: [2.2, 2.6, 3.6], tarnish: [0.6, 0.5, 0.35] }[outcome].map(c => c * 0.6);
    castFlash(ctx.castPoint(), [C.gold]);
    const g = new THREE.Group();
    g.position.set(at.x, 3.1, at.z);
    const rings = [1.0, 0.8, 0.6].map((s, i) => {
      const m = new THREE.Mesh(TORUS, brassMat);
      m.scale.setScalar(s);
      m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
      m.userData.spin = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(8 + i * 3);
      g.add(m);
      return m;
    });
    const core = glowBall([1.6, 1.3, 0.9], 0.07, 0.7);
    g.add(core);
    g.scale.setScalar(0.001);
    scene.add(g);
    decal(runeTex, at, 3.0, [1.25, 1.1, 0.8], 2.2, { spin: -0.5, curve: k => Math.min(1, k * 5) * (1 - k * k) });   // pale brass, off the MID gold
    const lt = holdLight([1, 0.8, 0.45], 1.5, 8);
    if (lt) lt.position.copy(g.position);
    const LOCK = 1.6;
    addFx((dt, age) => {
      g.scale.setScalar(easeBack(Math.min(1, age / 0.3)));
      if (age < LOCK) {
        const slow = Math.pow(1 - age / LOCK, 2);
        rings.forEach(m => {
          m.rotation.x += m.userData.spin.x * slow * dt;
          m.rotation.y += m.userData.spin.y * slow * dt;
          m.rotation.z += m.userData.spin.z * slow * dt;
        });
        many(dt * 40, () => glow.spawn({ p: g.position.clone().add(rsphere(rand(0.6, 1.1))), v: rsphere(0.3), life: rand(0.3, 0.6), size: rand(0.03, 0.06),
          size1: 0, color: C.gold }));
      } else {
        // the rings snap into line, facing you, and the core shows what fortune chose
        const q = camera.quaternion;
        rings.forEach(m => m.quaternion.slerp(q, Math.min(1, dt * 18)));
        if (!g.userData.locked) {
          g.userData.locked = true;
          core.children[1].material.color.setRGB(...coreCol);   // [dark, core, hot, halo]: see glowBall
          core.children[2].material.color.setRGB(...coreCol.map(c => c * 0.75));
          core.children[3].material.color.setRGB(...coreCol.map(c => c * 0.45));
          core.scale.setScalar(1.5);
          flash(g.position, outcome === 'tarnish' ? [0.6, 0.5, 0.4] : [1, 0.85, 0.5], 6, 0.3);
          ctx.label(g.position.clone().add(V(0, 1.4, 0)), { ruin: 'Golden Ruin', starfall: 'Starfall', tarnish: 'Tarnished' }[outcome],
            outcome === 'tarnish' ? '#8d8676' : '#e2c06a');
        }
      }
      if (age >= LOCK + 0.45) {
        drop(g);
        release(lt);
        if (outcome === 'ruin') goldenRuin(at);
        else if (outcome === 'starfall') starfall(at);
        else tarnish(at);
        return false;
      }
      return true;
    });
  }
  function goldenRuin(at) {
    const mid = V(at.x, 1, at.z);
    const pillar = new THREE.Mesh(BEAM, beamMat(C.gold, 0.5));
    pillar.position.copy(at);
    scene.add(pillar);
    const lt = holdLight([1, 0.75, 0.3], 12, 14);
    if (lt) lt.position.set(at.x, 2, at.z);
    ctx.shake(0.7);
    ctx.hitStop(0.1);
    flash(mid, [1, 0.8, 0.4], 12, 0.8, 14);
    shockwave(at, C.gold, 4.2, 0.7);
    after(0.1, () => shockwave(at, C.goldWhite, 3, 0.5));
    decal(glowTex, at, 5, [2, 1.1, 0.25], 3);
    decal(scorchTex, at, 4, [1, 1, 1], 6, { blending: THREE.NormalBlending });
    coinShower(V(at.x, 0.6, at.z), 40, 7, 4.5);
    burst(160, () => glow.spawn({ p: V(at.x, 0.3, at.z), v: V(rand(-5, 5), rand(4, 11), rand(-5, 5)), life: rand(0.6, 1.3), size: rand(0.06, 0.14),
      size1: 0.02, color: C.goldWhite, color1: C.goldDeep, grav: 9, drag: 0.4 }));   // molten droplets
    area(mid, 3.2, 90, 7);
    addFx((dt, age) => {
      const k = age / 0.9;
      if (k >= 1) {
        drop(pillar);
        release(lt);
        return false;
      }
      const w = age < 0.08 ? easeOut(age / 0.08) * 1.3 : Math.max(0.001, 1 - easeIn(k));
      pillar.scale.set(1.3 * w, 1, 1.3 * w);
      pillar.material.uniforms.uTime.value = T;
      if (lt) lt.intensity = 12 * w;
      return true;
    });
  }
  function starfall(at) {
    for (let i = 0; i < 7; i++) {
      after(i * 0.14 + rand(0, 0.05), () => {
        const a = Math.random() * Math.PI * 2;
        const d = i === 0 ? 0 : rand(0.6, 2.4);
        const hit = V(at.x + Math.cos(a) * d, 0.1, at.z + Math.sin(a) * d);
        const from = hit.clone().add(V(-3.5, 13, -2.5));
        const m = glowBall([3, 3.2, 4], 0.09, 0.9);
        const trail = new Ribbon(12, [1.6, 1.4, 1.0], 1.4);
        const hist = [];
        fly({
          from, speed: 26, arc: 0,
          to: () => hit,
          onStep(p, dir, dt) {
            m.position.copy(p);
            hist.unshift(p.clone());
            if (hist.length > 12) hist.pop();
            trail.set(hist, u => 0.07 * (1 - u));
            many(dt * 80, () => glow.spawn({ p: p.clone(), v: rsphere(0.5), life: rand(0.2, 0.45), size: rand(0.05, 0.1), size1: 0, color: C.gold, color1: C.goldDeep }));
          },
          onHit(p) {
            drop(m);
            trail.dispose();
            flash(p.clone().setY(0.6), [0.9, 0.85, 1], 5, 0.25);
            shockwave(p, [2, 1.8, 1.4], 1.5, 0.35);
            decal(scorchTex, p, 1.3, [1, 1, 1], 3, { blending: THREE.NormalBlending });
            burst(30, () => spark(p.clone(), V(rand(-3, 3), rand(1, 5), rand(-3, 3)), C.gold, 0.5));
            burst(6, () => puff(p.clone(), V(rand(-1, 1), rand(0.5, 1.5), rand(-1, 1)), [0.1, 0.09, 0.08], 0.4, 1.2, 0.5));
            ctx.shake(0.15);
            area(V(p.x, 1, p.z), 1.3, 18, 3);
          },
        });
      });
    }
  }
  function tarnish(at) {
    const mid = V(at.x, 1, at.z);
    flash(mid, [0.6, 0.5, 0.4], 2, 0.3);
    shockwave(at, [0.9, 0.75, 0.45], 1.4, 0.4);
    burst(12, () => puff(mid.clone().add(rsphere(0.3)), rsphere(1.2), [0.25, 0.22, 0.18], 0.4, 1.4, 0.5));
    burst(20, () => glow.spawn({ p: mid.clone(), v: rsphere(rand(1, 3)), life: rand(0.3, 0.6), size: rand(0.03, 0.06), size1: 0, color: [0.9, 0.7, 0.35], grav: 5 }));
    area(mid, 1.5, 12, 1);
  }

  // =====================================================================================
  // MIRROR
  // =====================================================================================
  let borrowed = null;   // the last spell the Ward threw back; it powers up the next Prism Lance

  // seven hexagonal panes of mirror glass fly in and lock into a curved shield in front of you.
  // Enemy spells that touch it stop dead, turn to silver and fly back at the nearest enemy. When it expires the panes
  // are flung forward as shards.
  function mirrorWard(aim) {
    const dir = flatDir(aim);
    const side = V(-dir.z, 0, dir.x);
    const slots = [[0, 0], [0.62, 0.36], [0.62, -0.36], [-0.62, 0.36], [-0.62, -0.36], [0, 0.72], [0, -0.72]];
    const panes = slots.map(([x, y]) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(HEXG, mirrorMat);
      const edge = new THREE.Mesh(HEXRING, addMat(C.silver, 0.85));
      // a faint cold sheen across the glass, so the panes read as glass even where they reflect only night sky
      const sheen = new THREE.Mesh(HEXG, addMat([0.35, 0.42, 0.5], 0.5));
      sheen.position.z = 0.002;
      g.add(sheen);
      edge.position.z = 0.004;
      g.add(m, edge);
      g.scale.setScalar(0.36);
      g.position.copy(ctx.heroPos()).add(rsphere(2.2)).setY(rand(0.5, 2));
      scene.add(g);
      return { g, edge, x, y, from: g.position.clone(), wob: 0, spin: rand(-8, 8) };
    });
    const center = V();
    const tmp = V();
    const n = V();
    const DUR = 1.6;
    const FORM = 0.24;
    flash(ctx.castPoint(), [0.8, 0.9, 1], 3, 0.3);
    addFx((dt, age) => {
      center.copy(ctx.heroPos()).addScaledVector(dir, 1.05).setY(1.15);
      const f = easeOut(Math.min(1, age / FORM));
      for (const p of panes) {
        const r2 = p.x * p.x + p.y * p.y;
        tmp.copy(center).addScaledVector(side, p.x * 0.85).add(V(0, p.y * 0.85, 0)).addScaledVector(dir, -r2 * 0.3 + p.wob * 0.08);
        p.g.position.lerpVectors(p.from, tmp, f);
        n.copy(dir).addScaledVector(side, p.x * 0.35).add(V(0, p.y * 0.35, 0)).normalize();
        p.g.quaternion.setFromUnitVectors(V(0, 0, 1), n);
        p.g.rotateZ(p.spin * (1 - f));
        p.wob *= Math.exp(-dt * 10);
        p.edge.material.opacity = Math.max(0.8, p.edge.material.opacity - dt * 3);
      }
      if (age > FORM * 0.5) {
        // catch enemy spells: anything that reaches the glass in front of you
        for (let i = ctx.orbs.length - 1; i >= 0; i--) {
          const o = ctx.orbs[i];
          const op = o.mesh.position;
          const rel = op.clone().sub(ctx.heroPos());
          if (op.distanceTo(center) < 1.4 && rel.x * dir.x + rel.z * dir.z > 0.3) {
            ctx.orbs.splice(i, 1);
            scene.remove(o.mesh);
            reflect(op.clone(), o, panes);
          }
        }
      }
      if (age >= DUR) {
        // fling the panes forward as shards
        ctx.recoil(0.6);
        burst(30, () => glow.spawn({ p: center.clone().add(rsphere(0.6)), v: dir.clone().multiplyScalar(rand(3, 7)).add(rsphere(1.5)), life: rand(0.2, 0.45),
          size: rand(0.03, 0.07), size1: 0, color: C.silver, drag: 2 }));
        const flung = panes.map(p => ({ ...p, v: dir.clone().addScaledVector(side, p.x * 0.8).add(V(0, p.y * 0.5 + 0.5, 0)).normalize().multiplyScalar(rand(7, 10)),
          rs: rsphere(14) }));
        for (const e of ctx.enemiesNear(center, 5)) {
          const rel = ctx.centerOf(e).sub(ctx.heroPos());
          if (rel.x * dir.x + rel.z * dir.z > 0) strike(e, 16, ctx.heroPos(), 2.5);
        }
        addFx((dt2, a2) => {
          for (const p of flung) {
            p.v.y -= 6 * dt2;
            p.g.position.addScaledVector(p.v, dt2);
            p.g.rotation.x += p.rs.x * dt2;
            p.g.rotation.y += p.rs.y * dt2;
            p.g.scale.multiplyScalar(Math.exp(-dt2 * 3));
            if (Math.random() < 0.3) glow.spawn({ p: p.g.position.clone(), v: rsphere(0.3), life: 0.25, size: 0.06, size1: 0, color: C.silver });
          }
          if (a2 > 0.55) {
            flung.forEach(p => drop(p.g));
            return false;
          }
          return true;
        });
        return false;
      }
      return true;
    });
  }
  function reflect(p, orb, panes) {
    ctx.hitStop(0.09);
    ctx.shake(0.18);
    flash(p, [0.8, 0.9, 1], 6, 0.3);
    panes.forEach((pn) => { pn.wob = 1; pn.edge.material.opacity = 1; });
    const ripple = new THREE.Sprite(spriteMat(ringTex, C.silver));
    ripple.position.copy(p);
    scene.add(ripple);
    addFx((dt, age) => {
      ripple.scale.setScalar(0.3 + age * 6);
      ripple.material.opacity = 1 - age / 0.35;
      if (age > 0.35) {
        drop(ripple);
        return false;
      }
      return true;
    });
    burst(30, () => glow.spawn({ p: p.clone(), v: rsphere(rand(1.5, 4)), life: rand(0.2, 0.4), size: rand(0.03, 0.07), size1: 0, color: C.silver, drag: 2 }));
    borrowed = { color: orb.color, damage: orb.damage };
    ctx.label(ctx.heroPos().clone().add(V(0, 2.4, 0)), 'Reflected', '#c9d6e3');
    // the spell hangs in the glass for a beat, turns silver, then goes back the way it came
    const silver = glowBall(C.silver, 0.12, 1.2);
    silver.position.copy(p);
    const shards = [0, 1, 2, 3, 4, 5].map(() => {
      const m = new THREE.Mesh(HEXG, mirrorMat);
      m.scale.setScalar(0.06);
      scene.add(m);
      return m;
    });
    // thrown straight back the way it came (a skillshot too: whoever stands on that line takes it)
    const back = V(-orb.vx, 0, -orb.vz).normalize();
    const HOLD = 0.22;
    let started = false;
    addFx((dt, age) => {
      shards.forEach((m, i) => {
        const a = (i / 6) * Math.PI * 2 + age * 9;
        m.position.copy(silver.position).add(V(Math.cos(a) * 0.32, Math.sin(a * 0.7) * 0.12, Math.sin(a) * 0.32));
        m.lookAt(camera.position);
      });
      silver.scale.setScalar(1 + Math.min(1, age / HOLD) * 0.5);
      if (age < HOLD) return true;
      if (!started) {
        started = true;
        shot({
          from: silver.position.clone(), dir: back, speed: 17, range: 14, radius: 0.35,
          onStep(pp, dir, dt2) {
            silver.position.copy(pp);
            many(dt2 * 100, () => glow.spawn({ p: pp.clone().add(rsphere(0.05)), v: rsphere(0.3).addScaledVector(dir, -1), life: rand(0.2, 0.4), size: rand(0.05, 0.1),
              size1: 0, color: C.silver, color1: [0.6, 0.35, 1.2] }));
          },
          onHit(pp, e) {
            drop(silver);
            shards.forEach(m => scene.remove(m));
            started = 'done';
            flash(pp, [0.75, 0.8, 1], 7, 0.35);
            shockwave(groundOf(pp), C.silver, 2, 0.4);
            burst(60, () => glow.spawn({ p: pp.clone(), v: rsphere(rand(2, 6)), life: rand(0.25, 0.5), size: rand(0.05, 0.1), size1: 0,
              color: C.silver, color1: [0.6, 0.35, 1.2], drag: 2.5 }));
            ctx.shake(0.25);
            if (e && ctx.isAlive(e)) strike(e, orb.damage * 2.5, pp.clone().sub(back), 3.5);
            else area(pp, 1.2, orb.damage * 2, 2.5);
          },
        });
      }
      return started !== 'done';
    });
  }

  // blink to the cursor and leave a mirror-glass copy of yourself behind. The copy holds for a moment, then shatters
  // into shards that cut everything around it.
  function glassStep(aim) {
    const from = ctx.heroPos().clone();
    let to = V(aim.x, 0, aim.z);
    const d = to.distanceTo(from);
    if (d > 7) to = from.clone().lerp(to, 7 / d);
    to = ctx.walkable(to);
    const ghost = ctx.heroClone(ghostMat);
    ctx.moveHero(to);
    flash(from.clone().setY(1), [0.8, 0.9, 1], 4, 0.3);
    flash(V(to.x, 1, to.z), [0.8, 0.9, 1], 3, 0.25);
    for (let i = 0; i < 24; i++) {
      const u = i / 23;
      const p = from.clone().lerp(to, u).setY(rand(0.3, 1.7));
      glow.spawn({ p, v: rsphere(0.4), life: rand(0.25, 0.5), size: rand(0.04, 0.09), size1: 0, color: C.silver, drag: 2 });
    }
    burst(14, () => glow.spawn({ p: V(to.x, rand(0.2, 1.8), to.z), v: rsphere(1.5), life: rand(0.2, 0.4), size: rand(0.04, 0.08), size1: 0, color: C.silver, drag: 3 }));
    addFx((dt, age) => {
      ghostMat.opacity = 0.75 + Math.sin(age * 30) * 0.08;
      if (age < 0.6) return true;
      drop(ghost);
      ghostMat.opacity = 0.85;
      const c = from.clone().setY(1);
      flash(c, [0.8, 0.9, 1], 6, 0.35);
      shockwave(from, C.silver, 2.3, 0.45);
      ctx.shake(0.2);
      ctx.hitStop(0.04);
      const shards = [];
      burst(26, () => {
        const m = new THREE.Mesh(HEXG, mirrorMat);
        m.scale.setScalar(rand(0.04, 0.1));
        m.position.set(from.x + rand(-0.25, 0.25), rand(0.2, 1.8), from.z + rand(-0.25, 0.25));
        m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
        scene.add(m);
        const out = m.position.clone().sub(c).setY(0).normalize();
        shards.push({ m, v: out.multiplyScalar(rand(3, 7)).add(V(0, rand(1, 4), 0)), rs: rsphere(15) });
      });
      burst(40, () => glow.spawn({ p: c.clone().add(rsphere(0.5)), v: rsphere(rand(2, 5)), life: rand(0.2, 0.45), size: rand(0.03, 0.07), size1: 0, color: C.silver, drag: 2 }));
      area(c, 2.2, 22, 3);
      addFx((dt2, a2) => {
        for (const s of shards) {
          s.v.y -= 9.8 * dt2;
          s.m.position.addScaledVector(s.v, dt2);
          if (s.m.position.y < 0.02) {
            s.m.position.y = 0.02;
            s.v.multiplyScalar(0.35);
            s.v.y = Math.abs(s.v.y);
            s.rs.multiplyScalar(0.3);
          }
          s.m.rotation.x += s.rs.x * dt2;
          s.m.rotation.y += s.rs.y * dt2;
          if (a2 > 1.2) s.m.scale.multiplyScalar(Math.exp(-dt2 * 5));
        }
        if (a2 > 1.8) {
          shards.forEach(s => scene.remove(s.m));
          return false;
        }
        return true;
      });
      return false;
    });
  }

  // a spinning crystal forms in front of you and gathers light; a white beam lances out, and where it hits it
  // splits into fainter refracted beams that find the enemies nearby. A reflected spell (Ward) powers it up.
  function prismLance(aim) {
    const dir = flatDir(aim);
    const prism = new THREE.Mesh(OCTA, mirrorMat);
    prism.scale.set(0.13, 0.24, 0.13);
    scene.add(prism);
    const lt = holdLight([0.85, 0.9, 1], 1, 6);
    const boosted = borrowed;
    borrowed = null;
    const CHARGE = 0.3;
    addFx((dt, age) => {
      const c = ctx.castPoint().addScaledVector(dir, 0.45);
      prism.position.copy(c);
      prism.rotation.y += dt * 9;
      if (lt) {
        lt.position.copy(c);
        lt.intensity = 1 + age * 10;
      }
      many(dt * 100, () => {
        const f = c.clone().add(rsphere(rand(0.7, 1.1)));
        glow.spawn({ p: f, v: c.clone().sub(f).multiplyScalar(3.2), life: 0.3, size: rand(0.03, 0.07), size1: 0.01, color: C.silver,
          color1: boosted ? [1.4, 0.5, 1.8] : [3, 3, 3.2] });
      });
      if (age < CHARGE) return true;
      release(lt);
      fireLance(c.clone(), dir, prism, boosted);
      return false;
    });
  }
  function fireLance(start, dir, prism, boosted) {
    const { e, end } = firstAlong(start, dir, CLASSES.mirror.skills.r.aim.range);
    const main = new Ribbon(2, [2.2, 2.4, 2.8], 2.6);
    const splits = [];
    const spectral = [[2.4, 1.3, 1.1], [1.3, 2.3, 1.4], [1.2, 1.5, 2.8], [2.2, 2.0, 1.0]];
    const lt = holdLight([0.85, 0.9, 1], 7, 10);
    ctx.recoil(1.3);
    ctx.shake(0.22);
    flash(start, [0.85, 0.9, 1], 6, 0.25);
    const mult = boosted ? 1.6 : 1;
    if (boosted) ctx.label(start.clone().add(V(0, 1, 0)), 'Borrowed power', '#c9b6e8');
    let didHit = false;
    const DUR = 0.55;
    addFx((dt, age) => {
      const k = age / DUR;
      const w = age < 0.05 ? age / 0.05 : 1 - Math.max(0, (k - 0.55) / 0.45);
      prism.rotation.y += dt * 20;
      if (k >= 1) {
        main.dispose();
        splits.forEach(s => s.r.dispose());
        release(lt);
        drop(prism);
        return false;
      }
      if (e && ctx.isAlive(e)) end.copy(ctx.centerOf(e));
      main.set([start, end], 0.1 * w * (1 + 0.15 * Math.sin(age * 70)));
      if (lt) {
        lt.position.lerpVectors(start, end, 0.5);
        lt.intensity = 7 * w;
      }
      if (!didHit && age > 0.05) {
        didHit = true;
        ctx.hitStop(0.05);
        flash(end, [0.9, 0.9, 1], 7, 0.3);
        shockwave(groundOf(end), C.silver, 1.8, 0.4);
        if (e && ctx.isAlive(e)) strike(e, 30, start, 3, mult);
        else area(end, 1.2, 20, 2, mult);
        // refract: up to four beams to the enemies nearby, or fanned out when there are none
        const others = ctx.enemiesNear(end, 7).filter(x => x !== e).slice(0, 4);
        for (let i = 0; i < 4; i++) {
          const o = others[i];
          const a = Math.atan2(dir.x, dir.z) + (i - 1.5) * 0.45;
          const tip = o ? ctx.centerOf(o) : end.clone().add(V(Math.sin(a) * 4, -0.3, Math.cos(a) * 4));
          splits.push({ r: new Ribbon(2, spectral[i], 1.6), o, tip });
          if (o) strike(o, 15, end, 2, mult);
        }
        burst(50, () => glow.spawn({ p: end.clone(), v: rsphere(rand(2, 5)), life: rand(0.25, 0.5), size: rand(0.04, 0.09), size1: 0,
          color: C.silver, color1: spectral[Math.floor(Math.random() * 4)], drag: 2 }));
      }
      for (const s of splits) {
        if (s.o && ctx.isAlive(s.o)) s.tip.copy(ctx.centerOf(s.o));
        s.r.set([end, s.tip], 0.045 * w);
        many(dt * 25 * w, () => glow.spawn({ p: end.clone().lerp(s.tip, Math.random()), v: rsphere(0.3), life: 0.3, size: 0.06, size1: 0, color: s.r.mat.uniforms.uColor.value.toArray() }));
      }
      many(dt * 60 * w, () => glow.spawn({ p: start.clone().lerp(end, Math.random()), v: rsphere(0.3), life: rand(0.2, 0.4), size: rand(0.04, 0.07), size1: 0, color: C.silver }));
      return true;
    });
  }

  // Stormbrand in two new looks for a side-by-side test (stormfx.js): 'pro' and 'ink'; 'current' is the one above
  const storm = createStormVariants({ scene, camera, renderer, ctx, addFx, after, flash, holdLight, release, tint, decal, shockwave,
    scorchTex, glowTex, glow, spark, puff, many, burst, boltPath, fly, shot, flatDir, strike, area, targetNear, aimPoint, bodyPoint, drop, C, groundOf,
    range: CLASSES.elementalist.skills.q.aim.range });
  let look = 'current';
  const SPELLS = {
    elementalist: { q: aim => (look === 'current' ? stormbrand(aim) : storm[look](aim)), w: glacialArc, r: eclipse, t: steamburst, g: solarLance },
    fortune: { q: gildedVolley, w: midasRay, r: orrery },
    mirror: { q: mirrorWard, w: glassStep, r: prismLance },
  };
  const _buf = new THREE.Vector2();
  return {
    // one of every material the spells create on the fly, so main.js can compile their shaders during loading
    // (Dan's playtest 12/09: the first Eclipse froze the screen while its shaders were built mid-fight)
    warmupGroup() {
      const g = new THREE.Group();
      const add = m => { g.add(m); return m; };
      add(new THREE.Mesh(PLANE, coronaMat(C.light)));
      add(new THREE.Mesh(BEAM, beamMat(C.light, 0.2)));
      add(new THREE.Mesh(SPH, rimMat(C.shadowRim, 2)));
      add(new THREE.Mesh(SPH, addMat(C.fire)));
      add(new THREE.Sprite(spriteMat(glowTex, C.fire)));
      add(new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
      add(new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, toneMapped: false })));
      for (const m of [iceMat, goldMat, brassMat, mirrorMat, ghostMat]) add(new THREE.Mesh(OCTA, m));
      // and the ink look's versions of the same pieces
      add(new THREE.Mesh(BEAM, beamMat(C.light, 0.2, true)));
      add(new THREE.Mesh(SPH, rimMat(C.shadowRim, 2, true)));
      add(new THREE.Mesh(SPH, addMat(C.fire, 1, true)));
      add(new THREE.Sprite(spriteMat(glowTex, C.fire, true)));
      add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x050408, transparent: true, alphaTest: 0.2, depthWrite: false, fog: false })));
      add(new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, toneMapped: false, alphaTest: 0.3 })));
      add(new THREE.Points(glow.geo, glow.mats.ink));
      add(new THREE.Points(smoke.geo, smoke.mats.ink));
      for (const ink of [false, true]) {
        const r = new Ribbon(4, C.bolt, 1.5, ink);
        r.set([V(0, 0, 0), V(1, 0, 0), V(2, 0, 0), V(3, 0, 0)], 0.1);
        scene.remove(r.mesh);
        add(r.mesh);
      }
      g.traverse((o) => { o.frustumCulled = false; });
      return g;
    },
    cast(cls, key, aim) {
      const fn = SPELLS[cls] && SPELLS[cls][key];
      if (fn) fn(aim);
    },
    get luck() { return luck; },
    get look() { return look; },
    // 'ink' inks every spell (Dan 12/10); 'pro' is a Stormbrand-only test, the rest stay current under it
    set look(v) {
      look = ['pro', 'ink'].includes(v) ? v : 'current';
      glow.setInk(look === 'ink');
      smoke.setInk(look === 'ink');
    },
    update(dt) {
      T += dt;
      renderer.getDrawingBufferSize(_buf);
      scaleU.value = _buf.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      if (dt <= 0) return;
      for (let i = timers.length - 1; i >= 0; i--) {
        if (timers[i].at <= T) {
          const t = timers.splice(i, 1)[0];
          t.fn();
        }
      }
      for (let i = fx.length - 1; i >= 0; i--) {
        if (!fx[i].update(dt, T - fx[i].t0)) fx.splice(i, 1);
      }
      glow.update(dt);
      smoke.update(dt);
      for (const s of lights) {
        if (!s.held && s.dur) {
          const k = (T - s.t0) / s.dur;
          s.l.intensity = k >= 1 ? 0 : s.i0 * (1 - k) * (1 - k);
          if (k >= 1) s.dur = 0;
        }
      }
    },
  };
}
