// Check the coded files of the full round and show what is left: node corpus/status.js
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const at = p => new URL(p, import.meta.url);
const ids = f => readFileSync(at(f), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l).id);
const slugs = readdirSync(at('outlines/')).filter(f => f.endsWith('.jsonl')).map(f => f.slice(0, -6));
const expect = (s, ns) => ns.map(n => `${s}-${String(n).padStart(2, '0')}`).join();
let coded = 0;
for (const s of slugs) {
  if (!existsSync(at(`rare/${s}.jsonl`)) || !existsSync(at(`coded/${s}.jsonl`))) continue;
  coded++;
  if (ids(`rare/${s}.jsonl`).join() !== expect(s, Array.from({ length: 25 }, (_, i) => i + 1))) console.log(`${s}: rare file is incomplete`);
  if (ids(`coded/${s}.jsonl`).join() !== expect(s, [5, 10, 15, 20])) console.log(`${s}: coded file is incomplete`);
}
const rare = readdirSync(at('rare/')).flatMap(f => readFileSync(at(`rare/${f}`), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l).rare)).filter(Boolean);
console.log(`${slugs.length} subgenres written, ${coded} coded, ${rare.length} rare events (${new Set(rare).size} different)`);
