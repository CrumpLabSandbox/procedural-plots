import { generate, prepare, BANK_FILES } from './engine/generate.js';
import { article } from './engine/text.js';
import { toMarkdown } from './engine/export.js';

const form = document.querySelector('#controls');
const main = document.querySelector('#plot');
const toast = document.querySelector('#toast');
const FIELDS = ['genre', 'subgenre', 'world', 'conflict', 'structure', 'length', 'ending', 'twists', 'subplots', 'castSize'];

// namedItem, because form.elements.length is the number of fields.
const field = name => form.elements.namedItem(name);

let bank;
let plot;
let rerolls = {};
let picks = {};

// Builds an element: el('p', { class: 'x' }, 'text', child)
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children.flat().filter(c => c != null && c !== false));
  return node;
}

const newSeed = () => Math.random().toString(36).slice(2, 8);

function fillSelect(name, entries, first = ['', 'Random']) {
  const select = field(name);
  const value = select.value;
  select.replaceChildren(...[first, ...entries].filter(Boolean).map(([v, label]) => el('option', { value: v }, label)));
  select.value = [...select.options].some(o => o.value === value) ? value : select.options[0].value;
}

function fillSubgenres() {
  const genre = bank.genres.find(g => g.id === field('genre').value);
  field('subgenre').disabled = !genre;
  fillSelect('subgenre', genre ? genre.subgenres.map(s => [s, s]) : []);
}

const KINDS = { present: 'Present day', historical: 'Historical', fantasy: 'Fantasy', mythic: 'Mythic', future: 'Future' };

function fillWorlds() {
  const worlds = Object.entries(bank.worlds).sort(([, a], [, b]) => bareLabel(a).localeCompare(bareLabel(b)));
  field('world').replaceChildren(el('option', { value: '' }, 'Random'), ...Object.entries(KINDS).map(([kind, label]) =>
    el('optgroup', { label }, worlds.filter(([, w]) => w.kind === kind).map(([id, w]) => el('option', { value: id }, capital(bareLabel(w)))))));
}

const capital = s => s[0].toUpperCase() + s.slice(1);
const bareLabel = world => world.label.replace(/^(the|an?) /, '');

function setupControls() {
  const byLabel = list => list.map(x => [x.id, x.label]);
  fillSelect('genre', byLabel(bank.genres));
  fillSubgenres();
  fillWorlds();
  fillSelect('conflict', byLabel(bank.conflicts));
  fillSelect('structure', byLabel(bank.structures));
  fillSelect('length', Object.entries(bank.lengths).map(([id, l]) => [id, `${l.label} (about ${l.typical} scenes)`]), null);
  field('length').value = 'standard';
  fillSelect('ending', Object.entries(bank.endings));
  fillSelect('twists', [0, 1, 2, 3, 4].map(n => [n, n === 0 ? 'None' : `Up to ${n}`]), ['', 'Set by length']);
  fillSelect('subplots', [0, 1, 2, 3].map(n => [n, n === 0 ? 'None' : `Up to ${n}`]), ['', 'Set by length']);
  fillSelect('castSize', [4, 5, 6, 7, 8, 9].map(n => [n, String(n)]), ['', 'Set by length']);
}

function options() {
  const o = { seed: field('seed').value, chaos: Number(field('chaos').value), rare: Number(field('rare').value), rerolls, picks };
  for (const f of FIELDS) {
    const v = field(f).value;
    if (v !== '') o[f] = ['twists', 'subplots', 'castSize'].includes(f) ? Number(v) : v;
  }
  return o;
}

// The address holds every setting, so a copied link reopens the same plot.
function writeHash() {
  const q = new URLSearchParams({ seed: field('seed').value });
  for (const f of FIELDS) if (field(f).value !== '') q.set(f, field(f).value);
  q.set('chaos', field('chaos').value);
  q.set('rare', field('rare').value);
  for (const [k, n] of Object.entries(rerolls)) q.append('reroll', `${k}.${n}`);
  for (const [k, key] of Object.entries(picks)) q.append('pick', `${k}.${key}`);
  history.replaceState(null, '', `#${q}`);
}

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.get('seed')) return false;
  const set = (f, fallback) => {
    const select = field(f);
    const v = q.get(f) ?? fallback;
    select.value = [...select.options].some(o => o.value === v) ? v : fallback;
  };
  set('genre', '');
  fillSubgenres();
  for (const f of FIELDS.slice(1)) set(f, f === 'length' ? 'standard' : '');
  field('chaos').value = q.get('chaos') ?? 0.5;
  field('rare').value = q.get('rare') ?? 0;
  field('seed').value = q.get('seed');
  const split = s => [s.slice(0, s.indexOf('.')), s.slice(s.indexOf('.') + 1)];
  rerolls = Object.fromEntries(q.getAll('reroll').map(split).map(([k, n]) => [k, Number(n) || 0]));
  picks = Object.fromEntries(q.getAll('pick').map(split));
  return true;
}

function update() {
  plot = generate(bank, options());
  writeHash();
  render();
}

function reroll(name) {
  rerolls[name] = (rerolls[name] ?? 0) + 1;
  if (name[0] === 's') delete picks[name.slice(1)];
  update();
}

function render() {
  const name = Object.fromEntries(plot.cast.map(c => [c.id, c.first]));
  const subplot = Object.fromEntries(plot.subplots.map(a => [a.id, a.label]));
  const parts = [
    el('h2', {}, plot.title),
    el('p', { class: 'logline' }, plot.logline),
    el('p', { class: 'meta' }, `${plot.genre.subgenre} (${plot.genre.label}). World: ${plot.world.label}. ${plot.structure.label} structure. Theme: ${plot.theme}. Tone: ${plot.tone}. Told by ${plot.narrator}.`),
    el('div', { class: 'actions' },
      el('button', { type: 'button', onclick: copyLink }, 'Copy link'),
      el('button', { type: 'button', onclick: () => download('json', JSON.stringify(plot, null, 2)) }, 'Download JSON'),
      el('button', { type: 'button', onclick: () => download('md', toMarkdown(plot)) }, 'Download Markdown'),
      el('button', { type: 'button', onclick: () => print() }, 'Print')),
    el('h3', {}, 'Cast'),
    el('div', { class: 'cast' }, plot.cast.map(castCard)),
  ];
  let label = null;
  let group;
  for (const s of plot.scenes) {
    if (s.label !== label) {
      label = s.label;
      group = el('div', { class: 'scenes' });
      parts.push(el('h3', {}, label), group);
    }
    group.append(sceneCard(s, name, subplot));
  }
  main.replaceChildren(...parts);
}

function castCard(c) {
  const row = (term, value) => [el('dt', {}, term), el('dd', {}, value)];
  return el('article', { class: 'card' },
    el('h4', {}, `${c.first} ${c.last}`),
    el('p', { class: 'role' }, `${c.role}, ${c.pronouns.subject}/${c.pronouns.object}`),
    el('p', {}, `${c.age}, ${article(c.job)}. ${c.traits.join(', ').replace(/^./, x => x.toUpperCase())}.`),
    el('dl', {}, row('Wants', c.want), row('Fears', c.fear), row('Looks', c.look), row('Carries', c.possession), row('Known for', c.reputation)),
    el('details', {},
      el('summary', {}, 'More'),
      el('dl', {}, row('Years ago', c.wound), row('Believes', `that ${c.belief}`), row('Will never', c.line), row('Skill', c.skill), row('Habit', c.habit), row('Under stress', c.tell), row('Voice', c.speech))),
    el('button', { type: 'button', class: 'small', 'aria-label': `Reroll ${c.first}`, onclick: () => reroll(c.id) }, 'Reroll character'));
}

function sceneCard(s, name, subplot) {
  const n = s.n + 1;
  return el('article', { class: 'card scene' },
    el('header', {},
      el('h4', {}, `${n}. ${s.place[0].toUpperCase()}${s.place.slice(1)}`),
      el('span', { class: 'role' }, s.present.map(id => name[id]).join(', '))),
    (s.weather || s.sound) && el('p', { class: 'air' }, s.weather ? `${s.weather}.` : `Somewhere, ${s.sound}.`),
    s.events.map(e => {
      if (e.arc) return el('p', { class: 'events subplot' }, el('strong', {}, `${capital(subplot[e.arc])}: `), e.text);
      if (e.family === 'twist') return el('p', { class: 'events twist' }, el('strong', {}, 'Twist: '), e.text);
      return el('p', { class: 'events' }, e.text);
    }),
    s.clues.map(c => el('p', { class: 'clue' }, el('strong', {}, `Clue for scene ${c.paysOff + 1}: `), c.text)),
    s.talk.length > 0 && el('ul', { class: 'talk' }, s.talk.map(t => el('li', {}, t.text))),
    el('div', { class: 'tools' },
      el('button', { type: 'button', class: 'small', 'aria-label': `Reroll from scene ${n}`, onclick: () => reroll(`s${s.n}`) }, 'Reroll from here'),
      s.alternatives.length > 0 && el('details', {},
        el('summary', {}, 'What else could happen'),
        el('div', { class: 'options' }, s.alternatives.map(a =>
          el('button', { type: 'button', onclick: () => { picks[s.n] = a.key; update(); } },
            el('span', {}, a.text), el('span', {}, a.share < 0.01 ? 'under 1%' : `${Math.round(a.share * 100)}%`)))))));
}

let toastTimer;
function say(message) {
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 2500);
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    say('Link copied');
  } catch {
    say('Copy the link from the address bar');
  }
}

function download(ext, text) {
  const url = URL.createObjectURL(new Blob([text], { type: ext === 'json' ? 'application/json' : 'text/markdown' }));
  const slug = plot.title.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/ +/g, '-').toLowerCase();
  el('a', { href: url, download: `${slug}.${ext}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fresh() {
  rerolls = {};
  picks = {};
}

form.addEventListener('submit', e => {
  e.preventDefault();
  fresh();
  field('seed').value = newSeed();
  update();
  if (matchMedia('(max-width: 48rem)').matches) main.scrollIntoView();
});
form.addEventListener('change', e => {
  if (e.target.name === 'genre') fillSubgenres();
  fresh();
  if (!field('seed').value.trim()) field('seed').value = newSeed();
  update();
});
window.addEventListener('hashchange', () => { if (readHash()) update(); });

try {
  const files = await Promise.all(BANK_FILES.map(async n => {
    const response = await fetch(`data/${n}.json`);
    if (!response.ok) throw new Error(`${n}: ${response.status}`);
    return response.json();
  }));
  bank = prepare(Object.fromEntries(BANK_FILES.map((n, i) => [n, files[i]])));
  setupControls();
  if (matchMedia('(max-width: 48rem)').matches) document.querySelector('#settings').open = false;
  if (!readHash()) field('seed').value = newSeed();
  update();
} catch (error) {
  main.replaceChildren(el('p', {}, `The plot could not be built (${error.message}). Reload the page, or press New plot if the settings are showing.`));
}
