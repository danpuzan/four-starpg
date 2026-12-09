// Hero animation ceiling test (Dan 12/08: "too stiff and blocky, I want Breath of the Wild looseness").
// How big games do it: a smooth skinned body on a skeleton, animated by motion capture, with the character's look
// (clothes, armour, hair) built on top and moving with the bones, then procedural layers (lean, look-at, cloth).
// Here: three.js's sample "X Bot" (a Mixamo mannequin with captured idle / walk / run, loaded from the three.js
// GitHub repo at runtime; nothing copied into this repo), dressed as the wanderer: hood, mantle, cape, pauldrons,
// vambraces, greaves, boots, belt, tabard, a sword on the back. 'mannequin' shows the bare capture.
// Attacks and casts still run on the hidden code rig (hit timing, cast point), so play is unchanged.
import * as THREE from 'three';
import { GLTFLoader } from '../lib3d/jsm/loaders/GLTFLoader.js';

const BASE = 'https://raw.githubusercontent.com/mrdoob/three.js/r149/examples/models/gltf/';
export const XBOT = BASE + 'Xbot.glb';         // the bare mannequin, dressed here as the wanderer
export const SOLDIER = BASE + 'Soldier.glb';   // a fully modelled, textured Mixamo character with the same kind of capture
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createMocapHero({ holder, runSpeed, mats, url = XBOT, dressable = true }) {
  const group = new THREE.Group();   // banks into turns
  group.visible = false;
  holder.add(group);
  let mixer = null;
  let mode = 'dressed';
  const acts = {};
  const bones = {};
  const outfit = [];
  const bodyMats = [];   // [mesh, original material, dressed material]
  let cape = null;
  let sway = 0;
  let time = 0;

  // hang meshes on a bone, in metres: the rig is in centimetres (bone scale 0.01), so undo the bone's world scale
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  function attach(bone, ...meshes) {
    const g = new THREE.Group();
    bone.getWorldScale(_s);
    g.scale.set(1 / _s.x, 1 / _s.y, 1 / _s.z);
    g.add(...meshes);
    bone.add(g);
    outfit.push(g);
    meshes.forEach(m => m.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.layers.set(1);
      }
    }));
    return g;
  }
  // where `other` sits in `bone`'s metre space (to put shoulder pads where the arms meet the chest)
  function localIn(bone, other) {
    other.getWorldPosition(_p);
    bone.worldToLocal(_p);
    bone.getWorldScale(_s);
    return _p.clone().multiply(_s);
  }
  const boneLen = (b) => {
    const child = b.children.find(c => c.isBone);
    if (!child) return 0.2;
    child.getWorldPosition(_p);
    return _p.distanceTo(b.getWorldPosition(_s));
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    return m;
  };

  function dress() {
    const { cloth, darkCloth, leather, plate, steel, eyeMat } = mats;
    const B = bones;
    // the body itself becomes dark leather and cloth (the mannequin's joint rings become leather straps)
    group.traverse((o) => {
      if (o.isSkinnedMesh) bodyMats.push([o, o.material, /joint/i.test(o.material.name || o.name) ? leather : darkCloth]);
    });
    // hood over the head: deep cowl, peak falling back, a shadowed face with two cold eyes
    const hood = new THREE.Group();
    const cowl = mesh(new THREE.SphereGeometry(0.128, 20, 16), cloth, 0, 0.1, -0.015);
    cowl.scale.set(1, 1.14, 1.12);
    const peak = mesh(new THREE.ConeGeometry(0.085, 0.2, 10), cloth, 0, 0.2, -0.11);
    peak.rotation.x = -1.25;
    const face = mesh(new THREE.CircleGeometry(0.09, 18), new THREE.MeshBasicMaterial({ color: 0x020203 }), 0, 0.09, 0.148);
    const eyes = [-0.032, 0.032].map(x => mesh(new THREE.SphereGeometry(0.012, 8, 6), eyeMat, x, 0.1, 0.152));
    const mask = mesh(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), darkCloth, 0, 0.1, 0.06);
    hood.add(cowl, peak, face, mask, ...eyes);
    attach(B.Head, hood);
    attach(B.Neck, mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.09, 14), plate, 0, 0.02, 0));   // gorget
    // a short ragged mantle over the shoulders
    const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
    const mantle = mesh(lathe([[0.09, 0.2], [0.21, 0.13], [0.29, 0.0], [0.31, -0.1]], 18), cloth, 0, 0.12, -0.01);
    mantle.scale.z = 0.72;
    attach(B.Spine2, mantle);
    // pauldrons where the arms meet the chest
    for (const side of ['Left', 'Right']) {
      const at = localIn(B.Spine2, B[side + 'Arm']);
      const p = new THREE.Group();
      for (let i = 0; i < 2; i++) {
        const d = mesh(new THREE.SphereGeometry(0.11 - i * 0.02, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plate, 0, -i * 0.05, 0);
        d.scale.set(1.15, 0.75, 1);
        p.add(d);
      }
      p.position.copy(at).add(new THREE.Vector3(0, 0.03, 0));
      p.rotation.z = (side === 'Left' ? 1 : -1) * 0.5 * Math.sign(at.x || 1);
      attach(B.Spine2, p);
    }
    // forearm guards, shin greaves and boots lie along their bones: aim each one at the bone's child joint
    const along = (bone, m, at) => {
      const child = bone.children.find(c => c.isBone);
      const g = new THREE.Group();
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), child ? child.position.clone().normalize() : new THREE.Vector3(0, 1, 0));
      m.position.y = at;
      g.add(m);
      return attach(bone, g);
    };
    for (const side of ['Left', 'Right']) {
      const fa = B[side + 'ForeArm'];
      const fl = boneLen(fa);
      along(fa, new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, fl * 0.6, 12, 1, true), plate), fl * 0.55);
      const sh = B[side + 'Leg'];
      const sl = boneLen(sh);
      along(sh, new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, sl * 0.55, 12, 1, true), plate), sl * 0.45);
      along(sh, new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), plate), 0.02);   // knee cap
      const foot = B[side + 'Foot'];
      along(foot, new THREE.Mesh(new THREE.CapsuleGeometry(0.055, Math.max(0.05, boneLen(foot) * 0.9), 4, 10), leather), boneLen(foot) * 0.45);
    }
    // belt and a short skirt of leather strips at the hips; a tabard hanging in front
    const belt = mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 18), leather, 0, 0.06, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.8, 1);
    const skirt = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const strip = mesh(new THREE.PlaneGeometry(0.11, 0.26), leather, Math.sin(a) * 0.17, -0.07, Math.cos(a) * 0.14);
      strip.rotation.y = a;
      strip.rotation.x = -0.12;
      skirt.add(strip);
    }
    attach(B.Hips, belt, skirt);
    const tabard = mesh(new THREE.PlaneGeometry(0.15, 0.48), new THREE.MeshStandardMaterial({ color: 0x5a1f18, roughness: 0.9,
      envMapIntensity: 0.3, side: THREE.DoubleSide }), 0, -0.12, 0.135);
    attach(B.Spine1, tabard);
    // the sword rides on the back, hilt over the right shoulder
    const sword = new THREE.Group();
    sword.add(mesh(new THREE.BoxGeometry(0.05, 0.8, 0.012), steel, 0, -0.3, 0));
    sword.add(mesh(new THREE.BoxGeometry(0.24, 0.035, 0.05), plate, 0, 0.11, 0));
    sword.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), leather, 0, 0.21, 0));
    sword.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), plate, 0, 0.32, 0));
    sword.position.set(0.05, 0.05, -0.19);
    sword.rotation.z = -0.55;
    attach(B.Spine2, sword);
    // the cape hangs from the shoulders and flows with speed (bent every frame in update)
    const geo = new THREE.PlaneGeometry(0.36, 0.95, 6, 12);
    geo.translate(0, -0.5, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < -0.95) pos.setY(i, pos.getY(i) + Math.random() * 0.12);
      const x = pos.getX(i) * (1 + -pos.getY(i) * 0.18);
      pos.setX(i, x);
      pos.setZ(i, -x * x * 1.5);
    }
    const capeMesh = mesh(geo, cloth, 0, 0.16, -0.13);
    attach(B.Spine2, capeMesh);
    cape = { mesh: capeMesh, base: Float32Array.from(pos.array) };
  }

  let requested = false;
  const load = () => new GLTFLoader().load(url, (gltf) => {
    const model = gltf.scene;
    // the hero faces +z: the X Bot mannequin already does, the sample soldier faces -z (Dan saw the wanderer run backwards)
    model.rotation.y = url === SOLDIER ? Math.PI : 0;
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.layers.set(1);   // the hero's layer, so the Pixel look renders it too
      }
      if (o.isBone) bones[o.name.replace('mixamorig', '')] = o;
    });
    group.add(model);
    group.updateMatrixWorld(true);
    if (dressable) dress();
    setMode(mode);
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const name = clip.name.toLowerCase();
      if (!['idle', 'walk', 'run'].includes(name)) continue;
      const a = mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(name === 'idle' ? 1 : 0);
      acts[name] = a;
    }
  }, undefined, err => console.warn('mocap hero failed to load', err));

  function setMode(m) {
    mode = m;
    const dressed = m === 'dressed';
    outfit.forEach((g) => { g.visible = dressed; });
    bodyMats.forEach(([o, orig, worn]) => { o.material = dressed ? worn : orig; });
  }

  return {
    get visible() { return group.visible; },
    set visible(v) {
      group.visible = v;
      if (v && !requested) {   // download only when first shown
        requested = true;
        load();
      }
    },
    set mode(m) { setMode(m); },
    // anim: the locomotion state from main.js (speed, springs for lean / bank / look)
    update(dt, anim) {
      if (!mixer || !group.visible) return;
      time += dt;
      const w = Math.min(1, anim.speed / runSpeed);
      // idle -> walk over the first 40% of speed, walk -> run above it; each clip plays faster as you go faster
      const toWalk = smooth(0, 0.4, w);
      const toRun = smooth(0.4, 0.9, w);
      acts.idle?.setEffectiveWeight(1 - toWalk);
      acts.walk?.setEffectiveWeight(toWalk * (1 - toRun));
      acts.run?.setEffectiveWeight(toRun);
      if (acts.walk) acts.walk.timeScale = 0.8 + w * 0.8;
      if (acts.run) acts.run.timeScale = 0.75 + w * 0.45;
      mixer.update(dt);
      // procedural layers on top of the capture
      if (bones.Spine) bones.Spine.rotation.x += (anim.lean.x - 0.03 - 0.2 * w) * 0.9;   // only the start / stop rock
      if (bones.Neck) bones.Neck.rotation.y += anim.look.x;
      group.rotation.z = anim.bank.x;
      // duck / jump from main.js: a rough squat and tuck until there are captured clips for them
      const crouch = anim.crouch || 0;
      group.scale.y = 1 - 0.28 * crouch - Math.min(0.12, (anim.air || 0) * 0.12);
      if (bones.Spine) bones.Spine.rotation.x += 0.55 * crouch;
      group.rotation.z += 0.4 * (anim.weave || 0);
      // cape: lifts and streams back with speed, always ripples a little
      if (cape && mode === 'dressed') {
        sway += (w * 1.6 + Math.abs(anim.bank.x) * 2 - sway) * Math.min(1, dt * 4);
        const pos = cape.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = cape.base[i * 3];
          const y = cape.base[i * 3 + 1];
          const z = cape.base[i * 3 + 2];
          const down = -y;
          const lift = down * down * (0.1 + sway * 0.12);
          const ripple = Math.sin(time * (3 + sway) + down * 5 + x * 4) * 0.035 * down * (0.4 + sway * 0.25);
          pos.setXYZ(i, x, y + lift * 0.35, z - lift - ripple);
        }
        pos.needsUpdate = true;
        cape.mesh.geometry.computeVertexNormals();
      }
    },
  };
}
