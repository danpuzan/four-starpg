// The hub town (Dan 12/09): dark, wet, starlit brick; four star portals; a merchant and a stash.
// Built from Poly Haven CC0 scans (brick_pavement, castle_brick_07, castle_wall_slates, the props) plus simple shapes.
// Layout and tuning: data/hub.js. main.js handles walking, the portals' travel and the shop / stash panels.
import * as THREE from 'three';
import { glowMat } from './gfx.js';
import { HUB, PORTALS, NPCS, BUILDINGS, LANTERNS, RUINS_HOME_PORTAL } from './data/hub.js';

const C = HUB.center;
const abs = ([x, z]) => [C.x + x, C.z + z];

// Wet stone: the whole surface gets a damp sheen, and puddles (a noise pattern in world space) are dark, flat and
// nearly mirror-smooth, so the moon, the lanterns and the portals shine in them.
function wetten(mat, key, { sheen = 0.35, puddles = 0.6, scale = 0.16 } = {}) {
  mat.customProgramCacheKey = () => 'wet-' + key;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWetPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWetPos;
        float wetHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wetNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wetHash(i), wetHash(i + vec2(1, 0)), f.x), mix(wetHash(i + vec2(0, 1)), wetHash(i + vec2(1, 1)), f.x), f.y);
        }
        float wetFbm(vec2 p) { return wetNoise(p) * 0.55 + wetNoise(p * 2.3 + 7.1) * 0.3 + wetNoise(p * 5.1 + 3.7) * 0.15; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float puddle = smoothstep(${(1 - puddles * 0.5).toFixed(2)}, ${(1.08 - puddles * 0.5).toFixed(2)}, wetFbm(vWetPos.xz * ${scale.toFixed(3)}));
        diffuseColor.rgb *= mix(0.78, 0.42, puddle);   // wet stone is darker, standing water darker still`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * (1.0 - ${sheen.toFixed(2)}), 0.04, puddle);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, geometryNormal, puddle));   // water lies flat over the bricks`);
  };
  return mat;
}

// box UVs in metres, so a texture tiles at the same size on every face of every building
function boxUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];   // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

// scale a model so its height is `h` metres and its base sits at y = 0
function fit(obj, h) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const s = h / Math.max(0.001, size.y);
  obj.scale.multiplyScalar(s);
  obj.position.y -= box.min.y * s;
  return obj;
}
const shadows = (o, cast = true) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } }); return o; };

// A star portal: a brick arch with a slowly swirling veil of that star's light. Dark portals barely glow.
function portalMaterial(color, lit) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(...color) }, uLit: { value: lit ? 1 : 0.18 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; uniform float uLit; varying vec2 vUv;
      void main() {
        vec2 q = (vUv - 0.5) * vec2(1.0, 1.3);
        float r = length(q);
        float a = atan(q.y, q.x);
        float swirl = 0.5 + 0.5 * sin(a * 5.0 + r * 14.0 - uTime * 2.2) * sin(a * 3.0 - r * 9.0 + uTime * 1.3);
        float body = smoothstep(0.52, 0.2, r);
        float rim = exp(-pow((r - 0.47) / 0.04, 2.0));
        float core = exp(-r * r * 22.0);
        vec3 col = uColor * (body * (0.25 + 0.6 * swirl) + rim * 1.2) + vec3(1.0) * core * 0.6;
        gl_FragColor = vec4(col * uLit, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
export function buildPortal({ scene, mats, obstacles, x, z, face, color, lit }) {
  const g = new THREE.Group();
  const stone = mats.wall;
  const pillarGeo = boxUV(new THREE.BoxGeometry(0.9, 4.4, 0.9), 0.9, 4.4, 0.9, 1.6);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(pillarGeo, stone);
    p.position.set(s * 1.9, 2.2, 0);
    g.add(p);
  }
  const lintel = new THREE.Mesh(boxUV(new THREE.BoxGeometry(4.9, 0.9, 1.0), 4.9, 0.9, 1.0, 1.6), stone);
  lintel.position.y = 4.65;
  g.add(lintel);
  const step = new THREE.Mesh(boxUV(new THREE.BoxGeometry(4.6, 0.18, 1.8), 4.6, 0.18, 1.8, 1.6), stone);
  step.position.y = 0.09;
  g.add(step);
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 4.0), portalMaterial(color, lit));
  veil.position.y = 2.2;
  veil.renderOrder = 8;
  g.add(veil);
  // a keystone gem in the star's color above the arch
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), glowMat(color.map(c => c * (lit ? 1.6 : 0.4))));
  gem.position.set(0, 4.65, 0.55);
  g.add(gem);
  g.position.set(x, 0, z);
  g.rotation.y = face;
  shadows(g);
  scene.add(g);
  const right = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
  for (const s of [-1, 1]) obstacles.push({ x: x + right.x * s * 1.9, z: z + right.z * s * 1.9, r: 0.65 });
  return { group: g, veil, update(t) { veil.material.uniforms.uTime.value = t; gem.rotation.y = t * 0.8; } };
}

export function createHub({ scene, tex, models, obstacles }) {
  // ---- materials (Poly Haven CC0 scans) ----
  const floorMaps = tex.floor;
  for (const t of Object.values(floorMaps)) t.repeat.set(20, 20);
  // sky reflections kept low like the first map's (0.16) so the night stays dark; the wet floor a little more,
  // and its puddles reflect the lanterns and the portals through their low roughness
  const ground = wetten(new THREE.MeshStandardMaterial({ ...floorMaps, color: 0x8a8780, envMapIntensity: 0.32 }), 'floor',
    { sheen: 0.35, puddles: 0.42, scale: 0.42 });
  const wallMaps = tex.wall;
  const wall = wetten(new THREE.MeshStandardMaterial({ ...wallMaps, envMapIntensity: 0.2, color: 0xa8a49e }), 'wall', { sheen: 0.2, puddles: 0.0 });
  const roof = wetten(new THREE.MeshStandardMaterial({ ...tex.roof, color: 0x5f646d, envMapIntensity: 0.3 }), 'roof', { sheen: 0.45, puddles: 0.0 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x15151a, metalness: 0.8, roughness: 0.35 });
  const windowGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.95, 0.45), toneMapped: false });
  const mats = { wall };

  const group = new THREE.Group();
  scene.add(group);
  const add = (m) => { group.add(m); return m; };

  // ---- the square ----
  const size = HUB.half * 2 + 16;
  const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), ground));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(C.x, 0, C.z);
  floor.receiveShadow = true;

  // ---- buildings: brick walls, slate roofs, a door, warm windows ----
  for (const b of BUILDINGS) {
    const [x, z] = abs(b.at);
    const body = add(new THREE.Mesh(boxUV(new THREE.BoxGeometry(b.w, b.h, b.d), b.w, b.h, b.d, 2.2), wall));
    body.position.set(x, b.h / 2, z);
    const r = Math.hypot(b.w, b.d) / 2 * 1.02;
    const top = add(new THREE.Mesh(new THREE.ConeGeometry(r, b.h * 0.45, 4, 1), roof));
    top.rotation.y = Math.PI / 4;
    top.scale.set(b.w / (r * Math.SQRT2), 1, b.d / (r * Math.SQRT2));
    top.position.set(x, b.h + b.h * 0.225, z);
    const [dx, dz] = b.door;
    const half = dx ? b.w / 2 : b.d / 2;
    const fx = x + dx * (half + 0.02);
    const fz = z + dz * (half + 0.02);
    const faceAngle = Math.atan2(dx, dz);
    if (models.large_castle_door) {
      const door = fit(models.large_castle_door.clone(), 2.8);
      door.position.x = fx - dx * 0.05;
      door.position.z = fz - dz * 0.05;
      door.rotation.y = faceAngle;
      add(shadows(door, false));
    }
    // two lit windows beside the door, one above
    const side = new THREE.Vector3(Math.cos(faceAngle), 0, -Math.sin(faceAngle));
    for (const [s, y] of [[-1, 2.0], [1, 2.0], [0, b.h - 1.6]]) {
      const w = add(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), windowGlow));
      w.position.set(fx + side.x * s * 2.1 + dx * 0.03, y, fz + side.z * s * 2.1 + dz * 0.03);
      w.rotation.y = faceAngle;
      const frame = add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), iron));
      frame.position.copy(w.position).addScaledVector(new THREE.Vector3(dx, 0, dz), -0.01);
      frame.rotation.y = faceAngle;
    }
    shadows(body);
    shadows(top);
    // footprint as overlapping circles for walking collisions
    const along = b.w >= b.d ? [1, 0] : [0, 1];
    const long = Math.max(b.w, b.d);
    const rr = Math.min(b.w, b.d) / 2 + 0.2;
    for (let t = -long / 2 + rr; t <= long / 2 - rr + 0.01; t += rr) obstacles.push({ x: x + along[0] * t, z: z + along[1] * t, r: rr });
  }

  // ---- the star dais in the middle, with the statue and a floating star ----
  const dais = add(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 0.5, 40), wall));
  dais.position.set(C.x, 0.25, C.z);
  shadows(dais);
  obstacles.push({ x: C.x, z: C.z, r: 3.0 });
  if (models.gothic_statue) {
    const statue = fit(models.gothic_statue.clone(), 2.6);
    statue.position.x = C.x;
    statue.position.z = C.z;
    statue.position.y += 0.5;
    add(shadows(statue));
  }
  const star = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.35), glowMat([2.2, 2.0, 1.4])));
  star.position.set(C.x, 4.3, C.z);
  const starLight = new THREE.PointLight(0xcfd8ff, 1.4, 12, 2);
  starLight.position.set(C.x, 4.2, C.z);
  group.add(starLight);

  // ---- lanterns on iron posts; four of them really light the wet stone ----
  const lanternLights = [];
  LANTERNS.forEach((at, i) => {
    const [x, z] = abs(at);
    const post = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8), iron));
    post.position.set(x, 1.2, z);
    if (models.Lantern_01) {
      const l = fit(models.Lantern_01.clone(), 0.55);
      l.position.x = x;
      l.position.z = z;
      l.position.y += 2.4;
      add(l);
    }
    const glow = add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glowMat([2.4, 1.4, 0.55])));
    glow.position.set(x, 2.65, z);
    obstacles.push({ x, z, r: 0.25 });
    if (i < 4) {
      const pl = new THREE.PointLight(0xffb36b, 1.5, 10, 2);
      pl.position.set(x, 2.6, z);
      group.add(pl);
      lanternLights.push({ light: pl, seed: Math.random() * 10 });
    }
  });

  // ---- portals ----
  const portals = PORTALS.map((p) => {
    const [x, z] = abs(p.at);
    return { ...p, x, z, ...buildPortal({ scene, mats, obstacles, x, z, face: p.face, color: p.color, lit: !!p.to }) };
  });

  // ---- the merchant's stall and the stash chest (placeholder figures until Dan draws them) ----
  const npcs = NPCS.map((n) => {
    const [x, z] = abs(n.at);
    if (n.id === 'merchant') {
      const stall = add(new THREE.Mesh(boxUV(new THREE.BoxGeometry(2.4, 0.9, 1.0), 2.4, 0.9, 1.0, 1.4), wall));
      stall.position.set(x, 0.45, z - 0.9);
      const cloth = add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 1.1), new THREE.MeshStandardMaterial({ color: 0x3a2a4a, roughness: 0.8 })));
      cloth.position.set(x, 0.93, z - 0.9);
      const robe = add(new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 10), new THREE.MeshStandardMaterial({ color: 0x2e2a36, roughness: 0.9 })));
      robe.position.set(x, 0.8, z - 1.9);
      const hood = add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), robe.material));
      hood.position.set(x, 1.72, z - 1.9);
      const wares = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.12), glowMat([0.9, 1.6, 3.2])));
      wares.position.set(x - 0.6, 1.15, z - 0.9);
      shadows(stall);
      shadows(robe);
      obstacles.push({ x, z: z - 1.2, r: 1.3 });
    } else if (n.id === 'stash' && models.treasure_chest) {
      const chest = fit(models.treasure_chest.clone(), 0.8);
      chest.position.x = x;
      chest.position.z = z;
      add(shadows(chest));
      obstacles.push({ x, z, r: 0.6 });
    }
    return { ...n, x, z };
  });

  return {
    portals,
    npcs,
    bounds: { minX: C.x - HUB.half, maxX: C.x + HUB.half, minZ: C.z - HUB.half, maxZ: C.z + HUB.half },
    spawn: { x: C.x + HUB.spawn.x, z: C.z + HUB.spawn.z },
    contains: p => Math.abs(p.x - C.x) < HUB.half + 30 && Math.abs(p.z - C.z) < HUB.half + 30,
    update(dt, t) {
      for (const p of portals) p.update(t);
      star.rotation.y += dt * 0.7;
      star.position.y = 4.3 + Math.sin(t * 1.3) * 0.12;
      for (const l of lanternLights) l.light.intensity = 1.5 * (0.85 + Math.sin(t * 9 + l.seed) * 0.08 + Math.random() * 0.06);
    },
  };
}

// the way home from the first map (a lit portal near Lumen's camp)
export function buildHomePortal({ scene, tex, obstacles }) {
  const wall = new THREE.MeshStandardMaterial({ ...tex.wall, color: 0xa8a49e, envMapIntensity: 0.2 });
  const [x, z] = RUINS_HOME_PORTAL.at;
  return { x, z, name: 'The Star Hub', to: 'hub',
    ...buildPortal({ scene, mats: { wall }, obstacles, x, z, face: RUINS_HOME_PORTAL.face, color: RUINS_HOME_PORTAL.color, lit: true }) };
}

// The rift portal that opens where the guardian falls (Dan 12/09): a ring with four star points (top, left, right,
// bottom), sparks orbiting it, and in its middle a streaky, blurred glimpse of the hub; it shudders as if the world
// around it is coming apart. Hidden until open() is called.
export function buildRiftPortal({ scene, x, z, face = 0 }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = face;
  g.visible = false;
  scene.add(g);
  const R = 1.9;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.07, 10, 96), glowMat([1.6, 1.4, 1.0]));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R + 0.18, 0.025, 8, 96), glowMat([0.6, 0.8, 1.6]));
  const frame = new THREE.Group();
  frame.position.y = R + 0.4;
  frame.add(ring, ring2);
  g.add(frame);
  // four star points: long thin diamonds at 12, 3, 6 and 9 o'clock
  const points = [0, 1, 2, 3].map((i) => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), glowMat([2.4, 2.0, 1.2]));
    const a = (i / 4) * Math.PI * 2;
    s.position.set(Math.sin(a) * (R + 0.35), Math.cos(a) * (R + 0.35), 0);
    s.scale.set(0.7, 2.2, 0.7);
    s.rotation.z = -a;
    frame.add(s);
    return s;
  });
  // the glimpse of the hub: dark blue streaks and warm lantern smears, pulled into a slow spiral
  const veil = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 64), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uOpen; varying vec2 vUv;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 q = vUv - 0.5;
        float r = length(q) * 2.0;
        float a = atan(q.y, q.x) + r * 2.2 - uTime * 0.35;
        // streaks: stretched noise along the swirl, like a smeared view through moving glass
        float s = h(vec2(floor(a * 18.0), floor(r * 3.0 + uTime * 0.2)));
        float streak = smoothstep(0.55, 1.0, s) * (0.5 + 0.5 * sin(r * 40.0 - uTime * 3.0));
        vec3 night = mix(vec3(0.05, 0.08, 0.2), vec3(0.18, 0.22, 0.42), 1.0 - r);
        vec3 lamp = vec3(1.4, 0.8, 0.35) * streak * 0.6;
        vec3 star = vec3(0.7, 0.85, 1.4) * pow(max(0.0, 1.0 - r), 3.0) * 0.8;
        float edge = smoothstep(1.0, 0.82, r);
        gl_FragColor = vec4((night + lamp + star) * edge * uOpen, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  veil.position.y = R + 0.4;
  g.add(veil);
  // orbiting sparks
  const N = 60;
  const sparkGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: new THREE.Color(2.2, 1.8, 1.0), size: 0.09, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sparks.position.y = R + 0.4;
  g.add(sparks);
  const seeds = Array.from({ length: N }, () => ({ a: Math.random() * 6.3, r: R + (Math.random() - 0.3) * 0.7, s: 0.6 + Math.random() * 1.6, z: (Math.random() - 0.5) * 0.4 }));
  const light = new THREE.PointLight(0xc8d4ff, 0, 10, 2);
  light.position.y = R + 0.4;
  g.add(light);
  let openAt = -1;
  return {
    x, z, name: 'The Star Hub', to: 'hub',
    get open() { return openAt >= 0; },
    openNow(t) {
      openAt = t;
      g.visible = true;
    },
    update(t) {
      if (openAt < 0) return;
      const k = Math.min(1, (t - openAt) / 1.4);
      const grow = 1 - Math.pow(1 - k, 3);
      frame.scale.setScalar(Math.max(0.01, grow));
      veil.scale.setScalar(Math.max(0.01, grow));
      veil.material.uniforms.uTime.value = t;
      veil.material.uniforms.uOpen.value = grow;
      light.intensity = 2.2 * grow * (0.85 + Math.random() * 0.15);
      ring.rotation.z = t * 0.4;
      // it shudders: small, quick jolts, as if the world around it is coming apart
      frame.position.x = (Math.random() - 0.5) * 0.05;
      frame.position.y = R + 0.4 + (Math.random() - 0.5) * 0.05;
      points.forEach((p, i) => p.scale.y = 2.2 + Math.sin(t * 5 + i) * 0.4);
      seeds.forEach((s, i) => {
        const a = s.a + t * s.s;
        pos[i * 3] = Math.cos(a) * s.r * grow;
        pos[i * 3 + 1] = Math.sin(a) * s.r * grow;
        pos[i * 3 + 2] = s.z;
      });
      sparkGeo.attributes.position.needsUpdate = true;
    },
  };
}
