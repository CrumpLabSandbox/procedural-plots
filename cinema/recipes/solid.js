// The test scene built in three dimensions, for the solid recipes. Measures are the flat scene's, 100 to a unit.
import * as THREE from 'three';
import { ease } from '../tests/scene.js';
const lerp = (a, b, k) => a + (b - a) * k;
export const at = (x, y, z = 0) => new THREE.Vector3((x - 640) / 100, (660 - y) / 100, z);

// style: ball, tube, block and cone give shapes; skin gives a surface for a colour; glow gives a lit one.
export function build({ t, cut, paint, style }) {
  const world = new THREE.Scene(), colour = paint.map(c => new THREE.Color().setRGB(...c.map(v => v / 255), THREE.SRGBColorSpace));
  let seed = 0;
  const add = (geometry, c, place, { shine, turn } = {}) => {
    const mesh = new THREE.Mesh(geometry, shine ? style.glow(colour[c], shine) : style.skin(colour[c], seed++));
    mesh.position.copy(place); if (turn) mesh.rotation.set(...turn);
    mesh.castShadow = !shine; mesh.receiveShadow = !shine; world.add(mesh); return mesh;
  };
  const ball = (c, p, r, scale = [1, 1, 1], more) => { const m = add(style.ball(r), c, p, more); m.scale.set(...scale); return m; };
  const block = (c, p, size, more) => add(style.block(...size), c, p, more);
  const limb = (c, a, b, r, q = r) => {
    const m = add(style.tube(q, r, a.distanceTo(b)), c, a.clone().lerp(b, 0.5));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); ball(c, a, r); ball(c, b, q); return m;
  };
  // A head seen from the side. f is 1 facing right.
  const head = (p, s, f, nod, hat) => {
    const g = new THREE.Group(), before = world.children.length, o = (x, y, z = 0) => new THREE.Vector3(x * s, y * s, z * s);
    ball(3, o(0, 0), 0.32 * s, [0.95, 1.1, 0.88]); ball(3, o(0.34, -0.02), 0.075 * s);
    for (const z of [0.15, -0.15]) ball(0, o(0.255, 0.07, z), 0.042 * s);
    if (hat) { ball(0, o(-0.09, -0.03), 0.34 * s, [0.95, 1.1, 1]); ball(4, o(-0.02, 0.19), 0.36 * s, [1, 0.72, 1]); block(4, o(0.3, 0.17), [0.36 * s, 0.06 * s, 0.5 * s]); }
    else { ball(0, o(-0.09, 0.12), 0.35 * s, [1, 0.95, 1]); ball(0, o(0.1, -0.25), 0.24 * s, [1, 0.8, 1]); }
    g.add(...world.children.slice(before)); g.position.copy(p); g.rotation.set(0, f > 0 ? -0.35 : Math.PI + 0.35, -nod); world.add(g);
  };

  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 80);
  let light;
  if (t < cut) {
    const turn = ease(t, 4.6, 5.8), leave = ease(t, 6.2, 7.4), sway = Math.sin(t * 1.3) * 0.03;
    block(1, at(640, 240, -1.7), [18, 10, 0.2]); block(0, at(640, 672, 1), [18, 0.2, 8]);
    block(2, at(165, 356, -1.55), [1.9, 4.12, 0.2]); block(1, at(165, 255, -1.43), [1.4, 1.5, 0.08]); block(1, at(165, 445, -1.43), [1.4, 1.75, 0.08]); ball(3, at(240, 372, -1.35), 0.09);
    block(2, at(1090, 255, -1.55), [2.2, 2.5, 0.2]); block(0, at(1090, 255, -1.45), [1.9, 2.2, 0.08]); ball(3, at(1130, 205, -1.4), 0.24, [1, 1, 0.2], { shine: 0.5 + 0.4 * turn }); block(2, at(1090, 255, -1.38), [0.1, 2.2, 0.08]);
    block(2, at(620, 243, -1.35), [3, 0.14, 0.5]);
    for (const [x, y, w, h, c] of [[517, 214, 0.34, 0.44, 3], [560, 206, 0.28, 0.6, 4], [699, 210, 0.18, 0.52, 2], [721, 206, 0.22, 0.6, 3]]) block(c, at(x, y, -1.3), [w, h, 0.32]);
    // Tom and his chair.
    const lean = lerp(-26, -4, turn), neck = at(930 + lean, 345), hip = at(930, 516), hand = at(lerp(802, 812, turn), lerp(412, 460, turn), 0.3);
    block(2, at(930, 550), [1.2, 0.14, 1]); block(2, at(984, 440), [0.14, 1.9, 1]);
    for (const x of [878, 982]) for (const z of [-0.42, 0.42]) block(2, at(x, 610, z), [0.13, 1.1, 0.13]);
    for (const z of [-0.2, 0.2]) { limb(0, at(925, 516, z), at(812, 512, z), 0.23, 0.19); limb(0, at(812, 512, z), at(822, 640, z), 0.18, 0.13); block(0, at(806, 645, z), [0.56, 0.22, 0.26]); }
    limb(2, hip, neck.clone().add(new THREE.Vector3(0.05, -0.38, 0)), 0.44, 0.4); head(neck.clone().add(new THREE.Vector3(-0.1, 0.4, 0)), 1.15, -1, lerp(0.4, -0.08, turn), false);
    for (const z of [-0.36, 0.42]) { const elbow = at(880, 470, z * 1.15), palm = hand.clone().setZ(z * 0.6); limb(2, neck.clone().add(new THREE.Vector3(-0.02, -0.36, z)), elbow, 0.18, 0.15); limb(2, elbow, palm, 0.14, 0.11); ball(3, palm, 0.14); }
    block(3, hand.clone().add(new THREE.Vector3(-0.05, lerp(0.36, 0.1, turn), -0.1)), [0.05, 0.85, 0.62], { turn: [0, 0.75, lerp(0.25, -1.2, turn)] });
    // Table and lamp.
    block(2, at(655, 496, 0.1), [2.6, 0.16, 1.5]); for (const x of [545, 765]) for (const z of [-0.5, 0.7]) block(2, at(x, 582, z), [0.16, 1.56, 0.16]);
    add(style.cone(0.19, 0.14, 0.34), 3, at(609, 470, 0.4)).castShadow = false;
    block(0, at(657, 30).add(new THREE.Vector3(sway / 2, 0, 0)), [0.05, 1.6, 0.05]); // The shade throws no shadow, which would cut the wall in two.
    add(style.cone(0.24, 0.66, 0.5), 4, at(657, 112).add(new THREE.Vector3(sway, 0, 0))).castShadow = false; ball(3, at(657, 142).add(new THREE.Vector3(sway, 0, 0)), 0.2, [1, 1, 1], { shine: 1 });
    // Ada and her case.
    const x = 380 - 46 * leave, f = leave > 0.5 ? -1 : 1, grip = at(x - f * 24, lerp(470, 452, leave), 0.55);
    for (const s of [-1, 1]) { const foot = x + s * (12 + 14 * leave); limb(0, at(x + s * 8, 560, s * 0.16), at(foot, 640, s * 0.16), 0.14, 0.11); block(0, at(foot + 9 * f, 648, s * 0.16), [0.46, 0.18, 0.24]); }
    add(style.cone(0.3, 0.66, 2), 4, at(x, 486)); limb(4, at(x, 440), at(x, 338), 0.34, 0.36);
    head(at(x + 4 * f, 268), 1.15, f, lerp(0.05, 0.28, turn), true);
    for (const z of [-0.42, 0.46]) { const palm = z > 0 ? grip : at(x + f * 10, 470, z), elbow = at(x - 12 * f, 410, z * 1.25); limb(4, at(x, 334, z * 0.85), elbow, 0.17, 0.15); limb(4, elbow, palm, 0.14, 0.12); ball(3, palm, 0.13); }
    const box = at(lerp(x - 42, x - f * 24, leave), lerp(605, 513, leave), 0.6); block(4, box, [0.96, 0.78, 0.3]); for (const d of [-0.26, 0.26]) block(0, box.clone().add(new THREE.Vector3(d, 0, 0.01)), [0.1, 0.8, 0.32]);
    light = { p: at(657, 175, 0.5), power: lerp(1, 0.62, turn), lamp: true };
    camera.position.set(-0.5, 4.3, 13.2); camera.lookAt(0, 2.95, 0);
  } else {
    const u = t - cut, lift = ease(t, 11.4, 12.6), wave = ease(t, 12.9, 13.6), k = lerp(1, 0.86, u / 7), away = lerp(-0.6, -3.4, u / 7), bob = Math.sin(t * 1.7) * 0.04;
    style.sea(add, t); block(1, at(640, 0, -13), [60, 40, 0.2]).receiveShadow = false;
    ball(3, at(-40, -95, -12), 0.85, [1, 1, 0.2], { shine: 0.9 }); ball(2, at(60 + u * 5, 15, -11.6), 1.5, [1.5, 0.16, 0.3]);
    for (const [x, r, hgt] of [[-420, 3.2, 0.55], [60, 3.6, 0.72], [560, 3, 0.4], [1130, 3.8, 0.66], [1720, 3.6, 0.6]]) ball(0, at(x, 590, -10.5), r, [1.35, hgt, 0.4]);
    const boat = new THREE.Group(), before = world.children.length, o = (x, y, z = 0) => new THREE.Vector3(x / 100, -y / 100, z);
    style.hull(add); block(4, o(-74, -34), [0.6, 0.5, 0.5]);
    limb(4, o(0, 0), o(0, -82), 0.42, 0.32); head(o(2, -142), 1.05, 1, 0, true);
    limb(4, o(6, -84, -0.34), o(26, -46, -0.42), 0.15, 0.13); limb(4, o(26, -46, -0.42), o(52, -30, -0.3), 0.13, 0.11);
    const joint = o(lerp(24, 54, wave), lerp(-46, -108, wave), 0.46), palm = o(lerp(52, 60, wave) + (wave === 1 ? Math.sin(t * 7) * 6 : 0), lerp(-34, -170, wave), 0.46);
    limb(4, o(6, -86, 0.36), joint, 0.15, 0.13); limb(4, joint, palm, 0.13, 0.1); ball(3, palm, 0.13);
    boat.add(...world.children.slice(before)); boat.position.copy(at(lerp(505, 330, u / 7), 560, away)).add(new THREE.Vector3(0, bob, 0)); boat.rotation.set(0, 0.25, Math.sin(t * 1.3) * 0.03); boat.scale.setScalar(k); world.add(boat);
    // The jetty, its planks, and Tom.
    for (let i = 0; i < 12; i++) block(2, at(805 + i * 56, 560, 0.1), [0.5, 0.14, 2]);
    for (const x of [830, 1010, 1200]) for (const z of [-0.7, 0.95]) block(0, at(x, 640, z), [0.24, 1.7, 0.24]); block(0, at(796, 512, 0.95), [0.24, 0.9, 0.24]);
    const x = 930;
    for (const s of [-1, 1]) { limb(0, at(x + s * 10, 420, s * 0.2), at(x + s * 16, 530, s * 0.2), 0.2, 0.14); block(0, at(x + s * 16 - 10, 540, s * 0.2), [0.56, 0.2, 0.28]); }
    limb(2, at(x, 400), at(x, 268), 0.4, 0.42); head(at(x - 6, 186), 1.15, -1, lerp(0.22, -0.12, lift), false);
    limb(2, at(x + 6, 262, -0.42), at(x + 24, 340, -0.55), 0.17, 0.15); limb(2, at(x + 24, 340, -0.55), at(x + 12, 404, -0.5), 0.14, 0.12); ball(3, at(x + 12, 410, -0.5), 0.13);
    const elbow = at(lerp(x - 34, x - 72, lift), lerp(336, 236, lift), 0.6), hand = at(lerp(x - 58, x - 106, lift), lerp(398, 142, lift), 0.6), lamp = hand.clone().add(new THREE.Vector3(0, -0.52, 0));
    limb(2, at(x - 12, 262, 0.42), elbow, 0.18, 0.15); limb(2, elbow, hand, 0.15, 0.12); ball(3, hand, 0.14);
    block(0, hand.clone().add(new THREE.Vector3(0, -0.16, 0)), [0.05, 0.2, 0.05]); ball(3, lamp, 0.18, [1, 1.2, 1], { shine: 1 }); for (const d of [0.26, -0.26]) block(4, lamp.clone().add(new THREE.Vector3(0, d, 0)), [0.46, 0.1, 0.46]);
    light = { p: lamp.clone().add(new THREE.Vector3(-0.5, -0.1, 1.1)), power: lerp(0.35, 0.6, lift) };
    camera.position.set(-0.6, 3.9, 13.4); camera.lookAt(0, 2.9, 0);
  }

  const warm = colour[3].clone().lerp(new THREE.Color(1, 0.72, 0.4), 0.45), cold = colour[1].clone().lerp(new THREE.Color(0.7, 0.8, 1), 0.6);
  const lamp = new THREE.PointLight(warm, 42 * light.power * style.bright, 0, 1.7); lamp.position.copy(light.p); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.004; lamp.shadow.radius = 5; lamp.shadow.camera.near = 0.35;
  const moon = new THREE.DirectionalLight(cold, light.lamp ? 1.1 : 3 * style.moon); moon.position.set(-5, 8, 9); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.001; moon.shadow.normalBias = 0.03; moon.shadow.radius = 6; Object.assign(moon.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9 });
  world.add(lamp, moon, new THREE.HemisphereLight(cold, colour[0], light.lamp ? 0.9 : 1.6 * style.moon));
  return { world, camera };
}

let renderer;
// Draws the built scene and gives its shapes back to the graphics card.
export function show(ctx, w, h, { world, camera }) {
  if (!renderer) { renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(w, h, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; }
  renderer.render(world, camera); ctx.drawImage(renderer.domElement, 0, 0, w, h);
  world.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); o.shadow?.dispose?.(); });
}
