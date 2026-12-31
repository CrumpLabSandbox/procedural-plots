// The plot as a braid. Every character is a strand of silk, and each scene is a ring that draws together whoever is there.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { show, flat, hasWebGL, narrow, stacked, still } from '../../js/shell.js';
import { dice, noise, lerp, smooth, clamp } from '../../js/random.js';

const GAP = 11;
const FINE = 24;
// Madder, weld, indigo, undyed wool, cochineal, woad, lichen, logwood, walnut
const DYES = ['#c23a24', '#e0a51f', '#2f5fae', '#efe2c4', '#c43a78', '#5fb0b8', '#8fa03c', '#7d56a8', '#9a6238'];
const GROUND = '#07100d';

function braid() {
  const canvas = document.querySelector('#art');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(GROUND);
  scene.fog = new THREE.Fog(GROUND, 12, 75);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.7, 0.8));
  composer.addPass(new OutputPass());

  const fibres = narrow() ? 26 : 60;
  const loose = narrow() ? 90 : 220;
  const steps = narrow() ? 220 : 360;
  const reach = 9;
  const uniforms = { path: { value: null }, from: { value: 0 }, gap: { value: GAP }, reach: { value: reach }, time: { value: 0 }, pixel: { value: 0.001 }, ground: { value: new THREE.Color(GROUND) } };

  // One ribbon, bent along the path of its strand by the vertex shader.
  const ribbon = new THREE.InstancedBufferGeometry();
  const along = new Float32Array((steps + 1) * 4);
  const index = [];
  for (let i = 0; i <= steps; i++) {
    along.set([i / steps, -1, i / steps, 1], i * 4);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  ribbon.setAttribute('position', new THREE.BufferAttribute(new Float32Array((steps + 1) * 6), 3));
  ribbon.setAttribute('along', new THREE.BufferAttribute(along, 2));
  ribbon.setIndex(index);
  const silk = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec2 along; attribute vec4 fibre; attribute vec3 dye; attribute float row;
      uniform sampler2D path; uniform float from, gap, reach, time, pixel;
      varying vec3 world, along_, out_, colour; varying vec2 shade; varying float left;
      vec4 at(float u, float line) { float x = clamp((u + 2.) * ${FINE}., 0., float(textureSize(path, 0).x - 2)); int i = int(x); return mix(texelFetch(path, ivec2(i, int(line)), 0), texelFetch(path, ivec2(i + 1, int(line)), 0), fract(x)); }
      vec3 place(float u, out vec3 off) {
        vec4 p = at(u, row * 2.), q = at(u, row * 2. + 1.);
        float a = fibre.x + u * fibre.w * 9., wild = 1. - smoothstep(.1, .45, p.z);
        float r = p.z * sqrt(fibre.y);
        off = vec3(0., sin(a), cos(a));
        vec3 w = off * r;
        w.yz += vec2(sin(u * 5. + fibre.z * 40.), cos(u * 4.3 + fibre.z * 70.)) * min(p.z, .8) * mix(.5, .16, wild) * fibre.w;
        w.y += sin(u * 90. + time * 34. + row) * .007 * q.y * step(.5, fibre.w) + sin(u * 1.7 + time * .5 + row * 2.) * .05;
        return vec3(u * gap, p.xy) + w;
      }
      void main() {
        float u = from + along.x * reach; vec3 off, o2;
        vec3 here = place(u, off), next = place(u + .012, o2);
        vec4 p = at(u, row * 2.), q = at(u, row * 2. + 1.);
        along_ = normalize(next - here); out_ = off; world = here;
        left = p.w - fibre.z * .92; shade = vec2(fibre.y, q.x); colour = dye;
        vec3 eye = here - cameraPosition; float far = length(eye);
        float thick = max(.0125 + .008 * fibre.z, pixel * far * .55) * smoothstep(0., .06, left);
        vec3 side = normalize(cross(along_, eye));
        gl_Position = projectionMatrix * viewMatrix * vec4(here + side * along.y * thick, 1.);
      }`,
    fragmentShader: `
      uniform vec3 ground; varying vec3 world, along_, out_, colour; varying vec2 shade; varying float left;
      float sheen(vec3 t, vec3 h, float p) { float d = dot(t, h); return pow(sqrt(max(1. - d * d, 0.)), p); }
      void main() {
        if (left < 0.) discard;
        vec3 t = normalize(along_), v = normalize(cameraPosition - world);
        vec3 key = normalize(vec3(-.35, .9, .55)), rim = normalize(vec3(.6, .15, -.8));
        float hide = mix(.3, 1., smoothstep(.05, .9, shade.x)) * (.45 + .55 * smoothstep(-.7, .7, dot(out_, key)));
        float d = dot(t, key); d = sqrt(max(1. - d * d, 0.));
        vec3 c = colour * (.05 + .62 * d) * hide;
        c += (colour * .7 + .3) * sheen(t, normalize(key + v), 90.) * .85 * hide;
        c += colour * sheen(t, normalize(key + v), 14.) * .28 * hide;
        c += (colour * .6 + vec3(.25, .3, .3)) * sheen(t, normalize(rim + v), 40.) * .3 * smoothstep(-.2, .8, dot(out_, rim));
        c = mix(c, vec3(dot(c, vec3(.3, .5, .2))) * vec3(.5, .47, .42), shade.y * .88);
        float far = length(cameraPosition - world);
        gl_FragColor = vec4(mix(c, ground, smoothstep(14., 80., far)), 1.);
      }` });
  const threads = new THREE.Mesh(ribbon, silk);
  threads.frustumCulled = false;
  scene.add(threads);

  const brass = new THREE.MeshStandardMaterial({ color: '#d8a24a', metalness: 1, roughness: 0.24, envMapIntensity: 0.9 });
  const copper = new THREE.MeshStandardMaterial({ color: '#d2542c', metalness: 1, roughness: 0.22, envMapIntensity: 1.1 });
  const hoop = new THREE.TorusGeometry(1, 0.032, 14, 120).rotateY(Math.PI / 2);
  const lamp = new THREE.PointLight('#ffdf9e', 60, 20);
  scene.add(lamp);

  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 700 * 3 }, Math.random), 3));
  const motes = new THREE.Points(dust, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: uniforms.time, tall: { value: 800 } },
    vertexShader: 'uniform float time, tall; varying float a; void main() { vec3 b = vec3(34., 14., 18.); vec3 q = position * b + vec3(time * .12, sin(time * .2 + position.x * 40.) * .4, 0.); q = mod(q - cameraPosition + b * .5, b) - b * .5; vec4 v = viewMatrix * vec4(q + cameraPosition, 1.); gl_Position = projectionMatrix * v; a = smoothstep(1., 5., -v.z) * smoothstep(17., 9., -v.z) * (.3 + .7 * position.z); gl_PointSize = tall * .035 / -v.z; }',
    fragmentShader: 'varying float a; void main() { gl_FragColor = vec4(vec3(1., .85, .6) * smoothstep(.5, 0., length(gl_PointCoord - .5)) * a * .35, 1.); }' }));
  motes.frustumCulled = false;
  scene.add(motes);

  const names = document.createElement('div');
  names.id = 'names';
  names.setAttribute('aria-hidden', 'true');
  document.body.append(names);

  let rings = [];
  let plot;
  let strands;
  let turns;

  function build(next) {
    plot = next;
    const rand = dice(plot.title + plot.cast[0].last);
    const n = plot.scenes.length;
    const m = plot.cast.length;
    const seed = rand() * 100;

    // How far the braid has turned by each scene. A twist throws it over.
    turns = [0];
    for (const s of plot.scenes) turns.push(turns.at(-1) + 1.5 + s.tension * 0.35 + (s.events.some(e => e.family === 'twist') ? Math.PI * 1.5 : 0));
    turns.push(turns.at(-1) + 1.5);
    const together = { win: 1, mixed: 0.55, lose: 0.12 }[plot.ending] ?? 0.5;

    const wide = (n + 6) * FINE;
    const data = new Float32Array(wide * (m + 1) * 2 * 4);
    strands = plot.cast.map((c, k) => {
      const here = [0, ...plot.scenes.map(s => Number(s.present.includes(c.id))), together];
      const first = Math.max(1, here.indexOf(1));
      const end = plot.scenes.findIndex(s => s.status.includes(`dead(${c.id})`) || s.status.includes(`gone(${c.id})`)) + 1;
      if (end) here[n + 1] = 0;
      const turn = k / m * Math.PI * 2;
      const at = u => {
        const v = clamp(u, 0, n + 1);
        const i = Math.min(Math.floor(v), n);
        const f = smooth(v - i);
        const near = lerp(here[i], here[i + 1], f);
        const strain = lerp(plot.scenes[i - 1]?.tension ?? 0, plot.scenes[i]?.tension ?? 0, f);
        const open = Math.sin((v - i) * Math.PI) ** 2;
        const a = turn + lerp(turns[i], turns[i + 1], v - i);
        const r = 0.36 + m * 0.012 + open * (0.42 - strain * 0.09);
        const y = Math.sin(turn * 1.7 + 0.6) * 2.5 + (noise(u * 0.7 + k * 9, seed) - 0.5) * 2.4;
        const z = -1 - Math.abs(Math.cos(turn)) * 2.6 + (noise(u * 0.6, k * 7 + seed) - 0.5) * 2;
        const p = [lerp(y, Math.sin(a) * r, near), lerp(z, Math.cos(a) * r, near)];
        // Every strand is drawn in from outside just before its first scene.
        const early = first <= 2 ? 0 : 1 - smooth(u, first - 1.6, first - 0.2);
        p[0] += early * (k % 2 ? 5 : -5);
        const last = end ? smooth(u, end - 0.1, end + 0.55) : 0;
        const tail = smooth(u, n + 1, n + 2.4);
        p[0] -= last * last * 2.2 + tail * (1 - together) * (k - m / 2) * 0.8;
        let life = 1;
        if (first > 2) life = smooth(u, first - 1.6, first - 1);
        if (end) life = Math.min(life, 1 - smooth(u, end + 0.1, end + 0.75));
        life = Math.min(life, 1 - smooth(u, n + 1.2, n + 2.6));
        const spread = 0.15 + (1 - near) * 0.05 + open * 0.05 - strain * 0.012 + last * 0.7 + tail * 0.5 + early * 0.25;
        return { p, spread, life, dark: end ? smooth(u, end - 0.25, end + 0.3) : 0, strain: strain * near };
      };
      for (let x = 0; x < wide; x++) {
        const s = at(x / FINE - 2);
        data.set([...s.p, s.spread, s.life], (k * 2 * wide + x) * 4);
        data.set([s.dark, s.strain, 0, 0], ((k * 2 + 1) * wide + x) * 4);
      }
      return { id: c.id, at };
    });
    for (let x = 0; x < wide; x++) data.set([0, 0, 13, 1], (m * 2 * wide + x) * 4);
    uniforms.path.value?.dispose();
    uniforms.path.value = new THREE.DataTexture(data, wide, (m + 1) * 2, THREE.RGBAFormat, THREE.FloatType);
    uniforms.path.value.needsUpdate = true;

    // The strands, then loose threads far behind them: all the plots that were not told.
    const total = m * fibres + loose;
    const [fibre, dye, row] = [new Float32Array(total * 4), new Float32Array(total * 3), new Float32Array(total)];
    for (let i = 0; i < total; i++) {
      const k = Math.min(Math.floor(i / fibres), m);
      const far = k === m;
      fibre.set(far ? [Math.PI + (rand() - 0.5) * 2.4, 0.25 + rand() * 0.75, rand() * 0.5, 0] : [rand() * 6.283, rand(), rand(), 1], i * 4);
      const colour = new THREE.Color(DYES[far ? Math.floor(rand() * DYES.length) : k % DYES.length]);
      if (far) colour.multiplyScalar(0.3); else colour.offsetHSL((rand() - 0.5) * 0.025, 0, (rand() - 0.5) * 0.08);
      colour.toArray(dye, i * 3);
      row[i] = k;
    }
    ribbon.setAttribute('fibre', new THREE.InstancedBufferAttribute(fibre, 4));
    ribbon.setAttribute('dye', new THREE.InstancedBufferAttribute(dye, 3));
    ribbon.setAttribute('row', new THREE.InstancedBufferAttribute(row, 1));
    ribbon.instanceCount = ribbon._maxInstanceCount = total;

    for (const r of rings) scene.remove(r);
    rings = plot.scenes.map((s, i) => {
      const twist = s.events.some(e => e.family === 'twist');
      const ring = new THREE.Mesh(hoop, twist ? copper : brass);
      ring.position.x = (i + 1) * GAP;
      ring.scale.setScalar(1.28 - s.tension * 0.12);
      ring.rotation.set(0, twist ? 0.65 : (rand() - 0.5) * 0.2, twist ? 0.5 : (rand() - 0.5) * 0.16);
      return ring;
    });
    scene.add(...rings);

    names.replaceChildren(...plot.cast.map((c, k) => {
      const label = document.createElement('span');
      label.textContent = c.first;
      label.style.color = `color-mix(in oklab, ${DYES[k % DYES.length]}, #fff 25%)`;
      return label;
    }));
  }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });
  const [look, spot] = [new THREE.Vector3(), new THREE.Vector3()];

  function label(place) {
    const n = plot.scenes.length;
    const i = Math.round(place);
    const clear = i >= 1 && i <= n ? 1 - smooth(Math.abs(place - i), 0.1, 0.3) : 0;
    const shown = [];
    strands.forEach(({ id, at }, k) => {
      const span = names.children[k];
      const on = clear > 0.02 && plot.scenes[i - 1].present.includes(id);
      span.style.opacity = on ? clear : 0;
      if (!on) return;
      const u = i + 0.36;
      const { p } = at(u);
      spot.set(u * GAP, p[0], p[1]).project(camera);
      shown.push({ span, x: (spot.x + 1) / 2 * innerWidth, y: (1 - spot.y) / 2 * innerHeight });
    });
    // Names stand in a column beside the braid, in the order of their strands.
    shown.sort((a, b) => a.y - b.y);
    const middle = shown.reduce((sum, s) => sum + s.y, 0) / shown.length;
    shown.forEach((s, j) => { s.span.style.transform = `translate(${Math.min(shown[0].x + 26, innerWidth - 90)}px, ${middle + 64 + j * 24}px)`; });
  }

  function frame(place, seconds, step) {
    const time = still ? 0 : seconds;
    uniforms.time.value = time;
    const grain = reach / steps;
    uniforms.from.value = Math.floor((place - 1.6) / grain) * grain;
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, step * 3);
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, step * 3);
    const n = plot.scenes.length;
    const back = 1 - smooth(place, 0, 1);
    const out = smooth(place, n, n + 1);
    const between = Math.sin(clamp(place - Math.floor(place)) * Math.PI) ** 2;
    const strain = lerp(plot.scenes[Math.floor(place) - 1]?.tension ?? 0, plot.scenes[Math.floor(place)]?.tension ?? 0, place % 1);
    const x = place * GAP;
    camera.position.set(x - 6.2 - back * 1.5 - between * 1.5 + mouse.sx * 2, 1.7 + back * 1.6 + Math.sin(place * 1.3) * 0.9 - mouse.sy * 2, 9.6 - strain * 0.7 + back * 2.5 + out * 5 - between * 1.6);
    look.set(x + 1.6 + back * 5, 0.1, 0);
    camera.up.set(Math.sin(place * 0.9) * 0.06, 1, 0);
    camera.lookAt(look);
    lamp.position.set(x - 1, 3.5, 3.5);
    rings.forEach((r, i) => { r.visible = Math.abs(i + 1 - place) < 7; });
    composer.render();
    label(place);
  }

  function resize(w, h, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w < h ? 58 : 36;
    if (stacked.matches) camera.setViewOffset(w, h, 0, h * 0.36, w, h); else camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    camera.updateProjectionMatrix();
    uniforms.pixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * ratio);
    motes.material.uniforms.tall.value = h * ratio;
  }
  return { build, frame, resize, colours: DYES };
}

await show({ id: 'threads', mode: 'scroll', art: hasWebGL() ? braid() : flat });
