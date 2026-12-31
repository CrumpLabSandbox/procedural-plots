// The rare events found so far in a genre, as raw material for data/events: node corpus/rare.js <genre id> [...]
import { existsSync, readFileSync } from 'node:fs';

const slug = s => s.normalize('NFD').replace(/[̀-ͯ'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const { genres } = JSON.parse(readFileSync(new URL('../data/genres.json', import.meta.url), 'utf8'));
for (const id of process.argv.slice(2)) {
  const genre = genres.find(g => g.id === id);
  if (!genre) { console.log(`no genre ${id}`); continue; }
  for (const s of genre.subgenres) {
    const file = new URL(`rare/${slug(s)}.jsonl`, import.meta.url);
    if (!existsSync(file)) continue;
    const found = readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).rare).filter(Boolean);
    console.log(`${genre.label}, ${s}: ${found.join('; ')}`);
  }
}
