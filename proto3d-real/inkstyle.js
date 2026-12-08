// Graphic ink look for 3D models (Dan 12/08): hard two-tone shading - heavy black shadow, light only where a
// surface faces the key light (upper chest, abs, the mask) - plus thin black contour lines around every form.
// Because it is all computed per frame from the 3D shape, it animates seamlessly: no texture is stretched.
import * as THREE from 'three';

// key light fixed relative to the screen (from above, slightly left, toward the viewer), so the look holds at any camera angle
const KEY = new THREE.Vector3(-0.2, 0.62, 0.76).normalize();

// one material per tone set; cut = how squarely a surface must face the light to be lit (higher = more of it black)
export function inkMaterial({ light, shadow = 0x0b0a0d, cut = 0.45, mid = 0 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      // colors are given as they should look on screen; the frame is converted to sRGB at the end, so convert to linear here
      uLight: { value: new THREE.Color(light).convertSRGBToLinear() },
      uShadow: { value: new THREE.Color(shadow).convertSRGBToLinear() },
      uKey: { value: KEY },
      uCut: { value: cut },
      uMid: { value: mid },
      uFlash: { value: 0 },
    },
    vertexShader: `
      varying vec3 vN;
      void main() {
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uLight, uShadow, uKey;
      uniform float uCut, uMid, uFlash;
      varying vec3 vN;
      void main() {
        float d = dot(normalize(vN), uKey);
        // a crisp edge between light and shadow (a hair of softness so it doesn't shimmer while moving)
        float lit = smoothstep(uCut - 0.02, uCut + 0.02, d);
        // optional mid tone: a thin band of dark grey before full black, like a second ink wash
        float mid = uMid * smoothstep(uCut - 0.3, uCut - 0.26, d) * (1.0 - lit);
        vec3 c = mix(uShadow, uLight, lit) + (uLight - uShadow) * mid * 0.22;
        c = mix(c, vec3(1.0), uFlash);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

// thin contour lines: a slightly inflated back-face copy of each mesh, in ink black, a fixed width on screen
export function outlineMaterial(width = 0.0035) {
  return new THREE.ShaderMaterial({
    uniforms: { uWidth: { value: width } },
    side: THREE.BackSide,
    vertexShader: `
      uniform float uWidth;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uWidth * -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`,
  });
}

// swap a model into the ink look and back. map: original material -> ink material (or null to leave as is)
export function inkify(root, map, outline) {
  const swaps = [];
  const hulls = [];
  root.traverse((o) => {
    if (!o.isMesh || o.userData.inkHull) return;
    const ink = map.get(o.material);
    if (ink === undefined) return;
    swaps.push([o, o.material, ink || o.material]);
    if (ink && outline && o.geometry.attributes.normal) {
      const hull = new THREE.Mesh(o.geometry, outline);
      hull.userData.inkHull = true;
      hull.visible = false;
      o.add(hull);
      hulls.push(hull);
    }
  });
  return {
    set(on) {
      for (const [o, orig, ink] of swaps) o.material = on ? ink : orig;
      for (const h of hulls) h.visible = on;
    },
  };
}
