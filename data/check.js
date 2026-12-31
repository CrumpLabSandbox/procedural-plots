// Check the authored banks against data/BANKS.md: node data/check.js [file ...]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';

const here = new URL('.', import.meta.url);
const files = process.argv.length > 2 ? process.argv.slice(2)
  : [...readdirSync(new URL('worlds/', here)).filter(f => f.endsWith('.json')).map(f => `worlds/${f}`), 'people.json', 'things.json'].map(f => new URL(f, here).pathname).filter(existsSync);
let problems = 0;
const report = text => { problems++; console.log(text); };
const plain = s => s.toLowerCase().replace(/^(the|an?) /, '');

const unique = (list, where) => {
  const seen = new Set();
  for (const s of list) {
    if (typeof s !== 'string' || !s.trim() || s !== s.trim()) report(`${where}: bad entry ${JSON.stringify(s)}`);
    else if (seen.has(plain(s))) report(`${where}: repeated "${s}"`);
    else seen.add(plain(s));
  }
};
const FORMS = {
  objects: /^an? /, secrets: /^that \{X\} /, wounds: /\{X\}/, tones: /^[\p{L}-]+$/u, weathers: /^\p{Lu}.*[^.]$/u,
};
const ids = new Map();

for (const path of files) {
  const file = basename(path);
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (Array.isArray(data)) {
    const uses = new Map();
    for (const w of data) {
      const at = `${file} ${w.id}`;
      if (Object.keys(w).join() !== 'id,label,kind,settings,places,jobs') report(`${at}: keys are ${Object.keys(w)}`);
      if (!/^[a-z0-9_]+$/.test(w.id)) report(`${at}: bad id`);
      if (ids.has(w.id)) report(`${at}: id already used in ${ids.get(w.id)}`);
      ids.set(w.id, file);
      if (!['present', 'historical', 'fantasy', 'future', 'mythic'].includes(w.kind)) report(`${at}: kind is ${w.kind}`);
      for (const [k, n] of [['settings', 6], ['places', 14], ['jobs', 16]]) {
        if (w[k].length !== n) report(`${at}: ${w[k].length} ${k}, expected ${n}`);
        unique(w[k], `${at} ${k}`);
        for (const s of w[k]) uses.set(`${k}: ${s}`, (uses.get(`${k}: ${s}`) ?? 0) + 1);
      }
      for (const p of w.places) if (!p.startsWith('the ')) report(`${at}: place "${p}" lacks "the"`);
      for (const j of w.jobs) if (/^(an?|the) /.test(j)) report(`${at}: job "${j}" has an article`);
    }
    for (const [s, n] of uses) if (n > 6) report(`${file}: "${s}" is in ${n} worlds`);
    console.log(`${file}: ${data.length} worlds, ${new Set(data.flatMap(w => w.places)).size} places, ${new Set(data.flatMap(w => w.jobs)).size} jobs`);
  } else {
    for (const [k, list] of Object.entries(data)) {
      unique(k === 'traits' ? list.flat() : list, `${file} ${k}`);
      if (FORMS[k]) for (const s of list) if (!FORMS[k].test(s)) report(`${file} ${k}: form of "${s}"`);
    }
    console.log(`${file}: ${Object.entries(data).map(([k, l]) => `${l.length} ${k}`).join(', ')}`);
  }
}
console.log(`${problems} problems`);
process.exitCode = problems ? 1 : 0;
