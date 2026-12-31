// Check coded files, and compare two coders: node corpus/agree.js <a.jsonl> [<b.jsonl>]
import { readFileSync, readdirSync } from 'node:fs';

const read = f => readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const book = readFileSync(new URL('CODEBOOK.md', import.meta.url), 'utf8');
const valid = new Set([...book.matchAll(/^\| `([^`]+)` \|/gm)].map(m => m[1]));
const whole = new Set([...book.matchAll(/^- `([^`]+)`:?/gm)].map(m => m[1]));
const dirs = ['pilot/outlines/', 'outlines/'].map(d => new URL(d, import.meta.url));
const outlines = new Map(dirs.flatMap(d => readdirSync(d).filter(f => f.endsWith('.jsonl')).flatMap(f => read(new URL(f, d)))).map(p => [p.id, p]));
const main = c => c.split('+')[0].split(':')[0].trim();

function load(file) {
  const rows = new Map(read(file).map(r => [r.id, r]));
  let bad = 0;
  for (const [id, r] of rows) {
    const p = outlines.get(id);
    if (!p || r.codes.length !== p.points.length) { bad++; console.log(`${id}: ${r.codes.length} codes for ${p?.points.length} points`); continue; }
    for (const key of ['ending', 'twist']) if (!whole.has(main(r[key] ?? ''))) { bad++; console.log(`${id}: unknown ${key} ${r[key]}`); }
    for (const c of r.codes) for (const part of c.split('+')) {
      if (!valid.has(main(part))) { bad++; console.log(`${id}: unknown code ${part}`); }
    }
  }
  console.log(`${file}: ${rows.size} plots, ${bad} problems`);
  return rows;
}

function kappa(pairs) {
  const n = pairs.length, a = {}, b = {};
  let same = 0;
  for (const [x, y] of pairs) { a[x] = (a[x] || 0) + 1; b[y] = (b[y] || 0) + 1; if (x === y) same++; }
  const chance = Object.keys(a).reduce((s, k) => s + a[k] * (b[k] || 0), 0) / n ** 2;
  return { n, agree: same / n, kappa: (same / n - chance) / (1 - chance) };
}

const [fa, fb] = process.argv.slice(2);
const A = load(fa);
if (fb) {
  const B = load(fb);
  const both = [...A.keys()].filter(id => B.has(id));
  const pairs = both.flatMap(id => A.get(id).codes.map((c, i) => [c, B.get(id).codes[i], id, i]));
  const show = (name, p) => { const k = kappa(p); console.log(`${name}: n ${k.n}, agreement ${k.agree.toFixed(2)}, kappa ${k.kappa.toFixed(2)}`); };
  show('main code', pairs.map(([x, y]) => [main(x), main(y)]));
  show('ending', both.map(id => [A.get(id).ending, B.get(id).ending]));
  show('twist', both.map(id => [A.get(id).twist.split(':')[0], B.get(id).twist.split(':')[0]]));
  const overlap = pairs.filter(([x, y]) => x.split('+').some(c => y.split('+').map(main).includes(main(c)))).length;
  console.log(`any shared code: ${(overlap / pairs.length).toFixed(2)}`);
  console.log('\ncode: kappa (uses by either coder)');
  for (const c of [...valid]) {
    const p = pairs.map(([x, y]) => [main(x) === c, main(y) === c]);
    const uses = p.filter(([x, y]) => x || y).length;
    if (uses) console.log(`  ${c}: ${kappa(p).kappa.toFixed(2)} (${uses})`);
  }
  const clash = {};
  for (const [x, y, id, i] of pairs) if (main(x) !== main(y)) (clash[[main(x), main(y)].sort().join(' / ')] ||= []).push(`${id}#${i + 1}`);
  console.log('\nmost common disagreements');
  for (const [k, v] of Object.entries(clash).sort((p, q) => q[1].length - p[1].length).slice(0, 25)) console.log(`  ${v.length} ${k} ${v.slice(0, 3).join(' ')}`);
}
