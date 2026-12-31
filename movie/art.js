// Paper cut-outs: shapes, people, creatures and props, all drawn on one canvas.
export let g;
export const use = context => { g = context; };
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const seg = (t, a, b) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
export const step = t => Math.floor(t * 12) / 12; // puppets move twelve times a second, the camera twenty-four
export function dice(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---- shapes ----
export function trace(points, smooth = true, closed = true) {
  g.beginPath();
  const n = points.length;
  if (!smooth) { points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (closed) g.closePath(); return; }
  const at = i => points[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  g.moveTo(...points[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) g.closePath();
}
const lift = depth => { g.shadowColor = 'rgba(10,5,20,.42)'; g.shadowBlur = depth * 1.6; g.shadowOffsetX = depth * .35; g.shadowOffsetY = depth * .8; };
const flat = () => { g.shadowColor = 'transparent'; };
export function paint(fill, depth = 6) { g.fillStyle = fill; if (depth) lift(depth); g.fill(); flat(); }
export const blob = (fill, points, depth) => { trace(points); paint(fill, depth); };
export const poly = (fill, points, depth) => { trace(points, false); paint(fill, depth); };
export const disc = (fill, x, y, r, depth = 4, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); paint(fill, depth); };
export function line(colour, width, points, { smooth = true, depth = 0 } = {}) {
  trace(points, smooth, false);
  g.strokeStyle = colour; g.lineWidth = width; g.lineCap = g.lineJoin = 'round';
  if (depth) lift(depth);
  g.stroke(); flat();
}
export function at(x, y, s, fn, turn = 0) { g.save(); g.translate(x, y); if (turn) g.rotate(turn); g.scale(...(Array.isArray(s) ? s : [s, s])); fn(); g.restore(); }
export function fade(alpha, fn) { if (alpha <= 0) return; g.save(); g.globalAlpha *= clamp(alpha); fn(); g.restore(); }
export function glow(colour, x, y, r, strength = 1) {
  g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha *= strength;
  const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, colour); f.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
}
export function mix(a, b, u) {
  const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], u)).toString(16).padStart(2, '0')).join('');
}

// ---- sky and ground ----
export function sky(top, bottom) {
  const f = g.createLinearGradient(0, 0, 0, 1080); f.addColorStop(0, top); f.addColorStop(1, bottom);
  g.fillStyle = f; g.fillRect(-900, -600, 3720, 2280);
}
export function stars(seed, t, n = 90) {
  const r = dice(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, s, p] = [r() * 2400 - 240, r() * 620 - 80, 1.5 + r() * 2.6, r() * TAU];
    fade(.45 + .4 * Math.sin(t * 1.5 + p), () => { g.beginPath(); for (let k = 0; k < 8; k++) { const q = k * TAU / 8, l = k % 2 ? s * .4 : s * 1.7; g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } paint('#fff3cf', 0); });
  }
}
export function ridge(fill, y, amp, seed, depth = 14, n = 9) {
  const r = dice(seed), pts = [];
  for (let i = 0; i <= n; i++) pts.push([-700 + i * 3320 / n, y - r() * amp]);
  trace(pts, true, false); g.lineTo(2700, 1900); g.lineTo(-800, 1900); g.closePath(); paint(fill, depth);
}
export function cloud(x, y, s, colour) { at(x, y, s, () => blob(colour, [[-150, 20], [-110, -24], [-50, -30], [-10, -66], [60, -50], [96, -14], [160, 6], [130, 30], [0, 34]], 8)); }
export function moon(x, y, r) { glow('rgba(255,240,200,.55)', x, y, r * 4); disc('#f7ecc8', x, y, r, 10); disc('#e6d6a6', x - r * .3, y - r * .2, r * .2, 0); disc('#e6d6a6', x + r * .35, y + r * .3, r * .13, 0); }
export function grass(seed, y, colour, n = 40) {
  const r = dice(seed);
  for (let i = 0; i < n; i++) { const x = r() * 2300 - 190, h = 20 + r() * 38, b = (r() - .5) * 26; poly(colour, [[x - 6, y + r() * 30], [x + b, y - h], [x + 6, y + 20]], 2); }
}

// ---- the old writing ----
// Each word is a set of strokes in a box of 100 by 100. The first four are the ones that matter.
const WORDS = [
  [[[10, 90], [20, 40], [50, 12]], [[50, 12], [80, 40], [90, 90]], [[32, 62], [68, 62]]],
  [[[50, 8], [50, 60]], [[50, 60], [20, 92]], [[50, 60], [80, 92]], [[22, 30], [50, 40], [78, 30]]],
  [[[8, 36], [50, 14], [92, 36]], [[26, 36], [26, 90]], [[74, 36], [74, 90]], [[26, 64], [74, 64]]],
  [[[50, 10], [88, 50], [50, 90], [12, 50], [50, 10]], [[50, 38], [50, 62]]],
];
// The other words are a frame with one or two marks added to it.
const FRAMES = [
  [[[50, 10], [50, 90]]], [[[14, 24], [86, 24]], [[50, 24], [50, 90]]], [[[20, 12], [20, 88], [82, 88]]], [[[16, 86], [50, 14], [84, 86]]],
  [[[18, 14], [82, 14], [82, 86]]], [[[14, 16], [50, 84], [86, 16]]], [[[22, 10], [22, 90]], [[78, 10], [78, 90]]], [[[20, 88], [20, 40], [50, 14], [80, 40], [80, 88]]], [[[50, 12], [86, 78], [14, 78], [50, 12]]],
];
const MARKS = [
  [[24, 54], [76, 54]], [[50, 34], [50, 66]], [[30, 70], [70, 38]], [[30, 38], [70, 70]], [[34, 58], [50, 40], [66, 58]], [[34, 44], [50, 62], [66, 44]], [[24, 92], [76, 92]], [[50, 50], [84, 50]], [[16, 50], [50, 50]],
];
for (let i = 0; i < 26; i++) WORDS.push([...FRAMES[i % 9], MARKS[(i * 4 + 1) % 9], ...(i % 3 === 1 ? [MARKS[(i * 5 + 6) % 9]] : [])]);
export function word(i, x, y, size, colour, width = size * .1, drawn = 1) {
  at(x - size / 2, y - size / 2, size / 100, () => {
    const strokes = WORDS[i % WORDS.length];
    strokes.forEach((s, k) => { const u = clamp(drawn * strokes.length - k); if (u > 0) { g.setLineDash([260 * u, 400]); line(colour, width * 100 / size, s, { smooth: false }); g.setLineDash([]); } });
  });
}
// Points along the strokes of a word, for the moths to sit on.
export function perches(i, n) {
  const strokes = WORDS[i], legs = strokes.flatMap(s => s.slice(1).map((p, k) => [s[k], p, Math.hypot(p[0] - s[k][0], p[1] - s[k][1])]));
  const total = legs.reduce((a, l) => a + l[2], 0);
  return Array.from({ length: n }, (_, k) => {
    let d = (k + .5) / n * total;
    for (const [a, b, l] of legs) { if (d <= l) return [lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)]; d -= l; }
  });
}

// ---- people ----
// Feet are at the origin and a person is about 300 tall. Angles are in radians: 0 hangs down, and a positive one swings forward.
const LOOKS = {
  marcos: { skin: '#6a4229', top: '#d98f2b', low: '#7a4a24', hair: '#efe0bd', wrap: true, beard: true, belt: '#8c3b2a' },
  frederick: { skin: '#7d5036', top: '#2c8079', low: '#1f4f57', hair: '#1d1512', apron: '#f3ead6', slim: true, key: true },
  anne: { skin: '#f0c9a8', top: '#b2313c', low: '#5d1f2c', hair: '#c9b9a0', cloak: '#b2313c', bun: true, nails: '#17131a' },
  attendant: { skin: '#a79a94', top: '#4d5668', low: '#3a4152', hair: '#2c3242', robe: true, hat: '#2c3242' },
};
const TONES = ['#6a4229', '#a86f48', '#e9bf98', '#8a5a3a', '#d3a074', '#4f3020'];
export const TRIBES = ['#c8553d', '#3f7f93', '#d9a441', '#6f8f4e'];
export function stranger(seed, tribe) {
  const r = dice(seed + 500);
  return { skin: TONES[Math.floor(r() * 6)], top: mix(TRIBES[tribe], r() < .5 ? '#ffffff' : '#201830', r() * .25), low: mix(TRIBES[tribe], '#201830', .5), hair: ['#1d1512', '#5b3a24', '#c9b9a0', '#8d4a2a'][Math.floor(r() * 4)], bun: r() < .35, wrap: r() < .3, robe: r() < .45, slim: r() < .5 };
}
function limb(x, y, a, b, l1, l2, w, sleeve, skin, hand, depth) {
  const [ex, ey] = [x + Math.sin(a) * l1, y + Math.cos(a) * l1], [hx, hy] = [ex + Math.sin(a + b) * l2, ey + Math.cos(a + b) * l2];
  line(skin, w * .72, [[ex, ey], [hx, hy]], { depth });
  line(sleeve, w, [[x, y], [ex, ey], [lerp(ex, hx, .35), lerp(ey, hy, .35)]], { smooth: false, depth });
  hand?.(hx, hy, a + b);
  return [hx, hy];
}
export function person(look, x, y, s, pose = {}) {
  const k = typeof look === 'string' ? LOOKS[look] : look;
  const { face = 1, walk = null, lean = 0, nod = 0, near = [.12, .25], far = [-.1, .2], sit = false, kneel = false, eyes = 'open', gaze = 0, mouth = 'flat', hold, holdFar, hod, hood, bob = 0, back = false } = pose;
  const swing = walk === null ? 0 : Math.sin(walk * TAU), w = k.slim ? 44 : 54;
  at(x, y - (walk === null ? 0 : Math.abs(Math.cos(walk * TAU)) * 7 * s) + bob * s, [s * face, s], () => {
    const hip = sit ? -44 : kneel ? -78 : -118;
    const leg = (dir, depth) => {
      const shoe = (hx, hy, a) => blob('#33211a', [[hx - 11, hy - 8], [hx + 9, hy - 8], [hx + 27, hy + 5], [hx + 24, hy + 10], [hx - 12, hy + 10]], 2);
      if (sit) limb(dir * 8, hip, 1.45, -.5 + dir * .1, 62, 60, 27, k.low, k.low, shoe, depth);
      else if (kneel) limb(dir * 10, hip, dir > 0 ? 1.3 : .15, dir > 0 ? -1.3 : -1.6, 58, 62, 27, k.low, k.low, shoe, depth);
      else { const q = dir * swing * .5; limb(dir * 9, hip, q, -Math.max(0, -dir * Math.cos(walk === null ? 0 : walk * TAU)) * (walk === null ? 0 : .7), 54, 56, 27, k.low, k.low, shoe, depth); }
    };
    leg(-1, 3); leg(1, 4);
    g.translate(0, hip); g.rotate(lean);
    const shoulder = -96;
    const palm = nails => (hx, hy) => { disc(k.skin, hx, hy, 12, 2); if (k.nails) for (let i = -1; i < 2; i++) disc(k.nails, hx + 8 + Math.abs(i) * -2, hy + i * 6 + 3, 2.8, 0); if (look === 'marcos') { line('#f6e7c4', 1.8, [[hx - 6, hy - 3], [hx + 6, hy - 3]]); line('#f6e7c4', 1.8, [[hx - 5, hy + 3], [hx + 4, hy + 3]]); } };
    if (hod) at(-34, -80, 1, () => { line('#5b3a24', 9, [[0, 80], [-10, -60]], { depth: 3 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) poly(i + j & 1 ? '#c06a45' : '#ad5838', [[-52 + j * 34, -62 - i * 19], [-20 + j * 34, -62 - i * 19], [-20 + j * 34, -46 - i * 19], [-52 + j * 34, -46 - i * 19]], 3); poly('#5b3a24', [[-62, -46], [24, -46], [18, -34], [-56, -34]], 4); });
    if (k.cloak) blob(k.cloak, [[-20, -112], [22, -108], [40, -20], [30 + swing * 6, 86], [-58 - swing * 10, 92], [-46, -20]], 7);
    const farHand = limb(-6, shoulder + 14, far[0] + swing * (walk === null ? 0 : .5), far[1], 50, 48, 21, mix(k.top, '#201830', .22), k.skin, palm(), 3);
    if (holdFar) at(...farHand, 1, holdFar);
    const hem = k.robe ? 104 : 30;
    blob(k.top, [[-w / 2 + 4, -110], [w / 2 - 6, -110], [w / 2 + 2, -50], [w / 2 + 6, hem], [0, hem + 6], [-w / 2 - 8, hem], [-w / 2 - 3, -50]], 6);
    if (k.belt) line(k.belt, 9, [[-w / 2 - 2, -8], [0, -4], [w / 2 + 2, -8]]);
    if (k.apron) blob(k.apron, [[-8, -92], [w / 2 - 4, -92], [w / 2 + 3, 44], [-12, 48]], 3);
    if (k.key) at(10, -52, 1, () => { line('#3b2a1a', 2, [[-14, -52], [0, 0], [12, -52]], { smooth: false }); key(0, 0, .34); });
    // head
    at(4, -116, 1, () => {
      line(k.skin, 20, [[0, 8], [2, -8]]);
      if (k.bun && !hood) disc(k.hair, -30, -44, 15, 3);
      blob(k.hair, [[-32, -24], [-34, -54], [-8, -80], [24, -72], [32, -44], [16, -20]], 3);
      if (!back) {
        blob(k.skin, [[-22, -30], [-20, -58], [6, -68], [28, -56], [31, -36], [26, -12], [6, -2], [-14, -10]], 3);
        if (k.beard) blob('#2a1a12', [[-18, -28], [-8, -20], [10, -18], [28, -24], [26, -8], [6, 4], [-12, -6]], 0);
        const [ex, ey] = [7 + gaze * 5, -38];
        for (const dx of [0, 17]) {
          if (eyes === 'closed') line('#1a1014', 3, [[ex + dx - 4, ey], [ex + dx, ey + 3], [ex + dx + 4, ey]]);
          else { disc('#fffaf0', ex + dx, ey, eyes === 'wide' ? 6.5 : 5, 0); disc('#1a1014', ex + dx + 1 + gaze * 2.4, ey, 2.8, 0); }
          line(k.hair === '#efe0bd' ? '#2a1a12' : mix(k.hair, '#201830', .4), 3, eyes === 'wide' ? [[ex + dx - 6, ey - 12], [ex + dx + 5, ey - 14]] : [[ex + dx - 6, ey - 9], [ex + dx + 5, ey - 10]]);
        }
        blob(mix(k.skin, '#40181a', .22), [[ex + 9, ey + 4], [ex + 17, ey + 13], [ex + 8, ey + 14]], 0);
        const [mx, my] = [15, -15], lip = k.beard ? '#d98c78' : '#7a2f2c';
        if (mouth === 'open') disc(lip, mx, my, 6, 0, 7); else line(lip, 3.2, mouth === 'smile' ? [[mx - 8, my - 2], [mx, my + 3], [mx + 8, my - 3]] : [[mx - 6, my], [mx + 6, my]]);
      }
      if (k.wrap) { blob(k.hair, [[-32, -48], [-22, -78], [8, -88], [32, -70], [32, -50], [0, -60]], 4); line(mix(k.hair, '#8c5a2a', .4), 3, [[-26, -60], [0, -74], [28, -62]]); }
      else if (!back && !hood) blob(k.hair, [[-32, -34], [-30, -64], [-4, -82], [26, -72], [30, -54], [4, -62], [-18, -50]], 2);
      if (k.hat) { poly(k.hat, [[-32, -58], [2, -150], [36, -58]], 4); poly('#8f97a8', [[-34, -64], [38, -64], [36, -52], [-32, -52]], 2); }
      if (hood) blob(k.cloak, [[-34, 4], [-40, -46], [-14, -90], [22, -86], [30, -66], [8, -68], [-12, -46], [-12, -8]], 4);
    }, nod);
    const nearHand = limb(4, shoulder + 14, near[0] - swing * (walk === null ? 0 : .5), near[1], 50, 48, 22, k.top, k.skin, palm(), 5);
    if (hold) at(...nearHand, 1, hold);
  });
}
export function crowd(list, t) { for (const { seed, tribe, x, y, s = .62, ...pose } of list) person(stranger(seed, tribe), x, y, s, typeof pose.pose === 'function' ? pose.pose(t, seed) : pose); }

// ---- props ----
export function key(x, y, s) { at(x, y, s, () => { g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.moveTo(16, 0); g.arc(0, 0, 16, 0, TAU, true); paint('#e2b13c', 6); poly('#e2b13c', [[-7, 26], [7, 26], [7, 130], [36, 130], [36, 116], [22, 116], [22, 104], [36, 104], [36, 90], [7, 90], [-7, 90], [-7, 130]], 6); }); }
export const bowl = () => { blob('#b5673c', [[-30, -8], [30, -8], [20, 16], [-20, 16]], 4); disc('#e6a94a', 0, -8, 28, 0, 7); };
export function steam(x, y, t, s = 1) { for (let i = 0; i < 4; i++) { const u = (t * .3 + i / 4) % 1; fade(.32 * Math.sin(u * Math.PI), () => disc('#fff6e6', x + Math.sin(u * 6 + i) * 14 * s, y - u * 120 * s, (10 + u * 22) * s, 0)); } }
export function tent(x, y, s, colour, lit = 0) { at(x, y, s, () => { poly(colour, [[-130, 0], [0, -170], [130, 0]], 10); poly(mix(colour, '#201830', .28), [[0, -170], [130, 0], [46, 0]], 0); poly(lit ? mix('#3a2230', '#ffcf6a', lit) : '#33202b', [[-34, 0], [0, -104], [28, 0]], 0); line('#4a3222', 6, [[-8, -186], [0, -170], [10, -190]], { smooth: false }); }); }
export function lantern(x, y, s, t) { const f = .85 + .15 * Math.sin(t * 11) * Math.sin(t * 7.3); at(x, y, s, () => { line('#2d211c', 5, [[-16, -52], [0, -72], [16, -52]]); poly('#ffd873', [[-18, -50], [18, -50], [22, 0], [-22, 0]], 5); poly('#2d211c', [[-26, 0], [26, 0], [22, 10], [-22, 10]], 3); poly('#2d211c', [[-22, -50], [22, -50], [12, -62], [-12, -62]], 3); }); glow('rgba(255,190,90,.75)', x, y - 25 * s, 330 * s, f); }
export function tower(x, y, s, t = 0) {
  at(x, y, s, () => {
    const w = [330, 282, 236, 192, 150, 110];
    w.forEach((v, i) => {
      const top = -(i + 1) * 118;
      poly(i & 1 ? '#c98a55' : '#bd7a49', [[-v, top + 118], [v, top + 118], [v - 26, top], [-v + 26, top]], 12);
      for (let a = -v + 56; a < v - 40; a += 62) { g.beginPath(); g.arc(a, top + 66, 15, Math.PI, 0); g.lineTo(a + 15, top + 98); g.lineTo(a - 15, top + 98); g.closePath(); paint('#6d3f2c', 0); }
      line('#e4b37c', 11, i & 1 ? [[-v + 2, top + 112], [v - 24, top + 4]] : [[v - 2, top + 112], [-v + 24, top + 4]], { smooth: false, depth: 3 });
    });
    poly('#b06f42', [[-84, -708], [84, -708], [78, -752], [40, -738], [18, -782], [-22, -760], [-46, -790], [-78, -748]], 10);
    line('#5b3a24', 8, [[92, -708], [92, -880], [190, -830]], { smooth: false, depth: 4 }); line('#5b3a24', 4, [[190, -830], [190 + Math.sin(t) * 6, -760]], { smooth: false }); poly('#c06a45', [[172, -760], [208, -760], [208, -738], [172, -738]], 4);
  });
}
// The wall of the great vat. crack runs from 0 to 1, and leak from 0 to 1.
const CRACK = [[0, 0], [22, 60], [-14, 118], [26, 190], [4, 250], [44, 330], [16, 400], [58, 470]];
export function vat(crack = 0, leak = 0, t = 0) {
  blob('#8d5237', [[250, 1100], [262, 330], [500, 268], [960, 250], [1420, 268], [1660, 330], [1672, 1100]], 22);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 17; i++) { const r = dice(j * 40 + i + 9)(), x = 276 + i * 82 + (j & 1 ? 40 : 0), y = 352 + j * 62 - Math.sin((x - 250) / 1420 * Math.PI) * 26; if (x < 1600) poly(mix('#a9633f', '#c57e50', r), [[x, y], [x + 74, y - 1], [x + 74, y + 52], [x, y + 53]], 2); }
  disc('#6f3f2b', 960, 310, 706, 10, 66); disc('#17121c', 960, 312, 660, 0, 50);
  fade(.5, () => { disc('#4b3e5c', 780 + Math.sin(t * .6) * 20, 300, 210, 0, 9); disc('#4b3e5c', 1190, 326, 120, 0, 6); });
  for (let i = 0; i < 3; i++) { const u = (t * .35 + i * .37) % 1; fade(Math.sin(u * Math.PI), () => disc('#33283f', 600 + i * 330, 316, 10 + u * 22, 0, 5 + u * 6)); }
  if (crack > 0) {
    const n = crack * (CRACK.length - 1), pts = CRACK.slice(0, Math.floor(n) + 1); const f = n % 1, a = CRACK[Math.floor(n)], b = CRACK[Math.ceil(n)]; pts.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]);
    const move = pts.map(([x, y]) => [1000 + x, 430 + y]);
    line('#17121c', 9 + crack * 20, move, { smooth: false }); line('#050308', 4 + crack * 9, move, { smooth: false });
    if (crack > .5) for (const [i, d] of [[2, -1], [4, 1], [5, -1]]) if (pts.length > i) line('#17121c', 6 * crack, [move[i], [move[i][0] + d * 60 * crack, move[i][1] + 30], [move[i][0] + d * 95 * crack, move[i][1] + 86 * crack]], { smooth: false });
    if (leak) move.forEach(([x, y], i) => { if (i % 2) line('#17121c', 13, [[x, y], [x + 3, y + 250 * leak * (.4 + dice(i)())]]); });
  }
}
export function moth(x, y, s, flap, colour = '#f3e2b8', turn = 0) {
  const f = .25 + .75 * Math.abs(Math.cos(flap));
  at(x, y, s, () => { for (const d of [-1, 1]) at(0, 0, [d * f, 1], () => { blob(colour, [[2, -4], [24, -22], [34, -8], [22, 6], [4, 4]], 3); blob(mix(colour, '#a8763e', .35), [[2, 2], [20, 6], [18, 20], [6, 14]], 1); disc('#7c4f2c', 22, -8, 3.4, 0); }); line('#5b3a24', 5, [[0, -9], [0, 13]]); }, turn);
}
export const wheel = (x, y, r, a) => at(x, y, 1, () => {
  g.rotate(a);
  for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); poly('#7a4a2a', [[-13, 0], [13, 0], [11, -r - 54], [-11, -r - 54]], 6); g.restore(); }
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.moveTo(r - 40, 0); g.arc(0, 0, r - 40, 0, TAU, true); paint('#96603a', 10);
  disc('#5b3a24', 0, 0, 50, 8); disc('#e2b13c', 0, 0, 18, 3);
});
export function hands(x, y, s, fill, { icons = 0, lit = -1 } = {}) {
  at(x, y, s, () => { for (const d of [-1, 1]) at(d * 330, 0, [d, 1], () => {
    poly('#d98f2b', [[-150, 330], [150, 330], [190, 900], [-190, 900]], 14);
    for (const [fx, fy, a, l] of [[-104, -96, -.16, 190], [-38, -128, -.05, 232], [34, -122, .06, 220], [98, -84, .2, 170]]) at(fx, fy, 1, () => { line('#8d5b3e', 58, [[0, 40], [0, -l]], { depth: 8 }); disc('#c99a78', 0, -l - 4, 20, 0, 15); }, a);
    at(-140, 90, 1, () => line('#8d5b3e', 64, [[30, 50], [-60, -50], [-84, -120]], { depth: 8 }));
    blob('#8d5b3e', [[-140, -80], [0, -130], [130, -80], [150, 80], [110, 250], [100, 380], [-100, 380], [-120, 240], [-152, 60]], 10);
    const r = dice(d + 5);
    if (!icons) for (let i = 0; i < 30 * fill; i++) at(-96 + i % 5 * 48, -74 + Math.floor(i / 5) * 56, [d, 1], () => word(4 + Math.floor(r() * 26), 0, 0, 34, '#fbeecb', 4));
  });
  if (icons) [[-330, -10], [330, -80], [330, 120]].forEach(([ix, iy], i) => fade(i <= lit ? 1 : .28, () => {
    if (i <= lit) glow('rgba(255,220,130,.5)', ix, iy, 170);
    const c = '#fff2cc';
    if (i === 0) { g.beginPath(); g.arc(ix, iy - 50, 34, 0, TAU); g.strokeStyle = c; g.lineWidth = 11; g.stroke(); line(c, 11, [[ix, iy - 16], [ix, iy + 90], [ix + 34, iy + 90]], { smooth: false }); line(c, 11, [[ix, iy + 60], [ix + 26, iy + 60]]); }
    if (i === 1) line(c, 11, [[ix - 90, iy + 20], [ix - 40, iy - 26], [ix, iy + 20], [ix + 40, iy - 26], [ix + 90, iy + 20]]);
    if (i === 2) { g.beginPath(); g.arc(ix, iy + 10, 52, 0, TAU); g.strokeStyle = c; g.lineWidth = 11; g.stroke(); for (let q = 0; q < 6; q++) line(c, 9, [[ix, iy + 10], [ix + Math.cos(q * TAU / 6) * 74, iy + 10 + Math.sin(q * TAU / 6) * 74]]); }
  })); });
}
export function sheet(x, y, s, fn, turn = 0) { at(x, y, s, () => { poly('#f4e8cc', [[-400, -290], [398, -300], [406, 286], [120, 296], [-392, 300]], 26); poly('#e6d5ae', [[406, 286], [330, 294], [396, 214]], 4); fn(); }, turn); }

// ---- creatures ----
export function troll(x, y, s, { eyes = 'open', mouth = 0, arm = .2, tear = 0, finger = 0, t = 0 } = {}) {
  at(x, y, s, () => {
    const breath = Math.sin(t * 1.6) * 6;
    blob('#56704f', [[-300, 300], [-330, 40], [-230, -190 - breath], [-90, -270 - breath], [90, -270 - breath], [240, -180 - breath], [330, 50], [300, 300]], 18);
    const r = dice(3); for (let i = 0; i < 26; i++) disc(mix('#6f8f4e', '#a9b86a', r()), -260 + r() * 520, -150 + r() * 380, 12 + r() * 22, 3, 8 + r() * 10);
    for (const d of [-1, 1]) poly('#cdbb93', [[d * 120, -236 - breath], [d * 196, -330 - breath], [d * 170, -210 - breath]], 6);
    for (const d of [-1, 1]) {
      if (eyes === 'closed') line('#22301f', 9, [[d * 80 - 34, -110], [d * 80, -96], [d * 80 + 34, -110]]);
      else { disc('#fff3c9', d * 80, -112, 36, 5); disc('#22301f', d * 80 + 6, -104, 15, 0); }
      poly('#3f5539', [[d * 80 - 48, -160], [d * 80 + 48, -152 - d * 4], [d * 80 + 44, -132], [d * 80 - 46, -138]], 4);
      if (tear) { const u = (t * .45 + (d > 0 ? .5 : 0)) % 1; fade(tear * (1 - u), () => disc('#a9dcec', d * 80 + d * 14, -70 + u * 190, 13, 3, 18)); }
    }
    blob('#48603f', [[-44, -90], [40, -92], [66, -26], [0, -4], [-66, -28]], 7);
    blob('#22301f', [[-110, 40 - mouth * 10], [0, 30 - mouth * 20], [110, 40 - mouth * 10], [60, 54 + mouth * 60], [-60, 54 + mouth * 60]], 0);
    for (const q of [-56, 48]) poly('#f3ead0', [[q - 14, 52], [q + 14, 52], [q, 8]], 2);
    const [hx, hy] = [330 + Math.sin(arm) * 200, 120 - Math.cos(arm) * 40 - arm * 150];
    line('#56704f', 96, [[290, 40], [380, 150], [hx, hy]], { depth: 10 }); disc('#5f7b57', hx, hy, 66, 8);
    // Four fingers for "stop", or two for "twice".
    const up = { 2: [-.42, .3], 4: [-.62, -.2, .2, .6] }[finger] ?? [];
    for (const q of up) line('#5f7b57', 36, [[hx + Math.sin(q) * 40, hy - Math.cos(q) * 40], [hx + Math.sin(q) * 136, hy - Math.cos(q) * 136]], { depth: 6 });
    if (finger) line('#6d8b62', 34, finger === 4 ? [[hx - 40, hy + 14], [hx - 104, hy - 24]] : [[hx - 44, hy + 10], [hx + 26, hy + 16]], { depth: 4 });
  });
}
// The beast grows from a starved kitten-sized thing to a dragon. size 0 to 1.
export function beast(x, y, s, { size = 0, wings = 0, flap = 0, asleep = false, head = 0, face = 1, crouch = 0, t = 0 } = {}) {
  const skin = mix('#5f8f88', '#2f9c8c', size), belly = '#d9d9a0', fin = mix('#c98a55', '#e8693f', size);
  at(x, y, [s * face, s], () => {
    const br = Math.sin(t * (asleep ? 1.3 : 2.4)) * 3;
    const wing = (d, shade) => { if (wings > 0) at(-20, -120, [1, 1], () => { const u = Math.sin(flap) * .8; g.rotate(.35 + d * .16 - u * .8); const c = mix(fin, '#201830', shade); poly(c, [[0, 0], [-70 * wings, -230 * wings], [-190 * wings, -330 * wings], [-210 * wings, -190 * wings], [-300 * wings, -170 * wings], [-230 * wings, -70 * wings], [-270 * wings, -10 * wings], [-60, 20]], 9); line(mix(c, '#ffffff', .25), 5, [[0, 0], [-190 * wings, -326 * wings]], { smooth: false }); line(mix(c, '#ffffff', .25), 4, [[0, 0], [-296 * wings, -168 * wings]], { smooth: false }); }); };
    wing(-1, .3);
    const wag = Math.sin(t * 2.2) * (asleep ? 4 : 22);
    line(skin, 34, [[-90, -58], [-180, -34], [-250, -50 + wag], [-310, -96 + wag]], { depth: 6 }); poly(fin, [[-300, -84 + wag], [-352, -140 + wag], [-338, -78 + wag]], 4);
    if (!asleep) for (const q of [-70, 62]) line(mix(skin, '#201830', .2), 30, [[q, -52], [q + 8, -24 + crouch * 10], [q + 2, 0]], { depth: 4 });
    blob(skin, [[-130, -66], [-70, -126 - br], [40, -128 - br], [110, -84], [96, -28], [-20, -10], [-112, -22]], 9);
    blob(belly, [[-80, -34], [0, -48], [84, -40], [70, -20], [-20, -8]], 0);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-78 + i * 25 + j * 11, -100 + j * 19 - br, 11, .2, Math.PI - .2); g.strokeStyle = mix(skin, '#10302c', .35); g.lineWidth = 3; g.stroke(); }
    for (let i = 0; i < 6; i++) poly(fin, [[-84 + i * 30, -118 - br], [-74 + i * 30, -152 - br - (i % 3) * 5], [-58 + i * 30, -120 - br]], 3);
    if (!asleep) for (const q of [-40, 88]) line(skin, 32, [[q, -56], [q + 10, -26 + crouch * 10], [q + 6, 0]], { depth: 5 });
    const [hx, hy] = asleep ? [150, -34] : [160, -190 + head * 90];
    line(skin, 40, [[84, -88], [124, (hy - 88) / 2 - 20], [hx - 10, hy + 6]], { depth: 6 });
    at(hx, hy, 1, () => {
      for (const d of [0, 1]) poly('#efe2bd', [[-26 + d * 18, -22], [-54 + d * 20, -72], [-8 + d * 18, -30]], 3);
      blob(skin, [[-40, -8], [-24, -36], [18, -34], [70, -12], [84, 6], [60, 20], [-12, 24]], 6);
      if (asleep) line('#10201e', 4, [[4, -10], [12, -6], [21, -10]]); else { disc('#ffe58a', 12, -12, 11, 0); disc('#10201e', 15, -12, 4, 0, 9); }
      line('#10201e', 3, [[80, 8], [44, 10], [22, 6]]); disc('#10201e', 74, -3, 3, 0);
    });
    wing(1, 0);
  });
}
