// Four-StaRPG 3D tests A + B: "Moonlit Ruins".
// A = realistic: photo-scanned CC0 models (Poly Haven), image-based night lighting from a real HDRI sky,
//     shadows, fog, mist, glow and a film grade.
// B = ink & wash: the same scene redrawn by a post-process shader as ink lines, cross-hatching and a
//     watercolor wash on paper, with bright lights kept as spot color.
// 1 world unit = 1 meter (scanned models come in real size). North = -Z.

import * as THREE from 'three';
import { GLTFLoader } from '../lib3d/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from '../lib3d/jsm/loaders/RGBELoader.js';
import { mergeBufferGeometries } from '../lib3d/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from '../lib3d/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../lib3d/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from '../lib3d/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../lib3d/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from '../lib3d/jsm/postprocessing/Pass.js';

const params = new URLSearchParams(location.search);
const TEST_MODE = params.has('test');   // headless tests: drive frames with timers instead of the screen refresh

const PRESETS = {
  arpg: { pitch: 50, dist: 13, fov: 40 },
  low: { pitch: 17, dist: 8, fov: 38 },
  mid: { pitch: 36, dist: 11.5, fov: 36 },
  auto: { pitch: 26, dist: 9.5, fov: 36, auto: true },   // low while exploring, rises to ARPG height in a fight
  top: { pitch: 80, dist: 16, fov: 40 },
};
const HERO = { speed: 5.2, maxHp: 100, regen: 3 };
const SKILLS = {
  q: { cooldown: 0.4, lock: 0.26, damage: 14, range: 2.6 },
  w: { cooldown: 0.5, lock: 0.22, damage: 18, speed: 18, range: 16 },
  e: { cooldown: 1.1, lock: 0.24, distance: 5.5 },
  r: { cooldown: 3, lock: 0.35, damage: 12, radius: 5 },
};
const WISP = { hp: 30, alertRange: 8, orbitRange: 5.5, shotEvery: 2.2, orbSpeed: 6.5, orbDamage: 10, respawn: 8 };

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

function start() {
  document.getElementById('loading').remove();

  // ---------- renderer, scene, camera ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: TEST_MODE });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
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

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 160);
  const cam = { pitch: 50, dist: 13, yaw: 0, yawTarget: 0, zoom: 1, shake: 0, focus: new THREE.Vector3(), auto: false, combat: 0, orbitPitch: 0 };

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0x34446e, 0x0c0a08, 0.12));
  const moon = new THREE.DirectionalLight(0x9db4ff, 1.25);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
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
    object.position.set(x + off.x, (opts.y || 0) - box.min.y * scale, z + off.z);
    scene.add(object);
    if (opts.collide !== false) {
      const r = opts.radius ?? Math.max(size.x, size.z) * scale * 0.4;
      if (r > 0.15) obstacles.push({ x, z, r });
    }
    return object;
  }

  // ---------- ground: scanned forest floor, a mossy cobblestone plaza with soft edges ----------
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
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    new THREE.MeshStandardMaterial({ ...tiled(TEX.floor, 26, 26), color: 0x77776f, envMapIntensity: ENV_INTENSITY }),
  );
  ground.rotation.x = -Math.PI / 2;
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
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(8.5, 64),
    new THREE.MeshStandardMaterial({
      ...tiled(TEX.cobble, 8, 8), color: 0xb8b4aa, envMapIntensity: ENV_INTENSITY, transparent: true,
      alphaMap: new THREE.CanvasTexture(radialCanvas(256, [[0, '#fff'], [0.72, '#fff'], [1, '#000']])),
      polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false,
    }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.01;
  plaza.receiveShadow = true;
  scene.add(plaza);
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

  // ---------- ruins: mossy stone walls, broken columns, fallen blocks ----------
  const stone = (w, h, d) => new THREE.MeshStandardMaterial({
    ...tiled(TEX.wall, Math.max(w, d) / 2.2, h / 2.2), color: 0xa8a49a, envMapIntensity: ENV_INTENSITY,
  });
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
  function column(x, z, height) {
    const mat = new THREE.MeshStandardMaterial({ ...tiled(TEX.wall, 1.5, Math.max(1, height / 1.6)), color: 0x8e8e8a, envMapIntensity: ENV_INTENSITY });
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

  // north wall with the great door
  const doorWallZ = -10;
  brokenWall(-5.2, doorWallZ, 6, 4.2, 0);
  brokenWall(5.2, doorWallZ, 6, 3.4, 0);
  block(-1.9, 0, doorWallZ, 0.9, 5, 1.1, 0);
  block(1.9, 0, doorWallZ, 0.9, 5, 1.1, 0);
  block(0, 4.4, doorWallZ, 4.7, 0.9, 1.15, 0, false);
  place('large_castle_door', 0, doorWallZ + 0.1, { height: 4.3, radius: 0 });
  obstacles.push({ x: 0, z: doorWallZ, r: 1.4 });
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

  // the campfire, the warm heart of the scene
  const FIRE_POS = new THREE.Vector3(3.2, 0, 2.6);
  place('stone_fire_pit', FIRE_POS.x, FIRE_POS.z, { height: 0.45, radius: 0.9 });
  const fireLight = warmLight(FIRE_POS.x, 1.2, FIRE_POS.z, 5.5, 16, 0xff7a2a);
  fireLight.castShadow = false;

  place('treasure_chest', -3.2, -8.6, { height: 0.7, rot: 0.3 });
  place('Lantern_01', -4.4, -8.4, { height: 0.45, collide: false });
  warmLight(-4.4, 0.5, -8.4, 1.4, 6);

  // the wild around the ruins
  place('dead_tree_trunk', -11.5, 3, { scale: 1.4, rot: 0.6 });   // fallen logs
  place('dead_tree_trunk_02', 12, -8, { scale: 1.1, rot: 2.1 });
  place('dead_tree_trunk', 12.5, 7.5, { scale: 1.2, rot: 4 });
  place('tree_stump_01', -6.5, 10, { height: 0.8, rot: 1 });
  place('tree_stump_01', 9.5, 11, { height: 0.6, rot: 3 });
  place('boulder_01', -13, -8, { height: 2.2, rot: 1.2 });
  place('boulder_01', 6, 13, { height: 1.4, rot: 4 });
  place('rock_moss_set_01', 13, 2, { scale: 0.55, rot: 0.5 });
  place('rock_moss_set_02', -11, -13, { scale: 0.6, rot: 2 });
  place('rock_moss_set_01', -4, 13.5, { scale: 0.45, rot: 3 });
  place('rock_face_01', 16, -14, { height: 6, rot: -0.9, radius: 3 });
  place('rock_face_01', -17, -15, { height: 7, rot: 0.8, radius: 3 });
  place('dry_branches_medium_01', -5, 9, { height: 0.5, rot: 1, collide: false });
  place('dry_branches_medium_01', 8.5, -9, { height: 0.5, rot: 2.5, collide: false });

  function scatter(id, count, minR, maxR, hMin, hMax) {
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 20; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = minR + Math.random() * (maxR - minR);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) continue;
      place(id, x, z, { height: hMin + Math.random() * (hMax - hMin), rot: Math.random() * 6, collide: false });
      placed++;
    }
  }
  scatter('fern_02', 45, 8.5, 22, 0.5, 1.0);
  scatter('shrub_02', 10, 11, 22, 0.7, 1.2);

  // a wall of dark firs fading into the fog (code-built silhouettes: the scanned trees are film-sized)
  const firParts = [];
  for (let i = 0; i < 4; i++) {
    const r = 1.5 - i * 0.32;
    const cone = new THREE.ConeGeometry(r, 2.2, 7);
    cone.translate(0, 1.6 + i * 1.25, 0);
    firParts.push(cone);
  }
  const trunk = new THREE.CylinderGeometry(0.12, 0.18, 1.6, 6);
  trunk.translate(0, 0.8, 0);
  firParts.push(trunk);
  const firGeo = mergeBufferGeometries(firParts.map(g => g.toNonIndexed()));
  const firCount = 150;
  const firs = new THREE.InstancedMesh(firGeo, new THREE.MeshStandardMaterial({ color: 0x0d1712, roughness: 1, envMapIntensity: 0.2 }), firCount);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < firCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 23 + Math.random() * 20;
    const s = 1.2 + Math.random() * 1.4;
    m4.compose(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(s, s * (0.9 + Math.random() * 0.5), s));
    firs.setMatrixAt(i, m4);
  }
  scene.add(firs);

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
  [[-3, -6, 2.6], [5, 1, 3.4], [-6, 4, 2.2]].forEach(([x, z, w]) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, 16), new THREE.MeshBasicMaterial({
      map: beamTex, color: 0x9fb8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    mesh.position.set(x, 7, z);
    mesh.rotation.z = 0.45;   // slanted like the moonlight
    scene.add(mesh);
    beams.push(mesh);
  });

  // ---------- the wanderer: a code-built placeholder hero (your drawn or modeled hero replaces this) ----------
  const cloth = new THREE.MeshStandardMaterial({ color: 0x24232b, roughness: 0.95, envMapIntensity: 0.3 });
  const darkCloth = new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: 1, envMapIntensity: 0.2 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0x6e2a1d, roughness: 0.9, envMapIntensity: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 1, roughness: 0.28, envMapIntensity: 1.2 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.6, 3.2), toneMapped: false });

  const hero = { holder: new THREE.Group(), body: new THREE.Group(), hp: HERO.maxHp, target: null, lockUntil: 0, dodge: null, dead: false, swing: 0 };
  {
    const cloak = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.001, 0), new THREE.Vector2(0.44, 0.02), new THREE.Vector2(0.4, 0.45), new THREE.Vector2(0.31, 0.95),
      new THREE.Vector2(0.24, 1.22), new THREE.Vector2(0.15, 1.36), new THREE.Vector2(0.001, 1.38)], 20), cloth);
    cloak.scale.z = 0.8;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), cloth);
    hood.position.set(0, 1.5, -0.02);
    hood.scale.set(1, 1.15, 1.1);
    const hoodTip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 10), cloth);
    hoodTip.position.set(0, 1.62, -0.16);
    hoodTip.rotation.x = -1.1;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: 0x020203 }));
    face.position.set(0, 1.48, 0.2);
    const eyes = [-0.045, 0.045].map((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), eyeMat);
      e.position.set(ex, 1.5, 0.205);
      return e;
    });
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.03), scarfMat);
    scarf.geometry.translate(0, -0.35, 0);
    scarf.position.set(0.1, 1.34, -0.2);
    hero.scarf = scarf;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.6, 8), darkCloth);
    arm.position.set(0.32, 1.0, 0.05);
    arm.rotation.z = 0.25;
    // the sword hangs from a pivot at the hand so slashes swing it
    const swordPivot = new THREE.Group();
    swordPivot.position.set(0.38, 0.78, 0.12);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.012), steel);
    blade.position.y = -0.55;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.05), steel);
    guard.position.y = -0.06;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 6), darkCloth);
    grip.position.y = 0.03;
    swordPivot.add(blade, guard, grip);
    swordPivot.rotation.x = 0.35;
    hero.sword = swordPivot;
    hero.body.add(cloak, hood, hoodTip, face, ...eyes, scarf, arm, swordPivot);
    hero.body.traverse(o => { if (o.isMesh && o.material !== eyeMat) o.castShadow = true; });
    hero.body.traverse(o => o.layers.set(1));   // layer 1 = the hero, so HD-2D can draw him separately
    hero.holder.add(hero.body);
    hero.holder.position.set(0, 0, 3);
    hero.holder.rotation.y = Math.PI;
    scene.add(hero.holder);
  }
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
  const particlePoints = new THREE.Points(pGeo, pMat);
  particlePoints.frustumCulled = false;
  scene.add(particlePoints);
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i++) particles.push({ life: 0 });
  let nextParticle = 0;
  function emit(p) {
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
  const FIREFLY = [1.8, 2.4, 0.9];

  // ---------- reusable flash lights (fixed count avoids shader recompile stutter) ----------
  const flashLights = [];
  for (let i = 0; i < 3; i++) {
    const l = new THREE.PointLight(0x9fc4ff, 0, 8, 2);
    scene.add(l);
    flashLights.push({ light: l, busy: false, until: 0, from: 0, span: 1 });
  }
  function flashLight(x, y, z, color, intensity, seconds) {
    const f = flashLights.find(s => !s.busy && s.until < clock.elapsedTime);
    if (!f) return;
    f.light.color.setHex(color);
    f.light.position.set(x, y, z);
    Object.assign(f, { until: clock.elapsedTime + seconds, from: intensity, span: seconds });
  }

  // ---------- skill visuals ----------
  const fxMeshes = [];
  function addFx(mesh, life, grow, radius) {
    scene.add(mesh);
    fxMeshes.push({ mesh, life, maxLife: life, grow, radius });
  }
  function glowMat(color) {
    return new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  }
  function arcFx(x, z, angle) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.5, 28, 1, -Math.PI * 0.45, Math.PI * 0.9), glowMat([2.4, 2.8, 3.4]));
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = angle - Math.PI / 2;
    mesh.position.set(x, 0.95, z);
    addFx(mesh, 0.16, 0.25, 0);
  }
  function ringFx(x, z, radius, color) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), glowMat(color));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.1, z);
    mesh.scale.setScalar(0.3);
    addFx(mesh, 0.45, 0, radius);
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

  // ---------- wisps: restless spirits that circle the ruins and spit hex orbs ----------
  const glowTex = new THREE.CanvasTexture(radialCanvas(64, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]));
  const wispCore = glowMat(WISP_COL);
  const wisps = [];
  [[-6, -8], [8, -7], [-10, 6], [10, 8], [2, 15]].forEach(([x, z], i) => {
    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), wispCore);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(0.5, 1.4, 1.8),
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    halo.scale.setScalar(1.6);
    group.add(core, halo);
    group.position.set(x, 1.4, z);
    scene.add(group);
    wisps.push({ group, halo, anchor: new THREE.Vector3(x, 1.4, z), hp: WISP.hp, state: 'drift', seed: i * 1.7,
      nextShot: 0, deadUntil: 0, flashUntil: 0 });
  });
  const orbs = [];
  const orbMat = glowMat(HEX);
  const orbGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const bolts = [];
  const boltMat = glowMat(STAR);
  const boltGeo = new THREE.SphereGeometry(0.18, 10, 8);

  // ---------- overlay: damage numbers ----------
  const overlay = document.getElementById('overlay');
  const tmpV = new THREE.Vector3();
  function toScreen(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    return { x: (tmpV.x * 0.5 + 0.5) * window.innerWidth, y: (-tmpV.y * 0.5 + 0.5) * window.innerHeight };
  }
  const numbers = [];
  function damageNumber(x, y, z, amount, color = '#f1e3b5') {
    const el = document.createElement('div');
    el.className = 'dmg';
    el.textContent = amount;
    el.style.color = color;
    overlay.appendChild(el);
    numbers.push({ el, x, y, z, life: 0.8 });
  }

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
    return raycaster.ray.intersectPlane(groundPlane, hit) ? hit : null;
  }
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    mouseHeld = true;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    const p = cursorGround();
    if (p) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        emit({ x: p.x + Math.cos(a) * 0.3, y: 0.08, z: p.z + Math.sin(a) * 0.3, vx: Math.cos(a) * 0.7, vz: Math.sin(a) * 0.7,
          life: 0.35, size: 0.14, color: [1.4, 1.3, 0.9], drag: 3 });
      }
    }
  });
  // WoW-style camera: hold the right mouse button and drag to swing the camera around and tilt it
  let orbiting = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button === 2) orbiting = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('pointermove', (e) => {
    if (orbiting) {
      const dx = e.clientX - orbiting.x;
      const dy = e.clientY - orbiting.y;
      cam.yaw -= dx * 0.006;
      cam.yawTarget = cam.yaw;
      cam.orbitPitch = THREE.MathUtils.clamp(cam.orbitPitch + dy * 0.15, -25, 35);
      orbiting = { x: e.clientX, y: e.clientY };
      return;   // the cursor is steering the camera, not aiming
    }
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 2) orbiting = null;
    else mouseHeld = false;
  });
  window.addEventListener('blur', () => { mouseHeld = false; for (const k in keys) keys[k] = false; });
  const cooldowns = { q: 0, w: 0, e: 0, r: 0 };
  let buffered = null;   // a skill pressed while busy fires the moment the hero is free
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (SKILLS[k] && !e.repeat) buffered = { key: k, at: clock.elapsedTime };
    if (k === 'z') cam.yawTarget -= Math.PI / 2;
    if (k === 'c') cam.yawTarget += Math.PI / 2;
    if (k === 'h') document.getElementById('panel').style.display = document.getElementById('panel').style.display === 'none' ? '' : 'none';
    if (k === '1') setLook('real');
    if (k === '2') setLook('ink');
    if (k === '3') setLook('hd2d');
    if (k === '4') setLook('pixel');
    if (k === '5') setLook('hybrid');
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('wheel', (e) => {
    cam.zoom = THREE.MathUtils.clamp(cam.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.5, 1.8);
  }, { passive: true });

  // ---------- post-processing ----------
  const pixelRatio = renderer.getPixelRatio();
  const W = () => Math.floor(window.innerWidth * pixelRatio);
  const H = () => Math.floor(window.innerHeight * pixelRatio);

  // A: glow + film grade
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W(), H(), { type: THREE.HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.75, 0.6, 0.7));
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
  composer.addPass(grade);

  // B: ink & wash. Render the scene with depth, then redraw it on paper.
  const inkTarget = new THREE.WebGLRenderTarget(W(), H(), { type: THREE.HalfFloatType });
  inkTarget.depthTexture = new THREE.DepthTexture(W(), H());
  const inkQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: inkTarget.texture }, tDepth: { value: inkTarget.depthTexture },
      res: { value: new THREE.Vector2(W(), H()) }, near: { value: camera.near }, far: { value: camera.far }, time: { value: 0 },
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
      uniform float time;
      varying vec2 vUv;
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float depthAt(vec2 uv) {
        float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
        return (2.0 * near * far) / (far + near - z * (far - near));
      }
      vec3 tone(vec2 uv) { return toSRGB(clamp(texture2D(tColor, uv).rgb * 2.6, 0.0, 1.0)); }
      float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
      void main() {
        // wobble the lookup a little so lines feel hand-drawn, not machine-perfect
        vec2 wob = (vec2(noise(gl_FragCoord.xy * 0.05), noise(gl_FragCoord.yx * 0.05 + 7.0)) - 0.5) * 2.0 / res;
        vec2 uv = vUv + wob;
        vec2 px = 1.3 / res;
        float sky = step(0.99999, texture2D(tDepth, uv).x);
        vec3 col = tone(uv);
        float L = mix(luma(col), 0.92, sky);

        // outlines: where depth jumps (silhouettes) plus strong light/dark changes (interior detail)
        float d = depthAt(uv);
        float gx = depthAt(uv + vec2(px.x, 0.0)) - depthAt(uv - vec2(px.x, 0.0));
        float gy = depthAt(uv + vec2(0.0, px.y)) - depthAt(uv - vec2(0.0, px.y));
        float depthEdge = smoothstep(0.03, 0.09, length(vec2(gx, gy)) / d);
        float l00 = luma(tone(uv + vec2(-px.x, -px.y))), l10 = luma(tone(uv + vec2(0.0, -px.y))), l20 = luma(tone(uv + vec2(px.x, -px.y)));
        float l01 = luma(tone(uv + vec2(-px.x, 0.0))), l21 = luma(tone(uv + vec2(px.x, 0.0)));
        float l02 = luma(tone(uv + vec2(-px.x, px.y))), l12 = luma(tone(uv + vec2(0.0, px.y))), l22 = luma(tone(uv + vec2(px.x, px.y)));
        float sx = (l20 + 2.0 * l21 + l22) - (l00 + 2.0 * l01 + l02);
        float sy = (l02 + 2.0 * l12 + l22) - (l00 + 2.0 * l10 + l20);
        float lumaEdge = smoothstep(0.4, 0.8, length(vec2(sx, sy)));
        float ink = max(depthEdge, lumaEdge * 0.4) * (1.0 - sky);
        ink *= 0.7 + 0.3 * noise(gl_FragCoord.xy * 0.3);

        // cross-hatching gets denser as the tone gets darker
        vec2 p = gl_FragCoord.xy;
        float h1 = 1.0 - smoothstep(0.6, 1.4, mod(p.x + p.y, 7.0));
        float h2 = 1.0 - smoothstep(0.6, 1.4, mod(p.x - p.y, 7.0));
        float h3 = 1.0 - smoothstep(0.5, 1.2, mod(p.y, 4.0));
        float hatch = h1 * smoothstep(0.55, 0.35, L) + h2 * smoothstep(0.33, 0.16, L) + h3 * smoothstep(0.15, 0.05, L);
        hatch *= 0.6 + 0.4 * noise(p * 0.15);

        // paper and a watercolor wash of the scene's own colors, softened into a few tones
        float grain = noise(p * 0.9) * 0.05 + noise(p * 0.06) * 0.07;
        vec3 paper = vec3(0.93, 0.9, 0.82) - grain;
        float band = floor(L * 4.0 + 0.5) / 4.0;
        vec3 chroma = col / max(luma(col), 0.06);
        vec3 wash = mix(vec3(1.0), mix(vec3(band), clamp(chroma * band, 0.0, 1.2), 0.5), 0.5 * (1.0 - sky));
        vec3 c = paper * wash;

        // bright, saturated light (fire, lanterns, magic) stays as vivid spot color
        // judge "glowing" on the unboosted image, where fire is orange instead of blown out to white
        vec3 raw = toSRGB(clamp(texture2D(tColor, uv).rgb, 0.0, 1.0));
        float sat = max(raw.r, max(raw.g, raw.b)) - min(raw.r, min(raw.g, raw.b));
        float spot = smoothstep(0.25, 0.55, sat) * smoothstep(0.35, 0.75, max(raw.r, max(raw.g, raw.b))) * (1.0 - sky);
        col = mix(col, raw * 1.6, spot);
        vec3 inkColor = vec3(0.07, 0.075, 0.1);
        c = mix(c, inkColor, clamp(ink + hatch * 0.5, 0.0, 1.0) * (1.0 - spot));
        c = mix(c, col * 1.05, spot);
        c *= mix(0.78, 1.0, smoothstep(0.95, 0.4, length(vUv - 0.5)));   // aged edges
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  const INK_FOG = new THREE.Color(0x8d8a80);

  // C: HD-2D. The hero is rendered live into a tiny pixel image and stood in the world as a flat sprite
  // (the same pipeline your own drawn frames would use), with tilt-shift depth of field and strong glow.
  const SPRITE_W = 40;
  const SPRITE_H = 60;
  const spriteTarget = new THREE.WebGLRenderTarget(SPRITE_W, SPRITE_H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const spriteCam = new THREE.OrthographicCamera(-0.75, 0.75, 2.05, -0.2, 0.1, 20);
  spriteCam.layers.set(1);
  const heroSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTarget.texture, alphaTest: 0.5, fog: true, toneMapped: false }));
  heroSprite.center.set(0.5, 0.2 / 2.25);
  heroSprite.scale.set(1.5, 2.25, 1);
  heroSprite.visible = false;
  scene.add(heroSprite);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(radialCanvas(64, [[0, 'rgba(0,0,0,0.7)'], [1, 'rgba(0,0,0,0)']])), transparent: true, depthWrite: false,
  }));
  blob.rotation.x = -Math.PI / 2;
  blob.visible = false;
  scene.add(blob);
  function renderHeroSprite() {
    // look at the hero from the main camera's side, so turning and walking read correctly on the sprite
    const h = hero.holder.position;
    const dir = new THREE.Vector3().subVectors(camera.position, h).setY(0).normalize();
    spriteCam.position.set(h.x + dir.x * 6, 1.2, h.z + dir.z * 6);
    spriteCam.lookAt(h.x, 0.95, h.z);
    const bg = scene.background;
    const fog = scene.fog;
    scene.background = null;
    scene.fog = null;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(spriteTarget);
    renderer.clear();
    renderer.render(scene, spriteCam);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    scene.background = bg;
    scene.fog = fog;
    heroSprite.position.set(h.x, hero.body.position.y, h.z);
    blob.position.set(h.x, 0.03, h.z);
  }
  const hdTarget = new THREE.WebGLRenderTarget(W(), H(), { type: THREE.HalfFloatType });
  const hdBloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.1, 0.75, 0.55);
  const dofQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: inkTarget.texture }, tDepth: { value: inkTarget.depthTexture },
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

  // D: pixel-art 3D. The whole scene is rendered at a quarter of the resolution, its colors snapped to
  // a small palette with ordered dithering, edges outlined, then blown up with hard pixels.
  const PIXEL = 3;
  const pixTarget = new THREE.WebGLRenderTarget(Math.floor(window.innerWidth / PIXEL), Math.floor(window.innerHeight / PIXEL),
    { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  pixTarget.depthTexture = new THREE.DepthTexture(pixTarget.width, pixTarget.height);
  const pixQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: pixTarget.texture }, tDepth: { value: pixTarget.depthTexture },
      res: { value: new THREE.Vector2(pixTarget.width, pixTarget.height) }, near: { value: camera.near }, far: { value: camera.far },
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
        ivec2 p = ivec2(mod(floor(vUv * res), 4.0));
        int idx = p.x + p.y * 4;
        float bayer = 0.0;
        if (idx == 0) bayer = 0.0; else if (idx == 1) bayer = 8.0; else if (idx == 2) bayer = 2.0; else if (idx == 3) bayer = 10.0;
        else if (idx == 4) bayer = 12.0; else if (idx == 5) bayer = 4.0; else if (idx == 6) bayer = 14.0; else if (idx == 7) bayer = 6.0;
        else if (idx == 8) bayer = 3.0; else if (idx == 9) bayer = 11.0; else if (idx == 10) bayer = 1.0; else if (idx == 11) bayer = 9.0;
        else if (idx == 12) bayer = 15.0; else if (idx == 13) bayer = 7.0; else if (idx == 14) bayer = 13.0; else bayer = 5.0;
        float levels = 7.0;
        c = floor(c * levels + bayer / 16.0) / levels;
        c *= vec3(0.92, 0.96, 1.08);                       // cool night tint
        c = mix(c, c * 0.45, edge);
        c *= mix(0.6, 1.0, smoothstep(0.95, 0.35, length(vUv - 0.5)));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));

  // ---------- panel buttons ----------
  const settings = { look: 'real' };
  function setLook(look) {
    settings.look = look;
    const ink = look === 'ink';
    const hd2d = look === 'hd2d';
    // in ink, distance fades to paper instead of night (like atmospheric perspective in a drawing)
    scene.fog.color.copy(ink ? INK_FOG : NIGHT_FOG);
    scene.background.copy(ink ? INK_FOG : NIGHT_FOG);
    for (const m of mists) m.mesh.visible = !ink;
    for (const b of beams) b.visible = !ink;
    // in HD-2D the 3D hero is hidden from the main camera and shown as the pixel sprite instead
    if (hd2d) camera.layers.disable(1); else camera.layers.enable(1);
    heroSprite.visible = blob.visible = hd2d;
    if (hd2d) setPreset('low');
    if (look === 'hybrid' && !cam.auto) setPreset('auto');
    document.querySelectorAll('[data-look]').forEach(b => b.classList.toggle('on', b.dataset.look === look));
  }
  function setPreset(name) {
    Object.assign(cam, { auto: false }, PRESETS[name]);
    camera.fov = PRESETS[name].fov;
    camera.updateProjectionMatrix();
    document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('on', b.dataset.preset === name));
  }
  document.querySelectorAll('[data-look]').forEach(b => b.addEventListener('click', () => setLook(b.dataset.look)));
  document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => setPreset(b.dataset.preset)));
  document.getElementById('panel').addEventListener('pointerdown', e => e.stopPropagation());
  setPreset('auto');
  setLook(['real', 'ink', 'hd2d', 'pixel'].includes(params.get('look')) ? params.get('look') : 'hybrid');

  // ---------- combat ----------
  let hitStopUntil = 0;
  function damageWisp(w, amount) {
    if (w.state === 'dead') return;
    w.hp -= amount;
    const p = w.group.position;
    damageNumber(p.x, p.y + 0.6, p.z, amount);
    burst(p.x, p.y, p.z, 10, WISP_COL, { speed: 3, life: 0.35, size: 0.16 });
    w.flashUntil = clock.elapsedTime + 0.08;
    w.state = 'alert';
    if (w.hp <= 0) {
      w.state = 'dead';
      w.deadUntil = clock.elapsedTime + WISP.respawn;
      w.group.visible = false;
      burst(p.x, p.y, p.z, 45, WISP_COL, { speed: 5, life: 1.0, size: 0.24, gravity: 1.5, up: 1.5 });
      flashLight(p.x, p.y, p.z, 0x8fe0ff, 5, 0.4);
    }
  }
  function damageHero(amount) {
    if (hero.dead || (hero.dodge && hero.dodge.until > clock.elapsedTime)) return;
    hero.hp -= amount;
    const p = hero.holder.position;
    damageNumber(p.x, 2.0, p.z, amount, '#e8735f');
    cam.shake = Math.max(cam.shake, 0.18);
    burst(p.x, 1.1, p.z, 14, HEX, { speed: 3, life: 0.4, size: 0.18 });
    if (hero.hp <= 0) {
      hero.hp = 0;
      hero.dead = true;
      hero.target = null;
      setTimeout(() => {
        hero.dead = false;
        hero.hp = HERO.maxHp;
        hero.holder.position.set(0, 0, 3);
        hero.body.rotation.set(0, 0, 0);
      }, 2200);
    }
  }
  function useSkill(key) {
    const skill = SKILLS[key];
    const now = clock.elapsedTime;
    if (hero.dead || cooldowns[key] > now || hero.lockUntil > now) return false;
    const aim = cursorGround();
    if (!aim) return false;
    const p = hero.holder.position;
    const angle = Math.atan2(aim.x - p.x, aim.z - p.z);
    hero.holder.rotation.y = angle;
    hero.target = null;
    cooldowns[key] = now + skill.cooldown;
    hero.lockUntil = now + skill.lock;
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    if (key === 'q') {
      hero.swing = 1;
      arcFx(p.x + dirX * 0.3, p.z + dirZ * 0.3, angle);
      let hits = 0;
      for (const w of wisps) {
        if (w.state === 'dead') continue;
        const ex = w.group.position.x - p.x;
        const ez = w.group.position.z - p.z;
        const d = Math.hypot(ex, ez);
        if (d < skill.range && (ex * dirX + ez * dirZ) / (d || 1) > -0.1) {
          damageWisp(w, skill.damage + Math.round(Math.random() * 4));
          hits++;
        }
      }
      // slashing an orb out of the air destroys it (skill expression!)
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i].mesh.position;
        if (Math.hypot(o.x - p.x, o.z - p.z) < skill.range) {
          burst(o.x, o.y, o.z, 16, HEX, { speed: 3, life: 0.35, size: 0.16 });
          scene.remove(orbs[i].mesh);
          orbs.splice(i, 1);
          hits++;
        }
      }
      if (hits) {
        hitStopUntil = performance.now() + 50;
        cam.shake = Math.max(cam.shake, 0.1);
      }
    } else if (key === 'w') {
      const mesh = new THREE.Mesh(boltGeo, boltMat);
      mesh.position.set(p.x + dirX * 0.6, 1.2, p.z + dirZ * 0.6);
      scene.add(mesh);
      bolts.push({ mesh, vx: dirX * skill.speed, vz: dirZ * skill.speed, travelled: 0 });
      flashLight(mesh.position.x, 1.3, mesh.position.z, 0x9fc4ff, 3, 0.15);
    } else if (key === 'e') {
      hero.dodge = { vx: dirX * skill.distance / skill.lock, vz: dirZ * skill.distance / skill.lock, until: now + skill.lock };
    } else if (key === 'r') {
      ringFx(p.x, p.z, skill.radius, [1.2, 2.4, 4]);
      for (let i = 0; i < 70; i++) {
        const a = (i / 70) * Math.PI * 2;
        const s = 7 + Math.random() * 4;
        emit({ x: p.x, y: 0.4 + Math.random() * 0.8, z: p.z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: Math.random(),
          life: 0.5, size: 0.26, color: STAR, drag: 4 });
      }
      flashLight(p.x, 1.5, p.z, 0x7fb4ff, 6, 0.35);
      cam.shake = Math.max(cam.shake, 0.1);
      for (const w of wisps) {
        if (w.state !== 'dead' && Math.hypot(w.group.position.x - p.x, w.group.position.z - p.z) < skill.radius) {
          damageWisp(w, skill.damage + Math.round(Math.random() * 3));
        }
      }
    }
    return true;
  }

  // ---------- movement helpers ----------
  function pushOut(pos, radius) {
    for (const o of obstacles) {
      const dx = pos.x - o.x;
      const dz = pos.z - o.z;
      const d = Math.hypot(dx, dz);
      const min = o.r + radius;
      if (d < min && d > 0.0001) {
        pos.x = o.x + (dx / d) * min;
        pos.z = o.z + (dz / d) * min;
      }
    }
    pos.x = THREE.MathUtils.clamp(pos.x, -20, 20);
    pos.z = THREE.MathUtils.clamp(pos.z, -20, 20);
  }
  function turnTowards(obj, angle, dt, rate = 14) {
    let diff = angle - obj.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    obj.rotation.y += diff * Math.min(1, rate * dt);
  }

  // ---------- per-frame update ----------
  const clock = new THREE.Clock();
  let gameTime = 0;
  let lastEmber = 0;
  let lastFirefly = 0;

  function update(dt) {
    gameTime += dt;
    const now = clock.elapsedTime;
    const hp = hero.holder.position;
    let moving = false;

    // hero
    if (!hero.dead) {
      if (buffered && now - buffered.at > 0.25) buffered = null;
      if (buffered && useSkill(buffered.key)) buffered = null;
      if (mouseHeld && hero.lockUntil <= now) {
        const p = cursorGround();
        if (p) hero.target = p;
      }
      if (hero.dodge && hero.dodge.until > now) {
        hp.x += hero.dodge.vx * dt;
        hp.z += hero.dodge.vz * dt;
        emit({ x: hp.x, y: 0.4 + Math.random() * 0.8, z: hp.z, vx: (Math.random() - 0.5), vy: 0.3, vz: (Math.random() - 0.5),
          life: 0.4, size: 0.3, color: [0.5, 0.9, 1.3], drag: 2 });
        moving = true;
      } else if (hero.target && hero.lockUntil <= now) {
        const dx = hero.target.x - hp.x;
        const dz = hero.target.z - hp.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.12) {
          hero.target = null;
        } else {
          const step = Math.min(d, HERO.speed * dt);
          hp.x += (dx / d) * step;
          hp.z += (dz / d) * step;
          turnTowards(hero.holder, Math.atan2(dx, dz), dt);
          moving = true;
        }
      }
      pushOut(hp, 0.4);
      hero.hp = Math.min(HERO.maxHp, hero.hp + HERO.regen * dt);
    }
    // procedural animation: stride bob, lean, cloak and scarf sway, sword swing, collapse on death
    const stride = moving ? gameTime * 11 : 0;
    hero.body.position.y = moving ? Math.abs(Math.sin(stride)) * 0.06 : Math.sin(gameTime * 2) * 0.01;
    hero.body.rotation.x = THREE.MathUtils.lerp(hero.body.rotation.x, hero.dead ? -1.4 : (moving ? 0.14 : 0), Math.min(1, dt * 10));
    hero.body.rotation.z = moving ? Math.sin(stride) * 0.04 : 0;
    hero.scarf.rotation.x = -0.25 - (moving ? 0.6 + Math.sin(gameTime * 9) * 0.15 : Math.sin(gameTime * 1.5) * 0.05);
    if (hero.swing > 0) {
      hero.swing = Math.max(0, hero.swing - dt * 5.5);
      const t = 1 - hero.swing;
      hero.sword.rotation.set(-1.3, -1.8 + t * 3.6, 0);
    } else {
      hero.sword.rotation.x = THREE.MathUtils.lerp(hero.sword.rotation.x, 0.35, Math.min(1, dt * 8));
      hero.sword.rotation.y = THREE.MathUtils.lerp(hero.sword.rotation.y, 0, Math.min(1, dt * 8));
    }
    heroLight.position.set(hp.x + Math.sin(hero.holder.rotation.y) * 0.3, 1.5, hp.z + Math.cos(hero.holder.rotation.y) * 0.3);

    // wisps
    for (const w of wisps) {
      const g = w.group.position;
      if (w.state === 'dead') {
        if (now > w.deadUntil) {
          w.state = 'drift';
          w.hp = WISP.hp;
          g.copy(w.anchor);
          w.group.visible = true;
          burst(g.x, g.y, g.z, 25, WISP_COL, { speed: 2, life: 0.8, size: 0.2, gravity: 0.5 });
        }
        continue;
      }
      const dx = hp.x - g.x;
      const dz = hp.z - g.z;
      const d = Math.hypot(dx, dz);
      if (w.state === 'drift') {
        g.x = w.anchor.x + Math.sin(gameTime * 0.5 + w.seed) * 2;
        g.z = w.anchor.z + Math.cos(gameTime * 0.37 + w.seed) * 2;
        if (d < WISP.alertRange && !hero.dead) w.state = 'alert';
      } else {
        // circle the hero at range, then fire a slow orb you can dodge or slash
        const angle = Math.atan2(g.z - hp.z, g.x - hp.x) + dt * 0.6;
        const want = new THREE.Vector3(hp.x + Math.cos(angle) * WISP.orbitRange, 1.4, hp.z + Math.sin(angle) * WISP.orbitRange);
        g.lerp(want, Math.min(1, dt * 1.6));
        if (now > w.nextShot && !hero.dead) {
          w.nextShot = now + WISP.shotEvery + Math.random();
          const mesh = new THREE.Mesh(orbGeo, orbMat);
          mesh.position.copy(g);
          scene.add(mesh);
          orbs.push({ mesh, vx: (dx / d) * WISP.orbSpeed, vz: (dz / d) * WISP.orbSpeed, life: 4 });
        }
        if (d > WISP.alertRange * 1.8) w.state = 'drift';
      }
      g.y = 1.4 + Math.sin(gameTime * 2.3 + w.seed) * 0.25;
      w.halo.material.opacity = now < w.flashUntil ? 1 : 0.75 + Math.sin(gameTime * 6 + w.seed) * 0.2;
      if (Math.random() < 0.6) {
        emit({ x: g.x, y: g.y, z: g.z, vx: (Math.random() - 0.5) * 0.5, vy: -0.2, vz: (Math.random() - 0.5) * 0.5,
          life: 0.9, size: 0.14, grow: -0.1, color: WISP_COL, drag: 1 });
      }
    }

    // hex orbs
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const op = o.mesh.position;
      op.x += o.vx * dt;
      op.z += o.vz * dt;
      op.y += (1.0 - op.y) * dt * 2;
      o.life -= dt;
      emit({ x: op.x, y: op.y, z: op.z, vx: 0, vy: 0.2, vz: 0, life: 0.4, size: 0.2, grow: -0.15, color: HEX });
      let gone = o.life <= 0 || obstacles.some(ob => Math.hypot(ob.x - op.x, ob.z - op.z) < ob.r);
      if (!gone && Math.hypot(op.x - hp.x, op.z - hp.z) < 0.55 && !hero.dead) {
        damageHero(WISP.orbDamage);
        gone = true;
      }
      if (gone) {
        burst(op.x, op.y, op.z, 12, HEX, { speed: 2.5, life: 0.35, size: 0.16 });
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
      let hit = b.travelled > SKILLS.w.range || obstacles.some(ob => Math.hypot(ob.x - bp.x, ob.z - bp.z) < ob.r);
      for (const w of wisps) {
        if (!hit && w.state !== 'dead' && Math.hypot(w.group.position.x - bp.x, w.group.position.z - bp.z) < 0.9) {
          damageWisp(w, SKILLS.w.damage + Math.round(Math.random() * 6));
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
      const d = 6 + Math.random() * 14;
      emit({ x: Math.cos(a) * d, y: 0.3 + Math.random() * 1.6, z: Math.sin(a) * d, vx: (Math.random() - 0.5) * 0.3,
        vz: (Math.random() - 0.5) * 0.3, life: 4, size: 0.09, color: FIREFLY, wobble: 0.7 });
    }
    for (const m of mists) {
      m.tex.offset.x += m.vx * dt * 10;
      m.tex.offset.y += m.vy * dt * 10;
    }
    for (const b of beams) b.rotation.y = Math.atan2(camera.position.x - b.position.x, camera.position.z - b.position.z);

    updateParticles(dt, gameTime);
    updateFx(dt);
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      n.life -= dt;
      n.y += dt * 1.2;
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
    cam.yaw += (cam.yawTarget - cam.yaw) * Math.min(1, dt * 8);
    cam.focus.lerp(new THREE.Vector3(hp.x, 1.0, hp.z), Math.min(1, dt * 9));
    // auto camera: low and cinematic while exploring, rises to a tactical view when something is hunting you
    let pitchDeg = cam.pitch;
    let baseDist = cam.dist;
    if (cam.auto) {
      const engaged = orbs.length > 0 || wisps.some(w => w.state === 'alert' && w.group.position.distanceTo(hp) < 14);
      cam.combat += ((engaged ? 1 : 0) - cam.combat) * Math.min(1, dt * (engaged ? 2.5 : 0.7));   // rise fast, settle slowly
      pitchDeg = THREE.MathUtils.lerp(26, 50, cam.combat);
      baseDist = THREE.MathUtils.lerp(9.5, 13.5, cam.combat);
    }
    const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(pitchDeg + cam.orbitPitch, 10, 85));
    const dist = baseDist * cam.zoom;
    camera.position.set(
      cam.focus.x + Math.sin(cam.yaw) * Math.cos(pitch) * dist,
      cam.focus.y + Math.sin(pitch) * dist,
      cam.focus.z + Math.cos(cam.yaw) * Math.cos(pitch) * dist,
    );
    camera.lookAt(cam.focus);
    if (cam.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * cam.shake;
      camera.position.y += (Math.random() - 0.5) * cam.shake;
      cam.shake = Math.max(0, cam.shake - dt * 1.2);
    }
    moon.position.set(hp.x - 12, 24, hp.z - 14);   // shadows follow the hero so they stay crisp nearby
    moon.target.position.set(hp.x, 0, hp.z);

    // HUD
    document.getElementById('lifeFill').style.height = (hero.hp / HERO.maxHp) * 100 + '%';
    document.querySelectorAll('.slot').forEach((el) => {
      const k = el.dataset.skill;
      el.querySelector('.cd').style.height = (Math.max(0, cooldowns[k] - now) / SKILLS[k].cooldown) * 100 + '%';
    });
  }

  // every light also lights layer 1, where the hero lives
  scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });

  // ---------- main loop ----------
  const fpsEl = document.getElementById('fps');
  let frames = 0;
  let fpsAt = performance.now();
  function frame() {
    const real = Math.min(clock.getDelta(), 0.05);
    const dt = performance.now() < hitStopUntil ? 0 : real;   // hit-stop: freeze for a split second on impact
    update(dt);
    if (settings.look === 'ink') {
      renderer.setRenderTarget(inkTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      inkQuad.render(renderer);
    } else if (settings.look === 'hd2d' || settings.look === 'hybrid') {
      if (settings.look === 'hd2d') renderHeroSprite();
      dofQuad.material.uniforms.strength.value = settings.look === 'hd2d' ? 1 : 0.45;
      hdBloom.strength = settings.look === 'hd2d' ? 1.1 : 0.85;
      renderer.setRenderTarget(inkTarget);
      renderer.render(scene, camera);
      dofQuad.material.uniforms.focus.value = camera.position.distanceTo(hero.holder.position);
      renderer.setRenderTarget(hdTarget);
      dofQuad.render(renderer);
      hdBloom.render(renderer, null, hdTarget);
      renderer.setRenderTarget(null);
      grade.material.uniforms.tDiffuse.value = hdTarget.texture;
      grade.material.uniforms.time.value = gameTime % 100;
      gradeQuad.render(renderer);
    } else if (settings.look === 'pixel') {
      renderer.setRenderTarget(pixTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      pixQuad.render(renderer);
    } else {
      grade.uniforms.time.value = gameTime % 100;
      composer.render();
    }
    frames++;
    if (performance.now() - fpsAt > 1000) {
      fpsEl.textContent = frames + ' fps';
      frames = 0;
      fpsAt = performance.now();
    }
  }
  if (TEST_MODE) {
    (function loop() { if (!window.__stop) { frame(); setTimeout(loop, 16); } })();
  } else {
    renderer.setAnimationLoop(frame);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    inkTarget.setSize(W(), H());
    inkQuad.material.uniforms.res.value.set(W(), H());
    hdTarget.setSize(W(), H());
    hdBloom.setSize(window.innerWidth, window.innerHeight);
    dofQuad.material.uniforms.res.value.set(W(), H());
    pixTarget.setSize(Math.floor(window.innerWidth / PIXEL), Math.floor(window.innerHeight / PIXEL));
    pixQuad.material.uniforms.res.value.set(pixTarget.width, pixTarget.height);
    pMat.uniforms.scale.value = window.innerHeight * 0.9;
  });

  window.proto = { hero, wisps, useSkill, pointer, camera, setPreset, setLook, renderer, obstacles,
    sizes: () => Object.fromEntries(MODEL_IDS.map(id => [id, modelSize(id).size.toArray().map(v => +v.toFixed(2))])),
    moveTo: (x, z) => { hero.target = new THREE.Vector3(x, 0, z); } };
}
