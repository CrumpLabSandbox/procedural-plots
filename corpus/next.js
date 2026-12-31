// The full round in batches of four subgenres: node corpus/next.js shows what is left, node corpus/next.js <n> lists batch n
import { existsSync, readFileSync } from 'node:fs';

const slug = s => s.normalize('NFD').replace(/[̀-ͯ'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const genres = JSON.parse(readFileSync(new URL('subgenres.json', import.meta.url), 'utf8'));
const lists = Object.entries(genres);
const all = [], seen = new Map();
// Take one from each genre in turn, so that a partial round still covers every genre
for (let i = 0; lists.some(([, l]) => i < l.length); i++) {
  for (const [genre, list] of lists) if (i < list.length) all.push({ genre, name: list[i], slug: slug(list[i]) });
}
for (const s of all) {
  if (seen.has(s.slug)) throw new Error(`slug ${s.slug} is used by ${seen.get(s.slug)} and ${s.name}`);
  seen.set(s.slug, s.name);
}
const has = (s, ...dirs) => dirs.some(d => existsSync(new URL(`${d}/${s.slug}.jsonl`, import.meta.url)));
const round = all.filter(s => !has(s, 'pilot/outlines'));
const SIZE = 4;
const show = s => console.log(`${s.slug} | ${s.name} (${s.genre})`);
const n = Number(process.argv[2]);
if (n) round.slice((n - 1) * SIZE, n * SIZE).forEach(show);
else {
  const left = round.map((s, i) => [s, Math.floor(i / SIZE) + 1]).filter(([s]) => !has(s, 'outlines'));
  console.log(`${round.length - left.length} of ${round.length} written, ${Math.ceil(round.length / SIZE)} batches`);
  console.log(`first unfinished batches: ${[...new Set(left.map(x => x[1]))].slice(0, 12).join(' ')}`);
}
