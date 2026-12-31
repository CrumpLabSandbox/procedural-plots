// Check outline files: node corpus/check.js <file.jsonl> [...]
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const TITLES = /^(the|a|an|old|young|aunt|uncle|captain|miss|dr\.?|doctor|father|mother|sister|brother|king|queen|prince|princess|lord|lady|sir|mrs?\.?|ms\.?|professor|sergeant|inspector|detective|lieutenant|pastor|reverend|colonel|major|commander|judge|chief|great|mayor|herr|frau|se[nñ]ora?|madame|monsieur|emperor|empress|high|ambassador|constable|baron|baroness|count|countess|duke|duchess|general|private|corporal|admiral|bishop|abbot|abbess|senator|governor|president|coach|nurse|rabbi|imam|deputy|sheriff|marshal|master|mistress|grandmother|grandfather|granny|grandma|grandpa|cousin|little|big|saint|st\.?)\s+/i;
// Figures who are a role more than a person, so they may recur
const FIGURES = ['Death', 'God', 'Devil', 'Satan', 'Narrator'];
const KEYS = ['cast', 'id', 'points', 'setting', 'title'];
let problems = 0, plots = 0, words = 0;
const report = text => { problems++; console.log(text); };

for (const file of process.argv.slice(2)) {
  const slug = basename(file, '.jsonl');
  const lines = readFileSync(file, 'utf8').split('\n').filter(l => l.trim());
  if (lines.length !== 25) report(`${slug}: ${lines.length} outlines, expected 25`);
  const names = new Map(), titles = new Set();
  lines.forEach((line, i) => {
    const id = `${slug}-${String(i + 1).padStart(2, '0')}`;
    let p;
    try { p = JSON.parse(line); } catch (e) { return report(`${id}: ${e.message}`); }
    if (Object.keys(p).sort().join() !== KEYS.join()) return report(`${id}: keys are ${Object.keys(p)}`);
    if (p.id !== id) report(`${id}: id is ${p.id}`);
    if (titles.has(p.title)) report(`${id}: repeated title ${p.title}`);
    titles.add(p.title);
    if (p.cast.length < 3 || p.cast.length > 6) report(`${id}: ${p.cast.length} cast members`);
    if (p.points.length < 7 || p.points.length > 11) report(`${id}: ${p.points.length} points`);
    const n = p.points.join(' ').split(/\s+/).length;
    if (n < 120 || n > 200) report(`${id}: ${n} words in points`);
    for (const c of p.cast) {
      const name = c.split(',')[0].trim().replace(TITLES, '').split(/\s+/)[0];
      if (FIGURES.includes(name)) continue;
      // Relatives in one plot may share a family name that comes first
      if (names.has(name) && names.get(name) !== id) report(`${id}: name ${name} already used in ${names.get(name)}`);
      names.set(name, id);
    }
    plots++; words += n;
  });
}
console.log(`${plots} outlines, ${words} words, ${problems} problems`);
process.exitCode = problems ? 1 : 0;
