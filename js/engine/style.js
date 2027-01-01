// Rolls a visual style for a film. It knows nothing about any plot, and it draws nothing: the result is data for a renderer.
import { makeRng } from './rng.js';

export const STYLE_FILES = ['style/influences', 'style/media', 'style/dice', 'style/shared', 'cinema/media', 'cinema/traditions', 'cinema/camera', 'cinema/look', 'cinema/sound'];

// Each die picks from a list, or a number when it has a range. Any die can be locked to "none", but only an optional one rolls it. "chance" is how often an optional die is used at all. "usual" is the entry a die shows until somebody locks or rerolls it.
// "from" names the bank in data/cinema/ whose entries join the ones in data/style/.
export const PARTS = [
  { id: 'influences', label: 'In the style of', dice: [
    { id: 'director', label: 'Film director' },
    { id: 'cartoon', label: 'Cartoon or animator' },
    { id: 'artist', label: 'Artist', chance: 0.7 },
    { id: 'movement', label: 'Art movement or design period', chance: 0.5 },
    { id: 'tradition', label: 'Film tradition', chance: 0.4, from: 'tradition' },
    { id: 'designer', label: 'Cinematographer or designer', chance: 0.3 },
    { id: 'game', label: 'Video game', chance: 0.25 },
  ] },
  { id: 'materials', label: 'Materials', dice: [
    { id: 'medium', label: 'Medium', from: 'medium' },
    { id: 'second', label: 'Second medium', chance: 0.5, when: f => f.medium },
    { id: 'mix', label: 'How the two media mix', when: f => f.second },
    { id: 'surface', label: 'Surface', from: 'surface' },
  ] },
  { id: 'drawing', label: 'Shapes and figures', dice: [
    { id: 'shape', label: 'Shape language' },
    { id: 'line', label: 'Line' },
    { id: 'shading', label: 'Shading' },
    { id: 'design', label: 'Figures', from: 'design' },
    { id: 'detail', label: 'Detail', min: 1, max: 10, ends: ['bare', 'every surface worked'] },
    { id: 'exaggeration', label: 'Exaggeration', min: 0, max: 10, ends: ['none', 'extreme'] },
  ] },
  { id: 'colour', label: 'Colour', dice: [
    { id: 'scheme', label: 'Colour scheme' },
    { id: 'strength', label: 'Colour strength' },
    { id: 'ground', label: 'Ground' },
    { id: 'hue', label: 'Main hue', min: 0, max: 359, unit: 'degrees', when: f => f.scheme?.id !== 'grey' },
    { id: 'plan', label: 'What colour does', from: 'colour' },
  ] },
  { id: 'light', label: 'Light and air', dice: [
    { id: 'lighting', label: 'Light', from: 'light' },
    { id: 'direction', label: 'Where light comes from' },
    { id: 'contrast', label: 'Light to shadow', min: 1.5, max: 16, step: 0.5, log: true, unit: 'to 1' },
    { id: 'atmosphere', label: 'Air and weather' },
  ] },
  { id: 'world', label: 'World', dice: [{ id: 'world', label: 'Places' }] },
  { id: 'camera', label: 'Camera', dice: [
    { id: 'ratio', label: 'Frame', from: 'shape', usual: 'standard' },
    { id: 'lens', label: 'Lens', from: 'lens' },
    { id: 'mm', label: 'Focal length', min: 8, max: 300, log: true, unit: 'mm' },
    { id: 'camera', label: 'Camera movement', from: 'camera' },
    { id: 'framing', label: 'Framing', from: 'framing' },
    { id: 'angle', label: 'Camera height' },
  ] },
  { id: 'movement', label: 'Movement', dice: [
    { id: 'rate', label: 'Frame rate' },
    { id: 'performance', label: 'How figures move', from: 'performance' },
    { id: 'wobble', label: 'Wobble', min: 0, max: 10, ends: ['steady', 'never still'] },
  ] },
  { id: 'cutting', label: 'Cutting', dice: [
    { id: 'editing', label: 'Editing', from: 'editing' },
    { id: 'asl', label: 'Average shot', min: 1.5, max: 40, step: 0.5, log: true, unit: 'seconds' },
    { id: 'transition', label: 'Between scenes', from: 'transition' },
  ] },
  { id: 'rules', label: 'Rules for the whole film', dice: [
    { id: 'rule', label: 'One rule' },
    { id: 'arc', label: 'How the style changes' },
  ] },
  { id: 'titles', label: 'Titles', dice: [{ id: 'titles', label: 'Titles', from: 'titles' }] },
  { id: 'sound', label: 'Sound', heard: true, dice: [
    { id: 'narration', label: 'Narration', from: 'narration' },
    { id: 'dialogue', label: 'Dialogue', from: 'dialogue' },
    { id: 'music', label: 'Music', from: 'music' },
    { id: 'manner', label: 'How music is used', when: f => f.music && f.music.id !== 'none' },
    { id: 'tempo', label: 'Tempo', min: 50, max: 180, unit: 'beats a minute', when: f => f.music && f.music.id !== 'none' },
    { id: 'sound', label: 'Sound effects', from: 'sound' },
  ] },
];
export const DICE = PARTS.flatMap(p => p.dice.map(d => ({ ...d, part: p.id, heard: Boolean(p.heard) })));
const DIE = Object.fromEntries(DICE.map(d => [d.id, d]));
const INFLUENCES = PARTS[0].dice.map(d => d.id);
const numeric = id => 'min' in DIE[id];
const ASPECTS = ['framing', 'colour', 'light', 'figures', 'movement', 'cutting', 'world', 'texture'];

// Joins the banks and works out which dice limit each other.
export function prepareStyle(raw) {
  const own = { ...raw['style/influences'], ...raw['style/media'], ...raw['style/dice'] };
  const cinema = Object.assign({}, ...STYLE_FILES.filter(f => f.startsWith('cinema/')).map(f => raw[f]));
  const bank = {};
  for (const d of DICE) {
    if (numeric(d.id) || d.id === 'second') continue;
    const shared = (d.from ? cinema[d.from] : []).map(e => ({ ...e, ...raw['style/shared'][d.id]?.[e.id] }));
    bank[d.id] = [...shared, ...(own[d.id] ?? [])];
  }
  bank.second = bank.medium;
  const links = new Map();
  for (const d of DICE) {
    if (d.id === 'second') continue;
    for (const e of bank[d.id] ?? []) for (const other of Object.keys(e.limits ?? {})) links.set([d.id, other].sort().join(), [d.id, other]);
  }
  return { bank, links: [...links.values()] };
}

// Domains: for each die, the entries or the [min, max] that are still possible.
const allowed = (limit, id) => !limit || (Array.isArray(limit) ? limit.includes(id) : !limit.not.includes(id));
const meet = ([a, b], [c, d]) => [Math.max(a, c), Math.min(b, d)];
const empty = domain => (typeof domain[0] === 'number' ? domain[0] > domain[1] : domain.length === 0);

function fits(a, e, b, domain) {
  const limit = e.limits?.[b];
  if (numeric(b)) return !limit || !empty(meet(limit, domain));
  return domain.some(x => allowed(limit, x.id) && allowed(x.limits?.[a], e.id));
}

// Drops what can no longer be chosen. Gives null if a die has nothing left.
function settle(links, domains) {
  const d = { ...domains };
  for (let changed = true; changed;) {
    changed = false;
    for (const pair of links) for (const [a, b] of [pair, [pair[1], pair[0]]]) {
      if (!d[a] || !d[b]) continue;
      const before = d[a];
      if (!numeric(a)) d[a] = before.filter(e => fits(a, e, b, d[b]));
      else if (d[b].length === 1 && d[b][0].limits?.[a]) d[a] = meet(before, d[b][0].limits[a]);
      if (empty(d[a])) return null;
      if (numeric(a) ? d[a].some((n, i) => n !== before[i]) : d[a].length !== before.length) changed = true;
    }
  }
  return d;
}

// Settled domains can still hide a dead end when three dice limit each other in a ring, so this looks for one whole answer.
function solvable(links, domains) {
  const d = settle(links, domains);
  if (!d) return null;
  const open = [...new Set(links.flat())].filter(id => !numeric(id) && d[id]?.length > 1).sort((a, b) => d[a].length - d[b].length)[0];
  return !open || d[open].some(e => solvable(links, { ...d, [open]: [e] })) ? d : null;
}

const everything = bank => Object.fromEntries(DICE.map(d => [d.id, numeric(d.id) ? [d.min, d.max] : bank[d.id]]));

// Narration, dialogue and music have an entry of their own for none, which says what to do without it.
export const hasOwnNone = (bank, id) => Boolean(bank[id]?.some(e => e.id === 'none'));

// Applies the locks, newest first. One that contradicts a newer lock, or doesn't exist, is left out.
function applyPicks({ bank, links }, picks) {
  let domains = everything(bank);
  const locked = {};
  // A die set to none limits nothing, so it goes before any settling.
  for (const [id, value] of Object.entries(picks)) if (value === 'none' && DIE[id] && !hasOwnNone(bank, id)) delete domains[id];
  for (const [id, value] of Object.entries(picks)) {
    const d = DIE[id];
    if (!d) continue;
    if (!domains[id]) { locked[id] = 'none'; continue; }
    let only;
    if (numeric(id)) {
      const n = Number(value);
      if (value === '' || !(n >= d.min && n <= d.max)) continue;
      only = [n, n];
    } else only = domains[id].filter(e => e.id === value);
    if (empty(only)) continue;
    const next = { ...domains, [id]: only };
    if (id === 'second' && next.medium) next.medium = next.medium.filter(e => e.id !== value);
    const settled = next.medium?.length === 0 ? null : solvable(links, next);
    if (settled) { domains = settled; locked[id] = numeric(id) ? Number(value) : value; }
  }
  return { domains, locked };
}

function rollNumber(d, [min, max], rng) {
  const u = rng.next();
  const n = d.log ? min * (max / min) ** u : min + (max - min) * u;
  const step = d.step ?? 1;
  return Math.min(max, Math.max(min, Math.round(n / step) * step));
}

/** Rolls every die that isn't locked. The same seed, picks and rolls always give the same style. */
export function rollStyle(prepared, { seed = '1', picks = {}, rolls = {} } = {}) {
  const { bank, links } = prepared;
  const { domains: start, locked } = applyPicks(prepared, picks);
  let domains = start;
  const film = {};
  const linked = new Set(links.flat());
  const names = new Set();
  const named = INFLUENCES.filter(i => i in locked && domains[i]).map(i => [i, domains[i][0].label]);
  for (const d of DICE) {
    const turn = rolls[d.id] ?? 0;
    const free = !(d.id in locked);
    if (d.when && !d.when(film)) continue;
    if (!domains[d.id]) continue;
    if (d.chance && free && !turn && !makeRng(`${seed}/use/${d.id}`).chance(d.chance)) continue;
    if (numeric(d.id)) { film[d.id] = free ? rollNumber(d, domains[d.id], makeRng(`${seed}/${d.id}/${turn}`)) : locked[d.id]; continue; }
    // Two lists can hold the same name, and two media that are the same aren't two.
    let options = domains[d.id];
    if (d.id === 'second') options = options.filter(e => e.id !== film.medium.id);
    if (INFLUENCES.includes(d.id)) options = options.filter(e => !names.has(e.label) && !named.some(([i, label]) => i !== d.id && label === e.label));
    const left = new Set(options.map(e => e.id));
    const order = makeRng(`${seed}/${d.id}`).sample(bank[d.id], bank[d.id].length).filter(e => left.has(e.id));
    if (d.usual) order.sort((a, b) => (b.id === d.usual) - (a.id === d.usual));
    // Each reroll moves on to the next entry of the same shuffle, so nothing repeats until everything has been seen.
    for (let i = 0; i < order.length; i++) {
      const e = order[(i + turn) % order.length];
      const next = linked.has(d.id) ? solvable(links, { ...domains, [d.id]: [e] }) : domains;
      if (!next) continue;
      domains = next;
      film[d.id] = e;
      names.add(e.label);
      break;
    }
  }
  const none = DICE.filter(d => d.id in locked && !start[d.id] && !(d.when && !d.when(film))).map(d => d.id);
  return { seed, picks: locked, rolls, none, choices: film, ...shareOut(film, seed), palette: makePalette(film) };
}

// Gives each influence its own side of the style to lead, as far as their strengths allow, and one of them everything that is left.
function shareOut(film, seed) {
  const present = INFLUENCES.filter(i => film[i]);
  const owner = {};
  const wants = Object.fromEntries(present.map(i => {
    const aspects = film[i].aspects ?? ASPECTS;
    return [i, makeRng(`${seed}/leads/${i}/${film[i].id}`).sample(aspects, aspects.length)];
  }));
  const place = (i, tried) => wants[i].some(a => {
    if (tried.has(a)) return false;
    tried.add(a);
    if (owner[a] && !place(owner[a], tried)) return false;
    owner[a] = i;
    return true;
  });
  for (const i of present) place(i, new Set());
  const leads = Object.fromEntries(present.map(i => [i, Object.keys(owner).find(a => owner[a] === i) ?? null]));
  return { leads, overall: present.length ? makeRng(`${seed}/overall`).pick(present) : null };
}

// Colour. OKLCH keeps steps of lightness even from one hue to the next.
function oklch(L, C, H) {
  const at = c => {
    const a = c * Math.cos(H * Math.PI / 180), b = c * Math.sin(H * Math.PI / 180);
    const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map(x => x ** 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  };
  let c = C;
  while (c > 0.001 && at(c).some(x => x < -0.0005 || x > 1.0005)) c *= 0.96;
  return `#${at(c).map(x => { const v = Math.min(1, Math.max(0, x)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); }).join('')}`;
}
const luminance = hex => [1, 3, 5].reduce((sum, i, k) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return sum + [0.2126, 0.7152, 0.0722][k] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const turnBy = (...steps) => h => steps.map(s => (h + s + 360) % 360);
const HUES = {
  grey: () => [0], greyaccent: turnBy(0, 0), onehue: turnBy(0), duo: turnBy(0, 150), analogous: turnBy(0, 32, -32), complement: turnBy(0, 180), split: turnBy(0, 150, 210),
  triad: turnBy(0, 120, 240), tetrad: turnBy(0, 180, 60, 240), warmcool: h => [30 + (h % 60), 215 + (h % 55)], earth: turnBy(0, 18, -12), rainbow: turnBy(0, 180, 60, 240, 120, 300),
};
// Chroma of the main colours, then of the accents.
const CHROMA = { faded: [0.022, 0.05], muted: [0.05, 0.08], pastelcolour: [0.065, 0.085], naturalcolour: [0.085, 0.12], richcolour: [0.12, 0.16], bright: [0.16, 0.2], neoncolour: [0.22, 0.3], unevencolour: [0.02, 0.24] };
// Lightness of the ground, middle, main, line and accents.
const LIGHTNESS = { darkground: [0.17, 0.36, 0.6, 0.93, 0.74], paleground: [0.95, 0.8, 0.52, 0.22, 0.56], midground: [0.68, 0.54, 0.38, 0.14, 0.94] };

// A palette needs all its colour choices. With one of them set to none there isn't one, and the renderer finds its own.
function makePalette({ scheme, strength, ground, hue }) {
  if (!scheme || !strength || !ground || (hue == null && scheme.id !== 'grey')) return [];
  const hues = HUES[scheme.id](hue ?? 0);
  const grey = scheme.id === 'grey' || scheme.id === 'greyaccent';
  const [c, loud] = CHROMA[strength.id];
  const main = grey ? 0 : c;
  const accent = scheme.id === 'grey' ? 0 : loud;
  let [g, middle, body, line, high] = LIGHTNESS[ground.id];
  // With a single hue, only lightness can set the accent apart.
  if (hues.length === 1) high = { darkground: 0.8, paleground: 0.37, midground: 0.95 }[ground.id];
  const soft = strength.id === 'pastelcolour' ? 0.12 : 0;
  const base = oklch(g, main * 0.45, hues[0]);
  const away = high > g ? 0.01 : -0.01;
  // Moves a colour away from the ground until it can be told apart.
  const clear = (L, C, H, least) => { let l = L; while (contrast(oklch(l, C, H), base) < least && l > 0.02 && l < 0.99) l += L > g ? 0.01 : -0.01; return oklch(l, C, H); };
  return [
    ['ground', base],
    ['middle', oklch(Math.min(0.9, middle + soft), main, hues[0])],
    ['main', oklch(Math.min(0.82, body + soft), main, hues[0])],
    ['line', clear(line, main * 0.4, hues[0], 4.5)],
    ['accent', clear(high, accent, hues[1] ?? hues[0], 1.8)],
    ...hues.slice(2).map((h, i) => [`accent ${i + 2}`, clear(high - away * 5 * (i % 2), accent, h, 1.8)]),
  ].map(([role, hex]) => ({ role, hex }));
}

const lower = s => s.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase());
const join = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
export const nameOf = (id, e) => (id === 'tradition' ? lower(e.label) : e.label);
export const madeOf = ({ medium, second }) => (medium ? `${medium.label}${second ? ` with ${lower(second.label)}` : ''}` : '');
export function summary({ choices }) {
  const made = madeOf(choices);
  const names = INFLUENCES.filter(i => choices[i]).map(i => nameOf(i, choices[i]));
  if (!names.length) return made ? `${made}.` : 'No medium and no influences.';
  return made ? `${made}, in the style of ${join(names)}.` : `In the style of ${join(names)}.`;
}

const KEEP = ['id', 'label', 'from', 'family', 'say', 'how', 'why', 'ratio', 'fps', 'arc', 'cannot', 'avoid', 'cliche'];
const WITHOUT = 'Everything listed under none was set to none on purpose. Leave it out of the film. Where a film can\'t do without it, use the plainest version, so that nobody notices it.';
const plain = e => Object.fromEntries(KEEP.filter(k => e[k] != null).map(k => [k, e[k]]));
const INSTRUCTIONS = [
  'This file describes how a film looks, moves and sounds. It has no story in it. Use it with any plot.',
  'Each name under inTheStyleOf leads one side of the style. Take the way they work there, and don\'t copy their characters, logos or particular shots.',
  'The name marked overall decides anything this file leaves open.',
  'Where a name and a numbered or listed choice disagree, follow the choice.',
  'Some choices pull against each other. Find a picture that keeps both, because that is where the film becomes its own.',
  'With photographed or modelled media, apply line, shading and shape to the sets, costumes, make-up and lighting.',
  'Use the palette\'s colours by role. Natural shades between them are fine.',
  'Keep one rule for the whole film, and change the style only as "How the style changes" says.',
];

/** The file to hand to a renderer. */
export function styleJson(film, link) {
  const { choices, leads, overall, none, palette } = film;
  const names = INFLUENCES.filter(i => choices[i]);
  const instructions = INSTRUCTIONS.filter((x, i) => (names.length || i < 1 || i > 3) && (palette.length || i !== 6) && (choices.medium || i !== 5));
  const part = p => Object.fromEntries(p.dice.filter(d => choices[d.id] != null).map(d => {
    const v = choices[d.id];
    return [d.id, numeric(d.id) ? { label: d.label, value: v, ...(d.unit ? { unit: d.unit } : { scale: `${d.min} (${d.ends[0]}) to ${d.max} (${d.ends[1]})` }) } : { choice: d.label, ...plain(v) }];
  }));
  return {
    format: 'film-style', version: 1, seed: film.seed, ...(link && { link }), summary: summary(film), instructions: none.length ? [...instructions, WITHOUT] : instructions,
    ...(none.length && { none: none.map(id => DIE[id].label) }),
    inTheStyleOf: names.map(i => ({ kind: DIE[i].label, name: choices[i].label, from: choices[i].from, leads: leads[i] ?? 'supporting', ...(i === overall && { overall: true }), style: choices[i].say })),
    ...(palette.length && { palette }),
    ...Object.fromEntries(PARTS.slice(1).map(p => [p.id, part(p)]).filter(([, v]) => Object.keys(v).length)),
  };
}

/** How many different results the lists allow. Numbers such as the hue and focal length aren't counted. */
export function countStyles({ bank, links }, { heard = false } = {}) {
  const dice = DICE.filter(d => !numeric(d.id) && d.id !== 'second' && d.id !== 'mix' && d.id !== 'manner' && (heard || !d.heard));
  const linked = new Set(links.flat());
  const among = links.filter(pair => pair.every(id => numeric(id) || dice.some(d => d.id === id)));
  const weight = (id, e) => (heard && id === 'music' && e.id !== 'none' ? bank.manner.length : 1);
  const size = (id, domain) => BigInt(domain.reduce((sum, e) => sum + weight(id, e), 0));
  let total = BigInt(1 + (bank.medium.length - 1) * bank.mix.length);
  for (const d of dice) if (!linked.has(d.id)) total *= size(d.id, bank[d.id]) + (d.chance ? 1n : 0n);

  // Lists that limit each other are counted together, one connected group at a time.
  const lists = dice.filter(d => linked.has(d.id)).map(d => d.id);
  const clash = (a, b, d) => d[a].some(x => d[b].some(y => !allowed(x.limits?.[b], y.id) || !allowed(y.limits?.[a], x.id)));
  const countGroup = group => {
    const pairs = among.filter(pair => pair.some(id => group.includes(id)));
    const seen = new Map();
    const count = domains => {
      const settled = settle(pairs, domains);
      if (!settled) return 0n;
      const key = JSON.stringify(Object.entries(settled).map(([id, v]) => (numeric(id) ? v : v.map(e => e.id).join())));
      if (seen.has(key)) return seen.get(key);
      const open = pairs.find(([a, b]) => (numeric(b) ? joined(b, settled, group).includes(a) : clash(a, b, settled)));
      const n = open ? settled[open[0]].reduce((sum, e) => sum + count({ ...settled, [open[0]]: [e] }), 0n)
        : group.reduce((product, id) => product * size(id, settled[id]), 1n);
      seen.set(key, n);
      return n;
    };
    return count(Object.fromEntries([...new Set([...group, ...pairs.flat()])].map(id => [id, numeric(id) ? [DIE[id].min, DIE[id].max] : bank[id]])));
  };
  // A number joins two lists only while both can still limit it.
  const joined = (number, d, group) => {
    const by = group.filter(id => d[id].length > 1 && d[id].some(e => e.limits?.[number]));
    return by.length > 1 ? by : [];
  };
  const groups = [];
  for (const id of lists) {
    const near = new Set(among.filter(pair => pair.includes(id)).flatMap(pair => [...pair, ...(numeric(pair[1]) ? among.filter(p => p[1] === pair[1]).flat() : [])]));
    const touching = groups.filter(g => g.some(x => near.has(x)));
    for (const g of touching) groups.splice(groups.indexOf(g), 1);
    groups.push([...new Set([id, ...touching.flat()])]);
  }
  return groups.reduce((n, group) => n * countGroup(group), total);
}
