// The procedural cinematographer: decides how a plot is filmed. No browser code.
// Every choice draws from its own stream, so rerolling one leaves the others alone.
import { makeRng } from './rng.js';

export const FILM_FILES = ['media', 'traditions', 'camera', 'look', 'sound', 'scenes'].map(f => `cinema/${f}`);
export const prepareFilm = raw => Object.assign({}, ...FILM_FILES.map(f => raw[f]));

// The order of the draw. Each choice weighs on the ones after it.
export const CHOICES = [
  ['medium', 'Medium'], ['tradition', 'Film tradition'], ['shape', 'Picture shape'], ['palette', 'Palette'], ['colour', 'Colour plan'], ['light', 'Light'],
  ['surface', 'Surface'], ['lens', 'Lens'], ['camera', 'Camera'], ['framing', 'Framing'], ['editing', 'Editing'], ['transition', 'Between scenes'],
  ['performance', 'Movement of people'], ['design', 'Character design'], ['titles', 'Titles'], ['narration', 'Narration'], ['dialogue', 'Dialogue'],
  ['music', 'Music'], ['sound', 'Sound'], ['response', 'As tension rises'], ['turn', 'At the turn'],
];
export const FILM_DEFAULTS = { stray: 0.4, rare: 0 };
const BREAKABLE = ['light', 'colour', 'camera', 'lens', 'framing', 'editing', 'music', 'performance'];
// Other banks refer to these by id as well as by tag.
const NAMED = ['medium', 'tradition', 'lens', 'camera', 'narration'];
const LENGTH = 300;
const TITLES = 6;
const CREDITS = 6;
const WORDS = { slow: 2.1, even: 2.4, quick: 2.8, none: 0 }; // spoken in a second

const round = (x, step) => Math.round(x / step) * step;
const tidy = x => Number(x.toFixed(1));
const sum = list => list.reduce((a, b) => a + b, 0);
const tagsOf = (name, e) => [...(e.tags ?? []), ...(NAMED.includes(name) ? [e.id] : []), ...(name === 'narration' && e.words > 0 ? ['voice'] : [])];
const clashes = (e, tags) => (e.bans ?? []).some(b => tags.has(b));

function plotTags(bank, plot) {
  const tags = new Set([plot.genre.id, plot.world.kind, plot.ending]);
  for (const [mood, tones] of Object.entries(bank.moods)) if (tones.includes(plot.tone)) tags.add(mood);
  return tags;
}

// Picks by weight, with one fixed draw for each entry, so that a small change in the weights rarely changes the pick.
function race(rng, list, weight) {
  let best;
  let time = Infinity;
  for (const e of list) {
    const t = -Math.log(1 - rng.next()) / weight(e);
    if (t < time) [best, time] = [e, t];
  }
  return best;
}

function choose(bank, plot, options, stream) {
  const { stray, rare, real } = options;
  const tags = plotTags(bank, plot);
  const locked = Object.fromEntries(CHOICES.flatMap(([name]) => {
    const e = bank[name].find(x => x.id === options.picks[name]);
    return e ? [[name, e]] : [];
  }));
  for (const [name, e] of Object.entries(locked)) for (const t of tagsOf(name, e)) tags.add(t);

  const fits = (name, e) => {
    const chosen = { ...locked, ...film };
    const medium = name === 'medium' ? e : chosen.medium;
    const palette = name === 'palette' ? e : chosen.palette;
    const camera = name === 'camera' ? e : chosen.camera;
    const own = new Set(tagsOf(name, e));
    if (clashes(e, tags) || Object.entries(chosen).some(([k, x]) => k !== name && clashes(x, own))) return false;
    if (medium?.palettes && palette && !medium.palettes.includes(palette.id)) return false;
    if (medium && camera?.needs?.some(m => medium.cannot.includes(m))) return false;
    if (e.needs === 'voice' && !tags.has('voice')) return false;
    if (e.needsObject && !plot.objects.length) return false;
    return !(e.needsWeather && !plot.scenes[turningPoint(plot)].weather);
  };
  // How well an entry suits the plot and the choices so far.
  const liking = e => Object.entries(e.likes ?? {}).reduce((w, [t, n]) => (tags.has(t) ? w * n : w), 1);
  const base = (name, e) => (e.weight ?? 1) ** (1 - rare) * (name === 'medium' && real != null ? Math.exp(-(((e.real - real) / 0.15) ** 2)) : 1);

  const film = {};
  const shares = {};
  const broken = stray > 0 ? stream('departure').pick(BREAKABLE.filter(b => !locked[b])) : undefined;
  let departure = null;
  for (const [name] of CHOICES) {
    const open = bank[name].filter(e => fits(name, e));
    let list = open;
    let weight = e => base(name, e) * Math.min(Math.max(liking(e), 0.02), 12) ** (1 - 0.7 * stray);
    if (name === broken && open.length > 3) {
      const expected = open.reduce((a, b) => (weight(b) > weight(a) ? b : a));
      const order = [...open].sort((a, b) => liking(a) - liking(b));
      list = order.slice(0, Math.ceil(open.length / 2)).filter(e => e !== expected);
      weight = e => base(name, e) * Math.min(Math.max(liking(e), 0.02), 12) ** (-1.5 * stray);
      departure = { choice: name, expected: expected.label };
    }
    const total = sum(list.map(weight));
    shares[name] = list.map(e => ({ id: e.id, label: e.label, say: e.say, share: weight(e) / total })).sort((a, b) => b.share - a.share);
    film[name] = locked[name] ?? race(stream(name), list, weight);
    for (const t of tagsOf(name, film[name])) tags.add(t);
  }
  const warnings = Object.keys(locked).filter(name => !shares[name].some(s => s.id === film[name].id))
    .map(name => `${film[name].label} doesn't suit the other choices. It stays because you locked it.`);
  return { film, shares, departure, warnings, tags };
}

// The scene where the film changes for good: the last twist before the climax, or else the tensest scene of the crisis.
function turningPoint(plot) {
  const climax = plot.scenes.findIndex(s => s.phase === 'climax');
  const before = plot.scenes.slice(1, climax);
  const twist = before.findLast(s => s.events.some(e => e.family === 'twist'));
  if (twist) return twist.n;
  const late = before.slice(Math.floor(before.length / 2));
  return late.length ? late.reduce((a, b) => (b.tension >= a.tension ? b : a)).n : climax;
}

// Eight to twelve scenes that tell the story, chosen by what would be missed without them.
function keep(plot, count) {
  const last = plot.scenes.length - 1;
  const turn = turningPoint(plot);
  const final = plot.scenes.findLast(s => s.phase === 'climax').n;
  const kept = new Set([0, turn, final, last]);
  const worth = s => s.tension + 3 * s.events.some(e => e.family === 'twist') + 1.5 * s.clues.some(c => kept.has(c.paysOff))
    + 0.8 * !s.events.every(e => e.arc) - 1.2 * (kept.has(s.n - 1) + kept.has(s.n + 1)) + 1.5 * ![...kept].some(k => plot.scenes[k].phase === s.phase);
  while (kept.size < Math.min(count, plot.scenes.length)) kept.add(plot.scenes.filter(s => !kept.has(s.n)).reduce((a, b) => (worth(b) > worth(a) ? b : a)).n);
  return { numbers: [...kept].sort((a, b) => a - b), turn, final };
}

const HOURS = [
  ['NIGHT', /\b(midnight|moon\w*|stars are|northern lights|at night|that night|all night|in the dark|by lamplight|after dark)\b/i],
  ['DAWN', /\b(dawn|daybreak|first light|sunrise)\b/i],
  ['MORNING', /\b(morning|breakfast)\b/i],
  ['EVENING', /\b(evening|dusk|sunset|sun sets|dark comes)\b/i],
  ['DAY', /\b(noon|midday|afternoon|sun is out|sunlight|blue day|rainbow|lunch)\b/i],
];
const headNoun = place => place.replace(/^(the|an?) /, '')
  .replace(/ (of|with|under|behind|where|at|by|for|in|on|over|above|below|beyond|between|near|outside|inside|from|to|that|beneath|after|before|beside|round|across|along|without|and|against|full|made|cut|built|used|called)\b.*$/, '')
  .split(/[ -]/).at(-1).toLowerCase();

// INT. or EXT. and the time of day for every scene, for this page and the script. Depends on the plot alone.
export function headings(plot, exterior) {
  return plot.scenes.map(s => {
    const said = [s.weather ?? '', s.events[0].text].map(text => HOURS.find(([, words]) => words.test(text))?.[0]).find(Boolean);
    const rng = makeRng(`heading|${plot.options.seed}|${s.n}|${s.place}`);
    return {
      where: exterior.includes(headNoun(s.place)) || / (outside|roof|rooftop)\b/.test(s.place) ? 'EXT.' : 'INT.',
      time: said ?? rng.weighted(['DAY', 'NIGHT', 'EVENING', 'MORNING'], t => ({ DAY: 4, NIGHT: 2.5, EVENING: 1.3, MORNING: 1.3 })[t]),
    };
  });
}

const mix = (a, b) => `#${[1, 3, 5].map(i => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;

// One fixed sheet for each person on screen, so that they stay the same from shot to shot.
function sheets(bank, plot, film, kept, rng) {
  const seen = new Set(kept.flatMap(n => plot.scenes[n].present));
  const [, ...paint] = film.palette.colours;
  const colours = [...rng.sample(paint, 4), ...rng.sample([[0, 1], [1, 2], [2, 3], [0, 2], [1, 3], [0, 3]].map(([a, b]) => mix(paint[a], paint[b])), 6)];
  const shapes = rng.sample(bank.silhouette, bank.silhouette.length);
  return plot.cast.filter(c => seen.has(c.id)).map((c, i) => ({
    id: c.id, name: `${c.first} ${c.last}`, role: c.role, age: c.age, job: c.job, silhouette: shapes[i], colour: colours[i],
    look: c.look, possession: c.possession, habit: c.habit, tell: c.tell, speech: c.speech, voice: c.voice,
  }));
}

// The object that a scene's events are about, if there is one.
const objectIn = (plot, scene) => plot.objects.find(o => scene.events.some(e => Object.values(e.binding ?? {}).includes(o.id)));

// The one picture a scene is built around.
function keyImage(bank, plot, scene, heading, used, rng) {
  const main = scene.events.reduce((a, b) => (b.tension > a.tension ? b : a));
  const person = Object.fromEntries(plot.cast.map(c => [c.id, c]));
  const here = [...new Set([...Object.values(main.binding ?? {}), ...scene.present])].filter(id => scene.present.includes(id) && person[id]);
  const [A, B] = here.map(id => person[id]);
  const object = objectIn(plot, scene)?.text.replace(/^an? /, 'the ');
  const fits = {
    any: A, alone: here.length === 1, pair: B, object, objectpair: object && B, group: here.length > 2,
    interior: heading.where === 'INT.', exterior: heading.where === 'EXT.' && A,
  };
  const open = bank.key.filter(k => fits[k.for]);
  const fresh = open.filter(k => !used.has(k.text));
  const pick = rng.weighted(fresh.length ? fresh : open, k => (k.families ? (k.families.includes(main.family) ? 5 : 0.05) : 1));
  used.add(pick.text);
  const words = { A: A?.first, B: B?.first, possession: A?.possession, place: scene.place, object };
  return pick.text.replace(/\{(\w+)\}/g, (_, w) => words[w]);
}

// Where a scene falls in the four steps that colour, camera and music go through.
export const STEPS = ['start', 'middle', 'turn', 'end'];
function stepOf(n, i, turnAt, { turn, final }) {
  if (n > final) return 3;
  if (n >= turn) return 2;
  return i < Math.ceil(turnAt / 2) ? 0 : 1;
}

// Shares out a time among parts, none shorter than its minimum, so that they add up exactly.
function share(total, parts, step) {
  const spare = total - sum(parts.map(p => p.least));
  const weights = sum(parts.map(p => p.weight));
  const out = parts.map(p => round(p.least + spare * p.weight / weights, step));
  const most = out.indexOf(Math.max(...out));
  out[most] += total - sum(out);
  return out.map(tidy);
}

const SIZES = {
  event: { wide: 1, full: 1, medium: 1, close: 0.7, detail: 0.1 },   establish: { wide: 5, full: 2 }, clue: { medium: 2, detail: 3 },
  reaction: { close: 4, medium: 2, full: 0.5 }, talk: { medium: 3, close: 2, full: 1 }, insert: { detail: 4, wide: 1 },
};

function shotsFor(ctx, scene, seconds, average, step, heading, before, afterTurn, isTurn, oneShot, rng) {
  const { film } = ctx;
  const main = scene.events.reduce((a, b) => (b.tension > a.tension ? b : a));
  const count = oneShot ? 1 : Math.max(1, Math.min(Math.round(seconds / average), Math.floor(seconds / 2)));
  const clues = scene.clues.filter(c => ctx.numbers.includes(c.paysOff)).slice(0, 2);
  const wanted = [
    ...(before?.place === scene.place ? [] : [{ purpose: 'establish', rank: 2, order: 0 }]),
    ...clues.map((c, i) => ({ purpose: 'clue', rank: 1, order: 1 + i * 0.1, about: c.text })),
    ...scene.events.map((e, i) => ({ purpose: 'event', rank: e === main ? 0 : 4, order: 2 + i, about: e.text })),
    ...(film.dialogue.id === 'none' ? [] : scene.talk.slice(0, 1).map(t => ({ purpose: 'talk', rank: 5, order: 2.5, about: t.text }))),
    { purpose: 'reaction', rank: 3, order: 2.1 + scene.events.indexOf(main) },
  ].sort((a, b) => a.rank - b.rank);
  for (let i = 0; wanted.length < count; i++) {
    const again = scene.events[i % scene.events.length];
    wanted.push(i % 2 ? { purpose: 'insert', order: 2.05 + i * 0.01 } : { purpose: 'event', order: 2.02 + scene.events.indexOf(again) + i * 0.01, about: again.text, more: true });
  }
  const list = wanted.slice(0, count).sort((a, b) => a.order - b.order);
  // With one shot for everything, the clue has to be in it.
  const missed = clues.filter(c => !list.some(s => s.about === c.text)).map(c => c.text);

  const allowed = moves => Object.entries(moves).filter(([m]) => !film.medium.cannot.includes(m === 'zoom' ? 'push' : m));
  const usual = allowed(film.camera.moves);
  const special = allowed(film.camera.at?.[STEPS[step]] ?? {});
  const tension = scene.tension / 3;
  let last;
  const lengths = share(seconds, list.map(s => ({ least: s.purpose === 'clue' || missed.length ? 2 : 1, weight: (s.purpose === 'event' && !s.more ? 1.4 : 1) * (0.7 + 0.6 * rng.next()) })), 0.1);
  return list.map((s, i) => {
    const sizes = Object.entries(film.lens.sizes).map(([size, w]) => [size, w * (SIZES[s.purpose][size] ?? 0)
      * (size === last ? 0.25 : 1) * (film.response.id === 'closer' ? { wide: 1 - 0.8 * tension, full: 1 - 0.5 * tension, medium: 1, close: 1 + 3 * tension, detail: 1 + tension }[size] : 1)]);
    const size = rng.weighted(sizes, x => x[1])[0];
    last = size;
    const height = film.lens.id === 'above' ? 'from above' : film.camera.id === 'child' ? 'from a child\'s height'
      : film.turn.id === 'height' && afterTurn ? 'low' : rng.weighted(['eye level', 'low', 'high'], a => (a === 'eye level' ? 6 : 0.6 + 1.6 * tension));
    const plain = special.length ? special : usual.length ? usual : [['still', 1]];
    // The special move belongs to the main event alone in a film that otherwise keeps still.
    const move = special.length && film.camera.id === 'locked' && !(isTurn && s.about === main.text && !s.more) ? 'still' : rng.weighted(plain, m => m[1])[0];
    const shot = { seconds: lengths[i], purpose: s.purpose, size, angle: height, move };
    if (s.more) shot.more = true;
    if (s.about) shot.about = s.about;
    if (s.purpose === 'clue') shot.place = rng.pick(['upper left', 'upper right', 'lower left', 'lower right', 'left edge', 'right edge']);
    if (film.response.id === 'tilt' && scene.tension >= 1.5) shot.lean = Math.round(4 * scene.tension) * rng.pick([-1, 1]);
    if (s.purpose === 'event' && missed.length) shot.clues = missed.splice(0);
    return shot;
  });
}

function devicesFor(bank, plot, options, numbers, tags, stream) {
  const rng = stream('devices');
  const out = [];
  const count = rng.weighted([0, 1, 2, 3], n => [1, 4, 4, 1.5][n]);
  const fits = {
    any: () => true, tense: s => s.tension >= 2, pair: s => s.present.length > 1, twist: s => s.events.some(e => e.family === 'twist'),
    object: s => objectIn(plot, s),
  };
  const scenes = numbers.slice(1).map(n => plot.scenes[n]);
  const liking = d => Object.entries(d.likes ?? {}).reduce((w, [t, n]) => (tags.has(t) ? w * n : w), 1);
  while (out.length < count) {
    const free = d => scenes.filter(s => fits[d.for](s) && !out.some(o => o.scene === s.n));
    const open = bank.device.filter(d => !clashes(d, tags) && !out.some(o => o.id === d.id) && free(d).length);
    if (!open.length) break;
    const d = rng.weighted(open, x => liking(x) * (x.rare ? 0.12 + 2 * options.rare : 1));
    out.push({ id: d.id, scene: rng.pick(free(d)).n });
  }
  return out;
}

// Pairs who trusted each other earlier in the film and don't now.
function partings(plot, numbers) {
  const trusted = new Set();
  const told = new Set();
  return numbers.map(n => {
    const s = plot.scenes[n];
    const out = [];
    for (const r of s.relations) {
      const [, kind, a, b] = r.match(/^(\w+)\((\w+),(\w+)\)$/) ?? [];
      const pair = [a, b].sort().join();
      if ((kind === 'suspects' || kind === 'resents') && trusted.has(pair) && !told.has(pair)) { told.add(pair); out.push([a, b]); }
    }
    for (const r of s.relations) if (r.startsWith('trusts(')) trusted.add(r.slice(7, -1).split(',').sort().join());
    return out;
  });
}

export function generateFilm(bank, plot, given = {}) {
  const options = { seed: '1', ...FILM_DEFAULTS, picks: {}, rerolls: {}, ...given };
  const stream = name => makeRng(`film|${options.seed}|${plot.options.seed}|${name}|${options.rerolls[name] ?? 0}`);
  const { film, shares, departure, warnings, tags } = choose(bank, plot, options, stream);

  const rng = stream('scenes');
  // How long a shot lasts on average: from the tradition, changed by the way it is cut.
  const [short, long] = film.tradition.asl;
  const asl = Math.max(2.5, (short + (long - short) * rng.next()) * film.editing.pace);
  const { numbers, turn, final } = keep(plot, asl > 10 ? 8 : rng.int(9, 12));
  const devices = devicesFor(bank, plot, options, numbers, tags, stream);
  const heading = headings(plot, bank.exterior);
  const kept = numbers.map(n => plot.scenes[n]);
  const gaps = film.transition.seconds * (kept.length - 1);
  const seconds = share(round(LENGTH - TITLES - CREDITS - gaps, 0.1), kept.map(s => ({
    least: 12, weight: 1 + 0.3 * s.tension + 0.5 * s.events.some(e => e.family === 'twist') + 0.8 * (s.n === final),
  })), 0.5);
  const turnAt = numbers.indexOf(turn);
  const apart = partings(plot, numbers);
  const used = new Set();
  const words = Math.round((LENGTH - TITLES - CREDITS) * film.narration.words * WORDS[film.narration.pace]);
  const spoken = share(words, kept.map((s, i) => ({ least: 0, weight: seconds[i] })), 1);

  const scenes = kept.map((s, i) => {
    const step = stepOf(s.n, i, turnAt, { turn, final });
    const device = devices.find(d => d.scene === s.n)?.id;
    const pace = { shorter: 1.35 - 0.3 * s.tension, longer: 0.75 + 0.3 * s.tension }[film.response.id] ?? 1;
    const from = i ? numbers[i - 1] + 1 : 0;
    const scene = {
      n: s.n, where: heading[s.n].where, place: s.place, time: heading[s.n].time, seconds: seconds[i], step: STEPS[step],
      key: keyImage(bank, plot, s, heading[s.n], used, stream(`key${s.n}`)),
    };
    if (words) scene.words = spoken[i];
    if (film.response.id === 'darker') scene.dark = Math.round(s.tension * 15);
    if (s.n === turn) scene.turn = true;
    if (device) scene.device = device;
    if (apart[i].length) scene.apart = apart[i];
    if (s.n > from) scene.skipped = Array.from({ length: s.n - from }, (_, k) => from + k);
    scene.shots = shotsFor({ film, numbers }, s, seconds[i], Math.max(asl * pace, 2.5), step, heading[s.n], kept[i - 1], s.n >= turn, s.n === turn, device === 'oneshot', stream(`shots${s.n}`));
    return scene;
  });
  const shots = scenes.flatMap(s => s.shots);
  const motifs = stream('motifs').sample(bank.motif, plot.subplots.length);
  return {
    version: 1,
    options: { ...options },
    ...Object.fromEntries(CHOICES.map(([name]) => [name, film[name]])),
    departure,
    turnScene: turn,
    devices: devices.map(d => ({ ...bank.device.find(x => x.id === d.id), scene: d.scene })),
    seconds: { film: LENGTH, titles: TITLES, credits: CREDITS, transition: film.transition.seconds, shot: tidy(sum(shots.map(s => s.seconds)) / shots.length) },
    words,
    people: sheets(bank, plot, film, numbers, stream('people')),
    motifs: plot.subplots.map((a, i) => ({ id: a.id, label: a.label, sound: motifs[i], scenes: kept.filter(s => s.events.some(e => e.arc === a.id)).map(s => s.n) })).filter(m => m.scenes.length > 1),
    ending: stream('ending').pick(bank.change[plot.ending]),
    scenes,
    shares,
    warnings,
  };
}
