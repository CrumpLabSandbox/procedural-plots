// The generator behind every page: settings, the address, rerolls and downloads. A page supplies its form and how to draw a plot.
import { generate, prepare, BANK_FILES, VERSION } from './engine/generate.js';
import { toMarkdown } from './engine/export.js';
import { el, capital, loadBanks } from './dom.js';
import { remember, resume } from './carry.js';

const FIELDS = ['genre', 'subgenre', 'world', 'conflict', 'structure', 'length', 'ending', 'twists', 'subplots', 'castSize'];
export const newSeed = () => Math.random().toString(36).slice(2, 8);

let form;
let toast;
let draw;
let bank;
let plot;
let rerolls = {};
let picks = {};
// A link opens the plot it had when it was made. Links from before version 9 don't say which version that was.
let version = VERSION;

// namedItem, because form.elements.length is the number of fields.
const field = name => form.elements.namedItem(name);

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
  fillSelect('castSize', [4, 5, 6, 7, 8, 9].map(n => [n, String(n)]), ['', 'Set by length']);
}

const split = s => [s.slice(0, s.indexOf('.')), s.slice(s.indexOf('.') + 1)];

// What an address asks the generator for.
export function plotOptions(q) {
  const o = {
    seed: q.get('seed'), chaos: Number(q.get('chaos') ?? 0.5), rare: Number(q.get('rare') ?? 0), version: Math.min(Number(q.get('v')) || 8, VERSION),
    rerolls: Object.fromEntries(q.getAll('reroll').map(split).map(([k, n]) => [k, Number(n) || 0])), picks: Object.fromEntries(q.getAll('pick').map(split)),
  };
  for (const f of FIELDS) {
    const v = q.get(f);
    if (v) o[f] = ['twists', 'subplots', 'castSize'].includes(f) ? Number(v) : v;
  }
  return o;
}

// The address holds every setting, so a copied link reopens the same plot.
function writeHash() {
  const q = new URLSearchParams({ ...(version > 8 && { v: version }), seed: field('seed').value });
  for (const f of FIELDS) if (field(f).value !== '') q.set(f, field(f).value);
  q.set('chaos', field('chaos').value);
  q.set('rare', field('rare').value);
  for (const [k, n] of Object.entries(rerolls)) q.append('reroll', `${k}.${n}`);
  for (const [k, key] of Object.entries(picks)) q.append('pick', `${k}.${key}`);
  // A film page keeps its own settings in the address. Every page passes them on.
  for (const [k, v] of new URLSearchParams(location.hash.slice(1))) if (/^(film|style)\./.test(k)) q.append(k, v);
  history.replaceState(null, '', `#${q}`);
  remember(q.toString());
}

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.get('seed')) return false;
  ({ version, rerolls, picks } = plotOptions(q));
  const set = (f, fallback) => {
    const select = field(f);
    const v = q.get(f) ?? fallback;
    select.value = [...select.options].some(o => o.value === v) ? v : fallback;
  };
  set('genre', '');
  fillSubgenres();
  for (const f of FIELDS.slice(1)) if (f !== 'subplots') set(f, f === 'length' ? 'standard' : '');
  field('subplots').value = q.get('subplots') ?? '';
  field('chaos').value = q.get('chaos') ?? 0.5;
  field('rare').value = q.get('rare') ?? 0;
  field('seed').value = q.get('seed');
  return true;
}

// change: 'new' for another plot, 'cast' for a new character, or the number of the scene that changed
function update(change = 'new') {
  writeHash();
  plot = generate(bank, plotOptions(new URLSearchParams(location.hash.slice(1))));
  draw(plot, change);
}

export function reroll(name) {
  rerolls[name] = (rerolls[name] ?? 0) + 1;
  const scene = name[0] === 's' ? Number(name.slice(1)) : null;
  if (scene !== null) delete picks[scene];
  update(scene ?? 'cast');
}

export function pick(scene, key) {
  picks[scene] = key;
  update(scene);
}

export function newPlot() {
  fresh();
  field('seed').value = newSeed();
  update();
}

export const endingLabel = id => bank.endings[id];

let toastTimer;
export function say(message) {
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 2500);
}

export async function copyText(text, done, failed = 'Copying isn\'t allowed here') {
  try {
    await navigator.clipboard.writeText(text);
    say(done);
  } catch {
    say(failed);
  }
}
export const copyLink = () => copyText(location.href, 'Link copied', 'Copy the link from the address bar');

export function download(ext) {
  if (ext === 'json') save(JSON.stringify(plot, null, 2), ext, 'application/json');
  else save(toMarkdown(plot), ext, 'text/markdown');
}

export function save(text, ext, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const slug = plot.title.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/ +/g, '-').toLowerCase();
  el('a', { href: url, download: `${slug}.${ext}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fresh() {
  version = VERSION;
  field('subplots').value = '';
  rerolls = {};
  picks = {};
}

export async function start(page) {
  ({ form, toast, draw } = page);
  resume();
  form.addEventListener('submit', e => {
    e.preventDefault();
    newPlot();
  });
  form.addEventListener('change', e => {
    if (e.target.name === 'genre') fillSubgenres();
    fresh();
    if (!field('seed').value.trim()) field('seed').value = newSeed();
    update();
  });
  window.addEventListener('hashchange', () => { if (readHash()) update(); });
  bank = prepare(await loadBanks(BANK_FILES));
  setupControls();
  if (!readHash()) field('seed').value = newSeed();
  update();
}
