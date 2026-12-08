// Stormbrand (Fire + Lightning) drawn two new ways for a side-by-side look test (Dan 12/08); 'current' stays in spells.js.
//  pro: aims at Path of Exile / Hades-level effects - noise-shaded fire that roils and burns away with a hot edge,
//       a fire trail, tapered branching lightning, hair-thin streak sparks, rock debris, cooling cracks, a smoke column.
//  ink: Dan's graphic style - hard-edged flat-colour fire with black outlines, inked bolts, a black-and-white impact
//       frame, manga speed lines, ink splatter and outlined smoke.
// Same damage, stun and timing as the current version, so only the look differs.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function rsphere(r = 1) {
  const u = Math.random() * 2 - 1;
  const a = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return V(Math.cos(a) * s * r, u * r, Math.sin(a) * s * r);
}

// 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT) and a 4-octave fbm built on it
const NOISE = `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
  float fbm(vec3 p) {
    float a = 0.5;
    float s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * snoise(p); p *= 2.03; a *= 0.5; }
    return s;
  }
  // heat 0..1 -> deep ember red, orange, yellow, white-hot (HDR, so the hottest part blooms)
  vec3 fireRamp(float t) {
    vec3 c = mix(vec3(0.22, 0.015, 0.0), vec3(2.0, 0.38, 0.04), smoothstep(0.0, 0.35, t));
    c = mix(c, vec3(3.2, 1.35, 0.25), smoothstep(0.35, 0.7, t));
    return mix(c, vec3(4.0, 3.2, 2.0), smoothstep(0.72, 1.0, t));
  }
`;
const UV_VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export function createStormVariants(api) {
  const { scene, camera, renderer, ctx, addFx, after, flash, holdLight, release, tint, decal, shockwave, scorchTex, glowTex, glow, spark,
    puff, many, burst, boltPath, fly, strike, area, targetNear, aimPoint, bodyPoint, drop, C, groundOf } = api;

  const PLANE = new THREE.PlaneGeometry(1, 1);
  const PLANE_UP = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);   // grows up from its base (flames)
  const BALL = new THREE.IcosahedronGeometry(1, 5);
  const ROCK = new THREE.IcosahedronGeometry(1, 0);

  // ---------- building blocks ----------
  const shader = (fragment, uniforms, { additive = true, vert = UV_VERT } = {}) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: rand(0, 20) }, uAlpha: { value: 1 }, uSeed: { value: rand(0, 50) }, ...uniforms },
    vertexShader: vert, fragmentShader: fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  // a camera-facing quad
  function billboard(mat, size, geo = PLANE, order = 8) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.setScalar(size);
    m.renderOrder = order;
    m.frustumCulled = false;
    m.onBeforeRender = () => m.quaternion.copy(camera.quaternion);
    scene.add(m);
    return m;
  }
  const remove = (m) => {
    scene.remove(m);
    m.material.dispose();
  };
  // a camera-facing strip through a list of points (bolts, trails, coils), with its own material
  const _tan = V();
  const _view = V();
  const _side = V();
  class Strip {
    constructor(max, mat, order = 7) {
      this.max = max;
      this.pos = new Float32Array(max * 6);
      this.uv = new Float32Array(max * 4);
      const idx = [];
      for (let i = 0; i < max - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      this.geo = new THREE.BufferGeometry();
      this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
      this.geo.setIndex(idx);
      this.geo.setDrawRange(0, 0);
      this.mat = mat;
      this.mesh = new THREE.Mesh(this.geo, mat);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = order;
      scene.add(this.mesh);
    }
    set(pts, width) {
      const n = Math.min(pts.length, this.max);
      if (n < 2) {
        this.geo.setDrawRange(0, 0);
        return;
      }
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const u = i / (n - 1);
        _tan.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]);
        _view.subVectors(camera.position, p);
        _side.crossVectors(_tan, _view).normalize().multiplyScalar(typeof width === 'function' ? width(u) : width);
        this.pos.set([p.x + _side.x, p.y + _side.y, p.z + _side.z, p.x - _side.x, p.y - _side.y, p.z - _side.z], i * 6);
        this.uv.set([u, 0, u, 1], i * 4);
      }
      this.geo.setDrawRange(0, (n - 1) * 6);
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.uv.needsUpdate = true;
    }
    hide() { this.geo.setDrawRange(0, 0); }
    dispose() {
      scene.remove(this.mesh);
      this.geo.dispose();
      this.mat.dispose();
    }
  }
  // a bolt with side forks: the main path plus a couple of short branches splitting off it
  function forked(a, b, rough = 0.32, forks = 2) {
    const main = boltPath(a, b, 4, rough);
    const paths = [main];
    const len = a.distanceTo(b);
    for (let f = 0; f < forks; f++) {
      const i = Math.floor(rand(0.2, 0.7) * main.length);
      const from = main[i];
      const dir = V().subVectors(b, a).normalize().add(rsphere(0.9)).normalize();
      paths.push(boltPath(from, from.clone().addScaledVector(dir, len * rand(0.2, 0.4)), 3, 0.35));
    }
    return paths;
  }
  // hair-thin glowing streaks for sparks: each is a short line from where it is back along its velocity
  class Streaks {
    constructor(max) {
      this.max = max;
      this.n = 0;
      this.p = new Float32Array(max * 3);
      this.v = new Float32Array(max * 3);
      this.c = new Float32Array(max * 3);
      this.k = new Float32Array(max * 3);   // age, life, gravity
      this.lp = new Float32Array(max * 6);
      this.lc = new Float32Array(max * 6);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(this.lp, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(this.lc, 3).setUsage(THREE.DynamicDrawUsage));
      g.setDrawRange(0, 0);
      this.geo = g;
      this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      this.lines.frustumCulled = false;
      this.lines.renderOrder = 9;
      scene.add(this.lines);
    }
    spawn(p, v, color, life = rand(0.3, 0.6), grav = 7) {
      if (this.n >= this.max) return;
      const i = this.n++;
      this.p.set([p.x, p.y, p.z], i * 3);
      this.v.set([v.x, v.y, v.z], i * 3);
      this.c.set(color, i * 3);
      this.k.set([0, life, grav], i * 3);
    }
    update(dt) {
      const { p, v, c, k, lp, lc } = this;
      for (let i = 0; i < this.n;) {
        const j = i * 3;
        k[j] += dt;
        if (k[j] >= k[j + 1]) {
          const last = --this.n;
          for (const arr of [p, v, c, k]) arr.copyWithin(j, last * 3, last * 3 + 3);
          continue;
        }
        const f = 1 - k[j] / k[j + 1];
        v[j] *= 1 - 1.6 * dt;
        v[j + 2] *= 1 - 1.6 * dt;
        v[j + 1] -= k[j + 2] * dt;
        p[j] += v[j] * dt;
        p[j + 1] += v[j + 1] * dt;
        p[j + 2] += v[j + 2] * dt;
        if (p[j + 1] < 0.02 && v[j + 1] < 0) {   // skitter along the ground
          p[j + 1] = 0.02;
          v[j + 1] *= -0.35;
        }
        const tl = 0.045;
        lp.set([p[j], p[j + 1], p[j + 2], p[j] - v[j] * tl, p[j + 1] - v[j + 1] * tl, p[j + 2] - v[j + 2] * tl], i * 6);
        lc.set([c[j] * f, c[j + 1] * f, c[j + 2] * f, 0, 0, 0], i * 6);
        i++;
      }
      this.geo.setDrawRange(0, this.n * 2);
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
    }
  }
  const streaks = new Streaks(900);
  addFx((dt) => {
    streaks.update(dt);
    return true;
  });
  const shower = (p, n, speed, colors, up = 2) => burst(n, (i) => streaks.spawn(p, rsphere(rand(speed * 0.3, speed)).add(V(0, up, 0)), colors[i % colors.length]));

  // ---------- PRO materials ----------
  // a roiling fireball shell: noise-displaced sphere, hottest where it faces you, burns away from the edges (uCut)
  const fireShell = (bright = 0.5, freq = 2.4) => shader(NOISE + `
    uniform float uTime, uCut, uBright, uFreq, uAlpha;
    varying vec3 vObj;
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      float n = fbm(vObj * uFreq + vec3(0.0, -uTime * 1.6, uTime * 0.3)) * 0.5 + 0.5;
      float facing = abs(dot(normalize(vN), normalize(vV)));
      float heat = n * 1.05 + facing * 0.3 - 0.32;
      float a = smoothstep(uCut, uCut + 0.12, heat);
      float edge = step(0.01, uCut) * a * (1.0 - smoothstep(uCut + 0.02, uCut + 0.13, heat));
      vec3 c = fireRamp(clamp(heat, 0.0, 1.0)) * a + vec3(3.4, 1.7, 0.55) * edge;
      gl_FragColor = vec4(c * uBright * uAlpha, 1.0);
    }`, { uCut: { value: 0 }, uBright: { value: bright }, uFreq: { value: freq } }, {
    vert: NOISE + `
      uniform float uTime;
      varying vec3 vObj;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float n = fbm(normal * 1.7 + vec3(0.0, -uTime * 1.3, uTime * 0.5));
        vec3 p = position + normal * n * 0.22;
        vObj = p;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }` });
  // a licking flame tongue on a quad that grows up from its base
  const proTongue = () => shader(NOISE + `
    uniform float uTime, uSeed, uAlpha;
    varying vec2 vUv;
    void main() {
      float y = vUv.y;
      float n = fbm(vec3(vUv.x * 3.0, y * 2.4 - uTime * 2.8, uSeed));
      float x = vUv.x - 0.5 + n * 0.2 * y;
      float w = 0.34 * pow(1.0 - y, 0.65);
      float body = 1.0 - abs(x) / max(w, 0.001);
      float n2 = fbm(vec3(vUv * 5.0 - vec2(0.0, uTime * 4.5), uSeed + 7.0)) * 0.5 + 0.5;
      float heat = body * 1.1 + (n2 - 0.5) * 0.6 - y * 0.4;
      heat *= smoothstep(0.0, 0.1, y);
      if (heat <= 0.0) discard;
      gl_FragColor = vec4(fireRamp(clamp(heat, 0.0, 1.0)) * smoothstep(0.0, 0.3, heat) * 0.5 * uAlpha, 1.0);
    }`);
  // the fire trail behind the projectile (u = 0 at the ball, 1 at the tail)
  const proTrail = () => shader(NOISE + `
    uniform float uTime, uAlpha;
    varying vec2 vUv;
    void main() {
      float u = vUv.x;
      float v = abs(vUv.y - 0.5) * 2.0;
      float n = fbm(vec3(u * 7.0 + uTime * 6.0, vUv.y * 2.6, uTime * 0.8)) * 0.5 + 0.5;
      float heat = (1.0 - u) * 1.15 - v * (0.85 + u * 0.5) + (n - 0.5) * 0.8;
      if (heat <= 0.0) discard;
      gl_FragColor = vec4(fireRamp(clamp(heat, 0.0, 1.0)) * smoothstep(0.0, 0.3, heat) * 0.45 * uAlpha, 1.0);
    }`);
  // lightning: a white-hot core inside a blue glow, ends fading
  const proBolt = (color = C.bolt) => shader(`
    uniform vec3 uColor;
    uniform float uAlpha;
    varying vec2 vUv;
    void main() {
      float d = abs(vUv.y - 0.5) * 2.0;
      float core = 1.0 - smoothstep(0.1, 0.26, d);
      float glowing = exp(-d * d * 4.5) * 0.5;
      float ends = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
      gl_FragColor = vec4((uColor * glowing + vec3(2.1, 2.3, 3.0) * core) * uAlpha * ends, 1.0);
    }`, { uColor: { value: new THREE.Color(...color) } });

  // ---------- INK materials (normal blending: black has to be able to cover) ----------
  // flat toon fire: white core, yellow, orange-red, then a thin black outline; the edge boils.
  // uSpike > 0 makes it a spiky manga starburst; uHole burns it out from the middle (with an inner outline)
  const inkFire = () => shader(NOISE + `
    uniform float uTime, uSeed, uAlpha, uGrow, uSpike, uHole, uSpikes;
    varying vec2 vUv;
    void main() {
      vec2 q = vUv - 0.5;
      float r = length(q) * 2.0;
      float ang = atan(q.y, q.x);
      float n = snoise(vec3(cos(ang) * 1.6, sin(ang) * 1.6, uTime * 3.0 + uSeed));
      float n2 = snoise(vec3(cos(ang) * 4.0, sin(ang) * 4.0, uTime * 5.0 + uSeed));
      float spikes = pow(abs(sin(ang * uSpikes * 0.5 + uSeed)), 6.0);
      float edge = (0.6 + n * 0.14 + n2 * 0.06 + uSpike * spikes * 0.35) * uGrow;
      float ol = 0.045;
      if (r > edge + ol || r < uHole - ol) discard;
      vec3 c;
      if (r > edge || r < uHole) c = vec3(0.0);
      else if (r > mix(uHole, edge, 0.72)) c = vec3(0.62, 0.07, 0.02);
      else if (r > mix(uHole, edge, 0.42)) c = vec3(0.95, 0.38, 0.03);
      else c = vec3(1.0, 0.86, 0.45);
      gl_FragColor = vec4(c, uAlpha);
    }`, { uGrow: { value: 1 }, uSpike: { value: 0 }, uHole: { value: -1 }, uSpikes: { value: 9 } }, { additive: false });
  const inkTongue = () => shader(NOISE + `
    uniform float uTime, uSeed, uAlpha;
    varying vec2 vUv;
    void main() {
      float y = vUv.y;
      float n = fbm(vec3(vUv.x * 2.6, y * 2.2 - uTime * 2.6, uSeed));
      float x = vUv.x - 0.5 + n * 0.24 * y;
      float w = 0.36 * pow(1.0 - y, 0.75);
      float heat = (1.0 - abs(x) / max(w, 0.001)) * smoothstep(0.0, 0.08, y) - y * 0.25;
      if (heat <= 0.0) discard;
      vec3 c = heat < 0.12 ? vec3(0.0) : heat < 0.4 ? vec3(0.62, 0.07, 0.02) : heat < 0.62 ? vec3(0.95, 0.38, 0.03) : vec3(1.0, 0.86, 0.45);
      gl_FragColor = vec4(c, uAlpha);
    }`, {}, { additive: false });
  // the ink smear behind the ball: a tapered black stroke with a flame band inside and a dry-brush tail
  const inkTrail = () => shader(NOISE + `
    uniform float uTime, uAlpha;
    varying vec2 vUv;
    void main() {
      float u = vUv.x;
      float v = abs(vUv.y - 0.5) * 2.0;
      float w = pow(1.0 - u, 0.8);
      float n = snoise(vec3(u * 9.0, vUv.y * 14.0, uTime * 2.0));
      if (v > w || (u > 0.45 && n > 1.15 - u)) discard;   // dry brush: the tail breaks up into streaks
      vec3 c = v < w * 0.45 && u < 0.55 ? (u < 0.22 ? vec3(1.0, 0.86, 0.45) : vec3(0.95, 0.38, 0.03)) : vec3(0.0);
      gl_FragColor = vec4(c, uAlpha);
    }`, {}, { additive: false });
  // an inked bolt: white core, pale blue band, black outline, hard edges
  const inkBolt = () => shader(`
    uniform float uAlpha;
    varying vec2 vUv;
    void main() {
      float d = abs(vUv.y - 0.5) * 2.0;
      vec3 c = d < 0.34 ? vec3(1.0) : d < 0.56 ? vec3(0.45, 0.72, 1.0) : vec3(0.0);
      gl_FragColor = vec4(c, uAlpha);
    }`, {}, { additive: false });
  // outlined smoke: a grey blob with a black edge that boils, then breaks up from inside
  const inkPuff = () => shader(NOISE + `
    uniform float uTime, uSeed, uAlpha, uHole;
    varying vec2 vUv;
    void main() {
      vec2 q = vUv - 0.5;
      float r = length(q) * 2.0;
      float ang = atan(q.y, q.x);
      float edge = 0.72 + snoise(vec3(cos(ang) * 1.4, sin(ang) * 1.4, uTime * 0.8 + uSeed)) * 0.16;
      float hole = uHole + snoise(vec3(q * 5.0, uSeed)) * 0.15;
      if (r > edge + 0.06 || r < hole - 0.06) discard;
      vec3 c = (r > edge || r < hole) ? vec3(0.0) : vec3(0.2, 0.19, 0.21) + (vUv.y - 0.5) * 0.08;   // grey, lit a touch from above
      gl_FragColor = vec4(c, uAlpha);
    }`, { uHole: { value: -1 } }, { additive: false });
  // manga speed lines bursting out around the hit
  const speedLines = () => shader(`
    uniform float uAlpha, uInner, uLen, uSeed;
    varying vec2 vUv;
    void main() {
      vec2 q = vUv - 0.5;
      float r = length(q) * 2.0;
      float a = atan(q.y, q.x) / 6.28318 + 0.5;
      float cell = a * 110.0;
      float id = floor(cell);
      float h = fract(sin(id * 12.9898 + uSeed) * 43758.5453);
      if (h < 0.4) discard;
      float len = uLen * (0.4 + h * 0.6);
      float k = (r - uInner) / len;
      if (k < 0.0 || k > 1.0) discard;
      if (abs(fract(cell) - 0.5) > 0.32 * (1.0 - k)) discard;
      gl_FragColor = vec4(0.0, 0.0, 0.0, uAlpha);
    }`, { uInner: { value: 0.2 }, uLen: { value: 0.5 } }, { additive: false });

  // ---------- textures ----------
  const canvasTex = (size, draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return new THREE.CanvasTexture(c);
  };
  // glowing cracks spidering out from the impact
  const cracksTex = canvasTex(256, (g, s) => {
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.shadowColor = '#fff';
    g.shadowBlur = 6;
    for (let i = 0; i < 11; i++) {
      let a = (i / 11) * Math.PI * 2 + rand(-0.2, 0.2);
      let x = s / 2;
      let y = s / 2;
      let w = 4.5;
      for (let k = 0; k < 9; k++) {
        const len = rand(8, 15);
        const nx = x + Math.cos(a) * len;
        const ny = y + Math.sin(a) * len;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        if (Math.random() < 0.25) {   // a side crack
          const b = a + rand(-1, 1);
          g.lineWidth = w * 0.5;
          g.beginPath();
          g.moveTo(nx, ny);
          g.lineTo(nx + Math.cos(b) * 14, ny + Math.sin(b) * 14);
          g.stroke();
        }
        x = nx;
        y = ny;
        a += rand(-0.45, 0.45);
        w *= 0.82;
      }
    }
  });
  // an ink splat: a blot, flung droplets and streaks
  const splatTex = canvasTex(256, (g, s) => {
    g.fillStyle = '#fff';
    const blob = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    for (let i = 0; i < 14; i++) blob(s / 2 + rand(-14, 14), s / 2 + rand(-14, 14), rand(14, 26));
    for (let i = 0; i < 26; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(40, 118);
      const x = s / 2 + Math.cos(a) * d;
      const y = s / 2 + Math.sin(a) * d;
      blob(x, y, rand(2, 7));
      if (Math.random() < 0.5) {
        g.lineWidth = rand(2, 5);
        g.strokeStyle = '#fff';
        g.beginPath();
        g.moveTo(s / 2 + Math.cos(a) * 30, s / 2 + Math.sin(a) * 30);
        g.lineTo(x, y);
        g.stroke();
      }
    }
  });

  // ---------- shared effect pieces ----------
  // rock chunks thrown out of the crater
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.9, emissive: new THREE.Color(0.5, 0.14, 0.02) });
  rockMat.userData.keep = true;
  function debris(p, n) {
    const rocks = [];
    burst(n, () => {
      const m = new THREE.Mesh(ROCK, rockMat);
      m.scale.setScalar(rand(0.05, 0.13));
      m.position.set(p.x, 0.15, p.z);
      scene.add(m);
      const a = rand(0, Math.PI * 2);
      const s = rand(1.5, 4.5);
      rocks.push({ m, v: V(Math.cos(a) * s, rand(3, 7), Math.sin(a) * s), spin: rsphere(rand(6, 14)) });
    });
    addFx((dt, age) => {
      for (const r of rocks) {
        r.v.y -= 14 * dt;
        r.m.position.addScaledVector(r.v, dt);
        if (r.m.position.y < r.m.scale.x) {
          r.m.position.y = r.m.scale.x;
          r.v.multiplyScalar(0.45);
          r.v.y = Math.abs(r.v.y) * 0.5;
          r.spin.multiplyScalar(0.5);
        }
        r.m.rotation.x += r.spin.x * dt;
        r.m.rotation.y += r.spin.y * dt;
        if (age > 1.6) r.m.scale.multiplyScalar(Math.exp(-dt * 5));
      }
      if (age > 2.4) {
        rocks.forEach(r => scene.remove(r.m));
        return false;
      }
      return true;
    });
  }
  // lightning that jumps from a point out across the ground, re-striking a few times
  function groundForks(p, mk, n, reach, dur, width) {
    const strips = [];
    for (let i = 0; i < n; i++) strips.push(new Strip(24, mk()));
    let rej = 0;
    addFx((dt, age) => {
      if (age >= dur) {
        strips.forEach(s => s.dispose());
        return false;
      }
      if ((rej -= dt) <= 0) {
        rej = 0.06;
        strips.forEach((s, i) => {
          const a = (i / n) * Math.PI * 2 + rand(-0.4, 0.4);
          const r = rand(reach * 0.6, reach);
          s.set(boltPath(V(p.x, 0.06, p.z), V(p.x + Math.cos(a) * r, 0.04, p.z + Math.sin(a) * r), 4, 0.25), u => width * (1 - u * 0.8));
        });
      }
      strips.forEach(s => { s.mat.uniforms.uAlpha.value = (1 - age / dur) * (Math.random() < 0.15 ? 0 : 1); });
      return true;
    });
  }
  // a short-lived horizontal lens streak (the cinematic flare on a big flash)
  function lensStreak(p, color, w = 5, dur = 0.28) {
    const m = billboard(new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(...color), blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false }), 1, PLANE, 10);
    m.position.copy(p);
    addFx((dt, age) => {
      const k = age / dur;
      if (k >= 1) {
        remove(m);
        return false;
      }
      m.scale.set(w * (0.6 + 0.4 * easeOut(k)), 0.16 * (1 - k), 1);
      m.material.opacity = 1 - k;
      return true;
    });
  }
  // the manga impact frame: the whole picture snaps to inverted black and white, then high-contrast, for two beats
  function impactFrame() {
    const el = renderer.domElement;
    if (!el) return;
    el.style.filter = 'invert(1) grayscale(1) contrast(3)';
    setTimeout(() => { el.style.filter = 'grayscale(1) contrast(6) brightness(1.1)'; }, 55);
    setTimeout(() => { el.style.filter = ''; }, 115);
  }

  // =====================================================================================
  // PRO: Path of Exile / Hades-level
  // =====================================================================================
  function pro(aim) {
    const e = targetNear(aim);
    const from = ctx.castPoint();
    let last = aimPoint(aim, e);
    // release: a flare at the hand, sparks both colours, a blue lens streak
    shower(from, 30, 5, [[3.2, 1.5, 0.4], [1.6, 2.2, 4]]);
    flash(from, C.fireHot, 3, 0.25, 6);
    lensStreak(from, [0.9, 1.1, 2.2], 2.2, 0.2);
    const shell = new THREE.Mesh(BALL, fireShell(0.32, 2.6));
    shell.material.side = THREE.FrontSide;
    shell.scale.setScalar(0.24);
    shell.renderOrder = 8;
    scene.add(shell);
    const core = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 1.1), toneMapped: false }));
    core.scale.setScalar(0.085);
    scene.add(core);
    const halo = billboard(new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(1.4, 0.55, 0.15), blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false }), 1.3, PLANE, 6);
    const trail = new Strip(22, proTrail(), 7);
    const cage = [0, 1, 2].map(() => new Strip(17, proBolt()));
    const hist = [];
    const lt = holdLight([1, 0.55, 0.2], 3, 7);
    let rejag = 0;
    fly({
      from, speed: 12, arc: 0.3,
      to: () => (e && ctx.isAlive(e) ? (last = ctx.centerOf(e)) : last),
      onStep(p, dir, dt) {
        shell.position.copy(p);
        core.position.copy(p);
        halo.position.copy(p);
        shell.rotation.y += dt * 3;
        shell.material.uniforms.uTime.value += dt;
        trail.mat.uniforms.uTime.value += dt;
        hist.unshift(p.clone());
        if (hist.length > 22) hist.pop();
        trail.set(hist, u => 0.2 * (1 - u * 0.75));
        if (lt) lt.position.copy(p);
        if ((rejag -= dt) <= 0) {
          rejag = 1 / 24;
          // three arcs crawl over the ball's surface, one of them lashing out a little further
          cage.forEach((s, i) => {
            const a = p.clone().add(rsphere(0.26));
            const b = p.clone().add(rsphere(i === 0 ? 0.6 : 0.3));
            s.set(boltPath(a, b, 4, 0.5), u => 0.03 * (1 - u * 0.7));
            s.mat.uniforms.uAlpha.value = Math.random() < 0.25 ? 0 : 1;
          });
        }
        many(dt * 70, () => streaks.spawn(p.clone().add(rsphere(0.12)), rsphere(1.5).addScaledVector(dir, -3), Math.random() < 0.7 ? [3, 1.4, 0.35] : [1.6, 2.2, 4], rand(0.2, 0.4), 2));
        many(dt * 16, () => puff(p.clone(), dir.clone().multiplyScalar(-1).add(rsphere(0.3)), [0.05, 0.04, 0.04], 0.22, 0.9, 0.35));
      },
      onHit(p) {
        scene.remove(shell);
        shell.material.dispose();
        scene.remove(core);
        core.material.dispose();
        remove(halo);
        trail.dispose();
        cage.forEach(s => s.dispose());
        release(lt);
        proImpact(e, p);
      },
    });
  }
  function proImpact(e, p) {
    ctx.shake(0.35);
    ctx.hitStop(0.06);
    flash(p, [1, 0.5, 0.15], 4, 0.45);
    flash(p, [0.55, 0.7, 1], 2.5, 0.25);
    lensStreak(p, [1.0, 1.2, 2.4], 6, 0.3);
    const g = groundOf(p);
    // the blast: a fire shell that balloons out and burns away from its edges with a white-hot rim
    const blast = new THREE.Mesh(BALL, fireShell(0.15, 1.8));
    blast.material.side = THREE.FrontSide;
    blast.position.copy(p);
    blast.renderOrder = 8;
    scene.add(blast);
    addFx((dt, age) => {
      const k = age / 0.7;
      if (k >= 1) {
        scene.remove(blast);
        blast.material.dispose();
        return false;
      }
      blast.scale.setScalar(lerp(0.3, 1.6, easeOut(Math.min(1, k * 1.5))));
      blast.position.y = p.y + k * 0.5;
      const u = blast.material.uniforms;
      u.uTime.value += dt * 1.5;
      u.uCut.value = Math.pow(k, 1.4) * 1.1;
      return true;
    });
    shockwave(g, [1.1, 0.42, 0.1], 2.6, 0.5);
    shockwave(g, [0.5, 0.75, 1.6], 3.4, 0.35);
    groundForks(p, () => proBolt(), 6, 2.6, 0.32, 0.045);
    shower(p, 110, 9, [[3.4, 1.6, 0.45], [4, 3, 1.8], [2.6, 0.8, 0.15]], 3);
    shower(p, 40, 7, [[1.6, 2.2, 4]], 2);
    debris(p, 10);
    decal(scorchTex, g, 3.2, [1, 1, 1], 7, { blending: THREE.NormalBlending, curve: k => Math.min(1, (1 - k) * 2) * 0.9 });
    decal(cracksTex, g, 3.4, [1.5, 0.45, 0.07], 3, { curve: k => (1 - k) * (1 - k) });
    // ground fire licks and a dark smoke column, lit orange at its base
    const tongues = [];
    for (let i = 0; i < 6; i++) {
      const a = rand(0, Math.PI * 2);
      const m = billboard(proTongue(), 1, PLANE_UP, 8);
      m.position.set(g.x + Math.cos(a) * rand(0.2, 1), 0.02, g.z + Math.sin(a) * rand(0.2, 1));
      tongues.push({ m, h: rand(0.6, 1.3) });
    }
    addFx((dt, age) => {
      const k = age / 1.4;
      if (k >= 1) {
        tongues.forEach(t => remove(t.m));
        return false;
      }
      for (const t of tongues) {
        t.m.material.uniforms.uTime.value += dt;
        t.m.scale.set(t.h * 0.7 * (1 - k * 0.5), t.h * (1 - k), 1);
      }
      many(dt * 26 * (1 - k), () => puff(V(g.x, 0.5, g.z).add(rsphere(0.5)), V(rand(-0.2, 0.2), rand(1, 1.8), rand(-0.2, 0.2)),
        Math.random() < 0.3 ? [0.32, 0.12, 0.04] : [0.05, 0.045, 0.05], rand(0.5, 0.8), rand(1.6, 2.4), 0.5));
      return true;
    });
    if (!e || !ctx.isAlive(e)) {
      area(p, 1.8, 24, 3);
      return;
    }
    strike(e, 20, ctx.heroPos(), 1.5);
    shackle(e, 'pro');
  }

  // =====================================================================================
  // INK: Dan's graphic style
  // =====================================================================================
  function ink(aim) {
    const e = targetNear(aim);
    const from = ctx.castPoint();
    let last = aimPoint(aim, e);
    burst(16, () => glow.spawn({ p: from.clone(), v: rsphere(rand(2, 4)), life: rand(0.15, 0.3), size: rand(0.05, 0.09), size1: 0, color: [1.4, 1.4, 1.4], drag: 3 }));
    const ball = billboard(inkFire(), 0.62, PLANE, 9);
    const trail = new Strip(20, inkTrail(), 8);
    const cage = [0, 1].map(() => new Strip(15, inkBolt(), 10));
    const hist = [];
    const lt = holdLight([1, 0.55, 0.2], 2, 6);
    let rejag = 0;
    let puffT = 0;
    fly({
      from, speed: 12, arc: 0.3,
      to: () => (e && ctx.isAlive(e) ? (last = ctx.centerOf(e)) : last),
      onStep(p, dir, dt) {
        ball.position.copy(p);
        ball.material.uniforms.uTime.value += dt;
        hist.unshift(p.clone());
        if (hist.length > 20) hist.pop();
        trail.mat.uniforms.uTime.value += dt;
        trail.set(hist, u => 0.2 * (1 - u * 0.6));
        if (lt) lt.position.copy(p);
        if ((rejag -= dt) <= 0) {
          rejag = 1 / 14;   // inked bolts snap between a few held drawings instead of flickering every frame
          cage.forEach((s) => {
            s.set(boltPath(p.clone().add(rsphere(0.3)), p.clone().add(rsphere(0.45)), 3, 0.5), u => 0.045 * (1 - u * 0.6));
            s.mat.uniforms.uAlpha.value = Math.random() < 0.2 ? 0 : 1;
          });
        }
        if ((puffT -= dt) <= 0) {
          puffT = 0.06;
          inkSmoke(p.clone(), dir.clone().multiplyScalar(-0.6).add(V(0, 0.4, 0)), rand(0.18, 0.28), 0.5);
        }
      },
      onHit(p) {
        remove(ball);
        trail.dispose();
        cage.forEach(s => s.dispose());
        release(lt);
        inkImpact(e, p);
      },
    });
  }
  // one outlined smoke blob: rises, swells, then breaks up from inside
  function inkSmoke(p, v, size, life) {
    const m = billboard(inkPuff(), size, PLANE, 7);
    m.position.copy(p);
    addFx((dt, age) => {
      const k = age / life;
      if (k >= 1) {
        remove(m);
        return false;
      }
      m.position.addScaledVector(v, dt);
      m.scale.setScalar(size * (1 + k * 0.8));
      m.material.uniforms.uTime.value += dt;
      m.material.uniforms.uHole.value = k > 0.55 ? (k - 0.55) / 0.45 * 0.95 : -1;
      return true;
    });
  }
  function inkImpact(e, p) {
    impactFrame();
    ctx.shake(0.4);
    ctx.hitStop(0.09);
    flash(p, [1, 0.5, 0.15], 6, 0.3);
    const g = groundOf(p);
    // the starburst: spiky toon fire that slams out, then burns open from the middle
    const star = billboard(inkFire(), 3.0, PLANE, 9);
    star.position.copy(p);
    const su = star.material.uniforms;
    su.uSpike.value = 1;
    su.uSpikes.value = 11;
    const lines = billboard(speedLines(), 8, PLANE, 9);
    lines.position.copy(p);
    addFx((dt, age) => {
      const k = age / 0.55;
      if (k >= 1) {
        remove(star);
        remove(lines);
        return false;
      }
      su.uTime.value += dt;
      su.uGrow.value = lerp(0.35, 1, easeOut(Math.min(1, k * 3)));
      su.uHole.value = k < 0.35 ? -1 : (k - 0.35) / 0.65 * 1.2;
      const lu = lines.material.uniforms;
      lu.uInner.value = lerp(0.18, 0.55, easeOut(k));
      lu.uLen.value = lerp(0.55, 0.2, k);
      lu.uAlpha.value = k < 0.6 ? 1 : (1 - k) / 0.4;
      return true;
    });
    groundForks(p, () => inkBolt(), 5, 2.4, 0.3, 0.06);
    burst(30, () => glow.spawn({ p: p.clone(), v: rsphere(rand(3, 7)), life: rand(0.2, 0.4), size: rand(0.06, 0.1), size1: 0, color: [1.3, 1.3, 1.3], drag: 2.5, grav: 6 }));
    for (let i = 0; i < 9; i++) {
      const a = rand(0, Math.PI * 2);
      after(rand(0, 0.25), () => inkSmoke(V(g.x + Math.cos(a) * rand(0.2, 0.9), rand(0.3, 1.2), g.z + Math.sin(a) * rand(0.2, 0.9)),
        V(Math.cos(a) * 0.4, rand(0.8, 1.4), Math.sin(a) * 0.4), rand(0.5, 0.85), rand(0.9, 1.4)));
    }
    decal(splatTex, g, 3.6, [0.02, 0.02, 0.025], 6, { blending: THREE.NormalBlending, spin: 0, curve: k => Math.min(1, (1 - k) * 2.5) * 0.92 });
    if (!e || !ctx.isAlive(e)) {
      area(p, 1.8, 24, 3);
      return;
    }
    strike(e, 20, ctx.heroPos(), 1.5);
    shackle(e, 'ink');
  }

  // =====================================================================================
  // the shackle, shared by both: lightning ropes coil around the target and lock it, flames climb off it
  // =====================================================================================
  function shackle(e, style) {
    const INK = style === 'ink';
    const DUR = 2.8;
    ctx.stun(e, DUR, 1);
    const strands = [0, 1, 2, 3].map(() => new Strip(48, INK ? inkBolt() : proBolt(), INK ? 10 : 7));
    const tongues = [0, 1, 2, 3, 4, 5].map(() => ({ m: billboard(INK ? inkTongue() : proTongue(), 1, PLANE_UP, 8), age: rand(0, 0.5), life: rand(0.45, 0.8), h: 0 }));
    const lt = holdLight([0.6, 0.75, 1], INK ? 3 : 1.6, 6);
    let rej = 0;
    let arcT = 0;
    let tick = 0.45;
    let puffT = 0;
    const pts = [];
    addFx((dt, age) => {
      if (age >= DUR || !ctx.isAlive(e)) {
        strands.forEach(s => s.dispose());
        tongues.forEach(t => remove(t.m));
        release(lt);
        const c = ctx.centerOf(e);
        if (INK) for (let i = 0; i < 4; i++) inkSmoke(c.clone().add(rsphere(0.4)), V(0, 1, 0), rand(0.4, 0.6), 0.8);
        else shower(c, 50, 5, [[1.6, 2.2, 4], [3.2, 1.5, 0.4]]);
        return false;
      }
      const b = ctx.bodyOf(e);
      const c = b.center;
      const fade = age > DUR - 0.3 ? (DUR - age) / 0.3 : 1;
      const coil = easeOut(Math.min(1, age / 0.35));
      if ((rej -= dt) <= 0) {
        rej = INK ? 1 / 12 : 1 / 40;
        strands.forEach((s, i) => {
          const turn = i % 2 ? 1 : -1;
          const phase = i * Math.PI / 2 + age * 2.5 * turn;
          const rad = lerp(b.radius * 3.5, b.radius * 1.1, coil);
          pts.length = 0;
          for (let j = 0; j < 48; j++) {
            const h = j / 47;
            const a = phase + h * 2.6 * Math.PI * 2 * turn;
            const rr = rad * rand(0.92, 1.08);
            pts.push(V(c.x + Math.cos(a) * rr, c.y - b.height / 2 + 0.1 + h * (b.height - 0.15), c.z + Math.sin(a) * rr).add(rsphere(0.025)));
          }
          s.set(pts, u => (INK ? 0.05 : 0.04) * (0.55 + 0.45 * Math.sin(u * Math.PI)));
          s.mat.uniforms.uAlpha.value = (INK ? 1 : rand(0.6, 1)) * fade;
          if (!INK && Math.random() < 0.6) streaks.spawn(pts[Math.floor(Math.random() * 48)], rsphere(rand(1, 3)), [1.6, 2.2, 4], 0.25, 3);
        });
      }
      // flame tongues climb off the body: each one lives, dies and comes back somewhere else on it
      for (const t of tongues) {
        t.age += dt;
        if (t.age >= t.life) {
          t.age = 0;
          t.life = rand(0.45, 0.8);
          t.h = rand(0.5, 0.95) * b.height;
          t.m.position.copy(bodyPoint(b));
          t.m.position.y = Math.max(0.05, t.m.position.y - 0.25);
        }
        const k = t.age / t.life;
        const s = Math.sin(Math.PI * Math.min(1, k * 1.3)) * fade;
        t.m.scale.set(t.h * 0.6 * s + 0.001, t.h * s + 0.001, 1);
        t.m.material.uniforms.uTime.value += dt;
      }
      if ((arcT -= dt) <= 0) {
        arcT = rand(0.1, 0.25);
        groundForks(V(c.x, 0, c.z), () => (INK ? inkBolt() : proBolt()), 1, 1.6, 0.12, INK ? 0.05 : 0.035);
      }
      if ((puffT -= dt) <= 0) {
        puffT = INK ? 0.22 : 0.08;
        if (INK) inkSmoke(V(c.x, c.y + b.height / 2, c.z).add(rsphere(0.2)), V(rand(-0.2, 0.2), 1, rand(-0.2, 0.2)), rand(0.3, 0.45), 1);
        else puff(V(c.x, c.y + b.height / 2, c.z).add(rsphere(0.2)), V(0, 0.9, 0), [0.05, 0.045, 0.05], 0.45, 1.6, 0.45);
      }
      if (lt) {
        lt.position.copy(c);
        lt.intensity = rand(INK ? 1.5 : 0.8, INK ? 4 : 2) * fade;
        tint(lt, Math.random() < 0.5 ? [0.6, 0.75, 1] : [1, 0.55, 0.25]);
      }
      if ((tick -= dt) <= 0) {
        tick = 0.45;
        ctx.hit(e, 5);
      }
      return true;
    });
  }

  return { pro, ink };
}
