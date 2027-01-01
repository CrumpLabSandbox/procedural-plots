import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PARTS, DICE, STYLE_FILES, prepareStyle, rollStyle, styleJson, countStyles, contrast } from '../js/engine/style.js';

const prepared = prepareStyle(Object.fromEntries(STYLE_FILES.map(f => [f, JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))])));
const { bank, links } = prepared;
const roll = options => rollStyle(prepared, options);
const films = Array.from({ length: 1500 }, (_, i) => roll({ seed: `s${i}` }));
const numeric = d => 'min' in d;
const lists = DICE.filter(d => !numeric(d));
const allows = (limit, v) => !limit || (typeof v === 'number' ? v >= limit[0] && v <= limit[1] : Array.isArray(limit) ? limit.includes(v.id) : !limit.not.includes(v.id));
const obeys = f => { for (const d of lists) if (d.id !== 'second') for (const [other, limit] of Object.entries(f.choices[d.id]?.limits ?? {})) if (f.choices[other] != null) assert.ok(allows(limit, f.choices[other]), `${f.seed}: ${f.choices[d.id].id} with ${other} ${f.choices[other].id ?? f.choices[other]}`); };

test('the banks are complete and their ids are unique', () => {
  for (const d of lists) {
    assert.equal(new Set(bank[d.id].map(e => e.id)).size, bank[d.id].length, d.id);
    for (const e of bank[d.id]) {
      assert.ok(e.label && e.id, `${d.id} ${e.id}`);
      if (d.id !== 'tradition') assert.ok(e.say, `${d.id} ${e.id} has no description`);
      for (const [other, limit] of Object.entries(e.limits ?? {})) {
        const target = DICE.find(x => x.id === other);
        assert.ok(target, `${e.id} limits ${other}`);
        if (!numeric(target)) for (const id of limit.not ?? limit) assert.ok(bank[other].some(x => x.id === id), `${e.id}: no ${other} called ${id}`);
      }
    }
  }
  for (const e of bank.medium) assert.ok(e.family, e.id);
  for (const e of bank.ratio) assert.equal(typeof e.ratio, 'number', e.id);
});

test('a seed always gives the same style, and it survives JSON', () => {
  for (const f of films.slice(0, 50)) {
    assert.deepEqual(roll({ seed: f.seed }), f);
    const out = styleJson(f, 'https://example.org/');
    assert.deepEqual(JSON.parse(JSON.stringify(out)), out);
    assert.ok(out.inTheStyleOf.length >= 2);
    for (const p of PARTS.slice(1)) assert.ok(Object.keys(out[p.id]).length, p.id);
  }
});

test('limits hold, numbers stay in range and names don\'t repeat', () => {
  for (const f of films) {
    obeys(f);
    for (const d of DICE.filter(numeric)) if (f.choices[d.id] != null) assert.ok(f.choices[d.id] >= d.min && f.choices[d.id] <= d.max, `${d.id} ${f.choices[d.id]}`);
    const names = PARTS[0].dice.map(d => f.choices[d.id]?.label).filter(Boolean);
    assert.equal(new Set(names).size, names.length);
    assert.notEqual(f.choices.second?.id, f.choices.medium.id);
    assert.equal(Boolean(f.choices.mix), Boolean(f.choices.second));
    const leads = Object.values(f.leads).filter(Boolean);
    assert.equal(new Set(leads).size, leads.length);
  }
});

test('palettes are real colours that can be told apart', () => {
  for (const f of films) {
    const [ground] = f.palette;
    for (const p of f.palette) assert.match(p.hex, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(ground.hex, f.palette.find(p => p.role === 'line').hex) >= 4.5, f.seed);
    for (const p of f.palette.filter(p => p.role.startsWith('accent'))) assert.ok(contrast(ground.hex, p.hex) >= 1.8, f.seed);
  }
});

test('locks hold and a reroll changes only its own die and what depends on it', () => {
  const near = id => new Set([id, ...links.filter(l => l.includes(id)).flat()]);
  for (const f of films.slice(0, 40)) for (const d of DICE) {
    const now = f.choices[d.id];
    if (now == null) continue;
    const kept = roll({ seed: `${f.seed}x`, picks: { [d.id]: now.id ?? now } });
    const applies = !d.when || d.when(kept.choices);
    if (applies) assert.deepEqual(kept.choices[d.id], now, `${f.seed} ${d.id}`);
    const again = roll({ seed: f.seed, rolls: { [d.id]: 1 } });
    if (!numeric(d) && near(d.id).size === 1) assert.notEqual(again.choices[d.id]?.id, now.id, `${f.seed} ${d.id}`);
    if (['director', 'angle', 'rule', 'world', 'shape'].includes(d.id)) {
      const changed = DICE.filter(x => (again.choices[x.id]?.id ?? again.choices[x.id]) !== (f.choices[x.id]?.id ?? f.choices[x.id])).map(x => x.id);
      assert.ok(changed.every(id => near(d.id).has(id)), `${f.seed} ${d.id}: ${changed}`);
    }
  }
});

test('any mixture of locks gives a valid style, and the newest lock wins', () => {
  films.slice(0, 400).forEach((f, i) => {
    const other = films[i + 400];
    const entries = DICE.filter((d, k) => (i + k) % 3 && (k % 2 ? f : other).choices[d.id] != null).map((d, k) => { const v = (k % 2 ? f : other).choices[d.id] ?? f.choices[d.id] ?? other.choices[d.id]; return [d.id, v.id ?? v]; });
    const g = roll({ seed: 'z', picks: Object.fromEntries(entries.reverse()) });
    obeys(g);
    for (const d of lists) if (!d.chance && !d.when) assert.ok(g.choices[d.id], `${d.id} is missing`);
    assert.equal(g.picks[entries[0][0]], entries[0][1]);
  });
  assert.deepEqual(roll({ picks: { medium: 'nothing', nonsense: 'x', hue: 'blue', mm: '' } }).picks, {});
  assert.equal(roll({ picks: { game: 'none' }, rolls: { game: 2 } }).choices.game, undefined);
});

test('every choice can be none, and then it is left out and limits nothing', () => {
  for (const d of DICE) for (let i = 0; i < 12; i++) {
    const base = d.id === 'mix' ? { second: 'clay', medium: 'oil' } : ['manner', 'tempo'].includes(d.id) ? { music: 'piano' } : d.id === 'hue' ? { scheme: 'onehue' } : {};
    const f = roll({ seed: `n${i}`, picks: { [d.id]: 'none', ...base } });
    const out = styleJson(f);
    obeys(f);
    assert.equal(f.picks[d.id], 'none');
    if (bank[d.id]?.some(e => e.id === 'none')) { assert.equal(f.choices[d.id].id, 'none'); continue; }
    assert.equal(f.choices[d.id], undefined, d.id);
    assert.ok(out.none.includes(d.label), d.id);
    assert.equal(out[d.part]?.[d.id], undefined);
    assert.equal(Boolean(out.palette), !['scheme', 'strength', 'ground', 'hue'].includes(d.id));
  }
  const blank = styleJson(roll({ picks: Object.fromEntries(DICE.map(d => [d.id, 'none'])) }));
  assert.deepEqual([blank.inTheStyleOf, blank.palette, Object.keys(blank.sound)], [[], undefined, ['narration', 'dialogue', 'music']]);
  for (let i = 0; i < 200; i++) assert.deepEqual(films[i].none, []);
});

test('every entry can be reached', () => {
  for (const d of lists) {
    const base = d.id === 'mix' ? { second: 'clay', medium: 'oil' } : d.id === 'manner' ? { music: 'piano' } : {};
    for (const e of bank[d.id]) assert.equal(roll({ picks: { [d.id]: e.id, ...base } }).choices[d.id].id, e.id, `${d.id} ${e.id}`);
  }
});

test('the count matches a full listing of a small bank', () => {
  const small = { bank: Object.fromEntries(Object.entries(bank).map(([k, v]) => [k, v.slice(0, 1)])), links };
  small.bank.medium = bank.medium.filter(e => ['oil', 'blueprint', 'print', 'neon', 'pinscreen'].includes(e.id));
  for (const k of ['scheme', 'strength', 'ground', 'plan', 'lighting']) small.bank[k] = bank[k];
  const keys = ['medium', 'scheme', 'strength', 'ground', 'plan', 'lighting'];
  let total = 0;
  const walk = (i, f) => {
    if (i === keys.length) { total++; return; }
    for (const e of small.bank[keys[i]]) if (Object.entries(f).every(([k, x]) => allows(e.limits?.[k], x) && allows(x.limits?.[keys[i]], e))) walk(i + 1, { ...f, [keys[i]]: e });
  };
  walk(0, {});
  // The other dice: 4 with a 1 in 1 or nothing, and a second medium with one way to mix it.
  const optional = PARTS[0].dice.filter(d => d.chance).length;
  assert.equal(countStyles(small), BigInt(total) * 2n ** BigInt(optional) * 5n);
  assert.ok(countStyles(prepared, { heard: true }) > countStyles(prepared));
});

test('the frame is 16:9 until somebody locks or rerolls it', () => {
  for (const f of films) assert.equal(f.choices.ratio.label, '16:9');
  const seen = bank.ratio.map((_, i) => roll({ seed: 'r', rolls: { ratio: i } }).choices.ratio.id);
  assert.equal(new Set(seen).size, bank.ratio.length);
  assert.equal(roll({ picks: { ratio: 'square' } }).choices.ratio.id, 'square');
  assert.equal(roll({ picks: { ratio: 'none' } }).choices.ratio, undefined);
});
