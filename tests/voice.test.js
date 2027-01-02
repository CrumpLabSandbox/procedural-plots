import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBank } from '../js/engine/load-node.js';
import { generate } from '../js/engine/generate.js';
import { toMarkdown } from '../js/engine/export.js';
import { FEELINGS } from '../js/engine/voice.js';

const bank = loadBank();
const { voices } = bank;
const plots = Array.from({ length: 150 }, (_, i) => generate(bank, { seed: `voice${i}`, length: 'short', castSize: 4 + (i % 6) }));

test('every origin has an accent, and the bank has no repeats', () => {
  assert.deepEqual(Object.keys(voices.accents).sort(), bank.characters.names.map(n => n.origin).sort());
  const lists = [Object.values(voices.accents).flat(), ...['pitch', 'texture', 'pace', 'rhythm', 'manner', 'sound'].map(k => voices[k].map(e => e.text ?? e)), ...Object.values(voices.when)];
  for (const list of lists) {
    assert.equal(new Set(list).size, list.length);
    for (const x of list) assert.ok(x && x === x.trim() && !/[.{}]$/.test(x), x);
  }
  for (const a of lists[0]) assert.match(a, /^an? .*accent/);
});

test('everyone has a whole voice that suits them', () => {
  for (const p of plots) for (const c of p.cast) {
    const v = c.voice;
    assert.ok(voices.accents[c.origin].some(a => v.accent.endsWith(a.replace(/^an? /, ''))), `${c.origin}: ${v.accent}`);
    assert.match(v.accent, /^(a|an) /);
    assert.ok(!/^an (strong|slight)/.test(v.accent));
    const t = voices.texture.find(e => (e.text ?? e) === v.texture);
    assert.ok(c.age >= (t.from ?? 0) && c.age <= (t.to ?? 200) && (!t.for || t.for === c.pronouns.subject), `${c.age} ${v.texture}`);
    assert.ok(!t.not || t.not !== voices.pitch.find(e => e.text === v.pitch).level, `${v.pitch} and ${v.texture}`);
    assert.deepEqual(Object.keys(v.when), Object.keys(FEELINGS));
    for (const x of [v.accent, v.pitch, v.texture, v.pace, v.manner]) assert.ok(v.description.includes(x));
    assert.ok(!/undefined|[{}]|\.\./.test([...Object.values(v), ...Object.values(v.when)].filter(x => typeof x === 'string').join(' ')));
  }
});

test('voices in one cast differ', () => {
  for (const p of plots) for (const k of ['description', 'texture', 'pace', 'rhythm', 'manner', 'sound']) assert.equal(new Set(p.cast.map(c => c.voice[k])).size, p.cast.length, k);
});

test('a voice can be rerolled by itself, and a new character gets a new one', () => {
  const without = p => JSON.stringify({ ...p, options: null, cast: p.cast.map(({ voice, ...c }) => c) });
  for (let i = 0; i < 40; i++) {
    const seed = `voice${i}`;
    const [one, two, three] = [{}, { v1: 1 }, { c1: 1 }].map(rerolls => generate(bank, { seed, rerolls, length: 'short' }));
    assert.equal(without(one), without(two));
    assert.notEqual(one.cast[1].voice.description, two.cast[1].voice.description);
    assert.notEqual(one.cast[1].voice.description, three.cast[1].voice.description);
    for (const [n, c] of one.cast.entries()) if (n !== 1) assert.deepEqual(c.voice, two.cast[n].voice);
  }
});

test('the Markdown has the voices', () => {
  const text = toMarkdown(plots[0]);
  for (const c of plots[0].cast) assert.ok(text.includes(c.voice.description) && text.includes(c.voice.when.hiding));
});
