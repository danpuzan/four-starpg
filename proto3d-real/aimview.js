// Skill aim preview: hold a skill key to see where it will go, release to cast (Dan 12/09: skillshots with visible
// reach). Projectiles show a lane as long as their range; ground spells the range ring plus where they land; melee
// a cone; novas a ring around the hero. Purely visual: main.js decides when to show it and with which skill's `aim`.
import * as THREE from 'three';
import { glowMat } from './gfx.js';

export function createAimView({ scene }) {
  const aimFill = glowMat([0.55, 0.75, 1.3]);
  const aimEdge = glowMat([0.9, 1.15, 1.8]);
  const aimView = new THREE.Group();   // sits on the hero
  const aimTurn = new THREE.Group();   // turns toward the cursor; shapes point along its +x
  const aimLand = new THREE.Group();   // the landing circle of a ground spell
  aimView.add(aimTurn, aimLand);
  aimView.visible = false;
  scene.add(aimView);
  let aimBuilt = null;
  const flat = g => g.rotateX(-Math.PI / 2);
  function buildAim(def) {
    for (const g of [aimTurn, aimLand]) {
      g.children.forEach(m => m.geometry.dispose());
      g.clear();
    }
    aimView.children.filter(m => m.isMesh).forEach((m) => { m.geometry.dispose(); aimView.remove(m); });
    const add = (group, geo, mat) => group.add(new THREE.Mesh(flat(geo), mat));
    const { range, width, half, radius } = def;
    if (def.shape === 'line') {
      add(aimTurn, new THREE.PlaneGeometry(range, width).translate(range / 2, 0, 0), aimFill);
      for (const s of [-1, 1]) add(aimTurn, new THREE.PlaneGeometry(range, 0.05).translate(range / 2, s * width / 2, 0), aimEdge);
      add(aimTurn, new THREE.PlaneGeometry(0.05, width).translate(range, 0, 0), aimEdge);
    } else if (def.shape === 'cone') {
      add(aimTurn, new THREE.RingGeometry(0.4, range, 40, 1, -half, half * 2), aimFill);
      add(aimTurn, new THREE.RingGeometry(range - 0.06, range, 40, 1, -half, half * 2), aimEdge);
    } else if (def.shape === 'ground') {
      add(aimView, new THREE.RingGeometry(range - 0.04, range, 96), aimEdge);
      add(aimLand, new THREE.CircleGeometry(radius, 48), aimFill);
      add(aimLand, new THREE.RingGeometry(radius - 0.06, radius, 48), aimEdge);
    } else if (def.shape === 'self') {
      add(aimView, new THREE.CircleGeometry(radius, 64), aimFill);
      add(aimView, new THREE.RingGeometry(radius - 0.06, radius, 64), aimEdge);
    }
    aimBuilt = def;
  }
  // def = the held skill's `aim` (or null to hide); p = hero position; c = cursor on the ground; ready = off cooldown
  return function update(def, p, c, ready) {
    aimView.visible = !!(def && c);
    if (!aimView.visible) return;
    if (def !== aimBuilt) buildAim(def);
    aimView.position.set(p.x, 0.07, p.z);
    const a = Math.atan2(c.x - p.x, c.z - p.z);
    aimTurn.rotation.y = a - Math.PI / 2;
    const d = Math.min(def.range || 0, Math.hypot(c.x - p.x, c.z - p.z));
    aimLand.position.set(Math.sin(a) * d, 0, Math.cos(a) * d);
    aimFill.opacity = ready ? 0.2 : 0.06;   // dimmer while the skill is still cooling down
    aimEdge.opacity = ready ? 0.55 : 0.2;
  };
}
