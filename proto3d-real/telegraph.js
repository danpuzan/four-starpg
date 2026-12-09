// Enemy attack warnings on the ground: a shape that fills up until the blow lands - the player's cue to answer.
// Red when it has no height (get out of it); otherwise the height's color (orange low, gold mid, violet high).
// Enemy warnings must never be hidden or faked by the player's own spells (12/09 review), so only warnings have:
// a crisp dark outline, a bright rim that pulses faster as the blow nears, and they draw after every spell mark.
// The player's spell marks stay soft, outline-free glows (spells.js).
import * as THREE from 'three';
import { glowMat } from './gfx.js';
import { HEIGHT } from './data/combat.js';

const TELE_ORDER = 20;
const NO_HEIGHT = [1.9, 0.3, 0.14];

// time() = the game clock, for the rim's pulse
export function createTelegraph({ scene, time }) {
  return function telegraph(kind, x, z, angle, radius, halfAngle = 0, height = null) {
    const sector = (r0, r1, half) => new THREE.RingGeometry(r0, r1, 32, 1, -half, half * 2);
    const geo = kind === 'circle' ? new THREE.CircleGeometry(radius, 48) : sector(0.01, radius, halfAngle);
    const outlineGeo = kind === 'circle' ? new THREE.RingGeometry(radius, radius + 0.12, 48) : sector(0.01, radius + 0.12, halfAngle + 0.05);
    const rimGeo = kind === 'circle' ? new THREE.RingGeometry(radius - 0.08, radius, 48) : sector(radius - 0.08, radius, halfAngle);
    const col = height ? HEIGHT[height].color : NO_HEIGHT;
    // drawn after every spell mark and particle (render order) and lifted just above the spell marks, but still
    // depth-tested so bodies standing in a warning hide it as usual
    const onTop = (m, order) => {
      m.renderOrder = order;
      return m;
    };
    const outline = onTop(new THREE.Mesh(outlineGeo, new THREE.MeshBasicMaterial({ color: 0x050306, transparent: true, opacity: 0.55,
      depthWrite: false, side: THREE.DoubleSide })), TELE_ORDER);
    const edge = onTop(new THREE.Mesh(geo, glowMat(col.map(c => c * 0.68))), TELE_ORDER + 1);
    edge.material.opacity = 0.3;
    const fill = onTop(new THREE.Mesh(geo, glowMat(col)), TELE_ORDER + 2);
    fill.material.opacity = 0.5;
    fill.scale.setScalar(0.01);
    const rim = onTop(new THREE.Mesh(rimGeo, glowMat(col.map(c => c * 1.3))), TELE_ORDER + 3);
    const group = new THREE.Group();
    const parts = [outline, edge, fill, rim];
    for (const m of parts) {
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = angle - Math.PI / 2;
      group.add(m);
    }
    group.position.set(x, 0.1, z);
    scene.add(group);
    return {
      group,
      set(progress) {
        fill.scale.setScalar(Math.max(0.01, progress));
        rim.material.opacity = 0.55 + 0.45 * Math.sin(time() * (8 + progress * 22));
      },
      aim(a) { for (const m of parts) m.rotation.z = a - Math.PI / 2; },
      remove() {
        scene.remove(group);
        for (const m of parts) {
          m.geometry.dispose();
          m.material.dispose();
        }
      },
    };
  };
}
