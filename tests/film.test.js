import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loadBank } from '../js/engine/load-node.js';
import { generate } from '../js/engine/generate.js';
import { generateFilm, prepareFilm, CHOICES, FILM_FILES } from '../js/engine/film.js';
import { writeBrief } from '../js/engine/brief.js';

const bank = loadBank();
const cinema = prepareFilm(Object.fromEntries(FILM_FILES.map(f => [f, JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))])));
const lengths = ['short', 'standard', 'long', 'feature'];
const made = Array.from({ length: 400 }, (_, i) => {
  const plot = generate(bank, { seed: `f${i}`, length: lengths[i % 4] });
  return { plot, film: generateFilm(cinema, plot, { seed: String(i), stray: (i % 5) / 4, rare: (i % 3) / 2 }) };
});
const each = check => made.forEach(({ plot, film }, i) => {
  try { check(film, plot); } catch (e) { e.message = `film ${i} (${film.medium.id}): ${e.message}`; throw e; }
});
const ids = film => CHOICES.map(([name]) => film[name].id);

test('every film lasts five minutes', () => each(film => {
  const { titles, credits, transition } = film.seconds;
  const shots = film.scenes.flatMap(s => s.shots).reduce((sum, q) => sum + q.seconds, 0);
  assert.ok(Math.abs(shots + titles + credits + transition * (film.scenes.length - 1) - 300) < 0.11);
}));

test('no shot is too short, and clues stay up for two seconds', () => each(film => {
  for (const q of film.scenes.flatMap(s => s.shots)) assert.ok(q.seconds >= (q.purpose === 'clue' || q.clues ? 2 : 1), JSON.stringify(q));
}));

test('no film asks for something its medium can\'t do', () => each(film => {
  const tags = new Set(CHOICES.flatMap(([name]) => film[name].tags ?? []));
  for (const q of film.scenes.flatMap(s => s.shots)) assert.ok(!film.medium.cannot.includes(q.move), q.move);
  for (const x of [...CHOICES.map(([name]) => film[name]), ...film.devices]) for (const b of x.bans ?? []) assert.ok(!tags.has(b), `${x.id} with ${b}`);
  if (film.medium.palettes) assert.ok(film.medium.palettes.includes(film.palette.id));
}));

test('a film has at most three special devices, each in one of its scenes', () => each(film => {
  assert.ok(film.devices.length <= 3);
  for (const d of film.devices) assert.ok(film.scenes.some(s => s.n === d.scene));
}));

test('the brief has no gaps', () => each((film, plot) => {
  assert.doesNotMatch(writeBrief(film, plot, 'https://example.org/').split('## The film as data')[0], /undefined|NaN|\[object|\{\w+\}/);
}));

test('every choice is reachable and no medium takes over', () => {
  for (const [name] of CHOICES) {
    const count = Object.fromEntries(cinema[name].map(e => [e.id, 0]));
    for (const { film } of made) count[film[name].id]++;
    assert.deepEqual(Object.keys(count).filter(id => !count[id]), [], name);
    if (name === 'medium') assert.ok(Math.max(...Object.values(count)) < made.length * 0.18, JSON.stringify(count));
  }
});

test('every tag in the banks means something', () => {
  const known = new Set([...bank.genres.map(g => g.id), ...Object.keys(cinema.moods), ...made.flatMap(({ plot }) => [plot.world.kind, plot.ending]), 'voice']);
  for (const [name] of CHOICES) for (const e of cinema[name]) for (const t of [...(e.tags ?? []), e.id]) known.add(t);
  for (const name of [...CHOICES.map(c => c[0]), 'device']) {
    for (const e of cinema[name]) for (const t of [...Object.keys(e.likes ?? {}), ...(e.bans ?? [])]) assert.ok(known.has(t), `${name}.${e.id}: ${t}`);
  }
});

test('every tone has a mood', () => each((film, plot) => assert.ok(Object.values(cinema.moods).flat().includes(plot.tone), plot.tone)));

test('the same seeds give the same film, and another seed another', () => {
  const { plot } = made[0];
  assert.deepEqual(generateFilm(cinema, plot, { seed: 'a' }), generateFilm(cinema, plot, { seed: 'a' }));
  assert.notDeepEqual(ids(generateFilm(cinema, plot, { seed: 'a' })), ids(generateFilm(cinema, plot, { seed: 'b' })));
});

test('locked choices stay', () => {
  for (const e of cinema.medium) for (const { plot } of made.slice(0, 5)) assert.equal(generateFilm(cinema, plot, { picks: { medium: e.id } }).medium.id, e.id);
});

test('rerolling the last choice leaves the others alone', () => {
  const { plot } = made[1];
  const before = ids(generateFilm(cinema, plot, { stray: 0 }));
  const after = Array.from({ length: 10 }, (_, n) => ids(generateFilm(cinema, plot, { stray: 0, rerolls: { turn: n + 1 } })));
  for (const a of after) assert.deepEqual(a.slice(0, -1), before.slice(0, -1));
  assert.ok(after.some(a => a.at(-1) !== before.at(-1)));
});

test('every medium marked as tried has a recipe, a clip and a still', () => {
  for (const { id } of cinema.medium.filter(e => e.tested)) {
    for (const f of [`recipes/${id}.js`, `tests/${id}.mp4`, `tests/${id}.jpg`]) assert.ok(existsSync(new URL(`../cinema/${f}`, import.meta.url)), f);
  }
});
