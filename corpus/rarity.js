// Turn corpus frequencies into the generator's rarity values: node corpus/rarity.js  (writes data/rarity.json)
// 0 is the commonest code in the corpus, 1 the rarest, on a log scale. Twists are ranked among themselves.
import { readFileSync, writeFileSync } from 'node:fs';

const { codes, twists } = JSON.parse(readFileSync(new URL('frequencies.json', import.meta.url), 'utf8'));
const events = JSON.parse(readFileSync(new URL('../data/events.json', import.meta.url), 'utf8'));
delete codes.other; delete twists.none; delete twists.other;

const scale = counts => {
  const logs = Object.values(counts).map(Math.log);
  const [low, high] = [Math.min(...logs), Math.max(...logs)];
  return key => Math.round(100 * (1 - (Math.log(counts[key] ?? 1) - low) / (high - low))) / 100;
};
const [code, twist] = [scale(codes), scale(twists)];
const used = [...new Set(events.map(e => e.code).filter(Boolean))].sort();
const rarity = Object.fromEntries(used.map(c => [c, Math.min(1, c.startsWith('twist:') ? twist(c.slice(6)) : code(c))]));
writeFileSync(new URL('../data/rarity.json', import.meta.url), JSON.stringify(rarity, null, 1) + '\n');
console.log(rarity);
