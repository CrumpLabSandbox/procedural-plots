// Builds a complete plot from the banks and a set of options.
import { makeRng } from './rng.js';
import { State, parse, ground, threadArgs } from './state.js';
import { makeVoice } from './voice.js';
import { fill, article, definite, bare } from './text.js';
import { compileEvents, compileMoves, compileArcs, possible, bindings, allowed, candidates, candidateKey } from './grammar.js';

export const VERSION = 11;

const EVENT_FILES = ['core', 'everyday', 'bonds', 'hidden', 'trouble', 'twists', 'endings', 'clues', 'heart', 'wonder', 'dark', 'past', 'future', 'work', 'life', 'odd-1', 'odd-2'].map(f => `events/${f}`);
const WORLD_FILES = ['worlds/present', 'worlds/historical', 'worlds/invented'];
export const BANK_FILES = [...EVENT_FILES, 'arcs', 'moves', 'grammar', 'genres', 'worlds', 'characters', 'people', 'voices', 'things', 'eras', 'names', 'jobs', 'rarity', 'weights', 'themes', 'fit', 'origins', 'more/lists', 'more/events', 'more/conflicts', 'more/moves', 'more/structures', 'more/titles', ...WORLD_FILES];

const SEA = /\b(sea|tide|pier|harbour|gulls)\b/i;
const SHORE = /\b(sea|seaside|island|harbour|port|pier|quay|dock|docks|beach|coast|coastal|shore|ship|ferry|lighthouse|fishing|tide|tidal|jetty)\b/i;

// The banks as they are now: those that older links use, and everything added since, in the files under data/more.
export function grow(raw) {
  const { people, things, from } = raw['more/lists'];
  const { conflicts, events } = raw['more/conflicts'];
  const { starts, acts, extra, moves } = raw['more/moves'];
  const join = (a, b) => Object.fromEntries(Object.entries(a).map(([k, list]) => [k, b[k] ? [...list, ...b[k]] : list]));
  const weigh = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, { ...a[k], ...b[k] }]));
  const structures = raw['more/structures'];
  return {
    ...raw,
    people: join(raw.people, people),
    things: join(raw.things, things),
    eras: { ...raw.eras, from: weigh(raw.eras.from, from) },
    grammar: { ...raw.grammar, conflicts: [...raw.grammar.conflicts, ...conflicts], structures: [...raw.grammar.structures, ...structures], lengths: LENGTHS(raw.grammar.lengths) },
    genres: { ...raw.genres, genres: raw.genres.genres.map(g => ({
      ...g,
      conflicts: { ...Object.fromEntries(conflicts.map(c => [c.id, c.genres[g.id] ?? 0])), ...g.conflicts },
      structures: [...g.structures, ...structures.filter(s => s.genres.includes(g.id)).map(s => s.id)],
    })) },
    moves: {
      starts: { ...raw.moves.starts, ...starts },
      acts: { ...Object.fromEntries(Object.entries(raw.moves.acts).map(([k, act]) => [k, { ...act, next: { ...act.next, ...extra[k] } }])), ...acts },
      moves: [...raw.moves.moves, ...moves],
    },
    arcs: [],
    'events/core': [...raw['events/core'], ...raw['more/events'], ...events],
  };
}

// There are no subplots now, so the main story has more scenes instead.
const SCENES = { short: 7, standard: 15, long: 27, feature: 44 };
const LENGTHS = lengths => Object.fromEntries(Object.entries(lengths).map(([id, l]) => [id, { ...l, scenes: SCENES[id], subplots: 0 }]));

export function prepare(raw) {
  let before;
  return { ...build(grow(raw)), get before() { return (before ??= build(raw)); } };
}

function build(raw) {
  const worlds = { ...raw.worlds.worlds };
  for (const file of WORLD_FILES) for (const { id, ...world } of raw[file]) worlds[id] = world;
  for (const [id, origins] of Object.entries(raw['origins'])) worlds[id].origins = origins;
  for (const [id, year] of Object.entries(raw.eras.worlds)) worlds[id].year = year;
  const events = EVENT_FILES.flatMap(f => raw[f]).map(e => ({ ...e, rarity: e.odd ? 1 : raw.rarity[e.code] }));
  return { ...raw.worlds, ...raw.genres, worlds, ...raw.grammar, moveStarts: raw.moves.starts, acts: raw.moves.acts, moves: compileMoves(raw.moves.moves), arcs: compileArcs(raw.arcs), from: raw.eras.from, weights: raw.weights, themes: raw.themes, fit: raw.fit, titles: raw['more/titles'], things: raw.things, voices: raw.voices, characters: { ...raw.characters, ...raw.people, names: raw.names, jobs: Object.values(raw.jobs) }, events: compileEvents(events) };
}

// What a conversation can mention about a person.
const DETAILS = ['want', 'fear', 'skill', 'possession', 'look', 'belief', 'line', 'reputation', 'habit', 'tell', 'speech', 'wound'];

// Above 1, a genre keeps more closely to its usual themes and objects. Odd ones stay possible.
const THEME_FOCUS = 1.4;
const OBJECT_POWER = 2;
const OBJECT_LIMIT = 9;

// A theme belongs to one or two of the corpus's themes, or to none. Those that share one divide its weight.
function themeWeight(bank, genre, theme) {
  const sharing = (bank.sharing ??= Object.values(bank.themes).flat().reduce((n, t) => ({ ...n, [t]: (n[t] ?? 0) + 1 }), {}));
  const ids = bank.themes[theme];
  return ids.length ? ids.reduce((sum, t) => sum + bank.fit.themes[genre][t] ** THEME_FOCUS / sharing[t], 0) / ids.length : 0.0002;
}

// How well an object suits a genre, from how often the genre's plots use the words in its name.
const objectWeight = (bank, genre) => text => {
  const lifts = (text.toLowerCase().match(/[a-z]+/g) ?? []).map(w => bank.fit.words[genre][w]).filter(Boolean);
  return lifts.length ? Math.min(OBJECT_LIMIT, Math.exp(lifts.reduce((sum, x) => sum + Math.log(x), 0) / lifts.length) ** OBJECT_POWER) : 1;
};

function sampleWeighted(rng, list, n, weight) {
  const pool = [...list];
  const out = [];
  while (out.length < n && pool.length) out.push(...pool.splice(pool.indexOf(rng.weighted(pool, weight)), 1));
  return out;
}

// options: seed, genre, subgenre, world, conflict, structure, length, ending, twists, subplots, castSize, chaos, rare,
//   rerolls: { c2: 1, s5: 3 }, picks: { 5: candidateKey }. Anything left out is random.
// version: 8 or 9 gives the plot that version gave, from the banks it had. Old links use it.
export function generate(bank, options = {}) {
  const version = options.version ?? VERSION;
  if (version < 10) bank = bank.before;
  const classic = version < 9;
  const seed = String(options.seed ?? 'plot');
  const rerolls = options.rerolls ?? {};
  const picks = options.picks ?? {};
  const chaos = options.chaos ?? 0.5;
  const rare = options.rare ?? 0;
  const stream = name => makeRng(`${seed}:${name}:${rerolls[name] ?? 0}`);

  // Premise. Each choice has its own stream, so fixing one leaves the rest alone.
  const genre = bank.genres.find(g => g.id === options.genre) ?? stream('genre').pick(suited(bank.genres, g => suits(bank, options.world, g)));
  const subgenre = genre.subgenres.includes(options.subgenre) ? options.subgenre
    : stream('subgenre').pick(suited(genre.subgenres, s => suits(bank, options.world, genre, s)));
  const families = { ...genre.families, ...bank.subgenreFamilies[subgenre] };
  const worldId = bank.worlds[options.world] ? options.world : pickWorld(bank, genre, subgenre, stream('world'));
  const world = bank.worlds[worldId];
  // Leaves out what the world would not have, such as cameras in ancient China.
  const fitting = (list, name) => list.filter(x => !(bank.from[name]?.[x] > world.year));
  // Some events belong to certain genres or kinds of world, or need something invented by a certain year.
  const belongs = e => (!e.genres || e.genres.includes(genre.id)) && (!e.kinds || e.kinds.includes(world.kind)) && !(e.from > world.year);
  const events = bank.events.filter(belongs);
  const moves = bank.moves.filter(belongs);
  // Impossible things need a world or a genre that allows them.
  const uncanny = ['fantasy', 'mythic'].includes(world.kind) || families.uncanny > 0.5;
  const odd = new Set(bank.things.uncanny);
  const things = name => fitting(bank.things[name], name).filter(x => uncanny || !odd.has(x));
  const setting = stream('setting').pick(world.settings);
  const conflict = bank.conflicts.find(c => c.id === options.conflict) ??
    stream('conflict').weighted(bank.conflicts, c => genre.conflicts[c.id] ?? 0.1);
  const structure = bank.structures.find(s => s.id === options.structure) ??
    stream('structure').weighted(bank.structures, s => (s.weight ?? 0) + (genre.structures.includes(s.id) ? 2 : 0));
  const lengthId = bank.lengths[options.length] ? options.length : 'standard';
  const length = bank.lengths[lengthId];
  const twistCount = options.twists ?? length.twists;
  // A genre leans towards the themes its plots had in the corpus, and the theme then leans towards its own events.
  const theme = classic ? stream('theme').pick(bank.things.themes)
    : stream('theme').weighted(bank.things.themes, t => themeWeight(bank, genre.id, t));
  const about = classic ? [] : bank.themes[theme];
  const tone = stream('tone').pick(bank.things.tones);
  // A structure such as tragedy shifts the genre's usual endings.
  const usual = genre.endings ?? { win: 1.3, mixed: 1.2, lose: 1 };
  const endings = options.ending ? { win: 0, lose: 0, mixed: 0, [options.ending]: 1 }
    : Object.fromEntries(Object.entries(usual).map(([k, w]) => [k, w * (structure.endings?.[k] ?? 1)]));

  const castSize = options.castSize ?? length.cast;
  const people = Object.fromEntries(Object.entries(bank.characters).map(([k, v]) => [k, k in bank.from ? fitting(v, k).filter(x => uncanny || !odd.has(x)) : fitting(v, k)]));
  const cast = makeCast(people, world, conflict, castSize, stream);
  // Voices have their own streams, so links made before there were any still give the same plots. A new character gets a new voice.
  const heard = new Set();
  const voice = (c, n) => makeVoice(bank.voices, c, part => makeRng(`${seed}:v${c.id.slice(1)}:${part}:${rerolls[c.id] ?? 0}:${n}`), heard);
  for (const c of cast) c.voice = voice(c, 0);
  // Rerolled voices come after everyone's first ones, so that they leave the others alone.
  for (const c of cast) if (rerolls[`v${c.id.slice(1)}`]) c.voice = voice(c, rerolls[`v${c.id.slice(1)}`]);
  const [protagonist, antagonist] = [cast[0].id, cast[1].id];
  const third = conflict.needs.some(n => ['victim', 'beloved', 'missing', 'third'].includes(n)) ? cast[2].id : null;

  const objects = (classic ? stream('objects').sample(things('objects'), 3)
    : sampleWeighted(stream('objects'), [...things('objects'), ...fitting(bank.things.moreObjects, 'objects')], 3, objectWeight(bank, genre.id))).map((text, i) => ({ id: `o${i}`, text }));
  const places = stream('places').sample(world.places, length.places);

  // Starting state
  const state = new State();
  const roles = { A: protagonist, B: antagonist, C: third, V: third, O: 'o0', S: 's0' };
  const add = (pattern, binding = {}) => state.apply([parse(pattern)], binding);
  add(`protagonist(${protagonist})`);
  add(`antagonist(${antagonist})`);
  for (const p of conflict.setup) add(p, roles);
  if (conflict.needs.includes('object')) add('mainObject(o0)');
  if (conflict.third) add(`third(${third})`);
  for (const o of objects) if (![...state.facts].some(f => f.startsWith('has(') && f.endsWith(`,${o.id})`))) add(`unowned(${o.id})`);

  for (const a of cast) for (const b of cast) if (a.age - b.age >= 17) add(`elder(${a.id},${b.id})`);

  const lateArrivals = castSize >= 7 ? 2 : castSize >= 5 ? 1 : 0;
  for (const c of cast.slice(castSize - lateArrivals)) add(`offstage(${c.id})`);

  const names = Object.fromEntries(cast.map(c => [c.id, c.first]));
  const secrets = makeSecrets({ ...bank.secretTexts, other: things('secrets') }, conflict, cast, names, roles, state, stream('secrets'));
  for (const s of secrets) {
    if (s.about) { add(`about(${s.id},${s.about})`); add(`knows(${s.about},${s.id})`); }
    if (s.main) add(`mainSecret(${s.id})`);
  }
  const mainThread = `${conflict.thread}(${protagonist},${antagonist})`;
  state.threads.add(mainThread);

  const story = {
    cast, secrets, objects, protagonist, antagonist,
    key: [protagonist, antagonist, third].filter(Boolean),
    guard: (conflict.guard ?? []).map(p => ground(parse(p), roles)),
    mainObject: conflict.needs.includes('object') ? 'o0' : null,
    settled: false,
    arcs: [],
    maxThreads: length.threads,
  };

  const slots = binding => {
    const out = { pronouns: {} };
    for (const [v, id] of Object.entries(binding)) {
      if (id[0] === 'c') {
        out[v] = names[id];
        const person = cast.find(c => c.id === id);
        out.pronouns[v] = person.pronouns;
        for (const k of DETAILS) out[`${v}.${k}`] = person[k];
      }
      if (id[0] === 's') out[v] = secrets.find(s => s.id === id).text;
      if (id[0] === 'o') {
        const text = objects.find(o => o.id === id).text;
        out[v] = definite(text);
        out[`${v}.bare`] = bare(text);
      }
    }
    return out;
  };

  // Plan the scenes of each phase, and which of them carry a twist.
  const plan = planScenes(structure, length.scenes);
  const twistScenes = placeTwists(plan, structure, twistCount, stream('twists'));

  // Each part of the story has its weather, and some scenes have a sound.
  const labels = [...new Set(plan.map(p => p.label))];
  // The sea and its tides need a place on the coast.
  const coastal = SHORE.test(`${world.label}, ${setting}`);
  const skies = bank.noWeather.includes(worldId) ? [] : stream('weather').sample(things('weathers').filter(w => coastal || !SEA.test(w)), labels.length);
  const sounds = stream('sounds').sample(things('sounds'), 40);

  // Subplots run beside the main story, each at its own pace. Some end after the climax.
  const pickArcs = (count, rng) => {
    const free = cast.filter(c => c.id !== antagonist && state.available(c.id)).map(c => c.id);
    const lovers = conflict.id === 'forbidden' ? story.key : [];
    const pool = bank.arcs.filter(belongs);
    const busy = {};
    while (story.arcs.length < count) {
      const list = pool.filter(arc => !story.arcs.some(a => a.id === arc.id)).flatMap(arc => {
        const options = bindings(arc, state, story).filter(b => Object.values(b).every(id =>
          free.includes(id) && !(busy[id] >= 2) && !(arc.family === 'love' && (lovers.includes(id) || story.arcs.some(a => a.family === 'love' && Object.values(a.binding).includes(id))))));
        return options.map(binding => ({ arc, binding, weight: (families[arc.family] ?? 1) / options.length }));
      }).filter(x => x.weight > 0);
      if (!list.length) return;
      const { arc, binding } = rng.weighted(list, x => x.weight);
      for (const id of Object.values(binding)) busy[id] = (busy[id] ?? 0) + 1;
      const steps = arc.beats.length + 1;
      const from = 1 + story.arcs.length;
      const to = plan.length - (rng.chance(0.4) ? 0 : 2);
      story.arcs.push({
        id: arc.id, label: arc.label, family: arc.family, arc, binding, next: 0, done: false,
        guard: arc.guard.map(p => (p.neg ? '-' : '') + ground(p, binding)),
        due: Array.from({ length: steps }, (_, i) => Math.round(from + (to - from) * i / (steps - 1))),
      });
    }
  };
  pickArcs(options.subplots ?? length.subplots, stream('arcs'));

  const scenes = [];
  const used = {};
  const told = new Set();
  const mentioned = new Set(); // details of people that have come up in conversation
  const plants = [];
  let last = 'start';
  let lastCode = null;
  let tension;
  let place = null;

  // How often the corpus has each kind of event next, in this genre, and at this point of a plot.
  const corpusRows = phase => [bank.weights.follows[lastCode], bank.weights.genres[genre.id], bank.weights.when[phase]].filter(Boolean);

  const context = (phase, extra = {}) => ({
    phase, last, used, chaos, rare, conflict: conflict.id, endings, families, transitions: bank.transitions, corpus: corpusRows(phase), theme: about.map(t => bank.fit.events[t] ?? {}), target: tension ?? bank.tensionTargets[phase], props: version >= 10, ...extra,
  });

  const runScene = (phase, label, { mode = 'open', count = 1, twist = false, target, late = false } = {}) => {
    tension = target;
    const n = scenes.length;
    const rng = stream(`s${n}`);
    if (!place || rng.chance(0.75)) place = rng.pick(places.filter(p => p !== place));
    const scene = { n, phase, label, place, events: [], talk: [], present: [], opened: [], closed: [], alternatives: [], clues: [] };

    // Room for the main conflict beside a twist, and for freeing whoever it is waiting for.
    if (lags(phase)) count = Math.max(count, 1 + twist + (late && stuck()));
    for (let k = 0; k < count; k++) {
      let list = twist && k === 0 ? candidates(events, state, story, context('crisis', { anyPhase: true, filter: e => e.family === 'twist' })) : [];
      if (!list.length) list = optionsFor(mode, phase, scene, k, late);
      if (!list.length) break;
      let choice = k === 0 && picks[n] ? list.find(c => c.key === picks[n]) : null;
      choice ??= rng.weighted(list, c => c.weight);
      if (k === 0) {
        scene.share = shareOf(list, choice.event);
        scene.alternatives = alternatives(list, choice, slots, scene.place);
      }
      perform(choice, scene, rng);
      if (mode === 'climax') break;
    }
    if (!scene.events.length) return null;
    if (scenes.at(-1)?.label !== label && skies[labels.indexOf(label)]) scene.weather = skies[labels.indexOf(label)];
    else if (rng.chance(0.25)) scene.sound = sounds[n];

    const talkers = scene.present.filter(id => state.available(id));
    if (talkers.length >= 2 && mode !== 'epilogue' && !scene.events.some(e => e.tension >= 2.5) && rng.chance(0.6)) converse(scene, talkers, rng);
    record(scene);
    scenes.push(scene);
    return scene;
  };

  // Whether a stage of the story has yet to move the main conflict on.
  const advanced = new Set();
  const lags = phase => version >= 10 && ['rising', 'crisis'].includes(phase) && !advanced.has(phase);

  const blocked = id => story.key.includes(id) && ['captive', 'away'].some(u => state.has(`${u}(${id})`));
  const stuck = () => story.key.some(blocked);

  const optionsFor = (mode, phase, scene, k, late) => {
    // Open on the main conflict, whenever it has someone free to act.
    if (scene.n === 0 && k === 0) {
      const opening = candidates(events, state, story, context('setup', { filter: e => e.conflict }));
      if (opening.length) return opening;
    }
    if (mode === 'open' && lags(phase)) {
      const next = candidates(events, state, story, context(phase, { filter: e => e.conflict }));
      if (next.length) return next;
      if (late && stuck()) {
        const freed = optionsFor('free', phase, scene, k);
        if (freed.length) return freed;
      }
    }
    if (mode === 'climax') return candidates(events, state, story, context('climax', { filter: e => e.closes.some(c => c.name === conflict.thread) }));
    if (mode === 'free') return candidates(events, state, story, context('crisis', {
      anyPhase: true,
      filter: e => e.family !== 'twist' && e.effects.some(p => p.neg && ['captive', 'away'].includes(p.name)),
      bindingFilter: (e, b) => e.effects.some(p => p.neg && blocked(b[p.args[0]])),
    }));
    if (mode === 'close') return candidates(events, state, story, context('resolution', { filter: e => e.closes.length && !e.opens.length }));
    if (mode === 'epilogue') {
      const lead = state.available(protagonist) ? (e, b) => b.A === protagonist : null;
      return candidates(events, state, story, context('epilogue', { bindingFilter: lead }));
    }
    // A second event in a scene must involve someone already there.
    // It must not undo or settle what the first event just started.
    const shared = k > 0 ? (e, b) => scene.present.some(id => Object.values(b).includes(id)) &&
      !e.closes.some(c => scene.opened.includes(ground(c, b))) : null;
    return candidates(events, state, story, context(phase, { filter: e => e.family !== 'twist', bindingFilter: shared }));
  };

  // Moves one subplot on, in the current scene if any of its people are there, or else in a scene of its own.
  const advance = (i, phase, label) => {
    const running = story.arcs.filter(a => !a.done && a.due[a.next] <= i && Object.values(a.binding).every(id => state.available(id)));
    if (!running.length) return false;
    const a = running.reduce((x, y) => (y.due[y.next] < x.due[x.next] ? y : x));
    const n = scenes.length;
    const rng = stream(`arc.${a.id}.${a.next}`);
    const steps = a.arc.beats[a.next] ? [a.arc.beats[a.next]] : a.arc.endings.filter(e => e.requires.every(p => state.has(ground(p, a.binding)) !== p.neg));
    const event = rng.pick(steps);
    let scene = scenes.at(-1);
    if (!scene || scene.label !== label || scene.events.length > 1 || !scene.present.some(id => Object.values(a.binding).includes(id))) {
      place = rng.pick(places.filter(p => p !== place));
      scene = { n, phase, label, place, events: [], talk: [], present: [], opened: [], closed: [], alternatives: [], clues: [] };
      scenes.push(scene);
    }
    const before = [last, lastCode];
    perform({ event, binding: a.binding }, scene, rng);
    [last, lastCode] = before;
    scene.events.at(-1).arc = a.id;
    a.next++;
    a.done = a.next > a.arc.beats.length;
    record(scene);
    return true;
  };

  const record = scene => {
    scene.tension = Math.max(...scene.events.map(e => e.tension));
    scene.relations = [...state.facts].filter(f => /^(trusts|loves|resents|owes|suspects)\(/.test(f));
    scene.status = [...state.facts].filter(f => /^(dead|captive|away|offstage|missing|gone|hurt)\(/.test(f));
  };

  // An event that happens twice in a plot is told differently the second time.
  const fresh = (event, rng) => {
    const left = event.text.filter(t => !told.has(t));
    const text = rng.pick(left.length ? left : event.text);
    told.add(text);
    return text;
  };

  const perform = ({ event, binding }, scene, rng) => {
    const values = { ...slots(binding), P: scene.place };
    const closes = event.closes.map(p => ground(p, binding));
    const opens = event.opens.map(p => ground(p, binding));
    const text = fresh(event, rng);
    if (binding.S && ownsSecret(text, binding)) values.S = ownSecret(values.S, secrets.find(s => s.id === binding.S).about);
    closes.forEach(t => state.threads.delete(t));
    if (closes.includes(mainThread)) story.settled = true;
    opens.forEach(t => state.threads.add(t));
    const lapsed = state.apply(event.effects, binding);

    // Anyone who was already dead, gone or lost beforehand is mentioned, not present.
    const present = event.vars.filter(v => binding[v][0] === 'c' && !['dead', 'gone'].includes(event.exempt[v])).map(v => binding[v]);
    scene.present = [...new Set([...scene.present, ...present])];
    scene.opened.push(...opens);
    scene.closed.push(...closes, ...lapsed);
    scene.events.push({
      id: event.id, key: candidateKey(event, binding), family: event.family, tension: event.tension,
      text: fill(text, values), binding, ...(event.outcome && { outcome: event.outcome }),
    });
    if (event.plant) plants.push({ scene: scene.n, text: rng.pick(event.plant), values, characters: present });
    used[event.id] = (used[event.id] ?? 0) + 1;
    if (event.conflict) event.phases.forEach(x => advanced.add(x));
    last = event.family;
    lastCode = event.kind;
  };

  // A conversation is a chain of acts, such as ask, deflect, press. Each act is
  // carried out by a move that suits the two people, and a move can change the story.
  const converse = (scene, talkers, rng) => {
    let [a, b] = rng.sample(talkers, 2);
    let acts = bank.moveStarts;
    const turns = rng.int(3, 6);
    const said = new Set();
    for (let i = 0; i < turns; i++) {
      const list = moveOptions(acts, said, a, b);
      if (!list.length) break;
      const { move, binding } = rng.weighted(list, m => m.weight);
      const values = { ...slots(binding), P: scene.place };
      if (binding.S && secrets.find(s => s.id === binding.S).about === a) values.S = ownSecret(values.S, a);
      scene.talk.push({ move: move.id, act: move.act, speaker: a, listener: b, text: fill(move.text[0], values) });
      state.apply(move.effects, binding);
      used[move.id] = (used[move.id] ?? 0) + 1;
      for (const [v, k] of move.details) mentioned.add(`${binding[v]}.${k}`);
      said.add(move.act);
      acts = bank.acts[move.act].next;
      if (move.act === 'leave') break;
      [a, b] = [b, a];
    }
  };

  // The weight of an act is shared among its moves. Moves with conditions are more
  // particular to this story, so they are favoured when they fit.
  const moveOptions = (acts, said, a, b) => {
    const usable = possible(moves, state);
    const fresh = (move, x) => !move.details.some(([v, k]) => mentioned.has(`${x[v]}.${k}`));
    return Object.entries(acts).filter(([act]) => !said.has(act)).flatMap(([act, weight]) => {
      const list = usable.filter(m => m.act === act).flatMap(move =>
        bindings(move, state, story, { A: a, B: b }).filter(x => fresh(move, x) && allowed(move, x, state, story, 'talk'))
          .map((binding, _, all) => ({ move, binding, weight: (move.specific ? 4 : move.details.length ? 2 : 1) * 0.1 ** (used[move.id] ?? 0) / all.length })));
      const total = list.reduce((sum, x) => sum + x.weight, 0);
      return list.map(x => ({ ...x, weight: x.weight / total * weight * mood(act, a, b) }));
    });
  };

  const mood = (act, a, b) => {
    const { mood: feeling } = bank.acts[act];
    if (state.has(`resents(${a},${b})`) && feeling === 'warm') return 0.15;
    if (state.has(`trusts(${a},${b})`) && feeling === 'hostile') return 0.3;
    return 1;
  };

  // "Kofi tells Ana that he ..." when Kofi tells his own secret and the pronoun agrees with the verb.
  // In an event, that is when the sentence starts with the owner of the secret.
  const ownsSecret = (text, binding) => {
    const sentence = text.split(/(?<=[.!?]) /).find(x => x.includes('{S}')) ?? '{S}';
    return binding[sentence.match(/\{([A-Z])\}/)[1]] === secrets.find(s => s.id === binding.S).about;
  };
  const ownSecret = (text, a) => {
    const { subject } = cast.find(c => c.id === a).pronouns;
    return text.replace(new RegExp(`that ${names[a]} (\\S+)`), (match, verb) => {
      if (subject !== 'they') return `that ${subject} ${verb}`;
      const plural = { is: 'are', was: 'were', has: 'have' }[verb] ?? (/s$|^(still|never|once)$/.test(verb) ? null : verb);
      return plural ? `that they ${plural}` : match;
    });
  };

  // Tell the story
  plan.forEach(({ phase, label, tension: planned }, i) => {
    if (phase !== 'climax' && i > 0) advance(i - 1, phase, label);
    if (phase === 'climax') {
      const isLast = i === plan.length - 1;
      if (!isLast) { runScene('crisis', label, { twist: twistScenes.has(i), late: true }); return; }
      for (let guard = 0; guard < 6 && runScene('crisis', label, { mode: 'free' }); guard++);
      runScene('climax', label, { mode: 'climax' });
      return;
    }
    const doubled = stream(`double${i}`).chance(length.double);
    runScene(phase, label, { count: doubled ? 2 : 1, twist: twistScenes.has(i), target: planned, late: plan.filter((q, j) => j > i && q.phase === phase).length < 3 });
  });
  // A subplot can keep a thread open until it ends, so the two take turns.
  for (let guard = 0; guard < 16; guard++) {
    const closed = state.threads.size > 0 && runScene('resolution', 'Aftermath', { mode: 'close', count: 2 });
    if (!advance(plan.length, 'resolution', 'Aftermath') && !closed) break;
  }
  runScene('epilogue', 'Ending', { mode: 'epilogue' });

  plantClues(plants, scenes, stream('clues'));

  const seen = new Set([...story.key, ...scenes.flatMap(s => s.present)]);
  const plain = cast[0].traits.find(t => !t.includes(' '));
  const climax = scenes.flatMap(s => s.events).find(e => e.outcome);
  const premise = fill(conflict.premise, slots(Object.fromEntries(Object.entries(roles).filter(([v, id]) =>
    id && (v !== 'O' || story.mainObject) && (v !== 'S' || conflict.needs.includes('secret'))))));

  return {
    version,
    options: { ...options, seed },
    title: version < 11 ? oldTitle(stream('title'), { cast, objects, story, places, version })
      : makeTitle(stream('title'), bank.titles, { conflict, roles, cast, objects, story, scenes, year: world.year }),
    genre: { id: genre.id, label: genre.label, subgenre },
    world: { id: worldId, kind: world.kind, label: world.label, setting },
    structure: { id: structure.id, label: structure.label },
    conflict: { id: conflict.id, label: conflict.label },
    theme, about, tone, premise,
    narrator: stream('narrator').pick(things('narrators')),
    logline: `${article(plain ? `${plain} ${cast[0].job}` : cast[0].job)} in ${setting}. ${premise}`.replace(/^./, c => c.toUpperCase()),
    ending: climax?.outcome ?? null,
    cast: cast.filter(c => seen.has(c.id)),
    secrets, objects, places,
    subplots: story.arcs.map(({ id, label, family, binding, done }) => ({ id, label, family, characters: Object.values(binding), done })),
    scenes,
    openThreads: [...state.threads],
  };
}

// Whether a requested world fits a genre, or one of its subgenres. With no request, everything fits.
function suits(bank, worldId, genre, subgenre) {
  const world = bank.worlds[worldId];
  if (!world) return true;
  const allowed = bank.subgenreWorlds[subgenre] ?? [...genre.worlds, ...Object.keys(genre.kinds)];
  return allowed.includes(worldId) || allowed.includes(world.kind);
}

const suited = (list, test) => (list.some(test) ? list.filter(test) : list);

// A kind of world is chosen first, so that kinds with many worlds don't crowd out the others.
function pickWorld(bank, genre, subgenre, rng) {
  const pins = bank.subgenreWorlds[subgenre];
  const ids = (pins ?? genre.worlds).filter(id => bank.worlds[id]);
  const kinds = pins ? Object.fromEntries(pins.filter(k => !bank.worlds[k]).map(k => [k, 1])) : genre.kinds;
  const groups = Object.entries(kinds).map(([kind, weight]) => ({ weight, ids: Object.keys(bank.worlds).filter(id => bank.worlds[id].kind === kind) }));
  if (ids.length) groups.push({ weight: 1, ids });
  return rng.pick(rng.weighted(groups, g => g.weight).ids);
}

function makeCast(bank, world, conflict, size, stream) {
  const taken = new Set();
  const used = new Set();
  const role3 = conflict.third ?? { murder: 'victim', forbidden: 'beloved', missing: 'missing person' }[conflict.id];
  const origins = stream('origins');
  // Ages have their own stream because the plot depends on them, and rerolling
  // a character should not change the plot.
  const years = stream('ages');
  const ages = Array.from({ length: size }, () => years.int(18, 78));
  if (conflict.peers) ages[1] = Math.max(18, ages[0] + years.int(-6, 6));
  if (role3 === 'beloved' || conflict.love) ages[2] = Math.max(18, ages[0] + years.int(-6, 6));
  const support = stream('roles').sample(bank.supportRoles, size);
  // Most people in a real place have names from there. Elsewhere names come from anywhere.
  const local = bank.names.filter(n => world.origins?.includes(n.origin));
  return Array.from({ length: size }, (_, i) => {
    const rng = stream(`c${i}`);
    const people = local.length && rng.chance(0.85) ? rng.pick(local)
      : i < 2 ? rng.pick(bank.names) : rng.chance(0.4) ? origins.pick(bank.names) : rng.pick(bank.names);
    const [subject, object, possessive, reflexive] = rng.weighted(bank.pronouns, p => bank.pronounWeights[bank.pronouns.indexOf(p)]);
    // Nobody shares a detail with an earlier member of the cast.
    const own = name => {
      const text = rng.pick(bank[name].filter(x => !used.has(x)));
      used.add(text);
      return theirs(text, { subject, object, possessive }).replaceAll('{X}', first);
    };
    // First names in one plot start with different letters, so readers can tell people apart.
    const free = p => firstNames(p, subject).filter(f => !taken.has(initial(f)));
    let choices = free(people);
    while (!choices.length) choices = free(rng.pick(bank.names));
    const first = common(choices, rng);
    taken.add(initial(first));
    return {
      id: `c${i}`, first, last: lastName(common(people.last, rng), people.origin, subject), origin: people.origin,
      role: i === 0 ? 'protagonist' : i === 1 ? 'antagonist' : i === 2 && role3 ? role3 : support[i],
      pronouns: { subject, object, possessive, reflexive },
      age: ages[i],
      job: pickJob(bank.jobs, world, rng),
      traits: rng.sample(bank.traits, rng.int(2, 4)).map(pair => rng.pick(pair)),
      want: own('wants'), fear: own('fears'), habit: own('habits'), look: own('looks'), skill: own('skills'), speech: own('speech'),
      wound: own('wounds'), belief: own('beliefs'), line: own('lines'), tell: own('tells'), possession: own('possessions'), reputation: own('reputations'),
    };
  });
}

// The present day has far more jobs than one place can list. A field is chosen first, because some are much longer.
const pickJob = (fields, world, rng) => rng.pick(world.kind === 'present' && rng.chance(0.4) ? rng.pick(fields) : world.jobs);

const initial = name => name.normalize('NFD')[0];
const firstNames = ({ first }, subject) => (subject === 'they' ? [...first.any, ...first.she, ...first.he] : [...first[subject], ...first.any]);

// Name lists run from common to rare. This leans towards the common end and still reaches the rest.
const common = (list, rng) => list[Math.floor(list.length * rng.next() ** 2)];

// In some languages a woman's last name has its own ending.
const FEMININE = [
  [/^(Poland)$/, [[/([sc]k|dzk)i$/, '$1a']]],
  [/^(Russia|Ukraine|Belarus|Bulgaria|Kazakhstan|Kyrgyzstan|Uzbekistan|North Macedonia)$/, [[/([oe]v|ёv|in)$/, '$1a'], [/sk(iy?|yi?)$/, 'ska']]],
  [/^(Czech Republic|Slovakia)$/, [[/ý$/, 'á'], [/([^aeiouyáéíóúůýěo])$/, '$1ová'], [/a$/, 'ová']]],
];
function lastName(last, origin, subject) {
  const [, rules] = (subject === 'she' && FEMININE.find(([where]) => where.test(origin))) || [];
  const [from, to] = rules?.find(([from]) => from.test(last)) ?? [];
  return from ? last.replace(from, to) : last;
}

const theirs = (text, { subject, object, possessive }) => text.replaceAll('{their}', possessive).replaceAll('{them}', object).replaceAll('{they}', subject);

function makeSecrets(texts, conflict, cast, names, roles, state, rng) {
  const secrets = [];
  if (conflict.needs.includes('secret')) {
    const values = Object.fromEntries(Object.entries(roles).filter(([, id]) => names[id]).map(([v, id]) => [v, names[id]]));
    secrets.push({ id: 's0', main: true, about: conflict.id === 'murder' ? roles.B : roles.A, text: raw(rng.pick(texts[conflict.id]), values) });
  }
  const owners = rng.sample(cast.filter(c => state.available(c.id) && !secrets.some(s => s.about === c.id)), 2);
  const chosen = rng.sample(texts.other, owners.length);
  owners.forEach((c, i) => secrets.push({ id: `s${i + 1}`, main: false, about: c.id, text: raw(theirs(chosen[i], c.pronouns), { X: names[c.id] }) }));
  return secrets;
}

// Secrets sit inside sentences, so they keep their lower-case start.
const raw = (template, values) => template.replace(/\{(\w)\}/g, (_, v) => values[v]);

function planScenes(structure, total) {
  const counts = structure.phases.map(([, , share]) => Math.max(1, Math.round(total * share / 100)));
  return structure.phases.flatMap(([phase, label, , tension], i) => Array.from({ length: counts[i] }, () => ({ phase, label, tension })));
}

function placeTwists(plan, structure, count, rng) {
  const slots = new Set();
  const open = kind => plan.map((p, i) => i).filter(i => i > 0 && i < plan.length - 1 && !slots.has(i) && (!kind || plan[i].phase === kind));
  for (let i = 0; i < count; i++) {
    const wanted = open(structure.twists[i]);
    // Prefer the end of a phase, where a reversal changes what comes next.
    if (wanted.length) slots.add(rng.weighted(wanted, x => wanted.indexOf(x) + 1));
    else if (open('crisis').length) slots.add(rng.pick(open('crisis')));
    else if (open('rising').length) slots.add(rng.pick(open('rising')));
  }
  return slots;
}

// Put a clue for each twist into an earlier scene with the same people in it.
function plantClues(plants, scenes, rng) {
  for (const p of plants) {
    const named = [...p.text.matchAll(/\{([A-Z])\}/g)].map(m => p.values[m[1]]);
    const earlier = scenes.filter(s => s.n < p.scene && !s.clues.length);
    const shared = s => p.characters.filter(id => s.present.includes(id)).length;
    const best = Math.max(0, ...earlier.map(shared));
    if (!best) continue;
    const scene = rng.pick(earlier.filter(s => shared(s) === best));
    scene.clues.push({ text: fill(p.text, p.values), paysOff: p.scene, named });
  }
}

// The chance of an event, whoever it happens to.
const shareOf = (list, event) => list.reduce((a, c) => a + (c.event === event ? c.weight : 0), 0) / list.reduce((a, c) => a + c.weight, 0);

function alternatives(list, choice, slots, place) {
  const best = new Map();
  for (const c of list) if (!best.has(c.event.id) || best.get(c.event.id).weight < c.weight) best.set(c.event.id, c);
  best.delete(choice.event.id);
  return [...best.values()].sort((a, b) => b.weight - a.weight).slice(0, 6).map(c => ({
    key: c.key, family: c.event.family,
    share: shareOf(list, c.event),
    text: fill(c.event.text[0], { ...slots(c.binding), P: place }),
  }));
}

function oldTitle(rng, { cast, objects, story, places, version }) {
  const cap = s => s.replace(/(^|[ -])(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase()).replace(/(?<= )(Of|The|A|And|To|At|In|With|That|For)(?= )/g, m => m.toLowerCase());
  const place = places[0].replace(/^the /, '');
  const object = bare(objects[story.mainObject ? 0 : 1].text);
  // A long object, or one that already has an owner, makes a clumsy title.
  const owned = version < 10 || (!object.includes("'s") && object.split(' ').length <= 4);
  return cap(rng.pick([
    `the ${object}`, `the ${place}`, `what ${cast[0].first} knew`, `a stranger at the ${place}`, `the last of the ${cast[1].last}s`,
    `${cast[0].first} and ${cast[1].first}`, `night at the ${place}`, owned ? `the ${cast[0].job}'s ${object}` : `${cast[1].first}'s word`, `before the ${place}`,
  ]));
}

// Most titles are written for the main conflict. The rest name an object that the scenes keep coming back to, or the place where it all ends.
function makeTitle(rng, { conflicts, object, place, since }, { conflict, roles, cast, objects, story, scenes, year }) {
  const who = id => cast.find(c => c.id === id);
  const told = scenes.flatMap(s => s.events.map(e => e.text)).join(' ');
  const mentions = o => told.split(bare(o.text)).length - 1;
  const main = story.mainObject && objects.find(o => o.id === story.mainObject);
  const prop = main || [...objects].sort((a, b) => mentions(b) - mentions(a))[0];
  const short = !prop.text.includes("'s") && bare(prop.text).split(' ').length <= 4;
  const values = {
    ...Object.fromEntries(['A', 'B', 'C', 'V'].filter(v => who(roles[v])).map(v => [v, who(roles[v]).first])),
    AL: who(roles.A).last, BL: who(roles.B).last,
    ...(short && { O: bare(prop.text) }),
    P: (scenes.find(s => s.events.some(e => e.outcome)) ?? scenes.at(-1)).place,
  };
  const make = list => list.filter(t => !(since[t] > year) && [...t.matchAll(/\{(\w+)\}/g)].every(([, v]) => values[v]))
    .map(t => [t.replace(/\{(\w+)\}/g, (_, v) => values[v]), t.includes('{') ? 2.5 : 1]).filter(([t]) => t.length <= 60);
  const pools = [[conflicts[conflict.id], 0.84], [object, short && !main && mentions(prop) > 1 ? 0.1 : 0], [place, 0.06]];
  // One with this story's own names in it is less likely to come up twice.
  return titleCase(rng.weighted(make(rng.weighted(pools, p => p[1])[0]), t => t[1])[0]);
}

const SMALL = /^(a|an|the|and|but|or|nor|for|of|to|at|in|on|by|with|from|into|as)$/;
const titleCase = text => text.split(' ').map((w, i, all) => {
  const joined = i > 0 && i < all.length - 1 && !/[.?!:]$/.test(all[i - 1]) && SMALL.test(w);
  return joined ? w : w.replace(/(^|-)(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
}).join(' ');
