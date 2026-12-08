// Hero animation ceiling test (Dan 12/08: "too stiff and blocky, I want Breath of the Wild looseness").
// A real skinned character with motion-captured idle / walk / run (three.js's sample "X Bot", a Mixamo mannequin,
// loaded from the three.js GitHub repo at runtime; nothing is copied into this repo), blended by actual speed.
// The same procedural layers as the code-built hero ride on top: lean into starts and stops, bank into turns,
// idle glances. Attacks and casts still run on the hidden code rig (hit timing, cast point), so play is unchanged.
import * as THREE from 'three';
import { GLTFLoader } from '../lib3d/jsm/loaders/GLTFLoader.js';

const URL = 'https://raw.githubusercontent.com/mrdoob/three.js/r149/examples/models/gltf/Xbot.glb';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createMocapHero({ holder, runSpeed }) {
  const group = new THREE.Group();   // banks into turns
  group.visible = false;
  holder.add(group);
  let mixer = null;
  const acts = {};
  const bones = {};
  new GLTFLoader().load(URL, (gltf) => {
    const model = gltf.scene;
    model.rotation.y = Math.PI;   // the mannequin faces -z; the hero faces +z
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.layers.set(1);   // the hero's layer, so the Pixel look renders it too
      }
      if (o.isBone) bones[o.name.replace('mixamorig', '')] = o;
    });
    group.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      if (!['idle', 'walk', 'run'].includes(clip.name)) continue;
      const a = mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(clip.name === 'idle' ? 1 : 0);
      acts[clip.name] = a;
    }
  }, undefined, err => console.warn('mocap hero failed to load', err));

  return {
    get visible() { return group.visible; },
    set visible(v) { group.visible = v; },
    get ready() { return !!mixer; },
    // anim: the locomotion state from main.js (speed, springs for lean / bank / look)
    update(dt, anim) {
      if (!mixer || !group.visible) return;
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
    },
  };
}
