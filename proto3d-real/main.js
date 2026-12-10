// Four-StaRPG 3D quest test: "The First Star".
// One small region played start to finish: Elder Lumen at his campfire sends you after three star fragments,
// the fragments open the sealed ruin gate, and the Hollow Warden guards the fallen star beyond it.
// Art: photo-scanned CC0 models (Poly Haven) under real night-sky lighting, with two looks: Hybrid (3D hero)
// and Pixel hero (HD-2D). Fixed PoE-style camera or combat-aware Auto camera; low cinematic angles only in cutscenes.
// 1 world unit = 1 meter. North = -Z.

import * as THREE from 'three';
import { GLTFLoader } from '../lib3d/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from '../lib3d/jsm/loaders/RGBELoader.js';
import { mergeBufferGeometries } from '../lib3d/jsm/utils/BufferGeometryUtils.js';
import { ShaderPass } from '../lib3d/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../lib3d/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from '../lib3d/jsm/postprocessing/Pass.js';
import * as Loot from './loot.js';
import { createSpells, CLASSES } from './spells.js';
import { createInkWarden } from './inkwarden.js';
import { createSmokeBoss } from './smokeboss.js';
import { createSlimeMobs } from './slimemob.js';
import { inkMaterial, outlineMaterial, inkify } from './inkstyle.js';
import { createMocapHero, SOLDIER } from './mocaphero.js';
import { drawPixelHero } from './pixelhero.js';
import { createSfx } from './sfx.js';
import { glowMat } from './gfx.js';
import { createTelegraph } from './telegraph.js';
import { createAimView } from './aimview.js';
import { createDefense } from './defense.js';
import { createCues } from './cues.js';
import { createHub, buildHomePortal, buildRiftPortal } from './hub.js';
import { SHOP, STASH_SIZE } from './data/hub.js';
// game content and tuning live in data/ (12/09: content is data, code is systems)
import { HERO, SKILLS, HEIGHT, PARRY } from './data/combat.js';
import { ENEMY, ATTACKS, BOSS, BOSS_ATTACKS } from './data/enemies.js';
import { START, CAMP, LUMEN_POS, RUINS, WEST, EAST, GATE, ARENA, STAR_POS, BOUNDS, SOUTH_PATH, NORTH_PATH, FRAGMENTS,
  PACKS, BOSS_ADDS, REWARD, HILLS, EDGE_ROLL } from './data/world.js';

const params = new URLSearchParams(location.search);
const TEST_MODE = params.has('test');   // headless tests: drive frames with timers instead of the screen refresh
// a shared world (future co-op, test with ?shared): the game never pauses or slows for one player, so hit-stop
// only freezes what you see and the parry's slow motion is skipped
const SHARED_WORLD = params.has('shared');

// the camera never turns: it always looks north, like Path of Exile, so the level art can be built around it
const PRESETS = {
  arpg: { pitch: 50, dist: 13, fov: 40 },
  auto: { pitch: 26, dist: 9.5, fov: 36, auto: true },   // low while exploring, rises to ARPG height in a fight
};
const QUALITY = {
  low: { ratio: 0.75, shadows: false, post: false, dof: false, particles: 0.4 },
  medium: { ratio: 1, shadows: true, shadowSize: 1024, post: true, dof: false, particles: 0.7 },
  high: { ratio: Math.min(window.devicePixelRatio, 1.5), shadows: true, shadowSize: 2048, post: true, dof: true, particles: 1 },
};

// ---------- loading ----------
const manager = new THREE.LoadingManager();
manager.onProgress = (url, done, total) => {
  document.getElementById('loadPct').textContent = Math.round((done / total) * 100) + '%';
};
const gltfLoader = new GLTFLoader(manager);
const texLoader = new THREE.TextureLoader(manager);
const MODEL_IDS = ['gothic_statue', 'dead_tree_trunk', 'dead_tree_trunk_02', 'rock_moss_set_01', 'rock_moss_set_02',
  'boulder_01', 'stone_fire_pit', 'Lantern_01', 'treasure_chest', 'large_castle_door', 'fern_02', 'shrub_02',
  'tree_stump_01', 'rock_face_01', 'dry_branches_medium_01'];
const models = {};
for (const id of MODEL_IDS) {
  gltfLoader.load(`models/${id}/${id}.gltf`, (gltf) => { models[id] = gltf.scene; });
}
function pbr(name, diffuseSuffix = 'diff') {
  const set = {
    map: texLoader.load(`textures/${name}_${diffuseSuffix}_1k.jpg`),
    normalMap: texLoader.load(`textures/${name}_nor_gl_1k.jpg`),
    roughnessMap: texLoader.load(`textures/${name}_rough_1k.jpg`),
  };
  set.map.encoding = THREE.sRGBEncoding;
  for (const t of Object.values(set)) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return set;
}
const TEX = {
  floor: pbr('forest_floor'),
  cobble: pbr('mossy_cobblestone'),
  wall: pbr('castle_wall_slates'),
  leaves: pbr('forest_leaves_02', 'diffuse'),
  brickFloor: pbr('brick_pavement'),   // the hub town (hub.js)
  brickWall: pbr('castle_brick_07'),
};
let hdrTexture = null;
new RGBELoader(manager).load('hdri/rogland_moonlit_night_1k.hdr', (t) => { hdrTexture = t; });

manager.onLoad = () => {
  try {
    start();
  } catch (err) {
    document.getElementById('loading').innerHTML =
      '<span style="color:#ff8a8a">3D could not start: ' + err.message +
      '<br>Try Chrome or Edge on your own PC (not over remote desktop).</span>';
    throw err;
  }
};
manager.onError = (url) => console.error('failed to load ' + url);

// small geometry helpers
const v2 = (x, y) => new THREE.Vector2(x, y);
const lathe = (points, segments) => new THREE.LatheGeometry(points.map(([x, y]) => v2(x, y)), segments);
function hash3(x, y, z) {
  return (Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1;
}
// roughen a smooth code-built shape so cloth and bark look ragged (same offset for vertices sharing a spot)
function jitter(geo, amount) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = +pos.getX(i).toFixed(3);
    const y = +pos.getY(i).toFixed(3);
    const z = +pos.getZ(i).toFixed(3);
    pos.setXYZ(i, x + hash3(x, y, z) * amount, y + hash3(y, z, x) * amount * 0.5, z + hash3(z, x, y) * amount);
  }
  geo.computeVertexNormals();
  return geo;
}
function distToPolyline(x, z, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}
const near = (x, z, p, r) => Math.hypot(x - p.x, z - p.z) < r;
const pathDist = (x, z) => Math.min(distToPolyline(x, z, SOUTH_PATH), distToPolyline(x, z, NORTH_PATH));
// where the forest leaves room: paths, side trails, clearings, the ruins, the ravine and the arena
function openAt(x, z) {
  if (pathDist(x, z) < 4.5) return true;
  if (distToPolyline(x, z, [[0.5, 20], [WEST.x, WEST.z]]) < 2.6) return true;
  if (distToPolyline(x, z, [[0.3, 15], [EAST.x, EAST.z]]) < 2.6) return true;
  if (near(x, z, CAMP, 8) || near(x, z, RUINS, 14.5) || near(x, z, WEST, 6.5) || near(x, z, EAST, 6.5)) return true;
  if (Math.abs(x) < 7 && z < -11 && z > -31) return true;
  return near(x, z, ARENA, 12);
}
const inPlayArea = (x, z) => x > BOUNDS.minX - 1 && x < BOUNDS.maxX + 1 && z > BOUNDS.minZ && z < BOUNDS.maxZ + 1 &&
  (z > -11.5 || Math.abs(x) < 8 || near(x, z, ARENA, ARENA.r + 1));

// the first map's ground height (data/world.js HILLS + EDGE_ROLL). Everything that stands on the ground asks this:
// the terrain mesh, trees, rocks, enemies, items, the hero, clicks and spells.
const smooth01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rollNoise(x, z) {
  return Math.sin(x * EDGE_ROLL.scale * 1.0 + 1.3) * Math.cos(z * EDGE_ROLL.scale * 0.8 - 0.7) * 0.6
    + Math.sin((x + z) * EDGE_ROLL.scale * 1.9 + 2.1) * 0.4;
}
function terrainAt(x, z) {
  let h = 0;
  for (const hl of HILLS) {
    const d = Math.hypot(x - hl.x, z - hl.z);
    h = Math.max(h, hl.h * (1 - smooth01(hl.r * hl.flat, hl.r, d)));
  }
  // outside the walkable bounds the forest floor rolls up into hills (never inside, so paths and plazas stay flat)
  const out = Math.max(BOUNDS.minX - x, x - BOUNDS.maxX, BOUNDS.minZ - z, z - BOUNDS.maxZ, 0);
  if (out > 0) h += smooth01(0, EDGE_ROLL.rise, out) * EDGE_ROLL.amp * (0.65 + 0.35 * rollNoise(x, z));
  return h;
}

function start() {
  document.getElementById('loading').remove();

  // ---------- renderer, scene, camera ----------
  let quality = QUALITY[params.get('q')] || QUALITY.high;
  let pixelRatio = quality.ratio;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: TEST_MODE });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const NIGHT_FOG = new THREE.Color(0x0b1020);
  scene.background = NIGHT_FOG.clone();
  scene.fog = new THREE.FogExp2(NIGHT_FOG.clone(), 0.034);

  // the real night sky photo lights everything softly (image-based lighting) and gives metal real reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  hdrTexture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(hdrTexture).texture;
  hdrTexture.dispose();
  pmrem.dispose();
  const ENV_INTENSITY = 0.16;

  // far plane just past where the fog swallows everything: nothing beyond it is drawn at all
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 90);
  const cam = { pitch: 50, dist: 13, zoom: 1, shake: 0, focus: new THREE.Vector3(), auto: false, combat: 0, boss: 0 };
  // ONE game clock: advances only by the frame's dt, so hit-stop and slow motion pause and slow everything
  // (enemy wind-ups, cooldowns, timers), not just the hero and the effects. Real time is only for the fps counter.
  let gameTime = 0;
  // a cutscene borrows the camera for a few seconds: { focus(), yaw, pitch, dist, start, seconds }
  let cine = null;

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0x34446e, 0x0c0a08, 0.12));
  const moon = new THREE.DirectionalLight(0x9db4ff, 1.25);
  moon.castShadow = true;
  moon.shadow.mapSize.set(quality.shadowSize || 2048, quality.shadowSize || 2048);
  Object.assign(moon.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.04;
  scene.add(moon, moon.target);

  const warmLights = [];   // flickering fire and lanterns
  function warmLight(x, y, z, intensity, distance, color = 0xff8a3a) {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y, z);
    scene.add(light);
    warmLights.push({ light, base: intensity, seed: Math.random() * 10, x, y, z });
    return light;
  }

  // ---------- keeping the hero visible ----------
  // Four layers, the way fixed-camera ARPGs do it:
  // 1. level design: trees on the camera side of any open ground, and along the map's south and side edges, are
  //    grown short (see the forest below),
  // 2. a wide cutaway (Diablo-style): anything taller than ~1.5 m standing between the camera and the hero (south of
  //    him, within ~9 m to either side) is dithered away, leaving stumps and low parts (Dan 12/09: trees cluttered the
  //    screen near the left, right and bottom edges),
  // 3. anything still covering the hero is cut away in a soft oval around him,
  // 4. if he is hidden anyway, his silhouette shows through (like Diablo / WoW).
  const OCC_RADIUS = 0.22;
  const occ = {
    occCenter: { value: new THREE.Vector2(0.5, 0.5) }, occDepth: { value: 0 }, occRadius: { value: OCC_RADIUS },
    occAspect: { value: 1 }, occRes: { value: new THREE.Vector2(1, 1) }, occHero: { value: new THREE.Vector3() },
  };
  const seeThroughDone = new WeakSet();
  function seeThrough(material) {
    if (seeThroughDone.has(material)) return material;
    seeThroughDone.add(material);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, occ);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vOccDepth;\nvarying vec3 vOccWorld;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vOccDepth = -mvPosition.z;
          vec4 occW = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            occW = instanceMatrix * occW;
          #endif
          vOccWorld = (modelMatrix * occW).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vOccDepth;
          varying vec3 vOccWorld;
          uniform vec2 occCenter;
          uniform float occDepth;
          uniform float occRadius;
          uniform float occAspect;
          uniform vec2 occRes;
          uniform vec3 occHero;`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if (occRadius > 0.0) {
            // the wide cutaway: tall things on the camera's side of the hero (the camera looks north, so south = +z)
            float toward = vOccWorld.z - occHero.z;
            float cut = smoothstep(0.6, 2.2, toward) * smoothstep(17.0, 12.0, toward)
              * smoothstep(10.0, 6.5, abs(vOccWorld.x - occHero.x)) * smoothstep(1.1, 1.8, vOccWorld.y) * 0.93;
            // the close oval: things in front of the hero cover him from below and above on screen
            float oval = 0.0;
            if (vOccDepth < occDepth) {
              vec2 q = (gl_FragCoord.xy / occRes - occCenter) * vec2(occAspect, 0.75);
              oval = smoothstep(occRadius, occRadius * 0.4, length(q)) * smoothstep(0.0, 1.0, occDepth - vOccDepth);
            }
            float fade = max(cut, oval);
            // 4x4 ordered dither: a fine, even screen instead of a coarse checkerboard
            vec2 p4 = mod(floor(gl_FragCoord.xy), 4.0);
            vec2 a2 = mod(p4, 2.0);
            vec2 b2 = floor(p4 / 2.0);
            float bayer = 4.0 * mod(2.0 * a2.x + 3.0 * a2.y, 4.0) + mod(2.0 * b2.x + 3.0 * b2.y, 4.0);
            if (fade > (bayer + 0.5) / 16.0) discard;
          }`);
    };
    material.customProgramCacheKey = () => 'seeThrough';
    return material;
  }
  const heroView = new THREE.Vector3();
  function updateOcclusion(width, height) {
    occ.occHero.value.copy(hero.holder.position);
    heroView.set(hero.holder.position.x, 1.0, hero.holder.position.z).applyMatrix4(camera.matrixWorldInverse);
    occ.occDepth.value = -heroView.z - 0.6;
    heroView.set(hero.holder.position.x, 1.0, hero.holder.position.z).project(camera);
    occ.occCenter.value.set(heroView.x * 0.5 + 0.5, heroView.y * 0.5 + 0.5);
    occ.occAspect.value = width / height;
    occ.occRes.value.set(width, height);
  }

  // ---------- helpers for scanned models ----------
  const obstacles = [];   // { x, z, r } circles nothing can walk through
  function prepare(object) {
    object.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material;
      m.envMapIntensity = ENV_INTENSITY;
      if (m.map) m.map.anisotropy = 4;
      if (m.alphaTest > 0 || m.transparent) o.castShadow = m.alphaTest > 0;
      seeThrough(m);
    });
    return object;
  }
  const sizeCache = {};
  function modelSize(id) {
    if (!sizeCache[id]) {
      const box = new THREE.Box3().setFromObject(models[id]);
      sizeCache[id] = { box, size: box.getSize(new THREE.Vector3()) };
    }
    return sizeCache[id];
  }
  function place(id, x, z, opts = {}) {
    const object = prepare(models[id].clone());
    const { box, size } = modelSize(id);
    const scale = opts.height ? opts.height / size.y : (opts.scale || 1);
    object.scale.setScalar(scale);
    object.rotation.y = opts.rot || 0;
    // center the model on (x, z) and sit it on the ground
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    const off = new THREE.Vector3(-cx * scale, 0, -cz * scale).applyAxisAngle(new THREE.Vector3(0, 1, 0), object.rotation.y);
    object.position.set(x + off.x, (opts.y || 0) + terrainAt(x, z) - box.min.y * scale, z + off.z);
    scene.add(object);
    if (opts.collide !== false) {
      const r = opts.radius ?? Math.max(size.x, size.z) * scale * 0.4;
      if (r > 0.15) obstacles.push({ x, z, r });
    }
    return object;
  }
  // invisible wall: a row of collision circles (the forest or cliffs drawn on top of it sell it)
  function barrier(x1, z1, x2, z2) {
    const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.1);
    for (let i = 0; i <= n; i++) obstacles.push({ x: x1 + (x2 - x1) * i / n, z: z1 + (z2 - z1) * i / n, r: 0.9 });
  }

  // ---------- ground: scanned forest floor, cobbled paths and plazas with soft edges ----------
  function tiled(set, rx, ry) {
    const out = {};
    for (const [k, t] of Object.entries(set)) {
      out[k] = t.clone();
      out[k].repeat.set(rx, ry);
      out[k].anisotropy = renderer.capabilities.getMaxAnisotropy();
      out[k].needsUpdate = true;
    }
    return out;
  }
  // the ground follows terrainAt(): a finely divided sheet lifted into the hills (local +z becomes world up)
  const groundGeo = new THREE.PlaneGeometry(100, 130, 160, 208);
  {
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, terrainAt(pos.getX(i), -pos.getY(i) - 7));
    groundGeo.computeVertexNormals();
  }
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ ...tiled(TEX.floor, 23, 30), color: 0x77776f, envMapIntensity: ENV_INTENSITY }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -7;
  ground.receiveShadow = true;
  scene.add(ground);

  function radialCanvas(size, stops) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }
  const softDisc = new THREE.CanvasTexture(radialCanvas(256, [[0, '#fff'], [0.72, '#fff'], [1, '#000']]));
  function plazaAt(x, z, r) {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(r, 64),
      // rained on, like the hub's stone: a clear water film over each cobble
      new THREE.MeshPhysicalMaterial({
        ...tiled(TEX.cobble, r, r), color: 0xb8b4aa, envMapIntensity: ENV_INTENSITY, transparent: true, alphaMap: softDisc,
        polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, clearcoat: 0.4, clearcoatRoughness: 0.2,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.01, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  plazaAt(RUINS.x, RUINS.z + 1, 8.5);
  plazaAt(ARENA.x, ARENA.z, 11);
  // fallen leaves drift over the plaza edge
  const leafRing = new THREE.Mesh(
    new THREE.RingGeometry(6.5, 11, 64),
    new THREE.MeshStandardMaterial({
      ...tiled(TEX.leaves, 6, 6), color: 0x6a6258, envMapIntensity: ENV_INTENSITY, transparent: true,
      alphaMap: new THREE.CanvasTexture(radialCanvas(256, [[0, '#000'], [0.6, '#000'], [0.78, '#fff'], [0.9, '#888'], [1, '#000']])),
      polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false,
    }),
  );
  leafRing.rotation.x = -Math.PI / 2;
  leafRing.position.y = 0.015;
  leafRing.receiveShadow = true;
  scene.add(leafRing);

  // the old road: a strip of mossy cobbles that leads the eye (and the player) from camp to the arena
  const edgeCanvas = document.createElement('canvas');
  edgeCanvas.width = 64;
  edgeCanvas.height = 4;
  {
    const g = edgeCanvas.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, '#000');
    grad.addColorStop(0.25, '#fff');
    grad.addColorStop(0.75, '#fff');
    grad.addColorStop(1, '#000');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 4);
  }
  const roadMat = new THREE.MeshPhysicalMaterial({
    ...tiled(TEX.cobble, 1, 1), color: 0x9a968c, envMapIntensity: ENV_INTENSITY, transparent: true,
    alphaMap: new THREE.CanvasTexture(edgeCanvas), polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false,
    clearcoat: 0.4, clearcoatRoughness: 0.2,
  });
  function road(points, width) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const steps = Math.ceil(curve.getLength() * 2);
    const pos = [];
    const uv = [];
    const index = [];
    let travelled = 0;
    let last = null;
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps);
      const t = curve.getTangentAt(i / steps);
      const side = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(width / 2);
      if (last) travelled += p.distanceTo(last);
      last = p;
      pos.push(p.x - side.x, 0.012, p.z - side.z, p.x + side.x, 0.012, p.z + side.z);
      uv.push(0, travelled / width, 1, travelled / width);
      if (i > 0) {
        const a = (i - 1) * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  road(SOUTH_PATH, 2.6);
  road(NORTH_PATH, 2.6);

  // ---------- ruins: mossy stone walls, broken columns, fallen blocks ----------
  const stone = (w, h, d) => seeThrough(new THREE.MeshStandardMaterial({
    ...tiled(TEX.wall, Math.max(w, d) / 2.2, h / 2.2), color: 0xa8a49a, envMapIntensity: ENV_INTENSITY,
  }));
  function block(x, y, z, w, h, d, rot = 0, collide = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone(w, h, d));
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.y = rot;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    if (collide) {
      // walls are long: cover them with a row of circles
      const n = Math.max(1, Math.round(Math.max(w, d) / 0.9));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n - 0.5;
        const along = Math.max(w, d) * t;
        const ax = w >= d ? along : 0;
        const az = w >= d ? 0 : along;
        obstacles.push({ x: x + ax * Math.cos(rot) + az * Math.sin(rot), z: z - ax * Math.sin(rot) + az * Math.cos(rot), r: Math.min(w, d) / 2 + 0.25 });
      }
    }
    return mesh;
  }
  function brokenWall(x, z, len, height, rot) {
    block(x, 0, z, len, height, 0.8, rot);
    // jagged top: a few leftover stones of different heights
    for (let i = 0; i < 3; i++) {
      const along = (Math.random() - 0.5) * len * 0.8;
      const h = 0.3 + Math.random() * 0.9;
      block(x + along * Math.cos(rot), height, z - along * Math.sin(rot), 0.6 + Math.random() * 0.8, h, 0.75, rot, false);
    }
  }
  const columnMats = {};
  function column(x, z, height) {
    const key = Math.round(height);
    columnMats[key] = columnMats[key] || seeThrough(new THREE.MeshStandardMaterial({
      ...tiled(TEX.wall, 1.5, Math.max(1, height / 1.6)), color: 0x8e8e8a, envMapIntensity: ENV_INTENSITY,
    }));
    const mat = columnMats[key];
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, height, 14), mat);
    shaft.position.set(x, height / 2 + 0.3, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 1.1), mat);
    base.position.set(x, 0.15, z);
    for (const m of [shaft, base]) {
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    }
    obstacles.push({ x, z, r: 0.6 });
  }

  // north wall with the great sealed gate
  brokenWall(-5.2, GATE.z, 6, 4.2, 0);
  brokenWall(5.2, GATE.z, 6, 3.4, 0);
  block(-1.9, 0, GATE.z, 0.9, 5, 1.1, 0);
  block(1.9, 0, GATE.z, 0.9, 5, 1.1, 0);
  block(0, 4.4, GATE.z, 4.7, 0.9, 1.15, 0, false);
  const door = place('large_castle_door', 0, GATE.z + 0.1, { height: 4.3, radius: 0 });
  const doorBlock = { x: 0, z: GATE.z, r: 1.4 };
  obstacles.push(doorBlock);
  // three dark sockets over the gate wait for the star fragments
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x1a1c24, roughness: 0.4, metalness: 0.6, envMapIntensity: 0.5 });
  const sockets = [-0.9, 0, 0.9].map((sx, i) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), socketMat);
    m.position.set(sx, i === 1 ? 4.95 : 4.75, GATE.z + 0.62);
    scene.add(m);
    return m;
  });
  // side walls that have mostly collapsed
  brokenWall(-10.5, -5, 5, 2.6, Math.PI / 2 - 0.2);
  brokenWall(10.8, -4, 4, 1.8, Math.PI / 2 + 0.25);
  brokenWall(-9.5, 5.5, 3, 1.2, Math.PI / 2 + 0.5);
  // ring of columns, most of them broken
  [[-6.5, -4, 4.6], [6.5, -4, 2.2], [-7.4, 1.6, 1.4], [7.4, 1.8, 3.8], [-4.2, 6.2, 0.9], [4.6, 6, 2.8]]
    .forEach(([x, z, h]) => column(x, z, h));
  // fallen blocks
  [[3, -7.2, 0.5], [-2.8, 7.6, 1.1], [9, 0, 0.3], [-8.6, -1.6, 2]].forEach(([x, z, r]) => {
    const s = 0.6 + Math.random() * 0.5;
    const m = block(x, 0, z, s * 1.6, s, s, r);
    m.rotation.z = (Math.random() - 0.5) * 0.4;
  });

  // centerpiece: the gothic statue on a plinth, lanterns at its feet
  block(0, 0, -4, 2.4, 0.7, 2.4, 0);
  place('gothic_statue', 0, -4, { height: 2.7, y: 0.7, rot: 0, radius: 1.4 });
  place('Lantern_01', -0.85, -2.95, { height: 0.45, y: 0.7, collide: false });
  warmLight(-0.85, 1.1, -2.95, 1.6, 7);
  place('Lantern_01', 0.85, -2.95, { height: 0.45, y: 0.7, collide: false });
  warmLight(0.85, 1.1, -2.95, 1.6, 7);
  place('treasure_chest', -3.2, -8.6, { height: 0.7, rot: 0.3 });
  place('Lantern_01', -4.4, -8.4, { height: 0.45, collide: false });
  warmLight(-4.4, 0.5, -8.4, 1.4, 6);

  // Elder Lumen's camp at the south end of the road, the warm heart of the map
  const FIRE_POS = new THREE.Vector3(CAMP.x + 1, 0, CAMP.z);
  place('stone_fire_pit', FIRE_POS.x, FIRE_POS.z, { height: 0.45, radius: 0.9 });
  const fireLight = warmLight(FIRE_POS.x, 1.2, FIRE_POS.z, 5.5, 16, 0xff7a2a);
  // the campfire throws real shadows (Lumen, the hero, the stones) - one shadow-casting fire per map is affordable
  fireLight.castShadow = true;
  fireLight.shadow.mapSize.set(512, 512);
  fireLight.shadow.bias = -0.002;
  fireLight.shadow.radius = 2;
  fireLight.shadow.camera.near = 0.3;
  fireLight.shadow.camera.far = 14;   // only the camp; the default (500 m) re-rendered the whole forest six times a frame
  fireLight.castShadow = false;
  place('tree_stump_01', FIRE_POS.x + 2, FIRE_POS.z + 1.4, { height: 0.5, rot: 1 });
  place('dead_tree_trunk_02', FIRE_POS.x + 0.4, FIRE_POS.z - 2.6, { scale: 0.7, rot: 0.1 });
  place('Lantern_01', LUMEN_POS.x - 1.2, LUMEN_POS.z + 1.2, { height: 0.45, collide: false });
  place('dry_branches_medium_01', FIRE_POS.x + 2.2, FIRE_POS.z - 1.2, { height: 0.5, rot: 2, collide: false });

  // the wild along the road
  place('dead_tree_trunk', -11.5, 3, { scale: 1.4, rot: 0.6 });   // fallen logs
  place('dead_tree_trunk', 12.5, 7.5, { scale: 1.2, rot: 4 });
  place('dead_tree_trunk', -4.2, 17.5, { scale: 1.0, rot: 1.9 });
  place('tree_stump_01', -6.5, 10, { height: 0.8, rot: 1 });
  place('tree_stump_01', 9.5, 11, { height: 0.6, rot: 3 });
  place('boulder_01', 6, 13, { height: 1.4, rot: 4 });
  place('boulder_01', -16, 18, { height: 2.0, rot: 2.2 });
  place('boulder_01', 4.5, 26, { height: 1.2, rot: 0.4 });
  place('rock_moss_set_01', 13, 2, { scale: 0.55, rot: 0.5 });
  place('rock_moss_set_01', -4.5, 13.5, { scale: 0.45, rot: 3 });
  place('rock_moss_set_02', 16, 14.5, { scale: 0.5, rot: 1 });
  place('rock_moss_set_02', -10.5, 25, { scale: 0.5, rot: 4 });
  place('dry_branches_medium_01', -5, 9, { height: 0.5, rot: 1, collide: false });
  place('dry_branches_medium_01', -12, 18.5, { height: 0.5, rot: 2.5, collide: false });

  // north of the gate: a ravine between cliffs, then the arena of the fallen star
  place('rock_face_01', 13.5, -14, { height: 6, rot: -0.9, collide: false });
  place('rock_face_01', -13.5, -14.5, { height: 7, rot: 0.8, collide: false });
  place('rock_face_01', -9.8, -20, { height: 6.5, rot: 1.6, collide: false });
  place('rock_face_01', 10, -25, { height: 7, rot: -1.5, collide: false });
  place('rock_face_01', -10.5, -28.5, { height: 6, rot: 1.4, collide: false });
  place('rock_face_01', 9.5, -17, { height: 5, rot: -1.7, collide: false });
  place('rock_face_01', -9, -53, { height: 8, rot: 0.3, collide: false });
  place('rock_face_01', 10, -52, { height: 7.5, rot: -0.4, collide: false });
  place('dead_tree_trunk_02', -4.6, -15, { scale: 0.9, rot: 0.3 });
  place('boulder_01', 5, -22.5, { height: 1.3, rot: 1 });
  place('dry_branches_medium_01', -3.5, -26, { height: 0.5, rot: 0.7, collide: false });
  // the arena: a ring of broken columns around the crater where the star fell
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    if (Math.cos(a) > 0.8) continue;   // leave the south side open as the entrance
    column(ARENA.x + Math.sin(a) * 10.2, ARENA.z + Math.cos(a) * 10.2, [4.2, 1.6, 3.1, 0.9, 5.0, 2.4, 1.2, 3.6, 2.0][i]);
  }
  place('rock_moss_set_01', STAR_POS.x - 2.2, STAR_POS.z + 0.5, { scale: 0.5, rot: 0.2 });
  place('rock_moss_set_02', STAR_POS.x + 2.1, STAR_POS.z - 0.6, { scale: 0.5, rot: 2.6 });
  place('boulder_01', STAR_POS.x + 0.4, STAR_POS.z - 2.4, { height: 1.1, rot: 1.2 });

  // invisible walls under the forest and cliffs: nobody walks around the gate
  barrier(BOUNDS.minX, -11.6, -8.3, -11.6);
  barrier(8.3, -11.6, BOUNDS.maxX, -11.6);
  barrier(-7.5, -11.6, -7.5, -30.5);
  barrier(7.5, -11.6, 7.5, -30.5);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const x = ARENA.x + Math.sin(a) * ARENA.r;
    const z = ARENA.z + Math.cos(a) * ARENA.r;
    if (Math.cos(a) > 0 && Math.abs(x) < 4.2) continue;   // the entrance from the ravine
    obstacles.push({ x, z, r: 0.9 });
  }

  // ---------- the forest: dark firs, drawn as two instanced batches (one draw call each, any number of trees) ----------
  const firParts = [];
  const firDark = new THREE.Color(0x020403);
  const firTip = new THREE.Color(0x0b130f);
  for (let i = 0; i < 6; i++) {
    const r = 1.55 - i * 0.24;
    const cone = jitter(new THREE.ConeGeometry(r, 1.7, 9, 2), 0.12).toNonIndexed();
    cone.translate(0, 1.2 + i * 0.85, 0);
    firParts.push(cone);
  }
  const trunk = new THREE.CylinderGeometry(0.1, 0.17, 1.6, 6).toNonIndexed();
  trunk.translate(0, 0.8, 0);
  firParts.push(trunk);
  for (const part of firParts) {
    // darker deep inside the tree, lighter at the branch tips
    const pos = part.attributes.position;
    const colors = [];
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const radial = Math.hypot(pos.getX(i), pos.getZ(i));
      c.copy(firDark).lerp(firTip, THREE.MathUtils.clamp(radial / 1.2 + pos.getY(i) / 14, 0, 1));
      colors.push(c.r, c.g, c.b);
    }
    part.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    part.deleteAttribute('uv');
  }
  const firGeo = mergeBufferGeometries(firParts);
  const firMat = seeThrough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.25 }));
  const nearFirs = [];
  const farFirs = [];
  // the camera always looks north, so a tall tree just south of open ground would stand between it and the hero:
  // those spots grow young, short firs instead (PoE builds its levels the same way)
  const facesOpenGround = (x, z) => [2.5, 5, 7.5].some(k => openAt(x, z - k) && inPlayArea(x, z - k));
  // the map's south edge (anything with walkable ground up to 12 m north of it) and the first few metres beyond the
  // side edges: short trees, so the border frames the play area instead of walling the camera off (Dan 12/09)
  const southOfPlay = (x, z) => [3, 6, 9, 12].some(k => inPlayArea(x, z - k));
  const besidePlay = (x, z) => [-9, -5, 5, 9].some(k => inPlayArea(x + k, z)) && !inPlayArea(x, z);
  for (let gx = -46; gx <= 46; gx += 2.6) {
    for (let gz = -80; gz <= 62; gz += 2.6) {
      const x = gx + (Math.random() - 0.5) * 2.2;
      const z = gz + (Math.random() - 0.5) * 2.2;
      if (openAt(x, z)) continue;
      const inside = inPlayArea(x, z);
      if (Math.random() > (inside ? 0.45 : 0.7)) continue;
      if (inside && obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1)) continue;
      let s = inside ? 0.9 + Math.random() * 0.7 : 1.1 + Math.random() * 1.3;
      if (facesOpenGround(x, z)) s = 0.3 + Math.random() * 0.12;
      else if (!inside && southOfPlay(x, z)) s = 0.32 + Math.random() * 0.15;
      else if (besidePlay(x, z)) {
        if (Math.random() < 0.35) continue;   // thinner, too
        s = 0.38 + Math.random() * 0.22;
      }
      (Math.hypot(x, z - (-7)) < 60 ? nearFirs : farFirs).push({ x, z, s });
      if (inside) obstacles.push({ x, z, r: 0.55 });
    }
  }
  function firBatch(list, shadows) {
    const mesh = new THREE.InstancedMesh(firGeo, firMat, list.length);
    const m4 = new THREE.Matrix4();
    list.forEach(({ x, z, s }, i) => {
      m4.compose(new THREE.Vector3(x, terrainAt(x, z) - 0.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)),
        new THREE.Vector3(s, s * (0.9 + Math.random() * 0.5), s));
      mesh.setMatrixAt(i, m4);
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;   // instances spread far beyond the base tree's bounds
    scene.add(mesh);
  }
  firBatch(nearFirs, true);
  firBatch(farFirs, false);

  // ferns and shrubs: each scanned model holds four variants; each variant becomes one instanced batch
  function scatterInstanced(id, count, hMin, hMax, accept) {
    const variants = [];
    models[id].updateMatrixWorld(true);
    models[id].traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone();
      geo.computeBoundingBox();
      const box = geo.boundingBox;
      geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      o.material.envMapIntensity = ENV_INTENSITY;
      variants.push({ geo, material: o.material, height: box.max.y - box.min.y, spots: [] });
    });
    for (let tries = 0, placed = 0; placed < count && tries < count * 30; tries++) {
      const x = BOUNDS.minX + Math.random() * (BOUNDS.maxX - BOUNDS.minX);
      const z = BOUNDS.minZ + Math.random() * (BOUNDS.maxZ - BOUNDS.minZ);
      if (!inPlayArea(x, z) || !accept(x, z)) continue;
      if (obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.4)) continue;
      variants[placed % variants.length].spots.push({ x, z, h: hMin + Math.random() * (hMax - hMin) });
      placed++;
    }
    const m4 = new THREE.Matrix4();
    for (const v of variants) {
      const mesh = new THREE.InstancedMesh(v.geo, v.material, v.spots.length);
      v.spots.forEach(({ x, z, h }, i) => {
        const s = h / v.height;
        m4.compose(new THREE.Vector3(x, terrainAt(x, z) - 0.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(s, s, s));
        mesh.setMatrixAt(i, m4);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
  }
  const offRoad = (x, z) => pathDist(x, z) > 2.2 && !near(x, z, RUINS, 8) && !near(x, z, ARENA, 10.5) && !near(x, z, CAMP, 4);
  scatterInstanced('fern_02', 260, 0.5, 1.0, offRoad);
  scatterInstanced('shrub_02', 60, 0.7, 1.2, (x, z) => offRoad(x, z) && !openAt(x, z));

  // ---------- mist and moonbeams ----------
  function mistCanvas() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 30 + Math.random() * 70;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(255,255,255,0.22)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      // draw wrapped so the texture tiles seamlessly
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        g.save();
        g.translate(ox, oy);
        g.fillRect(x - r, y - r, r * 2, r * 2);
        g.restore();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // the mist layers follow the hero in whole texture tiles, so they cover any size of map without sliding
  const MIST_TILE = 70 / 3;
  const mists = [];
  for (let i = 0; i < 4; i++) {
    const tex = mistCanvas();
    tex.repeat.set(3, 3);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({
      map: tex, color: 0x6f84aa, transparent: true, opacity: 0.07, depthWrite: false, fog: true,
    }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.25 + i * 0.35;
    scene.add(mesh);
    mists.push({ mesh, tex, vx: (Math.random() - 0.5) * 0.006, vy: (Math.random() - 0.5) * 0.006 });
  }
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 64;
  beamCanvas.height = 256;
  {
    const g = beamCanvas.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 256);
    const side = g.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, 'rgba(0,0,0,1)');
    side.addColorStop(0.5, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = side;
    g.fillRect(0, 0, 64, 256);
  }
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  const beams = [];
  [[-3, -6, 2.6], [5, 1, 3.4], [-6, 4, 2.2], [-12, 21, 2.4], [13, 11, 2.2], [2, -38, 3.2], [-1, 24, 2]].forEach(([x, z, w]) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, 16), new THREE.MeshBasicMaterial({
      map: beamTex, color: 0x9fb8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    mesh.position.set(x, 7, z);
    mesh.rotation.z = 0.45;   // slanted like the moonlight
    scene.add(mesh);
    beams.push(mesh);
  });

  // ---------- the wanderer: a code-built placeholder hero (your drawn or modeled hero replaces this) ----------
  // A jointed rig (hips, torso, head, shoulders, elbows, hips, knees) so walking and sword swings move the whole body.
  const cloth = new THREE.MeshStandardMaterial({ color: 0x1d1c23, roughness: 0.95, envMapIntensity: 0.3, side: THREE.DoubleSide });
  const darkCloth = new THREE.MeshStandardMaterial({ color: 0x121117, roughness: 1, envMapIntensity: 0.2 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x33261c, roughness: 0.75, envMapIntensity: 0.35 });
  const plate = new THREE.MeshStandardMaterial({ color: 0x4d525b, metalness: 0.9, roughness: 0.42, envMapIntensity: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 1, roughness: 0.26, envMapIntensity: 1.2 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.6, 3.2), toneMapped: false });
  const limb = (r1, r2, len, mat, seg = 8) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
    m.position.y = -len / 2;   // hangs down from its joint
    return m;
  };
  const joint = (x, y, z, ...children) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(...children);
    return g;
  };

  // the player's progress: level, gear, bag and currency. `dry` counts item drops since the last Bright one.
  // Nothing is saved yet: a reload starts over (saving is its own design discussion).
  const player = { level: 1, xp: 0, stardust: 0, bag: new Array(REWARD.bag).fill(null), equip: {}, dry: 0 };
  player.equip.weapon = Loot.rollItem(0, 0, Math.random, 'weapon');   // a Dull blade, so the first upgrade feels like one
  let stats = Loot.computeStats(player.level, player.equip);
  const hero = { holder: new THREE.Group(), body: new THREE.Group(), hp: stats.maxHp, target: null, lockUntil: 0, dodge: null, dead: false,
    slash: null, wantTalk: false, stuckFor: 0, rig: {} };
  {
    const rig = hero.rig;
    // two outfits on the same rig (Dan 12/10): the armoured 'knight' and the original hooded wanderer ('hooded',
    // the dark robe, big pointed hood, black face with glowing eyes and red scarf of the first 3D tests)
    const outfit = (name, ...objs) => objs.forEach(o => o.traverse((m) => { m.userData.outfit = name; }));
    // legs: thigh -> knee -> boot
    rig.legs = [-1, 1].map((side) => {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.24), leather);
      boot.position.set(0, -0.43, 0.04);
      const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.26, 8, 1, true), plate);
      greave.position.set(0, -0.2, 0.012);
      outfit('knight', greave);
      const knee = joint(0, -0.44, 0, limb(0.055, 0.045, 0.42, darkCloth), greave, boot);
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), plate);
      kneeCap.position.set(0, -0.43, 0.04);
      outfit('knight', kneeCap);
      const thigh = joint(side * 0.1, 0.95, 0, limb(0.075, 0.058, 0.44, darkCloth), kneeCap, knee);
      return { thigh, knee, boot };
    });
    // hips: belt, a skirt of leather strips over the thighs
    const hips = joint(0, 0.95, 0);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 6, 16), leather);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.8, 1);
    const skirt = new THREE.Mesh(jitter(new THREE.CylinderGeometry(0.18, 0.27, 0.42, 12, 2, true), 0.02), cloth);
    skirt.position.y = -0.2;
    skirt.scale.z = 0.8;
    hips.add(belt, skirt);
    // torso: dark plate over leather, pauldrons, gorget
    const torso = joint(0, 0.97, 0);
    const chest = new THREE.Mesh(lathe([[0.001, 0], [0.16, 0.01], [0.17, 0.15], [0.215, 0.36], [0.2, 0.5], [0.12, 0.58], [0.001, 0.6]], 16), plate);
    chest.scale.z = 0.72;
    const tabard = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.5, 1, 4), new THREE.MeshStandardMaterial({ color: 0x5a1f18, roughness: 0.9, envMapIntensity: 0.3, side: THREE.DoubleSide }));
    tabard.position.set(0, -0.08, 0.16);
    hero.tabard = tabard;
    const pauldrons = [-1, 1].map((side) => {
      const g = new THREE.Group();
      for (let i = 0; i < 2; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.13 - i * 0.02, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plate);
        p.position.set(side * 0.02 * i, -i * 0.06, 0);
        p.scale.set(1.1, 0.75, 1);
        g.add(p);
      }
      g.position.set(side * 0.24, 0.52, 0);
      g.rotation.z = -side * 0.45;
      return g;
    });
    const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.1, 12), plate);
    gorget.position.y = 0.6;
    // head: deep hood, shadowed face, a cloth mask and two cold eyes
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), cloth);
    hood.scale.set(1, 1.12, 1.15);
    const hoodPeak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 10), cloth);
    hoodPeak.position.set(0, 0.1, -0.1);
    hoodPeak.rotation.x = -1.2;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.095, 16), new THREE.MeshBasicMaterial({ color: 0x020203 }));
    face.position.set(0, -0.01, 0.15);
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), darkCloth);
    mask.position.set(0, 0.0, 0.07);
    mask.scale.set(0.95, 1, 1);
    const eyes = [-0.035, 0.035].map((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), eyeMat);
      e.position.set(ex, 0.015, 0.155);
      return e;
    });
    const head = joint(0, 0.76, 0.01, hood, hoodPeak, face, mask, ...eyes);
    // arms: shoulder -> elbow -> hand; the sword sits in the right hand
    rig.arms = [-1, 1].map((side) => {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), leather);
      hand.position.y = -0.3;
      const vambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.2, 8, 1, true), plate);
      vambrace.position.y = -0.17;
      outfit('knight', vambrace);
      const elbow = joint(0, -0.3, 0, limb(0.045, 0.04, 0.29, darkCloth), vambrace, hand);
      const shoulder = joint(side * 0.25, 0.48, 0, limb(0.055, 0.047, 0.3, darkCloth), elbow);
      shoulder.rotation.z = side * 0.12;
      if (side === -1) hero.leftHand = hand;   // casters throw their spells from the left hand
      return { shoulder, elbow };
    });
    const swordPivot = new THREE.Group();
    swordPivot.position.y = -0.31;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.012), steel);
    blade.position.y = 0.55;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 4), steel);
    tip.position.y = 1.0;
    tip.rotation.y = Math.PI / 4;
    tip.scale.z = 0.3;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.05), plate);
    guard.position.y = 0.14;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), leather);
    grip.position.y = 0.03;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), plate);
    pommel.position.y = -0.08;
    swordPivot.add(blade, tip, guard, grip, pommel);
    rig.arms[1].elbow.add(swordPivot);
    hero.sword = swordPivot;
    hero.blade = blade;
    // the cape hangs from the shoulders and is bent every frame by speed and wind (see updateCape)
    const capeGeo = new THREE.PlaneGeometry(0.42, 1.05, 6, 12);
    capeGeo.translate(0, -0.525, 0);
    const capePos = capeGeo.attributes.position;
    for (let i = 0; i < capePos.count; i++) {
      // ragged hem
      if (capePos.getY(i) < -1.0) capePos.setY(i, capePos.getY(i) + Math.random() * 0.14);
      const x = capePos.getX(i) * (1 + (-capePos.getY(i)) * 0.3);   // flares toward the hem
      capePos.setX(i, x);
      capePos.setZ(i, -x * x * 1.6);   // wraps around the back instead of hanging like a board
    }
    const cape = new THREE.Mesh(capeGeo, cloth);
    cape.position.set(0, 0.56, -0.12);
    // a short ragged mantle over the shoulders, under the hood
    const mantle = new THREE.Mesh(jitter(lathe([[0.1, 0.24], [0.24, 0.14], [0.33, 0.0], [0.35, -0.1]], 16), 0.018), cloth);
    mantle.position.y = 0.5;
    mantle.scale.z = 0.78;
    hero.cape = { mesh: cape, base: Float32Array.from(capePos.array), sway: 0 };
    outfit('knight', chest, tabard, ...pauldrons, gorget, mantle, hood, hoodPeak, face, mask, ...eyes, belt, skirt, cape);
    // the hooded wanderer: a long robe in two parts (chest on the torso, a wide bell skirt on the hips, so the legs
    // still stride under the hem), a big hood with a long tip falling back, a black face with two cold eyes,
    // wide sleeves and the red scarf streaming behind (the cape's sway drives it)
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x1a1b2b, roughness: 1, envMapIntensity: 0.15, side: THREE.DoubleSide });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0x8a2f20, roughness: 0.9, envMapIntensity: 0.3, side: THREE.DoubleSide });
    const robeTop = new THREE.Mesh(jitter(lathe([[0.001, -0.02], [0.2, 0], [0.22, 0.2], [0.24, 0.42], [0.17, 0.56], [0.08, 0.64], [0.001, 0.65]], 16), 0.012), robeMat);
    robeTop.scale.z = 0.8;
    const robeSkirt = new THREE.Mesh(jitter(lathe([[0.2, 0.06], [0.27, -0.25], [0.37, -0.6], [0.44, -0.8]], 18), 0.02), robeMat);
    robeSkirt.scale.z = 0.85;
    hips.add(robeSkirt);
    const bigHood = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), robeMat);
    bigHood.scale.set(1, 1.15, 1.1);
    bigHood.position.set(0, 0.02, -0.02);
    const hoodTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 10), robeMat);
    hoodTip.position.set(0, 0.16, -0.2);
    hoodTip.rotation.x = -1.05;
    const voidFace = new THREE.Mesh(new THREE.CircleGeometry(0.115, 16), new THREE.MeshBasicMaterial({ color: 0x020203 }));
    voidFace.position.set(0, 0.0, 0.19);
    const coldEyes = [-0.045, 0.045].map((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), eyeMat);
      e.position.set(ex, 0.02, 0.2);
      return e;
    });
    head.add(bigHood, hoodTip, voidFace, ...coldEyes);
    const sleeves = rig.arms.map((a) => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.3, 10, 1, true), robeMat);
      s.position.y = -0.2;
      a.elbow.add(s);   // on the forearm, flaring at the wrist
      return s;
    });
    const scarf = new THREE.Mesh(capeGeo, scarfMat);   // shares the cape geometry, so it ripples with it
    scarf.scale.set(0.42, 0.75, 1);
    scarf.position.set(0.08, 0.6, -0.16);
    hero.scarf = scarf;
    outfit('hooded', robeTop, robeSkirt, bigHood, hoodTip, voidFace, ...coldEyes, ...sleeves, scarf);
    torso.add(chest, tabard, ...pauldrons, gorget, mantle, head, cape, robeTop, scarf, ...rig.arms.map(a => a.shoulder));
    Object.assign(rig, { hips, torso, head });
    hero.body.add(hips, torso, ...rig.legs.map(l => l.thigh));
    // the very first wanderer (12/05, 629d84b), rebuilt as it was: one bell-shaped cloak, a big hood with a tip,
    // a black face with two cold eyes, a red scarf and a sword at the hip. It has no joints, so it moves as one piece
    // (bob, lean, roll, squash) while the rig runs unseen underneath ('Original hooded' in the Hero row)
    {
      const oCloth = new THREE.MeshStandardMaterial({ color: 0x24232b, roughness: 0.95, envMapIntensity: 0.3 });
      const oScarf = new THREE.MeshStandardMaterial({ color: 0x6e2a1d, roughness: 0.9, envMapIntensity: 0.3 });
      const cloak = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.001, 0), new THREE.Vector2(0.44, 0.02), new THREE.Vector2(0.4, 0.45), new THREE.Vector2(0.31, 0.95),
        new THREE.Vector2(0.24, 1.22), new THREE.Vector2(0.15, 1.36), new THREE.Vector2(0.001, 1.38)], 20), oCloth);
      cloak.scale.z = 0.8;
      const oHood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), oCloth);
      oHood.position.set(0, 1.5, -0.02);
      oHood.scale.set(1, 1.15, 1.1);
      const oTip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 10), oCloth);
      oTip.position.set(0, 1.62, -0.16);
      oTip.rotation.x = -1.1;
      const oFace = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: 0x020203 }));
      oFace.position.set(0, 1.48, 0.2);
      const oEyes = [-0.045, 0.045].map((ex) => {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), eyeMat);
        e.position.set(ex, 1.5, 0.205);
        return e;
      });
      const oScarfMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.03).translate(0, -0.35, 0), oScarf);
      oScarfMesh.position.set(0.1, 1.34, -0.2);
      oScarfMesh.rotation.x = 0.25;
      const oArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.6, 8), darkCloth);
      oArm.position.set(0.32, 1.0, 0.05);
      oArm.rotation.z = 0.25;
      const oSword = new THREE.Group();
      oSword.position.set(0.38, 0.78, 0.12);
      oSword.rotation.x = 0.35;
      const oBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.012), steel);
      oBlade.position.y = -0.55;
      const oGuard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.05), steel);
      oGuard.position.y = -0.06;
      oSword.add(oBlade, oGuard);
      const first = new THREE.Group();
      first.add(cloak, oHood, oTip, oFace, ...oEyes, oScarfMesh, oArm, oSword);
      outfit('original', first);
      hero.body.add(first);
    }
    hero.body.traverse(o => { if (o.isMesh && o.material !== eyeMat) o.castShadow = true; });
    hero.body.traverse(o => o.layers.set(1));   // layer 1 = the hero, so HD-2D can draw him separately
    hero.holder.add(hero.body);
    hero.holder.position.set(START.x, 0, START.z);
    hero.holder.rotation.y = Math.PI;
    scene.add(hero.holder);
  }
  // x-ray silhouette: drawn only where something stands in front of the hero (layer 2, Hybrid look only)
  const silhouetteMat = new THREE.MeshBasicMaterial({ color: 0x3f8fae, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });
  const heroMeshes = [];
  hero.body.traverse((o) => { if (o.isMesh) heroMeshes.push(o); });
  for (const o of heroMeshes) {
    o.renderOrder = 2;   // after the world and the silhouette, so his visible parts paint over it
    const ghost = new THREE.Mesh(o.geometry, silhouetteMat);
    ghost.renderOrder = 1;
    ghost.layers.set(2);
    o.add(ghost);
  }
  function updateCape(dt, speed) {
    // the faster he moves, the further the cape lifts behind him; it always ripples a little
    const c = hero.cape;
    c.sway += (speed - c.sway) * Math.min(1, dt * 4);
    const pos = c.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = c.base[i * 3];
      const y = c.base[i * 3 + 1];
      const z = c.base[i * 3 + 2];
      const down = -y;
      const lift = down * down * (0.12 + c.sway * 0.09);
      const ripple = Math.sin(gameTime * (3 + c.sway) + down * 5 + x * 4) * 0.035 * down * (0.4 + c.sway * 0.2);
      pos.setXYZ(i, x, y + lift * 0.35, z - lift - ripple);
    }
    pos.needsUpdate = true;
    c.mesh.geometry.computeVertexNormals();
  }
  // the item he lifts overhead when he picks something up (layer 1, so the pixel sprite shows it too)
  const liftedItem = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  liftedItem.visible = false;
  liftedItem.layers.set(1);
  hero.holder.add(liftedItem);
  const sfx = createSfx();
  const heroLight = new THREE.PointLight(0x7fd8ff, 0.5, 3.5, 2);
  scene.add(heroLight);

  // ---------- particles ----------
  const MAX_PARTICLES = 3000;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(MAX_PARTICLES * 3);
  const pCol = new Float32Array(MAX_PARTICLES * 4);
  const pSize = new Float32Array(MAX_PARTICLES);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 4).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage));
  const pMat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: window.innerHeight * 0.9 } },
    vertexShader: `
      attribute float size;
      attribute vec4 color;
      uniform float scale;
      varying vec4 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec4 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vColor.rgb * vColor.a * a * a, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  // the ink spell look (Dan 12/10) inks these sparks too: a flat disc with a black edge that shrinks instead of fading
  const pInkMat = new THREE.ShaderMaterial({
    uniforms: pMat.uniforms,
    vertexShader: pMat.vertexShader,
    fragmentShader: `
      varying vec4 vColor;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float edge = clamp(vColor.a * 1.2, 0.0, 1.0);
        if (edge < 0.25 || r > edge) discard;
        float m = max(max(vColor.r, vColor.g), max(vColor.b, 1e-4));
        vec3 h = vColor.rgb / m;
        gl_FragColor = vec4(r > edge - 0.28 ? vec3(0.0) : r < edge * 0.35 ? mix(h, vec3(1.0), 0.7) : h, 1.0);
      }`,
    depthWrite: false,
    transparent: true,
  });
  const particlePoints = new THREE.Points(pGeo, pMat);
  particlePoints.frustumCulled = false;
  scene.add(particlePoints);
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i++) particles.push({ life: 0 });
  let nextParticle = 0;
  function emit(p) {
    if (quality.particles < 1 && Math.random() > quality.particles) return;   // lower quality = fewer sparks
    const slot = particles[nextParticle];
    nextParticle = (nextParticle + 1) % MAX_PARTICLES;
    Object.assign(slot, {
      x: p.x, y: p.y, z: p.z, vx: p.vx || 0, vy: p.vy || 0, vz: p.vz || 0,
      life: p.life, maxLife: p.life, size: p.size || 0.3, grow: p.grow || 0,
      r: p.color[0], g: p.color[1], b: p.color[2], gravity: p.gravity || 0, drag: p.drag || 0,
      wobble: p.wobble || 0, seed: Math.random() * 100,
    });
  }
  function burst(x, y, z, count, color, { speed = 4, life = 0.5, size = 0.25, gravity = -6, up = 1 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      emit({ x, y, z, vx: Math.cos(a) * s, vy: (Math.random() * up + 0.2) * s * 0.7, vz: Math.sin(a) * s,
        life: life * (0.5 + Math.random() * 0.5), size: size * (0.6 + Math.random() * 0.8), color, gravity, drag: 2 });
    }
  }
  function updateParticles(dt, time) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (p.life <= 0) {
        pSize[i] = 0;
        continue;
      }
      p.life -= dt;
      p.vy += p.gravity * dt;
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp; p.vy *= damp; p.vz *= damp;
      if (p.wobble) {
        p.vx += Math.sin(time * 2 + p.seed) * p.wobble * dt;
        p.vz += Math.cos(time * 1.7 + p.seed) * p.wobble * dt;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const t = Math.max(0, p.life / p.maxLife);
      const fade = Math.min(1, t * 3) * Math.min(1, (1 - t) * 8 + 0.2);
      pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
      pCol[i * 4] = p.r; pCol[i * 4 + 1] = p.g; pCol[i * 4 + 2] = p.b; pCol[i * 4 + 3] = fade;
      pSize[i] = p.size + p.grow * (1 - t);
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
    pGeo.attributes.size.needsUpdate = true;
  }
  const FIRE = [4.0, 1.5, 0.35];
  const EMBER = [3.2, 1.1, 0.2];
  const STAR = [1.6, 2.6, 4.0];
  const WISP_COL = [0.9, 2.4, 3.0];
  const HEX = [2.6, 0.7, 3.2];
  const BLOOD_HEX = [3.2, 0.45, 0.3];
  const ASH = [0.9, 0.25, 0.22];
  const DUST = [0.55, 0.5, 0.45];
  const FIREFLY = [1.8, 2.4, 0.9];
  const GUIDE = [0.6, 1.0, 1.7];

  // ---------- reusable flash lights (fixed count avoids shader recompile stutter) ----------
  const flashLights = [];
  for (let i = 0; i < 3; i++) {
    const l = new THREE.PointLight(0x9fc4ff, 0, 8, 2);
    scene.add(l);
    flashLights.push({ light: l, busy: false, until: 0, from: 0, span: 1 });
  }
  function flashLight(x, y, z, color, intensity, seconds) {
    const f = flashLights.find(s => !s.busy && s.until < gameTime);
    if (!f) return;
    f.light.color.setHex(color);
    f.light.position.set(x, y, z);
    Object.assign(f, { until: gameTime + seconds, from: intensity, span: seconds });
  }

  // ---------- skill visuals and attack warnings ----------
  const fxMeshes = [];
  function addFx(mesh, life, grow, radius) {
    scene.add(mesh);
    fxMeshes.push({ mesh, life, maxLife: life, grow, radius });
  }
  function arcFx(x, z, angle, color = [2.4, 2.8, 3.4], inner = 1.0, outer = 2.5, y = 0.95) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 28, 1, -Math.PI * 0.45, Math.PI * 0.9), glowMat(color));
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = angle - Math.PI / 2;
    mesh.position.set(x, y, z);
    addFx(mesh, 0.16, 0.25, 0);
  }
  function ringFx(x, z, radius, color, life = 0.45) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), glowMat(color));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.1, z);
    mesh.scale.setScalar(0.3);
    addFx(mesh, life, 0, radius);
  }
  function updateFx(dt) {
    for (let i = fxMeshes.length - 1; i >= 0; i--) {
      const f = fxMeshes[i];
      f.life -= dt;
      const t = 1 - Math.max(0, f.life / f.maxLife);
      f.mesh.material.opacity = 1 - t;
      if (f.radius) f.mesh.scale.setScalar(0.3 + (f.radius - 0.3) * Math.sqrt(t));
      if (f.grow) f.mesh.scale.setScalar(1 + f.grow * t);
      if (f.life <= 0) {
        scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        fxMeshes.splice(i, 1);
      }
    }
  }
  // enemy attack warnings (telegraph.js) and the skill aim preview (aimview.js)
  const telegraph = createTelegraph({ scene, time: () => gameTime });
  const aimView = createAimView({ scene });
  function updateAim(def, now, ready) {
    const show = def && !hero.dead && !dialog;
    aimView(show ? def : null, hero.holder.position, show ? cursorGround() : null, ready);
  }

  // ---------- overlay: damage numbers, toasts, dialogue, boss bar ----------
  const overlay = document.getElementById('overlay');
  const tmpV = new THREE.Vector3();
  function toScreen(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    return { x: (tmpV.x * 0.5 + 0.5) * window.innerWidth, y: (-tmpV.y * 0.5 + 0.5) * window.innerHeight };
  }
  const numbers = [];
  function damageNumber(x, y, z, amount, color = '#f1e3b5', big = false) {
    const el = document.createElement('div');
    el.className = big ? 'dmg big' : 'dmg';
    el.textContent = amount;
    el.style.color = color;
    overlay.appendChild(el);
    numbers.push({ el, x, y, z, life: 0.8 });
  }
  const toastEl = document.getElementById('toast');
  let toastTimer = 0;
  function toast(text, seconds = 3.5) {
    toastEl.textContent = text;
    toastEl.style.opacity = 1;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = 0; }, seconds * 1000);
  }
  const titleEl = document.getElementById('title');
  function showTitle(big, sub, seconds = 3.5) {
    titleEl.querySelector('.big').textContent = big;
    titleEl.querySelector('.sub').textContent = sub;
    titleEl.style.opacity = 1;
    setTimeout(() => { titleEl.style.opacity = 0; }, seconds * 1000);
  }
  const bossBar = document.getElementById('bossbar');
  const promptEl = document.getElementById('prompt');
  const dialogEl = document.getElementById('dialog');
  let dialog = null;
  function openDialog(who, lines, onDone) {
    dialog = { who, lines, i: 0, onDone };
    hero.target = null;
    mouseHeld = false;
    dialogEl.style.display = 'block';
    showLine();
  }
  function showLine() {
    dialogEl.querySelector('.who').textContent = dialog.who;
    dialogEl.querySelector('.text').textContent = dialog.lines[dialog.i];
  }
  function advanceDialog() {
    dialog.i++;
    if (dialog.i < dialog.lines.length) return showLine();
    const done = dialog.onDone;
    dialog = null;
    dialogEl.style.display = 'none';
    if (done) done();
  }
  dialogEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    advanceDialog();
  });

  // ---------- Elder Lumen: the old star-watcher who sends you north ----------
  const lumen = { root: new THREE.Group(), body: new THREE.Group() };
  {
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x1d2436, roughness: 0.95, envMapIntensity: 0.35 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x9d9a94, roughness: 1, envMapIntensity: 0.3 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9, envMapIntensity: 0.3 });
    const robe = new THREE.Mesh(jitter(lathe([[0.001, 0], [0.42, 0.02], [0.36, 0.5], [0.28, 1.05], [0.22, 1.35], [0.14, 1.5], [0.001, 1.52]], 16), 0.02), robeMat);
    robe.scale.z = 0.85;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), robeMat);
    hood.position.set(0, 1.62, -0.02);
    hood.scale.set(1, 1.1, 1.1);
    const hoodTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 12), robeMat);
    hoodTip.position.set(0, 1.86, -0.14);
    hoodTip.rotation.x = -0.55;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), new THREE.MeshBasicMaterial({ color: 0x050403 }));
    face.position.set(0, 1.6, 0.19);
    const eyes = [-0.04, 0.04].map((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.8), toneMapped: false }));
      e.position.set(ex, 1.62, 0.2);
      return e;
    });
    const beard = new THREE.Mesh(jitter(new THREE.ConeGeometry(0.11, 0.55, 8), 0.02), beardMat);
    beard.position.set(0, 1.3, 0.18);
    beard.rotation.x = Math.PI + 0.15;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 8), robeMat);
    sleeve.position.set(0.3, 1.12, 0.12);
    sleeve.rotation.z = 0.6;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 2.1, 6), woodMat);
    staff.position.set(0.45, 1.05, 0.15);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), glowMat([1.4, 2.2, 3.4]));
    crystal.position.set(0.45, 2.18, 0.15);
    lumen.crystal = crystal;
    lumen.body.add(robe, hood, hoodTip, face, ...eyes, beard, sleeve, staff, crystal);
    lumen.body.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.castShadow = true; });
    lumen.root.add(lumen.body);
    lumen.root.position.set(LUMEN_POS.x, 0, LUMEN_POS.z);
    lumen.root.rotation.y = Math.PI / 2;   // gazing into the fire
    scene.add(lumen.root);
    obstacles.push({ x: LUMEN_POS.x, z: LUMEN_POS.z, r: 0.5 });
  }

  // ---------- the quest ----------
  const quest = { stage: 0, fragments: 0, gateWarned: false };
  // stage 0 talk to Lumen, 1 gather fragments, 2 bring them to the gate, 3 slay the guardian, 4 return to Lumen, 5 done
  const glowTex = new THREE.CanvasTexture(radialCanvas(64, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]));
  function halo(color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(...color),
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    s.scale.setScalar(size);
    return s;
  }
  const fragmentMat = glowMat(STAR);
  const fragments = FRAGMENTS.map(([x, z], i) => {
    const group = new THREE.Group();
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), fragmentMat);
    shard.scale.y = 1.6;
    group.add(shard, halo([0.6, 1.0, 1.6], 1.8));
    group.position.set(x, 1.0 + terrainAt(x, z), z);
    scene.add(group);
    return { group, shard, taken: false, seed: i * 2.1 };
  });

  // ---------- lighting variety (Dan 12/09: "more lighting variety, shine and shadows") ----------
  // the hilltop shrine: a ring of old moonstones around the east fragment, lit cold blue from within
  {
    const hl = HILLS[0];
    const top = terrainAt(hl.x, hl.z);
    warmLight(hl.x, top + 1.6, hl.z, 2.6, 11, 0x6fc4ff);
    const rocksIds = ['rock_moss_set_01', 'rock_moss_set_02', 'boulder_01'];
    // three old standing stones on top, around the fragment
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.9;
      place('rock_moss_set_02', hl.x + Math.cos(a) * 2.6, hl.z + Math.sin(a) * 2.6, { height: 1.5 + i * 0.3, rot: a, radius: 0.5 });
    }
    // rock showing through the slope all round (so the rise reads from above), open on the west where the steps climb
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.cos(a) < -0.8) continue;   // the west side stays open
      const r = hl.r * (hl.flat + (1 - hl.flat) * 0.45) + Math.sin(i * 7.1) * 0.4;
      const id = models.rock_face_01 && i % 3 === 0 ? 'rock_face_01' : rocksIds[i % 3];
      place(id, hl.x + Math.cos(a) * r, hl.z + Math.sin(a) * r, { height: 0.9 + (i % 4) * 0.35, rot: a + Math.PI / 2, radius: 0.7, y: -0.5 });
    }
    // flat stepping stones up the west slope
    const stepMat = new THREE.MeshStandardMaterial({ ...tiled(TEX.cobble, 0.5, 0.5), color: 0x9a968c, envMapIntensity: ENV_INTENSITY });
    for (let i = 0; i < 6; i++) {
      const d = hl.r * hl.flat + 0.3 + i * ((hl.r - hl.r * hl.flat) / 6);
      const x = hl.x - d;
      const z = hl.z + Math.sin(i * 1.9) * 0.35;
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.22, 9), stepMat);
      s.position.set(x, terrainAt(x, z) + 0.04, z);
      s.rotation.y = i * 0.7;
      s.castShadow = s.receiveShadow = true;
      scene.add(s);
    }
    // a low stone plinth under where the fragment floats
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.5, 8), new THREE.MeshStandardMaterial({ ...tiled(TEX.wall, 1, 0.5),
      color: 0x8e8e8a, envMapIntensity: ENV_INTENSITY }));
    plinth.position.set(FRAGMENTS[2][0], top + 0.25, FRAGMENTS[2][1]);
    plinth.castShadow = plinth.receiveShadow = true;
    scene.add(plinth);
  }
  // the west fragment lies by a still, moonlit pool: pale silver light
  warmLight(FRAGMENTS[0][0] + 1.2, 1.3, FRAGMENTS[0][1] - 0.8, 1.8, 9, 0xb8c8ff);
  // puddles in the clearings and on the road: dark, mirror-smooth water that catches the fires and the moon
  {
    const pud = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.04, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.02,
      transparent: true, alphaMap: softDisc, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, envMapIntensity: 0.3 });
    const spots = [[FRAGMENTS[0][0] + 1.4, FRAGMENTS[0][1] + 1.2, 3.2], [0.8, 27.5, 1.6], [-1.6, 18.8, 1.2], [1.2, 9.5, 1.5], [-2.5, 1.5, 2.0],
      [3.4, -3.5, 1.4], [-0.6, -15.5, 1.3], [0.9, -22.8, 1.7], [-3.5, -37.5, 2.2], [4.2, -43.5, 1.8], [-10.8, 19.6, 1.4], [11.0, 16.5, 1.3]];
    for (const [x, z, s] of spots) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(s, 24), pud);
      m.rotation.x = -Math.PI / 2;
      m.scale.y = 0.6 + Math.random() * 0.4;
      m.rotation.z = Math.random() * 6.3;
      m.position.set(x, 0.02 + terrainAt(x, z), z);
      m.receiveShadow = true;
      scene.add(m);
    }
  }
  function lumenLines() {
    switch (quest.stage) {
      case 0: return [
        'Ah... a traveler, walking under a sky missing four stars.',
        'One of them fell beyond the old ruins to the north. Something tall and hollow has made a nest of its light.',
        'The ruin gate answers only to starlight. When the star struck, three fragments scattered: one west in the clearing, one among the ruins, one east past the stones.',
        'Gather them and open the gate. And whatever guards the star... do not let it see you hesitate.',
      ];
      case 1: return [
        `${quest.fragments} of 3 fragments. The others still glimmer out there. Follow the starlight.`,
        'Rest by the fire a moment... there. Your wounds are mended.',
      ];
      case 2: return ['All three! Bring them to the sealed gate in the north wall of the ruins.'];
      case 3: return ['The gate stands open. I can feel it stirring from here... go carefully.'];
      case 4: return [
        'The star... it rises! I watched it climb from here.',
        'One of four shines again. The others fell far from this forest. Your road is only beginning.',
        '(This is the end of the test quest. Thank you for playing!)',
      ];
      default: return ['The first star shines again. Three more are lost somewhere beyond these woods.'];
    }
  }
  function talkToLumen() {
    openDialog('Elder Lumen', lumenLines(), () => {
      if (quest.stage === 0) quest.stage = 1;
      else if (quest.stage === 4) quest.stage = 5;
      hero.hp = stats.maxHp;
    });
  }
  function objective() {
    if (inHub(hero.holder.position) && quest.stage < 5) return 'Step through the North Star portal';
    switch (quest.stage) {
      case 0: return 'Speak with Elder Lumen at the campfire';
      case 1: return `Gather the star fragments (${quest.fragments}/3)`;
      case 2: return 'Bring the fragments to the sealed gate';
      case 3: return boss.state === 'dead' ? '' : 'Slay what guards the fallen star';
      case 4: return 'Return to Elder Lumen';
      default: return 'Complete: the first star shines again';
    }
  }
  // where the guiding starlight points
  function objectivePos() {
    if (inHub(hero.holder.position)) {
      const north = hub.portals.find(p => p.id === 'north');
      return quest.stage < 5 ? { x: north.x, z: north.z } : null;
    }
    if (quest.stage === 0 || quest.stage === 4) return LUMEN_POS;
    if (quest.stage === 1) {
      const hp = hero.holder.position;
      let best = null;
      for (const f of fragments) {
        if (!f.taken && (!best || f.group.position.distanceTo(hp) < best.group.position.distanceTo(hp))) best = f;
      }
      return best ? { x: best.group.position.x, z: best.group.position.z } : null;
    }
    if (quest.stage === 2) return { x: GATE.x, z: GATE.z + 1.5 };
    if (quest.stage === 3) return { x: ARENA.x, z: ARENA.z };
    return null;
  }
  const gate = { opening: false, start: 0, baseY: door.position.y, inserted: 0 };

  // ---------- enemies ----------
  const hollowSkin = new THREE.MeshStandardMaterial({ color: 0x141217, roughness: 1, envMapIntensity: 0.25 });
  const hollowDark = new THREE.MeshStandardMaterial({ color: 0x08070a, roughness: 1, envMapIntensity: 0.2 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0x8c8274, roughness: 0.8, envMapIntensity: 0.4 });
  const redEyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.55, 0.25), toneMapped: false });
  const hollowRobeGeo = jitter(lathe([[0.001, 0], [0.4, 0.02], [0.3, 0.35], [0.34, 0.6], [0.26, 0.95], [0.33, 1.12], [0.18, 1.26], [0.001, 1.28]], 9), 0.05);
  function buildHollow() {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const robe = new THREE.Mesh(hollowRobeGeo, hollowSkin);
    robe.scale.z = 0.75;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), hollowDark);
    head.position.set(0, 1.34, 0.16);
    head.scale.set(1, 1.15, 1.05);
    const eyes = [-0.06, 0.06].map((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), redEyeMat);
      e.position.set(ex, 1.37, 0.32);
      return e;
    });
    const arms = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.3, 1.12, 0.08);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.95, 6), hollowSkin);
      arm.position.y = -0.47;
      pivot.add(arm);
      for (let i = 0; i < 3; i++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.22, 4), boneMat);
        claw.position.set((i - 1) * 0.035, -1.02, 0.02);
        claw.rotation.x = Math.PI + 0.25;
        pivot.add(claw);
      }
      pivot.rotation.z = side * 0.12;
      pivot.rotation.x = -0.15;
      body.add(pivot);
      return pivot;
    });
    body.add(robe, head, ...eyes);
    body.rotation.x = 0.22;   // hunched
    body.traverse(o => { if (o.isMesh && o.material !== redEyeMat) o.castShadow = true; });
    return { root, body, arms };
  }
  const wispCore = glowMat(WISP_COL);
  function buildWisp() {
    const root = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), wispCore);
    const glow = halo([0.5, 1.4, 1.8], 1.6);
    root.add(core, glow);
    return { root, halo: glow };
  }
  const enemies = [];
  function addEnemy(type, x, z, pack, dormant = false) {
    const parts = type === 'wisp' ? buildWisp() : buildHollow();
    const T = ENEMY[type];
    const e = { type, ...parts, pack, home: new THREE.Vector3(x, type === 'wisp' ? 1.4 : 0, z), hp: T.hp, maxHp: T.hp,
      hitR: T.hitR, hitY: T.hitY, state: dormant ? 'dormant' : 'idle', seed: Math.random() * 10, nextShot: 0, nextAttack: 0,
      attack: null, deadUntil: 0, pulse: 0, flashUntil: 0, level: REWARD.packLevel[pack], champion: false };
    e.root.position.copy(e.home);
    e.root.rotation.y = Math.random() * 6;
    e.root.visible = !dormant;
    scene.add(e.root);
    enemies.push(e);
    setChampion(e, !dormant && Math.random() < REWARD.champion.chance);
    return e;
  }
  // "Starstruck" champions: a sliver of the fallen star got into them. Bigger, gold-lit, tougher, and they always drop loot.
  function setChampion(e, on) {
    e.champion = on;
    if (on && !e.champGlow) {
      e.champGlow = halo([2.4, 1.7, 0.4], e.type === 'wisp' ? 2.2 : 2.8);
      e.champGlow.position.y = e.type === 'wisp' ? 0 : 1.1;
      e.root.add(e.champGlow);
    }
    if (e.champGlow) e.champGlow.visible = on;
    e.root.scale.setScalar(on ? (e.type === 'wisp' ? 1.5 : 1.22) : 1);
    e.maxHp = Math.round(ENEMY[e.type].hp * (on ? REWARD.champion.hp : 1));
    e.hp = e.maxHp;
  }
  // ---------- the hub town (hub.js, data/hub.js) and the portal home from this map ----------
  // The hub sits far east in the same world (no loading); portals fade out and move you between the two.
  const hub = createHub({ scene, tex: { floor: TEX.brickFloor, wall: TEX.brickWall, roof: TEX.wall, dirt: TEX.floor }, models, obstacles, occ });
  const homePortal = buildHomePortal({ scene, tex: { wall: TEX.brickWall }, obstacles });
  hub.adoptPortal(homePortal);
  // Dan 12/09: when the guardian falls, a rift portal home opens in its arena
  const riftPortal = buildRiftPortal({ scene, x: ARENA.x + 6.5, z: ARENA.z - 5 });
  const inHub = p => hub.contains(p);
  // the ground's height anywhere: the hub's terrace and stairs, or the first map's hills
  const groundHeight = p => (inHub(p) ? hub.groundAt(p) : terrainAt(p.x, p.z));
  // the game starts in the hub (?map=ruins starts by Lumen's camp, as before)
  if (params.get('map') !== 'ruins') {
    hero.holder.position.set(hub.spawn.x, 0, hub.spawn.z);
    cam.focus.set(hub.spawn.x, 1, hub.spawn.z);
  }

  // the packs come from data/world.js
  for (const p of PACKS) p.at.forEach(([x, z]) => addEnemy(p.type, x, z, p.pack));
  const bossAdds = BOSS_ADDS.at.map(([x, z]) => addEnemy(BOSS_ADDS.type, x, z, 'boss', true));
  // Dan's slime homunculus in place of the hollows (Mobs: Slime, or ?mobs=slime): Mixamo-rigged AI model + slime layer
  const slimeMobs = createSlimeMobs({ scene });
  function setMobs(mode) {
    if (mode === 'slime') enemies.forEach(e => { if (e.type === 'hollow') slimeMobs.register(e); });
    slimeMobs.on = mode === 'slime';
    document.querySelectorAll('[data-mobs]').forEach(b => b.classList.toggle('on', b.dataset.mobs === mode));
  }
  document.querySelectorAll('[data-mobs]').forEach(b => b.addEventListener('click', () => setMobs(b.dataset.mobs)));
  setMobs(params.get('mobs') === 'classic' ? 'classic' : 'slime');   // slimes are the default (Dan 12/10); ?mobs=classic for the old hollows

  // spell speed test (Dan 12/09: spells felt too fast; try slower, though he likes fast games). Scales how fast
  // projectiles travel, not cooldowns or damage. Panel row, or ?speed=100|80|65
  let spellSpeed = 0.8;
  function setSpellSpeed(pct) {
    spellSpeed = pct / 100;
    document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === pct));
  }
  document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => setSpellSpeed(+b.dataset.speed)));
  setSpellSpeed([100, 80, 65].includes(+params.get('speed')) ? +params.get('speed') : 80);
  // enemy damage test: how hard every enemy blow and missile hits (panel row, or ?dmg=100|150|200)
  let enemyDamage = 1.5;
  function setEnemyDamage(pct) {
    enemyDamage = pct / 100;
    document.querySelectorAll('[data-edmg]').forEach(b => b.classList.toggle('on', +b.dataset.edmg === pct));
  }
  document.querySelectorAll('[data-edmg]').forEach(b => b.addEventListener('click', () => setEnemyDamage(+b.dataset.edmg)));
  setEnemyDamage([100, 150, 200].includes(+params.get('dmg')) ? +params.get('dmg') : 150);

  // ---------- the Hollow Warden: guardian of the fallen star ----------
  // Built after Dan's ink sketch: a hunched brute with knuckle-dragging forearms, a horned, spiked bone mask
  // with hollow white eyes, rock growths on the shoulders and a ragged loincloth. Ash-grey stone-flesh with
  // ember cracks that burn hotter in phase 2. Every limb is a joint, so it squats, leaps, smashes and roars.
  const bossHome = new THREE.Vector3(ARENA.x, 0, ARENA.z - 2.5);
  const boss = { type: 'boss', root: new THREE.Group(), body: new THREE.Group(), hp: BOSS.hp, maxHp: BOSS.hp, hitR: 1.5, hitY: 2.8,
    state: 'sleep', stateAt: 0, phase: 1, attack: null, nextAttack: 0, pulse: 0, lastStep: 0, roared: false, rig: {} };
  function skinTextures() {
    // mottled ash skin (color) and a web of cracks (glow), painted once on canvases
    const size = 512;
    const skin = document.createElement('canvas');
    const glow = document.createElement('canvas');
    skin.width = skin.height = glow.width = glow.height = size;
    const s = skin.getContext('2d');
    const gl = glow.getContext('2d');
    s.fillStyle = '#5b5650';
    s.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const v = 60 + Math.random() * 60;
      s.fillStyle = `rgba(${v},${v * 0.95},${v * 0.9},0.18)`;
      s.beginPath();
      s.arc(Math.random() * size, Math.random() * size, 4 + Math.random() * 26, 0, Math.PI * 2);
      s.fill();
    }
    gl.fillStyle = '#000';
    gl.fillRect(0, 0, size, size);
    for (let c = 0; c < 26; c++) {
      let x = Math.random() * size;
      let y = Math.random() * size;
      let a = Math.random() * Math.PI * 2;
      const steps = 8 + Math.random() * 18;
      for (let i = 0; i < steps; i++) {
        const nx = x + Math.cos(a) * 14;
        const ny = y + Math.sin(a) * 14;
        for (const [ctx, color, w] of [[s, 'rgba(18,12,10,0.9)', 3], [gl, '#ff6a2a', 1.6]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w * (1 - i / steps * 0.6);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
        x = nx;
        y = ny;
        a += (Math.random() - 0.5) * 1.1;
      }
    }
    const map = new THREE.CanvasTexture(skin);
    map.encoding = THREE.sRGBEncoding;
    const emissiveMap = new THREE.CanvasTexture(glow);
    emissiveMap.encoding = THREE.sRGBEncoding;
    return { map, emissiveMap };
  }
  const skinTex = skinTextures();
  const rockNormal = TEX.wall.normalMap.clone();
  rockNormal.repeat.set(2, 2);
  rockNormal.needsUpdate = true;
  const bossSkin = new THREE.MeshStandardMaterial({ ...skinTex, normalMap: rockNormal, normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0x8a8580, roughness: 0.82, emissive: 0xff5020, emissiveIntensity: 0.55, envMapIntensity: 0.35 });
  // the mask is painted like the sketch: bone with ink cracks and hatching
  function maskTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#d6ccb9';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(20,16,12,0.7)';
    g.lineWidth = 1;
    for (let i = 0; i < 140; i++) {   // hatching, denser toward the lower half
      const x = Math.random() * 256;
      const y = 90 + Math.random() * 166;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 3, y + 10 + Math.random() * 14);
      g.stroke();
    }
    g.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {   // cracks
      let x = Math.random() * 256;
      let y = Math.random() * 256;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (Math.random() - 0.5) * 30;
        y += (Math.random() - 0.3) * 24;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  const bossBone = new THREE.MeshStandardMaterial({ map: maskTexture(), color: 0xffffff, roughness: 0.6, envMapIntensity: 0.45,
    normalMap: rockNormal, normalScale: new THREE.Vector2(0.3, 0.3) });
  const obsidian = new THREE.MeshStandardMaterial({ color: 0x0c0b0e, roughness: 0.3, metalness: 0.4, envMapIntensity: 0.9 });
  const ragMat = new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 1, envMapIntensity: 0.25, side: THREE.DoubleSide });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const bossEyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.2), toneMapped: false });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2a2e, metalness: 0.85, roughness: 0.5, envMapIntensity: 0.8 });
  // a muscle: a squashed, slightly lumpy sphere
  function muscle(sx, sy, sz, x, y, z, mat = bossSkin) {
    const m = new THREE.Mesh(jitter(new THREE.SphereGeometry(1, 16, 12), 0.025), mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    return m;
  }
  // a horn or spike: a cone bent along its length
  function horn(radius, length, bend, mat) {
    const geo = new THREE.ConeGeometry(radius, length, 8, 10);
    geo.translate(0, length / 2, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / length;
      pos.setZ(i, pos.getZ(i) - bend * t * t * length);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }
  {
    const rig = boss.rig;
    // legs: thigh -> knee -> foot, splayed in a squat
    rig.legs = [-1, 1].map((side) => {
      const foot = new THREE.Group();
      foot.position.y = -0.95;
      foot.add(muscle(0.3, 0.16, 0.42, 0, -0.02, 0.14));
      for (let i = 0; i < 4; i++) foot.add(muscle(0.075, 0.07, 0.09, (i - 1.5) * 0.13, -0.08, 0.53));
      const knee = joint(0, -1.0, 0, muscle(0.27, 0.55, 0.3, 0, -0.45, -0.05), muscle(0.2, 0.35, 0.22, 0, -0.32, -0.16), foot);
      const kneeCap = muscle(0.2, 0.2, 0.18, 0, -0.98, 0.14);
      const thigh = joint(side * 0.55, 0, 0, muscle(0.36, 0.62, 0.4, 0, -0.48, 0.02), kneeCap, knee);
      return { thigh, knee, foot, side };
    });
    const hips = joint(0, 1.85, 0);
    hips.add(muscle(0.75, 0.42, 0.5, 0, 0.05, 0));
    // ragged loincloth on a rope belt
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 6, 20), ragMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.7, 1);
    belt.position.y = 0.25;
    hips.add(belt);
    rig.cloths = [1, -1].map((front) => {
      const geo = new THREE.PlaneGeometry(0.85, 1.15, 5, 6);
      geo.translate(0, -0.575, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < -1.1) pos.setY(i, pos.getY(i) + Math.random() * 0.35);   // torn hem
        pos.setX(i, pos.getX(i) * (1 - pos.getY(i) * 0.25));
        pos.setZ(i, (Math.random() - 0.5) * 0.04);
      }
      geo.computeVertexNormals();
      const flap = new THREE.Mesh(geo, ragMat);
      flap.position.set(0, 0.22, front * 0.52);
      hips.add(flap);
      return flap;
    });
    // torso, leaning forward from the hips like a gorilla
    const torso = joint(0, 0.1, 0);
    torso.add(
      muscle(0.62, 0.5, 0.48, 0, 0.45, 0.08),                        // belly
      muscle(0.95, 0.66, 0.62, 0, 1.15, 0),                          // ribcage
      muscle(0.5, 0.36, 0.3, -0.38, 1.3, 0.38), muscle(0.5, 0.36, 0.3, 0.38, 1.3, 0.38),   // pecs
      muscle(0.42, 0.8, 0.45, -0.62, 1.0, -0.1), muscle(0.42, 0.8, 0.45, 0.62, 1.0, -0.1), // lats
      muscle(0.9, 0.48, 0.58, 0, 1.72, -0.18),                       // trapezius hump
    );
    // abdominal plates
    for (let r = 0; r < 3; r++) for (const sx of [-1, 1]) torso.add(muscle(0.17, 0.12, 0.1, sx * 0.17, 0.78 - r * 0.22, 0.5 - r * 0.02));
    // rock growths along the shoulders
    [[-0.85, 1.85, -0.25, 0.28], [-0.55, 2.0, -0.35, 0.2], [0.8, 1.9, -0.3, 0.3], [0.45, 2.05, -0.4, 0.18], [0.05, 2.05, -0.45, 0.22], [-1.05, 1.7, -0.05, 0.16]]
      .forEach(([x, y, z, r]) => {
        const rock = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(r, 1), r * 0.25), bossSkin);
        rock.position.set(x, y, z);
        rock.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        torso.add(rock);
      });
    // the stolen starlight, caged in its ribs and turned red
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), glowMat([3.2, 0.55, 0.35]));
    core.position.set(0, 1.05, 0.62);
    boss.core = core;
    torso.add(core, halo([1.6, 0.3, 0.15], 1.4));
    torso.children[torso.children.length - 1].position.copy(core.position);
    // head: sunk low between the shoulders, thrust forward
    const head = joint(0, 1.68, 0.5);
    const mask = new THREE.Mesh(jitter(new THREE.SphereGeometry(0.4, 20, 16), 0.012), bossBone);
    mask.scale.set(0.82, 1.1, 0.72);
    mask.position.z = 0.05;
    const brow = muscle(0.3, 0.07, 0.1, 0, 0.17, 0.3, bossBone);
    const snout = muscle(0.14, 0.2, 0.12, 0, -0.07, 0.3, bossBone);
    const nostril = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 6), holeMat);
    nostril.position.set(0, -0.11, 0.4);
    nostril.rotation.x = Math.PI;
    // hollow eyes: black sockets, a ring of bone, a cold white light inside
    rig.eyes = [-1, 1].map((sx) => {
      const socket = new THREE.Mesh(new THREE.CircleGeometry(0.095, 18), holeMat);
      socket.position.set(sx * 0.14, 0.08, 0.335);
      socket.rotation.set(-0.1, sx * 0.35, 0);
      socket.scale.set(1.15, 0.8, 1);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), bossEyeMat);
      eye.position.set(sx * 0.14, 0.075, 0.33);
      eye.scale.set(1.3, 0.8, 0.5);
      head.add(socket, eye);
      return eye;
    });
    // the jaw drops open to roar
    const jaw = joint(0, -0.12, 0.05);
    const jawBone = muscle(0.24, 0.13, 0.24, 0, -0.12, 0.17, bossBone);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), holeMat);
    mouth.position.set(0, -0.06, 0.38);
    mouth.scale.y = 0.4;
    jaw.add(jawBone);
    head.add(mouth);
    rig.mouth = mouth;
    // two horns sweep up and back; black spikes fan out from both sides of the mask
    for (const sx of [-1, 1]) {
      const h = horn(0.13, 1.1, 0.6, obsidian);
      h.position.set(sx * 0.2, 0.3, 0.05);
      h.rotation.z = -sx * 0.45;
      head.add(h);
      for (let i = 0; i < 4; i++) {
        const sp = horn(0.07 + (i === 1 ? 0.02 : 0), 0.7 + (i === 1 ? 0.3 : Math.random() * 0.2), 0.25, obsidian);
        sp.position.set(sx * 0.28, 0.2 - i * 0.14, -0.05);
        sp.rotation.set(0.25, 0, -sx * (1.35 + i * 0.12));
        head.add(sp);
      }
    }
    head.add(mask, brow, snout, nostril, jaw);
    head.scale.setScalar(1.35);   // the mask is the thing you remember: make it read from the ARPG camera
    rig.jaw = jaw;
    // arms: shoulder -> elbow -> fist; the forearms are the biggest thing on it
    rig.arms = [-1, 1].map((side) => {
      const fist = new THREE.Group();
      fist.position.y = -1.3;
      fist.add(muscle(0.36, 0.33, 0.38, 0, -0.18, 0.02));
      for (let i = 0; i < 4; i++) fist.add(muscle(0.085, 0.08, 0.09, (i - 1.5) * 0.15, -0.36, 0.22));
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 14), ironMat);
      shackle.rotation.x = Math.PI / 2;
      shackle.position.y = -1.05;
      const links = [0, 1, 2].map((i) => {
        const l = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 5, 10), ironMat);
        l.position.set(side * 0.3, -1.1 - i * 0.15, -0.1);
        l.rotation.y = i % 2 ? Math.PI / 2 : 0;
        return l;
      });
      const elbow = joint(0, -1.12, 0, muscle(0.42, 0.72, 0.42, 0, -0.62, 0.02), muscle(0.3, 0.45, 0.3, side * 0.12, -0.3, -0.08), shackle, ...links, fist);
      const shoulder = joint(side * 1.2, 1.5, 0.05,
        muscle(0.5, 0.48, 0.5, 0, 0, 0),             // deltoid
        muscle(0.32, 0.62, 0.34, 0, -0.6, 0.06),     // biceps
        muscle(0.28, 0.5, 0.3, side * 0.05, -0.6, -0.14),   // triceps
        elbow);
      torso.add(shoulder);
      return { shoulder, elbow, fist, side };
    });
    torso.add(head);
    hips.add(torso);
    Object.assign(rig, { hips, torso, head });
    hips.add(...rig.legs.map(l => l.thigh));
    boss.body.add(hips);
    boss.body.scale.setScalar(1.08);
    boss.body.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.castShadow = true; });
    boss.root.add(boss.body);
    boss.root.position.copy(bossHome);
    boss.root.rotation.y = 0;   // facing the entrance
    scene.add(boss.root);
    enemies.push(boss);
  }
  const bossLight = new THREE.PointLight(0xff3a20, 0.6, 10, 2);
  scene.add(bossLight);
  // the fallen star itself, dimmed and stained red while the Warden feeds on it
  const fallenStar = new THREE.Group();
  const starShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), glowMat([2.2, 0.45, 1.4]));
  starShard.scale.y = 1.5;
  const starHalo = halo([1.2, 0.3, 0.8], 4);
  starHalo.material.fog = false;
  fallenStar.add(starShard, starHalo);
  fallenStar.position.set(STAR_POS.x, 1.1, STAR_POS.z);
  scene.add(fallenStar);
  const star = { rising: false, risenAt: 0 };

  const orbs = [];
  const orbMats = { hex: glowMat(HEX), blood: glowMat(BLOOD_HEX) };
  const orbGeo = new THREE.SphereGeometry(0.16, 10, 8);
  function fireOrb(from, dirX, dirZ, speed, damage, kind = 'hex') {
    const mesh = new THREE.Mesh(orbGeo, orbMats[kind]);
    mesh.position.copy(from);
    scene.add(mesh);
    orbs.push({ mesh, vx: dirX * speed, vz: dirZ * speed, life: 4, damage, color: kind === 'hex' ? HEX : BLOOD_HEX });
  }
  const bolts = [];
  const boltMat = glowMat(STAR);
  const boltGeo = new THREE.SphereGeometry(0.18, 10, 8);

  // ---------- jump / duck / parry (defense.js) and the height cues over attackers (cues.js) ----------
  const defense = createDefense({
    scene, hero, time: () => gameTime, cooldowns: () => cooldowns, shared: () => SHARED_WORLD,
    groundAt: p => groundHeight(p),
    fx: {
      landDust: p => burst(p.x, 0.05, p.z, 6, DUST, { speed: 1.2, life: 0.4, size: 0.16, gravity: -0.5, up: 0.3 }),
      label: (p, y, text, color, big) => damageNumber(p.x, y, p.z, text, color, big),
      hitStop: (ms) => { hitStopUntil = Math.max(hitStopUntil, performance.now() + ms); },
      slowMo: (ms) => { slowMoUntil = performance.now() + ms; },
      shake: (v) => { cam.shake = Math.max(cam.shake, v); },
      light: (p, color, intensity, seconds) => flashLight(p.x, 1.4, p.z, color, intensity, seconds),
      ring: (p, r, color, seconds) => ringFx(p.x, p.z, r, color, seconds),
      sparks: (x, y, z) => burst(x, y, z, 60, [3.2, 2.7, 1.4], { speed: 7, life: 0.4, size: 0.12, gravity: 4 }),
      blockSparks: () => {
        const p = hero.holder.position;
        const a = hero.holder.rotation.y;
        burst(p.x + Math.sin(a) * 0.5, 1.2, p.z + Math.cos(a) * 0.5, 12, [2.4, 2.0, 1.1], { speed: 3, life: 0.25, size: 0.1, gravity: 4 });
      },
    },
  });
  const stance = defense.stance;
  const cues = createCues({ overlay, toScreen, alive: e => alive(e), defaultWindup: ENEMY.hollow.windup });   // alive is defined further down
  const showCue = (src, attack) => cues.show(src, attack);

  // ---------- input ----------
  const keys = {};
  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let mouseHeld = false;
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function cursorGround() {
    const ndc = new THREE.Vector2((pointer.x / window.innerWidth) * 2 - 1, -(pointer.y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    // on raised ground (the hub's terrace), aim at its real height so clicks land where the cursor is
    // two refinements: land on the plane at the ground's height under the first guess, then under the second
    for (let k = 0; k < 2; k++) {
      const h = groundHeight(hit);
      if (Math.abs(h) < 0.01) break;
      raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -h), hit);
    }
    return hit;
  }
  renderer.domElement.addEventListener('pointerdown', (e) => {
    sfx.wake();
    if (e.button !== 0) return;
    if (dialog) {
      advanceDialog();
      return;
    }
    mouseHeld = true;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    const p = cursorGround();
    if (p) {
      // clicking on Elder Lumen walks over and talks to him
      hero.wantTalk = Math.hypot(p.x - LUMEN_POS.x, p.z - LUMEN_POS.z) < 1.4;
      // clicking a portal walks to it (if needed) and asks whether to travel
      const pt = portalNear(p, 2.0);
      if (pt) {
        const hp = hero.holder.position;
        if (Math.hypot(hp.x - pt.x, hp.z - pt.z) < 2.6) {
          askTravel(pt);
          mouseHeld = false;
          return;
        }
        wantPortal = pt;
      } else {
        wantPortal = null;
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        emit({ x: p.x + Math.cos(a) * 0.3, y: 0.08, z: p.z + Math.sin(a) * 0.3, vx: Math.cos(a) * 0.7, vz: Math.sin(a) * 0.7,
          life: 0.35, size: 0.14, color: [1.4, 1.3, 0.9], drag: 3 });
      }
    }
  });
  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouseHeld = false;
  });
  window.addEventListener('blur', () => {
    mouseHeld = false;
    aiming = null;
    for (const k in keys) keys[k] = false;
  });
  const cooldowns = { q: 0, w: 0, e: 0, r: 0, t: 0, g: 0 };
  const cdSpan = { q: 1, w: 1, e: 1, r: 1, t: 1, g: 1 };   // the full length of each running cooldown, for the HUD sweep
  // class test: Vanguard keeps the sword kit; the other classes put their spells on Q W R (T G), Dash stays on E
  let heroClass = 'vanguard';
  const classSkill = k => (heroClass !== 'vanguard' && k !== 'e' && CLASSES[heroClass].skills[k]) || null;
  let buffered = null;   // a skill pressed while busy fires the moment the hero is free
  let aiming = null;     // the skill key held down: its reach shows on the ground, it casts on release
  const skillAim = k => (classSkill(k) || (heroClass === 'vanguard' && SKILLS[k]) || {}).aim || null;
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'f' && !e.repeat) {
      const npc = nearbyNpc();
      if (dialog) advanceDialog();
      else if (!hero.dead && Math.hypot(hero.holder.position.x - LUMEN_POS.x, hero.holder.position.z - LUMEN_POS.z) < 3.2) talkToLumen();
      else if (!hero.dead && npc) useNpc(npc);
      else if (!hero.dead && portalNear(hero.holder.position, 2.6)) askTravel(portalNear(hero.holder.position, 2.6));
    }
    if (k === 'escape') {
      closeShop();
      closeAsk();
    }
    sfx.wake();   // browsers only allow sound after a key or click
    if (dialog) return;
    if (k === ' ') e.preventDefault();   // Space would scroll the page
    if (k === 'shift' && !e.repeat) buffered = { key: 'e', at: gameTime };   // Shift rolls too, like most action games
    if (!hero.dead && !e.repeat && dimensionAllows(k)) defense.press(k, gameTime);   // Space jump, V duck, B parry
    if ((SKILLS[k] || classSkill(k)) && !e.repeat) {
      if (skillAim(k)) aiming = k;
      else buffered = { key: k, at: gameTime };
    }
    if (k === 'i' && !e.repeat) toggleInventory();
    if (k === 'escape') toggleInventory(false);
    if (k === 'h') document.getElementById('panel').style.display = document.getElementById('panel').style.display === 'none' ? '' : 'none';
    if (k === '1') setLook('hd2d');
    if (k === '2') setLook('hybrid');
    if (k === '3') setLook('pixel');
    if (k === '4') setLook('pixel3d');
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if (k === aiming) {
      aiming = null;
      if (!dialog) buffered = { key: k, at: gameTime };
    }
  });
  promptEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (dialog || hero.dead) return;
    const npc = nearbyNpc();
    const pt = portalNear(hero.holder.position, 2.6);
    if (npc) useNpc(npc);
    else if (pt && Math.hypot(hero.holder.position.x - LUMEN_POS.x, hero.holder.position.z - LUMEN_POS.z) >= 3.2) askTravel(pt);
    else talkToLumen();
  });
  // a little zoom only; the angle itself never changes
  window.addEventListener('wheel', (e) => {
    cam.zoom = THREE.MathUtils.clamp(cam.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.8, 1.25);
  }, { passive: true });

  // ---------- post-processing ----------
  const W = () => Math.floor(window.innerWidth * pixelRatio);
  const H = () => Math.floor(window.innerHeight * pixelRatio);

  // film grade: cool shadows, warm highlights, vignette, grain
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float time;
      varying vec2 vUv;
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main() {
        vec3 c = toSRGB(clamp(texture2D(tDiffuse, vUv).rgb, 0.0, 1.0));
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * vec3(0.84, 0.97, 1.16), (1.0 - smoothstep(0.0, 0.4, lum)) * 0.6);   // cool shadows
        c = mix(c, c * vec3(1.12, 1.0, 0.84), smoothstep(0.35, 1.0, lum) * 0.55);           // warm highlights
        c = mix(vec3(lum), c, 0.92);                                                          // slightly muted color
        c = (c - 0.5) * 1.1 + 0.5 + 0.012;                                                   // contrast, lifted blacks
        c *= mix(0.45, 1.0, smoothstep(0.98, 0.32, length(vUv - 0.5)));                     // vignette
        c += (fract(sin(dot(vUv * 1000.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.03;  // grain
        gl_FragColor = vec4(c, 1.0);
      }`,
  });

  // the scene is rendered into this target (with depth) so the depth-of-field pass can blur by distance
  const sceneTarget = new THREE.WebGLRenderTarget(W(), H(), { type: THREE.HalfFloatType });
  sceneTarget.depthTexture = new THREE.DepthTexture(W(), H());

  // C: HD-2D. The hero is rendered live into a tiny pixel image and stood in the world as a flat sprite
  // (the same pipeline your own drawn frames would use), with tilt-shift depth of field and strong glow.
  // The sprite camera looks at the hero from exactly the main camera's angle, so from the high PoE view you see
  // him from above, like a hand-drawn ARPG sprite. The frame is wide enough for an overhead sword swing.
  const SPRITE_BOX = { left: -1.3, right: 1.3, top: 1.65, bottom: -1.15, at: 0.9 };   // meters around a point 0.9 m up
  const SPRITE_PX_PER_M = 27;
  const spriteTarget = new THREE.WebGLRenderTarget(Math.round(2.6 * SPRITE_PX_PER_M), Math.round(2.8 * SPRITE_PX_PER_M),
    { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const spriteCam = new THREE.OrthographicCamera(SPRITE_BOX.left, SPRITE_BOX.right, SPRITE_BOX.top, SPRITE_BOX.bottom, 0.1, 30);
  spriteCam.layers.set(1);
  const heroSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTarget.texture, alphaTest: 0.5, fog: true, toneMapped: false }));
  heroSprite.center.set(0.5, -SPRITE_BOX.bottom / (SPRITE_BOX.top - SPRITE_BOX.bottom));
  heroSprite.scale.set(SPRITE_BOX.right - SPRITE_BOX.left, SPRITE_BOX.top - SPRITE_BOX.bottom, 1);
  heroSprite.renderOrder = 2;
  heroSprite.visible = false;
  scene.add(heroSprite);
  // a one-pixel dark outline around the rendered hero, the way hand-made sprites are inked, so he reads crisply
  // against any ground (the drawn pixel hero already has his own, so it is off in that look)
  // uLevels > 0 is the "Stepped" style (Dan 12/10: "more pixelly and less defined ... more pixels of different
  // darkness rather than gradating"): shading snaps to a few flat shades, with an ordered dither between them
  const spriteOutline = { uTexel: { value: new THREE.Vector2(1 / spriteTarget.width, 1 / spriteTarget.height) }, uOutline: { value: 1 },
    uLevels: { value: 0 } };
  heroSprite.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, spriteOutline);
    shader.fragmentShader = 'uniform vec2 uTexel;\nuniform float uOutline;\nuniform float uLevels;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 texel = texture2D(map, vUv);
      if (texel.a < 0.5 && uOutline > 0.5) {
        float o = max(max(texture2D(map, vUv + vec2(uTexel.x, 0.0)).a, texture2D(map, vUv - vec2(uTexel.x, 0.0)).a),
                      max(texture2D(map, vUv + vec2(0.0, uTexel.y)).a, texture2D(map, vUv - vec2(0.0, uTexel.y)).a));
        if (o > 0.5) texel = vec4(0.05, 0.035, 0.08, 1.0);
      } else if (uLevels > 0.5 && texel.a >= 0.5) {
        // 4x4 Bayer threshold from the texel's position, then each channel snapped to uLevels steps (in sRGB,
        // so the steps look even), then back to linear
        vec2 tp = floor(vUv / uTexel);
        vec2 a = mod(tp, 2.0);
        vec2 b = mod(floor(tp / 2.0), 2.0);
        float bayer = (4.0 * (2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y) + (2.0 * b.x + 3.0 * b.y - 4.0 * b.x * b.y) + 0.5) / 16.0;
        // only the brightness is stepped (stepping each colour channel speckled the dark robe with colours)
        vec3 s = pow(clamp(texel.rgb, 0.0, 1.0), vec3(1.0 / 2.2));
        float lum = max(dot(s, vec3(0.3, 0.59, 0.11)), 1e-3);
        float q = max(floor(lum * uLevels + bayer * 0.6 + 0.2) / uLevels, 0.5 / uLevels);
        texel.rgb = pow(clamp(s * (q / lum), 0.0, 1.0), vec3(2.2));
      }
      diffuseColor *= texel;`);
  };
  // afterimages: while he rolls, copies of the sprite are left behind and fade, in a cold flat tint (Look 1).
  // Four tiny render targets are reused in turn; copying one is a single quad the size of the sprite.
  const afterCopy = new FullScreenQuad(new THREE.MeshBasicMaterial({ map: spriteTarget.texture, transparent: true, blending: THREE.NoBlending }));   // keeps the alpha
  const afterimages = [0, 1, 2, 3].map(() => {
    const target = new THREE.WebGLRenderTarget(spriteTarget.width, spriteTarget.height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const mat = new THREE.SpriteMaterial({ map: target.texture, transparent: true, depthWrite: false, fog: false });
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <output_fragment>',
        'if (diffuseColor.a < 0.02) discard;\ngl_FragColor = vec4(vec3(0.42, 0.78, 1.0), diffuseColor.a * 0.6);');
    };
    const s = new THREE.Sprite(mat);
    s.visible = false;
    s.renderOrder = 1;
    scene.add(s);
    return { target, s, age: 9 };
  });
  let afterNext = 0, afterAt = 0;
  function updateAfterimages(dt, dodging) {
    if (dodging && gameTime - afterAt > 0.045) {
      afterAt = gameTime;
      const a = afterimages[afterNext];
      afterNext = (afterNext + 1) % afterimages.length;
      if (a.target.width !== spriteTarget.width) a.target.setSize(spriteTarget.width, spriteTarget.height);
      renderer.setRenderTarget(a.target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      afterCopy.render(renderer);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 1);
      a.s.position.copy(heroSprite.position);
      a.s.scale.copy(heroSprite.scale);
      a.s.center.copy(heroSprite.center);
      a.age = 0;
    }
    for (const a of afterimages) {
      a.age += dt;
      a.s.visible = a.age < 0.22;
      a.s.material.opacity = 1 - a.age / 0.22;
    }
  }
  // sprite styles for the pixelated hero (Look 1): pixels per metre and shade steps
  const SPRITE_STYLES = { smooth: { ppm: 27, levels: 0 }, stepped: { ppm: 22, levels: 9 }, chunky: { ppm: 15, levels: 7 } };
  function setSpriteStyle(name) {
    const st = SPRITE_STYLES[name] || SPRITE_STYLES.smooth;
    spriteTarget.setSize(Math.round(2.6 * st.ppm), Math.round(2.8 * st.ppm));
    spriteOutline.uTexel.value.set(1 / spriteTarget.width, 1 / spriteTarget.height);
    spriteOutline.uLevels.value = st.levels;
    document.querySelectorAll('[data-sprite]').forEach(b => b.classList.toggle('on', b.dataset.sprite === name));
  }
  // the same sprite as a flat silhouette, drawn only where something hides him
  const ghostMat = new THREE.SpriteMaterial({ map: spriteTarget.texture, alphaTest: 0.5, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });
  ghostMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <output_fragment>', 'gl_FragColor = vec4(0.25, 0.56, 0.68, 1.0);');
  };
  const heroGhostSprite = new THREE.Sprite(ghostMat);
  heroGhostSprite.center.copy(heroSprite.center);
  heroGhostSprite.scale.copy(heroSprite.scale);
  heroGhostSprite.renderOrder = 1;
  heroGhostSprite.visible = false;
  scene.add(heroGhostSprite);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(radialCanvas(64, [[0, 'rgba(0,0,0,0.7)'], [1, 'rgba(0,0,0,0)']])), transparent: true, depthWrite: false,
  }));
  blob.rotation.x = -Math.PI / 2;
  blob.visible = false;
  scene.add(blob);
  // D: a true 2D pixel hero (Dan 12/10: an indie single-player direction; Claude's build). pixelhero.js draws him
  // into a small canvas every frame and he stands in the world on the same sprite. 1 pixel = 9 cm, so 20 px = 1.8 m.
  const PIX = { w: 48, h: 48, feet: 40, m: 0.09, pull: 1.4 };
  const pixFeet = new THREE.Vector3();
  const pixToCam = new THREE.Vector3();
  const pixCanvas = document.createElement('canvas');
  pixCanvas.width = PIX.w;
  pixCanvas.height = PIX.h;
  const pixCtx = pixCanvas.getContext('2d');
  const pixTex = new THREE.CanvasTexture(pixCanvas);
  pixTex.magFilter = pixTex.minFilter = THREE.NearestFilter;
  pixTex.generateMipmaps = false;
  pixTex.encoding = THREE.sRGBEncoding;
  const pix = { face: 'down', flip: false, stride: 0, squash: 0, squashV: 0, crouch: 0, z: 0, airborne: false, roll: null, wasAir: false };
  // which pose each skill plays, and the colour at the hand (pixelhero.js POSES)
  const SPELL_POSE = {
    vanguard: { q: ['slash', '#dfe6f3'], w: ['bolt', '#9fc4ff'], r: ['nova', '#7fb4ff'] },
    elementalist: { q: ['bolt', '#ff9a3c'], w: ['bolt', '#9fe0ff'], r: ['bolt', '#c9a0ff'], t: ['bolt', '#e8f4ff'], g: ['raise', '#ffe08a'] },
    fortune: { q: ['volley', '#f1c75a'], w: ['beam', '#ffd76a'], r: ['raise', '#f1c75a'] },
    mirror: { q: ['ward', '#dff0ff'], w: ['blink', '#dff0ff'], r: ['bolt', '#e6f2ff'] },
  };
  const PICKUP_TIME = 0.9;
  function pixelPose(now, fx, fz) {
    if (hero.dead) return { kind: 'dead', u: 1 };
    if (hero.pickup && now - hero.pickup.at < PICKUP_TIME) {
      return { kind: 'pickup', u: (now - hero.pickup.at) / PICKUP_TIME, item: hero.pickup };
    }
    if (now - (hero.hurtAt ?? -9) < 0.25) return { kind: 'hurt', u: (now - hero.hurtAt) / 0.25 };
    const ls = hero.lastSkill;
    const p = ls && SPELL_POSE[ls.cls] && SPELL_POSE[ls.cls][ls.key];
    if (p) {
      const span = Math.max(0.3, ls.lock + 0.12);   // a short follow-through after control returns
      const u = (now - ls.start) / span;
      if (u < 1) return { kind: p[0], color: p[1], u, dirX: fx, dirY: fz };
    }
    return null;
  }
  function renderPixelHero(dt) {
    const h = hero.holder.position;
    const st = defense.stance;
    const now = gameTime;
    // the camera always looks north: facing +x is screen right, -z (north) shows his back
    const yaw = hero.holder.rotation.y;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (Math.abs(fx) > Math.abs(fz) * 0.9) {
      pix.face = 'side';
      pix.flip = fx < 0;
    } else pix.face = fz < 0 ? 'up' : 'down';
    // squash and stretch on a spring: stretch on takeoff, squash on landing (whole pixel rows)
    const air = st.jump !== null;
    if (air && !pix.wasAir) pix.squashV -= 100;
    if (!air && pix.wasAir) pix.squashV += 125;
    pix.wasAir = air;
    pix.squashV += (-pix.squash * 420 - pix.squashV * 22) * dt;
    pix.squash += pix.squashV * dt;
    // the dash (E) is drawn as a roll
    const dashing = hero.dodge && hero.dodge.until > now;
    if (dashing && !pix.roll) pix.roll = { t: 0, dur: Math.max(0.15, hero.dodge.until - now) };
    if (!dashing) pix.roll = null;
    else pix.roll.t += dt;
    pix.crouch = st.crouch;
    pix.airborne = air;
    pix.stride = anim.phase * 11 / Math.PI;   // the 3D stride drives the pixel run cycle, so feet still don't slide
    pixCtx.clearRect(0, 0, PIX.w, PIX.h);
    drawPixelHero(pixCtx, PIX.w / 2 + Math.round(st.weave * 3), PIX.feet, pix, {
      moving: anim.speed > 0.6,
      breath: anim.speed < 0.3 && Math.sin(now * 3) > 0.6,
      flash: now - (hero.hurtAt ?? -9) < 0.12,
      pose: dashing ? null : pixelPose(now, fx, fz) || (st.guard > 0.5 ? { kind: 'ward', u: 0.5, dirX: fx, dirY: fz } : null),
    });
    pixTex.needsUpdate = true;
    // The sprite faces the camera, so from the high view its lower half leans into the ground and the ground hid his
    // legs. Pulling it toward the camera along the line of sight (and shrinking it to match) keeps him exactly where
    // he was on screen, but in front of the ground he stands on.
    const feet = pixFeet.set(h.x, h.y + 0.05, h.z);
    const toCam = pixToCam.subVectors(camera.position, feet);
    const dist = toCam.length();
    const pull = Math.min(PIX.pull, dist * 0.5);
    heroSprite.position.copy(feet).addScaledVector(toCam, pull / dist);
    heroSprite.scale.set(PIX.w * PIX.m, PIX.h * PIX.m, 1).multiplyScalar((dist - pull) / dist);
    heroGhostSprite.position.copy(heroSprite.position);
    heroGhostSprite.scale.copy(heroSprite.scale);
    blob.position.set(h.x, groundHeight(h) + 0.03, h.z);
  }
  function renderHeroSprite() {
    // look at the hero along the main camera's own view direction, so the sprite matches the world's angle
    const h = hero.holder.position;
    const at = pixFeet.set(h.x, h.y + SPRITE_BOX.at, h.z);   // follows him up hills and into the air
    const toCam = pixToCam.subVectors(camera.position, at);
    const dist = toCam.length();
    spriteCam.position.copy(at).addScaledVector(toCam, 12 / dist);
    spriteCam.lookAt(at);
    const bg = scene.background;
    const fog = scene.fog;
    scene.background = null;
    scene.fog = null;
    occ.occRadius.value = 0;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(spriteTarget);
    renderer.clear();
    renderer.render(scene, spriteCam);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    occ.occRadius.value = OCC_RADIUS;
    scene.background = bg;
    scene.fog = fog;
    // pulled toward the camera along the line of sight (and shrunk to match), so the ground he stands on
    // can't cut his feet off; on screen he stays exactly where he is
    const pull = Math.min(PIX.pull, dist * 0.5);
    heroSprite.position.copy(at).addScaledVector(toCam, pull / dist);
    heroSprite.scale.set(SPRITE_BOX.right - SPRITE_BOX.left, SPRITE_BOX.top - SPRITE_BOX.bottom, 1).multiplyScalar((dist - pull) / dist);
    heroGhostSprite.position.copy(heroSprite.position);
    heroGhostSprite.scale.copy(heroSprite.scale);
    blob.position.set(h.x, groundHeight(h) + 0.03, h.z);
    heroSprite.material.color.setScalar(gameTime - (hero.hurtAt ?? -9) < 0.1 ? 3 : 1);   // a white flash when hit
  }
  const hdTarget = new THREE.WebGLRenderTarget(W(), H(), { type: THREE.HalfFloatType });
  const hdBloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.1, 0.75, 0.55);
  const dofQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: sceneTarget.texture }, tDepth: { value: sceneTarget.depthTexture },
      res: { value: new THREE.Vector2(W(), H()) }, near: { value: camera.near }, far: { value: camera.far }, focus: { value: 10 }, strength: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tColor;
      uniform sampler2D tDepth;
      uniform vec2 res;
      uniform float near;
      uniform float far;
      uniform float focus;
      uniform float strength;
      varying vec2 vUv;
      float depthAt(vec2 uv) {
        float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
        return (2.0 * near * far) / (far + near - z * (far - near));
      }
      void main() {
        // blur grows with distance from the focus plane: the miniature "tilt-shift" diorama look
        float d = depthAt(vUv);
        float blur = clamp(abs(d - focus) / focus * 1.6 - 0.12, 0.0, 1.0) * 9.0 * strength;
        vec3 sum = texture2D(tColor, vUv).rgb;
        float total = 1.0;
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 2.39996;
          float r = sqrt(float(i) + 0.5) / 4.0;
          vec2 off = vec2(cos(a), sin(a)) * r * blur / res;
          sum += texture2D(tColor, vUv + off).rgb;
          total += 1.0;
        }
        gl_FragColor = vec4(sum / total, 1.0);
      }`,
  }));
  const gradeQuad = new FullScreenQuad(grade.material);

  // Look 4, "Pixel 3D world" (brought back 12/10 from the first 3D tests, 629d84b, so every version is testable):
  // the whole scene, hero included, is rendered at a third of the resolution, its colours snapped to a few levels
  // with ordered dithering, edges outlined, then blown up with hard pixels.
  const PIXEL3D = 3;
  const pix3Target = new THREE.WebGLRenderTarget(Math.floor(window.innerWidth / PIXEL3D), Math.floor(window.innerHeight / PIXEL3D),
    { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  pix3Target.depthTexture = new THREE.DepthTexture(pix3Target.width, pix3Target.height);
  const pix3Quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: pix3Target.texture }, tDepth: { value: pix3Target.depthTexture },
      res: { value: new THREE.Vector2(pix3Target.width, pix3Target.height) }, near: { value: camera.near }, far: { value: camera.far },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tColor;
      uniform sampler2D tDepth;
      uniform vec2 res;
      uniform float near;
      uniform float far;
      varying vec2 vUv;
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      float depthAt(vec2 uv) {
        float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
        return (2.0 * near * far) / (far + near - z * (far - near));
      }
      void main() {
        vec2 cell = (floor(vUv * res) + 0.5) / res;   // sample once per big pixel
        vec3 c = toSRGB(clamp(texture2D(tColor, cell).rgb * 1.25, 0.0, 1.0));
        // a darker outline where an object sits in front of what is behind it
        float d = depthAt(cell);
        float n = min(min(depthAt(cell + vec2(1.0, 0.0) / res), depthAt(cell - vec2(1.0, 0.0) / res)),
                      min(depthAt(cell + vec2(0.0, 1.0) / res), depthAt(cell - vec2(0.0, 1.0) / res)));
        float edge = step(0.06, (d - n) / d);
        // 4x4 ordered dithering, then snap each channel to a few levels
        vec2 tp = floor(vUv * res);
        vec2 a = mod(tp, 2.0);
        vec2 b = mod(floor(tp / 2.0), 2.0);
        float bayer = (4.0 * (2.0 * a.x + 3.0 * a.y - 4.0 * a.x * a.y) + (2.0 * b.x + 3.0 * b.y - 4.0 * b.x * b.y)) / 16.0;
        float levels = 7.0;
        c = floor(c * levels + bayer) / levels;
        c *= vec3(0.92, 0.96, 1.08);                       // cool night tint
        c = mix(c, c * 0.45, edge);
        c *= mix(0.6, 1.0, smoothstep(0.95, 0.35, length(vUv - 0.5)));
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  }));

  // ---------- panel buttons ----------
  const settings = { look: 'hd2d', quality: 'high' };
  function setLook(look) {
    settings.look = look;
    const pixel = look === 'pixel';
    const hd2d = look === 'hd2d' || pixel;   // both hide the 3D hero and show a sprite
    // the pixel look swaps the sprite's picture for the drawn canvas, anchored at his feet
    for (const s of [heroSprite, heroGhostSprite]) {
      s.material.map = pixel ? pixTex : spriteTarget.texture;
      if (pixel) {
        s.center.set(0.5, (PIX.h - PIX.feet) / PIX.h);
        s.scale.set(PIX.w * PIX.m, PIX.h * PIX.m, 1);
      } else {
        s.center.set(0.5, -SPRITE_BOX.bottom / (SPRITE_BOX.top - SPRITE_BOX.bottom));
        s.scale.set(SPRITE_BOX.right - SPRITE_BOX.left, SPRITE_BOX.top - SPRITE_BOX.bottom, 1);
      }
    }
    heroSprite.material.color.setScalar(pixel ? 0.92 : 1);   // unlit: a touch darker so he sits in the night
    spriteOutline.uOutline.value = pixel ? 0 : 1;
    // in HD-2D the 3D hero (layer 1) and his x-ray silhouette (layer 2) are hidden from the main camera
    // and shown as the pixel sprite instead
    if (hd2d) {
      camera.layers.disable(1);
      camera.layers.disable(2);
    } else {
      camera.layers.enable(1);
      camera.layers.enable(2);
    }
    heroSprite.visible = heroGhostSprite.visible = blob.visible = hd2d;
    document.querySelectorAll('[data-look]').forEach(b => b.classList.toggle('on', b.dataset.look === look));
  }
  function setPreset(name) {
    Object.assign(cam, { auto: false }, PRESETS[name]);
    camera.fov = PRESETS[name].fov;
    camera.updateProjectionMatrix();
    document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('on', b.dataset.preset === name));
  }
  // like a game's graphics menu: render resolution, shadows, post effects and particle count
  function setQuality(name) {
    quality = QUALITY[name];
    settings.quality = name;
    pixelRatio = quality.ratio;
    renderer.setPixelRatio(pixelRatio);
    if (renderer.shadowMap.enabled !== quality.shadows) {
      renderer.shadowMap.enabled = quality.shadows;
      scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    }
    if (quality.shadows && moon.shadow.mapSize.x !== quality.shadowSize) {
      moon.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
      if (moon.shadow.map) {
        moon.shadow.map.dispose();
        moon.shadow.map = null;
      }
    }
    onResize();
    document.querySelectorAll('[data-quality]').forEach(b => b.classList.toggle('on', b.dataset.quality === name));
  }
  document.querySelectorAll('[data-look]').forEach(b => b.addEventListener('click', () => setLook(b.dataset.look)));
  document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => setPreset(b.dataset.preset)));
  document.querySelectorAll('[data-quality]').forEach(b => b.addEventListener('click', () => setQuality(b.dataset.quality)));
  document.getElementById('panel').addEventListener('pointerdown', e => e.stopPropagation());
  setPreset(PRESETS[params.get('cam')] ? params.get('cam') : 'arpg');
  setLook(['hybrid', 'pixel', 'pixel3d'].includes(params.get('look')) ? params.get('look') : 'hd2d');   // the pixelated hooded wanderer is the default (Dan 12/10)
  document.querySelectorAll('[data-sprite]').forEach(b => b.addEventListener('click', () => setSpriteStyle(b.dataset.sprite)));
  setSpriteStyle(SPRITE_STYLES[params.get('sprite')] ? params.get('sprite') : 'smooth');

  // ---------- dimension shift test (Dan's idea 12/10, a brainstorm to play with) ----------
  // The hero exists in three "dimensions", each a look with its own moves:
  //   2D (the flat drawn sprite): the weakest - no duck, no jump, and the roll only goes left, right, up or down;
  //   Pixel 3D (the pixelated hooded wanderer): can duck, weave and parry;
  //   3D (the full 3D hero): can jump over low attacks too.
  // A heavy blow knocks you down a dimension, and so does casting your ultimate (R). For this test you climb back
  // one dimension after a while without losing one; in the game that would come with progress.
  const DIM = { names: ['2D', 'Pixel 3D', '3D'], looks: ['pixel', 'hd2d', 'hybrid'], heavy: 0.2, regain: 12 };
  const dim = { on: false, level: 1, since: 0 };
  const dimTag = document.createElement('div');
  dimTag.style.cssText = 'position:absolute;left:150px;bottom:22px;padding:4px 10px;border-radius:12px;background:rgba(14,12,24,0.8);'
    + 'color:#e9e4f5;font:13px "Marcellus SC",serif;letter-spacing:0.05em;pointer-events:none;display:none;z-index:6';
  document.body.appendChild(dimTag);
  function showDimTag() {
    const moves = ['roll: 4 ways', 'roll, duck, parry', 'roll, duck, parry, jump'][dim.level];
    dimTag.textContent = DIM.names[dim.level] + ' · ' + moves;
    dimTag.style.color = ['#ff9f7a', '#f1d98a', '#9be8ff'][dim.level];
  }
  function setDimension(level, why) {
    level = Math.max(0, Math.min(2, level));
    if (level === dim.level) return;
    const down = level < dim.level;
    dim.level = level;
    dim.since = gameTime;
    setLook(DIM.looks[level]);
    const p = hero.holder.position;
    toast(down ? 'Flattened to ' + DIM.names[level] + (why ? ' (' + why + ')' : '') : 'Restored to ' + DIM.names[level], 1.6);
    cam.shake = Math.max(cam.shake, down ? 0.3 : 0.12);
    burst(p.x, 1.1, p.z, 36, down ? [2.4, 1.2, 1.0] : [1.0, 2.2, 3.0], { speed: 4, life: 0.5, size: 0.16, gravity: 0, up: 1 });
    if (down) sfx.hurt(); else sfx.pickup(2);
    showDimTag();
  }
  function setDimensions(on) {
    dim.on = on;
    dimTag.style.display = on ? '' : 'none';
    if (on) {
      dim.level = -1;
      setDimension(1);
    }
    document.querySelectorAll('[data-dim]').forEach(b => b.classList.toggle('on', (b.dataset.dim === 'on') === on));
  }
  // which defense keys this dimension allows (the roll is limited in useSkill)
  function dimensionAllows(k) {
    if (!dim.on) return true;
    if (k === ' ') return dim.level >= 2;
    if (k === 'v' || k === 'b') return dim.level >= 1;
    return true;
  }
  function dimensionHit(amount) {
    if (dim.on && amount >= stats.maxHp * DIM.heavy) setDimension(dim.level - 1, 'a heavy blow');
  }
  function dimensionUpdate() {
    if (dim.on && dim.level < 2 && gameTime - dim.since > DIM.regain) setDimension(dim.level + 1);
  }
  document.querySelectorAll('[data-dim]').forEach(b => b.addEventListener('click', () => setDimensions(b.dataset.dim === 'on')));
  setDimensions(params.has('dim'));
  document.querySelectorAll('[data-quality]').forEach(b => b.classList.toggle('on', QUALITY[b.dataset.quality] === quality));

  // ---------- xp and levels ----------
  function gainXp(amount, at) {
    if (player.level >= Loot.MAX_LEVEL) return;
    player.xp += amount;
    damageNumber(at.x, (at.y || 0) + 2.6, at.z, '+' + amount + ' xp', '#b9a8ff');
    while (player.level < Loot.MAX_LEVEL && player.xp >= Loot.xpToNext(player.level)) {
      player.xp -= Loot.xpToNext(player.level);
      player.level++;
      refreshStats();
      hero.hp = stats.maxHp;
      const p = hero.holder.position;
      burst(p.x, 1, p.z, 80, [2.6, 2.0, 0.7], { speed: 5, life: 1.1, size: 0.25, gravity: 0, up: 2.5 });
      ringFx(p.x, p.z, 3.5, [2.6, 2.0, 0.7], 0.7);
      flashLight(p.x, 2, p.z, 0xffd27a, 6, 0.6);
      showTitle('LEVEL ' + player.level, '+6% damage · +12 life · fully healed', 2.5);
    }
  }
  function refreshStats() {
    stats = Loot.computeStats(player.level, player.equip);
    hero.hp = Math.min(hero.hp, stats.maxHp);
    renderInventory();
  }

  // ---------- loot on the ground ----------
  // Every item pops out of the kill, lands, and stands in a beam of its rarity's color with a clickable name
  // (like PoE's labels). Walk over it to pick it up. Stardust motes drift to you on their own.
  const labelsEl = document.getElementById('labels');
  const drops = [];
  const dusts = [];
  const dropGeo = new THREE.OctahedronGeometry(0.16, 0);
  const beamGeo = new THREE.CylinderGeometry(0.06, 0.14, 7, 8, 1, true);
  beamGeo.translate(0, 3.5, 0);
  const dustGeo = new THREE.SphereGeometry(0.07, 6, 4);
  const dustMat = glowMat([0.9, 1.6, 3.2]);
  const dullGlow = [1.3, 1.25, 1.15];
  let bagFullWarned = 0;
  function dropItem(x, z, ilvl, minRarity) {
    const rarity = Loot.rollRarity(stats.luckPct, player.dry, minRarity);
    // bad-luck protection: every drop that is not Bright or better makes the next one likelier to be
    player.dry = rarity >= Loot.BRIGHT ? 0 : player.dry + 1;
    spawnDrop(Loot.rollItem(ilvl, rarity), x, z);
  }
  // the colored circle under an item (Dan 12/09): its size shows how much ground the item takes up
  const FOOTPRINT = { weapon: 0.6, chest: 0.52, helm: 0.4, boots: 0.42, gloves: 0.36, amulet: 0.28, ring: 0.24 };
  const footTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.32)');
    grad.addColorStop(0.72, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.88, 'rgba(255,255,255,1)');   // a crisp rim, so the size reads at a glance
    grad.addColorStop(0.95, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const footGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  let hoverDrop = null;      // the item under the cursor (or whose label is under it)
  let labelHover = null;
  const collecting = [];     // items flying from the ground into the hero
  const tokens = [];         // their screen tokens flying into the Bag
  const tmpFocus2 = new THREE.Vector3();
  const T_ARC = 0.5;         // the drop: one big arc out of the corpse, then two small bounces
  const T_B1 = 0.17;
  const T_B2 = 0.08;
  function spawnDrop(item, x, z) {
    const R = Loot.RARITIES[item.rarity];
    const a = Math.random() * Math.PI * 2;
    const r = 0.6 + Math.random() * 1.0;
    const to = walkable(new THREE.Vector3(x + Math.cos(a) * r, 0, z + Math.sin(a) * r));
    const group = new THREE.Group();
    const shard = new THREE.Mesh(dropGeo, glowMat(R.beam || dullGlow));
    group.add(shard);
    let beam = null;
    if (R.beam) {
      beam = new THREE.Mesh(beamGeo, glowMat(R.beam));
      beam.material.opacity = 0;   // the beam rises once the item has landed
      beam.userData.opacity = item.rarity >= 3 ? 0.5 : 0.28;
      beam.scale.y = item.rarity >= 3 ? 1.4 : (item.rarity === 2 ? 1 : 0.55);
      group.add(beam);
    }
    group.position.set(x, 0.3, z);
    scene.add(group);
    const foot = new THREE.Mesh(footGeo, new THREE.MeshBasicMaterial({ map: footTex, color: new THREE.Color(...(R.beam || dullGlow)).multiplyScalar(R.beam ? 0.5 : 0.4),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    foot.position.set(to.x, 0.04, to.z);
    foot.scale.setScalar(0.001);
    scene.add(foot);
    const label = document.createElement('div');
    label.className = 'loot r' + item.rarity;
    label.textContent = item.name;
    label.style.color = R.color;
    label.style.borderColor = R.color;
    const d = { item, group, shard, beam, foot, size: FOOTPRINT[Loot.BASES[item.base].slot] || 0.4, label,
      from: new THREE.Vector3(x, 0.3, z), to, born: gameTime, landed: false };
    label.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      if (!dialog && !hero.dead) hero.target = to.clone();
    });
    label.addEventListener('pointerenter', () => { labelHover = d; });
    label.addEventListener('pointerleave', () => { if (labelHover === d) labelHover = null; });
    labelsEl.appendChild(label);
    drops.push(d);
    if (item.rarity >= 3) {
      flashLight(to.x, 2, to.z, item.rarity === 4 ? 0xe690ff : 0xff8b3d, 8, 1.0);
      burst(to.x, 1, to.z, 60, R.beam, { speed: 4, life: 1.2, size: 0.25, gravity: 0, up: 3 });
      cam.shake = Math.max(cam.shake, item.rarity === 4 ? 0.4 : 0.2);
      toast((item.rarity === 4 ? 'A CELESTIAL item fell from the sky: ' : 'Radiant drop: ') + item.name, 4);
    }
  }
  function dropDust(x, z, amount) {
    const motes = Math.min(5, amount);
    for (let i = 0; i < motes; i++) {
      const mesh = new THREE.Mesh(dustGeo, dustMat);
      mesh.position.set(x + (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 0.6, z + (Math.random() - 0.5) * 1.6);
      scene.add(mesh);
      dusts.push({ mesh, value: Math.floor(amount / motes) + (i < amount % motes ? 1 : 0), seed: Math.random() * 6, speed: 0 });
    }
  }
  function hopHeight(t, rarity) {
    const h = 1.2 + rarity * 0.15;
    if (t < T_ARC) { const u = t / T_ARC; return 4 * h * u * (1 - u); }
    if (t < T_ARC + T_B1) { const u = (t - T_ARC) / T_B1; return 4 * 0.16 * u * (1 - u); }
    if (t < T_ARC + T_B1 + T_B2) { const u = (t - T_ARC - T_B1) / T_B2; return 4 * 0.04 * u * (1 - u); }
    return 0;
  }
  function landDrop(d) {
    d.landed = true;
    d.landedAt = gameTime;
    const R = Loot.RARITIES[d.item.rarity];
    burst(d.to.x, 0.1, d.to.z, 6 + d.item.rarity * 3, DUST, { speed: 1.4, life: 0.5, size: 0.16, gravity: -0.5, up: 0.4 });
    if (R.beam) burst(d.to.x, 0.35, d.to.z, 8 + d.item.rarity * 4, R.beam, { speed: 2, life: 0.4, size: 0.1, gravity: 0, up: 1 });
  }
  // walked over: the item lifts, then zips into the hero; a token of it then flies into the Bag
  function collect(d, now) {
    const R = Loot.RARITIES[d.item.rarity];
    if (d.beam) {
      d.group.remove(d.beam);
      d.beam.material.dispose();
    }
    d.label.remove();
    collecting.push({ d, t0: now, from: d.group.position.clone() });
    flashLight(d.to.x, 0.8, d.to.z, new THREE.Color(...(R.beam || dullGlow)).multiplyScalar(0.35).getHex(), 2 + d.item.rarity, 0.25);
  }
  function arriveCollected(d, hp) {
    const R = Loot.RARITIES[d.item.rarity];
    hero.pickup = { at: gameTime, color: R.color, icon: d.item.slot === 'weapon' ? 'blade' : 'gem' };   // the hero holds it up
    liftedItem.material.color.set(R.color);
    sfx.pickup(d.item.rarity);
    burst(hp.x, 1.2, hp.z, 10 + d.item.rarity * 6, R.beam || dullGlow, { speed: 2.2 + d.item.rarity * 0.5, life: 0.35, size: 0.12, gravity: 0, up: 0.5 });
    const s = toScreen(hp.x, 1.2, hp.z);
    const el = document.createElement('div');
    el.className = 'flyToken';
    el.style.color = el.style.background = R.color;
    overlay.appendChild(el);
    const bag = document.getElementById('bagBtn').getBoundingClientRect();
    tokens.push({ el, item: d.item, x0: s.x, y0: s.y, x1: bag.left + bag.width / 2, y1: bag.top + bag.height / 2, t: 0 });
  }
  function bagGot(item) {
    const R = Loot.RARITIES[item.rarity];
    const bag = document.getElementById('bagBtn');
    bag.style.setProperty('--got', R.color);
    bag.classList.remove('got');
    void bag.offsetWidth;   // restart the pulse
    bag.classList.add('got');
    let feed = document.getElementById('pickFeed');
    if (!feed) {
      feed = document.createElement('div');
      feed.id = 'pickFeed';
      document.body.appendChild(feed);
    }
    const line = document.createElement('div');
    line.textContent = '+ ' + item.name;
    line.style.color = R.color;
    feed.appendChild(line);
    while (feed.children.length > 5) feed.firstChild.remove();
    setTimeout(() => line.classList.add('out'), 2600);
    setTimeout(() => line.remove(), 3200);
  }
  function updateLoot(dt, now, hp) {
    // hovering: the item's circle and name light up and the cursor changes (placeholder until Dan draws cursors)
    const cg = labelHover ? null : cursorGround();
    let hov = labelHover;
    if (!hov && cg) {
      let best = 0.35;
      for (const d of drops) {
        const dd = Math.hypot(cg.x - d.to.x, cg.z - d.to.z) - d.size;
        if (d.landed && dd < best) { best = dd; hov = d; }
      }
    }
    if (hov !== hoverDrop) {
      if (hoverDrop) hoverDrop.label.classList.remove('hover');
      if (hov) hov.label.classList.add('hover');
      hoverDrop = hov;
      renderer.domElement.style.cursor = hov ? 'pointer' : '';
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      const age = now - d.born;
      // out of the corpse in one arc (tumbling), two small bounces, then it rests and slowly turns
      const k = 1 - Math.pow(1 - Math.min(1, age / (T_ARC + T_B1)), 2);
      d.group.position.lerpVectors(d.from, d.to, k);
      d.group.position.y = 0.3 + groundHeight(d.group.position) + hopHeight(age, d.item.rarity);
      if (!d.landed && age >= T_ARC) landDrop(d);
      if (!d.landed) {
        d.shard.rotation.x += dt * 11;
        d.shard.rotation.z += dt * 7;
      } else {
        d.shard.rotation.x *= Math.exp(-dt * 12);
        d.shard.rotation.z *= Math.exp(-dt * 12);
      }
      d.shard.rotation.y += dt * 2;
      const settled = age > T_ARC + T_B1 + T_B2;
      d.shard.position.y = settled ? Math.sin(now * 2.5 + d.item.uid) * 0.05 : 0;
      if (d.landed) {
        const la = now - d.landedAt;
        const pop = la < 0.3 ? 1 + Math.sin(la / 0.3 * Math.PI) * 0.25 : 1;   // the circle snaps out with a little overshoot
        const hot = d === hoverDrop;
        d.foot.scale.setScalar(d.size * Math.min(1, la / 0.12) * pop * (hot ? 1.12 : 1));
        d.foot.material.opacity = hot ? 1 : 0.6 + Math.sin(now * 2 + d.item.uid) * 0.1;
        if (d.beam) d.beam.material.opacity = d.beam.userData.opacity * Math.min(1, la / 0.4) * (hot ? 1.5 : 1);
      }
      d.screen = toScreen(d.group.position.x, 0.75, d.group.position.z);
      d.label.style.display = tmpV.z < 1 ? '' : 'none';
      if (!d.landed || hero.dead) continue;
      if (Math.hypot(hp.x - d.to.x, hp.z - d.to.z) < 0.9) {
        const free = player.bag.indexOf(null);
        if (free < 0) {
          if (now - bagFullWarned > 4) {
            bagFullWarned = now;
            toast('Your bag is full. Press I and right-click items to salvage them into stardust.');
          }
          continue;
        }
        player.bag[free] = d.item;
        if (hoverDrop === d) hoverDrop = null;
        if (labelHover === d) labelHover = null;
        drops.splice(i, 1);
        collect(d, now);
        renderInventory();
      }
    }
    for (let i = collecting.length - 1; i >= 0; i--) {
      const c = collecting[i];
      const t = now - c.t0;
      const g = c.d.group;
      c.d.foot.scale.multiplyScalar(1 + dt * 4);   // the circle flares out and fades
      c.d.foot.material.opacity = Math.max(0, c.d.foot.material.opacity - dt * 4);
      if (t < 0.1) {
        g.position.y = c.from.y + THREE.MathUtils.smoothstep(t / 0.1, 0, 1) * 0.35;
        c.lift = g.position.clone();
      } else {
        const u = Math.min(1, (t - 0.1) / 0.22);
        g.position.lerpVectors(c.lift, tmpFocus2.set(hp.x, 1.2, hp.z), u * u);
        c.d.shard.scale.setScalar(1 - u * 0.7);
        if (Math.random() < 0.6) burst(g.position.x, g.position.y, g.position.z, 1, Loot.RARITIES[c.d.item.rarity].beam || dullGlow, { speed: 0.3, life: 0.25, size: 0.08, gravity: 0, up: 0 });
        if (u >= 1) {
          scene.remove(g, c.d.foot);
          c.d.shard.material.dispose();
          c.d.foot.material.dispose();
          collecting.splice(i, 1);
          arriveCollected(c.d, hp);
        }
      }
    }
    for (let i = tokens.length - 1; i >= 0; i--) {
      const tk = tokens[i];
      tk.t = Math.min(1, tk.t + dt / 0.4);
      const u = tk.t * tk.t * (3 - 2 * tk.t);
      // arcs up, then down into the Bag
      tk.el.style.left = THREE.MathUtils.lerp(tk.x0, tk.x1, u) + 'px';
      tk.el.style.top = THREE.MathUtils.lerp(tk.y0, tk.y1, u) - Math.sin(u * Math.PI) * 60 + 'px';
      if (tk.t >= 1) {
        tk.el.remove();
        tokens.splice(i, 1);
        bagGot(tk.item);
      }
    }
    // labels never overlap: nearer-the-bottom ones keep their spot, the rest stack upward (like PoE)
    const placed = [];
    for (const d of [...drops].sort((a, b) => b.screen.y - a.screen.y)) {
      d.w = d.w || d.label.offsetWidth;
      let y = d.screen.y;
      for (let tries = 0; tries < 12; tries++) {
        const hit = placed.find(b => Math.abs(b.x - d.screen.x) < (b.w + d.w) / 2 + 2 && Math.abs(b.y - y) < 19);
        if (!hit) break;
        y = hit.y - 19;
      }
      placed.push({ x: d.screen.x, y, w: d.w });
      d.label.style.left = d.screen.x + 'px';
      d.label.style.top = y + 'px';
    }
    for (let i = dusts.length - 1; i >= 0; i--) {
      const m = dusts[i];
      const p = m.mesh.position;
      const dx = hp.x - p.x;
      const dz = hp.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5 && !hero.dead) {
        m.speed = Math.min(14, m.speed + dt * 20);
        p.x += dx / dist * m.speed * dt;
        p.z += dz / dist * m.speed * dt;
        p.y += (1.1 - p.y) * dt * 4;
      } else {
        p.y = 0.6 + Math.sin(now * 2 + m.seed) * 0.15;
      }
      if (dist < 0.5) {
        player.stardust += m.value;
        scene.remove(m.mesh);
        dusts.splice(i, 1);
        renderInventory();
      }
    }
  }

  // ---------- inventory (I) ----------
  const invEl = document.getElementById('inv');
  const tipEl = document.getElementById('tip');
  let salvageArmed = null;   // Radiant and Celestial items need a second right-click to salvage
  // the numbers a player cares about, for the stat sheet and the "if you equip this" comparison
  function summary(s) {
    const q = SKILLS.q.damage + 3;
    return [
      ['Slash damage', Math.round((q + s.damage) * s.dmgMult), ''],
      ['Maximum life', s.maxHp, ''],
      ['Damage taken', -Math.round(s.reduction * 100), '%'],
      ['Critical chance', Math.round(s.crit * 100), '%'],
      ['Faster cooldowns', Math.round((1 - s.cdMult) * 100), '%'],
      ['Movement speed', Math.round(s.speedPct), '%'],
      ['Life per hit', s.lifeOnHit, ''],
      ['Life per second', Math.round(s.regen * 10) / 10, ''],
      ['Luck', Math.round(s.luckPct), '%'],
    ];
  }
  function cellHtml(item) {
    if (!item) return '';
    const b = Loot.BASES[item.base];
    return '<span>' + Loot.SLOT_NAMES[b.slot] + '</span>';
  }
  function renderInventory() {
    if (invEl.style.display !== 'block') return;
    let eq = '';
    for (const slot of Loot.SLOTS) {
      const it = player.equip[slot];
      eq += '<div class="eqrow"><div class="cell' + (it ? ' r' + it.rarity : '') + '" data-equip="' + slot + '">' + cellHtml(it) + '</div>' +
        '<div class="eqname" style="color:' + (it ? Loot.RARITIES[it.rarity].color : '#5d5a52') + '">' + (it ? it.name : Loot.SLOT_NAMES[slot] + ': empty') + '</div></div>';
    }
    document.getElementById('equip').innerHTML = eq;
    document.getElementById('bag').innerHTML = player.bag.map((it, i) =>
      '<div class="cell' + (it ? ' r' + it.rarity : '') + '" data-bag="' + i + '">' + cellHtml(it) + '</div>').join('');
    // the hub's stash, shown under the bag while it is open
    document.getElementById('stashWrap').style.display = stashOpen ? 'block' : 'none';
    if (stashOpen) {
      document.getElementById('stash').innerHTML = player.stash.map((it, i) =>
        '<div class="cell' + (it ? ' r' + it.rarity : '') + '" data-stash="' + i + '">' + cellHtml(it) + '</div>').join('');
    }
    const need = Loot.xpToNext(player.level);
    document.getElementById('charStats').innerHTML =
      '<div class="lvl">Level ' + player.level + ' <span>' + Math.floor(player.xp) + ' / ' + need + ' xp</span></div>' +
      summary(stats).map(([k, v, u]) => '<div class="st"><span>' + k + '</span><b>' + v + u + '</b></div>').join('') +
      '<div class="st"><span>Stardust</span><b style="color:#9fc4ff">' + player.stardust + '</b></div>' +
      '<div class="st" title="Each drop that is not Bright or better raises the odds of the next one. Resets on a Bright drop.">' +
      '<span>Fortune building</span><b style="color:#f4d35e">+' + Math.round(player.dry * Loot.DRY_STEP * 100) + '%</b></div>';
  }
  function itemFromCell(el) {
    if (el.dataset.bag !== undefined) return player.bag[+el.dataset.bag];
    if (el.dataset.stash !== undefined) return player.stash[+el.dataset.stash];
    if (el.dataset.equip) return player.equip[el.dataset.equip];
    return null;
  }
  function showTip(el, x, y) {
    const item = itemFromCell(el);
    if (!item) {
      tipEl.style.display = 'none';
      return;
    }
    const R = Loot.RARITIES[item.rarity];
    const b = Loot.BASES[item.base];
    // rarity as a star count as well as a color (Dull 1 ... Celestial 5): ties loot to the stars theme, readable without color
    const stars = '★'.repeat(item.rarity + 1) + '<span class="off">' + '★'.repeat(4 - item.rarity) + '</span>';
    let html = '<div class="tname" style="color:' + R.color + '">' + item.name + '</div>' +
      '<div class="tstars" style="color:' + R.color + '">' + stars + '</div>' +
      '<div class="tsub">' + R.name + ' ' + Loot.SLOT_NAMES[b.slot] + ' · item level ' + item.ilvl + '</div>';
    for (const l of Loot.describe(item)) html += '<div class="t-' + l.kind + '">' + l.text + '</div>';
    if (el.dataset.bag !== undefined) {
      // what changes if you put this on
      const before = summary(stats);
      const after = summary(Loot.computeStats(player.level, { ...player.equip, [b.slot]: item }));
      const diffs = after.map(([k, v, u], i) => {
        const dv = Math.round((v - before[i][1]) * 10) / 10;
        if (!dv) return '';
        const good = k === 'Damage taken' ? dv < 0 : dv > 0;
        return '<div class="' + (good ? 'up' : 'down') + '">' + (dv > 0 ? '+' : '') + dv + u + ' ' + k.toLowerCase() + '</div>';
      }).join('');
      html += '<div class="cmp">If equipped:' + (diffs || '<div>no change</div>') + '</div>';
      html += '<div class="thint">Click: ' + (stashOpen ? 'put in the stash' : 'equip') + ' · Right-click: salvage for ' + salvageValue(item) + ' stardust</div>';
    } else if (el.dataset.stash !== undefined) {
      html += '<div class="thint">Click: take it into your bag</div>';
    } else {
      html += '<div class="thint">Click: take off</div>';
    }
    tipEl.innerHTML = html;
    tipEl.style.display = 'block';
    tipEl.style.left = Math.min(x + 16, window.innerWidth - tipEl.offsetWidth - 8) + 'px';
    tipEl.style.top = Math.min(y + 12, window.innerHeight - tipEl.offsetHeight - 8) + 'px';
  }
  const salvageValue = item => Math.round(Loot.RARITIES[item.rarity].salvage * (1 + item.ilvl * 0.2));
  function toggleInventory(open = invEl.style.display !== 'block') {
    if (!open) stashOpen = false;
    invEl.style.display = open ? 'block' : 'none';
    tipEl.style.display = 'none';
    renderInventory();
  }
  invEl.addEventListener('contextmenu', e => e.preventDefault());
  invEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const el = e.target.closest('.cell');
    if (!el) return;
    if (el.dataset.bag !== undefined) {
      const i = +el.dataset.bag;
      const item = player.bag[i];
      if (!item) return;
      if (e.button === 2) {
        if (item.rarity >= 3 && salvageArmed !== item.uid) {
          salvageArmed = item.uid;
          toast('Right-click again to salvage ' + item.name, 2.5);
          return;
        }
        player.stardust += salvageValue(item);
        player.bag[i] = null;
        salvageArmed = null;
      } else if (stashOpen) {
        const free = player.stash.indexOf(null);   // bag -> stash
        if (free < 0) return;
        player.stash[free] = item;
        player.bag[i] = null;
      } else {
        const slot = Loot.BASES[item.base].slot;
        player.bag[i] = player.equip[slot] || null;   // swap with what was worn
        player.equip[slot] = item;
      }
    } else if (el.dataset.stash !== undefined && e.button === 0) {
      const i = +el.dataset.stash;
      const free = player.bag.indexOf(null);   // stash -> bag
      if (!player.stash[i] || free < 0) return;
      player.bag[free] = player.stash[i];
      player.stash[i] = null;
    } else if (el.dataset.equip && e.button === 0) {
      const slot = el.dataset.equip;
      const free = player.bag.indexOf(null);
      if (!player.equip[slot] || free < 0) return;
      player.bag[free] = player.equip[slot];
      delete player.equip[slot];
    }
    refreshStats();
    showTip(el, e.clientX, e.clientY);
  });
  invEl.addEventListener('pointermove', (e) => {
    const el = e.target.closest('.cell');
    if (el) showTip(el, e.clientX, e.clientY);
    else tipEl.style.display = 'none';
  });
  invEl.addEventListener('pointerleave', () => { tipEl.style.display = 'none'; });
  document.getElementById('bagBtn').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    toggleInventory();
  });

  // ---------- travel between maps: fade out, move, fade in ----------
  const fadeEl = document.createElement('div');
  fadeEl.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;z-index:14;transition:opacity 0.35s';
  document.body.appendChild(fadeEl);
  let travelling = false;
  let darkWarned = 0;
  function travel(to) {
    if (travelling) return;
    travelling = true;
    hero.target = null;
    fadeEl.style.opacity = 1;
    setTimeout(() => {
      const s = to === 'hub' ? hub.spawn : { x: START.x - 2, z: START.z + 1 };   // the first map: by Lumen's camp
      hero.holder.position.set(s.x, 0, s.z);
      hero.target = null;
      cam.focus.set(s.x, 1, s.z);
      closeShop();
      fadeEl.style.opacity = 0;
      travelling = false;
      if (to === 'hub') showTitle('', 'The Star Hub', 2);
    }, 380);
  }
  // Portals ask first (Dan 12/09): click a portal (or press F beside it) and a prompt asks whether to travel.
  // Clicking one from afar walks you there and asks on arrival.
  const MAP_NAMES = { hub: 'The Star Hub', ruins: 'The North Star' };
  const askEl = document.createElement('div');
  askEl.id = 'travelAsk';
  document.body.appendChild(askEl);
  let askPortal = null;
  let wantPortal = null;
  const allPortals = () => [...hub.portals, homePortal, ...(riftPortal.open ? [riftPortal] : [])];
  const portalNear = (p, r) => allPortals().find(pt => Math.hypot(p.x - pt.x, p.z - pt.z) < r) || null;
  function askTravel(pt) {
    wantPortal = null;
    if (!pt.to) {
      if (gameTime - darkWarned > 2) {
        darkWarned = gameTime;
        toast(pt.name + ' is still dark. Its world has not been reached yet.', 3);
      }
      return;
    }
    askPortal = pt;
    askEl.innerHTML = '<div class="q">Travel to <b>' + MAP_NAMES[pt.to] + '</b>?</div>' +
      '<div class="row"><button data-go="1">Travel</button><button data-go="0">Stay</button></div>';
    askEl.style.display = 'block';
  }
  function closeAsk() {
    askEl.style.display = 'none';
    askPortal = null;
  }
  askEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-go]');
    if (!b) return;
    const pt = askPortal;
    closeAsk();
    if (b.dataset.go === '1' && pt) travel(pt.to);
  });
  let hoverPortal = null;
  function updatePortals(now) {
    const p = hero.holder.position;
    if (askPortal && Math.hypot(p.x - askPortal.x, p.z - askPortal.z) > 4) closeAsk();   // walked away
    if (travelling || hero.dead) return;
    if (wantPortal && Math.hypot(p.x - wantPortal.x, p.z - wantPortal.z) < 2.6) {
      hero.target = null;
      askTravel(wantPortal);
    }
    // the hand cursor over a portal, as over an item
    const c = cursorGround();
    hoverPortal = c ? portalNear(c, 2.0) : null;
    if (hoverPortal) renderer.domElement.style.cursor = 'pointer';
    else if (!hoverDrop) renderer.domElement.style.cursor = '';
  }

  // ---------- the hub's people: the Stardust Merchant and the stash ----------
  // The merchant is the stardust sink: pay for a random item of the slot you pick, rolled at your level with your luck.
  player.stash = new Array(STASH_SIZE).fill(null);
  let stashOpen = false;
  const shopEl = document.createElement('div');
  shopEl.id = 'shop';
  document.body.appendChild(shopEl);
  const shopPrice = () => SHOP.basePrice + SHOP.perLevel * player.level;
  function renderShop() {
    const price = shopPrice();
    shopEl.innerHTML = '<div class="ihead">STARDUST MERCHANT <span>Esc: close</span></div>' +
      '<p class="say">"Every star keeps a little of what was wished on it. Stardust for a wish, traveller?"</p>' +
      '<div class="dust">Your stardust: <b>' + player.stardust + '</b></div>' +
      '<div class="wares">' + Loot.SLOTS.map(s => '<button data-buy="' + s + '"' + (player.stardust < price ? ' disabled' : '') + '>' +
        Loot.SLOT_NAMES[s] + '<span>' + price + ' dust</span></button>').join('') + '</div>' +
      '<p class="small">A random ' + 'item of that kind at your level. Luck and Fortune building apply.</p>';
  }
  function openShop() {
    stashOpen = false;
    toggleInventory(false);
    renderShop();
    shopEl.style.display = 'block';
  }
  function closeShop() { shopEl.style.display = 'none'; }
  shopEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-buy]');
    if (!b || b.disabled) return;
    const free = player.bag.indexOf(null);
    if (free < 0) {
      toast('Your bag is full.', 2);
      return;
    }
    player.stardust -= shopPrice();
    const rarity = Loot.rollRarity(stats.luckPct, player.dry);
    player.dry = rarity >= Loot.BRIGHT ? 0 : player.dry + 1;
    const item = Loot.rollItem(player.level + 1, rarity, Math.random, b.dataset.buy);
    player.bag[free] = item;
    bagGot(item);
    if (rarity >= 3) {
      const p = hero.holder.position;
      flashLight(p.x, 2, p.z, rarity === 4 ? 0xe690ff : 0xff8b3d, 6, 0.6);
    }
    renderShop();
    renderInventory();
  });
  function openStash() {
    closeShop();
    stashOpen = true;
    toggleInventory(true);
  }
  // what the F key / the prompt would use right now: Lumen, or one of the hub's people
  function nearbyNpc() {
    const p = hero.holder.position;
    if (!inHub(p)) return null;
    return hub.npcs.find(n => Math.hypot(p.x - n.x, p.z - n.z) < 2.6) || null;
  }
  function useNpc(n) {
    if (n.id === 'merchant') openShop();
    else if (n.id === 'stash') openStash();
  }

  // ---------- combat ----------
  let hitStopUntil = 0;
  let slowMoUntil = 0;
  let lastCombat = -99;
  const alive = e => e.state !== 'dead' && e.state !== 'dormant' && e.state !== 'dying';
  function aggro(e) {
    if (e.state !== 'idle') return;
    e.state = 'aggro';
    const p = e.root.position;
    damageNumber(p.x, p.y + (e.type === 'wisp' ? 0.6 : 2.0), p.z, '!', '#e8735f');
    // packmates standing close by join in, the rest of the forest does not
    for (const o of enemies) {
      if (o !== e && o.pack === e.pack && o.state === 'idle' && o.root.position.distanceTo(p) < ENEMY[o.type].social) aggro(o);
    }
  }
  function evade(e) {
    e.state = 'evade';
    if (e.attack && e.attack.tele) e.attack.tele.remove();
    e.attack = null;
  }
  // every hero hit goes through here: skill base damage + flat gear damage, times level/gear %, maybe a crit
  function heroHit(e, base, mult = 1) {
    sfx.hit();
    const riposte = alive(e) ? defense.riposte(gameTime) : 1;   // the first hit after a perfect parry
    if (riposte > 1) {
      mult *= riposte;
      const p = e.root.position;
      damageNumber(p.x, p.y + e.hitY + 0.9, p.z, 'Riposte', '#fff1c2');
      hitStopUntil = performance.now() + 90;
      cam.shake = Math.max(cam.shake, 0.3);
    }
    const crit = Math.random() < stats.crit;
    const amount = Math.round((base + stats.damage) * mult * stats.dmgMult * (crit ? 1.75 : 1));
    const landed = damageEnemy(e, amount, crit);
    if (landed && stats.lifeOnHit) hero.hp = Math.min(stats.maxHp, hero.hp + stats.lifeOnHit);
    return landed;
  }
  function damageEnemy(e, amount, crit = false) {
    if (!alive(e)) return false;
    const p = e.root.position;
    if (e.state === 'evade' || e.state === 'reset') {
      damageNumber(p.x, p.y + e.hitY + 0.4, p.z, 'Evade', '#9a968a');
      return false;
    }
    e.hp -= amount;
    e.pulse = 1;
    damageNumber(p.x, p.y + e.hitY + 0.5, p.z, crit ? amount + '!' : amount, crit ? '#ffd257' : '#f1e3b5', crit || e.type === 'boss');
    burst(p.x, p.y + e.hitY, p.z, 10, e.type === 'wisp' ? WISP_COL : ASH, { speed: 3, life: 0.35, size: 0.16 });
    if (e.type === 'boss') {
      if (e.state === 'sleep' || e.state === 'idle') wakeBoss();
    } else {
      aggro(e);
      // a light shove away from the hero (not while it is winding up a blow)
      if (e.type === 'hollow' && !e.attack) {
        const hp = hero.holder.position;
        const d = Math.hypot(p.x - hp.x, p.z - hp.z) || 1;
        p.x += (p.x - hp.x) / d * 0.25;
        p.z += (p.z - hp.z) / d * 0.25;
      }
    }
    if (e.hp <= 0) kill(e);
    return true;
  }
  function kill(e) {
    const p = e.root.position;
    if (e.attack && e.attack.tele) e.attack.tele.remove();
    e.attack = null;
    if (e.type === 'boss') {
      e.state = 'dying';
      e.stateAt = gameTime;
      return;
    }
    // rewards: xp, stardust, maybe an item (champions: two, Glimmering or better)
    const champ = e.champion ? REWARD.champion.xp : 1;
    gainXp(REWARD.xp[e.type] * champ, p);
    const [lo, hi] = REWARD.dust[e.type];
    dropDust(p.x, p.z, (lo + Math.floor(Math.random() * (hi - lo + 1))) * champ);
    const ilvl = e.level + (e.champion ? 1 : 0);
    if (e.champion) {
      dropItem(p.x, p.z, ilvl, 1);
      dropItem(p.x, p.z, ilvl, 1);
    } else if (Math.random() < REWARD.dropChance[e.type] * (1 + stats.luckPct / 200)) {
      dropItem(p.x, p.z, ilvl, 0);
    }
    if (stats.powers.has('gravewalker')) cooldowns.e = 0;
    e.state = 'dead';
    e.deadUntil = gameTime + (e.pack === 'boss' ? Infinity : ENEMY[e.type].respawn);
    e.root.visible = false;
    if (e.type === 'wisp') {
      burst(p.x, p.y, p.z, 45, WISP_COL, { speed: 5, life: 1.0, size: 0.24, gravity: 1.5, up: 1.5 });
      flashLight(p.x, p.y, p.z, 0x8fe0ff, 5, 0.4);
    } else if (e.type === 'hollow' && slimeMobs.die(e)) {
      // the slime melts into a puddle (slimemob.js)
    } else {
      // the husk crumbles into ash and a last breath of red light
      burst(p.x, 0.9, p.z, 50, ASH, { speed: 3, life: 1.1, size: 0.3, gravity: 0.8, up: 1.2 });
      burst(p.x, 1.3, p.z, 12, BLOOD_HEX, { speed: 2, life: 0.6, size: 0.2, gravity: 1 });
    }
  }
  // opt.height: 'low' | 'mid' | 'high' (or none: get out of it); opt.parry: this blow offered a parry; opt.src: who swung
  function damageHero(amount, opt = {}) {
    const now = gameTime;
    if (hero.dead || (hero.dodge && hero.dodge.until > now)) return false;
    amount = defense.resolve(amount, opt, now);   // jumped, ducked, parried (0) or blocked (less)
    if (!amount) return false;
    // enemy damage test (Dan 12/09: mobs felt too easy); Starstruck champions also hit a third harder
    amount *= enemyDamage * (opt.src && opt.src.champion ? 1.3 : 1);
    amount = Math.max(1, Math.round(amount * (1 - stats.reduction)));   // armor
    hero.hp -= amount;
    dimensionHit(amount);
    hero.hurtAt = now;   // the pixel hero flashes white
    sfx.hurt();
    lastCombat = gameTime;
    const p = hero.holder.position;
    damageNumber(p.x, 2.0, p.z, amount, '#e8735f');
    cam.shake = Math.max(cam.shake, 0.18);
    burst(p.x, 1.1, p.z, 14, HEX, { speed: 3, life: 0.4, size: 0.18 });
    if (hero.hp <= 0) {
      hero.hp = 0;
      hero.dead = true;
      hero.target = null;
      toast('You fall... and wake by the last fire you rested at.', 2.5);
      const diedInHub = inHub(p);
      setTimeout(() => {
        hero.dead = false;
        hero.hp = stats.maxHp;
        // in the hub you wake in the square; past the gate just inside it; before that, at Lumen's campfire
        if (diedInHub) hero.holder.position.set(hub.spawn.x, 0, hub.spawn.z);
        else if (quest.stage >= 3) hero.holder.position.set(GATE.x, 0, GATE.z - 3);
        else hero.holder.position.set(START.x, 0, START.z);
        hero.body.rotation.set(0, 0, 0);
      }, 2200);
    }
    return true;
  }
  function useSkill(key) {
    const spell = classSkill(key);
    const skill = spell || (heroClass === 'vanguard' || key === 'e' ? SKILLS[key] : null);
    if (!skill) return false;
    const now = gameTime;
    // the roll cancels the end of a swing or a cast once the blow has landed or the spell has left the hand
    const cancel = key === 'e' && ((hero.slash && hero.slash.hit) || (hero.cast && hero.cast.fired));
    if (hero.dead || dialog || cooldowns[key] > now || (hero.lockUntil > now && !cancel)) return false;
    if (cancel) { hero.slash = null; hero.cast = null; }
    const aim = cursorGround();
    if (!aim) return false;
    const p = hero.holder.position;
    const angle = Math.atan2(aim.x - p.x, aim.z - p.z);
    hero.holder.rotation.y = angle;
    hero.target = null;
    cdSpan[key] = skill.cooldown * stats.cdMult;
    cooldowns[key] = now + cdSpan[key];
    hero.lockUntil = now + skill.lock;
    hero.lastSkill = { cls: spell ? heroClass : 'vanguard', key, start: now, lock: skill.lock };   // the pixel hero's cast pose
    if (key === 'r' && dim.on) setDimension(dim.level - 1, 'your ultimate');   // the ultimate costs a dimension
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    if (spell) {
      // the spell leaves the hand at the end of the reach (see animateHero), not on the key press
      hero.cast = { start: now, key, aim, lock: skill.lock, kick: skill.kick || 1, fired: false, recoil: 0 };
      return true;
    }
    if (key === 'q') {
      // the blow lands at the end of the windup (see updateSlash), not on the key press
      hero.slash = { start: now, dirX, dirZ, hit: false };
      sfx.swing();
    } else if (key === 'w') {
      // Shattered Sky: three bolts in a fan
      const spread = stats.powers.has('shatteredSky') ? [-0.22, 0, 0.22] : [0];
      for (const off of spread) {
        const bx = Math.sin(angle + off);
        const bz = Math.cos(angle + off);
        const mesh = new THREE.Mesh(boltGeo, boltMat);
        mesh.position.set(p.x + bx * 0.6, 1.2, p.z + bz * 0.6);
        scene.add(mesh);
        bolts.push({ mesh, vx: bx * skill.speed * spellSpeed, vz: bz * skill.speed * spellSpeed, travelled: 0 });
      }
      flashLight(p.x + dirX * 0.6, 1.3, p.z + dirZ * 0.6, 0x9fc4ff, 3, 0.15);
      sfx.cast();
    } else if (key === 'e') {
      // in the flat 2D dimension (Dan 12/10) the roll only goes left, right, up or down
      let rx = dirX, rz = dirZ;
      if (dim.on && dim.level === 0) {
        if (Math.abs(rx) > Math.abs(rz)) { rx = Math.sign(rx); rz = 0; } else { rz = Math.sign(rz); rx = 0; }
        hero.holder.rotation.y = Math.atan2(rx, rz);
      }
      hero.dodge = { vx: rx * skill.distance / skill.lock, vz: rz * skill.distance / skill.lock, until: now + skill.lock, dur: skill.lock, burned: new Set() };
      sfx.roll();
    } else if (key === 'r') {
      ringFx(p.x, p.z, skill.radius, [1.2, 2.4, 4]);
      sfx.cast();
      sfx.land();
      for (let i = 0; i < 70; i++) {
        const a = (i / 70) * Math.PI * 2;
        const s = 7 + Math.random() * 4;
        emit({ x: p.x, y: 0.4 + Math.random() * 0.8, z: p.z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: Math.random(),
          life: 0.5, size: 0.26, color: STAR, drag: 4 });
      }
      flashLight(p.x, 1.5, p.z, 0x7fb4ff, 6, 0.35);
      cam.shake = Math.max(cam.shake, 0.1);
      let hits = 0;
      for (const e of enemies) {
        if (alive(e) && Math.hypot(e.root.position.x - p.x, e.root.position.z - p.z) < skill.radius + e.hitR) {
          if (heroHit(e, skill.damage + Math.round(Math.random() * 3))) hits++;
        }
      }
      // Ember Heart: the nova feeds on what it burns
      if (hits && stats.powers.has('emberHeart')) {
        const heal = Math.round(stats.maxHp * 0.05 * hits);
        hero.hp = Math.min(stats.maxHp, hero.hp + heal);
        damageNumber(p.x, 2.3, p.z, '+' + heal, '#8fe08a');
      }
    }
    return true;
  }

  // the slash connects: everything in a wide arc in front takes the hit, and orbs in the arc are cut out of the air
  const echoes = [];   // Twin Moon: ghost slashes waiting to land
  function slashHit(s, mult = 1) {
    const skill = SKILLS.q;
    const p = hero.holder.position;
    let hits = 0;
    if (mult === 1 && stats.powers.has('twinMoon')) echoes.push({ at: gameTime + 0.2, s });
    if (mult < 1) arcFx(p.x, p.z, Math.atan2(s.dirX, s.dirZ), [1.0, 1.5, 3.2], 0.8, skill.range);
    for (const e of enemies) {
      if (!alive(e)) continue;
      const ex = e.root.position.x - p.x;
      const ez = e.root.position.z - p.z;
      const d = Math.hypot(ex, ez);
      if (d < skill.range + e.hitR && (ex * s.dirX + ez * s.dirZ) / (d || 1) > -0.1) {
        heroHit(e, skill.damage + Math.round(Math.random() * 6), mult);
        const hx = p.x + ex / (d || 1) * Math.min(d, 1.4);
        const hz = p.z + ez / (d || 1) * Math.min(d, 1.4);
        burst(hx, 1.1, hz, 8, [1.6, 1.4, 1.0], { speed: 4, life: 0.25, size: 0.09, gravity: -8 });
        hits++;
      }
    }
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i].mesh.position;
      if (Math.hypot(o.x - p.x, o.z - p.z) < skill.range) {
        burst(o.x, o.y, o.z, 16, orbs[i].color, { speed: 3, life: 0.35, size: 0.16 });
        scene.remove(orbs[i].mesh);
        orbs.splice(i, 1);
        hits++;
      }
    }
    if (hits) {
      hitStopUntil = performance.now() + 65;
      cam.shake = Math.max(cam.shake, 0.12);
    }
  }

  // a soft ribbon that follows the blade during the strike, then fades: shows the path of the swing, not a flash
  const TRAIL_N = 14;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const trailIndex = [];
  for (let i = 0; i < TRAIL_N - 1; i++) {
    const a = i * 2;
    trailIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  trailGeo.setIndex(trailIndex);
  const trailMesh = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  trailMesh.frustumCulled = false;
  scene.add(trailMesh);
  const trail = [];   // { base, tip, at }
  const tipV = new THREE.Vector3();
  const baseV = new THREE.Vector3();
  function updateTrail(now, recording) {
    if (recording) {
      hero.blade.localToWorld(baseV.set(0, -0.3, 0));
      hero.blade.localToWorld(tipV.set(0, 0.6, 0));
      trail.push({ base: baseV.clone(), tip: tipV.clone(), at: now });
      if (trail.length > TRAIL_N) trail.shift();
    }
    while (trail.length && now - trail[0].at > 0.16) trail.shift();
    const pos = trailGeo.attributes.position;
    const col = trailGeo.attributes.color;
    for (let i = 0; i < TRAIL_N; i++) {
      const t = trail[Math.max(0, trail.length - TRAIL_N + i)] || trail[trail.length - 1];
      const fade = t ? Math.max(0, 1 - (now - t.at) / 0.16) * (i / TRAIL_N) : 0;
      const b = t ? t.base : baseV;
      const tip = t ? t.tip : baseV;
      pos.setXYZ(i * 2, b.x, b.y, b.z);
      pos.setXYZ(i * 2 + 1, tip.x, tip.y, tip.z);
      col.setXYZ(i * 2, 0, 0, 0);   // fades out toward the hilt
      col.setXYZ(i * 2 + 1, 0.55 * fade, 0.62 * fade, 0.75 * fade);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    trailMesh.visible = trail.length > 1;
  }

  // ---------- hero animation ----------
  const ease = t => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3);
  // Locomotion (Dan 12/08: loose and dynamic, "like Link in Breath of the Wild"), all procedural:
  // - the stride is driven by the distance actually travelled, so the feet never slide and cadence follows speed;
  // - springs give the body weight: it leans into a start, rocks back and settles on a stop, banks into turns;
  // - arms, head and cape trail a beat behind the body (overlapping action), so nothing moves as one stiff block;
  // - idle breathes, shifts its weight and glances around.
  const spring = (s, target, dt, freq, damp) => {   // s = { x, v }; damp below 1 overshoots a little
    const w = freq * Math.PI * 2;
    s.v += (w * w * (target - s.x) - 2 * damp * w * s.v) * dt;
    s.x += s.v * dt;
    return s.x;
  };
  const S = () => ({ x: 0, v: 0 });
  const STRIDE = 3.3;   // metres per full run cycle (two steps)
  const anim = { phase: 0, speed: 0, accel: 0, px: 0, pz: 0, yaw: 0, init: false, lean: S(), bank: S(), armL: S(), armR: S(),
    headX: S(), look: S(), lookTarget: 0, lookAt: 0, lastFoot: 0, squash: S(), wasAir: false, wasDodge: false };
  // hero look test: the code-built wanderer, or a skinned mannequin with motion capture (Hero buttons, ?hero=mocap)
  const mocapHero = createMocapHero({ holder: hero.holder, runSpeed: HERO.speed, mats: { cloth, darkCloth, leather, plate, steel, eyeMat } });
  const realHero = createMocapHero({ holder: hero.holder, runSpeed: HERO.speed, url: SOLDIER, dressable: false });
  function setHeroModel(mode) {
    const mocap = mode === 'mocap' || mode === 'mannequin' || mode === 'real';
    mocapHero.visible = mode === 'mocap' || mode === 'mannequin';
    realHero.visible = mode === 'real';
    if (mocapHero.visible) mocapHero.mode = mode === 'mocap' ? 'dressed' : 'mannequin';
    const dress = mode === 'code' ? 'knight' : mode === 'original' ? 'original' : 'hooded';   // mocap models leave the rig running, unseen
    hero.body.traverse((o) => {
      if (!o.isMesh) return;
      const tag = o.userData.outfit;
      // the original is one piece, so it hides the whole rig; the other outfits share the rig's bare limbs
      o.visible = !mocap && (dress === 'original' ? tag === 'original' : (!tag || tag === dress));
    });
    document.querySelectorAll('[data-hero]').forEach(b => b.classList.toggle('on', b.dataset.hero === mode));
  }
  document.querySelectorAll('[data-hero]').forEach(b => b.addEventListener('click', () => setHeroModel(b.dataset.hero)));
  setHeroModel(['code', 'original', 'mocap', 'mannequin', 'real'].includes(params.get('hero')) ? params.get('hero') : 'hooded');   // the hooded wanderer is the default (Dan 12/10)
  function animateHero(dt, now, moving) {
    const rig = hero.rig;
    const lerp = THREE.MathUtils.lerp;
    const k = Math.min(1, dt * 14);
    const hp = hero.holder.position;
    if (!anim.init) {
      Object.assign(anim, { px: hp.x, pz: hp.z, yaw: hero.holder.rotation.y, init: true });
    }
    const sdt = Math.min(dt, 1 / 30);   // springs stay stable through a hitch
    const travelled = Math.hypot(hp.x - anim.px, hp.z - anim.pz);
    const yawRate = dt > 0 ? Math.atan2(Math.sin(hero.holder.rotation.y - anim.yaw), Math.cos(hero.holder.rotation.y - anim.yaw)) / dt : 0;
    anim.px = hp.x;
    anim.pz = hp.z;
    anim.yaw = hero.holder.rotation.y;
    const prev = anim.speed;
    const measured = dt > 0 ? Math.min(travelled / dt, 10) : 0;
    anim.speed += ((moving ? measured : 0) - anim.speed) * Math.min(1, dt * 14);
    anim.accel += ((dt > 0 ? (anim.speed - prev) / dt : 0) - anim.accel) * Math.min(1, dt * 10);
    const w = THREE.MathUtils.clamp(anim.speed / HERO.speed, 0, 1);   // 0 = standing, 1 = full run
    anim.phase += (anim.speed / STRIDE) * Math.PI * 2 * dt;
    const ph = anim.phase;
    const t = gameTime;
    // footfalls: a puff of dust under each foot as it lands
    const foot = Math.floor((ph + Math.PI / 2) / Math.PI);
    if (foot !== anim.lastFoot) {
      anim.lastFoot = foot;
      if (w > 0.5) burst(hp.x + Math.cos(hero.holder.rotation.y) * (foot % 2 ? 0.1 : -0.1), 0.05, hp.z, 3, DUST, { speed: 0.8, life: 0.5, size: 0.18, gravity: -0.5, up: 0.2 });
      if (w > 0.3 && !anim.wasAir) sfx.step();
    }
    // legs: the thigh swings through, the knee folds hard as the leg comes forward (heel toward the seat) and is
    // nearly straight at contact; the foot points down as it pushes off. Idle: one knee softly bent, weight on the other.
    const shift = Math.sin(t * 0.45);
    rig.legs.forEach((l, i) => {
      const p = ph + (i ? Math.PI : 0);
      const sw = Math.sin(p);
      const idleKnee = 0.05 + (i ? Math.max(0, shift) : Math.max(0, -shift)) * 0.12;
      l.thigh.rotation.x = -sw * 0.62 * w - idleKnee * 0.4 * (1 - w);
      l.thigh.rotation.z = (i ? 1 : -1) * 0.03 * (1 - w);
      l.knee.rotation.x = w * (0.22 + Math.max(0, Math.sin(p + 2.2)) * 1.6) + idleKnee * (1 - w);
      l.boot.rotation.x = w * (Math.max(0, -Math.sin(p + 0.5)) * 0.55 - 0.15) - l.thigh.rotation.x * 0.2 * (1 - w);
    });
    // the body drops as each foot lands and floats between steps; idle breathes
    hero.body.position.y = w * (0.035 - 0.075 * Math.abs(Math.sin(ph))) + (1 - w) * (Math.sin(t * 1.7) * 0.006 - 0.012);
    hero.body.position.x = (1 - w) * shift * 0.018;
    rig.hips.rotation.y = Math.sin(ph) * 0.24 * w;
    rig.hips.rotation.z = Math.cos(ph) * 0.05 * w + shift * 0.03 * (1 - w);
    // lean: forward with speed, harder while accelerating, back when braking; the spring overshoots, so a stop
    // rocks back and settles instead of freezing
    const leanTo = 0.03 + 0.2 * w + THREE.MathUtils.clamp(anim.accel * 0.008, -0.14, 0.14);
    const lean = spring(anim.lean, leanTo, sdt, 2.2, 0.42);
    // bank into turns, more at speed
    const bank = spring(anim.bank, THREE.MathUtils.clamp(-yawRate * anim.speed * 0.03, -0.32, 0.32), sdt, 2.6, 0.55);
    let torsoX = lean + Math.sin(t * 1.7) * 0.015 * (1 - w);
    let torsoY = -Math.sin(ph) * 0.2 * w;   // shoulders twist against the hips
    // arms counter-swing with the legs and trail a little behind them; elbows bend more as he runs
    const swingL = spring(anim.armL, Math.sin(ph) * 0.85 * w + shift * 0.03 * (1 - w), sdt, 3.2, 0.5);
    const swingR = spring(anim.armR, -Math.sin(ph) * 0.55 * w, sdt, 3.2, 0.5);
    const rest = {
      lx: swingL, lz: -0.12 - 0.12 * w - Math.sin(t * 1.7) * 0.01 * (1 - w), le: -0.22 - 1.0 * w - Math.max(0, -Math.sin(ph)) * 0.35 * w,
      rx: -0.2 + swingR, rz: 0.12 + 0.1 * w, re: -0.55 - 0.5 * w, sx: 2.35, sz: 0,   // blade held low, angled forward
    };
    // the head stays level and keeps looking ahead (counters the lean and the bob, lags a hair); idle, it glances around
    if (w < 0.1 && now > anim.lookAt) {
      anim.lookAt = now + 1.5 + Math.random() * 2.5;
      anim.lookTarget = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.1;
    }
    const look = spring(anim.look, w < 0.1 ? anim.lookTarget : 0, sdt, 1.4, 0.8);
    const headX = spring(anim.headX, -lean * 0.7 + Math.abs(Math.sin(ph)) * 0.06 * w, sdt, 3, 0.6);
    let pose = rest;
    const s = hero.slash;
    if (s) {
      // windup: twist away and raise the blade high on the right; strike: whip it across the body;
      // follow-through: the blade ends low on the left, then he settles back to guard
      const t = now - s.start;
      const W1 = SKILLS.q.windup;
      const W2 = W1 + 0.11;
      const windup = { lx: -0.5, lz: -0.4, le: -0.6, rx: -1.9, rz: 1.25, re: -1.4, sx: 1.2, sz: 0.4, ty: 0.85, tx: -0.08 };
      const strike = { lx: 0.4, lz: -0.3, le: -0.3, rx: -1.25, rz: -0.75, re: -0.1, sx: 1.6, sz: -0.2, ty: -0.95, tx: 0.28 };
      const mix = (a, b, f) => Object.fromEntries(Object.keys(a).map(key => [key, lerp(a[key], b[key], f)]));
      const restT = { ...rest, ty: torsoY, tx: torsoX };
      if (t < W1) pose = mix(restT, windup, ease(t / W1));
      else if (t < W2) pose = mix(windup, strike, ease((t - W1) / (W2 - W1)));
      else pose = mix(strike, restT, ease((t - W2) / (SKILLS.q.lock - W2 + 0.12)));
      torsoY = pose.ty;
      torsoX = pose.tx;
      if (!s.hit && t >= W1) {
        s.hit = true;
        slashHit(s);
      }
      // a half step into the blow
      if (t >= W1 && t < W2) {
        const hp = hero.holder.position;
        hp.x += s.dirX * 3.5 * dt;
        hp.z += s.dirZ * 3.5 * dt;
      }
      updateTrail(now, t >= W1 - 0.03 && t < W2 + 0.04);
      if (t > SKILLS.q.lock + 0.12) hero.slash = null;
    } else {
      updateTrail(now, false);
    }
    const c = hero.cast;
    if (c && !s) {
      // spellcasting: the left hand reaches toward the target, the spell leaves it, and the body rocks back
      // from the release (recoil); then the arm settles back to rest
      const t = now - c.start;
      const REACH = 0.12;
      if (!c.fired && t >= REACH) {
        c.fired = true;
        c.recoil = 1;
        spells.cast(heroClass, c.key, c.aim);
        sfx.cast();
      }
      c.recoil = Math.max(0, c.recoil - dt * 3.5);
      const kick = c.recoil * c.kick;
      const f = ease(t / REACH) * (1 - ease((t - c.lock - 0.05) / 0.25));
      const castPose = { lx: -1.5 - kick * 0.4, lz: -0.1, le: -0.1 - kick * 0.35, rx: -0.45, rz: 0.35, re: -0.9, sx: rest.sx, sz: 0 };
      pose = Object.fromEntries(Object.keys(rest).map(key => [key, lerp(rest[key], castPose[key], f)]));
      torsoY = lerp(torsoY, -0.45, f);   // the left shoulder leads
      torsoX = lerp(torsoX, -0.18 * kick, f);
      if (kick > 0.05) {
        const hp = hero.holder.position;
        hp.x -= Math.sin(hero.holder.rotation.y) * kick * 1.4 * dt;
        hp.z -= Math.cos(hero.holder.rotation.y) * kick * 1.4 * dt;
      }
      if (t > c.lock + 0.35) hero.cast = null;
    }
    // guard (B): both forearms come up across the face, blade held crosswise (placeholder until a captured block)
    if (stance.guard > 0.01 && !s) {
      const guardPose = { lx: -1.6, lz: 0.35, le: -1.9, rx: -1.5, rz: -0.35, re: -1.9, sx: 1.6, sz: 1.4 };
      pose = Object.fromEntries(Object.keys(pose).map(key => [key, lerp(pose[key], guardPose[key] ?? pose[key], stance.guard)]));
    }
    // perfect parry: the guard snaps out into a wide deflecting sweep, then eases back
    const pt = now - stance.parryAt;
    if (pt < 0.45 && !s) {
      const deflect = { lx: -0.5, lz: -1.0, le: -0.4, rx: -1.1, rz: 1.25, re: -0.3, sx: 0.9, sz: -0.8 };
      const f = pt < 0.06 ? pt / 0.06 : 1 - (pt - 0.06) / 0.39;
      pose = Object.fromEntries(Object.keys(pose).map(key => [key, lerp(pose[key], deflect[key] ?? pose[key], f)]));
      torsoY = lerp(torsoY, 0.6, f);
    }
    const kk = s || c ? 1 : k;   // the swing and the cast are keyed exactly; idle poses blend
    const [la, ra] = rig.arms;
    la.shoulder.rotation.x = lerp(la.shoulder.rotation.x, pose.lx, kk);
    la.shoulder.rotation.z = lerp(la.shoulder.rotation.z, pose.lz, kk);
    la.elbow.rotation.x = lerp(la.elbow.rotation.x, pose.le, kk);
    ra.shoulder.rotation.x = lerp(ra.shoulder.rotation.x, pose.rx, kk);
    ra.shoulder.rotation.z = lerp(ra.shoulder.rotation.z, pose.rz, kk);
    ra.elbow.rotation.x = lerp(ra.elbow.rotation.x, pose.re, kk);
    hero.sword.rotation.x = lerp(hero.sword.rotation.x, pose.sx, kk);
    hero.sword.rotation.z = lerp(hero.sword.rotation.z, pose.sz, kk);
    rig.torso.rotation.y = lerp(rig.torso.rotation.y, torsoY, kk);
    rig.torso.rotation.x = lerp(rig.torso.rotation.x, torsoX, kk);
    if (s || c) rig.hips.rotation.y = rig.torso.rotation.y * 0.35;   // attacks twist from the hips
    rig.head.rotation.y = -rig.torso.rotation.y * 0.5 + look;   // eyes stay on the target while the body twists
    rig.head.rotation.x = headX;
    hero.tabard.rotation.x = -0.3 * w - anim.lean.v * 0.08;   // flaps back, and swings on a stop
    // dodge: tuck low; death: fall; otherwise bank into turns
    const dodging = hero.dodge && hero.dodge.until > now;
    hero.body.rotation.x = Math.atan2(Math.sin(hero.body.rotation.x), Math.cos(hero.body.rotation.x));   // after a roll, don't unwind the full turn
    hero.body.rotation.x = lerp(hero.body.rotation.x, hero.dead ? -1.4 : (dodging ? 0.45 : 0.5 * stance.crouch), Math.min(1, dt * 10));
    hero.body.rotation.z = hero.dead ? 0 : bank + 0.4 * stance.weave;
    // duck (V): drop low, knees bent, body pitched forward under the blow and weaving to one side and back;
    // a jump tucks the legs (height above the ground under him, so hills don't read as a jump)
    const air = Math.max(0, hero.holder.position.y - groundHeight(hero.holder.position));
    hero.body.position.y -= 0.42 * stance.crouch;
    hero.body.position.x += 0.25 * stance.weave;
    hero.body.position.z = 0;
    rig.legs.forEach((l) => {
      l.thigh.rotation.x -= 1.0 * stance.crouch + air * 0.9;
      l.knee.rotation.x += 1.6 * stance.crouch + air * 1.6;
    });
    // ---- snappy extras (Dan 12/10: "all the animations and actions and crisp snappy game-feel") ----
    // the dash is a forward roll: tucked tight, turning once around his hips, which stay at a steady height
    if (dodging) {
      const u = 1 - (hero.dodge.until - now) / hero.dodge.dur;
      const a = ease(Math.min(1, u * 1.1)) * Math.PI * 2;
      const r = 0.5;   // hips above the feet once tucked
      hero.body.rotation.x = a;
      hero.body.position.y = 0.45 - r * Math.cos(a);
      hero.body.position.z = -r * Math.sin(a);
      rig.legs.forEach((l) => { l.thigh.rotation.x = -1.7; l.knee.rotation.x = 2.3; });
      rig.arms.forEach((ar) => { ar.shoulder.rotation.x = -1.2; ar.elbow.rotation.x = -1.4; });
    }
    // picking something up: both arms high, the item held overhead in a glow, for a beat
    const pk = hero.pickup && now - hero.pickup.at < PICKUP_TIME ? (now - hero.pickup.at) / PICKUP_TIME : -1;
    if (pk >= 0 && !hero.dead && !dodging) {
      const f = Math.min(1, pk / 0.12) * Math.min(1, (1 - pk) / 0.2);
      rig.arms.forEach((ar, i) => {
        ar.shoulder.rotation.x = lerp(ar.shoulder.rotation.x, -2.75, f);
        ar.shoulder.rotation.z = lerp(ar.shoulder.rotation.z, (i ? -1 : 1) * 0.25, f);
        ar.elbow.rotation.x = lerp(ar.elbow.rotation.x, -0.25, f);
      });
      hero.sword.visible = f < 0.5;
      rig.head.rotation.x = lerp(rig.head.rotation.x, -0.35, f);   // looks up at it
      liftedItem.visible = true;
      liftedItem.position.set(0, 2.28 + Math.sin(pk * Math.PI) * 0.06, 0.05);
      liftedItem.rotation.y += dt * 4;
      liftedItem.scale.setScalar(0.17 * Math.min(1, pk / 0.15));
    } else {
      liftedItem.visible = false;
      hero.sword.visible = true;
    }
    // hit: he flinches back from the blow, head snapping, and springs back
    const ht = now - (hero.hurtAt ?? -9);
    if (ht < 0.3 && !hero.dead) {
      const f = Math.sin(Math.min(1, ht / 0.3) * Math.PI) * (1 - ht / 0.3);
      rig.torso.rotation.x -= 0.55 * f;
      rig.head.rotation.x -= 0.4 * f;
      rig.arms.forEach((ar) => { ar.shoulder.rotation.z += (ar === rig.arms[0] ? 1 : -1) * 0.5 * f; });
    }
    // squash and stretch on a spring: stretch at takeoff and into a roll, squash on landing and when hit
    const inAir = stance.jump !== null;
    if (inAir && !anim.wasAir) { anim.squash.v -= 7; sfx.jump(); }
    if (!inAir && anim.wasAir) { anim.squash.v += 9; sfx.land(); }
    if (stance.crouch > 0.05 && !anim.wasCrouch) (stance.weave ? sfx.weave : sfx.duck)();
    anim.wasCrouch = stance.crouch > 0.05;
    if (stance.parryAt !== anim.lastParry) { if (anim.lastParry !== undefined) sfx.parry(); anim.lastParry = stance.parryAt; }
    anim.wasAir = inAir;
    if (dodging && !anim.wasDodge) anim.squash.v -= 6;
    anim.wasDodge = dodging;
    const sq = spring(anim.squash, 0, sdt, 3.2, 0.35);
    hero.body.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    anim.crouch = stance.crouch;
    anim.weave = stance.weave;
    anim.guard = stance.guard;
    anim.air = air;
    updateCape(dt, dodging ? 3 : w * 1.6 + Math.abs(bank) * 2);
    mocapHero.update(dt, anim);
    realHero.update(dt, anim);
  }

  // ---------- movement helpers ----------
  function pushOut(pos, radius) {
    for (const o of obstacles) {
      const dx = pos.x - o.x;
      const dz = pos.z - o.z;
      if (Math.abs(dx) > o.r + radius || Math.abs(dz) > o.r + radius) continue;
      const d = Math.hypot(dx, dz);
      const min = o.r + radius;
      if (d < min && d > 0.0001) {
        pos.x = o.x + (dx / d) * min;
        pos.z = o.z + (dz / d) * min;
      }
    }
    const b = inHub(pos) ? hub.bounds : BOUNDS;   // each map keeps you inside its own edges
    pos.x = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
  }
  // a click inside a rock, wall or past the map edge walks to the nearest spot the hero can actually stand on
  function walkable(p) {
    pushOut(p, 0.4);
    return p;
  }
  function turnTowards(obj, angle, dt, rate = 14) {
    let diff = angle - obj.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    obj.rotation.y += diff * Math.min(1, rate * dt);
  }
  const angleDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  // ---------- enemy behavior ----------
  function updateWisp(e, dt, now, hp, d, dx, dz) {
    const g = e.root.position;
    const T = ENEMY.wisp;
    if (e.state === 'idle') {
      g.x = e.home.x + Math.sin(gameTime * 0.5 + e.seed) * 2;
      g.z = e.home.z + Math.cos(gameTime * 0.37 + e.seed) * 2;
    } else if (e.state === 'aggro') {
      // circle the hero at range, then fire a slow orb you can dodge or slash
      const angle = Math.atan2(g.z - hp.z, g.x - hp.x) + dt * 0.6;
      const want = new THREE.Vector3(hp.x + Math.cos(angle) * T.orbitRange, 1.4, hp.z + Math.sin(angle) * T.orbitRange);
      g.lerp(want, Math.min(1, dt * 1.6));
      if (now > e.nextShot && !hero.dead) {
        e.nextShot = now + T.shotEvery + Math.random();
        fireOrb(g, dx / d, dz / d, T.orbSpeed, T.orbDamage);
      }
    }
    pushOut(g, 0.2);
    g.y = 1.4 + terrainAt(g.x, g.z) + Math.sin(gameTime * 2.3 + e.seed) * 0.25;
    e.halo.material.opacity = e.pulse > 0 ? 1 : 0.75 + Math.sin(gameTime * 6 + e.seed) * 0.2;
    if (Math.random() < 0.6) {
      emit({ x: g.x, y: g.y, z: g.z, vx: (Math.random() - 0.5) * 0.5, vy: -0.2, vz: (Math.random() - 0.5) * 0.5,
        life: 0.9, size: 0.14, grow: -0.1, color: WISP_COL, drag: 1 });
    }
  }
  function updateHollow(e, dt, now, hp, d, dx, dz) {
    const g = e.root.position;
    const T = ENEMY.hollow;
    let walking = false;
    if (e.state === 'aggro') {
      const facing = Math.atan2(dx, dz);
      if (e.attack) {
        // winding up: turns slowly, so dashing around it works
        turnTowards(e.root, facing, dt, 3);
        const t = (now - e.attack.start) / (e.attack.windup || T.windup);
        e.attack.tele.group.position.set(g.x, 0.1 + terrainAt(g.x, g.z), g.z);
        e.attack.tele.aim(e.root.rotation.y);
        e.attack.tele.set(t);
        // the arm shows the height: raised overhead (high), drawn back at the shoulder (mid), swung low (low)
        const armTo = { high: -2.6, mid: -1.5, low: 0.9 }[e.attack.height] ?? -2.6;
        e.arms[1].rotation.x = THREE.MathUtils.lerp(-0.15, armTo, Math.min(1, t * 1.3));
        if (t >= 1) {
          const { move, heavy, height, parry } = e.attack;
          const reach = T.reach + (move.reach || 0) - 0.4;   // the blow reaches a little past the warning's edge (+0.5)
          e.attack.tele.remove();
          e.attack = null;
          e.nextAttack = now + T.attackEvery * (move.recover || 1);
          e.arms[1].rotation.x = height === 'low' ? -0.6 : 0.6;
          arcFx(g.x, g.z, e.root.rotation.y, HEIGHT[height].color, 0.4, reach + 0.4, { low: 0.3, mid: 0.9, high: 1.5 }[height]);
          if (d < reach + 0.5 && angleDiff(facing, e.root.rotation.y) < move.arc + 0.05) {
            damageHero(T.damage * (move.damage || 1), { height, parry, src: e });
          }
          if (heavy) cam.shake = Math.max(cam.shake, 0.25);
        }
      } else {
        turnTowards(e.root, facing, dt, 8);
        if (d > T.reach * 0.8) {
          const step = Math.min(d - T.reach * 0.8, T.speed * dt);
          g.x += dx / d * step;
          g.z += dz / d * step;
          walking = true;
        }
        if (d < T.reach && now >= e.nextAttack && !hero.dead) {
          // the next move in its pattern (data/enemies.js ATTACKS); with slime mobs on, the high is the slime's heavy slam
          const pattern = ATTACKS[e.type];
          const base = pattern[(e.swings = (e.swings ?? -1) + 1) % pattern.length];
          const move = slimeMobs.on && base.slimeHeavy ? { ...base, ...base.slimeHeavy, heavy: true } : base;
          e.attack = { start: now, move, heavy: !!move.heavy, height: move.height, windup: move.windup,
            parry: !!move.parry && Math.random() < PARRY.chance,
            tele: telegraph('sector', g.x, g.z, e.root.rotation.y, T.reach + (move.reach || 0), move.arc, move.height) };
          showCue(e, e.attack);
        }
      }
    } else if (e.state === 'idle') {
      e.root.rotation.y += Math.sin(gameTime * 0.3 + e.seed) * dt * 0.3;   // shifts its weight, looking around
    }
    // don't stand inside each other
    for (const o of enemies) {
      if (o === e || o.type !== 'hollow' || !alive(o)) continue;
      const ox = g.x - o.root.position.x;
      const oz = g.z - o.root.position.z;
      const od = Math.hypot(ox, oz);
      if (od < 0.9 && od > 0.001) {
        g.x += ox / od * (0.9 - od) * 0.5;
        g.z += oz / od * (0.9 - od) * 0.5;
      }
    }
    pushOut(g, 0.45);
    // shambling animation (the slime has captured motion instead)
    if (slimeMobs.on) { e.body.position.y = 0; e.body.rotation.z = 0; e.body.scale.setScalar(1 + e.pulse * 0.05); return; }
    const stride = walking ? gameTime * 7 + e.seed : 0;
    e.body.position.y = walking ? Math.abs(Math.sin(stride)) * 0.05 : 0;
    e.body.rotation.z = walking ? Math.sin(stride) * 0.07 : Math.sin(gameTime * 0.8 + e.seed) * 0.03;
    if (!e.attack) {
      e.arms[1].rotation.x = THREE.MathUtils.lerp(e.arms[1].rotation.x, walking ? Math.sin(stride) * 0.4 - 0.15 : -0.15, Math.min(1, dt * 6));
      e.arms[0].rotation.x = walking ? -Math.sin(stride) * 0.4 - 0.15 : -0.15 + Math.sin(gameTime + e.seed) * 0.05;
    }
    e.body.scale.setScalar(1 + e.pulse * 0.08);
  }
  function updateEnemies(dt, now, hp) {
    slimeMobs.tick(dt, now);
    for (const e of enemies) {
      if (e.type === 'hollow') slimeMobs.update(e, dt, now);
      if (e.type === 'boss') {
        updateBoss(dt, now, hp);
        continue;
      }
      e.pulse = Math.max(0, e.pulse - dt * 6);
      if (e.state === 'dormant') continue;
      const g = e.root.position;
      if (e.state === 'dead') {
        // respawn only once the hero is far away, never in front of him
        if (now > e.deadUntil && Math.hypot(hp.x - e.home.x, hp.z - e.home.z) > 20) {
          e.state = 'idle';
          setChampion(e, Math.random() < REWARD.champion.chance);
          g.copy(e.home);
          e.root.visible = true;
          burst(g.x, 1, g.z, 25, e.type === 'wisp' ? WISP_COL : ASH, { speed: 2, life: 0.8, size: 0.2, gravity: 0.5 });
        }
        continue;
      }
      // spell hits shove the body back (sliding to a stop) and make it reel; a stun holds it in place
      if (e.kb) {
        g.x += e.kb.x * dt;
        g.z += e.kb.z * dt;
        const f = Math.exp(-dt * 7);
        e.kb.x *= f;
        e.kb.z *= f;
        if (Math.abs(e.kb.x) + Math.abs(e.kb.z) < 0.05) e.kb = null;
        pushOut(g, 0.45);
      }
      if (e.type === 'hollow') g.y = terrainAt(g.x, g.z);   // walking up and down the hills
      e.stagger = Math.max(0, (e.stagger || 0) - dt * 2.2);
      if (e.body) e.body.rotation.x = (e.type === 'hollow' && !slimeMobs.on ? 0.22 : 0) - e.stagger * 0.55;
      if (e.stunUntil > now) {
        if (e.body) e.body.rotation.z = (Math.random() - 0.5) * 0.12 * (e.stunShake || 0);   // convulsing
        continue;
      }
      if (e.stunUntil) {
        e.stunUntil = 0;
        if (e.body) e.body.rotation.z = 0;
      }
      const dx = hp.x - g.x;
      const dz = hp.z - g.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const T = ENEMY[e.type];
      if (e.state === 'idle' && !hero.dead && d < T.aggro) aggro(e);
      if (e.state === 'aggro') {
        lastCombat = now;
        // pulled too far from home, or the hero fell: give up, walk home and heal
        if (hero.dead || (e.pack !== 'boss' && Math.hypot(g.x - e.home.x, g.z - e.home.z) > T.leash)) evade(e);
      }
      if (e.state === 'evade') {
        const hx = e.home.x - g.x;
        const hz = e.home.z - g.z;
        const hd = Math.hypot(hx, hz);
        const step = Math.min(hd, 7 * dt);
        g.x += hx / (hd || 1) * step;
        g.z += hz / (hd || 1) * step;
        e.root.rotation.y = Math.atan2(hx, hz);
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * dt);
        if (hd < 0.3) {
          e.state = 'idle';
          e.hp = e.maxHp;
        }
      }
      if (e.type === 'wisp') updateWisp(e, dt, now, hp, d, dx, dz);
      else updateHollow(e, dt, now, hp, d, dx, dz);
    }
  }

  // ---------- the boss ----------
  // rArm / lArm: 0 = hanging, negative = raised forward (about -3 = overhead); jaw: 1 = wide open
  const pose = { rArm: 0, lArm: 0, armsOut: 0, crouch: 0, lean: 0, kneel: 1, jaw: 0 };
  // Dan's own ink drawing of the Warden, shown in place of the 3D body (Warden: Ink button, or ?warden=ink).
  // The hidden 3D rig keeps posing underneath, so hits, effects and the fight work the same either way.
  const inkWarden = createInkWarden({ scene, boss, camera,
    radialTexture: new THREE.CanvasTexture(radialCanvas(64, [[0, 'rgba(0,0,0,0.75)'], [1, 'rgba(0,0,0,0)']])) });
  // the 3D Warden in Dan's graphic ink style: hard black shadow, light only on the forms facing it, thin contours
  const OUTLINE = outlineMaterial();
  const inkSkin = inkMaterial({ light: 0xb2aa9c, cut: 0.9, mid: 1 });   // light tone kept under the bloom threshold
  const graphicWarden = inkify(boss.body, new Map([
    [bossSkin, inkSkin],
    [bossBone, inkMaterial({ light: 0xc2b9a3, shadow: 0x2a2520, cut: 0.2 })],
    [obsidian, inkMaterial({ light: 0x2a2830, cut: 0.6 })],
    [ragMat, inkMaterial({ light: 0x5a4c40, cut: 0.6 })],
    [ironMat, inkMaterial({ light: 0x7a7880, cut: 0.6 })],
  ]), OUTLINE);
  // Dan's smoke wraith (AI model from his drawing), hovering on live smoke (Warden: Smoke wraith, or ?warden=smoke)
  const smokeBoss = createSmokeBoss({ scene, boss, camera });
  function setWarden(mode) {
    inkWarden.visible = mode === 'ink';
    smokeBoss.visible = mode === 'smoke';
    boss.body.visible = mode !== 'ink' && mode !== 'smoke';
    graphicWarden.set(mode === 'graphic');
    document.querySelectorAll('[data-warden]').forEach(b => b.classList.toggle('on', b.dataset.warden === mode));
  }
  document.querySelectorAll('[data-warden]').forEach(b => b.addEventListener('click', () => setWarden(b.dataset.warden)));
  setWarden(['ink', 'graphic', '3d'].includes(params.get('warden')) ? params.get('warden') : 'smoke');   // the smoke wraith is the default (Dan 12/10); old ones by URL only
  // turn the pose numbers into joint angles. The legs are solved so the feet stay planted: the hips sit
  // exactly as high as the bent legs reach.
  const THIGH = 1.0;
  const SHIN = 0.95;
  const SPLAY = 0.28;
  function poseBoss(now, walking) {
    const r = boss.rig;
    const stride = now * 4.2;
    const lean = 0.5 + 0.35 * pose.kneel + 0.3 * pose.crouch + pose.lean;
    let hipY = 0;
    for (const l of r.legs) {
      const s = walking ? Math.sin(stride) * l.side : 0;
      const a = 0.35 + 0.55 * pose.crouch + 0.85 * pose.kneel - s * 0.4;           // thigh swings forward
      const b = 0.6 + 1.05 * pose.crouch + 1.5 * pose.kneel + Math.max(0, s) * 0.6; // knee folds
      l.thigh.rotation.set(-a, 0, l.side * SPLAY);
      l.knee.rotation.x = b;
      l.foot.rotation.x = a - b;   // sole stays flat on the ground
      hipY += (THIGH * Math.cos(a) + SHIN * Math.cos(b - a)) * Math.cos(SPLAY) + 0.18;
    }
    r.hips.position.y = hipY / 2 + (walking ? Math.abs(Math.cos(stride)) * 0.06 : 0);
    r.hips.rotation.y = walking ? Math.sin(stride) * 0.08 : 0;
    r.torso.rotation.set(lean, walking ? -Math.sin(stride) * 0.1 : 0, walking ? Math.sin(stride) * 0.04 : 0);
    r.torso.scale.setScalar(1 + Math.sin(now * 1.4) * 0.012 + boss.pulse * 0.025);   // heavy breathing
    // arms hang straight down from the leaning torso, then add the pose
    for (const arm of r.arms) {
      const raise = arm.side > 0 ? pose.rArm : pose.lArm;
      const swing = walking ? Math.sin(stride) * 0.3 * -arm.side : 0;
      arm.shoulder.rotation.set(-lean + raise + swing, 0, arm.side * (0.18 + pose.armsOut * 1.0));
      arm.elbow.rotation.x = -0.3 - 0.5 * THREE.MathUtils.clamp(-raise / 3, 0, 1) - pose.kneel * 0.3;
    }
    // the head keeps looking ahead (or up when it roars), the jaw drops
    r.head.rotation.x = -lean * 0.75 - pose.jaw * 0.35;
    r.jaw.rotation.x = pose.jaw * 0.55;
    r.mouth.scale.y = 0.15 + pose.jaw * 0.8;
    r.cloths[0].rotation.x = walking ? -Math.abs(Math.sin(stride)) * 0.35 : -0.05;
    r.cloths[1].rotation.x = walking ? Math.abs(Math.sin(stride)) * 0.25 : 0.05;
  }
  const BOSS_INTRO = 3.6;
  function wakeBoss() {
    if (boss.state === 'idle') {
      // already awake once: straight back into the fight
      boss.state = 'fight';
      boss.nextAttack = gameTime + 0.8;
      bossBar.style.display = 'block';
      return;
    }
    boss.state = 'wake';
    boss.stateAt = gameTime;
    boss.roared = false;
    // cutscene: the camera drops behind the hero to a low angle looking up at the Warden
    const hp = hero.holder.position;
    const g = boss.root.position;
    // (from a little to the side, so the hero stands small in one corner of the frame and the Warden fills it)
    // the smoke wraith hunches forward and is offset from the Warden's root, so frame its chest and head instead
    const bossFocus = () => (smokeBoss.visible && smokeBoss.loaded && smokeBoss.focusPoint(tmpFocus)) || tmpFocus.set(g.x, 2.6, g.z);
    playCinematic(bossFocus, Math.atan2(hp.x - g.x, hp.z - g.z) + 0.55, -4, 11, BOSS_INTRO);
  }
  const tmpFocus = new THREE.Vector3();
  const barsEl = document.getElementById('bars');
  function letterbox(on) {
    barsEl.classList.toggle('on', on);
  }
  function playCinematic(focus, yaw, pitch, dist, seconds) {
    cine = { focus, yaw, pitch, dist, start: gameTime, seconds };
    letterbox(true);
  }
  function resetBoss() {
    boss.state = 'reset';
    if (boss.attack && boss.attack.tele) boss.attack.tele.remove();
    boss.attack = null;
    bossBar.style.display = 'none';
    for (const w of bossAdds) {
      w.state = 'dormant';
      w.root.visible = false;
    }
  }
  // picks the boss's next move from data/enemies.js BOSS_ATTACKS
  function startBossAttack(now, d) {
    const A = BOSS_ATTACKS;
    const fast = boss.phase === 2 ? BOSS.phase2.windup : 1;
    const g = boss.root.position;
    const hp = hero.holder.position;
    if (boss.phase === 1 && boss.hp < boss.maxHp * BOSS.phase2.below) {
      boss.attack = { kind: 'roar', start: now, windup: A.roar.windup, done: false };
      return;
    }
    const fits = (w) => !w || ((w.maxDist === undefined || d < w.maxDist) && (w.minDist === undefined || d > w.minDist)
      && (w.phase === undefined || boss.phase === w.phase) && Math.random() < (w.chance ?? 1));
    const kind = A.order.find(k => fits(A[k].when)) || A.fallback;
    const m = A[kind];
    if (kind === 'cleave') {
      boss.attack = { kind, start: now, windup: m.windup * fast, height: m.height,
        tele: telegraph('sector', g.x, g.z, boss.root.rotation.y, m.range, m.arc, m.height) };
      showCue(boss, boss.attack);
    } else if (kind === 'volley') {
      boss.attack = { kind, start: now, windup: m.windup };
    } else {
      // leap onto where the hero is standing now
      const tx = THREE.MathUtils.clamp(hp.x, ARENA.x - m.leapClamp, ARENA.x + m.leapClamp);
      const tz = THREE.MathUtils.clamp(hp.z, ARENA.z - m.leapClamp, ARENA.z + m.leapClamp);
      boss.attack = { kind, start: now, windup: m.windup * fast, from: g.clone(), to: new THREE.Vector3(tx, 0, tz),
        tele: telegraph('circle', tx, tz, 0, m.radius) };
    }
  }
  function bossStrike(a, hp) {
    const g = boss.root.position;
    const d = Math.hypot(hp.x - g.x, hp.z - g.z);
    if (a.kind === 'cleave') {
      arcFx(g.x, g.z, boss.root.rotation.y, [3.2, 0.7, 0.35], 1.0, 6.2, 0.5);
      for (let i = 0; i < 40; i++) {
        const a2 = boss.root.rotation.y + (Math.random() - 0.5) * 1.9;
        const r = 1.5 + Math.random() * 4.5;
        emit({ x: g.x + Math.sin(a2) * r, y: 0.2, z: g.z + Math.cos(a2) * r, vy: 1 + Math.random() * 2, vx: (Math.random() - 0.5), vz: (Math.random() - 0.5),
          life: 0.7, size: 0.35, color: DUST, gravity: -3, drag: 2 });
      }
      cam.shake = Math.max(cam.shake, 0.35);
      // the cleave is a low sweep: jump it
      const m = BOSS_ATTACKS.cleave;
      if (d < m.hitRange && angleDiff(Math.atan2(hp.x - g.x, hp.z - g.z), boss.root.rotation.y) < m.hitArc
        && damageHero(m.damage, { height: m.height, src: boss })) {
        hitStopUntil = performance.now() + 70;
      }
    } else if (a.kind === 'slam') {
      ringFx(g.x, g.z, 4.6, [3.0, 0.6, 0.3], 0.6);
      burst(g.x, 0.3, g.z, 70, DUST, { speed: 7, life: 0.9, size: 0.45, gravity: -4, up: 0.6 });
      burst(g.x, 0.5, g.z, 25, BLOOD_HEX, { speed: 5, life: 0.5, size: 0.25 });
      flashLight(g.x, 1, g.z, 0xff5a30, 8, 0.4);
      cam.shake = Math.max(cam.shake, 0.6);
      const m = BOSS_ATTACKS.slam;
      if (Math.hypot(hp.x - a.to.x, hp.z - a.to.z) < m.hitRadius && damageHero(m.damage, { src: boss })) hitStopUntil = performance.now() + 80;
    } else if (a.kind === 'volley') {
      const base = Math.atan2(hp.x - g.x, hp.z - g.z);
      const from = new THREE.Vector3(g.x + Math.sin(base) * 1.4, 1.4, g.z + Math.cos(base) * 1.4);
      const m = BOSS_ATTACKS.volley;
      for (let i = 0; i < m.count; i++) {
        const a2 = base + (i / (m.count - 1) - 0.5) * m.spread;
        fireOrb(from, Math.sin(a2), Math.cos(a2), m.speed, m.damage, 'blood');
      }
      flashLight(from.x, 1.5, from.z, 0xff4a30, 5, 0.3);
    } else if (a.kind === 'roar') {
      boss.phase = 2;
      ringFx(g.x, g.z, 13, [3.0, 0.4, 0.25], 1.0);
      cam.shake = Math.max(cam.shake, 0.7);
      showTitle('', 'The Warden draws on the stolen starlight', 2.5);
      for (const w of bossAdds) {
        w.state = 'aggro';
        w.hp = w.maxHp;
        w.root.visible = true;
        w.root.position.copy(w.home);
        burst(w.home.x, 1.4, w.home.z, 30, WISP_COL, { speed: 3, life: 0.8, size: 0.22 });
      }
    }
  }
  function updateBoss(dt, now, hp) {
    const g = boss.root.position;
    const dx = hp.x - g.x;
    const dz = hp.z - g.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const heroInArena = Math.hypot(hp.x - ARENA.x, hp.z - ARENA.z) < ARENA.r + 1;
    boss.pulse = Math.max(0, boss.pulse - dt * 6);
    let walking = false;
    let target = { rArm: -0.35, lArm: -0.25, armsOut: 0, crouch: 0, lean: 0, kneel: 0, jaw: 0 };

    if (boss.state === 'sleep') {
      // crouched like a gargoyle over the star, knuckles on the stone
      target = { rArm: 0.1, lArm: 0.1, armsOut: 0.1, crouch: 0, lean: 0, kneel: 1 };
      if (!hero.dead && quest.stage >= 3 && d < BOSS.wake) wakeBoss();
    } else if (boss.state === 'wake') {
      // the intro cutscene: it rises slowly, straightens, throws its arms wide and roars
      const t = (now - boss.stateAt) / BOSS_INTRO;
      const roaring = t > 0.5 && t < 0.92;
      target = { rArm: roaring ? -1.2 : -0.35, lArm: roaring ? -1.2 : -0.25, armsOut: roaring ? 1 : 0, crouch: 0,
        lean: roaring ? -0.45 : 0, kneel: Math.max(0, 1 - t * 2.2), jaw: roaring ? 1 : 0 };
      turnTowards(boss.root, Math.atan2(dx, dz), dt, 2);
      hero.target = null;
      hero.lockUntil = now + 0.1;   // the player watches; control returns when it is over
      if (roaring && !boss.roared) {
        boss.roared = true;
        cam.shake = Math.max(cam.shake, 0.7);
        burst(g.x, 3.4, g.z, 50, BLOOD_HEX, { speed: 5, life: 0.9, size: 0.3, gravity: 0 });
        flashLight(g.x, 3, g.z, 0xff4020, 6, 0.8);
        showTitle('THE HOLLOW WARDEN', 'Keeper of the Fallen Star');
      }
      if (roaring && Math.random() < 0.6) {
        // breath and sparks pour out of its mouth
        const f = boss.rig.head.localToWorld(new THREE.Vector3(0, -0.1, 0.5));
        emit({ x: f.x, y: f.y, z: f.z, vx: Math.sin(boss.root.rotation.y) * 4 + (Math.random() - 0.5), vy: Math.random(),
          vz: Math.cos(boss.root.rotation.y) * 4 + (Math.random() - 0.5), life: 0.6, size: 0.25, color: EMBER, drag: 2 });
      }
      if (t >= 1) {
        boss.state = 'fight';
        boss.nextAttack = now + 0.6;
        bossBar.style.display = 'block';
        letterbox(false);
      }
    } else if (boss.state === 'fight') {
      lastCombat = now;
      if (hero.dead || !heroInArena) {
        resetBoss();
      } else if (boss.attack) {
        const a = boss.attack;
        const t = (now - a.start) / a.windup;
        if (a.kind === 'cleave') {
          if (t < 0.6) turnTowards(boss.root, Math.atan2(dx, dz), dt, 2.2);   // tracks you, then commits
          a.tele.group.position.set(g.x, 0.1, g.z);
          a.tele.aim(boss.root.rotation.y);
          a.tele.set(t);
          // the right fist climbs high over its head, the body twists back, then it hammers down
          target.rArm = THREE.MathUtils.lerp(-0.35, -3.0, Math.min(1, t * 1.4));
          target.lean = -0.2 * t;
          target.jaw = t * 0.5;
        } else if (a.kind === 'slam') {
          a.tele.set(t);
          target.rArm = -2.6;
          target.lArm = -2.6;
          if (t < 0.6) {
            target.crouch = t / 0.6;
            turnTowards(boss.root, Math.atan2(a.to.x - g.x, a.to.z - g.z), dt, 4);
          } else {
            const k = (t - 0.6) / 0.4;
            g.x = THREE.MathUtils.lerp(a.from.x, a.to.x, k);
            g.z = THREE.MathUtils.lerp(a.from.z, a.to.z, k);
            g.y = Math.sin(Math.PI * Math.min(1, k)) * 3;
          }
        } else if (a.kind === 'volley') {
          turnTowards(boss.root, Math.atan2(dx, dz), dt, 4);
          target.lArm = -1.6;
          emit({ x: g.x + Math.sin(boss.root.rotation.y) * 1.4, y: 1.6, z: g.z + Math.cos(boss.root.rotation.y) * 1.4,
            vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, life: 0.3, size: 0.25, color: BLOOD_HEX, drag: 3 });
        } else if (a.kind === 'roar') {
          target.armsOut = 1;
          target.rArm = target.lArm = -1.2;
          target.lean = -0.45;
          target.jaw = 1;
          if (t > BOSS_ATTACKS.roar.at && !a.done) {
            a.done = true;
            bossStrike(a, hp);
          }
        }
        if (t >= 1) {
          if (a.kind !== 'roar') bossStrike(a, hp);
          if (a.tele) a.tele.remove();
          g.y = 0;
          boss.attack = null;
          boss.nextAttack = now + (boss.phase === 2 ? BOSS.phase2.rest : BOSS.rest);
          if (a.kind === 'cleave') pose.rArm = 0.3;   // the blow follows through
          if (a.kind === 'slam') {
            pose.rArm = 0.2;
            pose.lArm = 0.2;
          }
        }
      } else {
        turnTowards(boss.root, Math.atan2(dx, dz), dt, 5);
        if (d > BOSS.keepAway) {
          const step = Math.min(d - BOSS.keepAway, BOSS.speed * (boss.phase === 2 ? BOSS.phase2.speed : 1) * dt);
          g.x += dx / d * step;
          g.z += dz / d * step;
          walking = true;
          if (now - boss.lastStep > 0.55) {
            boss.lastStep = now;
            cam.shake = Math.max(cam.shake, 0.06);   // heavy footfalls
            burst(g.x, 0.1, g.z, 6, DUST, { speed: 1.5, life: 0.6, size: 0.35, gravity: -1, up: 0.3 });
          }
        }
        if (now >= boss.nextAttack) startBossAttack(now, d);
      }
    } else if (boss.state === 'reset') {
      // the hero fled or fell: walk home, heal fully, stand guard
      const hx = bossHome.x - g.x;
      const hz = bossHome.z - g.z;
      const hd = Math.hypot(hx, hz);
      g.y = 0;
      if (hd > 0.2) {
        g.x += hx / hd * Math.min(hd, 4 * dt);
        g.z += hz / hd * Math.min(hd, 4 * dt);
        turnTowards(boss.root, Math.atan2(hx, hz), dt, 4);
        walking = true;
      }
      boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * dt * 0.5);
      if (hd <= 0.2 && boss.hp >= boss.maxHp) {
        boss.state = 'idle';
        boss.phase = 1;
        boss.root.rotation.y = 0;
      }
    } else if (boss.state === 'idle') {
      if (!hero.dead && d < BOSS.wake) wakeBoss();
    } else if (boss.state === 'dying') {
      const t = (now - boss.stateAt) / 3;
      target = { rArm: 0.2, lArm: 0.2, armsOut: 0, crouch: 0, lean: 0.3, kneel: Math.min(1, t * 2), jaw: 0.6 };
      g.y = 0;
      if (Math.random() < 0.8) {
        emit({ x: g.x + (Math.random() - 0.5) * 2, y: 1 + Math.random() * 3, z: g.z + (Math.random() - 0.5) * 2,
          vx: (Math.random() - 0.5), vy: 1.5 + Math.random(), vz: (Math.random() - 0.5), life: 1.4, size: 0.35, color: ASH, drag: 0.5 });
      }
      if (t >= 1) {
        boss.state = 'dead';
        // the way home opens where it fell (Dan 12/09)
        if (!riftPortal.open) {
          riftPortal.openNow(gameTime);
          toast('A rift tears open in the arena: the way back to the Star Hub.', 4);
        }
        // the Warden's hoard: the first kill always holds a Radiant, plus three Glimmering-or-better and a pile of stardust
        gainXp(REWARD.xp.boss, g);
        dropDust(g.x, g.z, 40);
        if (!boss.looted) dropItem(g.x, g.z, REWARD.bossLevel, 3);
        boss.looted = true;
        for (let i = 0; i < 3; i++) dropItem(g.x, g.z, REWARD.bossLevel, 1);
        bossBar.style.display = 'none';
        boss.core.visible = false;
        burst(g.x, 2.5, g.z, 120, STAR, { speed: 8, life: 1.4, size: 0.35, gravity: 0, up: 1.5 });
        flashLight(g.x, 2.5, g.z, 0x9fc4ff, 10, 1.2);
        cam.shake = 0.8;
        for (const w of bossAdds) if (alive(w)) kill(w);
        star.rising = true;
        star.risenAt = now;
        quest.stage = 4;
        showTitle('THE FIRST STAR', 'is free', 4);
      }
    } else if (boss.state === 'dead') {
      target = { rArm: 0.2, lArm: 0.2, armsOut: 0, crouch: 0, lean: 0.3, kneel: 1 };
    }

    // blend toward the pose, so every move reads as weight, not snapping
    const k = Math.min(1, dt * (boss.attack ? 10 : 4));
    for (const key in pose) pose[key] = THREE.MathUtils.lerp(pose[key], target[key] ?? 0, k);
    poseBoss(now, walking);
    inkWarden.update(now, walking, pose);
    smokeBoss.update(dt, now, walking, pose, hero.holder.position);
    inkSkin.uniforms.uFlash.value = Math.min(1, boss.pulse) * 0.5;

    // the stolen starlight in its chest pulses brighter as it fights; in phase 2 the cracks and eyes burn red
    const awake = boss.state !== 'sleep' && boss.state !== 'dead';
    const heat = boss.state === 'dead' ? 0 : (boss.phase === 2 ? 1.0 : (awake ? 0.4 : 0.2));
    bossSkin.emissiveIntensity = heat * (0.85 + Math.sin(now * (boss.phase === 2 ? 7 : 2)) * 0.15) + boss.pulse * 0.8;
    bossEyeMat.color.setRGB(...(boss.phase === 2 ? [3.6, 0.6, 0.3] : (boss.state === 'dead' ? [0.05, 0.05, 0.05] : [2.4, 2.4, 2.2])));
    bossLight.position.set(g.x + Math.sin(boss.root.rotation.y) * 1.2, 2.5, g.z + Math.cos(boss.root.rotation.y) * 1.2);
    bossLight.intensity = boss.state === 'dead' ? 0 : (awake ? 1.3 : 0.4) * (0.85 + Math.sin(now * 5) * 0.15);
    if (boss.state !== 'dead' && Math.random() < (awake ? 0.7 : 0.25)) {
      emit({ x: g.x + (Math.random() - 0.5) * 2.4, y: 0.3 + Math.random() * 3, z: g.z + (Math.random() - 0.5) * 2.4,
        vx: 0, vy: 0.6 + Math.random() * 0.6, vz: 0, life: 1.6, size: 0.08, color: EMBER, wobble: 1, drag: 0.4 });
    }
    if (bossBar.style.display === 'block') {
      bossBar.querySelector('.fill').style.width = Math.max(0, boss.hp / boss.maxHp) * 100 + '%';
    }
  }

  // ---------- per-frame update ----------
  const clock = new THREE.Clock();
  let lastEmber = 0;
  let lastFirefly = 0;
  let lastGuide = 0;
  const trackerObj = document.querySelector('#tracker .obj');
  const xpLvl = document.getElementById('lvl');
  const moonHud = document.getElementById('moonHud');
  const moonRing = document.getElementById('moonRing');
  const moonShade = document.getElementById('moonShade');
  const hpNow = document.getElementById('hpNow');
  const hpMax = document.getElementById('hpMax');
  const slotEls = [...document.querySelectorAll('.slot[data-skill]')];
  const lookTarget = new THREE.Vector3();
  const cineV = new THREE.Vector3();

  // dt = simulation time this frame, vdt = presentation time (see frame())
  function update(dt, vdt = dt) {
    gameTime += dt;
    const now = gameTime;
    const hp = hero.holder.position;
    let moving = false;
    updateAim(aiming && skillAim(aiming), now, aiming && cooldowns[aiming] <= now);
    defense.update(dt, now);
    dimensionUpdate();
    cues.update(now);

    // hero
    if (!hero.dead && !dialog) {
      if (buffered && now - buffered.at > 0.25) buffered = null;
      if (buffered && useSkill(buffered.key)) buffered = null;
      while (echoes.length && echoes[0].at <= now) slashHit(echoes.shift().s, 0.5);
      if (mouseHeld && hero.lockUntil <= now) {
        const p = cursorGround();
        if (p) hero.target = walkable(p);
      }
      let walkFrom = null;   // set when the hero tries to walk this frame, to measure how far he really got
      if (hero.dodge && hero.dodge.until > now) {
        hp.x += hero.dodge.vx * dt;
        hp.z += hero.dodge.vz * dt;
        emit({ x: hp.x, y: 0.4 + Math.random() * 0.8, z: hp.z, vx: (Math.random() - 0.5), vy: 0.3, vz: (Math.random() - 0.5),
          life: 0.4, size: 0.3, color: [0.5, 0.9, 1.3], drag: 2 });
        // Comet's Wake: everything the dash passes through burns, once per dash
        if (stats.powers.has('cometWake')) {
          emit({ x: hp.x, y: 0.2, z: hp.z, vx: 0, vy: 1.2, vz: 0, life: 0.6, size: 0.5, grow: -0.6, color: FIRE, drag: 1 });
          for (const e of enemies) {
            if (alive(e) && !hero.dodge.burned.has(e) && Math.hypot(e.root.position.x - hp.x, e.root.position.z - hp.z) < 1.2 + e.hitR) {
              hero.dodge.burned.add(e);
              heroHit(e, 18);
            }
          }
        }
        moving = true;
      } else if (hero.target && hero.lockUntil <= now) {
        const dx = hero.target.x - hp.x;
        const dz = hero.target.z - hp.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.12) {
          hero.target = null;
        } else {
          // a tenth of a second to reach full speed: enough to feel weight, not enough to feel slow
          // guarding or ducking slows you; a jump keeps its run speed
          const full = HERO.speed * stats.speedMult * (1 - 0.45 * stance.guard) * (1 - 0.35 * stance.crouch);
          hero.runSpeed = Math.min(full, (hero.runSpeed || 0) + full * 16 * dt);   // full speed in ~0.06 s
          const step = Math.min(d, hero.runSpeed * dt);
          walkFrom = { x: hp.x, z: hp.z, dirX: dx / d, dirZ: dz / d, step };
          hp.x += (dx / d) * step;
          hp.z += (dz / d) * step;
          turnTowards(hero.holder, Math.atan2(dx, dz), dt, 26);   // snaps round fast (was 14)
          // a hard turn at speed skids: a kick of dust, a scuff and a little squash
          if (hero.moveDir && hero.runSpeed > full * 0.6 && (dx * hero.moveDir.x + dz * hero.moveDir.z) / d < -0.3 && now - (hero.skidAt || 0) > 0.25) {
            hero.skidAt = now;
            burst(hp.x, groundHeight(hp) + 0.05, hp.z, 8, DUST, { speed: 1.6, life: 0.45, size: 0.2, gravity: -0.5, up: 0.3 });
            sfx.skid();
            anim.squash.v += 4;
          }
          hero.moveDir = hero.moveDir || { x: 0, z: 0 };
          hero.moveDir.x = dx / d;
          hero.moveDir.z = dz / d;
          moving = true;
        }
      }
      pushOut(hp, 0.4);
      // blocked by a wall, a tree or the edge of the map: stop instead of running in place, like most ARPGs.
      // Sliding along an obstacle still counts as progress; only a dead stop for a moment ends the walk.
      if (walkFrom) {
        const gained = (hp.x - walkFrom.x) * walkFrom.dirX + (hp.z - walkFrom.z) * walkFrom.dirZ;
        hero.stuckFor = gained < walkFrom.step * 0.25 ? hero.stuckFor + dt : 0;
        if (hero.stuckFor > 0.12) {
          moving = false;
          if (!mouseHeld) hero.target = null;   // holding the button: keep facing the cursor, but stand still
        }
      } else {
        hero.stuckFor = 0;
      }
      // WoW-style: barely any healing mid-fight, quick recovery once nothing is after you
      const resting = now - lastCombat > HERO.restDelay;
      hero.hp = Math.min(stats.maxHp, hero.hp + ((resting ? HERO.regenRest : HERO.regenCombat) + stats.regen) * dt);
      if (hero.wantTalk && Math.hypot(hp.x - LUMEN_POS.x, hp.z - LUMEN_POS.z) < 2.4) {
        hero.wantTalk = false;
        talkToLumen();
      }
    }
    if (!moving) hero.runSpeed = Math.max(0, (hero.runSpeed || 0) - HERO.speed * 8 * dt);   // a quick re-start keeps its momentum
    animateHero(vdt, now, moving);
    pushOut(hp, 0.4);
    heroLight.position.set(hp.x + Math.sin(hero.holder.rotation.y) * 0.3, 1.5, hp.z + Math.cos(hero.holder.rotation.y) * 0.3);

    // Elder Lumen turns to watch you when you come near
    const ld = Math.hypot(hp.x - LUMEN_POS.x, hp.z - LUMEN_POS.z);
    turnTowards(lumen.root, ld < 7 ? Math.atan2(hp.x - LUMEN_POS.x, hp.z - LUMEN_POS.z) : Math.PI / 2, dt, 3);
    lumen.body.rotation.z = Math.sin(gameTime * 0.9) * 0.015;
    lumen.crystal.rotation.y += dt;
    // the F / click prompt: Elder Lumen, or one of the hub's people
    const npc = nearbyNpc();
    const nearPortal = !npc && ld >= 3.2 ? portalNear(hp, 2.6) : null;
    promptEl.style.display = !dialog && !hero.dead && !askPortal && (ld < 3.2 || npc || nearPortal) ? 'block' : 'none';
    const promptText = npc ? 'F / click: ' + npc.prompt + ' (' + npc.name + ')'
      : nearPortal ? 'F / click: ' + nearPortal.name : 'F / click: Talk';
    if (promptEl.textContent !== promptText) promptEl.textContent = promptText;
    if (!npc && shopEl.style.display === 'block') closeShop();   // walked away from the merchant
    if (stashOpen && !npc) toggleInventory(false);
    // the hub and the portals between maps. Its lights only exist while you are there (every light in the scene costs
    // every material), and its fog is thinner: a town square, not a forest
    const here = inHub(hp);
    // (the hub's lights stay in the scene and are only dimmed while you are away: adding or removing a light makes
    // every material in the game recompile at once - that froze the page on travel, Dan's playtest 12/09)
    if (scene.fog && scene.fog.density !== undefined) scene.fog.density = here ? 0.014 : 0.034;
    // the town is lit by its fires: dimmer moon, so warm pools and deep shadows carry the picture (like PoE's towns)
    moon.intensity = here ? 0.7 : 1.25;
    hub.update(vdt, gameTime, here);
    homePortal.update(gameTime);
    riftPortal.update(gameTime);
    updatePortals(now);

    updateEnemies(dt, now, hp);
    updateLoot(dt, now, hp);

    // star fragments: spin, bob, and fly into your hands when you walk over them
    for (const f of fragments) {
      if (f.taken) continue;
      f.shard.rotation.y += dt * 1.5;
      f.group.position.y = 1.0 + terrainAt(f.group.position.x, f.group.position.z) + Math.sin(gameTime * 2 + f.seed) * 0.15;
      if (Math.random() < 0.3) {
        emit({ x: f.group.position.x + (Math.random() - 0.5) * 0.6, y: 0.4, z: f.group.position.z + (Math.random() - 0.5) * 0.6,
          vy: 0.8, life: 1.2, size: 0.08, color: STAR, wobble: 0.5 });
      }
      if (!hero.dead && Math.hypot(hp.x - f.group.position.x, hp.z - f.group.position.z) < 1.1) {
        f.taken = true;
        f.group.visible = false;
        quest.fragments++;
        gainXp(REWARD.xp.fragment, f.group.position);
        burst(f.group.position.x, 1, f.group.position.z, 40, STAR, { speed: 4, life: 0.8, size: 0.24, gravity: 0, up: 1.5 });
        flashLight(f.group.position.x, 1.2, f.group.position.z, 0x9fc4ff, 6, 0.5);
        if (quest.fragments >= 3 && quest.stage < 2) {
          quest.stage = 2;
          toast('All three star fragments hum in your pack. The gate in the ruins is waiting.');
        } else {
          toast(`Star fragment ${quest.fragments} of 3`, 2.5);
        }
      }
    }

    // the sealed gate: three sockets take the fragments, then the door sinks into the earth
    if (!gate.opening && Math.hypot(hp.x - GATE.x, hp.z - (GATE.z + 1.5)) < 3.2 && !hero.dead) {
      if (quest.stage === 2) {
        gate.opening = true;
        gainXp(REWARD.xp.gate, hp);
        gate.start = now;
        quest.stage = 3;
        hero.target = null;
        hero.lockUntil = now + 5;
        playCinematic(() => tmpFocus.set(GATE.x, 2.6, GATE.z), 0.35, 12, 10, 5.5);
      } else if (quest.stage < 2 && !quest.gateWarned) {
        quest.gateWarned = true;
        toast('The gate is sealed. Three sockets above it lie dark.');
      }
    }
    if (gate.opening && door.visible) {
      const t = now - gate.start;
      while (gate.inserted < 3 && t > 0.5 + gate.inserted * 0.5) {
        const s = sockets[gate.inserted];
        s.material = fragmentMat;
        burst(s.position.x, s.position.y, s.position.z, 25, STAR, { speed: 3, life: 0.6, size: 0.2, gravity: 0 });
        flashLight(s.position.x, s.position.y, s.position.z + 0.5, 0x9fc4ff, 4, 0.4);
        gate.inserted++;
      }
      if (t > 2) {
        const k = Math.min(1, (t - 2) / 3.5);
        door.position.y = gate.baseY - 4.6 * k * k;
        cam.shake = Math.max(cam.shake, 0.08);
        if (Math.random() < 0.6) burst(GATE.x + (Math.random() - 0.5) * 3, 0.2, GATE.z + 0.6, 3, DUST, { speed: 1.5, life: 0.9, size: 0.4, gravity: -1, up: 0.4 });
        if (k >= 1) {
          door.visible = false;
          obstacles.splice(obstacles.indexOf(doorBlock), 1);
          toast('The gate is open. Something beyond it stirs.');
        }
      }
    }

    // the freed star climbs into the sky and stays there, a beacon over the forest
    if (star.rising) {
      const t = Math.min(1, (now - star.risenAt) / 6);
      fallenStar.position.y = 1.1 + t * t * 14;
      starShard.material.color.setRGB(...[0, 1, 2].map(i => THREE.MathUtils.lerp([2.2, 0.45, 1.4][i], STAR[i] * 1.5, Math.min(1, t * 3))));
      starHalo.material.color.setRGB(0.8 + t, 1.2 + t, 2 + t);
      starHalo.scale.setScalar(4 + t * 6);
      if (Math.random() < 0.8) {
        emit({ x: fallenStar.position.x, y: fallenStar.position.y, z: fallenStar.position.z, vx: (Math.random() - 0.5) * 2, vy: -1, vz: (Math.random() - 0.5) * 2,
          life: 1.5, size: 0.2, color: STAR, drag: 0.5 });
      }
    }
    fallenStar.rotation.y += dt * 0.6;

    // guiding starlight: a thin trail of motes drifts from the hero toward the current goal
    const goal = objectivePos();
    if (goal && !dialog && now - lastCombat > 2 && gameTime - lastGuide > 2.2) {
      lastGuide = gameTime;
      const gx = goal.x - hp.x;
      const gz = goal.z - hp.z;
      const gd = Math.hypot(gx, gz);
      if (gd > 4) {
        for (let i = 0; i < 12; i++) {
          const along = 1 + i * 0.4;
          emit({ x: hp.x + gx / gd * along, y: 0.25 + i * 0.02, z: hp.z + gz / gd * along, vx: gx / gd * 1.6, vy: 0.05, vz: gz / gd * 1.6,
            life: 0.9 + i * 0.06, size: 0.1, color: GUIDE, drag: 0.6 });
        }
      }
    }
    trackerObj.textContent = objective();

    // hex orbs
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const op = o.mesh.position;
      op.x += o.vx * dt;
      op.z += o.vz * dt;
      op.y += (1.0 - op.y) * dt * 2;
      o.life -= dt;
      emit({ x: op.x, y: op.y, z: op.z, vx: 0, vy: 0.2, vz: 0, life: 0.4, size: 0.2, grow: -0.15, color: o.color });
      let gone = o.life <= 0 || obstacles.some(ob => Math.abs(ob.x - op.x) < ob.r && Math.hypot(ob.x - op.x, ob.z - op.z) < ob.r);
      if (!gone && Math.hypot(op.x - hp.x, op.z - hp.z) < 0.55 && !hero.dead) {
        damageHero(o.damage, { height: 'mid' });   // missiles fly at chest height: block them
        gone = true;
      }
      if (gone) {
        burst(op.x, op.y, op.z, 12, o.color, { speed: 2.5, life: 0.35, size: 0.16 });
        scene.remove(o.mesh);
        orbs.splice(i, 1);
      }
    }

    // starbolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      const bp = b.mesh.position;
      bp.x += b.vx * dt;
      bp.z += b.vz * dt;
      b.travelled += Math.hypot(b.vx, b.vz) * dt;
      for (let k = 0; k < 3; k++) {
        emit({ x: bp.x, y: bp.y, z: bp.z, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 1.2, vz: (Math.random() - 0.5) * 1.2,
          life: 0.3, size: 0.3, grow: -0.22, color: STAR, drag: 1 });
      }
      let hit = b.travelled > SKILLS.w.range || obstacles.some(ob => Math.abs(ob.x - bp.x) < ob.r && Math.hypot(ob.x - bp.x, ob.z - bp.z) < ob.r);
      for (const e of enemies) {
        if (!hit && alive(e) && Math.hypot(e.root.position.x - bp.x, e.root.position.z - bp.z) < 0.4 + e.hitR) {
          heroHit(e, SKILLS.w.damage + Math.round(Math.random() * 6));
          hit = true;
        }
      }
      if (hit) {
        burst(bp.x, bp.y, bp.z, 35, STAR, { speed: 5, life: 0.45, size: 0.26, gravity: -2, up: 1.4 });
        flashLight(bp.x, bp.y, bp.z, 0x9fc4ff, 4, 0.25);
        scene.remove(b.mesh);
        bolts.splice(i, 1);
      }
    }

    // ambient life: flickering fire and lanterns, embers, fireflies, drifting mist
    for (const l of warmLights) {
      l.light.intensity = l.base * (0.82 + Math.sin(gameTime * 9 + l.seed) * 0.07 + Math.sin(gameTime * 23 + l.seed * 3) * 0.06 + Math.random() * 0.05);
    }
    for (const f of flashLights) {
      f.light.intensity = f.until > now ? f.from * ((f.until - now) / f.span) : 0;
    }
    if (gameTime - lastEmber > 0.03) {
      lastEmber = gameTime;
      emit({ x: FIRE_POS.x + (Math.random() - 0.5) * 0.5, y: 0.35, z: FIRE_POS.z + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * 0.3, vy: 1.4 + Math.random(), vz: (Math.random() - 0.5) * 0.3,
        life: 0.55, size: 0.55, grow: -0.45, color: FIRE, drag: 1 });
      if (Math.random() < 0.35) {
        emit({ x: FIRE_POS.x, y: 0.6, z: FIRE_POS.z, vx: (Math.random() - 0.5) * 0.6, vy: 1.6 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.6,
          life: 2.2, size: 0.07, color: EMBER, wobble: 1.6, drag: 0.4 });
      }
    }
    if (gameTime - lastFirefly > 0.15) {
      lastFirefly = gameTime;
      const a = Math.random() * Math.PI * 2;
      const d = 5 + Math.random() * 12;
      emit({ x: hp.x + Math.cos(a) * d, y: 0.3 + Math.random() * 1.6, z: hp.z + Math.sin(a) * d, vx: (Math.random() - 0.5) * 0.3,
        vz: (Math.random() - 0.5) * 0.3, life: 4, size: 0.09, color: FIREFLY, wobble: 0.7 });
    }
    const inTown = inHub(hp);   // the forest's ground mist stays in the forest: in the town it greys out the wet stone
    for (const m of mists) {
      m.mesh.visible = !inTown;
      m.tex.offset.x += m.vx * dt * 10;
      m.tex.offset.y += m.vy * dt * 10;
      m.mesh.position.x = Math.round(hp.x / MIST_TILE) * MIST_TILE;
      m.mesh.position.z = Math.round(hp.z / MIST_TILE) * MIST_TILE;
    }
    for (const b of beams) b.rotation.y = Math.atan2(camera.position.x - b.position.x, camera.position.z - b.position.z);

    // presentation: particles, effect meshes, floating numbers
    updateParticles(vdt, gameTime);
    updateFx(vdt);
    spells.update(dt);
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      n.life -= vdt;
      n.y += vdt * 1.2;
      const s = toScreen(n.x, n.y, n.z);
      n.el.style.left = s.x + 'px';
      n.el.style.top = s.y + 'px';
      n.el.style.opacity = Math.min(1, n.life * 3);
      if (n.life <= 0) {
        n.el.remove();
        numbers.splice(i, 1);
      }
    }

    // camera
    // in the boss fight (any camera) it pulls back and leans toward the Warden so the hero and its attacks both fit
    const bossFight = ['wake', 'fight'].includes(boss.state);
    cam.boss += ((bossFight ? 1 : 0) - cam.boss) * Math.min(1, dt * 1.5);
    const bp = boss.root.position;
    cam.focus.lerp(tmpFocus.set(hp.x + (bp.x - hp.x) * 0.3 * cam.boss, 1.0 + groundHeight(hp) * 0.8, hp.z + (bp.z - hp.z) * 0.3 * cam.boss),
      Math.min(1, dt * 9));
    // auto camera: low and cinematic while exploring, rises to a tactical view when something is hunting you
    let pitchDeg = cam.pitch + cam.boss * 4;
    let baseDist = cam.dist + cam.boss * 3;
    if (cam.auto) {
      const engaged = orbs.length > 0 || enemies.some(e => e.state === 'aggro' && e.root.position.distanceTo(hp) < 14);
      cam.combat += ((engaged || bossFight ? 1 : 0) - cam.combat) * Math.min(1, dt * (engaged || bossFight ? 2.5 : 0.7));   // rise fast, settle slowly
      pitchDeg = THREE.MathUtils.lerp(26, 50, cam.combat) + cam.boss * 4;
      baseDist = THREE.MathUtils.lerp(9.5, 13.5, cam.combat) + cam.boss * 4;
    }
    const pitch = THREE.MathUtils.degToRad(pitchDeg);
    const dist = baseDist * cam.zoom;
    // always south of the hero, looking north
    camera.position.set(cam.focus.x, cam.focus.y + Math.sin(pitch) * dist, cam.focus.z + Math.cos(pitch) * dist);
    lookTarget.copy(cam.focus);
    if (cine) {
      // blend into the cutscene angle and back out again, never a hard cut
      const t = (now - cine.start) / cine.seconds;
      const w = THREE.MathUtils.smoothstep(Math.min(t, 1 - t) * cine.seconds, 0, 0.7);
      const f = cine.focus();
      const cp = THREE.MathUtils.degToRad(cine.pitch);
      cineV.set(f.x + Math.sin(cine.yaw) * Math.cos(cp) * cine.dist, f.y + Math.sin(cp) * cine.dist, f.z + Math.cos(cine.yaw) * Math.cos(cp) * cine.dist);
      camera.position.lerp(cineV, w);
      lookTarget.lerp(f, w);
      cine.w = w;
      if (t >= 1) {
        cine = null;
        letterbox(false);
      }
    }
    camera.lookAt(lookTarget);
    if (cam.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * cam.shake;
      camera.position.y += (Math.random() - 0.5) * cam.shake;
      cam.shake = Math.max(0, cam.shake - dt * 1.2);
    }
    camera.updateMatrixWorld();
    moon.position.set(hp.x - 12, 24, hp.z - 14);   // shadows follow the hero so they stay crisp nearby
    moon.target.position.set(hp.x, 0, hp.z);

    // HUD (Waning Moon): the shadow covers the moon as life drops; the ring is XP; sockets sweep back to ready
    const lifeK = THREE.MathUtils.clamp(hero.hp / stats.maxHp, 0, 1);
    moonShade.style.transform = 'translateX(' + (lifeK * 104).toFixed(1) + '%)';
    moonHud.classList.toggle('low', lifeK < 0.3 && !hero.dead);
    hpNow.textContent = Math.max(0, Math.ceil(hero.hp));
    hpMax.textContent = stats.maxHp;
    slotEls.forEach((el) => {
      const k = el.dataset.skill;
      const cd = Math.max(0, cooldowns[k] - now) / cdSpan[k];
      el.style.setProperty('--cd', cd.toFixed(3));
      if (cd === 0 && el.dataset.cooling) {   // a short glint the moment a skill is ready again
        delete el.dataset.cooling;
        el.classList.remove('ready');
        void el.offsetWidth;
        el.classList.add('ready');
      } else if (cd > 0) el.dataset.cooling = '1';
    });
    moonRing.style.setProperty('--xp', (player.level >= Loot.MAX_LEVEL ? 1 : player.xp / Loot.xpToNext(player.level)).toFixed(3));
    xpLvl.textContent = player.level;
  }

  // the skill sockets sit on a shallow arc (highest in the middle), joined by a faint line like a constellation
  function layoutSkills() {
    const shown = [...document.querySelectorAll('.slot[data-skill]')].filter(el => el.style.display !== 'none');
    const GAP = 66;
    const SIZE = 50;
    const LIFT = 18;
    const hud = document.getElementById('hud');
    hud.style.width = (shown.length - 1) * GAP + SIZE + 'px';
    const pts = shown.map((el, i) => {
      const x = i * GAP;
      const y = shown.length > 1 ? Math.sin((i / (shown.length - 1)) * Math.PI) * LIFT : 0;
      el.style.left = x + 'px';
      el.style.bottom = y + 'px';
      return (x + SIZE / 2) + ',' + (76 - y - SIZE / 2);
    });
    hud.querySelector('#hudLine polyline').setAttribute('points', pts.join(' '));
  }

  // ---------- class spells (spells.js) ----------
  const centerOf = e => new THREE.Vector3(e.root.position.x, e.root.position.y + (e.type === 'wisp' ? 0 : e.hitY), e.root.position.z);
  const spells = createSpells({
    scene, camera, renderer, orbs, walkable,
    groundAt: p => groundHeight(p),
    blocked: p => obstacles.some(ob => Math.hypot(ob.x - p.x, ob.z - p.z) < ob.r),
    spellSpeed: () => spellSpeed,
    quality: () => quality.particles,
    castPoint: () => hero.leftHand.getWorldPosition(new THREE.Vector3()),
    heroPos: () => hero.holder.position,
    enemiesNear: (p, r) => enemies
      .filter(e => alive(e) && e.state !== 'sleep' && Math.hypot(e.root.position.x - p.x, e.root.position.z - p.z) < r + e.hitR)
      .sort((a, b) => Math.hypot(a.root.position.x - p.x, a.root.position.z - p.z) - Math.hypot(b.root.position.x - p.x, b.root.position.z - p.z)),
    centerOf,
    bodyOf: e => ({ center: centerOf(e), height: e.type === 'boss' ? 4.4 : e.type === 'wisp' ? 0.5 : 1.7,
      radius: e.type === 'boss' ? 1.1 : e.type === 'wisp' ? 0.18 : 0.32 }),
    isAlive: alive,
    hit: (e, base, mult = 1) => heroHit(e, base, mult),
    // a shove away from the blast: big enemies barely move, everything reels
    knock: (e, from, force) => {
      e.pulse = 1;
      if (e.type === 'boss') return;
      const p = e.root.position;
      const dx = p.x - from.x;
      const dz = p.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      e.kb = { x: dx / d * force, z: dz / d * force };
      e.stagger = Math.min(1, (e.stagger || 0) + force * 0.15);
    },
    stun: (e, seconds, shake = 0) => {
      if (e.type === 'boss') return;
      e.stunUntil = gameTime + seconds;
      e.stunShake = shake;
      if (e.attack && e.attack.tele) e.attack.tele.remove();
      e.attack = null;
    },
    // briefly swap an enemy's materials (Midas Ray casts it in gold); returns the undo
    overrideMaterial: (e, mat) => {
      if (e.type === 'boss') return () => {};
      const swapped = [];
      e.root.traverse((o) => {
        if (o.isMesh) {
          swapped.push([o, o.material]);
          o.material = mat;
        }
      });
      return () => swapped.forEach(([o, m]) => { o.material = m; });
    },
    shake: v => { cam.shake = Math.max(cam.shake, v); },
    hitStop: s => { hitStopUntil = Math.max(hitStopUntil, performance.now() + s * 1000); },
    recoil: v => { if (hero.cast) hero.cast.recoil = Math.max(hero.cast.recoil, v / (hero.cast.kick || 1)); },
    label: (p, text, color) => damageNumber(p.x, p.y, p.z, text, color),
    moveHero: (p) => {
      hero.holder.position.set(p.x, 0, p.z);
      hero.target = null;
    },
    // a copy of the hero's current pose, for Glass Step's mirror decoy
    heroClone: (mat) => {
      const g = new THREE.Group();
      const body = hero.body.clone();
      body.traverse((o) => {
        o.layers.set(0);
        if (o.isMesh) {
          o.material = mat;
          o.castShadow = false;
        }
      });
      g.add(body);
      g.position.copy(hero.holder.position);
      g.rotation.copy(hero.holder.rotation);
      scene.add(g);
      return g;
    },
    onLuck: (v) => {
      luckEl.querySelector('.fill').style.width = v + '%';
      luckEl.querySelector('.val').textContent = Math.round(v);
    },
  });
  const luckEl = document.getElementById('luck');
  function setClass(name) {
    heroClass = name;
    hero.sword.visible = name === 'vanguard';
    hero.cast = null;
    const def = CLASSES[name];
    const names = name === 'vanguard' ? { q: 'Slash', w: 'Bolt', e: 'Dash', r: 'Nova' } : { e: 'Dash' };
    if (def.skills) for (const k in def.skills) names[k] = def.skills[k].name;
    document.querySelectorAll('.slot[data-skill]').forEach((el) => {
      const k = el.dataset.skill;
      el.style.display = names[k] ? '' : 'none';
      el.querySelector('.name').textContent = names[k] || '';
    });
    layoutSkills();
    luckEl.style.display = name === 'fortune' ? 'block' : 'none';
    document.getElementById('classInfo').innerHTML = '<b>' + def.name + ':</b> ' + def.blurb +
      (def.skills ? '<br>' + Object.entries(def.skills).map(([k, s]) => '<b>' + k.toUpperCase() + '</b> ' + s.name + ' <span class="small">(' + s.mix + ')</span>').join(' &middot; ') : '');
    document.querySelectorAll('[data-class]').forEach(b => b.classList.toggle('on', b.dataset.class === name));
  }
  document.querySelectorAll('[data-class]').forEach(b => b.addEventListener('click', () => setClass(b.dataset.class)));
  setClass(CLASSES[params.get('class')] ? params.get('class') : 'vanguard');
  // spell look test: Current / Pro (Stormbrand only) / Ink (every spell, Dan 12/10)
  function setSpellLook(v) {
    spells.look = v;
    particlePoints.material = spells.look === 'ink' ? pInkMat : pMat;
    document.querySelectorAll('[data-fx]').forEach(b => b.classList.toggle('on', b.dataset.fx === spells.look));
  }
  document.querySelectorAll('[data-fx]').forEach(b => b.addEventListener('click', () => setSpellLook(b.dataset.fx)));
  setSpellLook(params.get('fx') || 'current');

  // every light also lights layer 1, where the hero lives
  scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });

  // ---------- main loop ----------
  const fpsEl = document.getElementById('fps');
  let frames = 0;
  let fpsAt = performance.now();
  let slowSeconds = 0;
  function frame() {
    const real = Math.min(clock.getDelta(), 0.05);
    // Two clocks per frame: the simulation (game state: movement, AI, timers, projectiles) and the presentation
    // (animation, particles, numbers). Hit-stop freezes for a split second on impact; slow motion is a beat after a
    // perfect parry. Solo: both apply to everything. Shared world: the simulation never stops; hit-stop only holds
    // what you see, and there is no slow motion.
    const stopped = performance.now() < hitStopUntil;
    const slow = !SHARED_WORLD && performance.now() < slowMoUntil;
    const viewDt = stopped ? 0 : (slow ? real * 0.3 : real);
    const simDt = SHARED_WORLD ? real : viewDt;
    update(simDt, viewDt);
    if (settings.look === 'hd2d') renderHeroSprite();
    else if (settings.look === 'pixel') renderPixelHero(viewDt);
    updateAfterimages(viewDt, settings.look === 'hd2d' && !!hero.dodge && hero.dodge.until > gameTime);
    updateOcclusion(W(), H());
    if (settings.look === 'pixel3d') {
      renderer.setRenderTarget(pix3Target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      pix3Quad.render(renderer);
    } else if (!quality.post) {
      // low quality: straight to the screen, no glow or grade passes
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    } else {
      hdBloom.strength = settings.look === 'hd2d' ? 1.1 : 0.85;
      if (quality.dof) {
        dofQuad.material.uniforms.strength.value = settings.look === 'hd2d' ? 1 : 0.45;
        renderer.setRenderTarget(sceneTarget);
        renderer.render(scene, camera);
        // sharp on the hero; in a cutscene the focus shifts to what the shot is about (the boss was blurred)
        const heroD = camera.position.distanceTo(hero.holder.position);
        dofQuad.material.uniforms.focus.value = cine ? THREE.MathUtils.lerp(heroD, camera.position.distanceTo(cine.focus()), cine.w || 0) : heroD;
        renderer.setRenderTarget(hdTarget);
        dofQuad.render(renderer);
      } else {
        renderer.setRenderTarget(hdTarget);
        renderer.render(scene, camera);
      }
      hdBloom.render(renderer, null, hdTarget);
      renderer.setRenderTarget(null);
      grade.material.uniforms.tDiffuse.value = hdTarget.texture;
      grade.material.uniforms.time.value = gameTime % 100;
      gradeQuad.render(renderer);
    }
    frames++;
    if (performance.now() - fpsAt > 1000) {
      fpsEl.textContent = frames + ' fps';
      // struggling machine: point at the quality setting once
      slowSeconds = frames < 28 ? slowSeconds + 1 : 0;
      if (slowSeconds === 5 && settings.quality !== 'low' && !TEST_MODE) toast('Running slow? Try Quality: Low in the panel (H shows it).', 5);
      frames = 0;
      fpsAt = performance.now();
    }
  }
  // Build every shader up front, while the game is still loading, instead of the first time something appears
  // (Dan's playtest 12/09: freezes on the first Eclipse / boss death). The spells' on-the-fly materials join for this
  // one compile; the hub's building kit gets its own compile when it arrives (hub.js onKit).
  {
    const warm = spells.warmupGroup();
    const inkSparks = new THREE.Points(pGeo, pInkMat);
    inkSparks.frustumCulled = false;
    warm.add(inkSparks);
    warm.position.set(0, -50, 0);
    scene.add(warm);
    renderer.compile(scene, camera);
    scene.remove(warm);
  }
  hub.onKit(() => renderer.compile(scene, camera));
  if (TEST_MODE) {
    (function loop() { if (!window.__stop) { frame(); setTimeout(loop, 16); } })();
  } else {
    renderer.setAnimationLoop(frame);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    sceneTarget.setSize(W(), H());
    hdTarget.setSize(W(), H());
    hdBloom.setSize(window.innerWidth, window.innerHeight);
    dofQuad.material.uniforms.res.value.set(W(), H());
    pix3Target.setSize(Math.floor(window.innerWidth / PIXEL3D), Math.floor(window.innerHeight / PIXEL3D));
    pix3Quad.material.uniforms.res.value.set(pix3Target.width, pix3Target.height);
    pMat.uniforms.scale.value = window.innerHeight * 0.9;
  }
  window.addEventListener('resize', onResize);

  window.proto = { setSpellLook, inkWarden, smokeBoss, slimeMobs, setMobs, damageEnemy, hero, enemies, boss, quest, player, setClass, spells, stats: () => stats, gainXp, dropItem, toggleInventory, refreshStats, useSkill, pointer, camera, setPreset, setLook, setQuality, renderer, obstacles,
    talk: talkToLumen, advance: () => dialog && advanceDialog(), cam, now: () => gameTime, aim: (k) => { aiming = k; }, drops, stance, hub, homePortal, riftPortal, travel, askTravel, openShop, openStash,
    sizes: () => Object.fromEntries(MODEL_IDS.map(id => [id, modelSize(id).size.toArray().map(v => +v.toFixed(2))])),
    moveTo: (x, z) => { hero.target = new THREE.Vector3(x, 0, z); },
    teleport: (x, z) => { hero.holder.position.set(x, 0, z); cam.focus.set(x, 1, z); } };
}
