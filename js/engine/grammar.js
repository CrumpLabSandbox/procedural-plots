// Finds the events that can happen in a given state, and weights them.
import { parse, ground, UNAVAILABLE } from './state.js';

const isSecret = v => v[0] === 'S';
const isObject = v => v[0] === 'O';
const isCharacter = v => !isSecret(v) && !isObject(v);

export function compileEvents(events) {
  return events.map(e => {
    const requires = (e.requires ?? []).map(parse);
    const effects = (e.effects ?? []).map(parse);
    const opens = (e.opens ?? []).map(parse);
    const closes = (e.closes ?? []).map(parse);
    const vars = new Set();
    for (const p of [...requires, ...effects, ...opens, ...closes]) p.args.forEach(a => vars.add(a));
    for (const t of [...e.text, ...(e.plant ?? [])]) {
      for (const m of t.matchAll(/\{([A-Z])[}.]/g)) if (m[1] !== 'P') vars.add(m[1]);
    }
    // Characters must be present unless the event is about their absence.
    const exempt = {};
    for (const p of requires) {
      if (!p.neg && UNAVAILABLE.includes(p.name)) exempt[p.args[0]] = p.name;
      if (!p.neg && p.name === 'victim') exempt[p.args[0]] = 'dead';
    }
    // Each condition is checked as soon as the slots it mentions are filled.
    const slots = [...vars];
    const checksAt = slots.map((v, i) => {
      const ready = p => p.args.includes(v) && p.args.every(a => slots.indexOf(a) <= i);
      return { requires: requires.filter(ready), closes: closes.filter(ready) };
    });
    // The corpus counts plain codes, so "twist:culprit+escape" counts as a twist.
    const kind = e.code?.split(/[:+]/)[0];
    return { ...e, kind, phases: e.phases ?? ['setup', 'rising', 'crisis'], requires, effects, opens, closes, vars: slots, checksAt, exempt };
  });
}

// A move is an event between a speaker {A} and a listener {B}. It can depend on an open thread without closing it.
export const compileMoves = moves => compileEvents(moves.map(m => ({ ...m, text: [m.text], closes: m.thread ? [m.thread] : [] })))
  .map(m => ({ ...m, details: [...m.text[0].matchAll(/\{([A-Z])\.(\w+)\}/g)].filter(x => x[2] !== 'bare').map(x => [x[1], x[2]]), specific: m.closes.length > 0 || m.requires.some(p => !p.neg && p.name !== 'elder') }));

// A subplot is a chain of beats with fixed characters, then one of several endings.
export const compileArcs = arcs => arcs.map(arc => {
  const step = (list, name) => compileEvents(list.map((s, i) => ({ ...s, id: `arc.${arc.id}.${name}${i + 1}`, family: arc.family, code: arc.code })));
  const beats = step(arc.beats, 'beat');
  const endings = step(arc.endings, 'ending');
  const [casting] = compileEvents([{ ...arc, text: [...arc.beats, ...arc.endings].flatMap(s => s.text) }]);
  return { ...casting, guard: (arc.guard ?? []).map(parse), beats, endings };
});

// Leaves out events that need a kind of fact or thread that nobody has, before trying any characters.
export function possible(events, state) {
  const kinds = set => new Set(Array.from(set, f => f.slice(0, f.indexOf('('))));
  const facts = kinds(state.facts);
  const threads = kinds(state.threads);
  return events.filter(e => e.requires.every(p => p.neg || facts.has(p.name)) && e.closes.every(p => threads.has(p.name)));
}

// Every way to assign characters, secrets and objects to an event's slots. Slots in fixed are already taken.
export function bindings(event, state, story, fixed = {}) {
  const out = [];
  const taken = Object.values(fixed);
  const step = (i, binding) => {
    if (i === event.vars.length) { out.push({ ...binding }); return; }
    const v = event.vars[i];
    const { requires, closes } = event.checksAt[i];
    const pool = isSecret(v) ? story.secrets : isObject(v) ? story.objects : story.cast;
    for (const { id } of pool) {
      if (fixed[v] && fixed[v] !== id) continue;
      if (isCharacter(v)) {
        if (!fixed[v] && taken.includes(id)) continue;
        let twice = false;
        for (let j = 0; j < i; j++) if (binding[event.vars[j]] === id) twice = true;
        if (twice) continue;
        if (event.exempt[v]) {
          if (event.exempt[v] !== 'dead' && state.has(`dead(${id})`)) continue;
        } else if (!state.available(id)) continue;
      }
      binding[v] = id;
      if (requires.every(p => state.has(ground(p, binding)) !== p.neg) &&
          closes.every(p => state.threads.has(ground(p, binding)))) step(i + 1, binding);
      delete binding[v];
    }
  };
  step(0, {});
  return out;
}

const PLOT_ARMOUR = ['dead', 'gone'];
const RARE_BOOST = 300;
const ODD = 0.05;
const GENRE = 7;
const CORPUS_POWER = 0.5;
const CORPUS_LIMIT = 2;
const THEME_POWER = 1.2;
const OBJECT = 7;
const SECRET = 2.5;
const SYMMETRIC = ['romance', 'rift'];

// Rules that protect the main conflict until the climax settles it.
export function allowed(event, binding, state, story, phase) {
  // Nor may anything spoil a subplot that is still running.
  for (const arc of story.arcs) {
    if (arc.done) continue;
    if (event.effects.some(p => !p.neg && PLOT_ARMOUR.includes(p.name) && Object.values(arc.binding).includes(binding[p.args[0]]))) return false;
    // By the resolution, closing the main story's threads matters more.
    if (phase !== 'resolution' && [...event.effects, ...event.opens].some(p => arc.guard.includes((p.neg ? '-' : '') + ground(p, binding)))) return false;
  }
  for (const p of event.effects) {
    if (p.neg) continue;
    const fact = ground(p, binding);
    if (!story.settled && phase !== 'climax') {
      if (PLOT_ARMOUR.includes(p.name) && story.key.includes(binding[p.args[0]])) return false;
      if (p.name === 'has' && binding[p.args[1]] === story.mainObject) return false;
      if (story.guard.includes(fact)) return false;
    }
    if (story.settled && PLOT_ARMOUR.includes(p.name) && binding[p.args[0]] === story.protagonist) return false;
  }
  for (const p of event.opens) {
    const thread = ground(p, binding);
    if (state.threads.has(thread)) return false;
    if (SYMMETRIC.includes(p.name)) {
      const [a, b] = p.args.map(x => binding[x]);
      if (state.threads.has(`${p.name}(${b},${a})`)) return false;
    }
  }
  return true;
}

// How well an event fits what the corpus does here. The limit keeps common patterns from taking over.
const corpusFit = (kind, rows) => {
  const lift = rows.reduce((product, row) => product * (row[kind] ?? 1), 1) ** CORPUS_POWER;
  return Math.min(CORPUS_LIMIT, Math.max(1 / CORPUS_LIMIT, lift));
};

// The theme favours its own kinds of event. A theme that joins two takes the average of their pulls.
const themeFit = (kind, rows) => (rows?.length ? rows.reduce((product, row) => product * (row[kind] ?? 1), 1) ** (THEME_POWER / rows.length) : 1);

// Objects and secrets belong in the story, not only on the page that lists them.
const propFit = event => Math.max(event.vars.includes('O') ? OBJECT : 1, event.vars.includes('S') ? SECRET : 1);

export const candidateKey = (event, binding) =>
  `${event.id}|${event.vars.map(v => `${v}=${binding[v]}`).join(',')}`;

// ctx: phase, last family, used counts, families (their weights), chaos (0 to 1), rare (0 to 1), corpus (rows of weights), theme (rows of weights), target tension, filter
export function candidates(events, state, story, ctx) {
  const out = [];
  for (const event of possible(events, state)) {
    if (!event.phases.includes(ctx.phase) && !ctx.anyPhase) continue;
    if (event.conflict && (event.conflict !== ctx.conflict || story.settled)) continue;
    if (ctx.filter && !ctx.filter(event)) continue;
    const used = ctx.used[event.id] ?? 0;
    if ((event.conflict || event.family === 'twist') && used) continue;
    if (used && !event.closes.length) continue;
    if (event.opens.length && !event.closes.length && state.threads.size >= story.maxThreads) continue;

    // A genre can ban a family of events, but not one written for that genre, nor the ending of something already begun.
    const floor = event.genres ? 0.5 : event.closes.length && ctx.phase === 'resolution' ? 0.05 : 0;
    const genre = Math.max(ctx.families[event.family] ?? 1, floor);
    if (genre === 0) continue;
    const options = bindings(event, state, story).filter(b =>
      allowed(event, b, state, story, ctx.phase) && (!ctx.bindingFilter || ctx.bindingFilter(event, b)));
    if (!options.length) continue;

    const transition = ctx.transitions[ctx.last]?.[event.family] ?? 0.7;
    const tension = Math.exp(-Math.abs(event.tension - ctx.target));
    const closing = event.closes.length ? { setup: 0.4, rising: 0.9, crisis: 1.8 }[ctx.phase] ?? 1 : 1;
    const novelty = 0.12 ** used;
    const outcome = event.outcome ? ctx.endings[event.outcome] ?? 1 : 1;
    const raw = genre * transition * tension * (event.conflict ? (ctx.props ? 12 : 7) : 1) * closing * novelty * outcome * corpusFit(event.kind, ctx.corpus) * themeFit(event.kind, ctx.theme) * (event.odd ? ODD : 1) * (event.genres ? GENRE : 1) * (ctx.props ? propFit(event) : 1);
    // Events that are uncommon in the corpus gain weight as rare goes up. At 0 nothing changes.
    const boost = RARE_BOOST ** (ctx.rare * (event.rarity ?? 0));
    const weight = Math.max(raw, 1e-9) ** (1.6 - 1.3 * ctx.chaos) * boost;

    // Focus: bindings with the protagonist or antagonist are favoured.
    const focus = options.map(b => {
      const ids = Object.values(b);
      return (ids.includes(story.protagonist) ? 2.5 : 1) * (ids.includes(story.antagonist) ? 1.4 : 1);
    });
    const total = focus.reduce((a, b) => a + b, 0);
    options.forEach((binding, i) => out.push({
      event, binding, weight: weight * focus[i] / total, key: candidateKey(event, binding),
    }));
  }
  return out;
}
