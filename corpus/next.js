// List subgenres that still need outlines, with their file slugs: node corpus/next.js [count]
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
const done = s => ['outlines', 'pilot/outlines'].some(d => existsSync(new URL(`${d}/${s.slug}.jsonl`, import.meta.url)));
const left = all.filter(s => !done(s));
console.log(`${all.length - left.length} of ${all.length} done`);
for (const s of left.slice(0, Number(process.argv[2] || 20))) console.log(`${s.slug} | ${s.name} (${s.genre})`);
