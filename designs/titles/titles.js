// The plot as a film's title sequence: a few pieces of cut paper that rearrange themselves for every scene.
import { show, stacked, still } from '../../js/shell.js';
import { clamp, dice, lerp } from '../../js/random.js';

const TAU = Math.PI * 2;
const COLOURS = ['#e8a317', '#157f86', '#d23a2a', '#4b4ea8', '#6f9a2f', '#d9679a', '#8a4b24', '#3f94d1', '#8b3f8f'];

// Paper, black and two colours for each family of genres.
const PAPERS = {
  red: ['#f3e6cf', '#171412', '#e4502f', '#f2ad27'],
  noir: ['#ece4d2', '#14161c', '#cf2a2f', '#93a8ad'],
  sea: ['#f1ead6', '#10233a', '#2b9a9a', '#f2b632'],
  rose: ['#fbe3da', '#3a1030', '#ee5b7b', '#f7a072'],
  space: ['#e6efe4', '#0e1436', '#f2683f', '#7fb0ee'],
  dread: ['#e9e2c8', '#120e18', '#a5c13a', '#c23b22'],
  dust: ['#f6dfae', '#2b1410', '#d9581f', '#e8a83c'],
  spell: ['#f4ecd0', '#1c1440', '#9a7be0', '#f2b632'],
  leaf: ['#f1efd5', '#12291c', '#5fae5b', '#f3c033'],
  pop: ['#fff1c9', '#1d1b3a', '#f56a9b', '#2fbfb2'],
};
const PAPER_OF = {
  mystery: 'noir', thriller: 'red', crime: 'noir', romance: 'rose', fantasy: 'spell', scifi: 'space', horror: 'dread', historical: 'sea', western: 'dust', adventure: 'sea', comedy: 'pop', literary: 'red', war: 'noir',
  superhero: 'pop', sports: 'leaf', political: 'red', legal_drama: 'noir', medical_drama: 'sea', family_saga: 'rose', young_adult: 'pop', childrens: 'pop', fairy_tale_and_folklore: 'spell', mythology: 'dust', spy: 'noir', workplace: 'sea',
  music_and_arts: 'pop', supernatural: 'dread', disaster: 'red', survival: 'dust', road_story: 'dust', religious_and_spiritual: 'spell', philosophical: 'sea', nature_and_animal: 'leaf', epistolary_and_documentary: 'red', social_issue: 'red',
  holiday_and_seasonal: 'leaf', gothic: 'dread', martial_arts_and_wuxia: 'red', work_and_money: 'leaf', speculative_society: 'space',
};
// Which of the four papers is the ground in each part of the story.
const GROUND = { setup: 0, rising: 2, crisis: 3, climax: 1, resolution: 0, epilogue: 3 };

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const css = c => `rgb(${c.map(Math.round).join()})`;
const light = c => c.map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ---- shapes, on a sheet of 1000 by 1000 ----
const poly = (c, points, more) => ({ c, points, ...more });
const rect = (c, x, y, w, h, more) => poly(c, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], more);
const ellipse = (c, x, y, rx, ry = rx, more) => poly(c, Array.from({ length: 40 }, (_, i) => [x + Math.cos(i / 40 * TAU) * rx, y + Math.sin(i / 40 * TAU) * ry]), { middle: [x, y], ...more });
// A strip from one point to another, with its own width at each end
const strip = (c, x1, y1, x2, y2, w1, w2 = w1, more) => {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [nx, ny] = [-(y2 - y1) / d / 2, (x2 - x1) / d / 2];
  return poly(c, [[x1 + nx * w1, y1 + ny * w1], [x2 + nx * w2, y2 + ny * w2], [x2 - nx * w2, y2 - ny * w2], [x1 - nx * w1, y1 - ny * w1]], more);
};
const slice = (c, x, y, r0, r1, from, to, more) => {
  const at = (r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
  const n = 24;
  return poly(c, [...Array.from({ length: n + 1 }, (_, i) => at(r1, lerp(from, to, i / n))), ...(r0 ? Array.from({ length: n + 1 }, (_, i) => at(r0, lerp(to, from, i / n))) : [[x, y]])], { middle: [x, y], ...more });
};
const spiral = (c, x, y, turns, r, wide, more) => {
  const edge = side => Array.from({ length: 80 }, (_, i) => { const t = i / 79; const a = t * turns * TAU; const q = 16 + t * r + side * (5 + t * wide) / 2; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  return poly(c, [...edge(1), ...edge(-1).reverse()], { middle: [x, y], ...more });
};

// Each arrangement gets random numbers, so no two are quite the same. 0 is the ground, 1 the strongest colour against it.
const ARRANGEMENTS = {
  clash(r) {
    const y = 380 + r() * 120;
    return [
      poly(1, [[-60, y - 250], [560, y + 6], [-60, y + 170]]), poly(2, [[1160, y - 180], [470, y + 6], [1160, y + 280]]),
      ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU + r(); const d = 120 + r() * 230; const [x, z] = [515 + Math.cos(a) * d * 0.7, y + Math.sin(a) * d]; const q = 16 + r() * 38; return poly([3, 1, 2][i % 3], [[x, z - q], [x + q * 1.3, z + q * 0.2], [x - q * 0.5, z + q]], { spin: (r() - 0.5) * 0.7 }); }),
    ];
  },
  eye(r) {
    const lid = (y, h) => Array.from({ length: 30 }, (_, i) => { const t = i / 29; return [60 + t * 900, y - Math.sin(t * Math.PI) * h]; });
    return [
      poly(1, [...lid(450, 330), ...lid(450, -290).reverse()]), ellipse(0, 510, 440, 236), ellipse(2, 510, 440, 208, 208), ellipse(1, 510, 440, 112),
      slice(3, 510, 440, 120, 196, -0.6, 0.5, { spin: 0.24 }), slice(3, 510, 440, 120, 196, 1.6, 2.4, { spin: 0.24 }), slice(3, 510, 440, 120, 196, 3.6, 4.6, { spin: 0.24 }), ellipse(0, 556, 394, 34),
      ...Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + (i - 2.5) * 0.3; return strip(1, 510 + Math.cos(a) * 470, 520 + Math.sin(a) * 440, 510 + Math.cos(a) * (560 + r() * 60), 520 + Math.sin(a) * 540, 40, 8); }),
    ];
  },
  embrace(r) {
    const lean = 40 + r() * 60;
    return [
      ellipse(3, 500, 400, 370), slice(1, 470, 430, 0, 330, Math.PI / 2 - 0.3, Math.PI * 1.5 - 0.3), slice(2, 540, 430, 0, 330, -Math.PI / 2 - 0.3, Math.PI / 2 - 0.3),
      ellipse(1, 400 - lean * 0.2, 150, 88), ellipse(2, 610 + lean * 0.2, 170, 84), strip(1, 330, 380, 780, 470 + lean, 84, 46), strip(2, 690, 560, 230, 580 + lean, 84, 46), ellipse(0, 505, 505, 26),
    ];
  },
  spiral: r => [
    ellipse(1, 500, 430, 470), spiral(0, 500, 430, 3.4, 430, 62, { spin: -0.55 }), ellipse(2, 500, 430, 58),
    ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU + r(); return ellipse(i % 2 ? 2 : 3, 500 + Math.cos(a) * 545, 430 + Math.sin(a) * 440, 16 + r() * 30); }),
  ],
  fall(r) {
    const tilt = 0.24 + r() * 0.12;
    return [
      poly(1, [[-20, 900], [-20, 640], [1100, 640 - 1100 * tilt], [1100, 900]]), ellipse(2, 700, 190, 130),
      ...Array.from({ length: 6 }, (_, i) => strip(i % 2 ? 3 : 1, 90 + i * 74, 60 + r() * 60, 90 + i * 74, 200 + r() * 260, 24, 8)),
      // A figure slides off the page, in pieces.
      ellipse(3, 335, 402, 50), poly(3, [[370, 430], [560, 372], [596, 452], [404, 520]]), strip(3, 574, 388, 748, 270, 44, 22), strip(3, 580, 430, 778, 380, 44, 22), strip(3, 420, 470, 290, 556, 38, 18), strip(3, 440, 440, 330, 290, 36, 18),
    ];
  },
  door(r) {
    const x = 380 + r() * 80;
    return [
      rect(1, 150, 40, 720, 860), poly(3, [[x, 110], [x + 210, 110], [x + 210, 900], [x, 900]]), poly(2, [[x, 110], [x - 170, 170], [x - 170, 960], [x, 900]]), poly(3, [[x, 900], [x + 210, 900], [x + 470, 1010], [x - 90, 1010]]),
      ellipse(0, x - 34, 540, 17), ellipse(1, x + 120, 380, 48), poly(1, [[x + 72, 900], [x + 84, 450], [x + 158, 450], [x + 174, 900]]),
    ];
  },
  mask(r) {
    const half = d => Array.from({ length: 24 }, (_, i) => { const a = -Math.PI / 2 + i / 23 * Math.PI; return [500 + d * (10 + Math.cos(a) * 330 * (a > 0 ? 1 - a * 0.25 : 1)), 430 + Math.sin(a) * 420]; });
    const drop = 40 + r() * 70;
    const eye = (c, x, y, up) => poly(c, [[x - 92, y + up * 30], [x, y - 44], [x + 92, y - up * 30], [x, y + 40]]);
    return [
      poly(1, half(-1)), poly(2, half(1).map(([x, y]) => [x + 22, y + drop])), eye(0, 345, 350, 1), eye(0, 680, 350 + drop, -1), poly(0, [[260, 580], [480, 640], [480, 680], [330, 680]]), poly(0, [[526, 660 + drop], [730, 580 + drop], [690, 700 + drop], [526, 720 + drop]]),
      strip(3, 120, 80, 160, 860, 30, 10), strip(3, 920, 60, 880, 860, 10, 30), ellipse(3, 345, 350, 20), ellipse(3, 680, 350 + drop, 20),
    ];
  },
  bars: r => [
    ellipse(2, 500, 400, 260), ellipse(3, 500, 330, 90), poly(3, [[330, 640], [410, 440], [590, 440], [670, 640]]),
    ...Array.from({ length: 7 }, (_, i) => strip(1, 80 + i * 142 + r() * 20, -40, 80 + i * 142 + r() * 20, 860 + r() * 60, 44 + r() * 22, 40 + r() * 20)), strip(1, 10, 170, 1010, 150, 40),
  ],
  road: r => [
    ellipse(2, 250 + r() * 500, 250, 170), poly(1, [[-60, 900], [-60, 560], [210, 380 + r() * 60], [430, 520], [700, 340 + r() * 60], [1080, 540], [1080, 900]]), poly(3, [[90, 900], [500, 490], [540, 490], [900, 900]]),
    ...Array.from({ length: 5 }, (_, i) => { const t = (i / 5) ** 1.7; const y = 505 + t * 380; const w = 5 + t * 30; return poly(0, [[520 - w * 0.6 - t * 14, y], [520 + w * 0.6 - t * 14, y], [518 + w - t * 24, y + 14 + t * 54], [518 - w - t * 24, y + 14 + t * 54]]); }),
    ...Array.from({ length: 3 }, (_, i) => { const [x, y] = [150 + r() * 700, 90 + r() * 210]; return poly(1, [[x - 46, y - 24 - i * 4], [x, y + 6], [x + 46, y - 24], [x + 4, y + 26]]); }),
  ],
  letter: r => [
    poly(1, [[80, 210], [930, 150], [960, 700], [110, 760]]), poly(0, [[100, 232], [512, 520], [914, 172], [910, 158], [96, 214]]), poly(2, [[80, 210], [930, 150], [530, 480]]), ellipse(3, 526, 470, 74),
    ...Array.from({ length: 4 }, (_, i) => strip(3, 170, 590 + i * 34, 380 + r() * 170, 574 + i * 34, 13)), rect(2, 830, 590, 74, 66),
  ],
  scales(r) {
    const t = (r() < 0.5 ? 1 : -1) * (60 + r() * 60);
    return [
      strip(1, 500, 110, 500, 820, 26, 46), poly(1, [[330, 900], [420, 800], [580, 800], [670, 900]]), strip(1, 130, 220 + t, 870, 220 - t, 30), ellipse(2, 500, 130, 56),
      slice(2, 150, 560 + t, 0, 180, 0, Math.PI), slice(3, 850, 560 - t, 0, 180, 0, Math.PI), strip(1, 150, 225 + t, 10, 560 + t, 9), strip(1, 150, 225 + t, 290, 560 + t, 9), strip(1, 850, 225 - t, 710, 560 - t, 9), strip(1, 850, 225 - t, 990, 560 - t, 9),
    ];
  },
  shatter: r => Array.from({ length: 13 }, (_, i) => { const [a, b] = [i / 13 * TAU, (i + 0.86) / 13 * TAU]; const d = 60 + r() * 60; const far = 330 + r() * 200; const [x, y] = [510 + Math.cos((a + b) / 2) * d, 430 + Math.sin((a + b) / 2) * d]; return poly([1, 2, 1, 3][i % 4], [[x, y], [x + Math.cos(a) * far, y + Math.sin(a) * far * 0.9], [x + Math.cos(b) * far * (0.6 + r() * 0.4), y + Math.sin(b) * far * 0.8]]); }),
  burst: r => [
    ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU + 0.1; return slice([2, 3][i % 2], 500, 440, 0, 420 + r() * 190, a, a + 0.34, { spin: 0.07 }); }),
    ellipse(1, 500, 440, 230), ellipse(0, 500, 440, 128),
  ],
  dusk: r => [
    ellipse(2, 500, 420, 310), ...Array.from({ length: 7 }, (_, i) => rect(i % 3 === 1 ? 3 : 1, 40 + r() * 130, 430 + i * 66, 700 + r() * 220, 8 + i * 6.5)), ellipse(3, 740 + r() * 90, 150, 46),
  ],
  crack: r => {
    const line = Array.from({ length: 8 }, (_, i) => [500 + (i % 2 ? 1 : -1) * (30 + r() * 80), i * 126]);
    return [poly(1, [[30, 0], ...line.map(([x, y]) => [x - 34, y]), [30, 890]]), poly(2, [...line.map(([x, y]) => [x + 40, y + 46]), [990, 928], [990, 46]]), ellipse(3, 260, 250, 120), slice(3, 790, 290, 0, 120, -0.4, Math.PI - 0.4), strip(0, 60, 620, 390, 560, 18), strip(0, 660, 620, 960, 680, 18)];
  },
  hand: r => [
    ellipse(3, 520, 400, 380), poly(1, [[1100, 700], [700, 640], [600, 720], [420, 640], [400, 480], [560, 420], [760, 430], [1100, 470]]),
    ...[[470, 500, 60, 330 + r() * 50], [480, 470, 110, 200 + r() * 40], [540, 450, 250, 120 + r() * 40], [620, 450, 410, 60 + r() * 40]].map(([x, y, x2, y2]) => strip(1, x, y, x2, y2, 78, 34)), strip(1, 560, 660, 330, 800, 84, 40), ellipse(2, 180, 560, 78), poly(0, [[900, 440], [934, 440], [930, 740], [896, 740]]),
  ],
  wheels: r => [
    ...[[360, 330, 230, 1], [720, 590, 200, 2]].flatMap(([x, y, q, c], k) => [poly(c, Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; const d = q * (i % 4 < 2 ? 1.18 : 0.95); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }), { middle: [x, y], spin: k ? -0.38 : 0.33 }), ellipse(0, x, y, q * 0.42), ellipse(3, x, y, q * 0.2)]),
    strip(1, 80, 830, 960, 830 - r() * 40, 30), strip(3, 700, 80, 960, 210, 40, 16),
  ],
  moon: r => [
    ellipse(2, 560, 340, 300), ellipse(0, 660, 290, 250), ...Array.from({ length: 6 }, (_, i) => { const x = 60 + i * 180; const h = 200 + r() * 440; return poly(1, [[x - 40, 900], [x - 10 + r() * 20, 900 - h * 0.6], [x + r() * 90 - 45, 900 - h], [x + 24, 900 - h * 0.5], [x + 46, 900]]); }),
    ...Array.from({ length: 4 }, () => ellipse(3, 120 + r() * 800, 60 + r() * 260, 8 + r() * 12)),
  ],
  opening: r => Array.from({ length: 11 }, (_, i) => { const x = 180 + i * 96; const h = 180 + r() * 620; const up = i % 3 === 1; return strip([1, 2, 1, 3][i % 4], x, up ? 1250 : -300, x + r() * 30 - 15, up ? 1000 - h * 0.7 : h, 66, 48 + r() * 22); }),
  end: r => [ellipse(1, 510, 430, 400), ellipse(2, 510, 430, 290), ellipse(0, 510, 430, 180), ellipse(3, 510, 430, 76 + r() * 14)],
};
const FAMILY = {
  conflict: ['clash'], betrayal: ['mask', 'clash'], rupture: ['crack'], discovery: ['eye'], inquiry: ['eye', 'letter'], love: ['embrace'], alliance: ['embrace', 'hand'], repair: ['embrace', 'dusk'], twist: ['spiral'], loss: ['fall'], sacrifice: ['fall', 'burst'],
  secret: ['door'], arrival: ['door', 'road'], deception: ['mask'], capture: ['bars'], journey: ['road'], message: ['letter'], gift: ['hand', 'letter'], bargain: ['scales'], accident: ['shatter'], climax: ['burst', 'shatter'], epilogue: ['dusk', 'road'], reflection: ['dusk', 'moon'],
  crime: ['hand', 'bars'], work: ['wheels'], uncanny: ['moon', 'eye'],
};

// ---- morphing ----
const COUNT = 14;
const POINTS = 160;
// Puts the same number of points on every outline, keeps the corners, and starts them all at the top, going clockwise.
function outline(points) {
  let area = 0;
  points.forEach(([x, y], i) => { const [u, v] = points[(i + 1) % points.length]; area += x * v - u * y; });
  if (area < 0) points = [...points].reverse();
  const top = points.reduce((best, p, i) => (p[1] < points[best][1] ? i : best), 0);
  points = [...points.slice(top), ...points.slice(0, top)];
  const sides = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const total = sides.reduce((a, b) => a + b, 0);
  const spare = POINTS - points.length;
  const out = [];
  let run = 0;
  let given = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    run += sides[i];
    const n = Math.round(run / total * spare) - given;
    given += n;
    for (let j = 0; j <= n; j++) out.push(lerp(p[0], q[0], j / (n + 1)), lerp(p[1], q[1], j / (n + 1)));
  });
  return Float32Array.from(out);
}
const wobble = Array.from({ length: 4 }, (_, k) => { const r = dice('cut' + k); return Float32Array.from({ length: COUNT * POINTS * 2 }, () => r() - 0.5); });
const spring = t => (t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(t * 7));

function titles() {
  const canvas = document.querySelector('#art');
  const g = canvas.getContext('2d');
  const grain = document.createElement('canvas');
  grain.width = grain.height = 256;
  {
    const p = grain.getContext('2d'); const d = p.createImageData(256, 256); const r = dice('paper');
    for (let i = 0; i < d.data.length; i += 4) { const v = r() < 0.5 ? 0 : 255; d.data.set([v, v, v, r() * 22], i); }
    p.putImageData(d, 0, 0);
  }

  let plot;
  let looks = []; // one for each section: { ground, inks, ink, shapes, turn, people }
  let shown = -1;
  let clock = 0;
  let from = rgb('#f3e6cf');
  let turn = 0;
  let [width, height, ratio] = [1, 1, 1];
  const pieces = Array.from({ length: COUNT }, () => ({ now: new Float32Array(POINTS * 2), was: new Float32Array(POINTS * 2), aim: new Float32Array(POINTS * 2), colour: [0, 0, 0], old: [0, 0, 0], next: [0, 0, 0], spin: 0, middle: [500, 430] }));
  const people = Array.from({ length: 9 }, () => ({ x: 1700, tx: 1700, lift: 0 }));
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; });

  function look(papers, n) {
    const s = plot.scenes[n - 1];
    const ending = n > plot.scenes.length;
    const families = s ? s.events.map(e => e.family) : [];
    const twist = families.includes('twist');
    // A twist is printed in reverse: dark where the page was light, or the other way round.
    let base = s ? GROUND[s.phase] ?? 0 : ending ? 1 : 0;
    if (twist) base = base === 1 ? 0 : 1;
    const ground = papers[base];
    const inks = papers.filter((_, i) => i !== base).sort((a, b) => contrast(b, ground) - contrast(a, ground));
    const r = dice(plot.title + n + (s?.events[0].key ?? ''));
    const choices = twist ? ['spiral'] : FAMILY[families[0]] ?? ['burst'];
    const make = n === 0 ? ARRANGEMENTS.opening : ending ? ARRANGEMENTS.end : ARRANGEMENTS[choices[Math.floor(r() * choices.length)]];
    return { ground, inks, twist, shapes: make(r).slice(0, COUNT), people: s ? s.present : ending ? plot.cast.map(c => c.id) : [] };
  }

  // Colours for the words, from the same four papers
  const words = ({ ground, inks }) => {
    const [ink] = inks;
    const accent = inks[1];
    const on = [ground, ink].sort((a, b) => contrast(b, accent) - contrast(a, accent))[0];
    const soft = ink.map((v, i) => lerp(v, ground[i], 0.12));
    const loud = contrast(accent, ground) >= 4.5 ? accent : ink;
    return { '--ground': css(ground), '--ink': css(ink), '--soft': css(soft), '--line': css(ink.map((v, i) => lerp(v, ground[i], 0.6))), '--accent': css(contrast(accent, ground) >= 3 ? accent : ink), '--on-accent': css(contrast(accent, ground) >= 3 ? on : ground), '--twist': css(loud), '--panel': css(ground) };
  };

  function letters(heading) {
    const text = heading.textContent;
    const r = dice(text);
    let i = 0;
    heading.setAttribute('aria-label', text);
    heading.classList.toggle('long', text.length > 22);
    heading.replaceChildren(...text.split(' ').flatMap((word, k) => {
      const box = document.createElement('span');
      box.className = 'word';
      box.setAttribute('aria-hidden', 'true');
      for (const letter of word) {
        const span = document.createElement('span');
        span.className = 'letter';
        span.textContent = letter;
        span.style.cssText = `--i:${i++};--x:${(r() - 0.5).toFixed(2)}em;--y:${((r() - 0.5) * 0.07).toFixed(3)}em;--r:${((r() - 0.5) * 6).toFixed(1)}deg`;
        box.append(span);
      }
      return k ? [' ', box] : [box];
    }));
  }

  function build(next, change) {
    plot = next;
    const papers = PAPERS[PAPER_OF[plot.genre.id] ?? 'red'].map(rgb);
    looks = Array.from({ length: plot.scenes.length + 2 }, (_, n) => look(papers, n));
    document.querySelectorAll('section').forEach((section, n) => {
      for (const [key, value] of Object.entries(words(looks[n]))) section.style.setProperty(key, value);
      letters(section.querySelector('h1, h2'));
    });
    if (change === 'new') from = looks[0].ground;
    shown = -1;
  }

  function turnTo(n) {
    const was = looks[shown];
    from = was?.ground ?? from;
    const is = looks[n];
    shown = n;
    clock = 0;
    const [ground, inks] = [is.ground, is.inks];
    pieces.forEach((p, i) => {
      p.was.set(p.now);
      p.old = p.colour;
      const shape = is.shapes[i];
      if (shape) { p.aim.set(outline(shape.points)); p.next = shape.c ? inks[shape.c - 1] : ground; p.middle = shape.middle ?? shape.points.reduce(([x, y], q) => [x + q[0] / shape.points.length, y + q[1] / shape.points.length], [0, 0]); }
      else { let [x, y] = [0, 0]; for (let j = 0; j < POINTS; j++) { x += p.now[j * 2] / POINTS; y += p.now[j * 2 + 1] / POINTS; } for (let j = 0; j < POINTS; j++) { p.aim[j * 2] = x; p.aim[j * 2 + 1] = y; } }
      p.gone = !shape;
      p.spin = shape?.spin ?? 0;
      p.angle = 0;
    });
    const on = is.people;
    plot.cast.forEach((c, i) => {
      const k = on.indexOf(c.id);
      const gap = Math.min(190, 860 / on.length);
      people[i].tx = k < 0 ? 1900 : 510 + (k - (on.length - 1) / 2) * gap;
    });
    for (const [key, value] of Object.entries(words(is))) document.documentElement.style.setProperty(key, value);
  }

  function resize(w, h, r) {
    [width, height, ratio] = [w, h, r];
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
  }

  function frame(place, seconds, step) {
    if (!plot) return;
    const n = Math.round(place);
    if (n !== shown) turnTo(n);
    clock += step;
    const is = looks[n];
    const beat = still ? 0 : Math.floor(seconds * 7) % 4; // paper is moved by hand, a few times a second

    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = css(from);
    g.fillRect(0, 0, width, height);
    // The next sheet of paper is pushed across the last one.
    const wipe = still ? 1 : clamp(clock / 0.62);
    if (wipe < 1) {
      const e = 1 - (1 - wipe) ** 3;
      const across = n % 2 === 0;
      const long = across ? width : height;
      const wide = across ? height : width;
      const r = dice('edge' + n);
      const slope = (r() - 0.5) * 0.4 * long;
      g.beginPath();
      for (let i = 0; i <= 14; i++) { const at = e * (long + 260 + Math.abs(slope)) - 130 - Math.abs(slope) / 2 + (i / 14 - 0.5) * slope + (r() - 0.5) * 34; if (across) g.lineTo(at, i / 14 * wide); else g.lineTo(i / 14 * wide, long - at); }
      if (across) { g.lineTo(-10, height); g.lineTo(-10, 0); } else { g.lineTo(width, height + 10); g.lineTo(0, height + 10); }
      g.fillStyle = css(is.ground);
      g.fill();
    } else { g.fillStyle = css(is.ground); g.fillRect(0, 0, width, height); }

    // Where the sheet goes: beside the words, or above them on a phone
    const up = stacked.matches;
    const scale = up ? Math.min(width * 0.98, height * 0.4) / 1000 : Math.min(width * 0.54, height * 0.82) / 1000;
    const goal = is.twist ? Math.PI : 0;
    turn = still ? goal : turn + (goal - turn) * (1 - Math.exp(-step * 5));
    pointer.sx = lerp(pointer.sx, still ? 0 : pointer.x, 1 - Math.exp(-step * 3));
    pointer.sy = lerp(pointer.sy, still ? 0 : pointer.y, 1 - Math.exp(-step * 3));
    g.save();
    g.translate(up ? width / 2 : width * 0.715, up ? height * 0.27 : height * 0.485);
    g.scale(scale, scale);
    g.rotate(turn + (still ? 0 : Math.sin(seconds * 0.35) * 0.012));
    g.translate(-500, -500);

    pieces.forEach((p, i) => {
      const t = still ? 1 : clamp((clock - 0.1 - i * 0.022) / 1.1);
      const e = spring(t);
      p.angle += p.spin * step * clamp(clock - 0.6);
      const [mx, my] = p.middle;
      const [c, s] = [Math.cos(p.angle), Math.sin(p.angle)];
      const far = (i - 5) * 5;
      for (let j = 0; j < POINTS; j++) {
        const [ax, ay] = [p.aim[j * 2] - mx, p.aim[j * 2 + 1] - my];
        p.now[j * 2] = lerp(p.was[j * 2], mx + ax * c - ay * s, e);
        p.now[j * 2 + 1] = lerp(p.was[j * 2 + 1], my + ax * s + ay * c, e);
      }
      if (p.gone && t >= 1) return;
      const k = clamp(t * 2.2);
      p.colour = p.old.map((v, q) => lerp(v, p.next[q], k));
      g.beginPath();
      const cut = wobble[beat];
      for (let j = 0; j < POINTS; j++) { const q = (i * POINTS + j) * 2; g.lineTo(p.now[j * 2] + cut[q] * 3 - pointer.sx * far, p.now[j * 2 + 1] + cut[q + 1] * 3 - pointer.sy * far); }
      g.closePath();
      g.fillStyle = css(p.colour);
      g.fill();
    });

    // The people in the scene, in the colours of the dots beside their names
    const scene = plot.scenes[n - 1];
    const speaker = scene?.talk.length ? scene.talk[Math.floor(clock / 2.2) % scene.talk.length].speaker : null;
    plot.cast.forEach((c, i) => {
      const p = people[i];
      p.x = still ? p.tx : p.x + (p.tx - p.x) * (1 - Math.exp(-step * 5));
      if (p.x > 1650) return;
      const hop = speaker === c.id && clock > 1.5 && !still ? Math.abs(Math.sin(Math.floor(seconds * 14) / 14 * 6)) : 0;
      p.lift = lerp(p.lift, hop, 0.4);
      const r = dice(c.first + c.last);
      const tall = (c.age < 14 ? 0.66 : 0.88 + r() * 0.24) * 250;
      const lean = (r() - 0.5) * 24 + (p.tx - p.x) * 0.08;
      const y = 985 - p.lift * 22;
      const [w, top] = [46 + r() * 12, y - tall];
      const cut = wobble[beat];
      const at = (x, v, k) => [p.x + x + cut[k + i * 40] * 4, v + cut[k + 1 + i * 40] * 4];
      const colour = rgb(COLOURS[i]);
      const ghost = Math.hypot(...colour.map((v, q) => v - is.ground[q])) < 90;
      g.beginPath();
      [at(-w * 0.55 + lean, top + 72, 0), at(w * 0.55 + lean, top + 66, 2), at(w, y, 4), at(w * 0.24, y, 6), at(lean * 0.2, y - tall * 0.3, 8), at(-w * 0.24, y, 10), at(-w, y, 12)].forEach(q => g.lineTo(...q));
      g.closePath();
      const [hx, hy] = at(lean * 1.3, top + 30, 14);
      const head = 33 + r() * 5;
      g.moveTo(hx + head, hy);
      for (let j = 1; j <= 11; j++) g.lineTo(hx + Math.cos(j / 11 * TAU) * (head + cut[j + 20 + i * 40] * 5), hy + Math.sin(j / 11 * TAU) * (head + 3));
      g.lineJoin = 'round';
      g.lineWidth = ghost ? 12 : 16;
      g.strokeStyle = css(ghost ? is.inks[0] : is.ground);
      g.stroke();
      g.fillStyle = COLOURS[i];
      g.fill();
    });
    g.restore();

    g.fillStyle = g.createPattern(grain, 'repeat');
    g.fillRect(0, 0, width, height);
  }

  return { build, frame, resize, colours: COLOURS };
}

await show({ id: 'titles', mode: 'step', art: titles() });
