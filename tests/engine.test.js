import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBank } from '../js/engine/load-node.js';
import { generate } from '../js/engine/generate.js';

const bank = loadBank();
// SEEDS=1000 node --test tests/ also checks that every event can happen, which takes a few minutes.
const SEEDS = Number(process.env.SEEDS ?? 300);
const lengths = ['short', 'standard', 'long', 'feature'];
const plots = Array.from({ length: SEEDS }, (_, i) => generate(bank, { seed: `t${i}`, length: lengths[i % 4], chaos: (i % 5) / 4 }));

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
    // A twist can reveal that someone is not dead after all. From then on they can act, even in the same scene.
    const lost = new Set(before.filter(f => /^(dead|gone)\(/.test(f)));
    for (const e of s.events) {
      const event = bank.events.find(x => x.id === e.id);
      for (const [v, id] of Object.entries(e.binding)) for (const u of ['dead', 'gone']) {
        assert.ok(!lost.has(`${u}(${id})`) || !event || event.exempt[v], `${id} is ${u} in scene ${i}`);
      }
      for (const x of event?.effects ?? []) if (x.neg) lost.delete(`${x.name}(${e.binding[x.args[0]]})`);
    }
    for (const id of s.present) for (const u of ['dead', 'gone']) assert.ok(!lost.has(`${u}(${id})`), `${id} is ${u} in scene ${i}`);
  });
}));

test('no template slots are left in the text', () => each(p => {
  assert.doesNotMatch(JSON.stringify([p.cast, p.title, p.logline, p.scenes.map(s => [s.events.map(e => e.text), s.talk, s.clues])]), /undefined|\{[A-Za-z]+[.}]|NaN/);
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
      .flatMap(p => p.scenes.flatMap(s => s.events)).filter(e => !e.arc).map(e => bank.events.find(x => x.id === e.id).rarity).filter(r => r !== undefined);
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

test('every subgenre works, in a world that suits it', () => {
  for (const genre of bank.genres) for (const subgenre of genre.subgenres) {
    const p = generate(bank, { seed: 'g', genre: genre.id, subgenre });
    assert.equal(p.genre.subgenre, subgenre);
    assert.ok(p.ending, subgenre);
    suitsWorld(p);
  }
});

test('nothing in a plot is newer than its world', () => each(p => {
  const { year } = bank.worlds[p.world.id];
  assert.equal(typeof year, 'number', p.world.id);
  const ok = (list, text) => assert.ok(!(bank.from[list]?.[text] > year), `${text} in ${p.world.id} (${year})`);
  for (const o of p.objects) ok('objects', o.text);
  for (const c of p.cast) { ok('wants', c.want); ok('fears', c.fear); ok('possessions', c.possession); ok('looks', c.look); ok('skills', c.skill); }
  for (const s of p.scenes) { ok('weathers', s.weather); ok('sounds', s.sound); }
}));

test('no two people in a cast share a detail', () => each(p => {
  for (const k of ['want', 'fear', 'look', 'habit', 'wound', 'possession']) assert.equal(new Set(p.cast.map(c => c[k])).size, p.cast.length, k);
}));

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

test('every structure works at every length', () => {
  for (const { id, phases } of bank.structures) for (const length of lengths) for (let i = 0; i < 5; i++) {
    const p = generate(bank, { seed: `st${i}`, structure: id, length });
    assert.equal(p.structure.id, id);
    assert.ok(p.ending, `${id} ${length}`);
    for (const [, label] of phases) assert.ok(p.scenes.some(s => s.label === label), `${id} ${length}: ${label}`);
  }
});

test('every event is reachable and none dominates', { skip: SEEDS < 1000 }, () => {
  const count = list => {
    const n = {};
    for (const p of list) for (const id of new Set(p.scenes.flatMap(s => s.events.filter(e => !e.arc).map(e => e.id)))) n[id] = (n[id] ?? 0) + 1;
    return n;
  };
  assert.deepEqual(Object.entries(count(plots)).filter(([, n]) => n > SEEDS * 0.6), []);
  // Genre events and odd events need plots of their genre, some of them with rare events turned up.
  const wide = bank.genres.flatMap(g => Array.from({ length: 40 }, (_, i) => generate(bank, { seed: `r${i}`, genre: g.id, length: 'long', rare: i % 4 / 3, chaos: 1 })));
  const seen = count([...plots, ...wide]);
  // Some events are rare enough to miss all of those, so look further for them.
  const threads = Object.fromEntries(bank.conflicts.map(c => [c.thread, c.id]));
  const happens = ({ id, genres, closes, conflict = threads[closes.map(c => c.name).find(n => threads[n])] }) => Array.from({ length: 1500 }, (_, i) => i).some(i =>
    generate(bank, { seed: `s${i}`, genre: genres?.[i % genres.length], conflict, length: 'long', rare: i % 4 / 3, chaos: i % 3 / 2 }).scenes.some(s => s.events.some(e => e.id === id)));
  assert.deepEqual(bank.events.filter(e => !seen[e.id] && !happens(e)).map(e => e.id), []);
});

test('subplots run to their end with the same people', () => {
  for (let i = 0; i < 60; i++) {
    const p = generate(bank, { seed: `sub${i}`, length: lengths[i % 4], version: 9 });
    for (const a of p.subplots) assert.ok(a.done, `${a.id} is unfinished`);
    const beats = p.scenes.flatMap(s => s.events).filter(e => e.arc);
    for (const a of p.subplots) {
      const own = beats.filter(e => e.arc === a.id);
      assert.ok(own.length >= 4 && own.at(-1).id.includes('.ending'), a.id);
      for (const e of own) assert.deepEqual(Object.values(e.binding), a.characters);
    }
  }
});

test('every theme is joined to themes the corpus measured', () => {
  assert.deepEqual(Object.keys(bank.themes).sort(), [...bank.things.themes].sort());
  for (const ids of Object.values(bank.themes)) for (const id of ids) assert.ok(bank.fit.events[id], id);
  for (const g of bank.genres) assert.ok(bank.fit.themes[g.id] && bank.fit.words[g.id], g.id);
});

test('themes suit the genre and steer the events', () => {
  const kind = Object.fromEntries(bank.events.map(e => [e.id, e.kind]));
  const make = (version, genre) => Array.from({ length: 80 }, (_, i) => generate(bank, { seed: `th${i}`, genre, length: 'short', version }));
  const now = make(undefined, 'romance');
  assert.ok(now.filter(p => p.about.includes('love')).length > 20);
  const betrayals = list => list.filter(p => p.scenes.some(s => s.events.some(e => kind[e.id] === 'betray'))).length;
  assert.ok(betrayals(make(9, 'spy')) > betrayals(make(8, 'spy')));
});

test('objects suit the genre, and odd ones still turn up', () => {
  const fits = (version, genre) => Array.from({ length: 60 }, (_, i) => generate(bank, { seed: `ob${i}`, genre, length: 'short', version })).flatMap(p => p.objects)
    .filter(o => o.text.toLowerCase().match(/[a-z]+/g).some(w => bank.fit.words[genre][w] > 1.35)).length / 180;
  for (const genre of ['gothic', 'western', 'war']) {
    assert.ok(fits(undefined, genre) > 1.5 * fits(8, genre), genre);
    assert.ok(fits(undefined, genre) < 0.95, genre);
  }
});

test('old links still give plots from the old banks', () => {
  for (const version of [8, 9]) for (let i = 0; i < 20; i++) {
    const p = generate(bank, { seed: `v${i}`, version });
    assert.equal(p.version, version);
    assert.ok(bank.before.conflicts.some(c => c.id === p.conflict.id) && bank.before.conflicts.length === 10);
    for (const o of p.objects) assert.ok([...bank.before.things.objects, ...bank.before.things.moreObjects].includes(o.text), o.text);
  }
});

test('the main conflict moves on in every stage of the story', () => {
  const main = Object.fromEntries(bank.events.filter(e => e.conflict).map(e => [e.id, e.phases[0]]));
  each(p => { for (const phase of ['rising', 'crisis']) assert.ok(p.scenes.some(s => s.events.some(e => main[e.id] === phase)), phase); });
});

test('every conflict has an opening, two steps in each stage and three endings', () => {
  const shape = id => bank.events.filter(e => e.conflict === id).map(e => e.phases[0]);
  assert.ok(bank.conflicts.length >= 100);
  for (const c of bank.conflicts) {
    for (const phase of ['setup', 'rising', 'crisis', 'climax']) assert.ok(shape(c.id).includes(phase) || (phase === 'climax' && bank.events.some(e => e.closes.some(x => x.name === c.thread))), `${c.id} ${phase}`);
    assert.ok(bank.genres.some(g => g.conflicts[c.id] >= 1), c.id);
  }
});

test('the banks have no repeats', () => {
  const plain = s => s.toLowerCase().replace(/^(the|an?) /, '');
  for (const [name, list] of [...Object.entries(bank.things), ...Object.entries(bank.characters)]) {
    if (!list.every?.(x => typeof x === 'string') || name === 'moreObjects') continue;
    const all = name === 'objects' ? [...list, ...bank.things.moreObjects] : list;
    assert.equal(new Set(all.map(plain)).size, all.length, name);
  }
  for (const list of [bank.conflicts, bank.structures, bank.events, bank.moves]) assert.equal(new Set(list.map(x => x.id)).size, list.length);
});

test('supernatural details stay out of realistic plots', () => {
  const odd = new Set(bank.things.uncanny);
  each(p => {
    const genre = bank.genres.find(g => g.id === p.genre.id);
    const uncanny = { ...genre.families, ...bank.subgenreFamilies[p.genre.subgenre] }.uncanny > 0.5;
    if (uncanny || ['fantasy', 'mythic'].includes(p.world.kind)) return;
    for (const c of p.cast) for (const k of ['skill', 'look', 'possession', 'tell', 'speech']) assert.ok(!odd.has(c[k]), c[k]);
    for (const o of p.objects) assert.ok(!odd.has(o.text), o.text);
  });
});

test('titles come from the story, and seldom repeat', () => {
  const { conflicts, object, place, since } = bank.titles;
  assert.deepEqual(Object.keys(conflicts).sort(), bank.conflicts.map(c => c.id).sort());
  for (const [id, list] of Object.entries(conflicts)) assert.ok(list.length >= 15 && new Set(list).size === list.length, id);
  const known = new Set([...Object.values(conflicts).flat(), ...object, ...place]);
  for (const t of Object.keys(since)) assert.ok(known.has(t), t);
  const count = {};
  for (const p of plots) count[p.title] = (count[p.title] ?? 0) + 1;
  assert.ok(Object.keys(count).length > 0.6 * plots.length, `${Object.keys(count).length} titles for ${plots.length} plots`);
});

test('old links keep their old titles', () => {
  for (const [seed, title] of [['j4xkai', 'The Catering Tent']]) assert.equal(generate(bank, { seed, version: 10 }).title, title);
});
