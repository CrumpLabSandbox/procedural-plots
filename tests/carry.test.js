import test from 'node:test';
import assert from 'node:assert/strict';
import { styleOf, toPair, toStyleHash } from '../js/carry.js';
import { readStyle } from '../js/stylehash.js';
import { plotOptions } from '../js/studio.js';

const plot = 'v=10&seed=abc&length=short&chaos=0.5&rare=0&reroll=s4.2&reroll=c1.1&pick=3.find.truth';

test('a plot and its style survive the trip to the Film style page and back', () => {
  const pair = `${plot}&style.seed=xyz&style.director=karel-zeman&style.r.medium=2`;
  const q = new URLSearchParams(toStyleHash(pair));
  assert.deepEqual(readStyle(q), { seed: 'xyz', picks: { director: 'karel-zeman' }, rolls: { medium: 2 } });
  assert.equal(q.get('plot'), plot);
  assert.equal(toPair(q.get('plot'), readStyle(q)), pair);
});

test('a plot without a style has the one its seed rolls', () => {
  assert.equal(styleOf(plot).seed, 'abc');
  assert.equal(new URLSearchParams(toStyleHash(plot)).get('seed'), 'abc');
});

test('an address gives back its rerolls and picks', () => {
  const o = plotOptions(new URLSearchParams(plot));
  assert.deepEqual([o.rerolls, o.picks, o.version, o.length], [{ s4: 2, c1: 1 }, { 3: 'find.truth' }, 10, 'short']);
  assert.equal(plotOptions(new URLSearchParams('seed=abc')).version, 8);
});
