// Turn the coded corpus into weights for the generator: node corpus/weights.js  (writes data/weights.json)
// A weight compares how often something happened with how often chance would have it. 1 means no difference.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const { genres } = JSON.parse(read('../data/genres.json'));
const slug = s => s.normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').toLowerCase();
const genreOf = new Map(genres.flatMap(g => g.subgenres.map(s => [slug(s), g.id])));
const clean = c => c.split(':')[0].trim();

const plots = readdirSync(new URL('coded/', import.meta.url)).filter(f => f.endsWith('.jsonl')).flatMap(f => {
  const genre = genreOf.get(f.slice(0, -6));
  if (!genre) console.log(`no genre for ${f}`);
  return read(`coded/${f}`).split('\n').filter(l => l.trim()).map(l => ({ genre, points: JSON.parse(l).codes.map(c => c.split('+').map(clean)) }));
});

const add = (table, a, b, n = 1) => { (table[a] ??= {})[b] = (table[a][b] ?? 0) + n; };
const sum = row => Object.values(row).reduce((a, b) => a + b, 0);
const follows = {};
const inGenre = {};
const when = {};
const total = {};
for (const { genre, points } of plots) {
  points.forEach((codes, i) => {
    for (const c of codes) {
      total[c] = (total[c] ?? 0) + 1;
      add(inGenre, genre, c);
      add(when, ['setup', 'rising', 'crisis'][Math.min(2, Math.floor(3 * i / points.length))], c);
      for (const d of points[i + 1] ?? []) add(follows, c, d);
    }
  });
}

// Small counts are pulled towards 1, by adding PRIOR counts of what chance would give. Weights stay between a third and three,
// so that no pattern of this corpus becomes a rule. Those close to 1 are left out.
const PRIOR = 5;
const all = sum(total);
const lift = table => Object.fromEntries(Object.entries(table).sort().map(([a, row]) => {
  const n = sum(row);
  return [a, Object.fromEntries(Object.keys(total).sort().map(c => {
    const expected = n * total[c] / all;
    return [c, Math.round(100 * Math.min(3, Math.max(1 / 3, ((row[c] ?? 0) + PRIOR) / (expected + PRIOR)))) / 100];
  }).filter(([, w]) => w < 0.9 || w > 1.1))];
}));

const weights = { follows: lift(follows), genres: lift(inGenre), when: lift(when) };
writeFileSync(new URL('../data/weights.json', import.meta.url), `{\n${Object.entries(weights).map(([k, t]) =>
  `"${k}": {\n${Object.entries(t).map(([a, row]) => `  "${a}": ${JSON.stringify(row)}`).join(',\n')}\n}`).join(',\n')}\n}\n`);
console.log(`${plots.length} plots, ${Object.keys(weights.genres).length} genres`);
for (const [k, t] of Object.entries(weights)) {
  const flat = Object.entries(t).flatMap(([a, row]) => Object.entries(row).map(([b, w]) => [`${a} > ${b}`, w])).sort((x, y) => y[1] - x[1]);
  console.log(`${k}: ${flat.length} weights. High: ${flat.slice(0, 8).map(x => x.join(' ')).join(', ')}. Low: ${flat.slice(-6).map(x => x.join(' ')).join(', ')}`);
}
