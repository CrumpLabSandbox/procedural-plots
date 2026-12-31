// The test scene, 15 seconds long, as plain shapes that every flat recipe draws in its own way.
// Inside, Tom reads a letter while Ada waits with her case. Outside, her boat leaves and he lifts a lantern.
export const W = 1280, H = 720, LENGTH = 15, CUT = 8;
export const LINE = 'Ada had already packed. She let him finish the letter anyway.';

const TAU = Math.PI * 2;
export const ease = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

export const oval = (x, y, rx, ry = rx, turn = 0, n = 28) => Array.from({ length: n }, (_, i) => {
  const a = i / n * TAU, c = Math.cos(a) * rx, s = Math.sin(a) * ry;
  return [x + c * Math.cos(turn) - s * Math.sin(turn), y + c * Math.sin(turn) + s * Math.cos(turn)];
});
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
// A rounded limb, r wide at the start and q at the end.
function limb([x, y], [u, v], r, q = r) {
  const a = Math.atan2(v - y, u - x), out = [];
  for (let i = 0; i <= 8; i++) { const b = a + Math.PI / 2 + i / 8 * Math.PI; out.push([x + Math.cos(b) * r, y + Math.sin(b) * r]); }
  for (let i = 0; i <= 8; i++) { const b = a - Math.PI / 2 + i / 8 * Math.PI; out.push([u + Math.cos(b) * q, v + Math.sin(b) * q]); }
  return out;
}

// paint: 0 to 3 from the darkest colour of the palette to the lightest, 4 the accent. kind: far, set, thing or person.
// dir: the way threads, cuts and hatching run. glow: gives light instead of taking it.
function stage() {
  const shapes = [];
  const add = (name, pts, paint, kind, more = {}) => shapes.push({ name, pts, paint, kind, dir: 0, ...more });
  return { shapes, add };
}

// A head in profile. f is 1 facing right and -1 facing left; nod lowers the face.
function head(add, who, [x, y], s, f, nod, hat) {
  const at = pts => pts.map(([a, b]) => { const c = Math.cos(nod), d = Math.sin(nod); return [x + f * s * (a * c - b * d), y + s * (a * d + b * c)]; });
  const more = { who, dir: 1.2 };
  add('neck', at([[-9, 10], [9, 14], [10, 46], [-14, 46]]), 3, 'person', { ...more, shade: 0.75 });
  add('face', at([[-24, -20], [-14, -33], [6, -36], [22, -28], [27, -14], [28, -6], [38, 6], [29, 10], [30, 17], [27, 27], [14, 34], [-2, 28], [-18, 12]]), 3, 'person', more);
  if (hat) {
    add('hair', at([[-22, -26], [-30, -8], [-32, 16], [-22, 30], [-8, 22], [-6, -4], [2, -24]]), 0, 'person', more);
    add('hat', at([[-34, -20], [-26, -46], [-2, -56], [20, -46], [26, -28], [44, -22], [42, -17], [0, -20], [-36, -12]]), 4, 'person', more);
  } else {
    add('hair', at([[-26, 6], [-34, -14], [-28, -38], [-4, -50], [22, -42], [28, -28], [4, -26], [-6, -10], [-12, 2]]), 0, 'person', more);
    add('beard', at([[-10, 12], [4, 14], [16, 18], [30, 19], [28, 32], [14, 42], [-4, 34]]), 0, 'person', more);
  }
  add('eye', at(oval(17, -8, 3, 4.5, 0, 8)), 0, 'person', { ...more, small: true });
}

function inside(t) {
  const { shapes, add } = stage();
  const turn = ease(t, 4.6, 5.8), leave = ease(t, 6.2, 7.4), sway = Math.sin(t * 1.3) * 3;
  add('wall', box(-20, -20, W + 40, 590), 1, 'far', { dir: Math.PI / 2 });
  add('floor', [[-20, 560], [W + 20, 560], [W + 20, H + 20], [-20, H + 20]], 0, 'far', { dir: 0.02 });
  add('door', box(70, 150, 190, 412), 2, 'set', { dir: Math.PI / 2, shade: 0.7 });
  add('door panel', box(96, 180, 138, 150), 1, 'set', { dir: Math.PI / 2 });
  add('door panel', box(96, 356, 138, 178), 1, 'set', { dir: Math.PI / 2 });
  add('handle', oval(240, 372, 8), 3, 'set', { small: true });
  add('window frame', box(980, 130, 220, 250), 2, 'set', { dir: Math.PI / 2 });
  add('night', box(996, 146, 188, 218), 0, 'set', { dir: 0 });
  add('moon', oval(1130, 205, 24), 3, 'set', { glow: 0.5 + 0.5 * turn });
  add('sea', box(996, 306, 188, 58), 1, 'set');
  add('bar', box(1085, 146, 10, 218), 2, 'set', { dir: Math.PI / 2 });
  add('shelf', box(470, 236, 300, 14), 2, 'set');
  add('jar', box(500, 192, 34, 44), 3, 'set', { shade: 0.7, dir: Math.PI / 2 });
  add('jar', box(546, 176, 28, 60), 4, 'set', { shade: 0.7, dir: Math.PI / 2 });
  add('book', box(690, 184, 18, 52), 2, 'set', { dir: Math.PI / 2 });
  add('book', box(710, 176, 22, 60), 3, 'set', { shade: 0.6, dir: Math.PI / 2 });

  // Tom, in his chair, facing left.
  const tom = 930, lean = lerp(-26, -4, turn);
  add('chair', box(tom + 42, 330, 16, 330), 2, 'thing', { dir: Math.PI / 2, shade: 0.8 });
  add('chair', box(tom - 60, 540, 118, 16), 2, 'thing');
  add('chair', box(tom - 58, 540, 14, 120), 2, 'thing', { dir: Math.PI / 2, shade: 0.8 });
  const hip = [tom, 516], neck = [tom + lean, 352], knee = [tom - 118, 510], hand = [lerp(tom - 128, tom - 118, turn), lerp(412, 468, turn)];
  add('shin', limb(knee, [tom - 106, 640], 21, 15), 0, 'person', { who: 'tom', dir: Math.PI / 2 });
  add('shoe', [[tom - 160, 660], [tom - 156, 644], [tom - 122, 632], [tom - 90, 632], [tom - 88, 660]], 0, 'person', { who: 'tom' });
  add('thigh', limb(hip, knee, 30, 23), 0, 'person', { who: 'tom' });
  add('back', [[neck[0] - 30, neck[1] + 6], [neck[0] + 22, neck[1] - 4], [neck[0] + 48, neck[1] + 34], [hip[0] + 42, hip[1] + 20], [hip[0] - 42, hip[1] + 22], [neck[0] - 40, neck[1] + 50]], 2, 'person', { who: 'tom', dir: Math.PI / 2 });
  head(add, 'tom', [neck[0] - 12, neck[1] - 36], 1.12, -1, lerp(0.42, -0.1, turn), false);

  // The table and the lamp above it.
  add('table', [[520, 486], [800, 486], [812, 506], [508, 506]], 2, 'thing');
  add('table leg', box(536, 506, 18, 152), 2, 'thing', { dir: Math.PI / 2, shade: 0.8 });
  add('table leg', box(768, 506, 18, 152), 2, 'thing', { dir: Math.PI / 2, shade: 0.8 });
  add('cup', [[590, 452], [628, 452], [622, 486], [596, 486]], 3, 'thing', { dir: Math.PI / 2 });
  add('cord', box(654 + sway / 2, -20, 5, 112), 0, 'thing', { small: true });
  add('bulb', oval(657 + sway, 138, 20), 3, 'thing', { glow: 1 });
  add('lamp', [[634 + sway / 2, 88], [680 + sway / 2, 88], [722 + sway, 136], [592 + sway, 136]], 4, 'thing', { dir: Math.PI / 2 });

  const elbow = [tom - 52, 470], shoulder = [neck[0] - 6, neck[1] + 34];
  const letter = lerp(-0.25, 0.9, turn), c = Math.cos(letter), d = Math.sin(letter);
  add('letter', [[-34, -78], [26, -78], [26, 6], [-34, 6]].map(([a, b]) => [hand[0] + a * c - b * d, hand[1] + a * d + b * c]), 3, 'thing', { bright: true });
  add('arm', limb(shoulder, elbow, 22, 18), 2, 'person', { who: 'tom', dir: 1.2, shade: 1.15 });
  add('forearm', limb(elbow, hand, 17, 13), 2, 'person', { who: 'tom', dir: 0.4, shade: 1.15 });
  add('hand', oval(hand[0], hand[1], 15, 12), 3, 'person', { who: 'tom' });

  // Ada, standing, facing right until she turns to go.
  const x = 380 - 46 * leave, f = leave > 0.5 ? -1 : 1, grip = [x - f * 26, lerp(470, 452, leave)];
  add('case', box(lerp(x - 90, grip[0] - 48, leave), lerp(566, 474, leave), 96, 78), 4, 'thing', { shade: 0.8 });
  add('case strap', box(lerp(x - 66, grip[0] - 24, leave), lerp(566, 474, leave), 10, 78), 0, 'thing', { small: true });
  add('leg', limb([x - 14, 560], [x - 16 - 12 * leave, 640], 15, 11), 0, 'person', { who: 'ada', dir: Math.PI / 2 });
  add('leg', limb([x + 16, 560], [x + 16 + 12 * leave, 640], 15, 11), 0, 'person', { who: 'ada', dir: Math.PI / 2 });
  for (const s of [-16 - 12 * leave, 16 + 12 * leave]) add('shoe', [[x + s - 13 * f, 658], [x + s - 13 * f, 640], [x + s + 12 * f, 640], [x + s + 32 * f, 652], [x + s + 32 * f, 658]], 0, 'person', { who: 'ada' });
  add('coat', [[x - 28, 304], [x + 26, 304], [x + 44, 336], [x + 38, 430], [x + 66, 586], [x - 66, 586], [x - 38, 430], [x - 44, 336]], 4, 'person', { who: 'ada', dir: Math.PI / 2 });
  head(add, 'ada', [x + 4 * f, 268], 1.12, f, lerp(0.08, 0.3, turn), true);
  add('sleeve', limb([x - 4 * f, 338], [x - 18 * f, 414], 20, 17), 4, 'person', { who: 'ada', dir: 1.4, shade: 1.2 });
  add('sleeve', limb([x - 18 * f, 414], grip, 17, 13), 4, 'person', { who: 'ada', dir: 1.6, shade: 1.2 });
  add('hand', oval(grip[0], grip[1] + 8, 11, 13), 3, 'person', { who: 'ada' });
  return { shapes, light: { x: 657 + sway, y: 150, reach: lerp(620, 420, turn), power: lerp(1, 0.75, turn), rest: 0.32 } };
}

function outside(t) {
  const { shapes, add } = stage();
  const u = t - CUT, lift = ease(t, 11.4, 12.6), wave = ease(t, 12.9, 13.6), bob = Math.sin(t * 1.7) * 4;
  add('sky', box(-20, -20, W + 40, 400), 1, 'far', { dir: 0.05 });
  add('moon', oval(300, 130, 46), 3, 'far', { glow: 0.9 });
  add('cloud', [[90, 196], [150, 170], [250, 176], [330, 160], [420, 182], [500, 196], [420, 210], [200, 214]].map(([x, y]) => [x + u * 5, y]), 2, 'far', { shade: 0.8 });
  add('hill', [[-20, 380], [-20, 318], [110, 286], [230, 312], [360, 268], [520, 330], [690, 350], [860, 320], [1010, 280], [1160, 300], [W + 20, 262], [W + 20, 380]], 0, 'far', { dir: 0.3 });
  add('sea', box(-20, 372, W + 40, H), 1, 'far', { dir: 0 });
  for (let i = 0; i < 13; i++) {
    const y = 392 + i * i * 2 + i * 6, x = ((i * 397 + u * (9 + i * 2)) % 1500) - 160, w = 80 + i * 13;
    add('wave', [[x, y], [x + w * 0.5, y - 3 - i * 0.5], [x + w, y], [x + w * 0.5, y + 3 + i * 0.6]], i % 3 ? 2 : 3, 'far', { shade: 0.8 });
  }
  add('moon path', [[282, 380], [318, 380], [350, 520], [250, 520]], 3, 'far', { shade: 0.62 });

  // Ada in the boat, going left and away.
  const k = lerp(1, 0.72, u / 7), bx = lerp(520, 350, u / 7), by = lerp(500, 462, u / 7) + bob * k;
  const at = pts => pts.map(([x, y]) => [bx + x * k, by + y * k]);
  const local = (name, pts, ...rest) => add(name, at(pts), ...rest);
  local('coat', [[-24, -102], [22, -102], [36, -70], [46, 8], [-46, 8], [-36, -66]], 4, 'person', { who: 'ada', dir: Math.PI / 2 });
  head(add, 'ada', at([[2, -134]])[0], k * 0.98, 1, 0.04, true);
  const palm = [lerp(52, 60, wave), lerp(-34, -168, wave) + (wave === 1 ? Math.sin(t * 7) * 5 : 0)], joint = [lerp(24, 56, wave), lerp(-46, -112, wave)];
  local('sleeve', limb([14, -84], joint, 15, 13), 4, 'person', { who: 'ada', dir: 1.3, shade: 1.2 });
  local('sleeve', limb(joint, palm, 13, 10), 4, 'person', { who: 'ada', dir: 1.3, shade: 1.2 });
  local('hand', oval(palm[0], palm[1], 10, 11), 3, 'person', { who: 'ada' });
  local('case', box(-104, -44, 60, 46), 4, 'thing', { shade: 0.7 });
  local('hull', [[-160, -26], [-140, -14], [120, -14], [168, -34], [138, 36], [-122, 36]], 2, 'thing', { dir: 0.02 });
  local('rail', [[-160, -26], [-140, -14], [120, -14], [168, -34], [164, -22], [122, -4], [-140, -4], [-156, -16]], 3, 'thing', { shade: 0.7 });
  local('water', [[-190, 34], [-120, 28], [0, 32], [130, 28], [200, 36], [120, 46], [-110, 46]], 1, 'far');

  // The jetty, with Tom at its end.
  for (const x of [812, 960, 1120]) add('post', box(x, 566, 26, 180), 0, 'set', { dir: Math.PI / 2 });
  add('jetty', [[770, 548], [W + 20, 530], [W + 20, 578], [770, 580]], 2, 'set', { dir: 0 });
  add('jetty edge', [[770, 572], [W + 20, 564], [W + 20, 584], [770, 588]], 0, 'set', { dir: 0 });
  add('post', box(780, 480, 24, 84), 0, 'set', { dir: Math.PI / 2 });
  const x = 930;
  add('leg', limb([x - 14, 420], [x - 20, 530], 20, 13), 0, 'person', { who: 'tom', dir: Math.PI / 2 });
  add('leg', limb([x + 16, 420], [x + 24, 530], 20, 13), 0, 'person', { who: 'tom', dir: Math.PI / 2 });
  for (const s of [-20, 24]) add('shoe', [[x + s + 14, 552], [x + s + 14, 530], [x + s - 12, 530], [x + s - 32, 544], [x + s - 32, 552]], 0, 'person', { who: 'tom' });
  add('arm', limb([x + 22, 266], [x + 38, 340], 18, 15), 2, 'person', { who: 'tom', dir: 1.3, shade: 0.7 });
  add('arm', limb([x + 38, 340], [x + 30, 404], 15, 12), 2, 'person', { who: 'tom', dir: 1.6, shade: 0.7 });
  add('back', [[x - 28, 226], [x + 24, 224], [x + 44, 254], [x + 38, 430], [x - 38, 430], [x - 44, 258]], 2, 'person', { who: 'tom', dir: Math.PI / 2 });
  head(add, 'tom', [x - 6, 188], 1.12, -1, lerp(0.22, -0.12, lift), false);
  const elbow = [lerp(x - 34, x - 70, lift), lerp(336, 232, lift)], hand = [lerp(x - 58, x - 104, lift), lerp(398, 142, lift)];
  const lamp = [hand[0] - 2, hand[1] + 54];
  add('lantern ring', oval(lamp[0], lamp[1] - 36, 13), 0, 'thing', { small: true });
  add('flame', box(lamp[0] - 17, lamp[1] - 22, 34, 44), 3, 'thing', { glow: 1 });
  add('lantern', box(lamp[0] - 22, lamp[1] - 30, 44, 10), 4, 'thing');
  add('lantern', box(lamp[0] - 22, lamp[1] + 20, 44, 10), 4, 'thing');
  add('arm', limb([x - 22, 262], elbow, 20, 16), 2, 'person', { who: 'tom', dir: 1.2, shade: 1.15 });
  add('forearm', limb(elbow, hand, 16, 12), 2, 'person', { who: 'tom', dir: 1.2, shade: 1.15 });
  add('hand', oval(hand[0], hand[1], 13, 13), 3, 'person', { who: 'tom' });
  return { shapes, light: { x: lamp[0], y: lamp[1], reach: lerp(260, 520, lift), power: lerp(0.75, 1.1, lift), rest: 0.42 } };
}

export const scene = t => (t < CUT ? inside(t) : outside(t));
