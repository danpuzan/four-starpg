// The hub town (Dan 12/09): dark, wet, starlit brick; four star portals; a merchant and a stash.
// Built from Poly Haven CC0 scans (brick_pavement, castle_brick_07, castle_wall_slates, the props) plus simple shapes.
// Layout and tuning: data/hub.js. main.js handles walking, the portals' travel and the shop / stash panels.
import * as THREE from 'three';
import { GLTFLoader } from '../lib3d/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from '../lib3d/jsm/loaders/DRACOLoader.js';
import { glowMat } from './gfx.js';
import { HUB, PORTALS, NPCS, BUILDINGS, KIT, PROPS, LANTERNS, BRAZIERS, BANNERS, RUINS_HOME_PORTAL, TERRACE, SKYLINE, STALLS, WELL }
  from './data/hub.js';

// the hub loads its own art in the background (its own loaders: main.js's loading manager starts the game when its
// list is done, so nothing may be added to it later)
const loader = new GLTFLoader();
// the building kit is Draco-compressed (tools/blender/hubkit.py): 1.6 MB instead of ~14
const draco = new DRACOLoader();
draco.setDecoderPath('../lib3d/jsm/libs/draco/gltf/');
loader.setDRACOLoader(draco);
const texLoader = new THREE.TextureLoader();
function pbr(name) {
  const set = {
    map: texLoader.load(`textures/${name}_diff_1k.jpg`),
    normalMap: texLoader.load(`textures/${name}_nor_gl_1k.jpg`),
    roughnessMap: texLoader.load(`textures/${name}_rough_1k.jpg`),
  };
  set.map.encoding = THREE.sRGBEncoding;
  for (const t of Object.values(set)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  return set;
}

// small textures drawn in code
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
let soft = null;
const softTex = () => soft || (soft = canvasTex(64, 64, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
}));
// the hub's banner: midnight-blue cloth, a gold four-point star, a gold hem and a swallowtail
const bannerTex = () => canvasTex(128, 300, (g, w, h) => {
  g.fillStyle = '#141a3a';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) {   // weave
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1, 3);
  }
  g.strokeStyle = '#c9a24a';
  g.lineWidth = 5;
  g.strokeRect(6, 6, w - 12, h - 40);
  const cx = w / 2;
  const cy = h * 0.42;
  g.fillStyle = '#e6c46a';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 42 : 11;
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.clearRect(cx - 22, h - 26, 44, 26);   // swallowtail notch
  g.fillStyle = 'rgba(0,0,0,0)';
});
// a pool of window light: bright at the wall, fanning out and fading over the street
const spillTex = () => canvasTex(64, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, 0, 2, w / 2, 0, h);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
// ground decals drawn in code: cracks, fallen leaves, a soft blob for mud
const crackTex = () => canvasTex(128, 128, (g, w) => {
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  for (let k = 0; k < 3; k++) {
    let x = w / 2;
    let y = w / 2;
    g.lineWidth = 2.2 - k * 0.5;
    g.beginPath();
    g.moveTo(x, y);
    let a = Math.random() * 6.3;
    for (let i = 0; i < 14; i++) {
      a += (Math.random() - 0.5) * 1.1;
      x += Math.cos(a) * 5;
      y += Math.sin(a) * 5;
      g.lineTo(x, y);
    }
    g.stroke();
  }
});
const leavesTex = () => canvasTex(128, 128, (g, w) => {
  for (let i = 0; i < 40; i++) {
    const x = w / 2 + (Math.random() - 0.5) * w * 0.8 * Math.random();
    const y = w / 2 + (Math.random() - 0.5) * w * 0.8 * Math.random();
    g.fillStyle = ['#5a3a1a', '#6e4a20', '#3c2a14', '#7a5a28'][i % 4];
    g.save();
    g.translate(x, y);
    g.rotate(Math.random() * 6.3);
    g.beginPath();
    g.ellipse(0, 0, 4 + Math.random() * 3, 2, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
});
// dark, soft-edged band: grime and damp where a wall meets the street
const grimeTex = () => canvasTex(16, 64, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});

const C = HUB.center;
const abs = ([x, z]) => [C.x + x, C.z + z];

// Wet stone: the whole surface gets a damp sheen, and puddles (a noise pattern in world space) are dark, flat and
// nearly mirror-smooth, so the moon, the lanterns and the portals shine in them.
// occ (optional): main.js's see-through uniforms; tall parts standing between the camera and the hero (south of him,
// within ~9 m to either side) are dithered away, the same cutaway the forest uses, so houses never hide you
function wetten(mat, key, { sheen = 0.35, puddles = 0.6, scale = 0.16, streaks = false } = {}, occ = null) {
  mat.customProgramCacheKey = () => 'wet-' + key + (occ ? '-cut' : '');
  mat.onBeforeCompile = (sh) => {
    if (occ) {
      sh.uniforms.occHero = occ.occHero;
      sh.uniforms.occRadius = occ.occRadius;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 occHero;\nuniform float occRadius;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if (occRadius > 0.0) {
            float toward = vWetPos.z - occHero.z;
            float cut = smoothstep(0.8, 2.6, toward) * smoothstep(19.0, 14.0, toward)
              * smoothstep(10.0, 6.5, abs(vWetPos.x - occHero.x)) * smoothstep(1.3, 2.2, vWetPos.y) * 0.94;
            vec2 p4 = mod(floor(gl_FragCoord.xy), 4.0);
            vec2 a2 = mod(p4, 2.0);
            vec2 b2 = floor(p4 / 2.0);
            float bayer = 4.0 * mod(2.0 * a2.x + 3.0 * a2.y, 4.0) + mod(2.0 * b2.x + 3.0 * b2.y, 4.0);
            if (cut > (bayer + 0.5) / 16.0) discard;
          }`);
    }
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
        float puddle = smoothstep(${(1 - puddles * 0.5).toFixed(2)}, ${(1.22 - puddles * 0.5).toFixed(2)}, wetFbm(vWetPos.xz * ${scale.toFixed(3)}));
        puddle *= puddle;   // soft shores, no bright rim where the water starts
        diffuseColor.rgb *= mix(0.78, 0.42, puddle);   // wet stone is darker, standing water darker still
        // each brick a shade different (noise at brick size), so a wall or street never reads as one flat colour
        diffuseColor.rgb *= mix(0.88, 1.1, wetNoise(vec2(vWetPos.x + vWetPos.z, vWetPos.y * 2.2 + vWetPos.z * 0.7) * 3.4));
        ${streaks ? `// rain streaks: darker, glossier runs down the wall
        float streak = smoothstep(0.58, 0.85, wetNoise(vec2((vWetPos.x + vWetPos.z) * 5.5, vWetPos.y * 0.3)));
        diffuseColor.rgb *= 1.0 - streak * 0.22;` : 'float streak = 0.0;'}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * (1.0 - ${sheen.toFixed(2)}) * (1.0 - streak * 0.3), 0.04, puddle);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, geometryNormal, puddle));   // water lies flat over the bricks`);
  };
  return mat;
}

// The street, made deep and varied (Dan 12/09: "the floor looks too flat, not detailed ... runescape-y rather than
// PoE/Ocarina"): parallax occlusion mapping from the scan's height map lifts every brick out of its mortar as the
// camera moves; the mortar collects dirt and moss; large patches of the street change to old cobbles; a slow, large
// colour variation breaks the tiling. Applied on top of wetten() (the floor is a flat plane: tangent space = world).
const STREET = 'cobblestone_large_01';   // the street's scan (Poly Haven CC0, with height and AO maps)
function streetDetail(mat, repeat) {
  const lin = (f) => {
    const t = texLoader.load(`textures/${f}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.copy(repeat);
    return t;
  };
  const disp = lin(`${STREET}_disp_1k.jpg`);
  const ao = lin(`${STREET}_ao_1k.jpg`);
  const cobble = texLoader.load('textures/brick_pavement_diff_1k.jpg');   // relaid patches
  cobble.encoding = THREE.sRGBEncoding;
  cobble.wrapS = cobble.wrapT = THREE.RepeatWrapping;
  const wet = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'street';
  mat.onBeforeCompile = (sh) => {
    wet(sh);
    sh.uniforms.dispMap = { value: disp };
    sh.uniforms.aoStreet = { value: ao };
    sh.uniforms.cobbleMap = { value: cobble };
    const pom = (chunk) => THREE.ShaderChunk[chunk].replace(/vUv/g, 'pomUv');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D dispMap;
        uniform sampler2D aoStreet;
        uniform sampler2D cobbleMap;
        vec2 pomUv;
        float streetH(vec2 uv) { return texture2D(dispMap, uv).r; }
        // steep parallax with a linear refine: march the view ray down into the height field
        vec2 parallaxUv(vec2 uv, vec3 V) {
          const int N = 16;
          float layer = 1.0 / float(N);
          vec2 P = V.xy / max(V.z, 0.3) * 0.04;
          vec2 d = P * layer;
          float depth = 0.0;
          vec2 cur = uv;
          float h = 1.0 - streetH(cur);
          for (int i = 0; i < N; i++) {
            if (depth >= h) break;
            cur -= d;
            h = 1.0 - streetH(cur);
            depth += layer;
          }
          vec2 prev = cur + d;
          float after = h - depth;
          float before = (1.0 - streetH(prev)) - depth + layer;
          return mix(cur, prev, after / (after - before + 1e-5));
        }`)
      .replace('void main() {', `void main() {
        vec3 Vw = normalize(cameraPosition - vWetPos);
        pomUv = parallaxUv(vUv, vec3(Vw.x, -Vw.z, Vw.y));`)
      .replace('#include <map_fragment>', pom('map_fragment') + `
        float hgt = streetH(pomUv);
        float mortar = smoothstep(0.42, 0.12, hgt);
        // patches of old cobbles where the bricks were relaid long ago
        float patchy = smoothstep(0.55, 0.7, wetFbm(vWetPos.xz * 0.07 + 13.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(cobbleMap, vWetPos.xz * 0.45).rgb * 0.62, patchy);
        // big slow colour drift, then dirt and moss settling in the mortar, then the scan's own crevice shadows
        diffuseColor.rgb *= mix(0.72, 1.12, wetFbm(vWetPos.xz * 0.045));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.58, 0.42), mortar * 0.7 * (1.0 - patchy));
        diffuseColor.rgb *= mix(1.0, texture2D(aoStreet, pomUv).r, 0.8 * (1.0 - patchy));`)
      .replace('#include <normal_fragment_maps>', pom('normal_fragment_maps'))
      .replace('#include <clearcoat_normal_fragment_maps>', pom('clearcoat_normal_fragment_maps'))
      .replace('#include <roughnessmap_fragment>', pom('roughnessmap_fragment') + `
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.55, mortar);   // the mortar holds the water`)
      // the water film: thicker and glassier in the mortar and puddles, a thin sheen on the brick tops
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat *= mix(0.65, 1.0, max(mortar, puddle));
        material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.04, max(mortar * 0.6, puddle));`);
  };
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
  // a simple stone frame until the building kit has loaded; then useArch() swaps in the carved arch
  const stone = new THREE.Group();
  g.add(stone);
  const pillarGeo = boxUV(new THREE.BoxGeometry(0.9, 4.4, 0.9), 0.9, 4.4, 0.9, 1.6);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(pillarGeo, mats.wall);
    p.position.set(s * 1.9, 2.2, 0);
    stone.add(p);
  }
  const lintel = new THREE.Mesh(boxUV(new THREE.BoxGeometry(4.9, 0.9, 1.0), 4.9, 0.9, 1.0, 1.6), mats.wall);
  lintel.position.y = 4.65;
  stone.add(lintel);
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
  for (const s of [-1, 1]) obstacles.push({ x: x + right.x * s * 2.05, z: z + right.z * s * 2.05, r: 0.7 });
  return {
    group: g,
    veil,
    update(t) {
      veil.material.uniforms.uTime.value = t;
      gem.rotation.y = t * 0.8;
    },
    // the kit's carved arch: wider and taller, so the veil grows to fill it and the gem moves up to the keystone
    useArch(arch) {
      stone.clear();
      stone.add(shadows(arch));
      veil.geometry.dispose();
      veil.geometry = new THREE.PlaneGeometry(3.15, 5.4);
      veil.position.y = 3.05;
      gem.position.set(0, 6.95, 0.62);
    },
  };
}

export function createHub({ scene, tex, models, obstacles, occ }) {
  // ---- materials (Poly Haven CC0 scans) ----
  // the street: big irregular stone blocks (Dan's PoE reference: large, uneven slabs), patched with brick here and there
  const floorMaps = pbr(STREET);
  for (const t of Object.values(floorMaps)) t.repeat.set(15, 15);
  // sky reflections kept low like the first map's (0.16) so the night stays dark; the wet floor a little more,
  // and its puddles reflect the lanterns and the portals through their low roughness
  // the stones themselves only slightly damp (an all-over sheen just mirrors the grey sky); the shine lives in the puddles
  // rained on (Dan 12/09: "a slight rained-on shine to each brick"): a clear-coat water film over the stone that follows
  // every brick's shape, so lamps and braziers glint off each one while the stone under it stays matte
  const ground = wetten(new THREE.MeshPhysicalMaterial({ ...floorMaps, color: 0x66625c, envMapIntensity: 0.22,
    normalScale: new THREE.Vector2(2.2, 2.2), clearcoat: 0.32, clearcoatRoughness: 0.24,
    clearcoatNormalMap: floorMaps.normalMap, clearcoatNormalScale: new THREE.Vector2(1.8, 1.8) }), 'floor',
    { sheen: 0.1, puddles: 0.5, scale: 0.42 });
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
  streetDetail(ground, floorMaps.map.repeat);

  // ---- buildings from the kit (art/hubkit.glb): brick ground floors on stone plinths, timber-framed plaster upper
  // floors, tiled wet roofs, framed windows, arched doors. The kit's parts carry material names; each gets a scanned,
  // wet material here, with the kit's grime (vertex colors) darkening the lower walls.
  const kitMat = (maps, key, opts, extra = {}, physical = false) => wetten(new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({
    ...maps, vertexColors: true, envMapIntensity: 0.25, ...extra }), key, opts, occ);
  const brickMaps = pbr('castle_brick_07');
  const kitMats = {
    // the brick walls get the same rain film, plus darker streaks where water runs down from ledges and sills
    brick: kitMat(brickMaps, 'kbrick', { sheen: 0.3, puddles: 0, streaks: true }, { normalScale: new THREE.Vector2(1.9, 1.9), color: 0xb0aaa3,
      clearcoat: 0.4, clearcoatRoughness: 0.24, clearcoatNormalMap: brickMaps.normalMap, clearcoatNormalScale: new THREE.Vector2(1.5, 1.5) }, true),
    granite: kitMat(pbr('granite_wall'), 'kgranite', { sheen: 0.3, puddles: 0 }, { normalScale: new THREE.Vector2(1.3, 1.3), color: 0xa8a6a2 }),
    plaster: kitMat(pbr('grey_plaster_02'), 'kplaster', { sheen: 0.12, puddles: 0 }, { color: 0xb9b2a6 }),
    timber: kitMat(pbr('dark_wooden_planks'), 'ktimber', { sheen: 0.2, puddles: 0 }, { color: 0x8a7a6a }),
    roof: kitMat(pbr('grey_roof_tiles'), 'kroof', { sheen: 0.5, puddles: 0 }, { normalScale: new THREE.Vector2(1.5, 1.5), envMapIntensity: 0.4 }),
    planks: kitMat(pbr('brown_planks_05'), 'kplanks', { sheen: 0.15, puddles: 0 }, { color: 0x9a8270 }),
    glow: windowGlow,
    iron,
  };
  // collisions are known up front (from data), so walking works before the art has arrived
  for (const b of BUILDINGS) {
    const [x, z] = abs(b.at);
    const k = KIT[b.kind];
    const across = b.door[0] !== 0;   // a door facing east/west turns the long side north-south
    const fw = across ? k.d + 0.4 : k.w + 0.4;
    const fd = across ? k.w + 0.4 : k.d + 0.4;
    const along = fw >= fd ? [1, 0] : [0, 1];
    const long = Math.max(fw, fd);
    const rr = Math.min(fw, fd) / 2;
    for (let t = -long / 2 + rr; t <= long / 2 - rr + 0.01; t += rr * 0.9) obstacles.push({ x: x + along[0] * t, z: z + along[1] * t, r: rr });
  }
  const archUsers = [];
  let kitReady = false;
  const kitCallbacks = [];
  let archPiece = null;
  loader.load('art/hubkit.glb', (gltf) => {
    const piece = (name) => {
      const o = gltf.scene.getObjectByName(name);
      o.traverse((m) => {
        if (m.isMesh) m.material = kitMats[m.material.name] || kitMats.granite;
      });
      return o;
    };
    const v = new THREE.Vector3();
    for (const b of BUILDINGS) {
      const [x, z] = abs(b.at);
      const o = piece(b.kind).clone();
      o.position.set(x, 0, z);
      o.rotation.set(0, Math.atan2(b.door[0], b.door[1]) + (b.turn || 0), 0);   // the kit's fronts face +Z; a little off square
      add(shadows(o));
      // the kit's markers: chimney tops get smoke, the lamps by each door get a small star
      o.updateMatrixWorld(true);
      o.traverse((m) => {
        if (m.name.startsWith('smoke')) smokeAt.push(m.getWorldPosition(new THREE.Vector3()));
        if (m.name.startsWith('sconce')) {
          m.getWorldPosition(v);
          const s = starShape(0.1);
          s.position.copy(v);
          add(s);
          const h = new THREE.Sprite(starHaloMat);
          h.scale.setScalar(0.9);
          h.position.copy(v);
          add(h);
        }
      });
    }
    for (const at of smokeAt) {
      for (let k = 0; k < 7; k++) {
        const s = new THREE.Sprite(puffMat.clone());
        add(s);
        puffs.push({ s, at, t: k / 7, speed: 0.12 + Math.random() * 0.05, drift: Math.random() * 6 });
      }
    }
    archPiece = piece('portal_arch');
    archPiece.position.set(0, 0, 0);
    for (const p of archUsers) p.useArch(archPiece.clone());

    // ---- the skyline (12/09 review: "no landmark or skyline"): a town wall all round with towers, and the
    // observatory - a star-tower with an armillary sphere of light on top - over the north roofs ----
    const seg = piece('wall_seg');
    const tower = piece('wall_tower');
    const W = SKYLINE.wallHalf;
    for (const [sx, sz, ang] of [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 1, Math.PI], [-1, 0, Math.PI / 2]]) {
      for (let k = -W + 4; k < W - 2; k += 8) {
        const o = seg.clone();
        // along the side: k runs across, the wall stands at distance W, its walkway side facing the town
        const x = sx ? sx * W : k;
        const z = sz ? sz * W : k;
        o.position.set(C.x + x, 0, C.z + z);
        o.rotation.set(0, ang, 0);
        add(shadows(o));
      }
    }
    for (const [x, z] of [[-W, -W], [W, -W], [W, W], [-W, W], [0, -W], [W, 0], [0, W], [-W, 0]]) {
      const o = tower.clone();
      o.position.set(C.x + x, 0, C.z + z);
      add(shadows(o));
    }
    const [ox, oz] = abs(SKYLINE.observatory);
    const obs = piece('observatory').clone();
    obs.position.set(ox, 0, oz);
    add(shadows(obs));
    // the armillary sphere: three slowly turning rings of starlight around a bright core, above the dome
    armillary.position.set(ox, 22.2, oz);
    add(armillary);
    obstacles.push({ x: ox, z: oz, r: 4.0 });
    kitReady = true;
    for (const cb of kitCallbacks) cb();
  });
  const armillary = new THREE.Group();
  const ringMat = glowMat([1.6, 1.4, 0.9]);
  const rings = [2.0, 1.6, 1.25].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 6, 64), ringMat);
    m.rotation.set(i * 0.9, i * 0.6, 0);
    armillary.add(m);
    return m;
  });
  armillary.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.55), glowMat([2.6, 2.3, 1.6])));
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: new THREE.Color(1.2, 1.0, 0.6), blending: THREE.AdditiveBlending,
    transparent: true, depthWrite: false, toneMapped: false }));
  beacon.scale.setScalar(7);
  armillary.add(beacon);

  // ---- props (Poly Haven CC0): crates, barrels, planters, benches, iron gates ----
  const PROP_R = { Barrel_01: 0.45, Barrel_02: 0.45, old_military_crate: 0.5, WoodenTable_01: 0.8, planter_box_01: 0.6,
    potted_plant_01: 0.4, painted_wooden_bench: 0.9, large_iron_gate: 0.5 };
  for (const p of PROPS) {
    const [x, z] = abs(p.at);
    if (PROP_R[p.id]) obstacles.push({ x, z, r: PROP_R[p.id] });
  }
  const propIds = [...new Set(PROPS.map(p => p.id))];
  for (const id of propIds) {
    loader.load(`models/${id}/${id}.gltf`, (gltf) => {
      for (const p of PROPS.filter(q => q.id === id)) {
        const o = fit(gltf.scene.clone(), p.h);
        const [x, z] = abs(p.at);
        o.position.x = x;
        o.position.z = z;
        o.position.y += p.y || 0;
        o.rotation.y = p.rot || 0;
        o.traverse((m) => { if (m.isMesh) m.material.envMapIntensity = 0.3; });
        add(shadows(o));
      }
    });
  }

  // ---- the raised terrace at the heart of the square: a retaining wall, a paved top, stairs toward each portal ----
  const T = TERRACE;
  const TH = T.h;
  const axes = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  // how high the ground is at a world point: the terrace top, the stairs in between, the street elsewhere
  function groundAt(p) {
    const x = p.x - C.x;
    const z = p.z - C.z;
    const r = Math.hypot(x, z);
    if (r <= T.r) return TH;
    if (r >= T.r + T.run) return 0;
    for (const [ax, az] of axes) {
      const along = x * ax + z * az;
      const across = Math.abs(x * az - z * ax);
      if (along > 0 && across < T.stairWidth / 2) return TH * (1 - (r - T.r) / T.run);
    }
    return TH;   // under the wall itself (blocked anyway)
  }
  const stoneMat = wetten(new THREE.MeshStandardMaterial({ ...pbr('granite_wall'), color: 0x8e8c88, envMapIntensity: 0.25,
    normalScale: new THREE.Vector2(1.4, 1.4) }), 'stone', { sheen: 0.25, puddles: 0 }, occ);
  // the terrace is paved in old rounded cobbles (the scan), wet, with the same per-stone rain film as the street
  const flagMapsT = pbr('cobblestone_floor_08');
  const terraceTop = wetten(new THREE.MeshPhysicalMaterial({ ...flagMapsT, color: 0x57534d, envMapIntensity: 0.16,
    normalScale: new THREE.Vector2(2.0, 2.0), clearcoat: 0.28, clearcoatRoughness: 0.26, clearcoatNormalMap: flagMapsT.normalMap,
    clearcoatNormalScale: new THREE.Vector2(1.6, 1.6) }), 'terrace', { sheen: 0.1, puddles: 0.35, scale: 0.5 });
  const topGeo = new THREE.CircleGeometry(T.r + 0.1, 64);
  { // UVs in metres (1.6 m tiles)
    const pos = topGeo.attributes.position;
    const uv = topGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 1.6, pos.getY(i) / 1.6);
  }
  const top = add(new THREE.Mesh(topGeo, terraceTop));
  top.rotation.x = -Math.PI / 2;
  top.position.set(C.x, TH, C.z);
  top.receiveShadow = true;
  // the retaining wall: arcs between the stair openings, with a coping of bigger stones
  const gapAng = Math.asin((T.stairWidth / 2 + 0.15) / T.r);
  const arcUV = (geo, len, h) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 1.2, uv.getY(i) * h / 1.2);
    return geo;
  };
  for (let q = 0; q < 4; q++) {
    // three.js measures cylinder angles from +Z toward +X; the openings sit on the axes
    const a0 = q * Math.PI / 2 + gapAng;
    const len = Math.PI / 2 - gapAng * 2;
    const face = add(new THREE.Mesh(arcUV(new THREE.CylinderGeometry(T.r + 0.15, T.r + 0.3, TH, 24, 1, true, a0, len), (T.r + 0.2) * len, TH), stoneMat));
    face.position.set(C.x, TH / 2, C.z);
    // the coping: an open band plus a flat ring on top (a closed cylinder slice would cap the whole terrace like a pie)
    const coping = add(new THREE.Mesh(arcUV(new THREE.CylinderGeometry(T.r + 0.38, T.r + 0.38, 0.16, 24, 1, true, a0, len), (T.r + 0.4) * len, 0.16), stoneMat));
    coping.position.set(C.x, TH + 0.06, C.z);
    const capGeo = new THREE.RingGeometry(T.r - 0.05, T.r + 0.38, 24, 1, a0 - Math.PI / 2, len);   // cylinder angle a = ring angle + 90 deg
    { const pos = capGeo.attributes.position; const uv = capGeo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 1.2, pos.getY(i) / 1.2); }
    const cap = add(new THREE.Mesh(capGeo, stoneMat));
    cap.rotation.x = -Math.PI / 2;
    cap.position.set(C.x, TH + 0.14, C.z);
    cap.receiveShadow = true;
    shadows(face);
    shadows(coping);
    // collisions along the wall, leaving the stair openings free
    for (let a = a0; a <= a0 + len + 1e-3; a += 0.09) obstacles.push({ x: C.x + Math.sin(a) * (T.r + 0.25), z: C.z + Math.cos(a) * (T.r + 0.25), r: 0.4 });
  }
  // the stairs: worn stone steps down to the street, with low cheek walls
  for (const [ax, az] of axes) {
    const n = 5;
    const ang = Math.atan2(ax, az);
    for (let i = 0; i < n; i++) {
      const h = TH * (1 - i / n);
      const step = add(new THREE.Mesh(boxUV(new THREE.BoxGeometry(T.stairWidth, h, T.run / n + 0.02), T.stairWidth, h, T.run / n, 1.2), stoneMat));
      const d = T.r + (i + 0.5) * (T.run / n);
      step.position.set(C.x + ax * d, h / 2, C.z + az * d);
      step.rotation.y = ang;
      shadows(step);
    }
    for (const s of [-1, 1]) {
      const cheek = add(new THREE.Mesh(boxUV(new THREE.BoxGeometry(0.4, TH + 0.25, T.run + 0.3), 0.4, TH + 0.25, T.run + 0.3, 1.2), stoneMat));
      const side = [az * s, -ax * s];
      cheek.position.set(C.x + ax * (T.r + T.run / 2) + side[0] * (T.stairWidth / 2 + 0.2), (TH + 0.25) / 2, C.z + az * (T.r + T.run / 2) + side[1] * (T.stairWidth / 2 + 0.2));
      cheek.rotation.y = ang;
      shadows(cheek);
      obstacles.push({ x: cheek.position.x, z: cheek.position.z, r: 0.45 });
    }
  }

  // ---- the star dais in the middle of the terrace, with the statue and a floating star ----
  const dais = add(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 0.5, 40), wall));
  dais.position.set(C.x, TH + 0.25, C.z);
  shadows(dais);
  obstacles.push({ x: C.x, z: C.z, r: 3.0 });
  if (models.gothic_statue) {
    const statue = fit(models.gothic_statue.clone(), 2.6);
    statue.position.x = C.x;
    statue.position.z = C.z;
    statue.position.y += 0.5 + TH;
    add(shadows(statue));
  }
  const star = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.35), glowMat([2.2, 2.0, 1.4])));
  star.position.set(C.x, 4.3 + TH, C.z);
  const starLight = new THREE.PointLight(0xcfd8ff, 1.4, 12, 2);
  starLight.position.set(C.x, 4.2 + TH, C.z);
  group.add(starLight);

  // ---- star lamps (Dan 12/09): a street lamp taken apart - an iron post with an open cage, a star of light where the
  // flame would be, and the lantern's cap floating above it, slowly rising and sinking ----
  const lamps = [];
  const starLampMat = glowMat([2.6, 2.2, 1.4]);
  const starHaloMat = new THREE.SpriteMaterial({ map: softTex(), color: new THREE.Color(1.1, 0.85, 0.5), blending: THREE.AdditiveBlending,
    transparent: true, depthWrite: false, toneMapped: false });
  function starShape(size) {
    // four long points and four short ones, like the stars on the rift portal
    const g = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), starLampMat);
      const long = i % 2 === 0;
      s.scale.set(size * 0.18, size * (long ? 1.0 : 0.55), size * 0.18);
      s.rotation.z = (i / 8) * Math.PI * 2;
      g.add(s);
    }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(size * 0.22, 12, 10), starLampMat));
    return g;
  }
  LANTERNS.forEach((at, i) => {
    const [x, z] = abs(at);
    const lamp = new THREE.Group();
    lamp.position.set(x, groundAt({ x, z }), z);
    add(lamp);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.35, 10), iron);
    base.position.y = 0.17;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.6, 10), iron);
    post.position.y = 1.5;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 16), iron);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.75;
    lamp.add(base, post, collar);
    // the open cage: four curved iron ribs and a ring, holding the star
    for (let k = 0; k < 4; k++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.015, 5, 12, Math.PI), iron);
      rib.position.y = 3.05;
      rib.rotation.y = (k / 4) * Math.PI;
      rib.rotation.z = Math.PI / 2;
      lamp.add(rib);
    }
    const star = starShape(0.28);
    star.position.y = 3.05;
    lamp.add(star);
    const halo = new THREE.Sprite(starHaloMat);
    halo.scale.setScalar(1.6);
    halo.position.y = 3.05;
    lamp.add(halo);
    // the floating cap: a little iron roof with a finial, hovering over the cage
    const cap = new THREE.Group();
    const roofCone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 4), iron);
    roofCone.rotation.y = Math.PI / 4;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), iron);
    finial.position.y = 0.2;
    cap.add(roofCone, finial);
    cap.position.y = 3.65;
    lamp.add(cap);
    shadows(lamp);
    obstacles.push({ x, z, r: 0.3 });
    let light = null;
    if (i < 2) {
      light = new THREE.PointLight(0xffd59a, 2.2, 13, 2);
      light.position.set(x, 3.05 + lamp.position.y, z);
      group.add(light);
    }
    lamps.push({ star, cap, halo, light, seed: i * 1.7 });
  });

  // ---- braziers: iron fire bowls on legs either side of each portal, one warm light per portal ----
  const braziers = [];
  BRAZIERS.forEach((at, i) => {
    const [x, z] = abs(at);
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    for (let k = 0; k < 3; k++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.05, 6), iron);
      const a = (k / 3) * Math.PI * 2;
      leg.position.set(Math.cos(a) * 0.22, 0.5, Math.sin(a) * 0.22);
      leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      b.add(leg);
    }
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), iron);
    bowl.position.y = 1.15;
    bowl.scale.y = 0.6;
    const coals = new THREE.Mesh(new THREE.CircleGeometry(0.36, 14), glowMat([2.2, 0.7, 0.15]));
    coals.rotation.x = -Math.PI / 2;
    coals.position.y = 1.13;
    b.add(bowl, coals);
    add(shadows(b));
    obstacles.push({ x, z, r: 0.45 });
    braziers.push({ x, z, y: 1.2, seed: i });
    if (i % 2 === 0) {
      const [x2, z2] = abs(BRAZIERS[i + 1]);
      const l = new THREE.PointLight(0xff9a4a, 3.4, 15, 2);
      l.position.set((x + x2) / 2, 1.6, (z + z2) / 2);
      if (i === 0) {
        // the north portal's fire throws real shadows across the street, like the torches in PoE's towns; one light
        // only (a shadow-casting point light renders the scene six more times)
        l.position.set(x + (x2 - x) * 0.15, 1.9, z + (z2 - z) * 0.15 + 0.6);
        l.castShadow = true;
        l.shadow.mapSize.set(512, 512);
        l.shadow.bias = -0.002;
        l.shadow.radius = 2;
        l.shadow.camera.near = 0.3;
        l.shadow.camera.far = 14;   // only what the fire can reach; the default (500 m) re-rendered the whole world six times
      }
      group.add(l);
      lamps.push({ light: l, fire: true, seed: i * 3.1 });
    }
  });

  // ---- banners: midnight-blue cloth with a gold star, on tall poles, rippling in the wind ----
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex(), roughness: 0.85, side: THREE.DoubleSide });
  const banners = [];
  for (const at of BANNERS) {
    const [x, z] = abs(at);
    const pole = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8), iron));
    pole.position.set(x, 2.6, z);
    const arm = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6), iron));
    arm.rotation.z = Math.PI / 2;
    arm.position.set(x, 5.0, z);
    const cloth = add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.6, 6, 12), bannerMat));
    cloth.position.set(x, 3.65, z);
    cloth.castShadow = true;
    banners.push({ cloth, base: Float32Array.from(cloth.geometry.attributes.position.array), seed: x * 0.3 + z });
    obstacles.push({ x, z, r: 0.25 });
  }

  // ---- kerbstones and grime along every house front: where wall meets street, the stone is darker and wetter ----
  const grime = new THREE.MeshBasicMaterial({ alphaMap: grimeTex(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });
  const kerbMat = wetten(new THREE.MeshStandardMaterial({ ...pbr('granite_wall'), color: 0x8e8c88, envMapIntensity: 0.3 }), 'kerb',
    { sheen: 0.35, puddles: 0 }, occ);
  // the houses stand on a raised sidewalk of big worn flagstones with a granite kerb, not straight on the street
  const flagMaps = pbr('granite_tile');
  const flagMat = wetten(new THREE.MeshStandardMaterial({ ...flagMaps, color: 0x7c7974, envMapIntensity: 0.25,
    normalScale: new THREE.Vector2(1.6, 1.6) }), 'flags', { sheen: 0.25, puddles: 0.35, scale: 0.6 });
  const rocks = ['rock_moss_set_01', 'rock_moss_set_02', 'boulder_01'].filter(id => models[id]);
  // light from the windows and doors spilling out onto the wet street (12/09 review): soft warm pools, additive
  const spillMat = new THREE.MeshBasicMaterial({ map: spillTex(), color: new THREE.Color(1.0, 0.62, 0.3), transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (const b of BUILDINGS) {
    const [x, z] = abs(b.at);
    const k = KIT[b.kind];
    const ang = Math.atan2(b.door[0], b.door[1]) + (b.turn || 0);
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    const front = k.d / 2;
    const along = k.w + 1.4;
    const walk = 1.7;
    const at = (dist, y) => new THREE.Vector3(x + dx * dist, y, z + dz * dist);
    {
      const side = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
      const lights = [0];   // the door, then the ground-floor windows the kit puts either side of it
      for (const wx of [-k.w / 2 + 1.35, k.w / 2 - 1.35]) if (Math.abs(wx) > 1.4) lights.push(wx);
      for (const lx of lights) {
        const s = add(new THREE.Mesh(new THREE.PlaneGeometry(lx ? 1.8 : 2.2, 3.2), spillMat));
        s.rotation.set(-Math.PI / 2, 0, ang);
        s.position.copy(at(front + 1.55, 0.175)).addScaledVector(side, lx);
      }
    }
    const slab = add(new THREE.Mesh(boxUV(new THREE.BoxGeometry(along, 0.16, walk), along, 0.16, walk, 1.6), flagMat));
    slab.rotation.y = ang;
    slab.position.copy(at(front + walk / 2, 0.08));
    slab.receiveShadow = true;
    const kerb = add(new THREE.Mesh(boxUV(new THREE.BoxGeometry(along + 0.1, 0.2, 0.32), along + 0.1, 0.2, 0.32, 1.2), kerbMat));
    kerb.rotation.y = ang;
    kerb.position.copy(at(front + walk + 0.12, 0.1));
    kerb.receiveShadow = true;
    // grime and damp at the foot of the kerb, out on the street
    const g = add(new THREE.Mesh(new THREE.PlaneGeometry(along + 0.4, 1.4), grime));
    g.rotation.set(-Math.PI / 2, 0, -ang);
    g.position.copy(at(front + walk + 0.9, 0.012));
    // moss-grown rubble at the corners where wall and sidewalk meet
    if (rocks.length) {
      const side = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
      for (const s of [-1, 1]) {
        const r = fit(models[rocks[(Math.abs(Math.round(x + z)) + (s > 0 ? 1 : 0)) % rocks.length]].clone(), 0.28 + Math.random() * 0.22);
        r.position.add(at(front + 0.35, 0.16)).addScaledVector(side, s * (along / 2 - 0.45));
        r.rotation.y = Math.random() * 6;
        add(shadows(r));
      }
    }
  }

  // ---- the street's own story (12/09 review: "ground transitions"): gutters along the kerbs with iron grates,
  // mud where the paving gives out at the corners, weeds in the cracks, cracks, leaves, cart ruts up the north street ----
  {
    const ironDark = new THREE.MeshStandardMaterial({ color: 0x101014, metalness: 0.7, roughness: 0.45 });
    const gutter = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
    for (const b of BUILDINGS) {
      const [x, z] = abs(b.at);
      const k = KIT[b.kind];
      const ang = Math.atan2(b.door[0], b.door[1]) + (b.turn || 0);
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const d = k.d / 2 + 1.7 + 0.5;
      const g = add(new THREE.Mesh(new THREE.PlaneGeometry(k.w + 1.4, 0.32), gutter));
      g.rotation.set(-Math.PI / 2, 0, ang);
      g.position.set(x + dx * d, 0.015, z + dz * d);
      const side = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
      const grate = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.3), ironDark));
      grate.rotation.y = ang;
      grate.position.set(x + dx * d, 0.02, z + dz * d).addScaledVector(side, (k.w / 2) * 0.6);
    }
    const decal = (tex, x, z, size, opacity, color = 0x000000, blending = THREE.NormalBlending) => {
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: color === null ? tex : null,
        alphaMap: color === null ? null : tex, color: color === null ? 0xffffff : color, transparent: true, opacity, depthWrite: false, blending })));
      m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3);
      m.position.set(C.x + x, 0.014 + Math.random() * 0.004, C.z + z);
      return m;
    };
    // mud: the scanned forest floor showing through where the street is worn, in the corners and along the walls
    const mudMat = new THREE.MeshStandardMaterial({ ...tex.dirt, color: 0x5a5046, transparent: true, alphaMap: softTex(), depthWrite: false, roughness: 0.85 });
    for (const [x, z, s] of [[-12.5, -11.5, 5], [12.2, -12.2, 4.4], [12.8, 12.4, 5.2], [-12.0, 12.8, 4.6], [-15.5, 0.5, 3.4], [15.2, -1.2, 3], [-3.5, -13.5, 2.6], [10.4, 15.6, 3]]) {
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.8), mudMat));
      m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3);
      m.position.set(C.x + x, 0.011, C.z + z);
    }
    const crack = crackTex();
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 6.3;
      const r = 9 + Math.random() * 6;
      decal(crack, Math.cos(a) * r, Math.sin(a) * r, 1.2 + Math.random() * 1.6, 0.55);
    }
    const leaves = leavesTex();
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.3;
      const r = 10 + Math.random() * 5;
      decal(leaves, Math.cos(a) * r, Math.sin(a) * r, 1.2 + Math.random() * 1.2, 0.9, null);
    }
    // cart ruts worn into the north street, from the terrace stairs to the portal
    for (const s of [-1, 1]) {
      const rut = add(new THREE.Mesh(new THREE.PlaneGeometry(0.28, 5.2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true,
        opacity: 0.28, depthWrite: false })));
      rut.rotation.x = -Math.PI / 2;
      rut.position.set(C.x + s * 0.75, 0.016, C.z - 12.0);
    }
    // weeds and ferns in the cracks along the kerbs and at the foot of the terrace wall
    const weeds = ['fern_02', 'shrub_02'].filter(id => models[id]);
    if (weeds.length) {
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 6.3;
        const r = i < 10 ? T.r + 0.55 : 12.5 + Math.random() * 2.5;
        const x = C.x + Math.cos(a) * r;
        const z = C.z + Math.sin(a) * r;
        if (Math.abs(Math.cos(a)) > 0.93 || Math.abs(Math.sin(a)) > 0.93) continue;   // not on the stairs or in the portal streets
        const w = fit(models[weeds[i % weeds.length]].clone(), 0.25 + Math.random() * 0.25);
        w.scale.multiplyScalar(0.35);
        w.position.x = x;
        w.position.z = z;
        w.rotation.y = Math.random() * 6.3;
        add(w);
      }
    }
  }

  // ---- generic working spaces (purpose to be decided): a market row and a well ----
  const stallWood = new THREE.MeshStandardMaterial({ ...pbr('brown_planks_05'), color: 0x8a7462, roughness: 0.85 });
  for (const s of STALLS) {
    const [x, z] = abs(s.at);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = s.face;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.9), stallWood);
    counter.position.y = 0.45;
    g.add(counter);
    for (const sx of [-1.15, 1.15]) {
      for (const sz of [-0.4, 0.9]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, sz > 0 ? 2.0 : 2.5, 6), stallWood);
        post.position.set(sx, (sz > 0 ? 2.0 : 2.5) / 2, sz);
        g.add(post);
      }
    }
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.6, 6, 3), new THREE.MeshStandardMaterial({
      map: canvasTex(64, 64, (c, w) => { for (let i = 0; i < 8; i++) { c.fillStyle = s.stripes[i % 2]; c.fillRect(i * w / 8, 0, w / 8, w); } }),
      roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.2 }));
    aw.rotation.x = -Math.PI / 2 + 0.32;
    aw.position.set(0, 2.25, 0.25);
    g.add(aw);
    add(shadows(g));
    obstacles.push({ x, z, r: 1.2 });
  }
  {
    const [x, z] = abs(WELL);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.85, 20, 1, true), stoneMat);
    ring.position.y = 0.42;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.13, 8, 24), stoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.86;
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24), new THREE.MeshStandardMaterial({ color: 0x05080c, roughness: 0.05, metalness: 0.2 }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.45;
    g.add(ring, rim, water);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 0.16), stallWood);
      post.position.set(s * 1.0, 1.15, 0);
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), stallWood);
    beam.rotation.z = Math.PI / 2;
    beam.position.y = 2.15;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.9, 4), new THREE.MeshStandardMaterial({ ...pbr('grey_roof_tiles'), color: 0x5f646d }));
    hood.rotation.y = Math.PI / 4;
    hood.position.y = 2.75;
    g.add(beam, hood);
    add(shadows(g));
    obstacles.push({ x, z, r: 1.3 });
  }

  // ---- chimney smoke and fire: soft sprites rising and fading ----
  const puffMat = new THREE.SpriteMaterial({ map: softTex(), color: 0x2c2e38, transparent: true, depthWrite: false, opacity: 0.0 });
  const flameMat = new THREE.SpriteMaterial({ map: softTex(), color: new THREE.Color(2.4, 1.0, 0.25), blending: THREE.AdditiveBlending,
    transparent: true, depthWrite: false, toneMapped: false });
  const puffs = [];
  const smokeAt = [];
  const flames = [];
  for (const br of braziers) {
    for (let k = 0; k < 7; k++) {
      const s = new THREE.Sprite(flameMat.clone());
      add(s);
      flames.push({ s, br, t: Math.random(), speed: 1.1 + Math.random() * 0.8 });
    }
  }

  // ---- portals ----
  const portals = PORTALS.map((p) => {
    const [x, z] = abs(p.at);
    return { ...p, x, z, ...buildPortal({ scene, mats, obstacles, x, z, face: p.face, color: p.color, lit: !!p.to }) };
  });
  archUsers.push(...portals);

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
      // a striped awning on two poles over the stall
      const awning = add(new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.9, 8, 4), new THREE.MeshStandardMaterial({
        map: canvasTex(64, 64, (g, w) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#8a7f6a' : '#3c1820'; g.fillRect(i * w / 8, 0, w / 8, w); } }),
        roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.2 })));
      awning.rotation.x = -Math.PI / 2 + 0.38;
      awning.position.set(x, 2.35, z - 1.2);
      awning.castShadow = true;
      for (const s of [-1, 1]) {
        const pole = add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.1, 6), iron));
        pole.position.set(x + s * 1.4, 1.05, z - 0.3);
      }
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
    group,
    portals,
    npcs,
    // run cb once the building kit is in the scene (main.js compiles its shaders then, in one go)
    onKit(cb) {
      if (kitReady) cb();
      else kitCallbacks.push(cb);
    },
    // other maps' portals (the one by Lumen's camp) get the carved arch too once the kit is in
    adoptPortal(p) {
      if (archPiece) p.useArch(archPiece.clone());
      else archUsers.push(p);
    },
    bounds: { minX: C.x - HUB.half, maxX: C.x + HUB.half, minZ: C.z - HUB.half, maxZ: C.z + HUB.half },
    spawn: { x: C.x + HUB.spawn.x, z: C.z + HUB.spawn.z },
    contains: p => Math.abs(p.x - C.x) < HUB.half + 30 && Math.abs(p.z - C.z) < HUB.half + 30,
    groundAt,
    // here = the hero is in the hub; away, its lights go dark but stay in the scene (no recompiles)
    update(dt, t, here = true) {
      starLight.intensity = here ? 1.4 : 0;
      for (const p of portals) p.update(t);
      star.rotation.y += dt * 0.7;
      star.position.y = 4.3 + TH + Math.sin(t * 1.3) * 0.12;
      rings.forEach((r, i) => { r.rotation.x += dt * (0.12 + i * 0.07); r.rotation.y += dt * (0.09 - i * 0.03); });
      beacon.material.opacity = 0.75 + Math.sin(t * 0.8) * 0.15;
      // star lamps: the star turns and breathes, the cap floats up and down above it, out of step with its neighbours
      for (const l of lamps) {
        if (l.star) {
          l.star.rotation.z = t * 0.35 + l.seed;
          l.star.rotation.y = Math.sin(t * 0.6 + l.seed) * 0.4;
          l.star.scale.setScalar(1 + Math.sin(t * 2.1 + l.seed) * 0.06);
          l.cap.position.y = 3.65 + Math.sin(t * 0.9 + l.seed) * 0.12;
          l.halo.scale.setScalar(1.6 + Math.sin(t * 2.1 + l.seed) * 0.12);
        }
        if (l.light) l.light.intensity = (here ? 1 : 0) * (l.fire ? 3.4 : 2.2) * (0.86 + Math.sin(t * (l.fire ? 11 : 2.1) + l.seed) * 0.07 + (l.fire ? Math.random() * 0.1 : 0));
      }
      // brazier flames: rise, shrink and fade, then start again at the coals
      for (const f of flames) {
        f.t += dt * f.speed;
        if (f.t > 1) f.t -= 1;
        const k = f.t;
        f.s.position.set(f.br.x + Math.sin(k * 9 + f.speed * 7) * 0.08, f.br.y + k * 0.9, f.br.z + Math.cos(k * 7 + f.speed * 5) * 0.08);
        f.s.scale.setScalar(0.55 * (1 - k * 0.7));
        f.s.material.opacity = Math.sin(k * Math.PI) * 0.9;
      }
      // chimney smoke: slow puffs that swell, drift east with the wind and thin out
      for (const p of puffs) {
        p.t += dt * p.speed;
        if (p.t > 1) p.t -= 1;
        const k = p.t;
        p.s.position.set(p.at.x + k * 1.6 + Math.sin(k * 4 + p.drift) * 0.2, p.at.y + k * 3.2, p.at.z - k * 0.6);
        p.s.scale.setScalar(0.5 + k * 2.2);
        p.s.material.opacity = Math.sin(k * Math.PI) * 0.35;
      }
      // banners ripple: a travelling wave, stronger toward the free (lower) end
      for (const b of banners) {
        const pos = b.cloth.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = b.base[i * 3];
          const y = b.base[i * 3 + 1];
          const free = (1.3 - y) / 2.6;
          pos.setZ(i, Math.sin(t * 2.2 + y * 2.5 + x * 1.5 + b.seed) * 0.12 * free);
        }
        pos.needsUpdate = true;
        b.cloth.geometry.computeVertexNormals();
      }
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
