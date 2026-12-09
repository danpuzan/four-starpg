// Small shared graphics helpers used by several modules.
import * as THREE from 'three';

// a glowing, additive, unlit material (colors above 1 bloom)
export function glowMat(color) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
}
