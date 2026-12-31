// The plot as a mountain walk. Height is tension, the hour follows the act, and every scene has a lantern that lights as you reach it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { show, flat, hasWebGL, narrow, still } from '../../js/shell.js';
import { dice, noise, lerp, smooth, clamp, weatherOf } from '../../js/random.js';

const GAP = 17;
const CLOAKS = ['#c8452f', '#e0a02c', '#2f8f8a', '#7a4fa3', '#d9d2c0', '#3f6fb5', '#8f9f3f', '#c76b8e', '#5b4a3f'];

// zenith, horizon, sun, lit cloud, shaded cloud, height of the sun, stars, light on the ground
const HOURS = {
  opening: ['#14264d', '#f2a172', '#ff9a55', '#eda48c', '#3f4a7c', 0.05, 0.5, 0.75],
  setup: ['#3f7db4', '#f7d6a4', '#ffd79a', '#fff0dc', '#7f9dc4', 0.2, 0, 1],
  rising: ['#1f5f9e', '#bfdbe8', '#fff0d0', '#ffffff', '#7ba6cc', 0.5, 0, 1.15],
  crisis: ['#241d4c', '#ee6b3f', '#ff7436', '#f58e63', '#413262', 0.05, 0.25, 0.85],
  climax: ['#04070f', '#1d2b45', '#a9c4f2', '#3d5276', '#080e1c', 0.4, 0.8, 0.4],
  resolution: ['#1b3266', '#f7a988', '#ffa766', '#f0b09c', '#46588c', 0.05, 0.3, 0.8],
  epilogue: ['#4a92c8', '#ffe3ae', '#ffe9b8', '#fff7e6', '#90aed0', 0.17, 0, 1.15],
};
const hour = ([zenith, horizon, sun, lit, shade, high, stars, light]) => ({ zenith: new THREE.Color(zenith), horizon: new THREE.Color(horizon), sun: new THREE.Color(sun), lit: new THREE.Color(lit), shade: new THREE.Color(shade), high, stars, light });
const CLOCK = Object.fromEntries(Object.entries(HOURS).map(([k, v]) => [k, hour(v)]));

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }`;
const AIR = `
uniform vec3 zenith, horizon, sun, lit, shade, sunDir; uniform float light, time, flash, fog, place;
vec3 haze(vec3 colour, vec3 world) {
  vec3 ray = world - cameraPosition; float far = length(ray); ray /= far;
  float glow = pow(max(dot(ray, sunDir), 0.), 6.);
  vec3 air = mix(mix(horizon, zenith, .25), sun, glow * .55) + flash * .25;
  float low = smoothstep(7., -1.5, world.y + (noise(world.xz * .06 + time * .05) - .5) * 9.);
  colour = mix(colour, mix(shade, lit, .62) + flash * .3, low);
  return mix(colour, air, 1. - exp(-far * mix(.0042, .03, fog)));
}`;

const uniforms = Object.fromEntries(['zenith', 'horizon', 'sun', 'lit', 'shade'].map(k => [k, { value: new THREE.Color() }]));
Object.assign(uniforms, { sunDir: { value: new THREE.Vector3(0.3, 0.2, -1) }, light: { value: 1 }, stars: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, fog: { value: 0 }, place: { value: 0 }, lamps: { value: null }, count: { value: 1 } });

function mountain() {
  const canvas = document.querySelector('#art');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.3, 3000);
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.75, 0.82);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 ray; void main() { ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 ray; uniform float stars; ${NOISE} ${AIR}
      void main() {
        vec3 d = normalize(ray); float up = d.y;
        vec3 colour = mix(horizon, zenith, pow(smoothstep(-.02, .62, up), .62));
        float s = max(dot(d, sunDir), 0.);
        colour += sun * (pow(s, 7.) * .28 + pow(s, 90.) * .5) * light;
        colour += sun * smoothstep(.99955, .99975, s) * 9.;
        // thin high cloud, lit from the sun's side
        vec2 q = d.xz / (up + .12);
        float veil = smoothstep(.48, .9, fbm(q * vec2(.7, 2.) + time * .004)) * smoothstep(.03, .3, up);
        colour = mix(colour, mix(shade, lit, .55 + .45 * s) , veil * .5);
        vec2 cell = floor(d.xy * 260.); float star = step(.9965, hash(cell + floor(d.z * 40.)));
        colour += star * stars * smoothstep(.05, .4, up) * (.6 + .4 * sin(time * 2. + hash(cell) * 40.)) * (1. - veil);
        // ranges beyond ranges, painted by direction
        float turn = atan(d.x, -d.z);
        for (int k = 0; k < 4; k++) {
          float f = float(k); float x = turn * (3.4 + f * 1.7) + f * 17.;
          float rough = 1. - abs(noise(vec2(x * 1.7, f)) * 2. - 1.); rough = rough * .55 + (1. - abs(noise(vec2(x * 4.1, f + 9.)) * 2. - 1.)) * .28 + noise(vec2(x * 13., f)) * .1;
          float top = .055 - f * .022 + rough * (.13 - f * .012) - .03;
          float in_ = smoothstep(top + .0015, top - .0015, up);
          vec3 stone = mix(horizon, mix(zenith, shade, .5) * .55, .2 + f * .17);
          stone = mix(stone, mix(horizon, lit, .4), smoothstep(top, top - .09, up) * .75);
          stone += sun * pow(s, 10.) * .12;
          colour = mix(colour, stone, in_);
        }
        gl_FragColor = vec4(colour + flash * .5 * smoothstep(-.1, .5, up), 1.);
      }` }));
  scene.add(sky);

  // A sea of cloud, finer near the viewer.
  const sea = new THREE.PlaneGeometry(2, 2, 220, 220);
  const p = sea.attributes.position;
  for (let i = 0; i < p.count; i++) { const [x, y] = [p.getX(i), p.getY(i)]; p.setXYZ(i, Math.sign(x) * Math.abs(x) ** 2.4 * 1500, 0, Math.sign(y) * Math.abs(y) ** 2.4 * 1500); }
  sea.computeBoundingSphere();
  const clouds = new THREE.Mesh(sea, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms,
    vertexShader: `varying vec3 world; uniform float time; ${NOISE}
      float swell(vec2 q) { return (fbm(q * .018 + time * .006) - .5) * 17. + (fbm(q * .07 - time * .012) - .5) * 5.; }
      varying vec3 up; void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz; float h = swell(world.xz); float e = 1.5;
        up = normalize(vec3(h - swell(world.xz + vec2(e, 0)), e, h - swell(world.xz + vec2(0, e))));
        world.y += h - 3.; gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.); }`,
    fragmentShader: `varying vec3 world, up; ${NOISE} ${AIR}
      void main() {
        vec3 n = normalize(up + vec3(fbm(world.xz * .16) - .5, 0., fbm(world.xz * .16 + 7.) - .5) * .7);
        float d = max(dot(n, normalize(sunDir + vec3(0, .35, 0))), 0.);
        float deep = smoothstep(-8., 5., world.y);
        vec3 colour = mix(shade * .8, lit, clamp(d * .75 + deep * .45, 0., 1.) );
        vec3 ray = world - cameraPosition; float far = length(ray); ray /= far;
        float s = max(dot(ray, sunDir), 0.);
        colour += sun * pow(s, 5.) * .35 * light + flash * .4;
        colour = mix(colour, mix(horizon, lit, .4) + sun * pow(s, 6.) * .3, 1. - exp(-far * .0016));
        gl_FragColor = vec4(colour, 1.);
      }` }));
  clouds.frustumCulled = false;
  scene.add(clouds);

  const land = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'attribute float off; varying vec3 world, n; varying float path; void main() { world = position; n = normal; path = off; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 world, n; varying float path; uniform sampler2D lamps; uniform float count; ${NOISE} ${AIR}
      void main() {
        float grain = fbm(world.xz * .9), broad = fbm(world.xz * .12);
        vec3 m = normalize(n + vec3(noise(world.xz * 3.) - .5, 0., noise(world.zx * 3. + 9.) - .5) * .55);
        float flatness = smoothstep(.55, .82, m.y + (grain - .5) * .35);
        float snowline = smoothstep(9., 27., world.y + (broad - .5) * 22.);
        vec3 rock = mix(vec3(.055, .06, .085), vec3(.17, .155, .15), grain * .8 + noise(vec2(world.y * 1.6, broad * 5.)) * .3);
        vec3 moss = mix(vec3(.05, .075, .045), vec3(.13, .14, .06), grain);
        vec3 base = mix(rock, mix(moss, vec3(.78, .84, .92), snowline), flatness);
        float trail = smoothstep(1.25, .55, path + (grain - .5) * .7);
        base = mix(base, mix(vec3(.3, .24, .18), vec3(.62, .66, .74), snowline), trail * .75);
        float d = max(dot(m, sunDir), 0.);
        float back = pow(1. - max(dot(m, normalize(cameraPosition - world)), 0.), 3.);
        vec3 colour = base * (sun * d * 2.3 * light + mix(shade, zenith, .4) * (.55 + .45 * m.y) * (.5 + light * .5) + flash * 2.);
        colour += sun * back * .16 * light * smoothstep(-.4, .6, dot(sunDir, normalize(world - cameraPosition)));
        // the nearest lantern warms the ground around it
        float k = clamp(round(-world.z / ${GAP}. - 1.), 0., count - 1.);
        vec4 lamp = texelFetch(lamps, ivec2(int(k), 0), 0);
        vec3 to = lamp.xyz - world; float r = length(to);
        float on = smoothstep(k + .2, k + .85, place);
        vec3 fire = lamp.w > .5 ? vec3(.35, .75, 1.) : vec3(1., .5, .16);
        colour += base * fire * on * (max(dot(m, to / r), 0.) * .8 + .2) * 26. / (2. + r * r * .7) * (1. - light * .45);
        gl_FragColor = vec4(haze(colour, world), 1.);
      }` });
  // Trees, posts and people: a plain colour under the same air.
  const solid = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'attribute vec3 tint; varying vec3 world, n, c; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); world = w.xyz; n = normalize(mat3(instanceMatrix) * normal); c = tint; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 world, n, c; uniform sampler2D lamps; uniform float count; ${NOISE} ${AIR}
      void main() {
        vec3 m = normalize(n); float d = max(dot(m, sunDir), 0.) * .8 + .2 * max(-dot(m, normalize(world - cameraPosition)), 0.);
        vec3 colour = c * (sun * d * 2. * light + mix(shade, zenith, .3) * .8 + flash * 2.);
        colour += sun * pow(1. - max(dot(m, normalize(cameraPosition - world)), 0.), 3.) * .35 * light;
        float k = clamp(round(-world.z / ${GAP}. - 1.), 0., count - 1.); vec4 lamp = texelFetch(lamps, ivec2(int(k), 0), 0);
        vec3 to = lamp.xyz - world; float r = length(to);
        colour += c * (lamp.w > .5 ? vec3(.35, .75, 1.) : vec3(1., .5, .16)) * smoothstep(k + .2, k + .85, place) * (max(dot(m, to / r), 0.) + .15) * 14. / (1. + r * r) ;
        gl_FragColor = vec4(haze(colour, world), 1.);
      }` });
  const flame = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec2 kind; varying float on; varying float twist; uniform float place, time; void main() { twist = kind.y; on = .12 + .88 * smoothstep(kind.x + .2, kind.x + .85, place); on *= .92 + .08 * sin(time * 9. + kind.x * 3.) * sin(time * 5.3); vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = projectionMatrix[1][1] * 1500. / -v.z * (.35 + .65 * on); }',
    fragmentShader: 'varying float on, twist; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 60.) * 5. + exp(-r * 4.5) * .55 * (1. - r); gl_FragColor = vec4(mix(vec3(1., .55, .2), vec3(.35, .75, 1.), twist) * max(a, 0.) * on, 1.); }' });
  const falling = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...uniforms, kind: { value: 0 }, amount: { value: 0 }, tall: { value: 800 } },
    vertexShader: `attribute float n; uniform float time, kind, tall; varying float a; void main() {
      vec3 q = position * vec3(44., 26., 44.); float fast = mix(2.2, 30., kind);
      q.y -= time * fast * (.7 + .6 * n); q.x += time * mix(1.5, 5., kind) + sin(time * .8 + n * 40.) * (1. - kind);
      q = mod(q - cameraPosition + vec3(22., 13., 22.), vec3(44., 26., 44.)) - vec3(22., 13., 22.);
      vec4 v = viewMatrix * vec4(q + cameraPosition, 1.); gl_Position = projectionMatrix * v; a = smoothstep(22., 8., -v.z) * smoothstep(.6, 2.5, -v.z);
      gl_PointSize = tall * mix(.05 + .05 * n, .75, kind) / -v.z; }`,
    fragmentShader: 'uniform float kind, amount; uniform vec3 lit, horizon; varying float a; void main() { vec2 q = gl_PointCoord - .5; float s = smoothstep(.5, .1, length(q)); float r = smoothstep(.022, .0, abs(q.x + q.y * .16)) * smoothstep(.5, .1, abs(q.y)); gl_FragColor = vec4(mix(lit, vec3(.8), .5) + .12, mix(s * .85, r * .4, kind) * a * amount); }' });
  const drops = new THREE.BufferGeometry();
  const many = narrow() ? 1400 : 3600;
  drops.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: many * 3 }, Math.random), 3));
  drops.setAttribute('n', new THREE.BufferAttribute(Float32Array.from({ length: many }, Math.random), 1));
  const weather = new THREE.Points(drops, falling);
  weather.frustumCulled = false;
  scene.add(weather);

  const coat = new THREE.LatheGeometry([[0, 1.32], [0.13, 1.28], [0.2, 1.1], [0.24, 0.75], [0.36, 0.05], [0.3, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 10);
  const person = mergeGeometries([coat, new THREE.SphereGeometry(0.17, 10, 8).translate(0, 1.42, 0), new THREE.ConeGeometry(0.21, 0.36, 10).translate(0, 1.62, 0.04)].map(g => g.index ? g.toNonIndexed() : g));
  const pine = mergeGeometries([[0.95, 1.7, 1], [0.72, 1.5, 1.9], [0.45, 1.3, 2.8]].map(([r, h, y]) => new THREE.ConeGeometry(r, h, 6).translate(0, y, 0)));
  const post = mergeGeometries([new THREE.CylinderGeometry(0.045, 0.07, 3, 6).translate(0, 1.5, 0), new THREE.CylinderGeometry(0.035, 0.035, 0.8, 5).rotateZ(Math.PI / 2).translate(-0.35, 2.95, 0), new THREE.BoxGeometry(0.3, 0.05, 0.3).translate(-0.7, 2.8, 0), new THREE.BoxGeometry(0.26, 0.05, 0.26).translate(-0.7, 2.36, 0)]);

  let built = [];
  let plot;
  let track;
  let hours;
  let skies;

  function forest(geometry, places) {
    const mesh = new THREE.InstancedMesh(geometry.clone(), solid, places.length);
    const tint = new Float32Array(places.length * 3);
    const o = new THREE.Object3D();
    places.forEach(({ at, size = 1, turn = 0, colour }, i) => {
      o.position.set(...at); o.scale.setScalar(size); o.rotation.y = turn; o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      new THREE.Color(colour).toArray(tint, i * 3);
    });
    mesh.geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
    mesh.frustumCulled = false;
    built.push(mesh);
  }

  function build(next) {
    plot = next;
    for (const m of built) { scene.remove(m); m.geometry.dispose(); }
    built = [];
    const rand = dice(plot.title + plot.cast[0].last);
    const seed = rand() * 500;
    const n = plot.scenes.length;
    const top = plot.scenes.findLastIndex(s => s.phase === 'climax');
    const heights = plot.scenes.map((s, i) => (i <= top ? 9 + 40 * (i / top) ** 1.25 : lerp(49, 26, smooth(i, top, n + 2))) + s.tension * 2.6);
    const height = u => { const i = Math.floor(clamp(u - 1, 0, n - 1)); return lerp(heights[i], heights[Math.min(i + 1, n - 1)], smooth(clamp(u - 1, 0, n - 1) - i)); };
    const bend = z => Math.sin(z * 0.021 + seed) * 13 + Math.sin(z * 0.053 + seed * 2) * 4.5;
    track = { bend, height, n };

    // Finest beside the path, coarse at the edge of sight.
    const [across, along] = [narrow() ? 110 : 170, Math.ceil((n + 14) * GAP / (narrow() ? 1.9 : 1.25))];
    const [near, far] = [GAP * 3, -(n + 11) * GAP];
    const ground = (x, z) => {
      const d = Math.abs(x - bend(z));
      const crest = height(-z / GAP);
      const rough = 1 - Math.abs(noise(x * 0.07 + seed, z * 0.07) * 2 - 1);
      const fine = noise(x * 0.35, z * 0.35 + seed) - 0.5;
      const flank = crest - Math.max(0, d - 1.3) * 1.05 + (rough - 0.55) * Math.min(d * 0.95, 20) + fine * Math.min(d * 0.6, 3.2);
      const peaks = (1 - Math.abs(noise(x * 0.012 + seed, z * 0.012 + 40) * 2 - 1)) ** 2 * 92 * smooth(d, 45, 190) + (rough - 0.5) * 22 + fine * 5 - 34;
      return Math.max(flank, peaks);
    };
    const land_ = new THREE.BufferGeometry();
    const position = new Float32Array((across + 1) * (along + 1) * 3);
    const off = new Float32Array((across + 1) * (along + 1));
    const index = [];
    for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
      const k = j * (across + 1) + i;
      const u = i / across * 2 - 1;
      const z = lerp(near, far, j / along);
      const side = Math.sign(u) * (Math.abs(u) * 22 + Math.abs(u) ** 3 * 330);
      const x = bend(z) + side;
      position.set([x, ground(x, z), z], k * 3);
      off[k] = Math.abs(side);
      if (i < across && j < along) index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1);
    }
    land_.setAttribute('position', new THREE.BufferAttribute(position, 3));
    land_.setAttribute('off', new THREE.BufferAttribute(off, 1));
    land_.setIndex(index);
    land_.computeVertexNormals();
    const hill = new THREE.Mesh(land_, land);
    hill.frustumCulled = false;
    built.push(hill);

    const colour = Object.fromEntries(plot.cast.map((c, i) => [c.id, CLOAKS[i % CLOAKS.length]]));
    const lamps = new Float32Array(n * 4);
    const kinds = new Float32Array(n * 2);
    const flames = new Float32Array(n * 3);
    const people = [];
    const posts = plot.scenes.map((s, i) => {
      const z = -(i + 1) * GAP;
      const x = bend(z) + 1.5;
      const y = ground(x, z);
      const twist = s.events.some(e => e.family === 'twist');
      lamps.set([x - 0.7, y + 2.6, z, Number(twist)], i * 4);
      flames.set([x - 0.7, y + 2.58, z], i * 3);
      kinds.set([i, Number(twist)], i * 2);
      s.present.forEach((id, k) => {
        const [px, pz] = [bend(z) + (k % 2 ? 0.75 : -0.75) * (0.6 + k * 0.28), z + 0.9 - k * 0.55];
        people.push({ at: [px, ground(px, pz) - 0.05, pz], size: 0.95 + rand() * 0.15, turn: rand() * 6, colour: colour[id] });
      });
      return { at: [x, y - 0.1, z], colour: '#1a1410' };
    });
    forest(post, posts);
    forest(person, people);
    const trees = [];
    for (let i = 0; i < n * (narrow() ? 60 : 150); i++) {
      const z = lerp(near, far, rand());
      const side = (3.5 + rand() ** 2 * 60) * (rand() < 0.5 ? -1 : 1);
      const x = bend(z) + side;
      const y = ground(x, z);
      if (y > 0 && y < 25 + rand() * 8 && noise(x * 0.05, z * 0.05 + seed) > 0.4) trees.push({ at: [x, y - 0.4, z], size: 0.55 + rand() * 0.95, turn: rand() * 6, colour: y > 17 ? '#3b4f52' : '#16301f' });
    }
    if (trees.length) forest(pine, trees);
    const lights = new THREE.BufferGeometry();
    lights.setAttribute('position', new THREE.BufferAttribute(flames, 3));
    lights.setAttribute('kind', new THREE.BufferAttribute(kinds, 2));
    const fire = new THREE.Points(lights, flame);
    fire.frustumCulled = false;
    built.push(fire);
    scene.add(...built);

    uniforms.lamps.value?.dispose();
    uniforms.lamps.value = new THREE.DataTexture(lamps, n, 1, THREE.RGBAFormat, THREE.FloatType);
    uniforms.lamps.value.needsUpdate = true;
    uniforms.count.value = n;
    hours = ['opening', ...plot.scenes.map(s => s.phase), 'epilogue'].map(phase => CLOCK[phase] ?? CLOCK.rising);
    skies = ['', ...plot.scenes.map(weatherOf), ''];
  }

  const [eye, look, mouse] = [new THREE.Vector3(), new THREE.Vector3(), { x: 0, y: 0, sx: 0, sy: 0 }];
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });
  let strike = 0;

  function frame(place, seconds, step) {
    const time = still ? 0 : seconds;
    const i = Math.min(Math.floor(place), hours.length - 2);
    const f = place - i;
    const [a, b] = [hours[i], hours[i + 1]];
    for (const k of ['zenith', 'horizon', 'sun', 'lit', 'shade']) uniforms[k].value.lerpColors(a[k], b[k], f);
    const high = lerp(a.high, b.high, f);
    uniforms.sunDir.value.set(0.2, high, -1).normalize();
    uniforms.light.value = lerp(a.light, b.light, f);
    uniforms.stars.value = lerp(a.stars, b.stars, f);
    uniforms.time.value = time;
    uniforms.place.value = place;
    const [now, next] = [skies[i], skies[i + 1]];
    const part = kind => lerp(Number(now === kind), Number(next === kind), f);
    uniforms.fog.value = part('fog') * 0.5 + part('rain') * 0.12 + part('snow') * 0.1;
    const [rain, snow] = [part('rain'), part('snow')];
    falling.uniforms.kind.value = rain > snow ? 1 : 0;
    falling.uniforms.amount.value = still ? 0 : Math.max(rain, snow);
    const storm = plot.scenes[Math.round(place) - 1]?.phase === 'climax';
    strike = !still && storm && Math.random() < step * 0.22 ? 1 : strike * Math.exp(-step * 7);
    uniforms.flash.value = strike * (0.75 + 0.25 * Math.sin(seconds * 60));

    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, step * 3);
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, step * 3);
    const { bend, height, n } = track;
    const back = 1 - smooth(place, 0, 1);
    const out = smooth(place, n, n + 1);
    const z = -place * GAP;
    const behind = 9.5 + back * 5 + out * 4;
    eye.set(bend(z + behind) + mouse.sx * 2.5 - 1, height((-z - behind) / GAP) + 3.1 + back * 7 + out * 11 - mouse.sy * 1.2 + Math.sin(time * 0.5) * 0.08, z + behind);
    eye.y = Math.max(eye.y, height(-(z + behind * 0.5) / GAP) + 2.4, height(place) + 1.2);
    look.set(lerp(bend(z), bend(z - 14), 0.35), height(place) + 2.1 + back * 5 + out * 9, z - 4 - out * 30);
    camera.position.copy(eye);
    camera.lookAt(look);
    sky.position.copy(eye);
    clouds.position.set(eye.x, 0, eye.z);
    renderer.toneMappingExposure = 1.05;
    composer.render();
  }

  function resize(w, h, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w < h ? 62 : 46;
    // The words take the left of a wide window and the foot of a tall one, so the path sits in what is left.
    if (w < h) camera.setViewOffset(w, h, 0, h * 0.22, w, h); else camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    camera.updateProjectionMatrix();
    falling.uniforms.tall.value = h * ratio;
  }
  return { build, frame, resize, colours: CLOAKS };
}

await show({ id: 'ascent', mode: 'scroll', art: hasWebGL() ? mountain() : flat });
