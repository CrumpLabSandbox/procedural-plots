// Low-poly: solid shapes with few, flat faces, one colour each, under a real light with real shadows.
import * as THREE from 'three';
import { build, show } from './solid.js';
import { hash } from './lib.js';
export const palette = 'harbour', fps = 24;
const skin = c => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.85 });
const style = {
  bright: 1, moon: 1.15, skin, glow: (c, k) => new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(0.6 + 0.6 * k) }),
  ball: r => new THREE.IcosahedronGeometry(r, r > 0.2 ? 1 : 0), block: (...size) => new THREE.BoxGeometry(...size),
  tube: (a, b, l) => new THREE.CylinderGeometry(a, b, l, 7), cone: (a, b, l) => new THREE.CylinderGeometry(a, b, l, 9),
  sea(add, t) {
    const g = new THREE.PlaneGeometry(44, 24, 40, 22), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = hash(i, 1), x = p.getX(i) + (a - 0.5) * 0.6, y = p.getY(i) + (hash(i, 2) - 0.5) * 0.6; p.setXYZ(i, x, y, Math.sin(t * 1.4 + a * 6.3) * 0.09 + Math.sin(x * 0.7 + t) * 0.07); }
    add(g, 1, new THREE.Vector3(0, 0, -2)).rotation.x = -Math.PI / 2;
  },
  hull(add) {
    const g = new THREE.CylinderGeometry(1.6, 1.15, 0.6, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { p.setZ(i, p.getZ(i) * 0.4); if (p.getY(i) > 0) p.setY(i, p.getY(i) + 0.16 * (p.getX(i) / 1.6) ** 4); }
    g.computeVertexNormals(); add(g, 2, new THREE.Vector3(0, 0, 0));
  },
};
export function draw(ctx, { t, cut, paint, w, h }) { show(ctx, w, h, build({ t, cut, paint, style })); }
