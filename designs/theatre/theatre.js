// The plot as a toy theatre: painted flats that slide and fly, paper puppets on brass rods, footlights, and real shadows.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { show, flat, hasWebGL, narrow, stacked, still } from '../../js/shell.js';
import { clamp, dice, lerp, smooth, weatherOf } from '../../js/random.js';
import { use, TAU, trace, paint, blob, poly, disc, line, at, glow, mix, ridge, cloud, moon, grass, stars, person } from '../../movie/art.js';

const COSTUMES = ['#d9992b', '#2d8f86', '#c03a3a', '#5a57a8', '#7f9a3c', '#d2703a', '#a64a7e', '#3f7fb0', '#8a6a4a'];
const SKINS = ['#6a4229', '#a86f48', '#e9bf98', '#8a5a3a', '#d3a074', '#4f3020', '#f0c9a8'];
const HAIR = ['#1d1512', '#5b3a24', '#2c1d18', '#8d4a2a', '#b98a4a', '#1a1a22'];

// What the hour of the story does to the light. key and foot are the strengths of the two lamps that cast shadows.
const LIGHT = {
  setup: { top: '#6fb2bd', low: '#f3cf94', key: 0.86, foot: 0.5, tint: '#fff0d2' },
  rising: { top: '#2f8290', low: '#f7c978', key: 1.05, foot: 0.6, tint: '#ffe6bc' },
  crisis: { top: '#4a2a63', low: '#ee7446', key: 0.6, foot: 1.2, tint: '#ffb27d' },
  climax: { top: '#131130', low: '#46508c', key: 0.4, foot: 1.9, tint: '#a9baff', night: true },
  resolution: { top: '#6b80ba', low: '#fbbd9c', key: 0.95, foot: 0.5, tint: '#ffdcc4' },
  epilogue: { top: '#c9853c', low: '#ffe4a0', key: 1.1, foot: 0.4, tint: '#ffdf9e' },
};
// Walls, trim and leaves for each kind of world.
const PAINT = {
  present: ['#b9573f', '#e9c27e', '#3f7a5c'], historical: ['#a9743c', '#ecd39a', '#5f7a3c'], fantasy: ['#6b4a94', '#f0c65e', '#1f8a78'],
  mythic: ['#b8382c', '#f2b640', '#2c5f63'], future: ['#2f7f94', '#f3e3cd', '#d8684a'],
};
const SETS = [
  ['water', /harbour|dock|quay|pier|wharf|beach|coast|ferry|boat|ship|river|lake|sea|jetty|tide|bay|anchorage|moat|canal|lagoon|ford|shore|barge|raft|cistern|pool|well|spring|reservoir|bridge|strait|reef|buoy|marina|deck|landing|crossing|pond|slip|boathouse|lighthouse/],
  ['under', /cave|cavern|tunnel|mine|cellar|basement|vault|crypt|shaft|underground|pit|sewer|crawlspace|catacomb|den|furnace|kiln|forge|tomb|grave/],
  ['forest', /forest|wood|orchard|tree|grove|garden|jungle|acacia|banyan|park|nursery|thicket|trail|mangrove/],
  ['heights', /hill|ridge|mountain|pass|slope|cliff|crater|peak|summit|terrace|tower|roof|rampart|lookout|balcony|dune|quarry|crag|watch|beacon|volcano|glacier|steps|staircase/],
  ['hall', /hall|temple|church|chapel|court|palace|throne|library|theatre|museum|cathedral|mosque|shrine|parliament|station|courtroom|terminal|gallery|archive|school|college|dome|council|ballroom|stage|academy|monastery/],
  ['street', /street|square|market|alley|gate|lane|town|village|shop|stall|yard|courtyard|corner|cafe|café|diner|stop|stand|car|bus|queue|crossroads|arcade|store|plaza|tram|quarter|bazaar|garage|bar|inn|house/],
  ['open', /field|farm|camp|meadow|ground|pasture|paddock|corral|pen|barn|desert|plain|plot|steppe|tent|pitch|track|road|fence|stable|shed|levee|windmill|homestead|airstrip/],
];
// The last word of a place says most about it. "The harbour office" is a room, and "the half-drowned street" has no trees.
const ROOMS = /^(room|office|kitchen|bedroom|attic|studio|workshop|clinic|ward|corridor|laundry|parlour|surgery|library|lobby|laboratory|lab|cabin|hut|bathroom)s?$/;
const wordSet = word => SETS.find(([, words]) => word.replace(words, '') === '' || word.replace(/s$/, '').replace(words, '') === '')?.[0];
const setOf = place => {
  const words = place.toLowerCase().match(/[a-zé]+/g) ?? [];
  if (ROOMS.test(words.at(-1))) return 'room';
  return words.reverse().map(wordSet).find(Boolean) ?? 'room';
};

// ---- painting the flats ----
// Everything is drawn on a stage of 1920 by 1080. ground is where the boards are.
const GROUND = 1010;
const PIECES = {
  backdrop(k) {
    const f = k.g.createLinearGradient(0, 0, 0, 900);
    f.addColorStop(0, k.light.top); f.addColorStop(1, k.light.low);
    k.g.fillStyle = f; k.g.fillRect(0, 0, 1920, 1080);
    // Rays, the way toy theatre skies were printed
    k.g.save(); k.g.globalAlpha = 0.09;
    const [sx, sy] = [600 + k.r() * 720, k.light.night ? 270 : 560];
    for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; poly('#ffffff', [[sx, sy], [sx + Math.cos(a) * 2400, sy + Math.sin(a) * 2400], [sx + Math.cos(a + 0.11) * 2400, sy + Math.sin(a + 0.11) * 2400]], 0); }
    k.g.restore();
    if (k.light.night) { stars(k.seed, 1, 110); moon(sx, sy, 88); }
    else { glow('rgba(255,236,190,.9)', sx, sy, 560); disc(mix(k.light.low, '#ffffff', 0.55), sx, sy, 104, 10); }
    for (let i = 0; i < 5; i++) cloud(k.r() * 1920, 120 + k.r() * 380, 0.8 + k.r() * 1.1, mix(k.light.low, k.light.night ? '#30386a' : '#ffffff', 0.55));
    if (k.set === 'water') { k.g.fillStyle = mix(k.light.top, '#1c5d74', 0.5); k.g.fillRect(0, 790, 1920, 300); }
  },
  room: {
    back(k) {
      const wall = k.tone(0, 0.18);
      k.g.fillStyle = wall; k.g.fillRect(0, 60, 1920, 1020);
      for (let x = 40; x < 1920; x += 96) for (let y = 130 + (x / 96 % 2) * 40; y < 720; y += 84) at(x, y, 0.5, () => { disc(mix(wall, k.trim, 0.38), 0, 0, 13, 0); poly(mix(wall, k.trim, 0.28), [[0, -44], [16, -18], [0, 6], [-16, -18]], 0); });
      poly(mix(wall, '#1a0d10', 0.3), [[0, 760], [1920, 760], [1920, 1080], [0, 1080]], 8);
      for (let x = 30; x < 1920; x += 190) poly(mix(wall, '#1a0d10', 0.16), [[x, 800], [x + 150, 800], [x + 150, 970], [x, 970]], 4);
      for (const x of k.world === 'future' ? [470, 960, 1450] : [560, 1240]) k.window(x, 430, k.world === 'future' ? 150 : 128, 210);
      line(mix(wall, '#1a0d10', 0.45), 16, [[0, 752], [1920, 752]], { depth: 6 });
    },
    mid(k) {
      const wood = k.tone(0, -0.42);
      poly(wood, [[120, 330], [400, 330], [400, GROUND + 60], [120, GROUND + 60]], 12);
      for (let j = 0; j < 5; j++) { poly(mix(wood, '#000000', 0.4), [[142, 356 + j * 128], [378, 356 + j * 128], [378, 460 + j * 128], [142, 460 + j * 128]], 0); for (let i = 0, x = 150; x < 350; i++) { const w = 14 + k.r() * 20; const h = 52 + k.r() * 44; poly(k.pick(), [[x, 460 + j * 128 - h], [x + w, 460 + j * 128 - h], [x + w, 460 + j * 128], [x, 460 + j * 128]], 2); x += w + 3; } }
      line(wood, 14, [[1640, GROUND + 60], [1640, 560]], { depth: 6 });
      k.lit(() => poly('#ffdc8c', [[1590, 470], [1690, 470], [1740, 590], [1540, 590]], 4));
      poly(wood, [[1490, 900], [1810, 900], [1810, 930], [1786, 930], [1786, 1080], [1760, 1080], [1760, 930], [1540, 930], [1540, 1080], [1514, 1080], [1514, 930], [1490, 930]], 8);
      disc(k.trim, 1560, 878, 22, 4); poly(k.leaf, [[1560, 860], [1520, 770], [1556, 830], [1566, 750], [1572, 830], [1612, 776]], 4);
    },
    front: k => k.drapes(k.tone(0, -0.3)),
  },
  street: {
    back(k) { for (let x = -60; x < 1920;) { const w = 120 + k.r() * 130; k.house(x, w, 330 + k.r() * 230, k.tone(0, 0.42), 0.3); x += w - 6; } },
    mid(k) { for (const [x, w, h] of [[-30, 300, 640], [260, 250, 500], [1390, 260, 540], [1640, 320, 680]]) k.house(x, w, h + k.r() * 60, k.shade(k.r() < 0.5 ? k.wall : mix(k.wall, k.trim, 0.45), 0.04), 0.55); },
    front(k) {
      const dark = k.tone(0, -0.5);
      k.house(-90, 270, 900, dark, 0.5); k.house(1740, 270, 860, dark, 0.5);
      for (const [x, d] of [[180, 1], [1740, -1]]) { for (let i = 0; i < 5; i++) poly(i % 2 ? '#f6ead0' : k.pick(), [[x, 600], [x + d * (26 + i * 26), 690], [x + d * i * 26, 690]], 3); }
      line('#20141a', 15, [[330, GROUND + 60], [330, 430], [300, 392]], { depth: 6 }); k.lit(() => disc('#ffe3a0', 330, 400, 34, 4));
    },
  },
  water: {
    back(k) {
      ridge(k.shade(k.leaf, 0.5), 800, 210, k.seed + 3, 10); ridge(k.shade(k.leaf, 0.32), 880, 130, k.seed + 4, 10);
      const x = 520 + k.r() * 880;
      at(x, 850, 0.8 + k.r() * 0.4, () => { line('#3a2320', 9, [[0, 0], [0, -300]]); blob('#fbf0d8', [[10, -290], [130, -120], [10, -40]], 6); blob(k.wall, [[-10, -260], [-110, -90], [-10, -40]], 6); poly('#4a2a26', [[-150, -24], [160, -24], [110, 50], [-110, 50]], 8); });
    },
    mid() {},
    front(k) {
      const wood = k.tone(0, -0.5);
      for (const [x, h] of [[60, 640], [190, 420], [1750, 460], [1870, 700]]) { poly(wood, [[x - 32, GROUND + 70], [x - 28, GROUND - h], [x + 28, GROUND - h], [x + 32, GROUND + 70]], 10); line('#d9b98a', 9, [[x - 32, GROUND - h + 70], [x + 32, GROUND - h + 84]]); line('#d9b98a', 9, [[x - 32, GROUND - h + 92], [x + 32, GROUND - h + 106]]); }
      line('#cbaa78', 10, [[60, 470], [125, 640], [190, 700]], { depth: 4 }); line('#cbaa78', 10, [[1750, 660], [1810, 660], [1870, 420]], { depth: 4 });
      line('#cbaa78', 6, [[60, 420], [300, -20]]); line('#cbaa78', 6, [[1870, 360], [1660, -20]]);
      blob(k.wall, [[1690, 960], [1720, 850], [1790, 850], [1820, 960], [1810, 1060], [1700, 1060]], 8);
    },
  },
  forest: {
    back(k) { for (let i = 0; i < 17; i++) k.tree(i * 124 + k.r() * 60 - 40, 660 + k.r() * 200, k.shade(k.leaf, 0.3 + k.r() * 0.18), 0.7); },
    mid(k) { for (const x of [60, 250, 420, 1470, 1660, 1860]) k.tree(x + k.r() * 40, 800 + k.r() * 180, k.shade(k.leaf, k.r() * 0.16 - 0.04), 1); grass(k.seed, GROUND, k.shade(k.leaf, -0.2), 60); },
    front(k) {
      const dark = k.tone(2, -0.58);
      for (const [x, d] of [[40, 1], [1880, -1]]) { blob(dark, [[x - 90, 1100], [x - 60, 700], [x - 74, 300], [x - 60, -60], [x + 70, -60], [x + 56, 340], [x + 80, 760], [x + 130, 1100]], 14); line(dark, 38, [[x, 420], [x + d * 150, 300], [x + d * 230, 170]], { depth: 6 }); }
      for (let i = 0; i < 60; i++) { const u = i / 59; const y = 20 + Math.abs(u - 0.5) ** 2 * 900 * k.r() + k.r() * 70; at(u * 1920, y, 1, () => blob(k.shade(k.leaf, -0.2 - k.r() * 0.3), [[-60, 0], [0, -34], [66, 4], [4, 36]], 5), k.r() * TAU); }
    },
  },
  heights: {
    back(k) { ridge(k.shade(k.wall, 0.55), 620, 330, k.seed + 1, 12, 7); ridge(k.shade(k.wall, 0.36), 800, 300, k.seed + 2, 12, 8); },
    mid(k) { const c = k.shade(k.wall, 0.02); for (const [x, d, h] of [[0, 1, 620], [1920, -1, 520]]) { poly(c, [[x, GROUND - h], [x + d * 130, GROUND - h + 40], [x + d * 210, GROUND - h * 0.62], [x + d * 370, GROUND - h * 0.5], [x + d * 450, GROUND - 90], [x + d * 560, GROUND + 60], [x, GROUND + 60]], 14); poly(mix(c, '#ffffff', 0.22), [[x + d * 130, GROUND - h + 40], [x + d * 210, GROUND - h * 0.62], [x + d * 160, GROUND - h * 0.3], [x + d * 90, GROUND - h * 0.6]], 0); } grass(k.seed, GROUND, k.shade(k.leaf, -0.1), 46); },
    front(k) { const c = k.tone(0, -0.55); poly(c, [[0, 420], [90, 470], [130, 700], [250, 780], [300, 1080], [0, 1080]], 14); poly(c, [[1920, 300], [1800, 380], [1770, 640], [1660, 800], [1630, 1080], [1920, 1080]], 14); line('#e8dcc0', 7, [[1800, 380], [1790, 120]]); poly(k.trim, [[1790, 120], [1650, 160], [1792, 210]], 5); },
  },
  hall: {
    back(k) {
      const wall = k.tone(0, 0.3);
      k.g.fillStyle = wall; k.g.fillRect(0, 40, 1920, 1040);
      for (let i = 0; i < 5; i++) k.window(240 + i * 360, 470, 104, 330, true);
      for (let i = 0; i < 4; i++) { const x = 420 + i * 360; poly(k.trim, [[x - 36, 220], [x + 36, 220], [x + 36, 640], [x, 590], [x - 36, 640]], 8); disc(k.wall, x, 380, 20, 0); }
      for (let j = 0; j < 4; j++) poly(mix(wall, '#1a0d10', 0.1 + j * 0.06), [[340 - j * 60, 860 + j * 42], [1580 + j * 60, 860 + j * 42], [1580 + j * 60, 1080], [340 - j * 60, 1080]], 7);
    },
    mid: k => [170, 430, 1490, 1750].forEach(x => k.column(x, 54, k.tone(1, -0.1))),
    front(k) { k.column(30, 96, k.tone(1, -0.45)); k.column(1890, 96, k.tone(1, -0.45)); k.g.save(); trace([[-20, -20], [1940, -20], [1940, 330], [1700, 150], [960, 96], [220, 150], [-20, 330]], false); paint(k.tone(0, -0.45), 12); k.g.restore(); },
  },
  under: {
    back(k) {
      const c = k.tone(0, -0.18); k.g.fillStyle = c; k.g.fillRect(0, 0, 1920, 1080);
      for (let i = 0; i < 34; i++) disc(mix(c, k.r() < 0.5 ? '#1a0d10' : k.trim, 0.16), k.r() * 1920, k.r() * 1000, 40 + k.r() * 110, 5, 30 + k.r() * 60);
      k.cut(() => blob('#000', [[760, 1080], [740, 760], [860, 610], [1010, 590], [1140, 720], [1170, 1080]], 0));
      for (const x of [560, 1390]) { line('#2a1812', 11, [[x, 700], [x, 800]], { depth: 4 }); k.lit(() => blob('#ffc65c', [[x - 20, 700], [x + 2, 610], [x + 22, 700], [x, 722]], 0)); }
    },
    mid(k) { const c = k.tone(0, -0.4); for (let i = 0; i < 16; i++) { const x = i * 128 + k.r() * 50; const h = 120 + k.r() * 210 + Math.abs(i - 7.5) * 26; poly(c, [[x - 62, -20], [x + 66, -20], [x + k.r() * 16, h]], 9); } for (const x of [180, 420, 1500, 1740]) poly(c, [[x - 110, 1080], [x, 700 + k.r() * 140], [x + 120, 1080]], 10); },
    front(k) { const c = k.tone(0, -0.62); blob(c, [[-60, -40], [260, -40], [150, 200], [180, 560], [110, 800], [240, 1120], [-60, 1120]], 14); blob(c, [[1980, -40], [1650, -40], [1770, 240], [1740, 620], [1830, 840], [1680, 1120], [1980, 1120]], 14); },
  },
  open: {
    back(k) { ridge(k.shade(k.leaf, 0.5), 790, 90, k.seed + 1, 10); ridge(k.shade(mix(k.leaf, k.trim, 0.5), 0.25), 880, 60, k.seed + 2, 10); const x = 500 + k.r() * 900; at(x, 850, 0.9, () => { poly(k.shade(k.wall, 0.2), [[-90, 0], [-90, -110], [0, -190], [90, -110], [90, 0]], 8); poly(k.shade(k.wall, -0.3), [[-26, 0], [-26, -80], [26, -80], [26, 0]], 0); }); },
    mid(k) { const c = k.tone(0, -0.35); for (const s of [0, 1]) { const x = s ? 1330 : -40; for (let i = 0; i < 6; i++) poly(c, [[x + i * 116, 800], [x + 14 + i * 116, 780], [x + 28 + i * 116, 800], [x + 28 + i * 116, 1060], [x + i * 116, 1060]], 6); for (const y of [850, 930]) line(c, 18, [[x - 20, y], [x + 640, y + 8]], { depth: 5 }); } k.tree(230, 720, k.shade(k.leaf, 0), 1.5); grass(k.seed, GROUND, k.shade(mix(k.leaf, k.trim, 0.4), -0.1), 90); },
    front(k) { const c = k.shade(mix(k.leaf, k.trim, 0.3), -0.5); for (let i = 0; i < 46; i++) { const s = i % 2; const x = s ? 1920 - k.r() ** 1.6 * 420 : k.r() ** 1.6 * 420; const h = 180 + k.r() * 420; const b = (s ? -1 : 1) * k.r() * 90; blob(c, [[x - 13, 1090], [x + b * 0.4 - 9, 1090 - h * 0.6], [x + b, 1090 - h], [x + b * 0.4 + 9, 1090 - h * 0.6], [x + 13, 1090]], 5); if (i % 4 === 0) disc(k.pick(), x + b, 1090 - h, 19, 4); } },
  },
};

function painter(g, lamp, scene, world, set) {
  const light = LIGHT[scene.phase] ?? LIGHT.rising;
  const r = dice(scene.place + scene.phase);
  const [wall, trim, leaf] = PAINT[world] ?? PAINT.present;
  const shade = (c, u) => { const far = u > 0 ? mix(light.low, light.top, 0.35) : '#170b14'; return mix(light.night ? mix(c, '#2a3170', 0.35) : c, far, Math.abs(u)); };
  const k = { g, light, r, world, set, wall, trim, leaf, shade, seed: Math.floor(r() * 1e4), pines: weatherOf(scene) === 'snow' || dice(scene.place)() < 0.3 };
  k.tone = (i, u) => shade([wall, trim, leaf][i], u);
  k.pick = () => COSTUMES[Math.floor(r() * COSTUMES.length)];
  // Draws once on the flat, and again on the sheet that says what glows.
  k.lit = draw => { draw(); use(lamp); draw(); use(g); };
  k.cut = draw => { g.save(); g.globalCompositeOperation = 'destination-out'; draw(); g.restore(); };
  k.window = (x, y, w, h, arch = world !== 'present') => {
    const shape = grow => { g.beginPath(); if (world === 'future') g.ellipse(x, y, w + grow, w + grow, 0, 0, TAU); else if (arch) { g.moveTo(x - w - grow, y + h + grow); g.lineTo(x - w - grow, y - h * 0.4); g.quadraticCurveTo(x - w - grow, y - h * 0.75, x, y - h - grow); g.quadraticCurveTo(x + w + grow, y - h * 0.75, x + w + grow, y - h * 0.4); g.lineTo(x + w + grow, y + h + grow); g.closePath(); } else g.rect(x - w - grow, y - h - grow, 2 * (w + grow), 2 * (h + grow)); };
    shape(20); paint(k.tone(1, -0.1), 8);
    k.cut(() => { shape(0); paint('#000', 0); });
    line(k.tone(1, -0.2), 9, [[x, y - (world === 'future' ? w : h * 0.98)], [x, y + (world === 'future' ? w : h)]], { depth: 3 });
    line(k.tone(1, -0.2), 9, [[x - w, y], [x + w, y]], { depth: 3 });
  };
  k.house = (x, w, h, colour, lights) => {
    const y = GROUND - h;
    const roof = mix(colour, '#1a0d18', 0.4);
    const m = x + w / 2;
    poly(colour, [[x, GROUND + 70], [x, y], [x + w, y], [x + w, GROUND + 70]], 10);
    if (world === 'present') { poly(roof, [[x - 8, y], [x + w + 8, y], [x + w + 8, y - 22], [x - 8, y - 22]], 6); line(roof, 5, [[m, y - 20], [m, y - 84], [m + 24, y - 84]], { smooth: false }); }
    else if (world === 'historical') poly(roof, [[x - 16, y + 4], [m, y - w * 0.52], [x + w + 16, y + 4]], 8);
    else if (world === 'fantasy') { blob(roof, [[x - 24, y + 10], [m - w * 0.16, y - w * 0.4], [m + 12, y - w * 1.05], [m + w * 0.16, y - w * 0.4], [x + w + 24, y + 10]], 8); disc(trim, m + 12, y - w * 1.05, 9, 2); }
    else if (world === 'mythic') for (let i = 0; i < 3; i++) poly(i % 2 ? colour : roof, [[x + i * w * 0.15, y - i * 34], [x + w - i * w * 0.15, y - i * 34], [x + w - i * w * 0.15, y - 34 - i * 34], [x + i * w * 0.15, y - 34 - i * 34]], 6);
    else { g.beginPath(); g.arc(m, y + 2, w / 2, Math.PI, 0); paint(roof, 8); line(roof, 5, [[m, y - w / 2], [m, y - w / 2 - 80]]); }
    const n = Math.max(2, Math.round(w / 74));
    for (let j = 0; y + 46 + j * 96 < GROUND - 130; j++) for (let i = 0; i < n; i++) {
      const [wx, wy, ww] = [x + (i + 0.5) * w / n - 15, y + 40 + j * 96, 30];
      const pane = colour => poly(colour, [[wx, wy], [wx + ww, wy], [wx + ww, wy + 46], [wx, wy + 46]], 0);
      if (r() < lights) k.lit(() => pane('#ffd27a')); else pane(roof);
    }
    poly(roof, [[m - 26, GROUND + 70], [m - 26, GROUND - 92], [m + 26, GROUND - 92], [m + 26, GROUND + 70]], 0);
  };
  k.tree = (x, h, colour, s) => {
    const y = GROUND + 60;
    line(mix(colour, '#2a1612', 0.55), 30 * s, [[x, y], [x + r() * 16 - 8, y - h * 0.55]], { depth: 6 });
    if (k.pines) for (let i = 0; i < 4; i++) { const w = (150 - i * 30) * s; const t = y - h * (0.34 + i * 0.17); poly(mix(colour, '#ffffff', i * 0.05), [[x - w, t], [x, t - h * 0.3], [x + w, t]], 7); }
    else for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; disc(mix(colour, '#ffffff', r() * 0.16), x + Math.cos(a) * 74 * s, y - h * 0.72 + Math.sin(a) * h * 0.16, (74 + r() * 30) * s, 7); }
  };
  k.column = (x, w, colour) => {
    poly(colour, [[x - w * 0.8, 1080], [x - w * 0.72, 150], [x + w * 0.72, 150], [x + w * 0.8, 1080]], 12);
    for (let i = -2; i <= 2; i++) line(mix(colour, '#1a0d18', 0.28), w * 0.1, [[x + i * w * 0.27, 200], [x + i * w * 0.29, 960]]);
    for (const y of [150, 970]) poly(mix(colour, '#ffffff', 0.15), [[x - w * 1.2, y - 40], [x + w * 1.2, y - 40], [x + w, y + 24], [x - w, y + 24]], 7);
  };
  k.drapes = colour => { for (const d of [0, 1]) { const X = u => (d ? 1920 - u : u); for (let i = 5; i >= 0; i--) blob(mix(colour, i % 2 ? '#12060a' : '#ffffff', 0.1), [[X(-30), -30], [X(120 + i * 74), -30], [X(70 + i * 58), 300], [X(20 + i * 24), 640], [X(40 + i * 30), 1100], [X(-30), 1100]], 8); line(trim, 16, [[X(-10), 650], [X(150), 630]], { depth: 5 }); } };
  return k;
}

const grain = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const d = g.createImageData(256, 256); const r = dice('grain');
  for (let i = 0; i < d.data.length; i += 4) { const v = 226 + r() * 29; d.data.set([v, v * 0.985, v * 0.95, 255], i); }
  g.putImageData(d, 0, 0);
  return c;
})();

const CUT = 0.55;
const POSES = {
  clash: i => ({ near: [1.5, 0.25], far: [0.5, 1.3], lean: 0.12, eyes: 'wide', mouth: 'open', face: i % 2 ? -1 : 1 }),
  near: () => ({ near: [1.25, 0.3], far: [0.9, 0.4], lean: 0.05, mouth: 'smile' }),
  find: () => ({ near: [2.3, 0.3], far: [0.2, 0.3], eyes: 'wide', mouth: 'open', nod: -0.12 }),
  grief: i => ({ near: [0.5, 1.5], far: [0.4, 1.3], nod: 0.32, lean: 0.1, eyes: 'closed', kneel: i === 0 }),
  walk: () => ({ walk: 0.14, near: [0.5, 0.5], far: [-0.4, 0.4], lean: 0.05 }),
  sly: i => ({ near: [i ? 0.2 : 0.7, i ? 0.2 : 2], far: [0.1, 0.2], gaze: 1, mouth: 'smile', nod: 0.06 }),
  fall: i => ({ near: [2.5, 0.3], far: [2.1, 0.4], lean: i % 2 ? -0.25 : 0.25, eyes: 'wide', mouth: 'open' }),
  talk: i => ({ near: [i % 2 ? 0.3 : 1, 0.9], far: [0.1, 0.25], mouth: i % 2 ? 'flat' : 'open' }),
};
const POSE_OF = {
  conflict: 'clash', climax: 'clash', betrayal: 'clash', rupture: 'clash', crime: 'sly', love: 'near', alliance: 'near', repair: 'near', gift: 'near', bargain: 'talk', discovery: 'find', inquiry: 'find', uncanny: 'find', twist: 'find',
  secret: 'sly', deception: 'sly', loss: 'grief', sacrifice: 'grief', reflection: 'grief', journey: 'walk', arrival: 'walk', accident: 'fall', capture: 'fall',
};

function theatre() {
  const canvas = document.querySelector('#art');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#080406');
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 120);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.6, 0.95);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const small = narrow();
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; };
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); parent.add(m); return m; };

  // ---- the house ----
  const [W, H] = [16, 9]; // the opening of the stage
  const arch = sheet(2048, 1536);
  {
    const g = arch.g;
    use(g);
    g.setTransform(2048 / 24, 0, 0, 2048 / 24, 1024, 1536 - 2.2 * 2048 / 24); // one unit is one unit of the stage, with y down
    const u = (p, fn) => at(p[0], p[1], 0.01, fn);
    poly('#5c1420', [[-12, 2.2], [-12, -16], [12, -16], [12, 2.2]], 0);
    for (let x = -11.6; x < 12; x += 0.8) for (let y = -15; y < 2; y += 0.8) u([x + (Math.round(y / 0.8) % 2) * 0.4, y], () => { poly('#6e1c28', [[0, -30], [16, 0], [0, 30], [-16, 0]], 0); disc('#93313a', 0, 0, 4, 0); });
    // The wallpaper fades into the dark of the house.
    for (const [x0, y0, x1, y1] of [[-12, 0, -9.6, 0], [12, 0, 9.6, 0], [0, -16, 0, -11.2], [0, 2.2, 0, 0.9]]) { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, '#0b0306'); f.addColorStop(1, '#0b030600'); g.fillStyle = f; g.fillRect(-12, -16, 24, 18.2); }
    const frame = (e, c) => { trace([[-8 - e, 0.7], [-8 - e, -7.6], [-7 - e * 0.8, -8.7 - e * 0.6], [-4.4, -9.1 - e], [0, -9.5 - e], [4.4, -9.1 - e], [7 + e * 0.8, -8.7 - e * 0.6], [8 + e, -7.6], [8 + e, 0.7]], false); g.fillStyle = c; g.fill(); };
    frame(1.35, '#5f3a12'); frame(1.25, '#d9a23c'); frame(1.02, '#8a5a1c'); frame(0.94, '#f0c664'); frame(0.36, '#8a5a1c'); frame(0.28, '#e2ad48'); frame(0.08, '#4a2a0c');
    // Leaves along the frame, a mask at the top
    for (const d of [-1, 1]) for (let i = 0; i < 13; i++) { const y = 0.1 - i * 0.62; u([d * 8.64, y], () => { for (const e of [-1, 1]) blob('#a8701f', [[0, 20], [e * 26, 2], [e * 20, -26], [0, -8]], 0); disc('#fff0b8', 0, -10, 6, 0); }); }
    for (let i = 0; i < 25; i++) { const x = (i - 12) * 0.56; const y = -9.5 - 0.62 + Math.abs(x) * 0.09; if (Math.abs(x) > 1.3) u([x, y], () => { for (const e of [-1, 1]) blob('#a8701f', [[-20, 0], [-2, e * 24], [24, e * 16], [8, 0]], 0); disc('#fff0b8', 8, 0, 6, 0); }); }
    for (const d of [-1, 1]) u([d * 0.82, -10.1], () => { blob('#f6d688', [[-66, -70], [66, -70], [58, 24], [0, 84], [-58, 24]], 0); for (const e of [-1, 1]) blob('#3a1a0c', [[e * 14, -26], [e * 44, -30 - d * 6], [e * 40, -10], [e * 16, -8]], 0); blob('#3a1a0c', d < 0 ? [[-34, 14], [0, 26], [34, 14], [0, 58]] : [[-32, 50], [0, 28], [32, 50], [0, 36]], 0); });
    // Boxes at the sides
    for (const d of [-1, 1]) for (const y of [-2.4, -6.4]) u([d * 10.8, y], () => { g.beginPath(); g.ellipse(0, -30, 72, 118, 0, 0, TAU); paint('#16060a', 0); blob('#d9a23c', [[-92, 60], [92, 60], [70, 118], [-70, 118]], 0); for (let i = -3; i < 4; i++) disc('#7c1b28', i * 24, 86, 9, 0); });
    g.globalCompositeOperation = 'destination-out'; frame(0, '#000');
    g.resetTransform(); const p = g.createPattern(grain, 'repeat'); g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.18; g.fillStyle = p; g.fillRect(0, 0, 2048, 1536); g.restore();
    use(null);
  }
  const house = add(new THREE.PlaneGeometry(24, 18), new THREE.MeshStandardMaterial({ map: arch.t, alphaTest: 0.5, roughness: 0.6, metalness: 0.15 }), 0, 9 - 2.2, 0.3);
  house.receiveShadow = true;
  // The house goes on into the dark on both sides.
  const dark = new THREE.MeshStandardMaterial({ color: '#0b0306', roughness: 1 });
  for (const d of [-1, 1]) add(new THREE.PlaneGeometry(40, 40), dark, d * 32, 8, 0.29);
  add(new THREE.PlaneGeometry(100, 20), dark, 0, 25.7, 0.29); add(new THREE.PlaneGeometry(100, 20), dark, 0, -12.1, 0.29);

  const boards = sheet(1024, 512);
  { const g = boards.g; const r = dice('boards'); for (let i = 0; i < 24; i++) { g.fillStyle = mix('#8a5a34', '#5f3a20', r()); g.fillRect(i * 1024 / 24, 0, 1024 / 24 - 2, 512); g.fillStyle = '#2a160c'; g.fillRect((i + 1) * 1024 / 24 - 2, 0, 2, 512); for (let j = 0; j < 7; j++) { g.fillStyle = `rgba(40,20,10,${0.1 + r() * 0.14})`; g.fillRect(i * 1024 / 24 + r() * 36, 0, 1.5, 512); } } }
  const floor = add(new THREE.PlaneGeometry(30, 14), new THREE.MeshStandardMaterial({ map: boards.t, roughness: 0.55 }), 0, 0, -6.72);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const apron = add(new THREE.PlaneGeometry(17.6, 1.3), floor.material, 0, 0, 0.9);
  apron.rotation.x = -Math.PI / 2; apron.receiveShadow = true;
  const lip = add(new THREE.BoxGeometry(18, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: '#c08a30', roughness: 0.5, metalness: 0.3 }), 0, -0.36, 1.25);
  lip.receiveShadow = true;

  // Footlights: shells with a flame behind each
  const shell = new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI, 0, Math.PI / 2);
  const brass = new THREE.MeshStandardMaterial({ color: '#d9a23c', roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide });
  const flames = [];
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 1.42;
    add(shell, brass, x, 0, 1.15);
    flames.push(add(new THREE.SphereGeometry(0.085, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd98a' }), x, 0.16, 0.95));
  }
  const pools = [-5, 0, 5].map(x => { const l = new THREE.PointLight('#ffb35c', 20, 14, 1.6); l.position.set(x, 0.5, 0.75); scene.add(l); return l; });

  const lamp = (x, y, z, angle, size) => { const l = new THREE.SpotLight('#ffffff', 1, 0, angle, 0.5, 0); l.position.set(x, y, z); l.target.position.set(0, 3.2, -5); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = 4; l.shadow.camera.far = 45; l.shadow.bias = -0.0006; l.shadow.radius = 5; scene.add(l, l.target); return l; };
  const key = lamp(-9, 13, 13, 0.62, small ? 1024 : 2048);
  const foot = lamp(2.5, 1.1, 10, 0.72, small ? 1024 : 2048);
  const sky = new THREE.HemisphereLight('#fff', '#5a3020', 0.5);
  scene.add(sky);

  // ---- the curtain ----
  const velvet = new THREE.MeshStandardMaterial({ color: '#9a1424', roughness: 0.72, side: THREE.DoubleSide });
  const curtains = [-1, 1].map(d => {
    const m = add(new THREE.PlaneGeometry(8.6, 10.6, 180, 24), velvet, 0, 4.9, -0.55);
    m.userData = { d, rest: m.geometry.attributes.position.array.slice() };
    m.castShadow = m.receiveShadow = true;
    return m;
  });
  const fringe = curtains.map(() => add(new THREE.PlaneGeometry(1, 0.35), new THREE.MeshStandardMaterial({ color: '#e8b64c', roughness: 0.5 }), 0, 0.2, -0.3));
  const valance = add(new THREE.PlaneGeometry(17.4, 2.2, 240, 4), velvet, 0, 9, -0.15);
  { const p = valance.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y] = [p.getX(i), p.getY(i)]; const s = Math.abs(Math.sin(x * Math.PI / 2.9)); p.setZ(i, Math.sin(x * 9) * 0.1); if (y < 0) p.setY(i, y * (0.35 + s * 0.85)); } valance.geometry.computeVertexNormals(); }
  let shut = 1;
  let hung = -1;
  function hang(time) {
    const o = 1 - shut;
    if (Math.abs(o - hung) < 1e-4 && o > 0.999) return;
    hung = o;
    curtains.forEach((m, k) => {
      const { d, rest } = m.userData;
      const p = m.geometry.attributes.position;
      const w = lerp(1, 0.17, o);
      for (let i = 0; i < p.count; i++) {
        const [x, y] = [rest[i * 3], rest[i * 3 + 1]];
        const u = (x * -d + 4.3) / 8.6; // 0 at the outer edge, 1 where the halves meet
        const low = (5.3 - y) / 10.6;
        const tuck = o * Math.sin(low * Math.PI) * 0.1;
        p.setXYZ(i, d * (8.45 - u * 8.6 * (w + tuck * 0.5) - Math.sin(low * 5 + time * 0.8) * 0.02 * o), y, Math.sin(u * 60 + Math.sin(low * 3) * 0.3) * lerp(0.13, 0.27, o) + Math.sin(u * 23 + time * 0.7) * 0.05 * low);
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
      fringe[k].scale.x = 8.6 * w; fringe[k].position.x = d * (8.45 - 4.3 * w);
    });
  }

  // ---- the sets ----
  // Two sets of flats take turns: one goes off while the other comes on.
  const DEPTH = { backdrop: -9, back: -7, mid: -4.8, front: -1.6 };
  const size = small ? [960, 540] : [1920, 1080];
  const half = (w, h, side) => { const g = new THREE.PlaneGeometry(w / 2, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (side > 0 ? 0.5 : 0)); return g; };
  const makeSet = () => {
    const group = new THREE.Group();
    scene.add(group);
    const layers = Object.entries(DEPTH).map(([name, z]) => {
      const f = (24 - z) / 24;
      const [w, h] = [18.4 * f, 10.35 * f];
      const face = sheet(...size);
      const lit = name === 'backdrop' ? null : sheet(size[0] / 2, size[1] / 2);
      const material = new THREE.MeshStandardMaterial({ map: face.t, alphaTest: name === 'backdrop' ? 0 : CUT, roughness: 0.95, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: lit?.t ?? face.t, emissiveIntensity: lit ? 1.5 : 0.2 });
      const parts = [-1, 1].map(side => { const m = add(half(w, h, side), material, side * w / 4, h / 2 - 0.55 * f, z, group); m.castShadow = Boolean(lit); m.receiveShadow = true; m.userData = { side, x: m.position.x, y: m.position.y }; return m; });
      return { name, face, lit, parts, w };
    });
    const waves = [-3.9, -5.2, -6.2].map((z, i) => { const s = sheet(1024, 128); const m = add(new THREE.PlaneGeometry(26, 2.4), new THREE.MeshStandardMaterial({ map: s.t, alphaTest: 0.5, roughness: 0.8 }), 0, 0.15 + i * 0.42, z, group); m.castShadow = m.receiveShadow = true; m.userData = { i, y: m.position.y }; return { s, m }; });
    return { group, layers, waves, on: 0, name: '' };
  };
  const sets = [makeSet(), makeSet()];
  let front = 0;

  function dress(target, s, world) {
    const set = setOf(s.place);
    target.name = s.place + s.phase;
    for (const { name, face, lit } of target.layers) {
      const scale = size[0] / 1920;
      face.g.setTransform(1, 0, 0, 1, 0, 0); face.g.clearRect(0, 0, ...size); face.g.setTransform(scale, 0, 0, scale, 0, 0);
      if (lit) { lit.g.setTransform(1, 0, 0, 1, 0, 0); lit.g.fillStyle = '#000'; lit.g.fillRect(0, 0, ...size); lit.g.setTransform(scale / 2, 0, 0, scale / 2, 0, 0); }
      use(face.g);
      const k = painter(face.g, lit?.g, s, world, set);
      if (name === 'backdrop') PIECES.backdrop(k); else PIECES[set][name](k);
      const g = face.g;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.16; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, ...size); g.restore();
      face.t.needsUpdate = true;
      if (lit) lit.t.needsUpdate = true;
    }
    const light = LIGHT[s.phase];
    target.waves.forEach(({ s: w, m }, i) => {
      m.visible = set === 'water';
      if (!m.visible) return;
      w.g.clearRect(0, 0, 1024, 128); use(w.g);
      const c = mix(mix('#1f7f96', light.top, 0.35), light.low, i * 0.16);
      const pts = []; for (let x = -32; x <= 1056; x += 32) pts.push([x, 40 + (x / 32 % 2 ? 0 : 30)]);
      blob(c, [...pts, [1056, 140], [-32, 140]], 0);
      line(mix(c, '#ffffff', 0.65), 5, pts); line(mix(c, '#ffffff', 0.25), 4, pts.map(([x, y]) => [x + 10, y + 26]));
      w.t.needsUpdate = true;
    });
    use(null);
  }

  // ---- the puppets ----
  const rod = new THREE.CylinderGeometry(0.022, 0.022, 9, 6);
  const cast = Array.from({ length: 9 }, () => {
    const s = sheet(512, 640);
    const group = new THREE.Group();
    const m = add(new THREE.PlaneGeometry(3.52, 4.4), new THREE.MeshStandardMaterial({ map: s.t, alphaTest: CUT, roughness: 0.9, side: THREE.DoubleSide }), 0, 2.1, 0, group);
    m.castShadow = m.receiveShadow = true;
    const r = add(rod, brass, 0, 7.55, -0.03, group); r.castShadow = true;
    group.visible = false;
    scene.add(group);
    return { s, group, rod: r, x: 20, tx: 20, z: -3, turn: 1, look: null, pose: null };
  });
  const spare = sheet(512, 640);
  function drawPuppet(p) {
    const { g, t } = p.s;
    spare.g.clearRect(0, 0, 512, 640); use(spare.g);
    person(p.look, 256, 618, 1.62 * p.look.tall, p.pose);
    g.clearRect(0, 0, 512, 640);
    // A border of bare paper around the figure, as if cut out with scissors
    for (let i = 0; i < 16; i++) g.drawImage(spare.c, Math.cos(i / 16 * TAU) * 6, Math.sin(i / 16 * TAU) * 6);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#f8ecd2'; g.fillRect(0, 0, 512, 640);
    g.globalCompositeOperation = 'source-over'; g.drawImage(spare.c, 0, 0);
    use(null);
    t.needsUpdate = true;
  }

  // ---- weather ----
  const COUNT = small ? 140 : 320;
  const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, side: THREE.DoubleSide }), COUNT);
  bits.frustumCulled = false;
  scene.add(bits);
  const seeds = Array.from({ length: COUNT }, (_, i) => { const r = dice('bit' + i); return [r() * 22 - 11, r() * 10, -1.2 - r() * 5.5, 0.6 + r() * 0.8, r() * TAU]; });
  const dummy = new THREE.Object3D();
  const gauze = add(new THREE.PlaneGeometry(26, 6), new THREE.MeshBasicMaterial({ color: '#dfe6ee', transparent: true, opacity: 0, depthWrite: false }), 0, 2, -4.1);
  { const f = sheet(8, 128); const h = f.g.createLinearGradient(0, 0, 0, 128); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(1, 'rgba(255,255,255,1)'); f.g.fillStyle = h; f.g.fillRect(0, 0, 8, 128); gauze.material.map = f.t; }
  let weather = '';

  // ---- playing it ----
  let plot;
  let scenes = [];
  let shown = -1;
  let clock = 0;
  let pending = null; // what to do once the curtain is down
  let light = { ...LIGHT.setup };
  const now = { key: 1, foot: 1, low: new THREE.Color('#ffd9a0'), tint: new THREE.Color('#fff0d2') };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; });

  function build(next, change) {
    plot = next;
    scenes = plot.scenes;
    if (change === 'new') { shown = -1; cast.forEach(p => { p.x = p.tx = 20; p.group.visible = false; }); }
    else if (shown > 0) { sets[front].name = ''; shown = -1; }
    const old = ['historical', 'fantasy', 'mythic'].includes(plot.world.kind);
    plot.cast.forEach((c, i) => {
      const r = dice(c.first + c.last + i);
      const colour = COSTUMES[i % COSTUMES.length];
      const grey = c.age > 58;
      cast[i].look = {
        skin: SKINS[Math.floor(r() * SKINS.length)], top: colour, low: mix(colour, '#201830', 0.5 + r() * 0.2), hair: grey ? '#d9d2c4' : HAIR[Math.floor(r() * HAIR.length)],
        bun: r() < 0.35, wrap: r() < 0.16, robe: r() < (old ? 0.6 : 0.25), slim: r() < 0.5, beard: c.age > 24 && r() < 0.18, belt: r() < 0.6 ? mix(colour, '#ffffff', 0.55) : null, cloak: r() < (old ? 0.4 : 0.12) ? mix(colour, '#1a1020', 0.3) : null,
        apron: r() < 0.14 ? '#f3ead6' : null, tall: c.age < 14 ? 0.72 : 0.92 + r() * 0.12,
      };
      cast[i].pose = null;
    });
  }

  // Sends on the people a scene needs, and takes the rest off by the nearer side.
  function enter(n) {
    const s = scenes[n - 1];
    const ending = n > scenes.length;
    const on = s ? s.present : ending ? plot.cast.map(c => c.id).filter(id => !scenes.at(-1).status.some(f => /^(dead|gone)/.test(f) && f.includes(`(${id})`))) : [];
    const pose = s ? POSES[POSE_OF[s.events[0].family] ?? 'talk'] : () => ({ near: [2.4, 0.2], far: [2.5, 0.2], mouth: 'smile' });
    const walking = s && POSE_OF[s.events[0].family] === 'walk';
    const close = s && ['clash', 'near'].includes(POSE_OF[s.events[0].family]);
    plot.cast.forEach((c, i) => {
      const p = cast[i];
      const k = on.indexOf(c.id);
      if (k < 0) { p.tx = p.x < 0 ? -15 : 15; return; }
      const count = on.length;
      const spread = Math.min(ending ? 1.75 : close && count === 2 ? 3 : 3.3, (ending ? 14 : 11) / count);
      const x = (k - (count - 1) / 2) * spread;
      if (!p.group.visible) p.x = x < 0 || (x === 0 && k % 2) ? -14 : 14;
      p.tx = x;
      p.z = ending ? 0.12 - (k % 2) * 0.12 : -2.5 - (k % 3) * 0.55 - (count > 5 ? k % 2 * 0.4 : 0);
      const face = walking ? 1 : x < -0.01 ? 1 : x > 0.01 ? -1 : 1;
      p.next = { ...pose(k), face };
      p.turn = 0;
      p.group.visible = true;
      p.rod.visible = !ending; // they step out in front of the curtain to bow
    });
  }

  function reveal(n) {
    const s = scenes[n - 1];
    if (s && sets[front].name !== s.place + s.phase) {
      front = 1 - front;
      dress(sets[front], s, plot.world.kind);
      sets[front].on = shut > 0.95 ? 1 : 0;
      if (shut > 0.95) sets[1 - front].on = 0;
      sets[front].fresh = true;
    }
    light = LIGHT[s?.phase] ?? { ...LIGHT.epilogue, foot: 1.2 };
    weather = s && !['room', 'hall', 'under'].includes(setOf(s.place)) ? weatherOf(s) : '';
    enter(n);
  }

  function change(n) {
    const [was, is] = [scenes[shown - 1], scenes[n - 1]];
    shown = n;
    clock = 0;
    const curtain = n === 0 || n > scenes.length || !was || was.phase !== is?.phase;
    if (curtain && shut < 0.98) { pending = () => reveal(n); }
    else { pending = null; reveal(n); }
  }

  let [width, height] = [1, 1];
  function resize(w, h, ratio) {
    [width, height] = [w, h];
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio); composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const view = { d: 30, x: 0, y: 4, ox: 0, oy: 0 };

  function frame(place, seconds, step) {
    if (!plot) return;
    const n = Math.round(place);
    if (n !== shown) change(n);
    clock += step;
    const ease = rate => (still ? 1 : 1 - Math.exp(-step * rate));

    const down = pending || n === 0 || n > scenes.length ? 1 : 0;
    shut = still ? down : clamp(shut + Math.sign(down - shut) * step / (down ? 0.8 : 1.5));
    if (Math.abs(shut - down) < step) shut = down;
    if (pending && shut > 0.99) { pending(); pending = null; clock = 0; }
    const real = shut;
    shut = smooth(shut);
    hang(seconds);
    shut = real;

    // Flats: the backdrop flies, the rest slide off to the sides.
    sets.forEach((set, i) => {
      if (set.fresh) { set.fresh = false; return; } // the frame that painted it was a long one
      set.on = still ? Number(i === front) : clamp(set.on + (i === front ? step / 1.5 : -step / 1.1));
      set.group.visible = set.on > 0 && (shut < 1 || n > 0);
      set.layers.forEach(({ name, parts }, j) => {
        const u = smooth(set.on, j * 0.1, 0.7 + j * 0.1);
        for (const m of parts) {
          const { side, x, y } = m.userData;
          m.position.y = name === 'backdrop' ? y + (1 - u) * 15 : y;
          m.position.x = name === 'backdrop' ? x : x + side * (1 - u) * 15;
          m.position.z = DEPTH[name] - (i === front ? 0 : 0.12);
          m.rotation.y = name === 'backdrop' ? 0 : side * -(1 - u) * 0.5;
        }
      });
      set.waves.forEach(({ m }, j) => { if (m.visible) { m.position.x = Math.sin(seconds * 0.9 + j * 2.1) * 0.7; m.position.y = m.userData.y + Math.sin(seconds * 1.4 + j * 1.7) * 0.12 - (1 - smooth(set.on)) * 4; } });
    });

    const s = scenes[n - 1];
    const speaker = s?.talk.length ? s.talk[Math.floor(clock / 2.2) % s.talk.length].speaker : null;
    plot.cast.forEach((c, i) => {
      const p = cast[i];
      if (!p.group.visible) return;
      if (p.next && (p.turn += still ? 1 : step * 2.4) >= 0.5) { p.pose = p.next; p.next = null; drawPuppet(p); }
      else if (!p.next) p.turn = Math.min(1, p.turn + step * 2.4);
      const away = p.tx - p.x;
      p.x = still ? p.tx : p.x + clamp(away * 2.6, -9, 9) * step;
      if (Math.abs(p.tx) > 14 && Math.abs(away) < 1) p.group.visible = false;
      const moving = clamp(Math.abs(away) * 0.6);
      const talking = speaker === c.id && clock > 1.8 ? 1 : 0;
      p.talk = lerp(p.talk ?? 0, talking, ease(7));
      const hop = Math.abs(Math.sin(seconds * 7 + i)) * (0.16 * moving + 0.1 * p.talk);
      p.group.position.set(p.x, hop, p.z);
      p.group.rotation.z = Math.sin(seconds * 7 + i) * (0.05 * moving + 0.035 * p.talk) + Math.sin(seconds * 0.8 + i * 2) * 0.012;
      const q = p.turn < 0.5 ? p.turn : p.turn - 1;
      p.group.rotation.y = q * Math.PI + Math.sin(seconds * 0.6 + i) * 0.05;
      if (n > scenes.length) p.group.rotation.x = Math.max(0, Math.sin(seconds * 0.9 - 0.6)) ** 6 * 0.5;
      else p.group.rotation.x = 0;
    });

    bits.visible = weather === 'snow' || weather === 'rain';
    if (bits.visible) {
      seeds.forEach(([x, y, z, v, a], i) => {
        const snow = weather === 'snow';
        const fall = (y - seconds * v * (snow ? 0.9 : 11) % 10 + 20) % 10;
        dummy.position.set(x + (snow ? Math.sin(seconds * v + a) * 0.5 : fall * 0.12), fall, z);
        if (snow) dummy.rotation.set(seconds * v + a, a + seconds, 0); else dummy.rotation.set(0, 0, -0.12);
        dummy.scale.set(snow ? 0.13 : 0.022, snow ? 0.13 : 0.75, 1);
        dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix);
      });
      bits.instanceMatrix.needsUpdate = true;
    }
    gauze.material.opacity = lerp(gauze.material.opacity, weather === 'fog' ? 0.5 : 0, ease(1.5));
    gauze.position.x = Math.sin(seconds * 0.2) * 2;

    // Lamps
    const flicker = 1 + Math.sin(seconds * 11) * Math.sin(seconds * 7.3) * 0.035;
    now.key = lerp(now.key, n === 0 ? 0.75 : light.key, ease(2)); now.foot = lerp(now.foot, n === 0 ? 0.8 : light.foot, ease(2));
    now.tint.lerp(dummyColour.set(light.tint), ease(2));
    key.intensity = now.key * 2.1; key.color.copy(now.tint);
    foot.intensity = now.foot * 1.05 * flicker; foot.color.set('#ffb668');
    sky.intensity = 0.35 + now.key * 0.35; sky.color.copy(now.tint);
    pools.forEach((l, i) => { l.intensity = 13 * flicker * (1 + Math.sin(seconds * 9 + i * 4) * 0.04); });
    flames.forEach((f, i) => f.scale.set(1, 1.3 + Math.sin(seconds * 13 + i * 3) * 0.25, 1));

    // The camera has a seat in the stalls, and leans with the pointer.
    const side = n > 0 && !stacked.matches;
    const tan = Math.tan(camera.fov * Math.PI / 360);
    let d;
    let [ox, oy] = [0, 0];
    if (stacked.matches) { d = (n === 0 ? 11 : 16.8) / (2 * tan * camera.aspect); d = Math.min(d, 60); oy = n === 0 ? 0 : 0.26; }
    else { const wide = side ? 0.655 : 1.02; d = Math.max(19 / (2 * tan * camera.aspect * wide), (n === 0 ? 10.4 : 10.9) / (2 * tan)); ox = side ? -(1 - wide) / 2 + 0.005 : 0; }
    if (s) d *= 1 - s.tension * 0.02;
    const slide = ease(1.8);
    if (view.d === 30 && shown === n && clock < 0.2) view.d = d * 1.12;
    view.d = lerp(view.d, d, slide); view.ox = lerp(view.ox, ox, slide); view.oy = lerp(view.oy, oy, slide);
    pointer.sx = lerp(pointer.sx, still ? 0 : pointer.x + Math.sin(seconds * 0.17) * 0.4, ease(2.5)); pointer.sy = lerp(pointer.sy, still ? 0 : pointer.y, ease(2.5));
    camera.position.set(pointer.sx * 1.7, 4.7 - pointer.sy * 0.8, view.d);
    camera.lookAt(pointer.sx * 0.25, 4.5, 0);
    camera.setViewOffset(width, height, view.ox * width, view.oy * height, width, height);
    composer.render(step);
  }
  const dummyColour = new THREE.Color();
  return { build, frame, resize, colours: COSTUMES };
}

await show({ id: 'theatre', mode: 'step', art: hasWebGL() ? theatre() : flat });
