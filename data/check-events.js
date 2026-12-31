// Check event files against data/EVENTS.md: node data/check-events.js [file ...]
import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';

const here = new URL('.', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, here), 'utf8'));
const all = readdirSync(new URL('events/', here)).filter(f => f.endsWith('.json'));
const args = process.argv.slice(2).map(f => basename(f));
const extra = ['arcs.json', 'moves.json'];
const wanted = args.length ? args.filter(f => !extra.includes(f)) : all;
const codes = read('rarity.json');
const genreIds = read('genres.json').genres.map(g => g.id);
const { transitions } = read('grammar.json');
const FAMILIES = [...Object.keys(transitions).filter(k => k !== 'start'), 'climax', 'epilogue'];
const PHASES = ['setup', 'rising', 'crisis', 'resolution', 'climax', 'epilogue'];
const KINDS = ['present', 'historical', 'fantasy', 'future', 'mythic'];
const FACTS = 'trusts loves resents suspects owes kin elder protagonist antagonist hurt scarred captive away offstage dead gone missing about knows public has unowned mainObject mainSecret victim beloved destroyed'.split(' ');
const KEYS = 'id family code tension genres kinds from odd phases conflict outcome requires effects opens closes text plant'.split(' ');
const PATTERN = /^[!-]?(\w+)\(([A-Z](?:,[A-Z])*)\)$/;
const name = p => PATTERN.exec(p)?.[1];

const bank = new Map(all.map(f => [f, read(`events/${f}`)]));
const counts = new Map();
for (const list of bank.values()) for (const e of list) counts.set(e.id, (counts.get(e.id) ?? 0) + 1);

// Whether an event can close a thread for certain, wherever the opening event can happen.
const covers = (closer, opener) => !closer.requires?.length && ['crisis', 'resolution'].every(p => closer.phases?.includes(p)) &&
  (!closer.genres || opener.genres?.every(g => closer.genres.includes(g))) && !closer.kinds && !closer.from && !closer.odd;
const SETTLED = ['captivity', 'absence', 'theft', 'murder', 'forbidden', 'disappearance', 'rivalry', 'imposture', 'tyranny', 'catastrophe', 'inheritance', 'hunt'];
const everything = [...bank.values()].flat();

let problems = 0;
for (const file of wanted) {
  const list = bank.get(file);
  const report = (e, text) => { problems++; console.log(`${file} ${e.id}: ${text}`); };
  const texts = new Set();
  for (const e of list) {
    for (const k of Object.keys(e)) if (!KEYS.includes(k)) report(e, `unknown key ${k}`);
    if (counts.get(e.id) > 1) report(e, 'id used twice');
    if (!FAMILIES.includes(e.family)) report(e, `family ${e.family}`);
    if (e.code && !(e.code in codes)) report(e, `code ${e.code}`);
    if (!e.code && !e.conflict && !['climax', 'epilogue'].includes(e.family)) report(e, 'no code');
    if (!(e.tension >= 0 && e.tension <= 3)) report(e, `tension ${e.tension}`);
    for (const g of e.genres ?? []) if (!genreIds.includes(g)) report(e, `genre ${g}`);
    for (const k of e.kinds ?? []) if (!KINDS.includes(k)) report(e, `kind ${k}`);
    for (const p of e.phases ?? []) if (!PHASES.includes(p)) report(e, `phase ${p}`);
    if (e.phases?.includes('resolution') && !e.closes?.length) report(e, 'in the resolution, but closes nothing');
    if (file !== 'core.json' && e.closes?.length && e.opens?.length && e.family !== 'twist' && !e.effects?.some(p => name(p) === 'dead')) report(e, 'closes and opens');

    const conditions = [...(e.requires ?? []), ...(e.effects ?? [])];
    for (const p of [...conditions, ...(e.opens ?? []), ...(e.closes ?? [])]) if (!PATTERN.test(p)) report(e, `bad pattern ${p}`);
    for (const p of conditions) if (!FACTS.includes(name(p))) report(e, `unknown fact ${p}`);
    for (const t of e.opens ?? []) {
      if (!SETTLED.includes(name(t)) && !everything.some(c => c.closes?.some(x => name(x) === name(t)) && covers(c, e))) report(e, `no sure way to close ${t}`);
    }
    for (const t of e.closes ?? []) if (!SETTLED.includes(name(t)) && !everything.some(o => o.opens?.some(x => name(x) === name(t)))) report(e, `nothing opens ${t}`);
    const used = new Set([...conditions, ...(e.opens ?? []), ...(e.closes ?? [])].flatMap(p => PATTERN.exec(p)?.[2].split(',') ?? []));
    if (file === 'core.json') continue;

    if (e.text.length < 3) report(e, `${e.text.length} texts`);
    const slots = t => new Set([...t.matchAll(/\{(\w)(?:\.bare)?\}/g)].map(m => m[1]).filter(v => v !== 'P'));
    const first = slots(e.text[0]);
    for (const t of e.text) {
      const n = t.split(/\s+/).length;
      if (n < 7 || n > 45) report(e, `${n} words: ${t}`);
      if (texts.has(t)) report(e, `repeated text: ${t}`);
      texts.add(t);
      if (/\b(he|she|him|her|his|hers|himself|herself)\b/i.test(t)) report(e, `pronoun: ${t}`);
      if ([...slots(t)].sort().join() !== [...first].sort().join()) report(e, `variants use different slots: ${t}`);
      if (/\{(?![A-Z](\.bare)?\})/.test(t)) report(e, `bad slot: ${t}`);
      if (/\bthe \{(O|P)\}/i.test(t)) report(e, `"the" before a slot that has it: ${t}`);
      if (/that \{S\}/.test(t)) report(e, `"that" before {S}, which has it: ${t}`);
    }
    for (const v of used) if (!first.has(v)) report(e, `${v} is in the conditions but not in the text`);
    if (first.has('S') && !conditions.some(p => /^(about|knows)\(/.test(p)) && !e.closes?.length) report(e, '{S} without about or knows');
    if (first.has('O') && !conditions.some(p => /^(has|unowned|mainObject)\(/.test(p))) report(e, '{O} without has or unowned');
    if (e.family === 'twist') {
      if (!e.code?.startsWith('twist:')) report(e, 'a twist needs a twist: code');
      if (!(e.plant?.length >= 2)) report(e, 'a twist needs 2 clues');
      for (const t of e.plant ?? []) for (const v of slots(t)) if (!first.has(v)) report(e, `clue uses ${v}, which the twist lacks`);
    }
  }
  const n = f => list.filter(f).length;
  console.log(`${file}: ${list.length} events, ${n(e => e.requires?.length)} with conditions, ${n(e => e.odd)} odd, ${n(e => e.tension <= 1)} calm, ${n(e => e.tension >= 2)} tense`);
}

const PRONOUN = /\b(he|she|him|her|his|hers|himself|herself)\b/i;
const slotsIn = t => [...t.matchAll(/\{(\w)(?:\.bare)?\}/g)].map(m => m[1]);
const checkFacts = (list, report, vars) => {
  for (const p of list) {
    if (!PATTERN.test(p)) report(`bad pattern ${p}`);
    else if (!FACTS.includes(name(p))) report(`unknown fact ${p}`);
    else for (const v of PATTERN.exec(p)[2].split(',')) if (!vars.includes(v)) report(`${v} is not one of ${vars.join(', ')}: ${p}`);
  }
};

if (!args.length || args.includes('arcs.json')) {
  const arcs = read('arcs.json');
  const ids = new Set();
  const texts = new Set();
  for (const a of arcs) {
    const report = text => { problems++; console.log(`arcs.json ${a.id}: ${text}`); };
    if (ids.has(a.id)) report('id used twice');
    ids.add(a.id);
    if (!FAMILIES.includes(a.family)) report(`family ${a.family}`);
    const steps = [...a.beats, ...a.endings];
    const vars = [...new Set(steps.flatMap(s => s.text).flatMap(slotsIn))];
    if (vars.some(v => !'XYZ'.includes(v)) || vars.length < 2) report(`slots ${vars}`);
    if (a.beats.length < 3 || a.beats.length > 5) report(`${a.beats.length} beats`);
    if (a.endings.length < 2) report('needs 2 endings');
    if (!a.endings.some(e => !e.requires?.length)) report('every ending has conditions');
    if (a.beats.some(b => b.requires)) report('a beat has conditions');
    checkFacts([...a.requires ?? [], ...steps.flatMap(s => [...s.requires ?? [], ...s.effects ?? []])], report, vars);
    for (const p of a.guard ?? []) if (!PATTERN.test(p)) report(`bad guard ${p}`);
    for (const s of steps) {
      if (!(s.tension >= 0 && s.tension <= 3)) report(`tension ${s.tension}`);
      if (s.text.length < 2) report('needs 2 texts');
      if ((s.effects ?? []).some(p => ['dead', 'gone', 'captive', 'away', 'offstage', 'missing'].includes(name(p)))) report('takes someone out of the plot');
      for (const t of s.text) {
        const n = t.split(/\s+/).length;
        if (n < 7 || n > 45) report(`${n} words: ${t}`);
        if (PRONOUN.test(t)) report(`pronoun: ${t}`);
        if (texts.has(t)) report(`repeated text: ${t}`);
        texts.add(t);
      }
    }
  }
  console.log(`arcs.json: ${arcs.length} subplots, ${arcs.flatMap(a => [...a.beats, ...a.endings]).length} steps`);
}

if (!args.length || args.includes('moves.json')) {
  const { acts, moves } = read('moves.json');
  const ids = new Set();
  const texts = new Set();
  for (const m of moves) {
    const report = text => { problems++; console.log(`moves.json ${m.id}: ${text}`); };
    if (ids.has(m.id)) report('id used twice');
    ids.add(m.id);
    if (!acts[m.act]) report(`act ${m.act}`);
    const vars = [...new Set(['A', 'B', ...slotsIn(m.text)])];
    checkFacts([...m.requires ?? [], ...m.effects ?? []], report, vars);
    if (m.thread && !PATTERN.test(m.thread)) report(`bad thread ${m.thread}`);
    else if (m.thread && !SETTLED.includes(name(m.thread)) && !everything.some(e => e.opens?.some(x => name(x) === name(m.thread)))) report(`nothing opens ${m.thread}`);
    for (const v of ['C', 'S', 'O']) if (vars.includes(v) && ![...m.requires ?? [], m.thread ?? ''].some(p => PATTERN.exec(p)?.[2].split(',').includes(v))) report(`{${v}} without a condition`);
    if (PRONOUN.test(m.text)) report('pronoun');
    if (m.text.split(/\s+/).length > 26) report('too long');
    if (texts.has(m.text)) report('repeated text');
    texts.add(m.text);
  }
  for (const act of Object.keys(acts)) if (!moves.some(m => m.act === act && !m.requires && !m.thread) && act !== 'reveal') problems++, console.log(`moves.json: ${act} has no move that always fits`);
  console.log(`moves.json: ${moves.length} moves, ${moves.filter(m => m.requires || m.thread).length} with conditions, ${moves.filter(m => m.effects).length} with effects`);
}
console.log(`${problems} problems`);
process.exitCode = problems ? 1 : 0;
