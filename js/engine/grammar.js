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
    return { ...e, phases: e.phases ?? ['setup', 'rising', 'crisis'], requires, effects, opens, closes, vars: [...vars], exempt };
  });
}

// A move is an event between a speaker {A} and a listener {B}. It can depend on an open thread without closing it.
export const compileMoves = moves => compileEvents(moves.map(m => ({ ...m, text: [m.text], closes: m.thread ? [m.thread] : [] })))
  .map(m => ({ ...m, specific: m.requires.length + m.closes.length > 0 }));

// Every way to assign characters, secrets and objects to an event's slots. Slots in fixed are already taken.
export function bindings(event, state, story, fixed = {}) {
  const out = [];
  const checksAt = event.vars.map((_, i) => {
    const bound = new Set(event.vars.slice(0, i + 1));
    const ready = p => p.args.every(a => bound.has(a)) && p.args.includes(event.vars[i]);
    return { requires: event.requires.filter(ready), closes: event.closes.filter(ready) };
  });
  const step = (i, binding) => {
    if (i === event.vars.length) { out.push({ ...binding }); return; }
    const v = event.vars[i];
    const pool = isSecret(v) ? story.secrets : isObject(v) ? story.objects : story.cast;
    for (const { id } of pool) {
      if (fixed[v] && fixed[v] !== id) continue;
      if (isCharacter(v)) {
        if (Object.values(binding).includes(id) || (!fixed[v] && Object.values(fixed).includes(id))) continue;
        if (event.exempt[v]) {
          if (event.exempt[v] !== 'dead' && state.has(`dead(${id})`)) continue;
        } else if (!state.available(id)) continue;
      }
      binding[v] = id;
      const { requires, closes } = checksAt[i];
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
const ODD = 0.12;
const SYMMETRIC = ['romance', 'rift'];

// Rules that protect the main conflict until the climax settles it.
export function allowed(event, binding, state, story, phase) {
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

export const candidateKey = (event, binding) =>
  `${event.id}|${event.vars.map(v => `${v}=${binding[v]}`).join(',')}`;

// ctx: phase, last family, used counts, families (their weights), chaos (0 to 1), rare (0 to 1), target tension, filter
export function candidates(events, state, story, ctx) {
  const out = [];
  for (const event of events) {
    if (!event.phases.includes(ctx.phase) && !ctx.anyPhase) continue;
    if (event.conflict && (event.conflict !== ctx.conflict || story.settled)) continue;
    if (ctx.filter && !ctx.filter(event)) continue;
    const used = ctx.used[event.id] ?? 0;
    if (event.conflict && used) continue;
    if (used >= 2 && !event.closes.length) continue;
    if (event.opens.length && !event.closes.length && state.threads.size >= story.maxThreads) continue;

    const genre = ctx.families[event.family] ?? 1;
    if (genre === 0) continue;
    const options = bindings(event, state, story).filter(b =>
      allowed(event, b, state, story, ctx.phase) && (!ctx.bindingFilter || ctx.bindingFilter(event, b)));
    if (!options.length) continue;

    const transition = ctx.transitions[ctx.last]?.[event.family] ?? 0.7;
    const tension = Math.exp(-Math.abs(event.tension - ctx.target));
    const closing = event.closes.length ? { setup: 0.4, rising: 0.9, crisis: 1.8 }[ctx.phase] ?? 1 : 1;
    const novelty = 0.12 ** used;
    const outcome = event.outcome ? ctx.endings[event.outcome] ?? 1 : 1;
    const raw = genre * transition * tension * (event.conflict ? 7 : 1) * closing * novelty * outcome * (event.odd ? ODD : 1);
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
