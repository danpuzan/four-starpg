// Smoke Wraith test (Dan's drawing -> Hunyuan 3D Studio -> tools/blender/smokeboss.py): the AI model, cut at the
// waist and skinned to a small skeleton, driven by the Warden's fight poses through springs so it moves loosely,
// with its lower half made of live smoke (Dan's idea: "some smoky ever changing material").
// It stands in for the Warden's body; the hidden 3D rig keeps running underneath for hits and effects.
import * as THREE from 'three';
import { GLTFLoader } from '../lib3d/jsm/loaders/GLTFLoader.js';

const URL = 'art/smokeboss.glb';
const SCALE = 5.2;          // source head top is at 0.906 -> about 4.7 m, the Warden's height
const WAIST = 0.30;         // where the source was cut (source units)
const HOVER = 1.55;         // waist height above the ground
const FACE_YAW = 1.0;       // the drawing is a 3/4 view; turn the model so its face looks down the boss's +Z
const SMOKE = new THREE.Color(0x6a5a9a).convertSRGBToLinear();   // Dan's purple, the dense core
const MIST = new THREE.Color(0xd6d0ee).convertSRGBToLinear();    // a paler lilac mist around it (Dan: pair it with lighter smoke)

const NOISE = `
  vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
  float snoise(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0);
    vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-0.5;
    i=mod289(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
    vec4 j=p-49.0*floor(p*(1.0/49.0)); vec4 x_=floor(j*(1.0/7.0)); vec4 y_=floor(j-7.0*x_);
    vec4 x=(x_*2.0+0.5)/7.0-1.0; vec4 y=(y_*2.0+0.5)/7.0-1.0; vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=1.79284291400159-0.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
    p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
    vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
    return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }
  float fbm(vec3 p){float f=0.0,a=0.5;for(int i=0;i<4;i++){f+=a*snoise(p);p*=2.03;a*=0.5;}return f;}
`;

export function createSmokeBoss({ scene, boss, camera }) {
  const group = new THREE.Group();     // follows the boss root (position + facing)
  const model = new THREE.Group();     // the AI body, turned so its face points down +Z
  model.rotation.y = FACE_YAW;
  group.add(model);
  group.visible = false;
  scene.add(group);

  // ---- the smoke: a few nested, noise-eaten veils from the waist to the ground, plus drifting puffs ----
  const U = { uTime: { value: 0 }, uColor: { value: SMOKE }, uDrift: { value: new THREE.Vector2() }, uPulse: { value: 0 } };
  const veilMat = (seed, alpha, color) => new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: color }, uSeed: { value: seed }, uAlpha: { value: alpha } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: `
      uniform float uTime, uSeed; uniform vec2 uDrift;
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      ${NOISE}
      void main() {
        vUv = uv;
        vec3 p = position;
        float down = 1.0 - uv.y;                     // 0 at the waist, 1 at the ground
        float n = snoise(vec3(p.x * 0.9, p.y * 0.7 - uTime * 0.6, p.z * 0.9 + uSeed));
        p.xz *= 1.0 + n * 0.25 * down;
        p.xz += uDrift * down * down;                // the hem trails behind when it moves
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime, uSeed, uAlpha, uPulse; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      ${NOISE}
      void main() {
        float a = vUv.x * 6.2831;
        vec3 q = vec3(cos(a) * 1.3, vUv.y * 2.6 - uTime * 0.35, sin(a) * 1.3 + uSeed);
        float n = fbm(q + vec3(0.0, fbm(q * 0.7 + uTime * 0.15), 0.0));
        float edge = pow(abs(dot(normalize(vN), normalize(vView))), 0.6);   // soft at the silhouette
        float body = smoothstep(-0.15, 0.45, n) * edge;
        body *= smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.7, vUv.y);   // melts into the ground and up into the body
        vec3 col = uColor * (0.55 + 0.6 * n) + vec3(0.05, 0.03, 0.08) * uPulse;
        gl_FragColor = vec4(col, body * uAlpha);
      }`,
  });
  // [top radius, bottom radius, seed, opacity, color]: two dense purple cores inside two wide pale mists
  const VEILS = [[0.75, 1.5, 0.0, 0.9, SMOKE], [0.6, 1.2, 3.1, 0.8, SMOKE], [1.1, 2.8, 7.3, 0.75, MIST], [1.4, 3.6, 11.0, 0.55, MIST]];
  const VH = HOVER + 0.9;     // the veils reach up past the waist so the cut never shows
  const veils = [];
  VEILS.forEach(([top, bottom, seed, alpha, color]) => {
    const g = new THREE.CylinderGeometry(top, bottom, VH, 48, 20, true);
    g.translate(0, VH / 2 - 0.1, 0);
    const m = new THREE.Mesh(g, veilMat(seed, alpha, color));
    m.renderOrder = 2;
    group.add(m);
    veils.push(m);
  });

  // a pool of pale mist spreading over the ground around it
  const poolMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uColor: { value: MIST }, uAlpha: { value: 1.0 } },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uAlpha; uniform vec3 uColor; varying vec2 vP;
      ${NOISE}
      void main() {
        float r = length(vP) / 4.2;
        float n = fbm(vec3(vP * 0.55, uTime * 0.12)) * 0.5 + 0.5;
        float swirl = fbm(vec3(vP * 0.3 + vec2(uTime * 0.05, -uTime * 0.04), 3.0));
        float a = smoothstep(1.0, 0.2, r + swirl * 0.25) * smoothstep(0.3, 0.62, n);
        gl_FragColor = vec4(uColor * (0.7 + 0.4 * n), a * uAlpha);
      }`,
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.3;
  pool.renderOrder = 1;
  group.add(pool);

  // puffs: soft sprites in world space, so they hang in the air and trail behind as it glides
  const puffTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const puffs = [];
  for (let i = 0; i < 70; i++) {
    const light = i % 2 === 1;    // every other puff is pale mist, bigger and slower
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: (light ? MIST : SMOKE).clone(), transparent: true, depthWrite: false, opacity: 0, fog: false }));
    s.visible = false;
    scene.add(s);
    puffs.push({ s, light, life: 0, max: 1, vel: new THREE.Vector3(), spin: 0 });
  }
  let puffClock = 0;

  // ---- the body ----
  const bones = {};
  const rest = {};
  const base = {};          // this frame's pose from the captured moves, before the springs add on top
  let mixer = null;
  const act = {};
  let slamFor = null;       // the boss attack the heavy slam clip is playing for
  let loaded = false;
  let loading = false;
  const load = () => {
    loading = true;
    new GLTFLoader().load(URL, (gltf) => {
      const root = gltf.scene;
      root.scale.setScalar(SCALE);
      root.position.y = HOVER - WAIST * SCALE;
      root.traverse((o) => {
        if (o.isBone) {
          bones[o.name] = o;
          rest[o.name] = o.quaternion.clone();
        }
        if (o.isMesh) {
          o.castShadow = true;
          o.frustumCulled = false;   // skinned bounds don't follow the pose
          o.material.envMapIntensity = 0.6;
        }
      });
      model.add(root);
      // Mixamo moves retargeted onto this rig (tools/blender/retarget_wraith.py): a breathing idle and a heavy slam
      if (gltf.animations.length) {
        mixer = new THREE.AnimationMixer(root);
        gltf.animations.forEach((c) => { act[c.name] = mixer.clipAction(c); });
        ['heavy', 'death'].forEach((n) => { if (act[n]) { act[n].setLoop(THREE.LoopOnce); act[n].clampWhenFinished = true; } });
        if (act.idle) act.idle.play();
      }
      loaded = true;
    }, undefined, (e) => console.warn('smoke boss: could not load', URL, e));
  };

  // springs make every joint arrive a little late and overshoot a touch: that lag is what reads as loose
  const springs = {};
  const spring = (name, target, dt, k = 60, damp = 9) => {
    const s = springs[name] || (springs[name] = { x: new THREE.Vector3(), v: new THREE.Vector3() });
    s.v.addScaledVector(s.x.clone().sub(target), -k * dt);
    s.v.multiplyScalar(Math.exp(-damp * dt));
    s.x.addScaledVector(s.v, dt);
    return s.x;
  };
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  // rotate a bone by angles given in the boss's own space (x = tip forward/back, y = turn, z = lean sideways)
  const pq = new THREE.Quaternion();
  const turn = (name, ang) => {
    const b = bones[name];
    if (!b) return;
    const from = base[name] || rest[name];
    b.quaternion.copy(from);
    if (!ang.x && !ang.y && !ang.z) return;
    b.parent.updateWorldMatrix(true, false);
    b.parent.getWorldQuaternion(pq);
    group.getWorldQuaternion(tmpQ);
    const world = tmpQ.clone().multiply(new THREE.Quaternion().setFromEuler(tmpE.set(ang.x, ang.y, ang.z))).multiply(tmpQ.clone().invert());
    // local = parentWorld^-1 * world * parentWorld * rest
    b.quaternion.copy(pq.clone().invert().multiply(world).multiply(pq).multiply(from));
  };

  const prev = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const look = new THREE.Vector3();
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

  return {
    group,
    get loaded() { return loaded; },
    // where a camera should look: between the chest and the head, wherever the hunch and the pose put them
    focusPoint(out) {
      if (!bones.chest || !bones.head) return null;
      const h = bones.head.getWorldPosition(new THREE.Vector3());
      return bones.chest.getWorldPosition(out).lerp(h, 0.5);
    },
    get visible() { return group.visible; },
    set visible(v) {
      group.visible = v;
      if (!v) puffs.forEach(p => { p.s.visible = false; p.life = 0; });
      if (v && !loading) load();
    },
    update(dt, now, walking, pose, target) {
      if (!group.visible) return;
      const r = boss.root;
      group.position.copy(r.position);
      group.rotation.y = r.rotation.y;
      vel.copy(r.position).sub(prev).divideScalar(Math.max(dt, 1e-3));
      prev.copy(r.position);
      const t = now;
      const awake = boss.state !== 'sleep' && boss.state !== 'dead';
      const dead = boss.state === 'dead';

      // smoke: drift against the motion, breathe, flare on hits
      U.uTime.value = t;
      poolMat.uniforms.uAlpha.value = dead ? 0.25 : 1.0;
      U.uPulse.value = Math.min(1, boss.pulse);
      const back = vel.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -r.rotation.y).multiplyScalar(-0.25);
      const drift = spring('drift', v3(back.x, 0, back.z), dt, 20, 6);
      U.uDrift.value.set(THREE.MathUtils.clamp(drift.x, -1.2, 1.2), THREE.MathUtils.clamp(drift.z, -1.2, 1.2));
      veils.forEach((m, i) => {
        m.rotation.y = t * (0.25 + i * 0.12) * (i % 2 ? -1 : 1);
        m.material.uniforms.uAlpha.value = (dead ? 0.15 : 1) * VEILS[i][3];
      });
      puffClock += dt * (dead ? 3 : 26);
      while (puffClock > 1) {
        puffClock -= 1;
        const p = puffs.find(q => q.life <= 0);
        if (!p) break;
        const a = Math.random() * Math.PI * 2, rad = (p.light ? 0.8 : 0.4) + Math.random() * (p.light ? 1.8 : 0.9);
        p.s.position.set(r.position.x + Math.cos(a) * rad, 0.2 + Math.random() * (HOVER + 0.4), r.position.z + Math.sin(a) * rad);
        p.vel.set(Math.cos(a) * (p.light ? 0.5 : 0.3), 0.3 + Math.random() * 0.45, Math.sin(a) * (p.light ? 0.5 : 0.3));
        p.max = p.life = (p.light ? 2.2 : 1.4) + Math.random() * 1.4;
        p.spin = (Math.random() - 0.5) * 1.5;
        p.s.visible = true;
      }
      puffs.forEach((p) => {
        if (p.life <= 0) return;
        p.life -= dt;
        if (p.life <= 0) { p.s.visible = false; return; }
        const k = 1 - p.life / p.max;
        p.s.position.addScaledVector(p.vel, dt);
        p.s.material.rotation += p.spin * dt;
        p.s.scale.setScalar(p.light ? 1.2 + k * 4.0 : 0.8 + k * 2.0);
        p.s.material.opacity = Math.sin(k * Math.PI) * (p.light ? 0.42 : 0.4);
      });

      if (!loaded) return;
      // ---- captured moves first: the heavy slam is timed so the blade lands when the slam's windup ends ----
      let slam = 0;
      if (mixer) {
        const atk = boss.attack;
        if (atk && atk.kind === 'slam' && slamFor !== atk && act.heavy) {
          slamFor = atk;
          act.heavy.reset();
          act.heavy.timeScale = (47 / 30) / Math.max(0.3, atk.windup);
          act.heavy.setEffectiveWeight(1);
          act.heavy.fadeIn(0.15);
          act.heavy.play();
        }
        if (act.heavy) {
          // once the slam has played out, ease back into the idle
          if (act.heavy.paused && !act.heavy.fading) { act.heavy.fadeOut(0.4); act.heavy.fading = true; }
          if (act.heavy.isRunning()) act.heavy.fading = false;
          slam = act.heavy.getEffectiveWeight();
        }
        // death: the captured fall plays over the boss's 3-second dying, then holds (the scripted kneel spun it around)
        const dying = boss.state === 'dying' || dead;
        if (dying && act.death && !act.death.isRunning() && act.death.getEffectiveWeight() === 0 && !act.death.done) {
          if (act.heavy) act.heavy.stop();
          act.death.reset();
          act.death.timeScale = act.death.getClip().duration / 3;
          act.death.fadeIn(0.2);
          act.death.play();
          act.death.done = true;
        }
        if (!dying && act.death && act.death.done) { act.death.stop(); act.death.done = false; }
        mixer.update(dt);
        for (const n in bones) base[n] = bones[n].quaternion.clone();
        if (dying && act.death) {
          // sink into the smoke as it falls; no springs on top, the captured fall leads
          const k = dead ? 1 : Math.min(1, (now - boss.stateAt) / 3);
          model.position.y = -k * 1.1;
          return;
        }
      }
      // ---- body motion: everything below is a target, then a spring per joint ----
      const breath = Math.sin(t * 1.3);
      const sway = Math.sin(t * 0.7);
      const crouch = pose.crouch + pose.kneel * 0.6;
      // hovering bob; sinks into the smoke when it crouches or sleeps
      model.position.y = Math.sin(t * 1.1) * 0.08 - crouch * 0.35 + (dead ? -0.9 : 0);
      // spine: hunch with crouch/lean, breathe, lean into the glide
      const fwd = THREE.MathUtils.clamp(-back.z * 0.6, -0.3, 0.3);
      const side = THREE.MathUtils.clamp(back.x * 0.5, -0.25, 0.25);
      const spine = spring('spine', v3(0.12 * crouch + 0.25 * pose.lean + fwd * 0.5 + breath * 0.02, sway * 0.05, side * 0.6 + sway * 0.03), dt, 35, 7);
      turn('hips', v3(spine.x * 0.4, spine.y * 0.5, spine.z * 0.5));
      turn('spine', v3(spine.x * 0.6, spine.y * 0.6, spine.z * 0.5));
      turn('chest', v3(spine.x * 0.5 + breath * 0.035, spine.y, spine.z * 0.4));
      // head: tracks the hero when awake, droops asleep, snaps up and opens on a roar
      let yaw = 0, pitch = 0.15;
      if (target && awake) {
        look.copy(target).sub(r.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -r.rotation.y);
        yaw = THREE.MathUtils.clamp(Math.atan2(look.x, look.z), -0.7, 0.7);
        pitch = -0.1;
      }
      if (!awake) pitch = 0.35;
      const head = spring('head', v3(pitch - pose.jaw * 0.45 + Math.sin(t * 0.9) * 0.03, yaw, Math.sin(t * 0.5) * 0.05), dt, 45, 8);
      turn('neck', v3(head.x * 0.4, head.y * 0.4, head.z * 0.5));
      turn('head', v3(head.x * 0.6, head.y * 0.6, head.z * 0.5));
      // arms: the Warden's pose numbers (0 = hanging, about -3 = overhead) swing the shoulders forward/up;
      // the forearm and hand lag behind, which gives the whip at the end of a swing
      const armsOut = pose.armsOut * (1 - slam);
      const armR = pose.rArm * (1 - slam);
      const armL = pose.lArm * (1 - slam);
      const fa = spring('f_arm', v3(armR * 0.55 - armsOut * 0.2 + breath * 0.03, 0, -armsOut * 0.6), dt, 70, 8);
      const ff = spring('f_fore', fa.clone().multiplyScalar(0.6), dt, 45, 6);
      const fh = spring('f_hand', ff.clone().multiplyScalar(0.5), dt, 35, 5);
      turn('f_arm', fa);
      turn('f_fore', v3(ff.x * 0.6 - 0.1 * Math.max(0, -armR), 0, ff.z * 0.4));
      turn('f_hand', v3(fh.x * 0.4, 0, fh.z * 0.3));
      const ba = spring('b_arm', v3(armL * 0.55 - armsOut * 0.2 - breath * 0.03 + sway * 0.04, 0, armsOut * 0.6), dt, 70, 8);
      const bf = spring('b_fore', ba.clone().multiplyScalar(0.6), dt, 45, 6);
      const bh = spring('b_hand', bf.clone().multiplyScalar(0.5), dt, 35, 5);
      turn('b_arm', ba);
      turn('b_fore', v3(bf.x * 0.6 - 0.1 * Math.max(0, -armL), 0, bf.z * 0.4));
      turn('b_hand', v3(bh.x * 0.4, 0, bh.z * 0.3));
      // a flinch when hit
      if (boss.pulse > 0.01) turn('chest', v3(spine.x * 0.5 - boss.pulse * 0.12, spine.y, spine.z * 0.4));
    },
  };
}
