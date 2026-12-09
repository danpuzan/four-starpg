// Slime homunculus look for the hollow mobs (Dan's drawing -> Hunyuan 3D -> rigged on Mixamo -> tools/blender/slime.py).
// Captured motion (idle, walk, swipe, heavy, hit, death) blended by what the mob is doing, plus a slime layer in code
// (Dan: "drip wet black shiny wobbly slime"): a wet clear-coat gloss, a wobble that jiggles behind every move,
// drips that stretch as they fall and splat on the ground, and on death a shiny puddle that wells up where it falls.
// The mob's gameplay (aggro, attacks, hits) is unchanged; this only replaces how it looks and moves.
import * as THREE from 'three';
import { GLTFLoader } from '../lib3d/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../lib3d/jsm/utils/SkeletonUtils.js';

const URL = 'art/slime.glb';
const HEIGHT = 1.75;                                   // metres; the classic hollow is about 1.4
const STRIKE = { swipe: 31 / 30, heavy: 47 / 30 };     // when the claw lands in each clip (seconds, measured in Blender)
const GOO = new THREE.Color(0x040507);
const DRIP_BONES = ['LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'Head', 'Spine2', 'Spine1', 'Hips'];

// wet black goo: near-black with a glassy clear coat that catches the moon and the sky
const gooMaterial = () => new THREE.MeshPhysicalMaterial({ color: GOO, roughness: 0.2, metalness: 0, clearcoat: 1,
  clearcoatRoughness: 0.04, envMapIntensity: 1.6 });

// a puddle: a few overlapping blobs with ragged rims and a slight dome, so it reads as thick, not a flat decal
function puddleGeometry() {
  const parts = [];
  const blob = (cx, cz, r, seg) => {
    const g = new THREE.CircleGeometry(r, seg, 0, Math.PI * 2);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    const k1 = Math.random() * 6, k2 = Math.random() * 6;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const d = Math.hypot(x, z) / r;
      const a = Math.atan2(z, x);
      const rim = 1 + 0.16 * Math.sin(a * 3 + k1) + 0.09 * Math.sin(a * 7 + k2) + 0.05 * Math.sin(a * 13 + k1 * 2);
      p.setXYZ(i, cx + x * rim, (1 - d * d) * r * 0.09 + 0.002, cz + z * rim);
    }
    g.computeVertexNormals();
    parts.push(g);
  };
  blob(0, 0, 1, 72);
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * 6.28, d = 0.75 + Math.random() * 0.45;
    blob(Math.cos(a) * d, Math.sin(a) * d, 0.18 + Math.random() * 0.25, 28);
  }
  for (let i = 0; i < 8; i++) {   // stray droplets flung around it
    const a = Math.random() * 6.28, d = 1.3 + Math.random() * 0.7;
    blob(Math.cos(a) * d, Math.sin(a) * d, 0.04 + Math.random() * 0.06, 12);
  }
  return parts;
}

// bounds of a skinned model as posed by its skeleton (sampled vertices, world space)
function skinnedBox(model) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 17) {
      v.fromBufferAttribute(pos, i);
      o.boneTransform(i, v);
      v.applyMatrix4(o.matrixWorld);
      box.expandByPoint(v);
    }
  });
  return box;
}

export function createSlimeMobs({ scene }) {
  let src = null;          // the loaded model + clips, cloned per mob
  const clips = {};
  let loading = false;
  let on = false;
  const mobs = new Map();  // enemy -> its slime
  const waiting = new Set();

  // drips (stretch while falling) and the little splats they leave, shared by every slime
  const dripMat = gooMaterial();
  const dripGeo = new THREE.SphereGeometry(0.03, 10, 8);
  const drips = [];
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(dripGeo, dripMat);
    m.visible = false;
    scene.add(m);
    drips.push({ m, vy: 0, life: 0 });
  }
  const splatGeo = new THREE.CircleGeometry(0.09, 14);
  splatGeo.rotateX(-Math.PI / 2);
  const splats = [];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(splatGeo, gooMaterial());
    m.material.transparent = true;
    m.visible = false;
    scene.add(m);
    splats.push({ m, life: 0 });
  }
  const deaths = [];
  const puddleMat = () => { const m = gooMaterial(); m.transparent = true; return m; };

  const load = () => {
    loading = true;
    new GLTFLoader().load(URL, (gltf) => {
      src = gltf.scene;
      // which way is "up" for the hips: the biggest part of their resting offset (the walk's forward drift is bigger
      // than its height, so guessing per clip picked the wrong axis and the slimes snapped back every step cycle)
      let up = 1;
      src.traverse((o) => { if (/Hips$/.test(o.name)) { const a = o.position.toArray().map(Math.abs); up = a.indexOf(Math.max(...a)); } });
      gltf.animations.forEach((c) => { clips[c.name] = c.name === 'death' ? c : lockRootMotion(c, up); });
      waiting.forEach(attach);
      waiting.clear();
      // warm up: draw one drip, splat and puddle blob out of sight for a frame, so their shaders compile now
      // instead of stalling the game on the first death
      const warm = [drips[0].m, splats[0].m, new THREE.Mesh(splatGeo, puddleMat())];
      warm[2].receiveShadow = true;
      warm.forEach((m) => { if (!m.parent) scene.add(m); m.position.set(0, -50, 0); m.visible = true; m.frustumCulled = false; });
      setTimeout(() => warm.forEach((m, i) => { m.visible = false; m.frustumCulled = true; if (i === 2) scene.remove(m); }), 500);
    }, undefined, (e) => console.warn('slime: could not load', URL, e));
  };

  // Mixamo walks travel forward on their own; the game moves the mob, so pin the hips over the feet.
  // (The death keeps its motion, so it really falls back, and the puddle wells up where it lands.)
  function lockRootMotion(clip, up) {
    clip.tracks.forEach((t) => {
      if (!/Hips\.position$/.test(t.name)) return;
      const v = t.values;   // the height axis keeps its bob; the other two stay where the clip starts
      for (let i = 0; i < v.length; i += 3) for (let k = 0; k < 3; k++) if (k !== up) v[i + k] = v[k];
    });
    return clip;
  }

  function attach(e) {
    if (!src) { waiting.add(e); if (!loading) load(); return; }
    if (mobs.has(e)) return;
    const model = cloneSkinned(src);
    // measure the body as the skeleton actually draws it: the Mixamo rig's bind matrices rescale the raw mesh
    // (by 100x here), so the plain bounding box is badly wrong (Dan saw giant invisible slimes over the camera)
    const box = skinnedBox(model);
    const s = HEIGHT / Math.max(1e-6, box.max.y - box.min.y);
    model.scale.setScalar(s);
    model.position.y = -box.min.y * s;
    const holder = new THREE.Group();   // lets the death sink it without fighting the animation
    holder.add(model);
    // wet clear-coat goo over Dan's texture, plus a wobble in the vertex shader that grows with movement and hits
    const U = { uTime: { value: 0 }, uAmp: { value: 0 }, uFreq: { value: 0 } };
    const bones = {};
    model.traverse((o) => {
      if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o;
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false;
      const m = gooMaterial();
      m.map = o.material.map;
      m.color.setRGB(0.55, 0.55, 0.6);   // darkens Dan's texture toward wet black, keeping its streaks and the eye
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = 'uniform float uTime, uAmp, uFreq;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `
          #include <skinning_vertex>
          float w = sin(transformed.y * uFreq + uTime * 7.0) * cos(transformed.x * uFreq * 0.8 - uTime * 5.0)
                  + 0.5 * sin(transformed.z * uFreq * 1.7 + uTime * 11.0);
          transformed += objectNormal * w * uAmp;`);
      };
      m.customProgramCacheKey = () => 'slime-wobble';
      o.material = m;
    });
    // the wobble is added in the raw mesh's units, which the rig maps 1:1 to the body's measured height; so one raw
    // unit ends up as HEIGHT / raw height metres. (Using the node's 0.01 scale instead made the wobble 100x too big:
    // Dan saw huge, shape-shifting slimes.)
    let meshScale = 1;
    model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.geometry.computeBoundingBox();
      const raw = o.geometry.boundingBox.max.y - o.geometry.boundingBox.min.y;
      if (raw > 0) meshScale = HEIGHT / raw;
    });
    const mixer = new THREE.AnimationMixer(model);
    const act = {};
    for (const name in clips) act[name] = mixer.clipAction(clips[name]);
    ['swipe', 'heavy', 'hit', 'hit2', 'death'].forEach((n) => { if (act[n]) { act[n].setLoop(THREE.LoopOnce); act[n].clampWhenFinished = true; } });
    act.idle.play();
    act.walk.play();
    act.walk.setEffectiveWeight(0);
    const slime = { holder, model, mixer, act, U, bones, meshScale, prev: new THREE.Vector3().copy(e.root.position), speed: 0,
      wob: 0, pulse: 0, attack: null, oneShot: null, dripAt: 0, hitPick: 0, dying: false };
    mobs.set(e, slime);
    if (on) show(e, true);
  }

  function show(e, v) {
    const s = mobs.get(e);
    if (!s) return;
    if (v) e.body.add(s.holder); else e.body.remove(s.holder);
    e.body.children.forEach((c) => { if (c !== s.holder) c.visible = !v; });
  }

  function playOnce(s, name, timeScale, fade = 0.12) {
    const a = s.act[name];
    if (!a) return;
    if (s.oneShot && s.oneShot !== a) s.oneShot.fadeOut(fade);
    a.reset();
    a.timeScale = timeScale;
    a.setEffectiveWeight(1);
    a.fadeIn(fade);
    a.play();
    s.oneShot = a;
  }

  const tmp = new THREE.Vector3();
  function drip(s, rate) {
    const d = drips.find(q => q.life <= 0);
    const b = s.bones[DRIP_BONES[Math.floor(Math.random() * DRIP_BONES.length)]];
    if (!d || !b) return;
    b.getWorldPosition(tmp);
    d.m.position.set(tmp.x + (Math.random() - 0.5) * 0.12, tmp.y - 0.05, tmp.z + (Math.random() - 0.5) * 0.12);
    d.m.scale.setScalar(0.7 + Math.random() * 0.8 * rate);
    d.vy = -0.2;
    d.life = 3;
    d.m.visible = true;
  }

  function wobble(s, amount, now, seed) {
    s.wob += (amount - s.wob) * 0.2;
    s.U.uTime.value = now + seed;
    s.U.uAmp.value = s.wob / s.meshScale;
    s.U.uFreq.value = 9 * s.meshScale;
  }

  return {
    get on() { return on; },
    set on(v) {
      on = v;
      mobs.forEach((_, e) => show(e, v));
    },
    register(e) { attach(e); },
    // called every frame for every hollow, whatever its state
    update(e, dt, now) {
      const s = mobs.get(e);
      if (!s || !on || s.dying) return;
      const g = e.root.position;
      const moved = Math.hypot(g.x - s.prev.x, g.z - s.prev.z) / Math.max(dt, 1e-3);
      s.prev.copy(g);
      s.speed += (Math.min(moved, 6) - s.speed) * Math.min(1, dt * 8);
      // idle <-> walk by speed; the walk plays faster as it hurries
      const w = THREE.MathUtils.clamp(s.speed / 2.5, 0, 1);
      s.act.walk.setEffectiveWeight(w);
      s.act.idle.setEffectiveWeight(1 - w);
      s.act.walk.timeScale = 0.6 + s.speed / 3;
      // attacks: time the clip so the claw lands exactly when the game's windup ends
      if (e.attack && s.attack !== e.attack) {
        s.attack = e.attack;
        const name = e.attack.heavy && s.act.heavy ? 'heavy' : 'swipe';
        playOnce(s, name, STRIKE[name] / (e.attack.windup || 0.55), 0.08);
      }
      if (!e.attack) s.attack = null;
      // hits: a flinch clip (alternating two), a wobble kick and a spatter of drips
      if (e.pulse >= 0.99 && s.pulse < 0.99) {
        if (!e.attack) {
          s.hitPick ^= 1;
          playOnce(s, s.hitPick ? 'hit' : 'hit2', 2.2, 0.05);
        }
        for (let i = 0; i < 5; i++) drip(s, 1.5);
      }
      s.pulse = e.pulse;
      if (s.oneShot && !s.oneShot.isRunning()) { s.oneShot.fadeOut(0.25); s.oneShot = null; }
      s.mixer.update(dt);
      // wobble: always a little, more when moving, a big jiggle on hits
      wobble(s, 0.02 + w * 0.035 + e.pulse * 0.1, now, e.seed);
      // drips fall from its hands, head and body all the time, more while it moves
      if (now > s.dripAt && e.root.visible) {
        s.dripAt = now + (0.12 + Math.random() * 0.35) / (1 + w);
        drip(s, 1);
      }
    },
    // dies: plays the captured death, then a shiny puddle wells up where it fell and the body sinks into it.
    // Returns true if it handled the death (the caller then skips the ash burst).
    die(e) {
      const s = mobs.get(e);
      if (!s || !on) return false;
      const g = e.root.position;
      // the body leaves the mob (which is hidden until it respawns) and plays out its death in the world
      const spot = new THREE.Group();
      spot.position.copy(g);
      spot.rotation.y = e.root.rotation.y;
      spot.scale.copy(e.root.scale);
      scene.add(spot);
      spot.add(s.holder);
      s.dying = true;
      playOnce(s, 'death', 1.25, 0.08);
      const puddle = new THREE.Group();
      puddleGeometry().forEach((geo) => {
        const m = new THREE.Mesh(geo, puddleMat());
        m.receiveShadow = true;
        puddle.add(m);
      });
      puddle.visible = false;
      scene.add(puddle);
      deaths.push({ s, e, spot, puddle, t: 0, dur: (clips.death ? clips.death.duration : 2) / 1.25, seed: e.seed });
      return true;
    },
    tick(dt, now) {
      drips.forEach((d) => {
        if (d.life <= 0) return;
        d.life -= dt;
        d.vy -= 9 * dt;
        d.m.position.y += d.vy * dt;
        d.m.scale.y = d.m.scale.x * (1 + Math.min(2.5, -d.vy * 0.5));   // stretches as it falls
        if (d.m.position.y < 0.03 || d.life <= 0) {
          d.m.visible = false;
          d.life = 0;
          const sp = splats.find(q => q.life <= 0);
          if (sp) {
            sp.m.position.set(d.m.position.x, 0.025, d.m.position.z);
            sp.m.scale.setScalar(0.5 + Math.random() * 0.9);
            sp.m.rotation.y = Math.random() * 6;
            sp.life = 2.5;
            sp.m.visible = true;
          }
        }
      });
      splats.forEach((sp) => {
        if (sp.life <= 0) return;
        sp.life -= dt;
        sp.m.material.opacity = Math.min(1, sp.life);
        if (sp.life <= 0) sp.m.visible = false;
      });
      for (let i = deaths.length - 1; i >= 0; i--) {
        const p = deaths[i];
        p.t += dt;
        const s = p.s;
        if (p.t < p.dur + 0.2) s.mixer.update(dt);
        // where the body lies: the puddle centres under the hips as it falls
        const hips = s.bones.Hips;
        if (hips) { hips.getWorldPosition(tmp); p.puddle.position.set(tmp.x, 0.02, tmp.z); }
        // the puddle wells up from about halfway through the fall, spreading out under the body
        const grow = THREE.MathUtils.clamp((p.t - p.dur * 0.45) / 1.6, 0, 1);
        p.puddle.visible = grow > 0;
        const r = 0.15 + (1 - Math.pow(1 - grow, 3)) * 1.05;
        p.puddle.scale.set(r, 0.6 + grow * 0.6, r);
        // once down, the body slumps and sinks into it, wobbling as it goes
        const melt = THREE.MathUtils.clamp((p.t - p.dur * 0.8) / 1.4, 0, 1);
        s.holder.scale.set(1 + melt * 0.35, Math.max(0.02, 1 - melt * melt), 1 + melt * 0.35);
        s.holder.position.y = -melt * 0.1;
        s.holder.visible = melt < 1;
        wobble(s, 0.03 + melt * 0.12, now, p.seed);
        if (melt > 0 && melt < 0.9 && Math.random() < 0.3) drip(s, 1.5);
        // it lingers, then the puddle seeps away
        const fade = THREE.MathUtils.clamp((p.t - p.dur - 7) / 2.5, 0, 1);
        p.puddle.children.forEach(m => { m.material.opacity = 1 - fade; });
        if (fade >= 1) {
          scene.remove(p.puddle, p.spot);
          p.puddle.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); });
          s.holder.scale.set(1, 1, 1);
          s.holder.position.y = 0;
          s.holder.visible = true;
          s.act.death.stop();
          s.oneShot = null;
          s.dying = false;
          if (on) show(p.e, true);
          deaths.splice(i, 1);
        }
      }
    },
  };
}
