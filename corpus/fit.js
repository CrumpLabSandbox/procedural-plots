// What suits what, for the generator: node corpus/fit.js  (writes data/fit.json; run corpus/themes.js and corpus/words.py first)
//   themes: how common each theme is in each genre
//   events: for each theme, how much more often its plots have a kind of event than other plots of their genres do
//   words: for each genre, how much more often it uses the words in the names of objects
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const lines = path => read(path).split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const { genres } = JSON.parse(read('../data/genres.json'));
const genreOf = new Map(genres.flatMap(g => g.subgenres.map(s => [slug(s), g.id])));
const sub = id => id.replace(/-\d+$/, '');
const round = x => Math.round(100 * x) / 100;
const limit = (x, most) => Math.min(most, Math.max(1 / most, x));
const useful = (row, low = 0.9, high = 1.1) => Object.fromEntries(Object.entries(row).filter(([, w]) => w < low || w > high));

const themed = lines('themes.jsonl').map(t => ({ ...t, genre: genreOf.get(sub(t.id)), all: [t.main, ...t.others].filter(x => x !== 'none') }));
const ids = [...new Set(themed.flatMap(t => t.all))].sort();

// A genre has only about 50 plots read for themes, so each is mixed with 10 average ones.
const overall = Object.fromEntries(ids.map(t => [t, themed.filter(p => p.all.includes(t)).length / themed.length]));
const themes = Object.fromEntries(genres.map(g => {
  const mine = themed.filter(p => p.genre === g.id);
  return [g.id, Object.fromEntries(ids.map(t => [t, Math.round(1000 * (mine.filter(p => p.all.includes(t)).length + 10 * overall[t]) / (mine.length + 10)) / 1000]))];
}));

const coded = new Map(readdirSync(new URL('coded/', import.meta.url)).filter(f => f.endsWith('.jsonl')).flatMap(f => lines(`coded/${f}`))
  .map(p => [p.id, p.codes.flatMap(c => c.split('+').map(x => x.split(':')[0].trim()))]));
const rate = {}; // events of each kind in an average plot of each genre
const size = {};
for (const [id, codes] of coded) {
  const g = genreOf.get(sub(id));
  size[g] = (size[g] ?? 0) + 1;
  for (const c of codes) (rate[g] ??= {})[c] = (rate[g][c] ?? 0) + 1;
}
const kinds = [...new Set([...coded.values()].flat())].filter(c => c !== 'other').sort();
const PRIOR = 6;
const events = Object.fromEntries(ids.map(t => {
  const mine = themed.filter(p => p.all.includes(t));
  return [t, useful(Object.fromEntries(kinds.map(k => {
    const had = mine.reduce((n, p) => n + coded.get(p.id).filter(c => c === k).length, 0);
    const expected = mine.reduce((n, p) => n + (rate[p.genre][k] ?? 0) / size[p.genre], 0);
    return [k, round(limit((had + PRIOR) / (expected + PRIOR), 3))];
  })))];
}));

// Only nouns count, in the forms the object names use.
const { objects, moreObjects } = JSON.parse(read('../data/things.json'));
const added = JSON.parse(read('../data/more/lists.json')).things.objects;
const all = JSON.parse(read('words/words.json'));
const NOUNS = ['object', 'person', 'place', 'creature', 'food', 'body', 'nature', 'idea'];
const number = new Map(all.words.flatMap(([w, kind, times], i) => (NOUNS.includes(kind) && times >= 30 ? [[w, i]] : [])));
const SKIP = new Set(['will', 'scene', 'prize', 'nothing', 'nobody', 'one', 'someone', 'somebody', 'side', 'name', 'way', 'order', 'place', 'word', 'line', 'end', 'half', 'set', 'pair', 'piece', 'last', 'other', 'made', 'she', 'cannot', 'back', 'front', 'day', 'year']);
const base = w => [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ies$/, 'y'), w.replace(/ves$/, 'f')].find(x => number.has(x));
const used = [...new Set([...objects, ...moreObjects, ...added].flatMap(o => o.toLowerCase().match(/[a-z]+/g)))].filter(w => w.length > 2 && !SKIP.has(w) && base(w) && !SKIP.has(base(w))).sort();
const words = Object.fromEntries(genres.map(g => {
  const { tokens, counts } = JSON.parse(read(`words/genres/${slug(g.label)}.json`));
  const here = new Map(counts);
  return [g.id, useful(Object.fromEntries(used.map(w => {
    const i = number.get(base(w));
    const expected = all.words[i][2] * tokens / all.tokens;
    return [w, round(limit(((here.get(i) ?? 0) + 4) / (expected + 4), 6))];
  })), 0.75, 1.35)];
}));

writeFileSync(new URL('../data/fit.json', import.meta.url), JSON.stringify({ themes, events, words }, null, 0).replace(/("[\w-]+":\{)/g, '\n$1') + '\n');
for (const t of ['love', 'guilt', 'war', 'kindness']) console.log(t, Object.entries(events[t]).sort((a, b) => b[1] - a[1]).slice(0, 6).join(' '));
for (const g of ['gothic', 'western', 'mystery']) console.log(g, Object.entries(words[g] ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 14).join(' '));
