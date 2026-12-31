// The film: one drawing function per shot. t is seconds into the shot, s is seconds since its line began, u runs from 0 to 1 over the shot.
import * as A from './art.js';
import { BEAT } from './timeline.js';
const { TAU, clamp, lerp, seg, step, dice, blob, poly, disc, line, at, fade, glow, mix, sky, stars, ridge, cloud, moon, grass, word, perches, person, stranger, key, bowl, steam, tent, lantern, tower, vat, moth, wheel, hands, sheet, troll, beast, TRIBES } = A;
const W = 1920, H = 1080;

const INK = '#2a1a22', PAPER = '#f4e8cc';
const LIGHT = {
  dusk: ['#3b2a5c', '#f0a25a', '#6a3f5e', '#4a2c48', '#7a4a3a'],
  day: ['#7fb9c4', '#f6e3b4', '#b99a63', '#9a7a4c', '#c79a5b'],
  evening: ['#2f3566', '#e07f5c', '#55426d', '#3b2f54', '#6b4a45'],
  night: ['#141a3c', '#3a4478', '#262b55', '#1b1f42', '#353055'],
  dawn: ['#6a5a94', '#f7b79a', '#8b6a8a', '#6d4f70', '#a4705c'],
  morning: ['#8cc7c8', '#fbe6bd', '#8fb39a', '#6f9a86', '#a9a066'],
  gold: ['#f0b75a', '#fdeec4', '#d29a5a', '#b57b45', '#c9954f'],
};
function camera(x, y, z, fn, turn = 0) { const g = A.g; g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.rotate(turn); g.translate(-x, -y); fn(); g.restore(); }
const push = (u, from, to, fn) => { const q = seg(u, 0, 1); camera(lerp(from[0], to[0], q), lerp(from[1], to[1], q), lerp(from[2], to[2], q), fn); };

function land(light, seed = 1, { hills = 2, low = 760 } = {}) {
  const [a, b, c, d] = LIGHT[light];
  sky(a, b);
  if (light === 'night') stars(seed, 0);
  if (hills) ridge(mix(c, b, .35), low - 90, 190, seed + 3);
  if (hills > 1) ridge(c, low, 120, seed + 8);
  return d;
}
const ground = (light, y = 860, seed = 5) => { ridge(LIGHT[light][4], y, 26, seed, 18); grass(seed, y + 26, mix(LIGHT[light][4], '#201830', .35)); };

// A speech bubble holding a word or a drawing.
function bubble(x, y, s, fill, what, side = 1, open = 1) {
  if (open <= 0) return;
  at(x, y, s * Math.min(1, open), () => {
    blob(fill, [[-96, 0], [-70, -62], [0, -80], [72, -62], [98, 0], [70, 56], [side * 30, 66], [side * 6, 110], [-side * 12, 70], [-70, 56]], 8);
    typeof what === 'number' ? word(what, 0, -6, 84, INK, 9) : what();
  });
}
const pop = (t, from) => { const u = clamp((t - from) / .28); return u * (1 + .5 * Math.sin(u * Math.PI)); };
const fish = () => { blob('#6fa3b0', [[-52, 0], [-14, -24], [34, -14], [52, 0], [34, 14], [-14, 24]], 5); poly('#5a8b99', [[-44, 0], [-84, -26], [-76, 0], [-84, 26]], 4); disc('#fff6e0', 32, -5, 6, 0); disc(INK, 33, -5, 3, 0); line('#4c7683', 3, [[12, -14], [6, 0], [12, 14]]); };
const brick = () => { poly('#c06a45', [[-40, -20], [38, -21], [40, 19], [-39, 20]], 5); line('#d98a64', 4, [[-30, -12], [28, -13]]); };

// A note at the foot of the screen, from the translator.
function note(t, from, to, text) {
  const u = seg(t, from, from + .4) * (1 - seg(t, to - .4, to));
  fade(u, () => at(W / 2, 1010 + (1 - u) * 30, 1, () => {
    const g = A.g; g.font = 'italic 34px "Iowan Old Style", Palatino, Georgia, serif';
    const w = g.measureText('* ' + text).width / 2 + 40;
    poly(PAPER, [[-w, -32], [w - 4, -35], [w, 28], [-w + 5, 31]], 10);
    g.fillStyle = '#5a3a34'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('* ' + text, 0, 0);
  }, -.004));
}
const write = (text, x, y, size, colour, font = '"Iowan Old Style", Palatino, Georgia, serif', weight = '') => { const g = A.g; g.font = `${weight} ${size}px ${font}`; g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); };

// People from one of the four groups, standing in a rough cluster.
function group(tribe, x, y, n, seed, s, pose) {
  const r = dice(seed), list = Array.from({ length: n }, (_, i) => ({ i, x: x + (r() - .5) * n * 62 * s, y: y + r() * 70 * s, face: r() < .5 ? 1 : -1 })).sort((a, b) => a.y - b.y);
  for (const p of list) person(stranger(seed * 31 + p.i, tribe), p.x, p.y, s, { face: p.face, ...pose?.(p.i, p) });
}
const talk = (t, i) => ({ near: [.8 + .5 * Math.sin(t * 5 + i * 2), .9], mouth: Math.sin(t * 9 + i) > 0 ? 'open' : 'flat' });

// ---- sets ----
function vatSet(light, { crack = 0, leak = 0, t = 0 } = {}) {
  land(light, 4, { low: 640 });
  if (light === 'night') { stars(9, t); moon(1560, 170, 62); }
  if (light === 'dawn') glow('rgba(255,190,140,.8)', 260, 520, 800);
  vat(crack, leak, t);
  ground(light, 930, 12);
}
function springSet(light, t) {
  land(light, 21, { low: 560 });
  if (light === 'night') { stars(3, t); moon(380, 190, 70); }
  const [, , c] = LIGHT[light], stone = mix(c, light === 'night' ? '#4f5a86' : '#9fb7a2', .5);
  for (const [x, y, s] of [[1330, 560, 1.25], [1620, 610, 1.5], [1080, 620, .9]]) at(x, y, s, () => blob(stone, [[-130, 130], [-110, -10], [-30, -90], [70, -60], [130, 40], [120, 140]], 14));
  ground(light, 780, 24);
  const water = light === 'night' ? '#2f6f86' : '#58b0ac';
  blob(water, [[820, 840], [1050, 780], [1400, 770], [1720, 830], [1700, 930], [1400, 985], [1020, 975], [820, 915]], 0);
  for (let i = 0; i < 4; i++) { const u = (t * .22 + i / 4) % 1; fade(.5 * (1 - u), () => { const g = A.g; g.beginPath(); g.ellipse(1260, 872, 90 + u * 330, 20 + u * 78, 0, 0, TAU); g.strokeStyle = '#c9f2e6'; g.lineWidth = 4; g.stroke(); }); }
  // The water talks in its sleep.
  for (let i = 0; i < 7; i++) { const u = (t * .11 + i / 7) % 1; fade(Math.sin(u * Math.PI) * .8, () => word(5 + i * 3, 1010 + i * 82 + Math.sin(t + i) * 16, 850 - u * 420, 40 + i % 3 * 12, '#d5f7ea', 4)); }
  glow('rgba(120,230,210,.35)', 1260, 850, 520);
}
function caveSet(t) {
  sky('#2b2230', '#4a3638');
  blob('#1d2450', [[1290, 760], [1260, 420], [1400, 210], [1620, 190], [1760, 400], [1760, 770]], 0);
  A.g.save(); A.trace([[1290, 760], [1260, 420], [1400, 210], [1620, 190], [1760, 400], [1760, 770]]); A.g.clip(); stars(40, t, 160); at(1530, 740, .34, () => { blob('#8d5237', [[-330, 60], [-320, -200], [0, -250], [320, -200], [330, 60]], 6); }); A.g.restore();
  for (const [x, y, s, c] of [[160, 60, 2.4, '#38292f'], [820, -40, 2.8, '#3f2f35'], [1880, 260, 2.3, '#33262c']]) at(x, y, s, () => blob(c, [[-190, 0], [-120, 90], [-40, 60], [30, 120], [110, 70], [190, 10], [120, -120], [-120, -120]], 16));
  ridge('#5d4743', 850, 30, 71, 18);
  for (let i = 0; i < 14; i++) word(4 + i, 180 + i % 7 * 118, 330 + Math.floor(i / 7) * 110, 54, '#7a5f56', 5);
  poly('#6d4b38', [[230, 760], [690, 752], [700, 782], [224, 788]], 9); poly('#523628', [[260, 786], [290, 786], [286, 890], [262, 890]], 5); poly('#523628', [[630, 786], [660, 784], [662, 890], [638, 890]], 5);
  lantern(300, 746, 1, t);
}
function campTents(light, x0, y, lit) { for (let i = 0; i < 4; i++) tent(x0 + i * 330, y + (i % 2) * 36, 1.05, mix(TRIBES[i], LIGHT[light][2], .3), lit); }
const ATTEND = { near: [.1, 1.3], far: [.2, 1.4] };
// An eye on paper, and the drawing of the man in the hand.
const drawnEye = open => { line(INK, 13, [[-210, 0], [-110, -84 * open], [0, -112 * open], [110, -84 * open], [210, 0]]); line(INK, 13, [[-210, 0], [-110, 74 * open], [0, 96 * open], [110, 74 * open], [210, 0]]); if (open > .3) { disc(INK, 0, -6, 62 * open, 0); disc(PAPER, 22, -28, 16 * open, 0); } for (const x of [-150, -76, 0, 76, 150]) line(INK, 9, [[x, -100 * open + Math.abs(x) * .3], [x * 1.18, -150 * open + Math.abs(x) * .3]]); };
function drawnHand(u) {
  const g = A.g; g.setLineDash([2600 * u, 3000]);
  line(INK, 11, [[-150, 260], [-170, 100], [-250, 10], [-290, -90], [-250, -120], [-190, -50], [-150, -20], [-160, -190], [-126, -220], [-96, -190], [-84, -30], [-66, -220], [-28, -244], [0, -214], [-4, -30], [26, -214], [62, -228], [84, -194], [62, -14], [108, -160], [146, -166], [158, -130], [120, 60], [100, 260]]);
  g.setLineDash([]);
  fade(seg(u, .6, 1), () => at(-20, 100, 1, () => { disc(INK, 0, -78, 22, 0); line(INK, 10, [[0, -56], [0, 14]]); line(INK, 9, [[0, 14], [-22, 62]]); line(INK, 9, [[0, 14], [22, 62]]); line(INK, 9, [[0, -36], [-30, -6]]); line(INK, 9, [[0, -36], [34, -50]]); g.beginPath(); g.arc(50, -58, 14, 0, TAU); g.strokeStyle = '#b8862a'; g.lineWidth = 8; g.stroke(); line('#b8862a', 8, [[50, -44], [50, -4], [64, -4]], { smooth: false }); }));
}
// Moths sitting along the strokes of the first four words. here is 0 when they are scattered and 1 when they are settled.
function mothWords(x, y, size, gap, here, t, colour, n = 17) {
  const r = dice(8);
  for (let w = 0; w < 4; w++) perches(w, n).forEach(([px, py], i) => {
    const [ax, ay, late] = [r() * 2600 - 340, -160 - r() * 500, r() * .5], q = seg(here, late, late + .5);
    const [tx, ty] = [x + (w - 1.5) * gap + (px / 100 - .5) * size, y + (py / 100 - .5) * size], wob = (1 - q) * 60;
    moth(lerp(ax, tx, q) + Math.sin(t * 3 + i) * wob, lerp(ay, ty, q) + Math.cos(t * 2.6 + i * 2) * wob, size / 400, q > .98 ? Math.sin(t * 1.4 + i) * .35 : t * 20 + i, colour, (r() - .5) * .7);
  });
}
function wheelSet(light, turn, t) {
  land(light, 31, { low: 620 });
  glow('rgba(255,200,140,.85)', 380, 420, 900);
  blob('#8d5237', [[1330, 1100], [1350, 380], [1500, 300], [2200, 260], [2200, 1100]], 20);
  for (let i = 0; i < 6; i++) line('#a9633f', 12, [[1356, 440 + i * 90], [2100, 430 + i * 92]]);
  poly('#5b3a24', [[1240, 520], [1300, 516], [1310, 930], [1236, 930]], 10);
  wheel(1130, 610, 230, turn);
  ground(light, 900, 33);
}
const ropeTeam = (t, pull, n = 9, y = 940, s = .8) => { // everyone in a line on one rope
  const r = dice(12);
  line('#d9b98a', 9, [[960, 690], [760, 800], [120 - pull * 10, 800 + 8 * Math.sin(t * 3)], [-200, 806]], { depth: 4 });
  for (let i = 0; i < n; i++) person(stranger(60 + i, i % 4), 860 - i * 112 - pull * 26 + r() * 14, y + (i % 2) * 34, s, { face: 1, lean: -.12 - pull * .32, near: [1.35, .1], far: [1.25, .15], mouth: 'open', eyes: pull > .5 ? 'closed' : 'open' });
};
const beatPull = t => Math.max(0, Math.sin((t / BEAT % 2) * Math.PI)) ** .6;
const rings = (x, y, t, colour) => { for (let i = 0; i < 5; i++) { const u = (t / BEAT / 4 + i / 5) % 1; fade((1 - u) * .7, () => { const g = A.g; g.beginPath(); g.arc(x, y, 40 + u * 900, 0, TAU); g.strokeStyle = colour; g.lineWidth = 9 * (1 - u) + 2; g.stroke(); }); } };
const brickLine = (t, y, s, n = 11) => { for (let i = 0; i < n; i++) { const q = (t / BEAT + i) % 2, a = q < 1 ? lerp(-.9, 1.3, seg(q, 0, 1)) : lerp(1.3, -.9, seg(q, 1, 2)); person(stranger(200 + i, i % 4), 80 + i * 180 * s / .62, y, s, { near: [a, .3], far: [a * .8, .3], hold: q < 1 ? () => at(0, 0, .8, brick) : null }); } };

// ---- shots ----
const SHOTS = {
  'broke-0': ({ t, u, s }) => push(u, [960, 540, 1], [960, 470, 1.14], () => {
    land('dusk', 2, { low: 800 }); glow('rgba(255,190,110,.9)', 420, 740, 900);
    for (const [x, y, z, v] of [[300, 210, 1.1, 9], [1540, 300, 1.4, -7], [1180, 110, .8, 5]]) cloud(x + t * v, y, z, '#c9839a');
    tower(960, 900, .92, t); ground('dusk', 900);
    for (let i = 0; i < 14; i++) person(stranger(i, i % 4), 260 + i * 108 + (i % 3) * 20 + step(t) * 12, 950 + i % 3 * 22, .3, { walk: step(t) * 1.4 + i * .3, hod: i % 3 === 0 });
    // One word over the tower comes apart into four.
    const gone = seg(s, 2.2, 3.4);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .6; fade(seg(t, .4, 1.4) * (1 - seg(s, 3.2, 4.4)), () => at(960 + Math.cos(a) * gone * 330, 96 + Math.sin(a) * gone * 60 + gone * 40, 1, () => word(2, 0, 0, 120, mix('#fff3cf', TRIBES[i], gone), 11), gone * (i - 1.5) * .7)); }
  }),
  'broke-1': ({ t, s }) => camera(960, 560, 1.06, () => {
    land('dusk', 6, { low: 980 }); for (const [x, y, z] of [[240, 640, 1.5], [1500, 760, 1.9], [900, 880, 1.6]]) cloud(x + t * 6, y, z, '#d99a93');
    poly('#bd7a49', [[1180, -100], [2200, -100], [2200, 1300], [1240, 1300]], 16); for (let j = 0; j < 14; j++) line('#a5653b', 5, [[1186 + j * 4, -60 + j * 96], [2100, -64 + j * 96]]);
    poly('#7a5233', [[120, 860], [1900, 846], [1900, 890], [120, 900]], 12); for (const x of [260, 900, 1480]) poly('#5b3a24', [[x, -100], [x + 24, -100], [x + 26, 1200], [x, 1200]], 8);
    const give = seg(s, 1.7, 2.6), ask = s > .3 && s < 1.7;
    person(stranger(3, 0), 1160, 858, 1.7, { face: -1, near: [lerp(.9, 1.25, give), .5], mouth: ask && Math.sin(t * 12) > 0 ? 'open' : 'flat', eyes: s > 2.9 ? 'wide' : 'open', gaze: s > 2.9 ? .6 : 0 });
    person(stranger(14, 1), 640, 862, 1.7, { near: [lerp(.2, 1.35, give), .2], mouth: s > 2.4 ? 'smile' : 'flat', hold: give > .05 ? () => at(26, 0, .8, fish) : null });
    bubble(1010, 210, 1.5, mix(TRIBES[0], '#ffffff', .62), brick, 1, pop(s, .3) * (1 - seg(s, 3.6, 3.9)));
    note(t, 3.2, 6.2, 'The word for “fish” has since been corrected.');
  }),
  'broke-2': ({ t, u, s }) => push(u, [960, 540, 1.25], [960, 540, 1], () => {
    sky('#54395f', '#a8636b'); ridge('#7a4c50', 260, 60, 14); tower(960, 330, .3, t); ridge('#6b4348', 380, 40, 15);
    const q = seg(s, -.4, 3.2);
    [[430, 560], [1480, 540], [470, 890], [1470, 900]].forEach(([x, y], k) => {
      for (const d of [-150, 130]) tent(x + d, y - 40, .8, mix(TRIBES[k], '#4a2c48', .2), .9);
      glow('rgba(255,180,90,.45)', x, y, 330);
      for (let i = 0; i < 8; i++) { const r = dice(k * 20 + i), tx = x + (r() - .5) * 400, ty = y + 20 + r() * 90, sx = 700 + r() * 520, sy = 560 + r() * 260, p = clamp(q * 1.25 - r() * .25); person(stranger(k * 9 + i, k), lerp(sx, tx, p), lerp(sy, ty, p), .42, { face: tx > sx ? 1 : -1, walk: p < 1 ? step(t) * 1.6 + i * .2 : null, ...(p >= 1 ? talk(step(t), i) : {}) }); }
      for (let i = 0; i < 2; i++) bubble(x - 90 + i * 190, y - 200 - i * 20, .55, mix(TRIBES[k], '#ffffff', .6), 6 + k * 5 + i, i ? 1 : -1, pop(s, 2.2 + k * .25 + i * .15));
    });
  }),
  title: ({ t, u }) => {
    sky('#171b3e', '#4a4c86'); stars(5, t, 150); moon(960, 280, 120);
    ridge('#23284f', 860, 120, 4); at(960, 1000, 1, () => blob('#2f6f86', [[-560, 0], [-200, -60], [240, -60], [560, 0], [200, 60], [-240, 60]], 0)); glow('rgba(120,230,210,.4)', 960, 960, 620);
    for (let i = 0; i < 9; i++) { const q = (t * .1 + i / 9) % 1; fade(Math.sin(q * Math.PI) * .7, () => word(5 + i, 480 + i * 120, 950 - q * 260, 46, '#d5f7ea', 4)); }
    fade(seg(t, .3, 1.1) * (1 - seg(t, 4.5, 5.1)), () => { write('A Stranger at the', 960, 480, 74, PAPER, undefined, 'italic'); write('Dream-Word Spring', 960, 600, 142, '#ffe3a1'); });
    for (let i = 0; i < 6; i++) moth(260 + i * 290 + Math.sin(t * 1.4 + i) * 70, 330 + Math.cos(t * 1.1 + i * 2) * 130, .9, t * 16 + i);
  },
  'crack-0': ({ t, u, s }) => {
    if (s < 2.1) return push(u, [820, 600, 1.1], [1000, 600, 1.1], () => {
      land('evening', 4, { low: 640 }); tower(1660, 900, .75, t); campTents('evening', 120, 800, .6); ground('evening', 880);
      for (let i = 0; i < 5; i++) person(stranger(80 + i, i % 4), 1500 - i * 260 - t * 30, 900, .7, { face: -1, walk: step(t) + i * .3 });
      person('marcos', 640 + t * 130, 970, 1.7, { walk: step(t) * 1.1, hod: true, far: [-.7, 2.3] });
    });
    camera(960, 540, lerp(1.02, 1.1, seg(s, 2, 7)), () => { sky('#4a2c48', '#8a4f4a'); hands(960, 500, .95, clamp((s - 2) / 3)); });
  },
  'crack-1': ({ t, u, s }) => push(u, [960, 560, 1.02], [1010, 600, 1.75], () => {
    vatSet('evening', { crack: .32, t }); lantern(1240, 940, 1.2, t);
    const m = seg(s, 3.6, 4.4);
    person('marcos', lerp(700, 850, seg(s, 0, 2.6)), 985, 1.5, { walk: s < 2.6 ? step(t) : null, near: [lerp(.3, 1.75, m), .45], gaze: .5, eyes: s > 2.5 && s < 4 ? 'wide' : 'open' });
  }),
  'crack-2': ({ t, s }) => camera(1010, 580, 1.85, () => {
    vatSet('morning', { crack: .62, t });
    person('marcos', 850, 985, 1.5, { near: [1.85, .4 + (s > .9 ? .25 : 0)], eyes: s > 1.3 ? 'wide' : 'open', gaze: .5, bob: s > 1.3 ? -4 : 0 });
  }),
  'crack-3': ({ t, s, u }) => push(u, [960, 600, 1.05], [960, 600, 1.15], () => {
    land('day', 9); campTents('day', 200, 780, 0); ground('day', 850);
    const n = s > 3.2 ? Math.min(5, Math.floor((s - 3.2) / .36) + 1) : 0;
    for (let i = 0; i < 4; i++) { const left = i < 2, x = [330, 610, 1320, 1600][i], off = s > 3 ? seg(s, 3 + i * .3, 3.5 + i * .3) * 70 : 0; person(stranger(30 + i, i), x + (left ? off : -off), 960 + i % 2 * 30, 1.35, { face: left ? 1 : -1, near: s > 3 ? [1.3, .2] : [.3, .5], hold: s > 3 + i * .3 && s < 3.6 + i * .36 ? bowl : null, mouth: s > 3 ? 'smile' : 'flat', eyes: s > .5 && s < 3 ? 'wide' : 'open' }); }
    const wave = Math.sin(step(t) * 9);
    person('marcos', 960, 985, 1.6, { face: Math.sin(t * 2.2) > 0 ? 1 : -1, near: n ? [1.1, .9] : [1.9 + wave * .5, .5], far: n ? [.9, .9] : [-1.6 - wave * .4, -.4], mouth: n ? 'flat' : 'open', hold: n ? bowl : null });
    if (s < 3) [0, 9, 14].forEach((w, i) => bubble(760 + i * 210, 330 - i % 2 * 60, .85, PAPER, w, i - 1 || 1, pop(s, .1 + i * .7)));
    for (let i = 0; i < n - 1; i++) at(870 + i * 62, 1010, 1.1, () => { bowl(); steam(0, -14, t + i, .4); });
    note(s, 3.4, 6.3, '“Soup” was one of the few words to survive.');
  }),
  'key-0': ({ t, u, s }) => push(u, [960, 560, 1], [1040, 600, 1.4], () => {
    land('day', 12); at(1040, 910, 3.6, () => tent(0, 0, 1, '#d8b26a')); ground('day', 880, 41);
    person('attendant', 1330, 930, 1.75, ATTEND); person('attendant', 1500, 940, 1.75, ATTEND);
    person('frederick', 1080, 960, 1.55, { face: -1, near: [1.1 + Math.sin(step(t) * 3) * .25, .3], mouth: 'smile', bob: Math.sin(t * 3) * 4 });
    blob('#3a2f38', [[760, 850], [980, 850], [1000, 930], [950, 1000], [790, 1000], [740, 930]], 12); disc('#e6a94a', 870, 850, 112, 0, 20); steam(870, 840, t, 1.8);
    for (let i = 0; i < 3; i++) person(stranger(44 + i, i), 560 - i * 170, 970, 1.3, { near: [1.1, .6], hold: bowl });
    fade(seg(s, 2.6, 3.2), () => glow('rgba(255,225,120,.9)', 1058, 735, 130 + Math.sin(t * 6) * 16));
  }),
  'key-1': ({ t, s }) => { // Marcos's own drawing of what could happen
    sky('#7a4a3a', '#a9724c');
    sheet(960, 530, 1.75, () => {
      const g = A.g, good = seg(s, 1, 3.1), bad = seg(s, 4.6, 6.6);
      line(INK, 7, [[-350, 60], [-120, 62], [-90, 190], [70, 236], [100, 100], [360, 96]], { smooth: false });
      line(INK, 8, [[-320, 58], [-312, -160], [-130, -160], [-122, 58]], { smooth: false }); fade(.85, () => poly('#4b3e5c', [[-306, lerp(-120, 0, Math.max(good * (1 - seg(s, 4, 4.5)), bad))], [-134, lerp(-120, 0, Math.max(good * (1 - seg(s, 4, 4.5)), bad))], [-130, 54], [-314, 54]], 0));
      for (const x of [170, 250, 330]) line(INK, 6, [[x - 34, 96], [x, 34], [x + 34, 96]], { smooth: false });
      for (const x of [130, 212, 294]) { disc(INK, x, 60, 8, 0); line(INK, 5, [[x, 68], [x, 92]]); }
      line('#b8862a', 9, [[-118, 0], [-94, 0]], { smooth: false }); g.beginPath(); g.arc(-82, 0, 12, 0, TAU); g.strokeStyle = '#b8862a'; g.lineWidth = 8; g.stroke();
      const flow = (pts, q, c) => { g.setLineDash([900 * q, 1200]); line(c, 24, pts); g.setLineDash([]); };
      fade(1 - seg(s, 4, 4.5), () => flow([[-122, 40], [-96, 60], [-80, 178], [60, 222]], good, '#4b3e5c'));
      if (bad) { line(INK, 8, [[-122, -120], [-136, -70], [-116, -30], [-130, 20]], { smooth: false }); flow([[-122, -40], [-40, 0], [70, 84], [190, 78], [370, 74]], bad, '#4b3e5c'); fade(seg(s, 6, 6.6), () => { line('#b2313c', 14, [[150, -30], [350, 110]]); line('#b2313c', 14, [[350, -30], [150, 110]]); }); }
    }, -.02);
  },
  'key-2': ({ t, s, u }) => push(u, [960, 600, 1.12], [1000, 580, 1.36], () => {
    land('day', 12); at(1140, 910, 3.4, () => tent(0, 0, 1, '#d8b26a')); ground('day', 880, 41);
    const look = seg(s, 3.2, 3.6) * (1 - seg(s, 7.4, 7.8)), shake = s > 7.8 && s < 9.2 ? Math.sin(t * 13) * .18 : 0, soup = seg(s, 9.2, 9.9);
    for (const x of [1400, 1590]) person('attendant', x, 930, 1.8, { ...ATTEND, face: -1, eyes: look > .5 && Math.sin(t * 2) > .9 ? 'closed' : 'open' });
    person('frederick', 1130, 965, 1.6, { face: look > .5 ? 1 : -1, nod: shake, near: [lerp(.3, 1.3, soup), .4], hold: soup > .05 ? bowl : null, eyes: look > .5 ? 'wide' : 'open' });
    person('marcos', 700, 975, 1.65, { near: s < 1.4 ? [lerp(.4, 2.1, seg(s, .1, .6)), .1] : [1.5, lerp(.1, .5, seg(s, 9, 9.6))], face: s < 1.4 ? -1 : 1, mouth: 'flat' });
    if (s < 3) { bubble(520, 330, 1, PAPER, () => line(INK, 9, [[0, -56], [16, -22], [-10, 6], [10, 40]], { smooth: false }), 1, pop(s, .2)); bubble(880, 300, 1, PAPER, () => key(0, -36, .6), -1, pop(s, 1.5)); }
    if (s > 9.6) steam(925, 760, t, .8);
  }),
  'troll-0': ({ t, u, s }) => push(u, [860, 480, 1.02], [980, 600, 1.2], () => {
    land('evening', 17, { low: 620 }); moon(420, 200, 60);
    const up = seg(s, 3.4, 5.2);
    troll(1080, lerp(1270, 960, up), .9, { t, eyes: s > 3 ? 'open' : 'closed', arm: .1 });
    blob('#3f6f7c', [[-300, 960], [700, 940], [1500, 950], [2300, 930], [2300, 1300], [-300, 1300]], 10);
    for (let i = 0; i < 6; i++) line('#7fb0b4', 5, [[i * 340 + Math.sin(t + i) * 30, 1000 + i % 3 * 26], [i * 340 + 130 + Math.sin(t + i) * 30, 1002 + i % 3 * 26]]);
    const g = A.g; g.beginPath(); g.moveTo(-300, 560); g.quadraticCurveTo(960, 380, 2300, 560); g.lineTo(2300, 700); g.quadraticCurveTo(1700, 600, 1640, 980); g.lineTo(1560, 980); g.quadraticCurveTo(1540, 560, 1080, 560); g.quadraticCurveTo(600, 560, 560, 980); g.lineTo(480, 980); g.quadraticCurveTo(420, 620, -300, 700); g.closePath(); A.paint('#8b7a84', 16);
    for (let i = 0; i < 15; i++) line('#75656f', 5, [[60 + i * 130, 510 - Math.sin(i / 14 * Math.PI) * 48], [64 + i * 130, 556 - Math.sin(i / 14 * Math.PI) * 48]]);
    const x = lerp(260, 900, seg(s, -.6, 3.4)); person('marcos', x, 496 - Math.sin(clamp(x / 1900) * Math.PI) * 28, 1.05, { walk: s < 3.4 ? step(t) * 1.1 : null, hod: false, eyes: up > .2 ? 'wide' : 'open', bob: up > .2 && up < .6 ? -12 : 0 });
  }),
  'troll-1': ({ t, s }) => camera(960, 560, 1.12, () => {
    land('evening', 17, { low: 620 }); ground('evening', 900, 18);
    const no = seg(s, .6, 1);
    troll(1260, 760, 1.15, { t, arm: .5 + (s < 2 ? Math.sin(t * 12) * .15 * no : 0), finger: s > .6 && s < 2.4 ? 4 : 0 });
    person('marcos', 560, 985, 1.6, { near: [1.4, .1], hold: () => { for (let i = 0; i < 3; i++) disc('#e2b13c', -10 + i * 14, -8 - i % 2 * 8, 10, 2); }, eyes: 'open' });
    for (let i = 0; i < 5; i++) { const q = clamp(s - .9 - i * .08); if (q > 0 && q < 1) disc('#e2b13c', 780 - q * 260, 700 - Math.sin(q * Math.PI) * 220 + q * 260 + i * 12, 12, 3); }
    bubble(1010, 210, 1.5, '#cfe0a8', () => { for (const [x, y] of [[-34, 18], [26, 4]]) { disc(INK, x, y, 15, 0, 12); line(INK, 7, [[x + 13, y], [x + 13, y - 56]]); } line(INK, 10, [[-21, -38], [39, -52]]); }, 1, pop(s, 1.7));
  }),
  'troll-2': ({ t, s }) => camera(960, 560, lerp(1.1, 1, seg(s, 3, 6)), () => {
    land('night', 17, { low: 660 }); stars(8, t); moon(lerp(260, 700, seg(s, -.3, 3)), lerp(260, 130, seg(s, -.3, 3)), 56); ground('night', 900, 18);
    const sing = s > 3.2;
    troll(1400, 800, .95, { t, arm: .1, eyes: s > 6 ? 'closed' : 'open', mouth: s > 6 ? .3 : 0 });
    person('marcos', 480, 985, 1.6, { mouth: sing && Math.sin(t / BEAT * TAU) > -.2 ? 'open' : 'flat', near: sing ? [.9 + Math.sin(t / BEAT * Math.PI) * .3, .8] : [.15, .2], eyes: sing ? 'closed' : 'open' });
    fade(seg(s, 4.6, 5.6), () => at(300, 20, .7, () => { blob('#4a5190', [[150, 560], [180, 210], [620, 120], [1280, 110], [1760, 210], [1790, 540], [1200, 610], [560, 600]], 12); A.g.save(); A.trace([[150, 560], [180, 210], [620, 120], [1280, 110], [1760, 210], [1790, 540], [1200, 610], [560, 600]]); A.g.clip(); glow('rgba(255,200,120,.5)', 960, 400, 800); brickLine(t, 545, .95); A.g.restore(); }));
  }),
  'troll-3': ({ t, s }) => camera(1160, 600, 1.5, () => {
    land('night', 17, { low: 660 }); stars(8, t); ground('night', 940, 18);
    troll(1180, 800, 1.05, { t, tear: 1, arm: lerp(.1, .85, seg(s, .3, .8)), finger: 2, mouth: .5 });
  }),
  'moths-0': ({ t, u, s }) => push(u, [960, 540, 1], [900, 640, 1.3], () => {
    vatSet('night', { crack: .7, t }); lantern(1290, 965, 1.1, t);
    person('marcos', 760, 1000, 1.5, { sit: true, lean: -.22, eyes: s > 3 ? 'wide' : 'closed', near: [.5, .8], far: [.3, .7] });
    const r = dice(4); for (let i = 0; i < 90; i++) { const late = r() * .55, q = seg(u, late, late + .4), a = r() * TAU, d = 30 + r() * 120; moth(lerp(r() * 2100 - 90, 770 + Math.cos(a) * d, q) + Math.sin(t * 2 + i) * 40 * (1.1 - q), lerp(-120 - r() * 300, 790 + Math.sin(a) * d * 1.2, q) + Math.cos(t * 2.4 + i) * 34 * (1.1 - q), .62, q > .97 ? Math.sin(t + i) * .4 : t * 18 + i, ['#f3e2b8', '#e9cf97', '#fff3d6'][i % 3], (r() - .5)); }
  }),
  'moths-1': ({ t, s }) => camera(960, 600, 1.2, () => {
    vatSet('night', { t }); lantern(1350, 965, 1.1, t);
    const off = seg(s, 2.3, 3.4); mothWords(1080, 610, 180, 215, s < 2.3 ? 1 : 1 - off * .96, t, '#f3e2b8');
    person('marcos', 500, 1000, 1.6, { near: [s > 1.9 ? 1.9 + Math.sin(t * 13) * .55 * (1 - seg(s, 3.2, 3.6)) : .3, .3], gaze: .5 });
  }),
  'moths-2': ({ t, s, u }) => push(u, [960, 600, 1.2], [960, 600, 1.4], () => {
    vatSet('night', { t }); lantern(1350, 965, 1.1, t); mothWords(1080, 610, 180, 215, seg(s, -.7, 2.2), t, '#ffe9b8');
    person('marcos', 500, 1000, 1.6, { near: [.25, .4], gaze: .6, eyes: s > 1.8 ? 'wide' : 'open' });
  }),
  'beast-0': ({ t, u }) => push(u, [860, 500, 1], [1000, 600, 1.2], () => { springSet('night', t); person('marcos', 740, 965, 1.45, { kneel: true, lean: .38, near: [1.1 + Math.sin(step(t) * 4) * .25, .3], far: [.9 + Math.cos(step(t) * 4) * .25, .3] }); }),
  'beast-1': ({ t, s, u }) => camera(960, 640, 1.3, () => {
    if (s < 5) {
      springSet('night', t);
      const out = seg(s, .4, 1.8); if (out < .4) { disc('#ffe58a', 1452, 690, 9, 0); disc('#ffe58a', 1482, 690, 9, 0); }
      beast(lerp(1560, 1190, out), 960, .95, { face: -1, t, head: s > 3 ? .5 + Math.sin(t * 8) * .1 : .35, crouch: .5 });
      person('marcos', 740, 975, 1.4, { kneel: true, near: [lerp(.6, 1.35, seg(s, 2, 2.8)), .1], hold: s > 2 ? bowl : null });
    } else {
      springSet('dawn', t); person('marcos', 760, 965, 1.45, { sit: true, lean: -.2, near: [.6, .5], eyes: s > 6 ? 'wide' : 'closed' }); beast(930, 985, .95, { face: -1, t, asleep: true });
    }
  }),
  'beast-2': ({ t, s }) => camera(960, 540, 1.04 + s * .01, () => { sky('#6a5a94', '#c98a86'); hands(960, 500, .95, 1); fade(seg(s, 2.6, 3.2), () => at(646, 640, 1, () => { for (let i = 0; i < 6; i++) disc(['#f7e9c6', '#d98a64'][i % 2], -30 + i * 12, Math.sin(i * 2) * 7, 4, 0); })); note(s, 1, 4.6, 'The left thumb says “eat something”.'); }),
  'note-0': ({ t, s, u }) => {
    if (s < 5.4) return push(u * 2, [960, 600, 1.2], [960, 620, 1.35], () => {
      vatSet('night', { crack: .78, t }); lantern(1400, 965, 1.1, t); const x = lerp(1500, 1130, seg(s, -.4, 2)), give = seg(s, 2, 2.8);
      person('marcos', 800, 990, 1.55, { near: [lerp(.2, 1.35, give), .1] });
      person('frederick', x, 990, 1.5, { face: s > 4.2 ? 1 : -1, walk: s < 2 ? step(t) * 1.2 : null, lean: .1, near: [lerp(.3, 1.4, give), .1], hold: s < 3.3 ? () => poly(PAPER, [[-4, -18], [34, -20], [36, 10], [-2, 12]], 4) : null, eyes: 'wide' });
      for (const x of [1720, 1810]) person('attendant', x, 960, 1.4, { ...ATTEND, face: 1 });
    });
    camera(960, 540, 1, () => { sky('#1b1f42', '#4a3a55'); lantern(330, 330, 2.2, t); sheet(980, 540, 1.6, () => drawnHand(clamp((s - 5.4) / 4.4)), .02); });
  },
  'note-1': ({ t, u }) => camera(960, 560, lerp(1.1, 1.35, seg(u, 0, 1)), () => { sky('#1b1f42', '#4a3a55'); lantern(330, 330, 2.2, t); sheet(980, 540, 1.6, () => drawnHand(1), .02); }),
  'eye-0': ({ t, s, u }) => {
    if (s < 6) return push(u, [900, 560, 1.04], [700, 620, 1.35], () => {
      caveSet(t); poly(PAPER, [[440, 744], [560, 738], [566, 752], [444, 758]], 4);
      const x = lerp(1240, 830, seg(s, -.5, 2.4)); person('marcos', x, 960, 1.6, { face: -1, walk: s < 2.4 ? step(t) : null, near: [lerp(.2, 1.2, seg(s, 3, 3.8)), .4], hold: s > 4 ? () => poly(PAPER, [[-6, -44], [56, -48], [60, 6], [-4, 8]], 4) : null, gaze: .4 });
    });
    camera(960, 540, 1.02, () => { sky('#2b2230', '#4a3638'); lantern(330, 330, 2.2, t); sheet(980, 540, 1.6, () => drawnEye(seg(s, 6.2, 7.1)), -.02); });
  },
  'eye-1': ({ t, s, u }) => push(u, [960, 560, 1.15], [1240, 540, 1.65], () => { caveSet(t); glow('rgba(255,130,80,.55)', 1530, 680, 240, seg(s, 2, 4)); person('marcos', lerp(830, 1130, seg(s, 3.2, 6.4)), 960, 1.6, { face: s > .9 ? 1 : -1, walk: s > 3.2 && s < 6.4 ? step(t) * .8 : null, near: [.2, .3], nod: s > 5.2 ? .14 : 0, gaze: .5 }); }),
  'dawn-0': ({ t, s }) => { const q = s > .8 ? Math.sin(step(t) * 40) * 7 * (1 - seg(s, 3.4, 4.4)) : 0; camera(1000 + q, 580 + q * .5, 1.25 + s * .03, () => vatSet('dawn', { crack: lerp(.8, 1, seg(s, .8, 1.6)), leak: seg(s, 1.2, 4), t })); },
  'dawn-1': ({ t, s }) => camera(960, 600, 1.15, () => {
    vatSet('dawn', { crack: 1, leak: 1, t });
    const off = seg(s, 4.2, 7.4) * 800; for (const x of [1400, 1560]) person('attendant', x + off, 970, 1.6, { ...ATTEND, face: s > 3.8 ? 1 : -1, walk: s > 4.2 ? step(t) * 2 : null, lean: s > 4.2 ? .14 : 0 });
    person('marcos', 720, 985, 1.6, { near: s < 1.8 ? [1.5, 1.2] : [.2, .3], eyes: 'open' }); person('frederick', 1210, 985, 1.55, { face: s > 4.4 && s < 6 ? 1 : -1, near: s > 1.5 ? [1.6, 1] : [.2, .3], mouth: s > 6 ? 'smile' : 'flat' });
    if (s > 1.5) fade(seg(s, 1.5, 2) * (1 - seg(s, 3, 3.6)), () => glow('rgba(255,225,120,.9)', 1188, 755, 130));
  }),
  'dawn-2': ({ s }) => camera(960, 540, 1.02 + s * .012, () => { sky('#6a5a94', '#f0a98f'); hands(960, 500, .95, 1, { icons: 1, lit: s > 4.7 ? 2 : s > 4 ? 1 : s > 3.2 ? 0 : -1 }); }),
  'dawn-3': ({ t, s }) => camera(900, 620, 1.1, () => {
    wheelSet('dawn', Math.sin(step(t) * 6) * .03, t);
    const r = dice(5); for (let i = 0; i < 12; i++) { const x = 100 + i * 78, d = r() < .5 ? 1 : -1; person(stranger(60 + i, i % 4), x, 950 + i % 3 * 28, .95, { face: d, lean: Math.sin(step(t) * (3 + r() * 3) + i) * .24, near: [1.2 + Math.sin(step(t) * 5 + i) * .4, .3], mouth: Math.sin(t * 10 + i * 3) > 0 ? 'open' : 'flat' }); }
    person('marcos', 1180, 985, 1.4, { face: -1, near: [2.3, .2], mouth: 'open' });
    for (let i = 0; i < 7; i++) bubble(120 + i * 150, 480 - i % 2 * 120 - i % 3 * 30, .72, mix(TRIBES[i % 4], '#ffffff', .6), 4 + i * 3, i % 2 ? 1 : -1, pop(s, .3 + i * .22) * (1 - seg(s, 5.4, 6)));
  }),
  'dawn-4': ({ t, s, u }) => push(u, [960, 560, 1.05], [960, 480, 1.5], () => {
    sky('#7a5f97', '#ffc79c'); glow('rgba(255,225,170,1)', 960, 480, 900); disc('#ffe9b8', 960, 500, 210, 0); ridge('#8b6a8a', 760, 80, 51); rings(960, 460, Math.max(0, s), '#fff3cf');
    blob('#5d4263', [[-300, 1200], [300, 860], [760, 690], [960, 670], [1160, 690], [1640, 870], [2300, 1200]], 20); person('anne', 960, 690, 1.05, { hood: true, eyes: 'closed', near: [.7, 1.2], far: [.5, 1.3], bob: Math.sin(t / BEAT * Math.PI) * 6 });
  }),
  'hum-0': ({ t, s, u }) => push(u, [900, 610, 1.12], [960, 560, 1], () => {
    const pull = beatPull(t), n = Math.floor(t / BEAT / 2) + seg(t / BEAT % 2, 0, 1); wheelSet('dawn', -n * .42, t); rings(240, 180, t, '#fff3cf');
    person('frederick', 1240, 985, 1.3, { face: -1, near: [1.7, .3], mouth: 'smile' }); ropeTeam(t, pull); person('marcos', 960 - pull * 20, 990, 1.25, { lean: -.1 - pull * .3, near: [1.35, .1], far: [1.3, .1], mouth: 'open', eyes: pull > .5 ? 'closed' : 'open' });
  }),
  'hum-1': ({ t, s, u }) => {
    if (s < 3) return push(s / 3, [900, 460, 1.2], [1040, 620, 1.05], () => {
      land('dawn', 61, { low: 560 }); vatSmall(420, 520); const q = clamp((s + .6) / 2.6), path = [[520, 540], [640, 660], [860, 700], [980, 840], [1300, 880], [1500, 1010], [2000, 1080]];
      ridge('#a4705c', 640, 40, 62, 16); line('#5d3f45', 210, path, { depth: 8 }); const g = A.g; g.setLineDash([1900 * q, 3000]); line('#17121c', 130, path); line('#4b3e5c', 26, path.map(([x, y]) => [x + 14, y - 26])); g.setLineDash([]);
      const r = dice(Math.floor(t * 12)); for (let i = 0; i < 16; i++) disc('#17121c', 560 + r() * 300 * q, 600 + r() * 130, 5 + r() * 14, 2);
    });
    push((s - 3) / 4.5, [960, 560, 1.15], [960, 540, 1], () => {
      land('gold', 61, { low: 560 }); vatSmall(420, 520); ridge('#c9954f', 640, 40, 62, 16); const path = [[520, 540], [640, 660], [860, 700], [980, 840], [1300, 880], [1500, 1010], [2000, 1080]]; line('#8c6a4c', 210, path, { depth: 8 }); line('#3a3140', 150, path);
      const spot = q => { const n = clamp(q, 0, .999) * 6, i = Math.floor(n); return [lerp(path[i][0], path[i + 1][0], n - i), lerp(path[i][1], path[i + 1][1], n - i)]; };
      for (let i = 0; i < 9; i++) { const q = .1 + i * .085 + s * .012, [x, y] = spot(q), z = .3 + q * .75; person(stranger(90 + i, i % 4), x, y + 20 + i % 2 * 26, z, { walk: step(t) * 1.2 + i * .3, mouth: 'smile', hod: i % 3 === 0 }); }
      note(s, 4.4, 7.7, 'It is still there. Mind the goats.');
    });
  },
  'fly-0': ({ t, s, u }) => camera(1000, 560, lerp(1.1, .9, seg(s, 4, 8)), () => {
    land('day', 71, { low: 800 }); for (const [x, y, z, v] of [[300, 240, 1.3, 12], [1500, 160, 1, 9]]) cloud(x + t * v, y, z, '#fff6e2'); ground('day', 880, 72);
    const up = seg(s, 6, 8.6), walk = s < 3; const x = lerp(700, 1290, seg(s, -.6, 3));
    beast(x + up * 260, 980 - up * 620, 1.75, { size: 1, wings: lerp(.25, 1, seg(s, 5.2, 6.2)), flap: s > 5.4 ? t * 9 : .4, t, face: s > 3.2 && s < 5.8 ? -1 : 1, head: s > 3.2 && s < 5.4 ? .35 : 0 });
    person('marcos', lerp(260, 540, seg(s, -.6, 3)), 985, 1.4, { walk: walk ? step(t) : null, near: s > 3.4 ? [2 + Math.sin(step(t) * 11) * .5, .2] : [.3, .3], far: s > 3.4 ? [-1.8 - Math.sin(step(t) * 11) * .4, -.2] : [-.1, .2], mouth: s > 3.4 && Math.sin(t * 13) > -.3 ? 'open' : 'flat', bob: s > 3.4 ? Math.abs(Math.sin(t * 8)) * -10 : 0 });
    if (s > 3.4) for (let i = 0; i < 4; i++) bubble(560 + i % 2 * 230, 420 - i * 90, .8, PAPER, 6 + i * 4, -1, pop(s, 3.5 + i * .6));
  }),
  'fly-1': ({ t, s }) => camera(960, 540, 1, () => {
    sky('#5fa3bd', '#fbe3b0'); for (let i = 0; i < 6; i++) cloud(((i * 420 - t * (30 + i * 9)) % 2500 + 2500) % 2500 - 250, 200 + i * 137 % 700, .9 + i % 3 * .5, i % 2 ? '#fff6e2' : '#f7dcc0');
    beast(960 + Math.sin(t * .8) * 90, 560 + Math.cos(t * 1.1) * 60, 1.55, { size: 1, wings: 1, flap: t * 5, t });
    for (let i = 0; i < 16; i++) { const q = (t * .16 + i / 16) % 1; fade(Math.sin(q * Math.PI), () => at(300 + i * 97 % 1400, 1120 - q * 1050, 1, () => word(4 + i, 0, 0, 74, '#8a4f3a', 8), Math.sin(t + i) * .3)); }
    ridge('#c79a5b', 1050, 40, 73, 14); person('marcos', 330, 1040, .5, { near: [2.4, .1], far: [-2.3, 0], mouth: 'open' });
  }),
  'anne-0': ({ t, s, u }) => push(u, [960, 600, 1.1], [980, 580, 1.45], () => {
    land('evening', 71, { low: 800 }); glow('rgba(255,160,100,.7)', 1500, 760, 700); ground('evening', 880, 72);
    const x = lerp(1720, 1150, seg(s, -.6, 1.6)), give = seg(s, 1, 2);
    person('marcos', 800, 985, 1.55, { sit: s < .6, near: [lerp(.3, 1.3, seg(s, 2, 2.8)), .2], eyes: s > 1.4 ? 'wide' : 'closed', lean: .06 });
    person('anne', x, 985, 1.5, { face: -1, hood: s < 3.8, walk: s < 1.6 ? step(t) : null, near: [lerp(.3, 1.4, give), .1], hold: () => poly('#fffaf0', [[-10, -8], [40, -12], [46, 34], [18, 26], [-6, 40]], 4) });
    if (s > 5.2) bubble(1010, 410, 1, mix('#b2313c', '#ffffff', .72), () => at(0, -6, .34, () => drawnEye(1)), 1, pop(s, 5.3));
  }),
  'anne-1': ({ t, s }) => {
    if (s < 4.8) return camera(960, 540, 1.04, () => { // the days before, with Anne a little way behind in each
      const w = 640; ['day', 'night', 'dawn'].forEach((light, i) => { const g = A.g; g.save(); g.beginPath(); g.rect(i * w + 8, -40, w - 16, 1200); g.clip(); g.translate(i * w - 300, 0); land(light, 30 + i, { low: 700 }); if (i === 1) moon(700, 220, 50); ground(light, 880, 31 + i); if (s > i * 1.1 - .4) { person('marcos', 690 + t * 14, 960, 1.25, { walk: step(t), hod: i === 0 }); at(0, 0, 1, () => person('anne', 440 + t * 12, 950, 1.05, { walk: step(t) * .9, hood: true, near: [.6, 1.6] })); } blob(mix(LIGHT[light][4], '#201830', .3), [[270, 1100], [320, 820], [400, 780], [470, 850], [500, 1100]], 12); g.restore(); });
    });
    camera(960, 620, 1.4, () => {
      land('evening', 71, { low: 800 }); glow('rgba(255,160,100,.7)', 1500, 760, 700); ground('evening', 880, 72); const give = seg(s, 6.6, 7.6);
      person('marcos', 770, 985, 1.55, { near: [lerp(.3, 1.35, give), .2], hold: give > .05 && s < 8.4 ? bowl : null, mouth: s > 8 ? 'smile' : 'flat' });
      person('anne', 1130, 985, 1.5, { face: -1, near: [lerp(.2, 1.3, seg(s, 7.4, 8.2)), .3], hold: s >= 8.4 ? bowl : null, mouth: s > 8.4 ? 'smile' : 'flat' }); steam(960, 760, t, give);
    });
  },
  'sign-0': ({ t, s, u }) => push(u, [860, 560, 1.05], [780, 560, 1.3], () => { caveSet(t); mothWords(580, 440, 170, 200, seg(s, -.8, 2.4), t, '#ffe9b8'); person('marcos', 1160, 965, 1.6, { face: -1, near: [.1, .2], gaze: .5 }); }),
  'sign-1': ({ t, s }) => { // the sentence going from house to house
    const x = clamp(s / 8) * 3000 - 100, look = Math.max(700, x); A.g.save(); A.g.translate(-(look - 700), 0);
    A.g.save(); A.g.translate(look - 700, 0); sky('#141a3c', '#4a4c86'); stars(66, t, 130); moon(1500, 180, 60); A.g.restore();
    A.g.save(); A.g.translate((look - 700) * .6, 0); ridge('#262b55', 700, 130, 67); A.g.restore();
    for (let i = 0; i < 7; i++) { const hx = 380 + i * 560, near = Math.abs(x - hx), c = mix(TRIBES[i % 4], '#2a2c56', .5); poly(c, [[hx - 170, 900], [hx - 170, 560], [hx + 170, 560], [hx + 170, 900]], 14); poly(mix(c, '#141a3c', .4), [[hx - 210, 570], [hx, 410], [hx + 210, 570]], 10); const open = near < 260; poly(open ? '#ffcf6a' : '#33203a', [[hx - 58, 900], [hx - 58, 680], [hx + 58, 680], [hx + 58, 900]], 3);
      if (open) { glow('rgba(255,190,90,.5)', hx, 800, 300); person(stranger(300 + i, i % 4), hx + 10, 905, .72, { face: x > hx ? 1 : -1, near: [1.8 + Math.sin(t * 13) * .6, .2], mouth: 'open', hold: () => { line('#7a5233', 8, [[-60, 30], [60, -40]]); poly('#d9b98a', [[52, -52], [84, -66], [96, -30], [64, -24]], 3); } }); } }
    ridgeLong(900); for (let w = 0; w < 4; w++) perches(w, 8).forEach(([px, py], i) => moth(x - 330 + w * 140 + px * .95 + Math.sin(t * 4 + i) * 7, 400 + Math.sin(t * 2 + w) * 36 + py * .95 + Math.cos(t * 4 + i) * 7, .42, t * 18 + i, '#ffe9b8')); glow('rgba(255,230,160,.3)', x - 80, 440, 420);
    A.g.restore();
  },
  'sign-2': ({ t, s, u }) => push(u, [800, 560, 1.4], [800, 540, 1.5], () => { caveSet(t); fade(.8, () => glow('rgba(255,220,140,.6)', 580, 440, 520, .4 + seg(s, 0, 1.6) * .6)); mothWords(580, 440, 170, 200, 1, t, mix('#ffe9b8', '#fffbe8', seg(s, 0, 1.4))); person('marcos', 1170, 965, 1.6, { face: -1, near: [lerp(.1, 1.75, seg(s, .4, 1.8)), .1], gaze: .5, mouth: s > 1.8 ? 'smile' : 'flat', eyes: 'wide' }); }),
  'words-0': ({ t, s, u }) => {
    if (s < 3.2) return push(u, [900, 560, 1.05], [800, 640, 1.4], () => { springSet('morning', t); person('marcos', 700, 960, 1.5, { sit: true, near: [.9, .9 + Math.sin(step(t) * 8) * .12], hold: () => line(INK, 5, [[0, 0], [16, -34]]), nod: .12 }); at(830, 905, .24, () => sheet(0, 0, 1, () => {})); });
    camera(960, 540, 1, () => { page(clamp((s - 3) / 4.4), 0); });
  },
  'words-1': ({ s }) => camera(960, 540, lerp(1, 1.12, seg(s, 0, 4)), () => page(1, clamp((s - .2) / 2.4))),
  'words-2': ({ t, s, u }) => push(u, [960, 560, 1.2], [960, 540, 1.02], () => {
    land('morning', 81, { low: 640 }); tower(1650, 760, .4, t); ground('morning', 830, 82);
    poly('#5b3a24', [[420, 250], [446, 250], [450, 900], [418, 900]], 8); poly('#5b3a24', [[1474, 250], [1500, 250], [1504, 900], [1472, 900]], 8); poly(PAPER, [[400, 250], [1520, 244], [1514, 560], [408, 566]], 16);
    for (let w = 0; w < 4; w++) { const q = seg(s, .4 + w * .8, .9 + w * .8); word(w, 580 + w * 254, 404, 170 + 26 * Math.sin(q * Math.PI), mix('#b9a98a', TRIBES[w], q), 17); }
    person('anne', 270, 960, 1.35, { near: [2, .1], mouth: 'smile' });
    for (let i = 0; i < 9; i++) person(stranger(400 + i, i % 4), 520 + i * 122, 965 + i % 2 * 34, .78, { near: i === 4 && s > 2 ? [2.7, .1] : [.2, .3], mouth: Math.sin(t * 5) > 0 ? 'open' : 'smile', face: i > 4 ? -1 : 1 });
  }),
  'words-3': ({ t, s, u }) => push(u, [960, 500, 1.08], [960, 540, 1], () => {
    land('gold', 91, { low: 640 }); glow('rgba(255,235,170,.9)', 960, 420, 900); tower(1500, 780, .55, t); ground('gold', 850, 92);
    const go = t * 22; poly('#7a5233', [[250 + go, 655], [1640 + go, 648], [1642 + go, 704], [252 + go, 712]], 14); for (let i = 0; i < 12; i++) at(420 + go + i % 6 * 200, 630 - Math.floor(i / 6) * 44, 1.1, brick);
    const cast = [stranger(3, 0), 'frederick', stranger(14, 1), 'marcos', 'anne', stranger(33, 2), stranger(52, 3)]; cast.forEach((p, i) => person(p, 330 + go + i * 200, 1000 + i % 2 * 10, 1.12, { walk: step(t) * .8 + i * .5, near: [2.6, .25], far: [2.8, .2], mouth: 'smile' }));
    const show = seg(s, -.1, .8); fade(show, () => { ['Help', 'me', 'carry', 'this.'].forEach((w, i) => fade(seg(s, i * .36, i * .36 + .4), () => { word(i, 540 + i * 280, 180, 130, '#7a3b2a', 13); write(w, 540 + i * 280, 316, 62, '#7a3b2a', undefined, 'italic'); })); });
  }),
  credits: ({ t }) => {
    sky('#171b3e', '#4a4c86'); stars(5, t, 150); for (let i = 0; i < 7; i++) moth(200 + i * 260 + Math.sin(t * 1.4 + i) * 70, 150 + Math.cos(t * 1.1 + i * 2) * 70, .8, t * 16 + i);
    fade(seg(t, .2, .9) * (1 - seg(t, 7.3, 8.3)), () => {
      write('A Stranger at the Dream-Word Spring', 960, 330, 76, '#ffe3a1');
      ['Plot drawn by the Procedural Plots generator, seed “movie7”', 'Written, drawn and scored in code by Claude', 'Narration by Kokoro, a synthetic voice', 'github.com/CrumpLabSandbox/procedural-plots'].forEach((l, i) => write(l, 960, 480 + i * 74, 42, i === 3 ? '#9fd8cf' : PAPER));
    });
    note(t, 1.6, 7.2, 'No fish were harmed. One was misunderstood.');
  },
};
const vatSmall = (x, y) => at(x, y, .42, () => { blob('#8d5237', [[-420, 200], [-400, -240], [0, -290], [400, -240], [420, 200]], 14); disc('#17121c', 0, -240, 340, 4, 30); });
const ridgeLong = y => { poly('#353055', [[-600, y], [4600, y], [4600, 1500], [-600, 1500]], 14); for (let k = 0; k < 3; k++) at(k * 1500, 0, 1, () => grass(k + 3, y + 20, '#262446')); };
function page(full, cross) {
  sky('#7fb9a9', '#c9dca8');
  sheet(960, 540, 1.75, () => {
    const cols = 9, rows = 6, r = dice(19);
    for (let i = 0; i < cols * rows * full; i++) { const x = -330 + i % cols * 82, y = -232 + Math.floor(i / cols) * 92, keep = i < 4; word(keep ? i : 4 + Math.floor(r() * 26), x, y, 56, keep && cross ? mix(INK, '#b2313c', cross) : INK, 6); if (keep && cross >= 1) glow('rgba(255,220,120,.25)', x, y, 60); }
    for (let j = 0; j < rows; j++) { const q = clamp(cross * rows - j); if (q > 0) { const x0 = j ? -368 : 0, y = -232 + j * 92; line('#5a2630', 11, [[x0, y + 6], [lerp(x0, 366, q), y - 8 + Math.sin(j) * 6]]); } }
  }, -.012);
}

// Paper grain, and a darker edge.
let grain;
function finish(t) {
  const g = A.g;
  if (!grain) { grain = document.createElement('canvas'); grain.width = grain.height = 512; const c = grain.getContext('2d'), d = c.createImageData(512, 512), r = dice(1); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() - .5) * 110; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }
  const r = dice(Math.floor(t * 12) + 7);
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .2; const p = g.createPattern(grain, 'repeat'); g.translate(-r() * 512, -r() * 512); g.fillStyle = p; g.fillRect(0, 0, W + 512, H + 512); g.restore();
  const v = g.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1180); v.addColorStop(0, 'rgba(20,8,24,0)'); v.addColorStop(1, 'rgba(20,8,24,.55)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}

export function draw(context, shots, time) {
  A.use(context);
  const shot = shots.find(s => time < s.end) ?? shots.at(-1), t = time - shot.start, length = shot.end - shot.start;
  context.setTransform(context.canvas.width / W, 0, 0, context.canvas.width / W, 0, 0);
  context.fillStyle = '#000'; context.fillRect(0, 0, W, H);
  SHOTS[shot.id]({ t, s: t - (shot.voice ?? 0), u: clamp(t / length), length });
  finish(time);
  // Scenes fade through black; shots within one cut.
  const first = !/-[1-9]/.test(shot.id), i = shots.indexOf(shot), last = i === shots.length - 1 || !/-[1-9]/.test(shots[i + 1].id);
  const dark = Math.max(first ? 1 - t / .35 : 0, last ? 1 - (length - t) / .35 : 0);
  if (dark > 0) { context.fillStyle = `rgba(12,6,16,${clamp(dark)})`; context.fillRect(0, 0, W, H); }
}
export const missing = shots => shots.filter(s => !SHOTS[s.id]).map(s => s.id);
