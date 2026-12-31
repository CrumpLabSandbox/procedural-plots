// The plot as ink in water. Every character is an ink, every event is a way of moving, and the page is never the same twice.
// The water is a stable-fluids simulation (Stam, 1999) run on the graphics card. Ink is stored as how much light it takes out of the paper.
import { show, flat, narrow, stacked, still } from '../shell.js';
import { clamp, dice, smooth } from '../random.js';

// Iron gall, vermilion, indigo, gamboge, malachite, carmine, violet, sepia, turquoise
const INKS = ['#1b1c2b', '#d8321c', '#1d43a8', '#e2a010', '#0f7a5c', '#c01460', '#6a2c9c', '#7a4320', '#1593a8'];
const LETTERS = '#141318';

// Which movement each family of events makes.
const MOVES = {
  clash: ['conflict', 'climax', 'betrayal', 'crime', 'rupture', 'sabotage'],
  dance: ['love', 'alliance', 'repair', 'gift', 'bargain', 'work'],
  bloom: ['discovery', 'inquiry', 'secret', 'uncanny', 'twist'],
  sink: ['loss', 'sacrifice', 'epilogue', 'reflection'],
  sweep: ['journey', 'arrival', 'message'],
  burst: ['accident', 'capture'],
  veil: ['deception'],
};
const moveOf = Object.fromEntries(Object.entries(MOVES).flatMap(([move, families]) => families.map(f => [f, move])));

// Each gives the brushes at second t: position around the middle of the picture, velocity, size and strength.
const TAU = Math.PI * 2;
const GESTURES = {
  clash: (t, k, n, r) => {
    const side = k % 2 ? 1 : -1;
    const lane = (Math.floor(k / 2) - (Math.ceil(n / 2) - 1) / 2) * 0.17;
    return { x: side * (0.42 - t * 0.05), y: lane + r * 0.05 + Math.sin(t * 5 + k) * 0.015, dx: -side * 1.5, dy: Math.sin(t * 3 + k) * 0.25, size: 0.024, on: t < 1.5 };
  },
  dance: (t, k, n) => {
    const a = k / n * TAU + t * 2.6;
    const d = 0.27 - t * 0.055;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, dx: -Math.sin(a) * 0.62, dy: Math.cos(a) * 0.62, size: 0.02, on: t < 2.9 };
  },
  bloom: (t, k, n) => {
    const a = k / n * TAU + t * 9;
    return { x: Math.cos(a) * (0.03 + t * 0.04), y: Math.sin(a) * (0.03 + t * 0.04), dx: Math.cos(a) * 0.75, dy: Math.sin(a) * 0.75, size: 0.018, on: t < 1.9 };
  },
  sink: (t, k, n, r) => ({ x: ((k + 0.5) / n - 0.5) * 0.62 + Math.sin(t * 1.4 + r * 9) * 0.02, y: 0.36 - (k % 2) * 0.05, dx: 0, dy: -0.42, size: 0.021, on: t < 1.6 + r }),
  sweep: (t, k, n) => {
    const x = -0.5 + t * 0.42;
    return { x, y: 0.2 - k * 0.4 / n + Math.sin(t * 2.2 + k * 1.3) * 0.12, dx: 0.8, dy: Math.cos(t * 2.2 + k * 1.3) * 0.35, size: 0.02, on: t < 2.4 };
  },
  burst: (t, k, n) => {
    const a = (k + t * 40) * 2.399;
    return { x: Math.cos(a) * 0.04, y: Math.sin(a) * 0.04, dx: Math.cos(a) * 2, dy: Math.sin(a) * 2, size: 0.02, on: t < 0.7 };
  },
  veil: (t, k, n) => (k === 0
    ? { x: Math.sin(t * 2) * 0.05, y: 0.02, dx: 0.1, dy: 0.1, size: 0.05, on: t < 0.8 }
    : { x: -0.35 + t * 0.35, y: 0.3 - t * 0.02 - k * 0.03, dx: 0.5, dy: -0.55, size: 0.035, on: t < 2 }),
};

const VERTEX = '#version 300 es\nin vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;';
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }`;
// The words sit on wax: ink runs off it, along a hand-painted edge.
const WAX = `
uniform vec4 wax; uniform float aspect, guard;
float waxed(vec2 uv) { vec2 q = vec2(uv.x * aspect, uv.y); vec2 a = wax.xy + (fbm(q * 5.) - .5) * .13; vec2 d = max(a - q, q - wax.zw - (fbm(q * 5. + 9.) - .5) * .13); return guard * smoothstep(.05, -.03, max(d.x, d.y)); }`;
const PROGRAMS = {
  carry: `uniform sampler2D flow, what; uniform vec2 cell; uniform float dt, fade; ${NOISE} ${WAX}
    void main() { vec2 from = uv - dt * texture(flow, uv).xy * cell; o = texture(what, from) / (1. + fade * dt); o *= 1. - waxed(uv) * min(1., dt * 5.); }`,
  brush: `uniform sampler2D what; uniform vec3 value; uniform vec2 point; uniform float size, aspect;
    void main() { vec2 d = uv - point; d.x *= aspect; o = texture(what, uv) + vec4(value, 0.) * exp(-dot(d, d) / (size * size)); }`,
  curl: `uniform sampler2D flow; uniform vec2 cell;
    void main() { o = vec4(.5 * (texture(flow, uv + vec2(cell.x, 0)).y - texture(flow, uv - vec2(cell.x, 0)).y - texture(flow, uv + vec2(0, cell.y)).x + texture(flow, uv - vec2(0, cell.y)).x)); }`,
  // Keeps the small eddies turning, and lets heavy ink fall.
  swirl: `uniform sampler2D flow, curls, ink; uniform vec2 cell; uniform float dt, strength, time; ${NOISE}
    void main() {
      float l = abs(texture(curls, uv - vec2(cell.x, 0)).x), r = abs(texture(curls, uv + vec2(cell.x, 0)).x), b = abs(texture(curls, uv - vec2(0, cell.y)).x), t = abs(texture(curls, uv + vec2(0, cell.y)).x), c = texture(curls, uv).x;
      vec2 f = vec2(t - b, l - r); f = f / (length(f) + 1e-4) * c * strength;
      vec3 d = texture(ink, uv).rgb; f.y -= min(d.r + d.g + d.b, 6.) * 1.5;
      f += (vec2(noise(uv * 5. + time * .1), noise(uv * 5. + 40. - time * .1)) - .5) * 9.;
      o = vec4(texture(flow, uv).xy + f * dt, 0., 1.);
    }`,
  spread: `uniform sampler2D flow; uniform vec2 cell;
    void main() {
      vec2 c = texture(flow, uv).xy; float l = texture(flow, uv - vec2(cell.x, 0)).x, r = texture(flow, uv + vec2(cell.x, 0)).x, b = texture(flow, uv - vec2(0, cell.y)).y, t = texture(flow, uv + vec2(0, cell.y)).y;
      if (uv.x < cell.x) l = -c.x; if (uv.x > 1. - cell.x) r = -c.x; if (uv.y < cell.y) b = -c.y; if (uv.y > 1. - cell.y) t = -c.y;
      o = vec4(.5 * (r - l + t - b)); }`,
  press: `uniform sampler2D pressure, spread; uniform vec2 cell;
    void main() { o = vec4((texture(pressure, uv - vec2(cell.x, 0)).x + texture(pressure, uv + vec2(cell.x, 0)).x + texture(pressure, uv - vec2(0, cell.y)).x + texture(pressure, uv + vec2(0, cell.y)).x - texture(spread, uv).x) * .25); }`,
  settle: `uniform sampler2D pressure, flow; uniform vec2 cell;
    void main() { o = vec4(texture(flow, uv).xy - .5 * vec2(texture(pressure, uv + vec2(cell.x, 0)).x - texture(pressure, uv - vec2(cell.x, 0)).x, texture(pressure, uv + vec2(0, cell.y)).x - texture(pressure, uv - vec2(0, cell.y)).x), 0., 1.); }`,
  // Letters let their ink out into the water around them.
  bleed: `uniform sampler2D what, letters; uniform vec4 box; uniform vec3 value; uniform float amount;
    void main() { o = texture(what, uv); vec2 q = (uv - box.xy) / box.zw; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) o.rgb = max(o.rgb, value * texture(letters, vec2(q.x, 1. - q.y)).a * amount); }`,
  page: `uniform sampler2D ink; uniform vec2 size; uniform float night; ${NOISE}
    void main() {
      vec2 px = gl_FragCoord.xy, e = 1.5 / vec2(textureSize(ink, 0));
      float weave = fbm(px * .035) * .5 + fbm(px * .18) * .35 + noise(px * .9) * .15;
      vec2 wander = (vec2(fbm(px * .05), fbm(px * .05 + 31.)) - .5) * 3. / size;
      vec3 d = max(texture(ink, uv + wander).rgb, 0.);
      vec3 gx = texture(ink, uv + vec2(e.x, 0)).rgb - texture(ink, uv - vec2(e.x, 0)).rgb, gy = texture(ink, uv + vec2(0, e.y)).rgb - texture(ink, uv - vec2(0, e.y)).rgb;
      float edge = length(gx) + length(gy);
      float all = d.r + d.g + d.b;
      // Pigment gathers at the edge of a wash and settles in the hollows of the paper.
      d *= 1. + min(edge * .55, .7) * smoothstep(3., .2, all);
      d *= mix(1., .62 + weave * .8, .55);
      vec3 paper = vec3(.968, .957, .93) * (.985 + .03 * weave);
      vec3 day = paper * exp(-d);
      vec3 tint = d / (all + 1e-3);
      vec3 dark = vec3(.05, .047, .062) * (.9 + .25 * weave) + (1. - exp(-all * .75)) * (exp(-tint * 1.6)) * vec3(1.12, 1.06, 1.);
      o = vec4(mix(day, dark, night), 1.);
    }`,
};

function water() {
  const canvas = document.querySelector('#art');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;

  const compile = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const programs = Object.fromEntries(Object.entries(PROGRAMS).map(([name, body]) => {
    const p = gl.createProgram();
    gl.attachShader(p, vertex);
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD + body));
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name: u, type } = gl.getActiveUniform(p, i); at[u] = { place: gl.getUniformLocation(p, u), type }; }
    return [name, { p, at }];
  }));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const sheet = (w, h) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, buffer, w, h };
  };
  const drop = s => { gl.deleteTexture(s.texture); gl.deleteFramebuffer(s.buffer); };
  const pair = (w, h) => { const s = { now: sheet(w, h), next: sheet(w, h), swap() { [s.now, s.next] = [s.next, s.now]; } }; return s; };

  // Runs one program into a sheet, or onto the page. Textures are passed as sheets.
  function run(name, values, to) {
    const { p, at } = programs[name];
    gl.useProgram(p);
    let unit = 0;
    for (const [key, v] of Object.entries(values)) {
      const u = at[key];
      if (!u) continue;
      if (u.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.texture); gl.uniform1i(u.place, unit++); }
      else if (u.type === gl.FLOAT) gl.uniform1f(u.place, v);
      else gl[`uniform${v.length}fv`](u.place, v);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null);
    gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const takes = colour => [1, 3, 5].map(i => { const c = (parseInt(colour.slice(i, i + 2), 16) / 255) ** 1.15; return -Math.log(Math.max(c, 0.03)); });
  const TAKES = INKS.map(takes);
  const letterInk = takes(LETTERS);
  const letters = { texture: gl.createTexture() };

  let [flow, ink, pressure, curls, spread] = [];
  let aspect = 1;
  let plot;
  let scene = -1;
  let since = 0;
  let night = 0;
  let title;
  let settled = false;
  const box = { heading: null };

  function resize(w, h, ratio) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    aspect = w / h;
    const size = tall => (w > h ? [Math.round(tall * aspect), tall] : [tall, Math.round(tall / aspect)]);
    const [fw, fh] = size(narrow() ? 128 : 208);
    const [iw, ih] = size(narrow() ? 512 : 900);
    if (flow && flow.now.w === fw && flow.now.h === fh) return;
    for (const s of [flow?.now, flow?.next, ink?.now, ink?.next, pressure?.now, pressure?.next, curls, spread]) if (s) drop(s);
    flow = pair(fw, fh); ink = pair(iw, ih); pressure = pair(fw, fh); curls = sheet(fw, fh); spread = sheet(fw, fh);
    scene = -1;
    if (plot) write();
  }

  // The title as a picture, so that its letters can bleed.
  function write() {
    title = document.querySelector('.opening h1');
    if (!title) return;
    const b = title.getBoundingClientRect();
    const style = getComputedStyle(title);
    const c = document.createElement('canvas');
    c.width = Math.ceil(b.width);
    c.height = Math.ceil(b.height);
    const ctx = c.getContext('2d');
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.letterSpacing = style.letterSpacing;
    ctx.textBaseline = 'alphabetic';
    const node = title.firstChild;
    const range = document.createRange();
    const size = parseFloat(style.fontSize);
    // Each word is drawn where the browser put it.
    for (const m of node.data.matchAll(/\S+/g)) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const r = range.getClientRects()[0];
      const f = ctx.measureText(m[0]);
      ctx.fillText(m[0], r.left - b.left, r.top - b.top + (r.height - f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2 + f.fontBoundingBoxAscent);
    }
    box.size = size;
    gl.bindTexture(gl.TEXTURE_2D, letters.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }

  function build(next) {
    plot = next;
    scene = -1;
    document.fonts.ready.then(() => { if (plot === next) write(); });
  }

  const stroke = (x, y, dx, dy, takes_, size, amount) => {
    const point = [x / aspect, y];
    run('brush', { what: flow.now, value: [dx * flow.now.h, dy * flow.now.h, 0], point, size: size * 1.7, aspect }, flow.next);
    flow.swap();
    if (!takes_) return;
    run('brush', { what: ink.now, value: takes_.map(v => v * amount), point, size, aspect }, ink.next);
    ink.swap();
  };

  const middle = () => (stacked.matches ? [aspect * 0.5, 0.79, 0.5] : [aspect * 0.73, 0.5, 1]);

  // What the present scene pours into the water at this moment.
  function pour(dt) {
    const [mx, my, scale] = middle();
    const s = plot.scenes[scene - 1];
    const rand = dice(plot.title + scene);
    const end = scene > plot.scenes.length;
    const people = s ? s.present : plot.cast.map(c => c.id);
    if (!people.length) return;
    const inks = people.map(id => TAKES[plot.cast.findIndex(c => c.id === id) % TAKES.length]);
    const move = s ? moveOf[s.events[0].family] ?? 'sweep' : end ? { win: 'dance', lose: 'sink', mixed: 'clash' }[plot.ending] : 'sink';
    const turn = move === 'clash' || move === 'sweep' ? (rand() - 0.5) * 1.1 : 0;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const n = inks.length === 1 ? 2 : inks.length;
    const strong = 1 + (s?.tension ?? 1) * 0.16;
    for (let k = 0; k < n; k++) {
      const b = GESTURES[move](since, k, n, rand());
      if (!b.on) continue;
      const [x, y] = [b.x * cos - b.y * sin, b.x * sin + b.y * cos];
      const [dx, dy] = [b.dx * cos - b.dy * sin, b.dx * sin + b.dy * cos];
      stroke(mx + x * scale, my + y * scale, dx * dt * 9 * strong * scale, dy * dt * 9 * strong * scale, inks[k % inks.length], b.size * (0.4 + scale * 0.6), dt * 15 / n ** 0.35);
    }
  }

  function waxBox() {
    const on = document.querySelector('section.on .text');
    if (!on || scene === 0) return [[0, 0, 0, 0], 0];
    const b = on.getBoundingClientRect();
    const h = innerHeight;
    return [[-1, 1 - (b.bottom + 14) / h, (b.right + 10) / h, 1 - (b.top - 14) / h], 1];
  }

  let mouse;
  addEventListener('pointermove', e => { const [x, y] = [e.clientX / innerHeight, 1 - e.clientY / innerHeight]; mouse = { x, y, dx: x - (mouse?.x ?? x), dy: y - (mouse?.y ?? y), fresh: true }; });

  function flowOn(dt, time) {
    const cell = [1 / flow.now.w, 1 / flow.now.h];
    const [wax, guard] = waxBox();
    const rinse = scene === 0 ? 0.3 : since < 0.9 ? 3.2 : 0.035;
    run('curl', { flow: flow.now, cell }, curls);
    run('swirl', { flow: flow.now, curls, ink: ink.now, cell, dt, strength: 14, time }, flow.next); flow.swap();
    run('spread', { flow: flow.now, cell }, spread);
    for (let i = 0; i < (narrow() ? 14 : 22); i++) { run('press', { pressure: pressure.now, spread, cell }, pressure.next); pressure.swap(); }
    run('settle', { pressure: pressure.now, flow: flow.now, cell }, flow.next); flow.swap();
    run('carry', { flow: flow.now, what: flow.now, cell, dt, fade: 0.55, wax, aspect, guard }, flow.next); flow.swap();
    run('carry', { flow: flow.now, what: ink.now, cell, dt, fade: rinse, wax, aspect, guard }, ink.next); ink.swap();
    if (scene === 0 && title) {
      const b = title.getBoundingClientRect();
      const [w, h] = [innerWidth, innerHeight];
      run('bleed', { what: ink.now, letters, box: [b.left / w, 1 - b.bottom / h, b.width / w, b.height / h], value: letterInk, amount: 0.5 }, ink.next); ink.swap();
    }
    if (mouse?.fresh) { stroke(mouse.x, mouse.y, clamp(mouse.dx, -0.1, 0.1) * 5, clamp(mouse.dy, -0.1, 0.1) * 5, null, 0.05); mouse.fresh = false; }
    since += dt;
    if (since > 0.25) { since -= 0.25; pour(dt); since += 0.25; }
  }

  function frame(place, seconds, step) {
    if (!flow || !plot) return;
    const at = Math.round(place);
    if (at !== scene) {
      scene = at;
      since = 0;
      settled = false;
      document.body.classList.toggle('night', Boolean(plot.scenes[scene - 1]?.events.some(e => e.family === 'twist')));
    }
    const target = Number(document.body.classList.contains('night'));
    night += (target - night) * (still ? 1 : 1 - Math.exp(-step * 3.5));
    if (still) { if (!settled) { for (let i = 0; i < 260; i++) flowOn(1 / 60, i / 60); settled = true; } }
    else flowOn(clamp(step, 0.004, 1 / 40), seconds);
    run('page', { ink: ink.now, size: [canvas.width, canvas.height], night: smooth(night) });
  }
  return { build, frame, resize, colours: INKS };
}

await show({ id: 'ink', mode: 'scroll', art: water() ?? flat });
