import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadBank } from '../js/engine/load-node.js';
import { generate } from '../js/engine/generate.js';
import { STYLE_FILES, prepareStyle, rollStyle, styleJson } from '../js/engine/style.js';
import { bothJson } from '../js/engine/both.js';
import { readStyle, writeStyle } from '../js/stylehash.js';

const bank = loadBank();
const prepared = prepareStyle(Object.fromEntries(STYLE_FILES.map(f => [f, JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))])));

test('one file holds the whole plot and the whole style', () => {
  for (let i = 0; i < 20; i++) {
    const plot = generate(bank, { seed: `b${i}`, length: 'short' });
    const film = rollStyle(prepared, { seed: `b${i}` });
    const both = JSON.parse(JSON.stringify(bothJson(plot, film, 'https://example.test/')));
    assert.equal(both.format, 'plot-and-film-style');
    assert.deepEqual(both.plot, JSON.parse(JSON.stringify(plot)));
    const alone = JSON.parse(JSON.stringify(styleJson(film)));
    assert.deepEqual(both.style, { ...alone, instructions: alone.instructions.slice(1) });
    assert.ok(!JSON.stringify(both.style).includes('any plot'));
    assert.equal(both.title, plot.title);
    assert.ok(both.script.length > 5 && both.script.some(x => x.includes('narrator')));
  }
});

test('a style keeps its seed, locks and rerolls beside a plot in one address', () => {
  const state = { seed: 'abc', picks: { medium: prepared.bank.medium[3].id, detail: '7' }, rolls: { lens: 2 } };
  const q = new URLSearchParams(writeStyle(new URLSearchParams('v=10&seed=plot1&length=long&pick=3.x|A=c0'), state, 'style.').toString());
  assert.deepEqual(readStyle(q, 'style.'), state);
  assert.equal(q.get('seed'), 'plot1');
  assert.equal(q.get('pick'), '3.x|A=c0');
  assert.deepEqual(readStyle(new URLSearchParams(writeStyle(new URLSearchParams(), state).toString())), state);
});

test('the same address always gives the same file', () => {
  const make = () => JSON.stringify(bothJson(generate(bank, { seed: 'same' }), rollStyle(prepared, { seed: 'same' })));
  assert.equal(make(), make());
});
