// Count the coded corpus: node corpus/analyse.js  (writes corpus/frequencies.json)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('coded/', import.meta.url);
const plots = readdirSync(dir).filter(f => f.endsWith('.jsonl')).sort()
  .flatMap(f => readFileSync(new URL(f, dir), 'utf8').split('\n').filter(l => l.trim()).map(l => ({ slug: f.slice(0, -6), ...JSON.parse(l) })));
const clean = c => c.split(':')[0].trim();
const parts = c => c.split('+').map(clean);
const tally = list => Object.entries(list.reduce((t, k) => (t[k] = (t[k] || 0) + 1, t), {})).sort((a, b) => b[1] - a[1]);
const slugs = [...new Set(plots.map(p => p.slug))];

// Share of plots holding each code, and the number of subgenres it turns up in
const inPlots = tally(plots.flatMap(p => [...new Set(p.codes.flatMap(parts))]));
const spread = Object.fromEntries(inPlots.map(([c]) => [c, slugs.filter(s => plots.some(p => p.slug === s && p.codes.flatMap(parts).includes(c))).length]));
const steps = tally(plots.flatMap(p => p.codes.slice(1).map((c, i) => `${clean(p.codes[i].split('+')[0])} > ${clean(c.split('+')[0])}`)));
const pct = n => `${(100 * n / plots.length).toFixed(0)}%`;

// New categories as plots are added in random order (mean of 200 shuffles)
function curve(items) {
  const marks = [10, 25, 50, 100, 150, 200, 250, 500, 1000, 2500, 5000, 10000, 25000].filter(n => n <= plots.length);
  const sum = marks.map(() => 0);
  let seed = 1;
  const rand = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  for (let r = 0; r < 200; r++) {
    const order = [...plots];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const seen = new Set();
    order.forEach((p, i) => { items(p).forEach(x => seen.add(x)); const m = marks.indexOf(i + 1); if (m >= 0) sum[m] += seen.size; });
  }
  return marks.map((m, i) => `${m}: ${(sum[i] / 200).toFixed(0)}`).join('  ');
}
const pairsOf = p => p.codes.slice(1).map((c, i) => `${clean(p.codes[i].split('+')[0])} > ${clean(c.split('+')[0])}`);

console.log(`${plots.length} plots, ${plots.reduce((n, p) => n + p.codes.length, 0)} points, ${slugs.length} subgenres`);
console.log('\ncode: plots, subgenres');
for (const [c, n] of inPlots) console.log(`  ${c}: ${pct(n)}, ${spread[c]}`);
for (const key of ['ending', 'twist']) console.log(`\n${key}: ${tally(plots.map(p => clean(p[key]))).map(([k, n]) => `${k} ${pct(n)}`).join(', ')}`);
for (const [name, i] of [['first', 0], ['last', -1]]) console.log(`\n${name} point: ${tally(plots.map(p => clean(p.codes.at(i).split('+')[0]))).slice(0, 10).map(([k, n]) => `${k} ${pct(n)}`).join(', ')}`);
console.log(`\ncommonest steps: ${steps.slice(0, 20).map(([k, n]) => `${k} ${n}`).join(', ')}`);
console.log(`\nkinds of event seen by n plots:  ${curve(p => p.codes.flatMap(parts))}`);
console.log(`kinds of step seen by n plots:   ${curve(pairsOf)}`);
console.log(`steps seen only once: ${steps.filter(s => s[1] === 1).length} of ${steps.length}`);
writeFileSync(new URL('frequencies.json', import.meta.url), JSON.stringify({ plots: plots.length, codes: Object.fromEntries(inPlots), subgenres: spread, steps: Object.fromEntries(steps), endings: Object.fromEntries(tally(plots.map(p => clean(p.ending)))), twists: Object.fromEntries(tally(plots.map(p => clean(p.twist)))) }, null, 1) + '\n');
