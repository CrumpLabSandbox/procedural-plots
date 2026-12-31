// Clay: soft lumps with thumb marks, posed twelve times a second. The surface changes a little with each pose.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { build, show } from './solid.js';
import { layer, hash, noise } from './lib.js';
export const palette = 'orchard', fps = 12;
let marks, pose = 0;
// Thumb prints and dents, as a height map.
function prints() {
  const n = 512, c = layer(n, n), image = c.createImageData(n, n), lump = noise(n, n, 46, 3), fine = noise(n, n, 5, 4), spots = Array.from({ length: 13 }, (_, i) => [hash(i, 1) * n, hash(i, 2) * n, 34 + hash(i, 3) * 26, hash(i, 4) * 3]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = lump[y * n + x] * 150 + fine[y * n + x] * 26 + 40;
    for (const [a, b, r, turn] of spots) { const u = (x - a) * Math.cos(turn) + (y - b) * Math.sin(turn), q = (y - b) * Math.cos(turn) - (x - a) * Math.sin(turn), d = Math.hypot(u, q * 0.7) / r; if (d < 1) v += (Math.sin(Math.hypot(u, (q + 14) * 0.8) * 1.1) * 13 - 24) * (1 - d * d); }
    image.data.set([v, v, v, 255], (y * n + x) * 4);
  }
  c.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(c.canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; return map;
}
// Pushes a smooth shape about, so nothing is quite round or straight.
function knead(g, size) {
  const p = g.attributes.position, s = hash(Math.round(size * 997), 1) * 9 + pose % 3 * 0.25;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = size * 0.045; p.setXYZ(i, x + Math.sin(y * 5 + z * 4 + s) * k, y + Math.sin(x * 5 + z * 3 + s * 2) * k, z + Math.sin(x * 4 + y * 5 + s * 3) * k); }
  g.computeVertexNormals(); return g;
}
const style = {
  bright: 0.8, moon: 0.6,
  skin(c, seed) { const m = marks.clone(); m.needsUpdate = true; m.offset.set(hash(seed, 1), hash(seed, 2) + (pose % 4) * 0.012); return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.62, bumpMap: m, bumpScale: 2.4, clearcoat: 0.12, clearcoatRoughness: 0.6, sheen: 0.3 }); },
  glow: (c, k) => new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(0.6 + 0.6 * k) }),
  ball: r => knead(new THREE.SphereGeometry(r, 26, 20), r), tube: (a, b, l) => knead(new THREE.CylinderGeometry(a, b, l, 24, 8, true), (a + b) / 2), cone: (a, b, l) => knead(new THREE.CylinderGeometry(a, b, l, 32, 10), a),
  block: (...size) => { const s = Math.min(...size); return knead(new RoundedBoxGeometry(...size, 4, s * 0.38), Math.min(s, 0.6)); },
  sea(add, t) {
    // Rolls of clay laid side by side, which slide against each other.
    for (let i = 0; i < 20; i++) add(knead(new THREE.CapsuleGeometry(0.36, 34, 8, 20), 0.5), 1, new THREE.Vector3(Math.sin(t * 0.8 + i * 1.9) * 0.3, -0.12 + Math.sin(t * 1.3 + i * 2.4) * 0.05, 2.6 - i * 0.62), { turn: [0, 0, Math.PI / 2] });
  },
  hull(add) { const m = add(knead(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), 0.6), 2, new THREE.Vector3(0, 0.12, 0)); m.scale.set(1.65, 0.62, 0.66); m.material.side = THREE.DoubleSide; },
};
export function draw(ctx, { t, cut, paint, w, h, drawing }) { marks ??= prints(); pose = drawing; show(ctx, w, h, build({ t, cut, paint, style })); }
