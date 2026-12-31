import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBank } from '../js/engine/load-node.js';
import { generate } from '../js/engine/generate.js';

const bank = loadBank();
const SEEDS = Number(process.env.SEEDS ?? 1000);
const lengths = ['short', 'standard', 'long'];
const plots = Array.from({ length: SEEDS }, (_, i) => generate(bank, { seed: `t${i}`, length: lengths[i % 3], chaos: (i % 5) / 4 }));

const each = check => plots.forEach(p => {
  try { check(p); } catch (e) { e.message = `seed ${p.options.seed} (${p.conflict.id}, ${p.options.length}): ${e.message}`; throw e; }
});

test('every plot settles its main conflict and closes its threads', () => each(p => {
  assert.ok(p.ending, 'no climax');
  assert.deepEqual(p.openThreads, []);
  assert.equal(p.scenes.at(-1).phase, 'epilogue');
}));

test('nobody acts after dying or leaving for good', () => each(p => {
  p.scenes.forEach((s, i) => {
    const before = p.scenes[i - 1]?.status ?? [];
    for (const id of s.present) for (const u of ['dead', 'gone']) assert.ok(!before.includes(`${u}(${id})`), `${id} is ${u} in scene ${i}`);
  });
}));

test('no template slots are left in the text', () => each(p => {
  assert.doesNotMatch(JSON.stringify([p.title, p.logline, p.scenes.map(s => [s.events.map(e => e.text), s.talk, s.clues])]), /undefined|\{[A-Z][.}]|NaN/);
}));

test('first names are distinct within a plot', () => each(p => assert.equal(new Set(p.cast.map(c => c.first)).size, p.cast.length)));

test('each planted clue comes before its twist', () => each(p => {
  for (const s of p.scenes) for (const c of s.clues) assert.ok(s.n < c.paysOff);
}));

test('twists appear when asked for, and not otherwise', () => {
  const count = p => p.scenes.flatMap(s => s.events).filter(e => e.family === 'twist').length;
  for (let i = 0; i < 100; i++) {
    assert.equal(count(generate(bank, { seed: `w${i}`, twists: 0 })), 0);
    assert.ok(count(generate(bank, { seed: `w${i}`, twists: 2 })) >= 1);
  }
});

test('the rare events control brings in rarer events', () => {
  const mean = rare => {
    const seen = Array.from({ length: 200 }, (_, i) => generate(bank, { seed: `x${i}`, rare }))
      .flatMap(p => p.scenes.flatMap(s => s.events)).map(e => bank.events.find(x => x.id === e.id).rarity).filter(r => r !== undefined);
    return seen.reduce((a, b) => a + b, 0) / seen.length;
  };
  const [low, middle, high] = [0, 0.5, 1].map(mean);
  assert.ok(middle > low + 0.03 && high > middle + 0.03, `mean rarity ${low}, ${middle}, ${high}`);
});

test('every coded event has a rarity', () => {
  for (const e of bank.events) if (e.code) assert.ok(e.rarity >= 0 && e.rarity <= 1, `${e.id} (${e.code})`);
});

test('a requested world is used, and every world works', () => {
  for (const id of Object.keys(bank.worlds)) {
    const p = generate(bank, { seed: 'w', world: id });
    assert.equal(p.world.id, id);
    assert.ok(p.ending, id);
  }
});

const suitsWorld = p => {
  const genre = bank.genres.find(g => g.id === p.genre.id);
  const { kind } = bank.worlds[p.world.id];
  const pins = bank.subgenreWorlds[p.genre.subgenre];
  const allowed = pins ?? [...genre.worlds, ...Object.keys(genre.kinds)];
  assert.ok(allowed.includes(p.world.id) || allowed.includes(kind), `${p.genre.subgenre} in ${p.world.id}`);
};

test('worlds suit their genre and subgenre', () => {
  each(suitsWorld);
  for (const id of Object.keys(bank.worlds)) suitsWorld(generate(bank, { seed: `g${id}`, world: id }));
});

test('the same seed gives the same plot', () => {
  for (let i = 0; i < 20; i++) assert.deepEqual(generate(bank, { seed: `d${i}` }), generate(bank, { seed: `d${i}` }));
});

test('rerolling a scene keeps every earlier event', () => {
  const events = p => p.scenes.slice(0, 5).map(s => s.events);
  for (let i = 0; i < 50; i++) {
    assert.deepEqual(events(generate(bank, { seed: `r${i}` })), events(generate(bank, { seed: `r${i}`, rerolls: { s5: 1 } })));
  }
});

test('picking an alternative uses it', () => {
  for (let i = 0; i < 50; i++) {
    const p = generate(bank, { seed: `p${i}` });
    const alt = p.scenes[3].alternatives[0];
    if (alt) assert.equal(generate(bank, { seed: `p${i}`, picks: { 3: alt.key } }).scenes[3].events[0].key, alt.key);
  }
});

test('every ending can be requested for every conflict', () => {
  for (const c of bank.conflicts) for (const ending of ['win', 'lose', 'mixed']) {
    assert.equal(generate(bank, { seed: 'e', conflict: c.id, ending }).ending, ending);
  }
});

test('every event is reachable and none dominates', { skip: SEEDS < 1000 }, () => {
  const count = {};
  for (const p of plots) for (const id of new Set(p.scenes.flatMap(s => s.events.map(e => e.id)))) count[id] = (count[id] ?? 0) + 1;
  assert.deepEqual(bank.events.filter(e => !count[e.id]).map(e => e.id), []);
  const common = Object.entries(count).filter(([, n]) => n > SEEDS * 0.6);
  assert.deepEqual(common, []);
});
