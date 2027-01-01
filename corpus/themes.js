// Count the themes: node corpus/themes.js  (reads themes.jsonl and themes-second.jsonl, writes themes.json)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const here = f => new URL(f, import.meta.url);
const lines = f => readFileSync(here(f), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const genreOf = new Map(Object.entries(JSON.parse(readFileSync(here('subgenres.json'), 'utf8'))).flatMap(([g, subs]) => subs.map(s => [slug(s), g])));
const labels = [...readFileSync(here('THEMES.md'), 'utf8').matchAll(/^\| (\w+) \| (.+?) \| (.+?) \|$/gm)].slice(1).map(([, id, label, say]) => ({ id, label, say }));

const plots = lines('themes.jsonl');
const sub = p => p.id.replace(/-\d+$/, '');
const all = p => [p.main, ...p.others];
const endings = new Map();
for (const s of new Set(plots.map(sub))) for (const c of lines(`coded/${s}.jsonl`)) endings.set(c.id, c.ending);

const tally = list => { const n = {}; for (const x of list) n[x] = (n[x] ?? 0) + 1; return n; };
const main = tally(plots.map(p => p.main)), any = tally(plots.flatMap(all));
const genres = {};
for (const p of plots) { const g = (genres[genreOf.get(sub(p))] ??= { plots: 0, any: {} }); g.plots++; for (const t of all(p)) g.any[t] = (g.any[t] ?? 0) + 1; }

// Two readers: how often the main themes match, kappa for that, and how often they share at least one theme.
const first = new Map(plots.map(p => [p.id, p]));
const pairs = lines('themes-second.jsonl').map(b => [first.get(b.id), b]);
const same = pairs.filter(([a, b]) => a.main === b.main).length / pairs.length;
const [A, B] = [0, 1].map(i => tally(pairs.map(p => p[i].main)));
const chance = Object.keys(A).reduce((n, t) => n + A[t] * (B[t] ?? 0), 0) / pairs.length ** 2;
const share = pairs.filter(([a, b]) => all(a).some(t => all(b).includes(t))).length / pairs.length;
// Jumbled pairs give the sharing that chance alone would bring.
const jumbled = pairs.flatMap(([a], i) => pairs.filter((_, j) => j !== i).map(([, b]) => all(a).some(t => all(b).includes(t)))).filter(Boolean).length / (pairs.length * (pairs.length - 1));
const mainIn = pairs.filter(([a, b]) => all(b).includes(a.main)).length / pairs.length;

const together = {};
for (const p of plots) { const t = [...new Set(all(p))].sort(); t.forEach((x, i) => t.slice(i + 1).forEach(y => { together[`${x} ${y}`] = (together[`${x} ${y}`] ?? 0) + 1; })); }
const round = x => Math.round(x * 100) / 100;
const out = {
  plots: plots.length,
  agreement: { plots: pairs.length, main: round(same), kappa: round((same - chance) / (1 - chance)), mainIn: round(mainIn), share: round(share), shareByChance: round(jumbled) },
  themes: labels.map(l => {
    const ends = plots.filter(p => all(p).includes(l.id)).map(p => endings.get(p.id));
    return { ...l, main: main[l.id] ?? 0, any: any[l.id] ?? 0, lose: ends.filter(e => e === 'lose').length, win: ends.filter(e => e === 'win').length };
  }).sort((a, b) => b.any - a.any),
  together: Object.entries(together).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, n]) => [...k.split(' '), n]),
  genres,
};
writeFileSync(here('themes.json'), JSON.stringify(out, null, 1) + '\n');
console.log(out.agreement, out.themes.map(t => `${t.id} ${t.main}/${t.any} L${t.lose} W${t.win}`).join(', '), out.together);
for (const [g, d] of Object.entries(genres)) console.log(g, d.plots, Object.entries(d.any).sort((a, b) => b[1] - a[1]).slice(0, 4).join(' '));
